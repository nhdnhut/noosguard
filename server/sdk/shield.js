/* NoosShield payment-page telemetry (sandbox).
   Reports the page's script inventory (with SHA-256 of inline and same-origin
   scripts), foreign form actions, and runtime DOM injections to NoosGuard.
   Never reads input values. Usage:
     <script src="https://<noosguard>/sdk/shield.js" data-pk="ngp_..." async></script> */
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me) return;
  var pk = me.getAttribute('data-pk');
  if (!pk) return;
  var base = me.src.replace(/\/sdk\/shield\.js.*$/, '');
  var endpoint = base + '/v1/shield/beacon?pk=' + encodeURIComponent(pk);
  var page = me.getAttribute('data-page') || location.pathname.replace(/[0-9a-f-]{36}/gi, ':id');

  function hex(buf) {
    return Array.prototype.map
      .call(new Uint8Array(buf), function (b) {
        return b.toString(16).padStart(2, '0');
      })
      .join('');
  }

  async function sha(text) {
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  }

  function send(body) {
    try {
      // text/plain keeps this a CORS-simple request (no preflight).
      fetch(endpoint, { method: 'POST', body: JSON.stringify(body), keepalive: true, headers: { 'content-type': 'text/plain' } });
    } catch (e) {
      /* telemetry must never break checkout */
    }
  }

  // Same-origin cache-busting query strings are not a different script.
  function normalise(src) {
    var u = new URL(src, location.href);
    if (u.origin === location.origin) u.search = '';
    u.hash = '';
    return u.href;
  }

  // Framework data islands (e.g. Next.js flight payloads) change on every
  // request by design; inventory them as one entry without a content hash.
  var DATA_ISLAND = /^\s*\(?self\.__next_f|^\s*self\.__next_[a-z]/;

  async function describe(el) {
    if (el.src) {
      var src = normalise(el.src);
      var hash = null;
      if (new URL(src).origin === location.origin) {
        try {
          hash = await sha(await (await fetch(src, { cache: 'force-cache' })).text());
        } catch (e) {
          hash = null;
        }
      }
      return { src: src, integrity: el.integrity || null, hash: hash };
    }
    var text = el.textContent || '';
    if (DATA_ISLAND.test(text)) return { src: 'inline:framework-data', integrity: null, hash: null };
    var h = await sha(text);
    return { src: 'inline:' + h.slice(0, 16), integrity: null, hash: h };
  }

  async function inventory() {
    var scripts = [];
    var nodes = document.querySelectorAll('script');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i] === me) continue;
      if (nodes[i].type && !/javascript|module/.test(nodes[i].type)) continue;
      scripts.push(await describe(nodes[i]));
    }
    var forms = Array.prototype.map.call(document.querySelectorAll('form[action]'), function (f) {
      return { action: new URL(f.getAttribute('action'), location.href).href };
    });
    var iframes = Array.prototype.map.call(document.querySelectorAll('iframe[src]'), function (f) {
      return f.src;
    });
    send({ page: page, origin: location.origin, kind: 'inventory', scripts: scripts, forms: forms, iframes: iframes });
  }

  var observer = new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'attributes' && r.target.tagName === 'FORM' && r.attributeName === 'action') {
        send({ page: page, origin: location.origin, kind: 'mutation', mutation: { type: 'form_action_changed', detail: String(r.target.getAttribute('action')) } });
        return;
      }
      r.addedNodes.forEach(function (n) {
        if (n.tagName === 'SCRIPT') {
          describe(n).then(function (d) {
            send({ page: page, origin: location.origin, kind: 'mutation', scripts: [d], mutation: { type: 'script_added', detail: d.src } });
          });
        } else if (n.tagName === 'IFRAME') {
          send({ page: page, origin: location.origin, kind: 'mutation', mutation: { type: 'iframe_added', detail: String(n.src) } });
        }
      });
    });
  });

  function start() {
    inventory();
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['action'] });
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
