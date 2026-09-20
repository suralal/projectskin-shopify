# Font strategy: device QA checklist

The theme setting **Theme settings → Typography → Font strategy** picks one of three looks:

| Strategy | Body / UI text | Headings |
|---|---|---|
| `brand` (default) | Instrument Sans | Fraunces |
| `hybrid` | Device font (San Francisco / Roboto / OEM / Segoe UI) | Fraunces |
| `system` | Device font | Device font (not tuned, not recommended) |

## Testing without changing the theme setting

Add these to any storefront or preview URL:

- `?font_strategy=hybrid` (or `brand`, `system`) switches only your browser tab and stays on while you browse; `?font_strategy=reset` clears it.
- `?font_debug=1` shows a badge (bottom-left) with the active strategy, the **detected device font**, viewport and browser, plus links to flip strategies. `?font_debug=0` or the "hide" link removes it.

Other visitors are never affected. Preview link: `https://q9wi15-80.myshopify.com/?preview_theme_id=194798879091&font_strategy=hybrid&font_debug=1`

## Devices

Already checked: headless Chrome on macOS (San Francisco and a Roboto stand-in) at 360/390/1440px; iOS 18.7 Safari in the Simulator (iPhone 16e).

| # | Device / browser | Why it matters | Detected font (from badge) | Pass? | Notes |
|---|---|---|---|---|---|
| 1 | iPhone, Safari | Real iOS rendering | | | |
| 2 | Samsung Galaxy, Samsung Internet | Largest Android share in India; own browser | | | |
| 3 | Samsung Galaxy, Chrome | Same phone, different engine | | | |
| 4 | Samsung Galaxy with a custom font set (Settings → Display → Font style) | Users can pick any font | | | |
| 5 | Xiaomi / Redmi (MIUI / HyperOS), Chrome | MiSans may replace Roboto | | | |
| 6 | Oppo / Vivo / Realme, Chrome | OPPOSans / OEM fonts | | | |
| 7 | Pixel or stock Android, Chrome | Baseline Roboto | | | |
| 8 | Windows laptop, Chrome or Edge | Segoe UI | | | |
| 9 | Mac, Safari | San Francisco on desktop | | | |

## On each device, compare `brand` then `hybrid`

Use the badge links to flip between them on the same screen.

1. **Home:** header nav, hero text, "Personalised for your city" block, bestseller cards (subtitle truncates with "…" on phones, which is expected).
2. **Collection (`/collections/all`):** product card titles, prices never split after "Rs.", size badge sits beside or under the price, "Add to cart" button text on one line.
3. **Product page:** title (Fraunces stays), short description, price, size pills, add-to-cart bar, tabs, reviews block.
4. **Cart drawer and `/cart`:** line items, totals, checkout button.
5. **Article (`/blogs/news/acne-myths`):** body text readability, headings, links.
6. **Journal piece (bemotrizinol article):** mono labels switch to the device mono font in hybrid.
7. **Forms:** search box, consultation form, newsletter field.
8. **Symbols:** ₹ / "Rs.", ™, ·, emoji and any Hindi text display correctly with no empty boxes.

**Fail if:** text overlaps or gets cut off, buttons wrap to two lines, a price splits, empty-box glyphs appear, or the detected font looks unexpected (e.g. a decorative user-chosen font on Samsung).

**Record for OEM phones:** the detected font name. "unknown OEM font" means the phone swapped in its own font. Take a screenshot so we can judge whether hybrid still looks on-brand there.
