#!/usr/bin/env python3
"""Set SEO title/description metafields + summaries for all Project Skin blog articles."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

STORE = "q9wi15-80.myshopify.com"
OUT = Path("/Users/suralal/Documents/New project/shopify-theme/docs/blog-acne-series")

# SEO title ~50-60 chars ideal; description ~150-160 chars.
# Brand suffix handled in theme for articles when missing; we include Project Skin for SERP clarity.
ARTICLES = [
    {
        "id": "gid://shopify/Article/1001732440435",
        "handle": "bemotrizinol-decoded",
        "seo_title": "Bemotrizinol Explained: New US Filter, Old India Story | Project Skin",
        "seo_description": "What bemotrizinol (Tinosorb S) actually does in sunscreen — and why Indian shoppers already know this filter. Clear science from Project Skin Journal.",
        "summary": "What bemotrizinol does at the molecular level, why the US approval matters, and what Indian sunscreen buyers should take from the story.",
    },
    {
        "id": "gid://shopify/Article/1001772941683",
        "handle": "sebum-and-acne",
        "seo_title": "Sebum and Acne: What Skin Oil Actually Does | Project Skin",
        "seo_description": "Sebum isn’t dirt — it’s oil that can clog follicles when unbalanced. Learn how sebum drives acne and what steady, science-led care helps.",
        "summary": "Sebum isn’t the enemy — unbalanced oil, clogged follicles, and inflammation are. Learn how sebum drives acne and what steady care helps.",
    },
    {
        "id": "gid://shopify/Article/1001772974451",
        "handle": "why-acne-worsens-during-adolescence",
        "seo_title": "Why Acne Worsens During Adolescence | Project Skin Journal",
        "seo_description": "Puberty hormones ramp up oil and clogged pores. Here’s why teen acne flares — and how a simple, consistent routine can help without overdoing actives.",
        "summary": "Hormones surge in puberty, oil rises, and follicles clog more easily. Why teen acne flares — and what steady, science-led care can do.",
    },
    {
        "id": "gid://shopify/Article/1001773007219",
        "handle": "microencapsulated-acne-actives-does-delivery-matter",
        "seo_title": "Microencapsulated Acne Actives: Does Delivery Matter?",
        "seo_description": "Same active, different results: delivery systems like microencapsulation can improve tolerability and consistency for acne-prone skin.",
        "summary": "Acne actives only help if they reach the right place with less irritation. Why delivery systems like microencapsulation matter.",
    },
    {
        "id": "gid://shopify/Article/1001773039987",
        "handle": "salicylic-acid-for-acne-how-does-it-work",
        "seo_title": "Salicylic Acid for Acne: How BHA Works | Project Skin",
        "seo_description": "Salicylic acid is oil-soluble and can clear congested pores. Learn how BHA works, how often to use it, and how to avoid over-exfoliating.",
        "summary": "Salicylic acid (BHA) is oil-soluble and can work inside pores. How it helps acne, how to use it, and how to avoid over-exfoliating.",
    },
    {
        "id": "gid://shopify/Article/1001773072755",
        "handle": "why-acne-causes-post-inflammatory-hyperpigmentation",
        "seo_title": "Why Acne Causes PIH (Dark Marks) | Project Skin Journal",
        "seo_description": "Post-inflammatory hyperpigmentation is common on Indian skin after acne. Learn why marks linger, why SPF matters, and how to fade them more safely.",
        "summary": "Acne marks aren’t always scars — many are PIH. Why Indian skin is prone to it and how to fade marks more safely.",
    },
    {
        "id": "gid://shopify/Article/1001773105523",
        "handle": "skincare-and-acne",
        "seo_title": "Skincare and Acne: Build a Routine That Clears Skin",
        "seo_description": "A clear acne routine is simple: cleanse, treat, moisturise, protect. Build a research-minded line-up you can stick with for weeks.",
        "summary": "Acne routines fail when they’re chaotic. A simple order — cleanse, treat, moisturise, protect — and stick with it.",
    },
    {
        "id": "gid://shopify/Article/1001773138291",
        "handle": "why-switching-products-every-week-doesnt-help",
        "seo_title": "Why Switching Skincare Weekly Doesn’t Help Acne",
        "seo_description": "Acne actives need weeks, not weekends. Product-hopping resets progress — here’s how to evaluate a formula like a scientist.",
        "summary": "Acne routines need weeks, not weekends. Why product-hopping resets progress and how to evaluate a formula fairly.",
    },
    {
        "id": "gid://shopify/Article/1001773171059",
        "handle": "can-you-combine-acne-actives",
        "seo_title": "Can You Combine Acne Actives? Safe Layering Guide",
        "seo_description": "Yes — carefully. Learn which acne actives pair well, which clash, and how to layer without wrecking your barrier.",
        "summary": "Yes — sometimes. Which acne actives pair well, which clash on skin, and how to layer without destroying your barrier.",
    },
    {
        "id": "gid://shopify/Article/1001773203827",
        "handle": "acne-myths",
        "seo_title": "Acne Myths That Keep Breakouts Around Longer",
        "seo_description": "Dirty skin, toothpaste on pimples, skipping moisturiser — common acne myths waste time. Here’s what research-minded care actually says.",
        "summary": "Dirty skin, toothpaste on pimples, skipping moisturiser — myths that delay real acne care. What the science actually says.",
    },
    {
        "id": "gid://shopify/Article/1001773236595",
        "handle": "types-of-acne",
        "seo_title": "Types of Acne Explained: Comedones to Cysts | Project Skin",
        "seo_description": "Blackheads, whiteheads, papules, pustules, nodules, cysts — acne isn’t one thing. Identify the type so treatment gets more precise.",
        "summary": "Comedones, papules, pustules, nodules, cysts — acne isn’t one thing. Learn the types so care gets more precise.",
    },
]


def shopify(query: str, variables: dict) -> dict:
    qf = OUT / "_seo_q.graphql"
    vf = OUT / "_seo_v.json"
    qf.write_text(query)
    vf.write_text(json.dumps(variables))
    r = subprocess.run(
        [
            "shopify",
            "store",
            "execute",
            "--store",
            STORE,
            "--allow-mutations",
            "--query-file",
            str(qf),
            "--variable-file",
            str(vf),
            "--json",
        ],
        capture_output=True,
        text=True,
    )
    out = r.stdout + "\n" + r.stderr
    start, end = out.find("{"), out.rfind("}")
    if start < 0:
        raise RuntimeError(out)
    return json.loads(out[start : end + 1])


def unwrap(data: dict, key: str):
    if key in data:
        return data[key]
    if isinstance(data.get("data"), dict) and key in data["data"]:
        return data["data"][key]
    return data


def main():
    metafields = []
    for art in ARTICLES:
        metafields.extend(
            [
                {
                    "ownerId": art["id"],
                    "namespace": "global",
                    "key": "title_tag",
                    "type": "single_line_text_field",
                    "value": art["seo_title"][:70],
                },
                {
                    "ownerId": art["id"],
                    "namespace": "global",
                    "key": "description_tag",
                    "type": "multi_line_text_field",
                    "value": art["seo_description"][:160],
                },
            ]
        )

    # Batch metafieldsSet (Shopify allows up to 25 per call; we have 22)
    print("Setting SEO metafields...")
    result = unwrap(
        shopify(
            """
mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) {
    metafields { namespace key value }
    userErrors { field message code }
  }
}
""",
            {"metafields": metafields},
        ),
        "metafieldsSet",
    )
    errs = result.get("userErrors") or []
    if errs:
        print("METAFIELD ERRORS:", errs)
    else:
        print(f"  set {len(result.get('metafields') or [])} metafields")

    print("Updating summaries...")
    for art in ARTICLES:
        upd = unwrap(
            shopify(
                """
mutation($id: ID!, $article: ArticleUpdateInput!) {
  articleUpdate(id: $id, article: $article) {
    article { handle summary }
    userErrors { field message }
  }
}
""",
                {"id": art["id"], "article": {"summary": art["summary"]}},
            ),
            "articleUpdate",
        )
        errs = upd.get("userErrors") or []
        if errs:
            print(f"  FAIL {art['handle']}: {errs}")
        else:
            print(f"  OK {art['handle']}")

    (OUT / "seo_manifest.json").write_text(json.dumps(ARTICLES, indent=2), encoding="utf-8")
    print("Wrote seo_manifest.json")


if __name__ == "__main__":
    main()
