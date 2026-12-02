/**
 * Shopify Meta (Facebook channel) can emit two product_added_to_cart → AddToCart
 * events with different event IDs for a single /cart/add.js. Meta cannot dedupe
 * those. Drop the second trackShopify AddToCart for the same line within 2s.
 */
(function () {
  'use strict';

  var WINDOW_MS = 2000;
  var lastKey = '';
  var lastAt = 0;

  function dedupeKey(pixelId, data) {
    var ids = data && data.content_ids ? [].concat(data.content_ids).join(',') : '';
    return String(pixelId || '') + '|' + ids + '|' + String((data && data.num_items) || '') + '|' + String((data && data.value) || '');
  }

  function shouldDrop(args) {
    if (!args || args[0] !== 'trackShopify' || args[2] !== 'AddToCart') return false;
    var key = dedupeKey(args[1], args[3] || {});
    var now = Date.now();
    if (key && key === lastKey && now - lastAt < WINDOW_MS) return true;
    lastKey = key;
    lastAt = now;
    return false;
  }

  function wrap(fbq) {
    if (!fbq || typeof fbq !== 'function' || fbq.__psAtcDedupe) return fbq;

    function wrapped() {
      if (shouldDrop(arguments)) return;
      return fbq.apply(this, arguments);
    }

    var keys = Object.keys(fbq);
    for (var i = 0; i < keys.length; i += 1) {
      try {
        wrapped[keys[i]] = fbq[keys[i]];
      } catch (e) {}
    }
    try {
      wrapped.queue = fbq.queue;
      wrapped.callMethod = fbq.callMethod;
      wrapped.loaded = fbq.loaded;
      wrapped.version = fbq.version;
      wrapped.push = fbq.push;
      wrapped.instance = fbq.instance;
    } catch (e) {}

    wrapped.__psAtcDedupe = true;
    return wrapped;
  }

  function install() {
    if (typeof window.fbq !== 'function') return false;
    if (window.fbq.__psAtcDedupe) return true;
    window.fbq = wrap(window.fbq);
    if (window._fbq) window._fbq = window.fbq;
    return true;
  }

  if (install()) return;

  try {
    var current = window.fbq;
    Object.defineProperty(window, 'fbq', {
      configurable: true,
      enumerable: true,
      get: function () {
        return current;
      },
      set: function (value) {
        current = wrap(value);
        try {
          window._fbq = current;
        } catch (e) {}
      }
    });
  } catch (e) {
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      if (install() || tries > 40) window.clearInterval(timer);
    }, 250);
  }
})();
