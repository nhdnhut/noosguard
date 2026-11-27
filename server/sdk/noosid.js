/* NoosID browser SDK (sandbox).
   Generates an ECDSA P-256 key pair with extractable=false, keeps it in
   IndexedDB (the private key can be used to sign but never exported), and signs
   the server-issued canonical payload. Browser-level key storage does not by
   itself prove unique physical hardware; StrongBox / App Attest are roadmap. */
(function () {
  'use strict';
  var DB = 'noosid';
  var STORE = 'keys';

  function open() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB, 1);
      req.onupgradeneeded = function () {
        req.result.createObjectStore(STORE);
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode);
        var out = fn(t.objectStore(STORE));
        t.oncomplete = function () {
          resolve(out && 'result' in out ? out.result : undefined);
        };
        t.onerror = function () {
          reject(t.error);
        };
      });
    });
  }

  function b64url(buf) {
    var bytes = new Uint8Array(buf);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function scopeKey(scope) {
    return 'k:' + scope;
  }

  async function getPair(scope) {
    return tx('readonly', function (s) {
      return s.get(scopeKey(scope));
    });
  }

  async function publicJwk(pair) {
    var jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
    return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
  }

  async function ensureKey(scope) {
    if (!window.crypto || !crypto.subtle) throw new Error('WebCrypto is unavailable in this browser context.');
    var pair = await getPair(scope);
    var created = false;
    if (!pair) {
      pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      await tx('readwrite', function (s) {
        return s.put(pair, scopeKey(scope));
      });
      created = true;
    }
    return {
      created: created,
      publicJwk: await publicJwk(pair),
      privateKeyExtractable: pair.privateKey.extractable,
    };
  }

  async function sign(scope, message) {
    var pair = await getPair(scope);
    if (!pair) throw new Error('No NoosID key for this account on this device.');
    var sig = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      pair.privateKey,
      new TextEncoder().encode(message),
    );
    return b64url(sig);
  }

  async function reset(scope) {
    await tx('readwrite', function (s) {
      return s.delete(scopeKey(scope));
    });
  }

  window.NoosID = { version: 'sandbox-1', ensureKey: ensureKey, sign: sign, reset: reset };
  window.dispatchEvent(new Event('noosid:ready'));
})();
