# Merchant Center → Minimalist-style brand / store panel

Goal: when people search **The Project Skin** / **Project Skin**, show a rich store card like Minimalist (logo, products, Free delivery, Returns, website CTA) — **not** the Bangalore clinic Maps panel.

Theme prerequisites are live:

- Product feed brand = `The Project Skin`
- Handling / transit times on feed shipping
- `Organization` + `OnlineStore` schema with return + shipping policy URLs
- Product offers include delivery time + return policy

Feed URL (theme):  
`https://theprojectskin.com/collections/all?view=google-merchant-feed`

---

## A. Preferred path — Shopify Google & YouTube (syncs Merchant Center)

1. Shopify Admin → **Settings → Apps** → install / open **Google & YouTube**.
2. Connect the Google account that should own Merchant Center.
3. Create or link a **Merchant Center** account for `theprojectskin.com`.
4. Complete **Business information** verification (domain, business details).
5. Enable **Free listings** (and Shopping ads if you want paid).
6. Confirm products sync and show **Approved** (fix disapprovals: missing GTIN, image, price, availability).
7. In Merchant Center → **Shipping and returns**:
   - Country: **India**
   - Match website: processing 1–2 days, transit ~2–7 days, free shipping if that is true on-site
   - Return window **30 days**, method mail, fees as on [Refund policy](https://theprojectskin.com/policies/refund-policy)
   - Policy URLs must match live pages (no login wall)
8. Product **brand** attribute: set storewide vendor / brand override to **The Project Skin** (Shopify product vendor + channel brand rules).
9. Wait for crawl (often days). Then Google Search → exact brand name → look for **Manage this brand profile** while signed in as Merchant Center **super admin**.
10. Claim → upload brand images, short description, promotions (Minimalist-style visuals).

Claim docs:  
https://support.google.com/brandprofile/answer/15662376

If the manage button is missing: account is not eligible yet — keep feed healthy and recheck monthly. Eligibility is selective.

---

## B. Fallback — custom feed only

Use only if Google & YouTube cannot connect.

1. Merchant Center → **Products → Feeds** → add primary feed (IN / INR).
2. Scheduled fetch:  
   `https://theprojectskin.com/collections/all?view=google-merchant-feed`
3. Same shipping / returns setup as §A.
4. Fix item issues until ≥ most SKUs are approved.

---

## C. Office address (optional Maps Business Profile)

Only if customers can visit the office during published hours:

1. [business.google.com](https://business.google.com) → add **your** office (never the HSR clinic address).
2. Category accurate to visits (e.g. Cosmetics store / Corporate office).
3. Same brand name **The Project Skin**, website theprojectskin.com, photos of *your* space.
4. Verify by postcard / video / phone as Google asks.

Staff-only offices → skip GBP; rely on brand/store panel only.

---

## D. Hold both brand queries

| Query | Action |
| --- | --- |
| `the project skin` | Primary brand panel + organic |
| `project skin` | Organic (already strong) + brand panel when claimed + optional brand Search ads |

Also update Shopify **store name** and product **vendor** to The Project Skin so the channel feed matches schema.

---

## E. Checklist before expecting the Minimalist card

- [ ] Merchant Center verified  
- [ ] Free listings on; products approved  
- [ ] Shipping + returns configured and equal to website  
- [ ] Brand = The Project Skin everywhere (MC + vendor + schema)  
- [ ] High-quality product images in feed  
- [ ] Reviews flowing (Judge.me) for rating chip when eligible  
- [ ] Search exact brand for **Manage this brand profile**  
- [ ] Claimed and brand imagery uploaded  

The Bangalore clinic Maps card can still appear for local intent — that is separate from your ecommerce brand panel.
