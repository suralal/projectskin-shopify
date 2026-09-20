# Project Skin analytics setup

The theme supports one analytics provider at a time for Google. Microsoft Clarity runs alongside it as a behavioral layer (session recordings, heatmaps, custom tags/events).

Keeping a single owner for GA4 prevents duplicate page views, cart events, and purchases.

## Recommended: Shopify Google & YouTube app

1. In Shopify Admin, install or open **Google & YouTube**.
2. Connect the correct Google account and GA4 web stream.
3. In **Online Store > Themes > Customize > Theme settings > Analytics & tracking**, keep **Tracking provider** set to **Shopify Google & YouTube app**.
4. Leave the GA4 and GTM fields blank.
5. Test the storefront with Google Analytics DebugView and Shopify Pixel Helper.

This is the preferred production setup because Shopify can measure the complete checkout journey, including purchase events that happen outside the theme.

## Microsoft Clarity (Shopify app + theme bridge)

Clarity is installed via the **Microsoft Clarity** Shopify app. The theme bridge in `assets/project-skin-analytics.js` optimizes what you can filter and prioritize.

### Already automated by the theme

- **Consent sync** — Shopify Customer Privacy → Clarity `consentv2` (`analytics_Storage` / `ad_Storage`)
- **Page tags** — `page_type`, `template`, `product_handle`, `product_type`, `collection_handle`, `article_handle`, `customer_state`, `cart_value_bucket`, UTMs
- **Mirrored events** — every storefront analytics event also fires `clarity('event', …)`
- **Session upgrade** — `add_to_cart`, `begin_checkout`, `generate_lead`, `purchase`, and skin-analysis clicks call `clarity('upgrade', …)` so conversion journeys survive sampling
- **PII masking** — contact, consultation, coming-soon, and PDP question forms use `data-clarity-mask="true"` (plus automatic form detection)

### Clarity dashboard checklist (manual, once)

1. **Settings → Setup** — enable Consent Mode (cookies off until consent) so the theme `consentv2` signal is respected.
2. **Settings → Setup** — keep bot filtering on.
3. **Settings → Integrations** — connect Google Analytics so recordings link to GA sessions.
4. **Filters / Smart events** — confirm events like `add_to_cart`, `begin_checkout`, `skin_analysis_click`, `whatsapp_click` appear after a test journey.
5. **Funnels** — create:
   - Home → PDP → ATC → Checkout
   - Journal/Article → PDP → ATC
   - Skin analysis → PDP → ATC
6. Review heatmaps weekly on: homepage promo, PDP ATC/Buy now, collection filters, cart, blog article layout, WhatsApp widget.

### Verify in the browser

1. Open the storefront, accept cookies if prompted.
2. DevTools → Network → confirm `clarity.ms/collect` requests.
3. Console:

```js
clarity('metadata', (d, upgrade, consent) => console.log({ upgrade, consent }), false, true, true);
ProjectSkinAnalytics.status();
```

## Advanced: GTM custom pixel

Use this only when the Google & YouTube app does not meet the tracking requirements.

1. Keep the theme provider set to **Shopify Google & YouTube app** so the theme does not load a second Google tag.
2. In Shopify Admin, go to **Settings > Customer events**.
3. Add a custom pixel named **Project Skin GTM**.
4. Paste the contents of `docs/project-skin-gtm-custom-pixel.js`.
5. Replace `GTM-XXXXXXX` with the production GTM container ID.
6. Connect and test the pixel with Shopify Pixel Helper.
7. In GTM, map the pushed event names to GA4 event tags.

Do not run the Google & YouTube GA4 connection and a GTM-managed GA4 configuration at the same time unless GTM is explicitly configured not to resend Shopify ecommerce events.

## Direct GA4 fallback

Direct GA4 mode is useful for a staging storefront or a store that cannot install the Google channel. It measures storefront behavior but cannot guarantee checkout completion or purchase tracking.

1. Select **Direct Google Analytics 4** in the theme analytics settings.
2. Enter the `G-` measurement ID.
3. Enable debug mode temporarily and confirm events in GA4 DebugView.
4. Disable debug mode before launch.

## Events

The storefront integration supports:

- `page_view`
- `view_item_list`
- `select_item`
- `view_item`
- `view_cart`
- `add_to_cart`
- `remove_from_cart`
- `begin_checkout`
- `search` and `view_search_results`
- `login` and `sign_up`
- `generate_lead`
- `collection_filter_click`
- `skin_analysis_click`
- `whatsapp_click`
- `coming_soon_intent`
- `account_panel_open` / `search_panel_open` / `routine_step_selected`

The custom pixel adds checkout-safe events:

- `add_shipping_info`
- `add_payment_info`
- `purchase`

No email address, phone number, street address, or customer name is sent by the supplied implementation.
