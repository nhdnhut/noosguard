/* noosguard.js: one tag for a protected checkout.

     <script src="https://<noosguard>/sdk/noosguard.js" data-key="ngp_test_…" async></script>

   - loads NoosShield page-integrity telemetry (shield.js) with your publishable key;
   - keeps the shopper's device key in this browser (ECDSA P-256, private key
     non-extractable, via noosid.js) and signs NoosGuard's canonical payload;
   - shows the NoosID approval sheet (QR + link) for shoppers who linked NoosID.

   Your server keeps the secret key and exposes four small routes that call
   @noosguard/node (start / enroll / decide / status). Then, in the page:

     const result = await NoosGuard.checkout({
       start:  '/api/noosguard/start',   // your route: ng.checkout.start(...) + { scope }
       enroll: '/api/noosguard/enroll',  // your route: ng.devices.enroll(customerRef, publicJwk)
       decide: '/api/noosguard/decide',  // your route: ng.checkout.complete(sessionId, action, signature)
       status: '/api/noosguard/status',  // your route: ng.checkout.status(sessionId)
       body:   { orderId: 'A-1001' },    // anything your start route needs (never the amount)
     });
     // result.verdict: 'ALLOW' → charge · 'HOLD' → payment waits for review · 'DENY' → stop

   Events: window 'noosguard:ready'. Never reads card fields or input values. */
(function () {
  'use strict';
  if (window.NoosGuard && window.NoosGuard.version) return;
  var me = document.currentScript;
  var base = me ? me.src.replace(/\/sdk\/noosguard\.js.*$/, '') : '';
  var pk = me && (me.getAttribute('data-key') || me.getAttribute('data-pk'));
  var lang = (me && me.getAttribute('data-lang')) || (document.documentElement.lang || navigator.language || 'en').slice(0, 2);

  var T = {
    en: {
      title: 'Approve in NoosID',
      body: 'Scan with your phone, or open NoosID on this device, and approve this payment with your passkey.',
      open: 'Open NoosID on this device',
      cancel: 'Cancel',
      waiting: 'Waiting for your approval…',
    },
    vi: {
      title: 'Duyệt trong NoosID',
      body: 'Quét bằng điện thoại, hoặc mở NoosID trên thiết bị này, rồi duyệt thanh toán bằng passkey.',
      open: 'Mở NoosID trên thiết bị này',
      cancel: 'Huỷ',
      waiting: 'Đang chờ bạn duyệt…',
    },
  };
  var t = T[lang] || T.en;

  function load(src, attrs) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      for (var k in attrs || {}) s.setAttribute(k, attrs[k]);
      s.onload = resolve;
      s.onerror = function () {
        reject(new Error('Could not load ' + src));
      };
      document.head.appendChild(s);
    });
  }

  if (pk && base) load(base + '/sdk/shield.js', { 'data-pk': pk }).catch(function () {});
  var keys = window.NoosID ? Promise.resolve() : load(base + '/sdk/noosid.js');

  function deviceRef() {
    var KEY = 'noosguard_device_ref';
    try {
      var v = localStorage.getItem(KEY);
      if (!v) {
        v = 'dev_' + (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
        localStorage.setItem(KEY, v);
      }
      return v;
    } catch (e) {
      return 'dev_ephemeral_' + Math.random().toString(36).slice(2, 12);
    }
  }

  function NgError(code, message) {
    var e = new Error(message);
    e.code = code;
    return e;
  }

  function call(route, body, signal) {
    if (typeof route === 'function') return Promise.resolve(route(body));
    return fetch(route, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
      signal: signal,
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!res.ok) throw NgError(data.code || 'error', data.error || data.message || 'Request failed (' + res.status + ')');
          return data;
        });
    });
  }

  function sheet(approval, onCancel) {
    var root = document.createElement('div');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'ng-sheet-title');
    root.style.cssText =
      'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(10,14,20,.55);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#111;max-width:360px;width:100%;padding:20px;border:1px solid #111;text-align:center';
    var h = document.createElement('h2');
    h.id = 'ng-sheet-title';
    h.textContent = t.title;
    h.style.cssText = 'margin:0 0 6px;font-size:18px';
    var p = document.createElement('p');
    p.textContent = t.body;
    p.style.cssText = 'margin:0 0 12px;color:#444';
    var img = document.createElement('img');
    img.src = approval.qrUrl;
    img.alt = 'QR';
    img.width = 200;
    img.height = 200;
    img.style.cssText = 'display:block;margin:0 auto 12px;border:1px solid #ddd';
    var a = document.createElement('a');
    a.href = approval.approveUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = t.open;
    a.style.cssText = 'display:block;padding:10px;background:#0a5cff;color:#fff;text-decoration:none;font-weight:600;margin-bottom:8px';
    var w = document.createElement('p');
    w.setAttribute('aria-live', 'polite');
    w.textContent = t.waiting;
    w.style.cssText = 'margin:8px 0;color:#666;font-size:12px';
    var c = document.createElement('button');
    c.type = 'button';
    c.textContent = t.cancel;
    c.style.cssText = 'background:none;border:1px solid #bbb;padding:8px 14px;cursor:pointer;font:inherit';
    c.onclick = onCancel;
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') onCancel();
    });
    box.append(h, p, img, a, w, c);
    root.appendChild(box);
    document.body.appendChild(root);
    a.focus();
    return function () {
      root.remove();
    };
  }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      var id = setTimeout(resolve, ms);
      if (signal)
        signal.addEventListener('abort', function () {
          clearTimeout(id);
          reject(NgError('cancelled', 'Payment cancelled.'));
        });
    });
  }

  async function poll(opts, sessionId, signal, untilReviewed) {
    var deadline = Date.now() + (opts.timeoutMs || 10 * 60 * 1000);
    while (Date.now() < deadline) {
      var s = await call(opts.status, { sessionId: sessionId }, signal);
      if (s.verdict && (!untilReviewed || s.review !== 'PENDING')) return s;
      await sleep(opts.pollMs || 2000, signal);
    }
    throw NgError('timeout', 'Approval timed out.');
  }

  /** Runs the protected part of a checkout. Resolves { verdict, reasons, sessionId }. */
  async function checkout(opts) {
    if (!opts || !opts.start || !opts.decide || !opts.status) throw NgError('config', 'NoosGuard.checkout needs start, decide and status routes.');
    var ctl = new AbortController();
    if (opts.signal) opts.signal.addEventListener('abort', function () { ctl.abort(); });
    var body = Object.assign({}, opts.body || {}, { deviceRef: deviceRef() });
    var s = await call(opts.start, body, ctl.signal);
    if (s.next === 'deny') return { verdict: 'DENY', reasons: s.reasons || [], sessionId: s.sessionId };

    if (s.next === 'noosid' && s.noosid && s.noosid.linked) {
      var close = (opts.onNoosId || sheet)(s.noosid, function () { ctl.abort(); });
      try {
        var r = await poll(opts, s.sessionId, ctl.signal, false);
        return { verdict: r.verdict, reasons: r.reasons || [], sessionId: s.sessionId };
      } finally {
        if (typeof close === 'function') close();
      }
    }

    await keys;
    var scope = s.scope || 'noosguard';
    var key = await window.NoosID.ensureKey(scope);
    if (!s.device || !s.device.enrolled || key.created) {
      if (!opts.enroll) throw NgError('config', 'This shopper has no enrolled device yet: pass an enroll route.');
      await call(opts.enroll, { sessionId: s.sessionId, publicJwk: key.publicJwk, replace: key.created && s.device && s.device.enrolled }, ctl.signal);
    }
    var signature = await window.NoosID.sign(scope, s.canonical.approve);
    var d = await call(opts.decide, { sessionId: s.sessionId, action: 'approve', signature: signature }, ctl.signal);
    if (d.verdict === 'HOLD' && opts.waitForReview) {
      var reviewed = await poll(opts, s.sessionId, ctl.signal, true);
      return { verdict: reviewed.review === 'RELEASED' ? 'ALLOW' : reviewed.review === 'REJECTED' ? 'DENY' : reviewed.verdict, reasons: reviewed.reasons || [], sessionId: s.sessionId };
    }
    return { verdict: d.verdict, reasons: d.reasons || [], sessionId: s.sessionId };
  }

  // Tell NoosGuard where this device is (country/city from the edge, never the
  // page contents). text/plain keeps it a CORS-simple request.
  if (pk && base) {
    try {
      fetch(base + '/v1/shield/device?pk=' + encodeURIComponent(pk), {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ deviceRef: deviceRef() }),
        keepalive: true,
      }).catch(function () {});
    } catch (e) {}
  }

  window.NoosGuard = { version: '1.1.0', deviceRef: deviceRef, checkout: checkout };
  window.dispatchEvent(new Event('noosguard:ready'));
})();
