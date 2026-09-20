(function () {
  'use strict';

  var configNode = document.getElementById('ProjectSkinAnalyticsConfig');
  if (!configNode) return;

  var config;
  try {
    config = JSON.parse(configNode.textContent || '{}');
  } catch (error) {
    console.error('[Project Skin analytics] Invalid configuration.', error);
    return;
  }

  var mode = config.mode || 'shopify';
  var page = config.page || {};
  var currency = page.currency || 'USD';
  var clarityEnabled = !(config.clarity && config.clarity.enabled === false);
  configNode.dataset.analyticsMode = mode;
  configNode.dataset.analyticsStatus = 'initializing';
  var ready = mode === 'shopify';
  var initialized = false;
  var initialEventsSent = false;
  var clarityTagsSent = false;
  var privacyResolved = false;
  var analyticsAllowed = true;
  var lastCheckoutAt = 0;
  var cartState = normalizeCart(page.cart || {});
  var nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  var UPGRADE_EVENTS = {
    add_to_cart: 'add_to_cart',
    begin_checkout: 'begin_checkout',
    generate_lead: 'generate_lead',
    purchase: 'purchase'
  };

  function debug(label, payload) {
    if (config.debug) console.info('[Project Skin analytics] ' + label, payload || '');
  }

  function captureUtms() {
    try {
      var params = new URLSearchParams(window.location.search);
      var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
      var captured = {};
      var hasNew = false;
      keys.forEach(function (k) {
        var v = params.get(k);
        if (v) {
          sessionStorage.setItem('ps_' + k, v);
          captured[k] = v;
          hasNew = true;
        } else {
          var stored = sessionStorage.getItem('ps_' + k);
          if (stored) captured[k] = stored;
        }
      });
      if (hasNew && Object.keys(captured).length > 0 && !sessionStorage.getItem('ps_utm_synced')) {
        sessionStorage.setItem('ps_utm_synced', 'true');
        fetch('/cart/update.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ attributes: captured })
        }).catch(function () {});
      }
      return captured;
    } catch (e) {
      return {};
    }
  }
  var utmState = captureUtms();

  function validGa4Id(value) {
    return /^G-[A-Z0-9]+$/i.test(value || '');
  }

  function validGtmId(value) {
    return /^GTM-[A-Z0-9]+$/i.test(value || '');
  }

  function number(value) {
    var parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function moneyFromCents(value) {
    return Math.round(number(value)) / 100;
  }

  function cleanItem(item) {
    if (!item) return null;
    return {
      item_id: String(item.item_id || item.variant_id || item.id || ''),
      item_name: item.item_name || item.product_title || item.title || '',
      item_brand: item.item_brand || item.vendor || '',
      item_category: item.item_category || item.product_type || '',
      item_variant: item.item_variant || item.variant_title || '',
      price: number(item.price),
      quantity: Math.max(1, number(item.quantity) || 1)
    };
  }

  function itemFromShopify(item) {
    if (!item) return null;
    return cleanItem({
      item_id: item.variant_id || item.id,
      item_name: item.product_title || item.title,
      item_brand: item.vendor,
      item_category: item.product_type,
      item_variant: item.variant_title,
      price: moneyFromCents(item.final_price != null ? item.final_price : item.price),
      quantity: item.quantity
    });
  }

  function normalizeCart(cart) {
    var items = Array.isArray(cart.items) ? cart.items.map(function (item) {
      if (item.item_name) return Object.assign(cleanItem(item), { item_key: item.item_key || '' });
      return Object.assign(itemFromShopify(item), { item_key: item.key || '' });
    }).filter(Boolean) : [];
    var value = cart.total_price != null ? moneyFromCents(cart.total_price) : number(cart.value);
    return { value: value, items: items };
  }

  function ecommercePayload(items, value) {
    return {
      currency: currency,
      value: value == null ? items.reduce(function (sum, item) {
        return sum + number(item.price) * number(item.quantity);
      }, 0) : number(value),
      items: items.map(cleanItem).filter(Boolean)
    };
  }

  function cartValueBucket(value) {
    var amount = number(value);
    if (amount <= 0) return 'empty';
    if (amount < 999) return 'under_999';
    if (amount < 1999) return '999_1999';
    if (amount < 3999) return '1999_3999';
    return '4000_plus';
  }

  function sanitizeTag(value) {
    if (value == null || value === '') return null;
    return String(value).trim().slice(0, 120);
  }

  function clarityReady() {
    return clarityEnabled && typeof window.clarity === 'function';
  }

  function clarityCall() {
    if (!clarityReady()) return false;
    try {
      window.clarity.apply(window, arguments);
      return true;
    } catch (error) {
      debug('Clarity call failed', error);
      return false;
    }
  }

  function claritySet(key, value) {
    var safeKey = sanitizeTag(key);
    var safeValue = sanitizeTag(value);
    if (!safeKey || !safeValue) return;
    clarityCall('set', safeKey, safeValue);
  }

  function clarityEvent(name) {
    var safeName = sanitizeTag(name);
    if (!safeName) return;
    clarityCall('event', safeName);
  }

  function clarityUpgrade(reason) {
    var safeReason = sanitizeTag(reason) || 'conversion';
    clarityCall('upgrade', safeReason);
  }

  function clarityConsent(analyticsAllowed, marketingAllowed) {
    clarityCall('consentv2', {
      ad_Storage: marketingAllowed ? 'granted' : 'denied',
      analytics_Storage: analyticsAllowed ? 'granted' : 'denied'
    });
  }

  function applyClarityPageTags() {
    if (!clarityReady() || clarityTagsSent) return;
    clarityTagsSent = true;

    claritySet('page_type', page.type || 'unknown');
    claritySet('template', page.template || page.type || 'unknown');
    if (page.templateSuffix) claritySet('template_suffix', page.templateSuffix);
    if (page.path) claritySet('page_path', page.path);
    claritySet('customer_state', page.customerLoggedIn ? 'logged_in' : 'guest');
    claritySet('currency', currency);
    claritySet('cart_value_bucket', cartValueBucket(cartState.value));
    claritySet('cart_item_count', String(cartState.items.length));

    if (page.productHandle) claritySet('product_handle', page.productHandle);
    if (page.product && page.product.item_category) claritySet('product_type', page.product.item_category);
    if (page.product && page.product.item_name) claritySet('product_name', page.product.item_name);
    if (page.collectionHandle) claritySet('collection_handle', page.collectionHandle);
    if (page.collectionTitle) claritySet('collection_title', page.collectionTitle);
    if (page.articleHandle) claritySet('article_handle', page.articleHandle);
    if (page.blogHandle) claritySet('blog_handle', page.blogHandle);
    if (page.searchTerm) claritySet('search_term', page.searchTerm);

    Object.keys(utmState || {}).forEach(function (key) {
      if (utmState[key]) claritySet(key, utmState[key]);
    });

    debug('Clarity page tags applied', {
      page_type: page.type,
      product_handle: page.productHandle,
      cart_value_bucket: cartValueBucket(cartState.value)
    });
  }

  function mirrorClarity(name, parameters, options) {
    if (!clarityEnabled) return;
    var opts = options || {};
    if (!clarityReady()) {
      whenClarityReady(function () {
        applyClarityPageTags();
        mirrorClarity(name, parameters, opts);
      });
      return;
    }

    applyClarityPageTags();
    clarityEvent(name);

    if (parameters && parameters.item_list_name) {
      claritySet('item_list_name', parameters.item_list_name);
    }
    if (parameters && parameters.search_term) {
      claritySet('search_term', parameters.search_term);
    }
    if (parameters && parameters.lead_source) {
      claritySet('lead_source', parameters.lead_source);
    }
    if (name === 'add_to_cart' || name === 'begin_checkout' || name === 'view_cart') {
      claritySet('cart_value_bucket', cartValueBucket((parameters && parameters.value) != null ? parameters.value : cartState.value));
    }
    if (UPGRADE_EVENTS[name]) {
      clarityUpgrade(UPGRADE_EVENTS[name]);
    }
  }

  function whenClarityReady(callback) {
    if (clarityReady()) {
      callback();
      return;
    }
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      if (clarityReady()) {
        window.clearInterval(timer);
        callback();
      } else if (tries >= 40) {
        window.clearInterval(timer);
        debug('Clarity script not available after waiting.');
      }
    }, 250);
  }

  function maskSensitiveForms() {
    var forms = document.querySelectorAll('form');
    Array.prototype.forEach.call(forms, function (form) {
      if (form.getAttribute('data-clarity-mask') === 'true') return;
      var sensitive = form.querySelector(
        '[name="contact[email]"], [name="contact[name]"], [name="contact[phone]"], [name="customer[email]"], [name="customer[password]"], [type="password"], #psComingSoonEmail'
      );
      if (sensitive || form.id === 'psComingSoonForm' || form.id === 'ProjectSkinConsultation' || form.id === 'ProjectSkinConsultationPack') {
        form.setAttribute('data-clarity-mask', 'true');
      }
    });
  }

  function publishShopifyCustomEvent(name, parameters) {
    if (!window.Shopify || !Shopify.analytics || typeof Shopify.analytics.publish !== 'function') return;
    try {
      Shopify.analytics.publish('project_skin_' + name, parameters || {});
    } catch (error) {
      debug('Custom event publish failed', error);
    }
  }

  function send(name, parameters, options) {
    var opts = options || {};
    mirrorClarity(name, parameters, opts);

    if (mode === 'shopify') {
      if (!opts.standard) publishShopifyCustomEvent(name, parameters);
      debug((opts.standard ? 'Shopify standard event: ' : 'Shopify custom event: ') + name, parameters);
      return;
    }
    if (!ready) return;

    var payload = Object.assign({}, parameters || {});
    if (config.debug) payload.debug_mode = true;

    if (mode === 'ga4') {
      window.gtag('event', name, payload);
    } else if (mode === 'gtm') {
      if (payload.items) {
        window.dataLayer.push({ ecommerce: null });
        window.dataLayer.push({ event: name, ecommerce: payload });
      } else {
        window.dataLayer.push(Object.assign({ event: name }, payload));
      }
    }
    debug('Sent ' + name, payload);
  }

  function updateConsent(analyticsAllowed, marketingAllowed) {
    window.gtag('consent', 'update', {
      analytics_storage: analyticsAllowed ? 'granted' : 'denied',
      ad_storage: marketingAllowed ? 'granted' : 'denied',
      ad_user_data: marketingAllowed ? 'granted' : 'denied',
      ad_personalization: marketingAllowed ? 'granted' : 'denied'
    });
    whenClarityReady(function () {
      clarityConsent(analyticsAllowed, marketingAllowed);
      if (analyticsAllowed) applyClarityPageTags();
    });
  }

  function loadScript(src, id) {
    if (document.getElementById(id)) return;
    var script = document.createElement('script');
    script.id = id;
    script.async = true;
    script.src = src;
    document.head.appendChild(script);
  }

  function initializeProvider() {
    if (initialized) return;

    if (mode === 'ga4') {
      if (!validGa4Id(config.ga4MeasurementId)) {
        debug('GA4 is inactive because the measurement ID is missing or invalid.');
        return;
      }
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(config.ga4MeasurementId), 'ProjectSkinGtag');
      window.gtag('js', new Date());
      window.gtag('config', config.ga4MeasurementId, { send_page_view: false });
    } else if (mode === 'gtm') {
      if (!validGtmId(config.gtmContainerId)) {
        debug('GTM is inactive because the container ID is missing or invalid.');
        return;
      }
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(config.gtmContainerId), 'ProjectSkinGtm');
    }

    initialized = true;
    ready = true;
    sendInitialEvents();
  }

  function consentValues() {
    var privacy = window.Shopify && Shopify.customerPrivacy;
    if (!privacy) return null;
    return {
      analytics: typeof privacy.analyticsProcessingAllowed === 'function' && privacy.analyticsProcessingAllowed(),
      marketing: typeof privacy.marketingAllowed === 'function' && privacy.marketingAllowed()
    };
  }

  function applyCustomerPrivacy() {
    var values = consentValues();
    if (!values) return;
    privacyResolved = true;
    analyticsAllowed = Boolean(values.analytics);
    updateConsent(values.analytics, values.marketing);
    if (mode !== 'shopify') {
      ready = values.analytics && initialized;
      if (values.analytics) initializeProvider();
    }
    debug('Consent updated', values);
  }

  function initializePrivacy() {
    document.addEventListener('visitorConsentCollected', applyCustomerPrivacy);
    if (window.Shopify && typeof Shopify.loadFeatures === 'function') {
      Shopify.loadFeatures([{ name: 'consent-tracking-api', version: '0.1' }], function (error) {
        if (error) {
          debug('Customer Privacy API could not be loaded.', error);
          // Still tag Clarity sessions when privacy API is unavailable.
          whenClarityReady(applyClarityPageTags);
          return;
        }
        applyCustomerPrivacy();
      });
    } else {
      debug('Customer Privacy API is unavailable; external analytics remains disabled.');
      whenClarityReady(applyClarityPageTags);
    }
  }

  function itemFromCard(card) {
    if (!card) return null;
    return cleanItem({
      item_id: card.dataset.itemId,
      item_name: card.dataset.itemName,
      item_brand: card.dataset.itemBrand,
      item_category: card.dataset.itemCategory,
      item_variant: card.dataset.itemVariant,
      price: card.dataset.itemPrice,
      quantity: 1
    });
  }

  function visibleProductItems() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-analytics-product-card]'), 0, 24)
      .map(itemFromCard)
      .filter(Boolean);
  }

  function listName() {
    if (page.collectionTitle) return page.collectionTitle;
    if (page.type === 'search') return 'Search results';
    return page.title || 'Storefront products';
  }

  function sendInitialEvents() {
    if (initialEventsSent || (mode !== 'shopify' && !ready)) return;
    initialEventsSent = true;

    send('page_view', {
      page_title: document.title,
      page_location: window.location.href,
      page_path: window.location.pathname + window.location.search
    }, { standard: true });

    if (page.product) {
      send('view_item', ecommercePayload([page.product]), { standard: true });
    }
    if (page.type === 'cart' && cartState.items.length) {
      send('view_cart', ecommercePayload(cartState.items, cartState.value), { standard: true });
    }
    if (page.type === 'search' && page.searchTerm) {
      send('search', { search_term: page.searchTerm }, { standard: true });
      send('view_search_results', { search_term: page.searchTerm }, { standard: true });
    }

    var listedItems = visibleProductItems();
    if (listedItems.length && page.type !== 'product') {
      var list = ecommercePayload(listedItems);
      list.item_list_name = listName();
      send('view_item_list', list, { standard: true });
    }

    var accountEvent = sessionStorage.getItem('projectSkinAccountEvent');
    if (accountEvent && page.customerLoggedIn) {
      sessionStorage.removeItem('projectSkinAccountEvent');
      send(accountEvent, { method: 'Shopify customer account' }, { standard: false });
    }
  }

  function mergeAddedItems(items) {
    items.forEach(function (added) {
      var existing = cartState.items.find(function (item) { return item.item_id === added.item_id; });
      if (existing) existing.quantity += added.quantity;
      else cartState.items.push(added);
      cartState.value += added.price * added.quantity;
    });
  }

  function removedItems(previous, next) {
    return previous.items.reduce(function (removed, beforeItem) {
      var afterItem = next.items.find(function (item) {
        return (beforeItem.item_key && item.item_key === beforeItem.item_key) || item.item_id === beforeItem.item_id;
      });
      var difference = beforeItem.quantity - (afterItem ? afterItem.quantity : 0);
      if (difference > 0) removed.push(Object.assign({}, beforeItem, { quantity: difference }));
      return removed;
    }, []);
  }

  function handleCartResponse(path, response, previousCart) {
    response.clone().json().then(function (data) {
      if (path.indexOf('/cart/add') !== -1) {
        var sourceItems = Array.isArray(data.items) ? data.items : [data];
        var added = sourceItems.map(itemFromShopify).filter(Boolean);
        if (added.length) {
          mergeAddedItems(added);
          send('add_to_cart', ecommercePayload(added), { standard: true });
        }
        return;
      }

      if (path.indexOf('/cart/change') !== -1 || path.indexOf('/cart/update') !== -1) {
        var nextCart = normalizeCart(data);
        var removed = removedItems(previousCart, nextCart);
        cartState = nextCart;
        if (removed.length) send('remove_from_cart', ecommercePayload(removed), { standard: true });
      }
    }).catch(function (error) {
      debug('Cart response could not be measured.', error);
    });
  }

  if (nativeFetch) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : input && input.url;
      var parsedUrl;
      try { parsedUrl = new URL(url, window.location.origin); } catch (error) { parsedUrl = null; }
      var path = parsedUrl ? parsedUrl.pathname : '';
      var previousCart = { value: cartState.value, items: cartState.items.map(function (item) { return Object.assign({}, item); }) };
      return nativeFetch(input, init).then(function (response) {
        if (response.ok && (/\/cart\/(add|change|update)\.js$/.test(path))) {
          handleCartResponse(path, response, previousCart);
        }
        return response;
      });
    };
  } else {
    debug('Fetch instrumentation is unavailable in this browser.');
  }

  document.addEventListener('click', function (event) {
    var cardLink = event.target.closest('[data-analytics-product-card] a[href*="/products/"]');
    if (cardLink) {
      var cardItem = itemFromCard(cardLink.closest('[data-analytics-product-card]'));
      if (cardItem) {
        var selection = ecommercePayload([cardItem]);
        selection.item_list_name = listName();
        send('select_item', selection, { standard: true });
      }
    }

    if (event.target.closest('[data-account-entry-open]')) {
      send('account_panel_open', { page_path: window.location.pathname }, { standard: false });
    }
    if (event.target.closest('[data-search-open]')) {
      send('search_panel_open', { page_path: window.location.pathname }, { standard: false });
    }

    var routineTrigger = event.target.closest('[data-routine-trigger], [data-routine-step]');
    if (routineTrigger) {
      send('routine_step_selected', { step_name: (routineTrigger.textContent || '').trim() }, { standard: false });
    }

    var filterPill = event.target.closest('[data-filter-step], .ps-collection-filter-pill');
    if (filterPill) {
      send('collection_filter_click', {
        filter_value: filterPill.getAttribute('data-filter-step') || (filterPill.textContent || '').trim()
      }, { standard: false });
    }

    var skinSmart = event.target.closest('a[href*="/pages/skin-profile"], [data-skin-smart-cta], [data-ps-skin-scan]');
    if (skinSmart) {
      send('skin_analysis_click', { page_path: window.location.pathname }, { standard: false });
      clarityUpgrade('skin_analysis');
    }

    var whatsapp = event.target.closest('a[href*="api.whatsapp.com"], a[href*="wa.me"], .wa-widget, [class*="whatsapp"]');
    if (whatsapp) {
      send('whatsapp_click', { page_path: window.location.pathname }, { standard: false });
    }

    var comingSoon = event.target.closest('[data-coming-soon], [data-cs-open], .ps-cs-modal__submit');
    if (comingSoon) {
      send('coming_soon_intent', {
        label: (comingSoon.textContent || '').trim().slice(0, 80)
      }, { standard: false });
    }

    var buyNow = event.target.closest('[data-pdp-buy-now], #flo-buy-now-button, [name="flo-buy-now-button"]');
    if (buyNow && Date.now() - lastCheckoutAt > 1500) {
      lastCheckoutAt = Date.now();
      var buyItems = page.product ? [page.product] : cartState.items;
      var buyValue = page.product ? Number(page.product.price) : cartState.value;
      send('begin_checkout', ecommercePayload(buyItems, buyValue), { standard: true });
    }

    var atcButton = event.target.closest(
      'form[action*="/cart/add"] button[type="submit"], form[action*="/cart/add"] input[type="submit"], [data-add-to-cart], .ps-product__atc-form button, .pdp-sticky-atc button[type="submit"], button.pdp-atc, [name="add"]'
    );
    if (atcButton && !buyNow) {
      // Seed Clarity API detection even before /cart/add.js resolves.
      clarityEvent('add_to_cart');
      clarityUpgrade('add_to_cart');
    }

    var checkout = event.target.closest('[name="checkout"], [data-shopflo-checkout], a[href*="/checkout"]');
    if (checkout && !buyNow && Date.now() - lastCheckoutAt > 1500) {
      lastCheckoutAt = Date.now();
      send('begin_checkout', ecommercePayload(cartState.items, cartState.value), { standard: true });
    }

    var removeLink = event.target.closest('a[href*="/cart/change"]');
    if (removeLink && !removeLink.matches('[data-cart-remove]')) {
      var removeUrl = new URL(removeLink.href, window.location.origin);
      var line = number(removeUrl.searchParams.get('line'));
      var quantity = number(removeUrl.searchParams.get('quantity'));
      if (line > 0 && quantity === 0 && cartState.items[line - 1]) {
        send('remove_from_cart', ecommercePayload([cartState.items[line - 1]]), { standard: true });
      }
    }
  });

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    var action = form.getAttribute('action') || '';

    if (action.indexOf('/account/login') !== -1) {
      sessionStorage.setItem('projectSkinAccountEvent', 'login');
    } else if (action === '/account' || action.indexOf('/account?') === 0) {
      sessionStorage.setItem('projectSkinAccountEvent', 'sign_up');
    }

    if (action.indexOf('/contact') !== -1 && form.querySelector('[name="contact[email]"]')) {
      send('generate_lead', { lead_source: 'storefront_form', form_name: form.id || 'contact' }, { standard: false });
    }

    if (form.id === 'psComingSoonForm') {
      send('generate_lead', { lead_source: 'coming_soon', form_name: 'coming_soon' }, { standard: false });
    }
  });

  window.ProjectSkinAnalytics = {
    track: function (name, parameters) { send(name, parameters, { standard: false }); },
    status: function () {
      return {
        mode: mode,
        ready: ready,
        initialized: initialized,
        debug: Boolean(config.debug),
        clarity: clarityReady()
      };
    }
  };

  configNode.dataset.analyticsStatus = 'active';
  maskSensitiveForms();
  initializePrivacy();
  whenClarityReady(applyClarityPageTags);

  if (mode === 'shopify') {
    sendInitialEvents();
  }
})();
