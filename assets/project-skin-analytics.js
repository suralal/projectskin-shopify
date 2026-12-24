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
  var clarityProjectId = String((config.clarity && config.clarity.projectId) || '').trim();
  configNode.dataset.analyticsMode = mode;
  configNode.dataset.analyticsStatus = 'initializing';
  var ready = mode === 'shopify';
  var initialized = false;
  var initialEventsSent = false;
  var clarityTagsSent = false;
  var clarityBootstrapped = false;
  var privacyResolved = false;
  var analyticsAllowed = true;
  var lastCheckoutAt = 0;
  var lastFlexyPurchaseAt = 0;
  var cartState = normalizeCart(page.cart || {});
  var nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  var viewedPromotions = {};
  var selectedPromotions = {};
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

      // Persist seasonal codes from /discount/DIWALI20 (and promo data attrs).
      var discountMatch = window.location.pathname.match(/^\/discount\/([^/?#]+)/i);
      if (discountMatch && discountMatch[1]) {
        sessionStorage.setItem('ps_coupon', decodeURIComponent(discountMatch[1]).toUpperCase());
        hasNew = true;
      }

      if (hasNew && Object.keys(captured).length > 0 && !sessionStorage.getItem('ps_utm_synced')) {
        sessionStorage.setItem('ps_utm_synced', 'true');
        var attrs = Object.assign({}, captured);
        var coupon = sessionStorage.getItem('ps_coupon');
        if (coupon) attrs.discount_code = coupon;
        fetch('/cart/update.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ attributes: attrs })
        }).catch(function () {});
      }
      return captured;
    } catch (e) {
      return {};
    }
  }
  var utmState = captureUtms();

  function storedCoupon() {
    try {
      return sessionStorage.getItem('ps_coupon') || '';
    } catch (e) {
      return '';
    }
  }

  function rememberCoupon(code) {
    if (!code) return;
    try {
      sessionStorage.setItem('ps_coupon', String(code).toUpperCase());
    } catch (e) {}
  }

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

  function validClarityId(value) {
    return /^[a-z0-9]+$/i.test(value || '');
  }

  /**
   * Shopify's Microsoft Clarity app registers a web pixel, but the Clarity SDK
   * often never loads (no clarity.ms network calls). Bootstrap the official tag
   * ourselves once analytics consent is granted so recordings actually start.
   */
  function loadClarity() {
    if (!clarityEnabled || clarityBootstrapped) return;
    if (!validClarityId(clarityProjectId)) {
      debug('Clarity is inactive because the project ID is missing or invalid.');
      return;
    }
    if (typeof window.clarity === 'function') {
      clarityBootstrapped = true;
      debug('Clarity already present on page.');
      return;
    }
    clarityBootstrapped = true;
    (function (c, l, a, r, i, t, y) {
      c[a] =
        c[a] ||
        function () {
          (c[a].q = c[a].q || []).push(arguments);
        };
      t = l.createElement(r);
      t.async = 1;
      t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0];
      y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', clarityProjectId);
    debug('Clarity tag requested', { projectId: clarityProjectId });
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
    if (analyticsAllowed) loadClarity();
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
          // Still bootstrap Clarity when privacy API is unavailable.
          loadClarity();
          whenClarityReady(applyClarityPageTags);
          return;
        }
        applyCustomerPrivacy();
      });
    } else {
      debug('Customer Privacy API is unavailable; loading Clarity without consent gate.');
      loadClarity();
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

    // Skin Twin launch / scan landers are lead intent.
    if (
      page.path &&
      (/\/pages\/start-skin-twin/i.test(page.path) ||
        (/\/pages\/skin-profile/i.test(page.path) && /[?&]go=scan(?:&|$)/i.test(window.location.search)))
    ) {
      send('generate_lead', {
        lead_source: 'skin_twin',
        form_name: 'skin_twin_landing',
        page_path: page.path
      }, { standard: false });
    }

    // First visible Diwali / promo slide (in case slider event already fired before boot).
    var firstPromo = document.querySelector(
      '.ps-promo-banner__slide[data-ps-promotion-id]:not([hidden])[aria-hidden="false"], .ps-promo-banner__slide[data-ps-promotion-id]:not([hidden])'
    );
    if (firstPromo) trackPromoView(firstPromo);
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

  function promotionFromSlide(slide) {
    if (!slide || !slide.dataset) return null;
    var promotionId = slide.dataset.psPromotionId || slide.dataset.heroPalette || '';
    if (!promotionId) return null;
    return {
      promotion_id: String(promotionId),
      promotion_name: slide.dataset.psPromotionName || slide.dataset.heroPalette || 'Promo banner',
      creative_name: slide.dataset.psCreativeName || slide.dataset.heroPalette || '',
      creative_slot: slide.dataset.psCreativeSlot || 'home_hero',
      coupon: slide.dataset.psPromotionCoupon || ''
    };
  }

  function promotionPayload(promo) {
    return {
      creative_name: promo.creative_name,
      creative_slot: promo.creative_slot,
      promotion_id: promo.promotion_id,
      promotion_name: promo.promotion_name,
      items: []
    };
  }

  function trackPromoView(slide) {
    var promo = promotionFromSlide(slide);
    if (!promo) return;
    var key = promo.promotion_id + '|' + promo.creative_name;
    if (viewedPromotions[key]) return;
    viewedPromotions[key] = true;
    if (promo.coupon) rememberCoupon(promo.coupon);
    send('view_promotion', promotionPayload(promo), { standard: true });
  }

  function trackPromoSelect(slide) {
    var promo = promotionFromSlide(slide);
    if (!promo) return;
    var key = promo.promotion_id + '|' + promo.creative_name;
    if (selectedPromotions[key]) return;
    selectedPromotions[key] = true;
    if (promo.coupon) rememberCoupon(promo.coupon);
    send('select_promotion', promotionPayload(promo), { standard: true });
  }

  function beginCheckoutFromCart(source) {
    if (Date.now() - lastCheckoutAt <= 1500) return;
    lastCheckoutAt = Date.now();
    var payload = ecommercePayload(cartState.items, cartState.value);
    var coupon = storedCoupon();
    if (coupon) payload.coupon = coupon;
    if (source) payload.checkout_source = source;
    send('begin_checkout', payload, { standard: true });
  }

  function purchaseFromFlexy() {
    // Shopify Google & YouTube / custom pixel owns purchase — avoid doubles.
    if (mode === 'shopify') {
      send('flexype_order_complete', {
        value: cartState.value,
        currency: currency,
        coupon: storedCoupon() || undefined,
        item_count: cartState.items.length
      }, { standard: false });
      clarityUpgrade('purchase');
      return;
    }

    if (Date.now() - lastFlexyPurchaseAt < 5000) return;
    lastFlexyPurchaseAt = Date.now();

    var dedupeKey = 'ps_flexy_purchase_' + Math.round(cartState.value * 100) + '_' + cartState.items.map(function (item) {
      return item.item_id + 'x' + item.quantity;
    }).join('-');
    try {
      if (sessionStorage.getItem(dedupeKey)) return;
      sessionStorage.setItem(dedupeKey, '1');
    } catch (e) {}

    var payload = ecommercePayload(cartState.items, cartState.value);
    payload.transaction_id = 'flexy_' + Date.now();
    var coupon = storedCoupon();
    if (coupon) payload.coupon = coupon;
    send('purchase', payload, { standard: true });
  }

  document.addEventListener('ps-promo:slide-change', function (event) {
    trackPromoView(event.detail && event.detail.slide);
  });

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

    var promoLink = event.target.closest('[data-ps-promotion-link], [data-ps-promotion-id] a');
    if (promoLink) {
      var promoSlide = promoLink.closest('[data-ps-promotion-id]');
      trackPromoSelect(promoSlide);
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

    var skinSmart = event.target.closest(
      'a[href*="/pages/skin-profile"], a[href*="/pages/start-skin-twin"], a[href*="scan.theprojectskin.com"], [data-skin-smart-cta], [data-ps-skin-scan]'
    );
    if (skinSmart) {
      send('skin_analysis_click', { page_path: window.location.pathname }, { standard: false });
      send('generate_lead', {
        lead_source: 'skin_twin',
        form_name: 'skin_twin_cta',
        page_path: window.location.pathname
      }, { standard: false });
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

    var flexyBtn = event.target.closest('.flexy-btn, [data-flexy-type]');
    if (flexyBtn) {
      beginCheckoutFromCart(flexyBtn.getAttribute('data-flexy-type') === 'buynow' ? 'flexype_buynow' : 'flexype_checkout');
    }

    var buyNow = event.target.closest('[data-pdp-buy-now], #flo-buy-now-button, [name="flo-buy-now-button"]');
    if (buyNow && !flexyBtn && Date.now() - lastCheckoutAt > 1500) {
      lastCheckoutAt = Date.now();
      var buyItems = page.product ? [page.product] : cartState.items;
      var buyValue = page.product ? Number(page.product.price) : cartState.value;
      var buyPayload = ecommercePayload(buyItems, buyValue);
      var buyCoupon = storedCoupon();
      if (buyCoupon) buyPayload.coupon = buyCoupon;
      send('begin_checkout', buyPayload, { standard: true });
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
    if (checkout && !buyNow && !flexyBtn) {
      beginCheckoutFromCart('shopify_checkout');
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

    if (form.id === 'ProjectSkinConsultation' || form.id === 'ProjectSkinConsultationPack') {
      send('generate_lead', {
        lead_source: 'consultation',
        form_name: form.id
      }, { standard: false });
    } else if (action.indexOf('/contact') !== -1 && form.querySelector('[name="contact[email]"]')) {
      send('generate_lead', { lead_source: 'storefront_form', form_name: form.id || 'contact' }, { standard: false });
    }

    if (form.id === 'psComingSoonForm') {
      send('generate_lead', { lead_source: 'coming_soon', form_name: 'coming_soon' }, { standard: false });
    }
  });

  // FlexyPe posts SUCCESS with no order id — capture cart before SDK clears it.
  window.addEventListener('message', function (event) {
    var raw = typeof event.data === 'string' ? event.data : '';
    if (!raw || raw.indexOf('flexy-checkout-success') === -1) return;
    purchaseFromFlexy();
  });

  window.ProjectSkinAnalytics = {
    track: function (name, parameters) { send(name, parameters, { standard: false }); },
    trackPromotionView: trackPromoView,
    trackPromotionSelect: trackPromoSelect,
    status: function () {
      return {
        mode: mode,
        ready: ready,
        initialized: initialized,
        debug: Boolean(config.debug),
        clarity: clarityReady(),
        coupon: storedCoupon() || null
      };
    }
  };

  configNode.dataset.analyticsStatus = 'active';
  maskSensitiveForms();

  // Boot privacy + initial page tags after LCP-friendly idle/interaction.
  // Event listeners above stay registered immediately so ATC/checkout are never missed.
  (function scheduleAnalyticsBoot() {
    var booted = false;
    function boot() {
      if (booted) return;
      booted = true;
      initializePrivacy();
      whenClarityReady(applyClarityPageTags);
      if (mode === 'shopify') {
        sendInitialEvents();
      } else if (mode === 'ga4' || mode === 'gtm') {
        // External tags only after consent resolves inside initializePrivacy.
        // If privacy API is missing, do not auto-load vendors.
      }
    }
    function onIdle(fn) {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(fn, { timeout: 4000 });
      } else {
        window.setTimeout(fn, 2000);
      }
    }
    onIdle(boot);
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (evt) {
      window.addEventListener(evt, boot, { once: true, passive: true });
    });
  })();
})();
