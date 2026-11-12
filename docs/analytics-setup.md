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
- `begin_checkout` (Shopify checkout **and** FlexyPe `.flexy-btn` / Buy now)
- `view_promotion` / `select_promotion` (homepage promo banner, including Diwali)
- `search` and `view_search_results`
- `login` and `sign_up`
- `generate_lead` (consultation, contact, coming soon, Skin Twin CTA / landers)
- `flexype_order_complete` (Shopify-app mode only — Clarity upgrade; purchase stays with the pixel)
- `collection_filter_click`
- `skin_analysis_click`
- `whatsapp_click`
- `coming_soon_intent`
- `account_panel_open` / `search_panel_open` / `routine_step_selected`

The custom pixel adds checkout-safe events:

- `add_shipping_info`
- `add_payment_info`
- `purchase` (includes `transaction_id` + `coupon` when Shopify exposes discount applications)

Seasonal codes from `/discount/DIWALI20` (and Diwali banner `data-ps-promotion-coupon`) are stored in `sessionStorage` as `ps_coupon` and attached to `begin_checkout` / fallback `purchase` when present.

No email address, phone number, street address, or customer name is sent by the supplied implementation.

## FlexyPe + purchase ownership

FlexyPe runs checkout in an iframe and posts `flexy-checkout-success` when an order completes.

| Theme analytics mode | On FlexyPe SUCCESS |
| --- | --- |
| **Shopify Google & YouTube app** (recommended) | Fires `flexype_order_complete` only. **Do not** also send `purchase` from the theme — Shopify `checkout_completed` / Google channel owns revenue. |
| **Direct GA4 / GTM** | Fires a deduped `purchase` with cart snapshot + `transaction_id` (`flexy_<timestamp>`) and optional `coupon`. Prefer wiring the GTM custom pixel so real Shopify order ids replace this fallback. |

If you use both a GTM custom pixel **and** Direct GA4 theme tags, you will double-count. Pick one purchase path.

## GA4 Admin checklist (key events)

Mark as **key events** (conversions):

1. `purchase` — primary revenue
2. `generate_lead` — consultation + Skin Twin

Keep as funnel events (not key events unless you explicitly want volume KPIs):

- `add_to_cart`, `begin_checkout`, `view_promotion`, `select_promotion`

After deploy, verify in **Admin → Events** and **DebugView**:

1. Homepage → Diwali slide visible → `view_promotion` (`promotion_id=diwali_20`)
2. Click Diwali banner → `select_promotion`
3. FlexyPe Buy now / Checkout → `begin_checkout` with `checkout_source=flexype_*`
4. Consultation form submit → `generate_lead` (`lead_source=consultation`)
5. Skin Twin CTA → `generate_lead` (`lead_source=skin_twin`)
6. Completed order → one `purchase` with stable `transaction_id` (Shopify order id when using the pixel)

## Weekly reporting (manual)

1. Sessions by first-user channel group  
2. Key events + conversion rate by channel (Organic Search focus)  
3. Landing page → purchase path (organic only)  
4. GA4 purchases vs Shopify orders (±5% target)  
5. Diwali `view_promotion` / `select_promotion` vs DIWALI20 orders  
6. Log anomalies (date, metric, verdict) when Home insights fire  
