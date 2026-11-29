/* NoosGuard for WooCommerce: runs the security check before the classic
   checkout form is submitted. Never reads card fields; it only reads the
   billing email (guests) so the shop can recognise returning customers. */
(function ($) {
  'use strict';
  var cfg = window.noosguardWc;
  if (!cfg || !$) return;
  var $form = $('form.checkout');
  var running = false;
  var passed = false;

  function post(url) {
    return function (body) {
      return fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-wp-nonce': cfg.nonce },
        body: JSON.stringify(body),
      }).then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            if (!res.ok) {
              var e = new Error(data.error || data.message || 'Request failed');
              e.code = data.code || 'error';
              e.status = res.status;
              throw e;
            }
            return data;
          });
      });
    };
  }

  function notice(text, kind) {
    var $box = $('#noosguard-notice');
    if (!$box.length) {
      $box = $('<div id="noosguard-notice" role="status" aria-live="polite" tabindex="-1"></div>');
      $form.find('#place_order').closest('.form-row, .place-order').before($box);
    }
    if (!text) return $box.empty().hide();
    $box
      .attr('class', kind === 'error' ? 'woocommerce-error' : 'woocommerce-info')
      .text(text)
      .show();
    if (kind === 'error') $box.trigger('focus');
  }

  function submit() {
    passed = true;
    $form.trigger('submit');
  }

  function run() {
    running = true;
    $('#noosguard_session').val('');
    $('#noosguard_unavailable').val('');
    notice(cfg.i18n.checking, 'info');
    $form.addClass('processing').block && $form.block({ message: null, overlayCSS: { background: '#fff', opacity: 0.6 } });
    var unblock = function () {
      running = false;
      $form.removeClass('processing').unblock && $form.unblock();
    };
    window.NoosGuard.checkout({
      start: post(cfg.routes.start),
      enroll: post(cfg.routes.enroll),
      decide: post(cfg.routes.decide),
      status: post(cfg.routes.status),
      body: { email: String($('#billing_email').val() || '') },
    })
      .then(function (r) {
        unblock();
        if (r.verdict === 'ALLOW') {
          notice('');
          $('#noosguard_session').val(r.sessionId);
          submit();
        } else if (r.verdict === 'HOLD') {
          notice(cfg.i18n.held, 'info');
          waitForReview(r.sessionId);
        } else {
          notice(cfg.i18n.denied, 'error');
        }
      })
      .catch(function (e) {
        unblock();
        if (e && (e.status === 503 || e.code === 'unavailable')) {
          // The server decides (it checks reachability itself and applies the fail mode).
          notice('');
          $('#noosguard_unavailable').val('1');
          submit();
          return;
        }
        if (e && e.code === 'email_required') {
          // Let WooCommerce show its own "email is required" message.
          notice('');
          $('#noosguard_unavailable').val('');
          submit();
          return;
        }
        notice((e && e.message) || cfg.i18n.failed, 'error');
      });
  }

  // A held payment: tell the shopper, keep checking (up to 30 minutes), and
  // continue the checkout by itself once the shop releases it.
  function waitForReview(sessionId) {
    running = true;
    var status = post(cfg.routes.status);
    var deadline = Date.now() + 30 * 60 * 1000;
    (function tick() {
      status({ sessionId: sessionId })
        .then(function (s) {
          if (s.review === 'RELEASED') {
            running = false;
            notice('');
            $('#noosguard_session').val(sessionId);
            submit();
          } else if (s.review === 'REJECTED') {
            running = false;
            notice(cfg.i18n.denied, 'error');
          } else if (Date.now() < deadline) {
            setTimeout(tick, 4000);
          } else {
            running = false;
            notice(cfg.i18n.failed, 'error');
          }
        })
        .catch(function () {
          if (Date.now() < deadline) setTimeout(tick, 8000);
        });
    })();
  }

  // While a held payment is waiting, further clicks do nothing; a release submits by itself.
  $form.on('checkout_place_order', function () {
    if (passed) {
      passed = false;
      return true;
    }
    if (running) return false;
    if (!window.NoosGuard || !window.NoosGuard.checkout) {
      // The script could not load (blocked or offline): the server applies the fail mode.
      $('#noosguard_unavailable').val('1');
      return true;
    }
    run();
    return false;
  });
  // A failed submit (card declined, missing field…) needs a fresh check next time.
  $(document.body).on('checkout_error', function () {
    passed = false;
    $('#noosguard_session').val('');
  });
})(window.jQuery);
