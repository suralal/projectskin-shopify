#!/usr/bin/env python3
"""Generate and publish Project Skin acne literacy blog series to Shopify."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

BLOG_ID = "gid://shopify/Blog/123441578355"
STORE = "q9wi15-80.myshopify.com"
AUTHOR = "project SKIN"
OUT_DIR = Path(__file__).resolve().parent

BASE = "https://theprojectskin.com"
PRODUCTS = {
    "cleanser": f"{BASE}/products/refreshing-cleanser-acne-prone-skin",
    "serum": f"{BASE}/products/5-niacinamide-serum-acne-prone-skin",
    "moisturiser": f"{BASE}/products/calming-moisturiser-acne-prone-skin",
    "sunscreen": f"{BASE}/products/protecting-sunscreen-acne-prone-skin",
    "boba": f"{BASE}/products/active-boba-encapsulated-cream-acne-prone-skin",
    "clear_seal": f"{BASE}/products/clear-seal",
    "kit": f"{BASE}/products/project-skin-complete-4-step-skincare-routine-kit",
    "acne": f"{BASE}/pages/acne",
    "ingredients": f"{BASE}/pages/ingredients",
    "pigmentation": f"{BASE}/pages/pigmentation",
    "journal": f"{BASE}/pages/journal",
}

LINKS = {
    "sebum": f"{BASE}/blogs/news/sebum-and-acne",
    "adolescence": f"{BASE}/blogs/news/why-acne-worsens-during-adolescence",
    "delivery": f"{BASE}/blogs/news/microencapsulated-acne-actives-does-delivery-matter",
    "bha": f"{BASE}/blogs/news/salicylic-acid-for-acne-how-does-it-work",
    "pih": f"{BASE}/blogs/news/why-acne-causes-post-inflammatory-hyperpigmentation",
    "skincare": f"{BASE}/blogs/news/skincare-and-acne",
    "switching": f"{BASE}/blogs/news/why-switching-products-every-week-doesnt-help",
    "combine": f"{BASE}/blogs/news/can-you-combine-acne-actives",
    "myths": f"{BASE}/blogs/news/acne-myths",
    "types": f"{BASE}/blogs/news/types-of-acne",
}


def p(text: str) -> str:
    return f"<p>{text}</p>"


def h2(text: str) -> str:
    return f"<h2>{text}</h2>"


def h3(text: str) -> str:
    return f"<h3>{text}</h3>"


def ul(items: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"


def a(href: str, label: str) -> str:
    return f'<a href="{href}">{label}</a>'


def related(*keys: str) -> str:
    items = []
    for k in keys:
        if k in LINKS:
            title_map = {
                "sebum": "Sebum and acne",
                "adolescence": "Why acne worsens during adolescence",
                "delivery": "Microencapsulated acne actives",
                "bha": "Salicylic acid for acne",
                "pih": "Why acne causes PIH",
                "skincare": "Skincare and acne",
                "switching": "Why switching products every week doesn’t help",
                "combine": "Can you combine acne actives?",
                "myths": "Acne myths",
                "types": "Types of acne",
            }
            items.append(a(LINKS[k], title_map[k]))
    return (
        h2("Keep reading")
        + p("More from the project SKIN acne literacy series:")
        + ul(items)
    )


def soft_close(extra: str = "") -> str:
    return (
        h2("Where project SKIN fits")
        + p(
            "project SKIN builds formulas for acne-prone Indian skin: calm cleansing, "
            "measured actives, barrier support, and daily SPF — not a new miracle every week. "
            f"Explore our {a(PRODUCTS['acne'], 'acne literacy')} pages, "
            f"the {a(PRODUCTS['ingredients'], 'ingredient library')}, "
            f"or start with a steady routine like the {a(PRODUCTS['kit'], '4-step kit')}."
            + ((" " + extra) if extra else "")
        )
    )


ARTICLES = []


def add(**kwargs):
    ARTICLES.append(kwargs)


# ---------------------------------------------------------------------------
# 1) Sebum and acne
# ---------------------------------------------------------------------------
add(
    handle="sebum-and-acne",
    title="Sebum and Acne: What Skin Oil Actually Does",
    summary=(
        "Sebum isn’t the enemy — unbalanced oil, clogged follicles, and inflammation are. "
        "Learn how sebum drives acne and what steady care actually helps."
    ),
    tags=["acne", "sebum", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "If you have acne, you’ve probably been told your skin is “too oily.” "
                "That advice is half right and half harmful. Sebum — the oil your sebaceous glands make — "
                "is not a design flaw. It’s part of how skin stays flexible, protected, and less permeable to irritants. "
                "Acne begins when sebum, dead cells, microbes, and inflammation collide inside a follicle."
            ),
            h2("What sebum is doing on your face"),
            p(
                "Sebaceous glands sit next to hair follicles and release a mix of lipids (triglycerides, wax esters, squalene, and more). "
                "On a healthy surface, that film slows water loss and supports the barrier. "
                "Problems start when output rises sharply, composition shifts, or the follicle mouth gets blocked. "
                "Then sebum becomes fuel for congestion: a closed comedone, an open blackhead, or an inflamed papule."
            ),
            h2("Why “strip the oil” backfires"),
            p(
                "Harsh foaming cleansers and alcohol toners can leave skin temporarily matte — then oilier. "
                "When the barrier is disrupted, skin often responds with more irritation and rebound shine. "
                "For acne-prone skin, the goal is not zero sebum. It is calmer follicles: gentle cleansing, "
                "ingredients that dissolve sticky debris inside pores, and actives that lower inflammation without wrecking the barrier."
            ),
            h2("Sebum, Cutibacterium, and inflammation"),
            p(
                "Cutibacterium acnes (formerly Propionibacterium) lives on most people’s skin. "
                "In a congested follicle, bacterial metabolism of sebum can amplify inflammation. "
                "That’s why acne is not only “dirt” and not only “oil.” It’s a small, sealed ecosystem gone wrong. "
                f"Understanding {a(LINKS['types'], 'types of acne')} helps you match the problem to the right tools."
            ),
            h2("What actually helps"),
            ul(
                [
                    "Cleanse gently twice daily — remove excess oil without squeaky-tight skin.",
                    f"Use pore-clearing actives such as {a(LINKS['bha'], 'salicylic acid')} when appropriate.",
                    "Moisturise. Hydrated, intact skin handles actives better than dry, reactive skin.",
                    "Wear non-comedogenic SPF daily — UV worsens marks left after acne.",
                    "Give routines time. Sebum and cell turnover don’t reset overnight.",
                ]
            ),
            p(
                f"If you’re building a simple line-up, a refreshing cleanser, a measured serum, and a calming moisturiser "
                f"(plus SPF) beat rotating five “oil-control” products. See our guide on "
                f"{a(LINKS['skincare'], 'skincare and acne')} for how to structure that."
            ),
            soft_close(
                f"Products like our {a(PRODUCTS['cleanser'], 'Refreshing Cleanser')} and "
                f"{a(PRODUCTS['moisturiser'], 'Calming Moisturiser')} are designed for acne-prone skin that still needs oil — just in better balance."
            ),
            related("adolescence", "bha", "types", "skincare"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 2) Adolescence
# ---------------------------------------------------------------------------
add(
    handle="why-acne-worsens-during-adolescence",
    title="Why Acne Worsens During Adolescence",
    summary=(
        "Hormones surge in puberty, sebaceous glands amp up, and follicles clog more easily. "
        "Here’s why teen acne flares — and what steady, science-led care can do."
    ),
    tags=["acne", "hormones", "adolescence", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Adolescence is when many people meet acne for the first time — not because they suddenly became “unclean,” "
                "but because biology changed the rules. Androgens rise, sebaceous glands enlarge, sebum output climbs, "
                "and the lining of the follicle sheds cells in a stickier way. Put those together and you get more blocked pores "
                "and more inflamed lesions."
            ),
            h2("Hormones turn the volume up on oil"),
            p(
                "Androgens (including testosterone and related hormones present in all teens) stimulate sebaceous glands. "
                "More sebum means more material that can pack a follicle shut. That’s why acne often tracks puberty timing, "
                "and why some adults see flares again with hormonal shifts later in life. "
                f"The oil story connects directly to {a(LINKS['sebum'], 'how sebum and acne interact')}."
            ),
            h2("Follicles get clogged more easily"),
            p(
                "It’s not only quantity of oil. Keratinocytes lining the follicle can stick together abnormally (hyperkeratinisation), "
                "forming a plug. Add microbial activity and the immune system’s response, and a quiet comedone can become a red papule or pustule. "
                f"Knowing {a(LINKS['types'], 'which type of acne')} you’re seeing helps set expectations for treatment speed."
            ),
            h2("Stress, sleep, and the Indian climate"),
            p(
                "School pressure, irregular sleep, humid weather, and heavy makeup for events can all aggravate acne-prone skin. "
                "Heat and sweat don’t “cause” acne alone, but friction, occlusive products, and missed cleansing can. "
                "The fix is rarely a harsher scrub. It’s consistency: cleanse, treat, moisturise, protect — even on busy weeks."
            ),
            h2("What helps teens without overdoing it"),
            ul(
                [
                    "Keep the routine short. Three to four well-chosen steps beat a shelf of actives.",
                    "Introduce one active at a time so you can tell what works.",
                    "Don’t pick. Trauma deepens marks and scarring risk.",
                    "Use SPF. Pigmentation after acne is common on Indian skin tones.",
                    "See a dermatologist for nodular, cystic, or scarring acne — topical care has limits.",
                ]
            ),
            p(
                f"Patience matters: {a(LINKS['switching'], 'switching products every week')} resets the clock before skin can respond. "
                f"If you’re combining ingredients, read {a(LINKS['combine'], 'how to combine acne actives')} safely."
            ),
            soft_close(
                f"A steady starter path: {a(PRODUCTS['cleanser'], 'cleanser')} → "
                f"{a(PRODUCTS['serum'], '5% niacinamide serum')} → "
                f"{a(PRODUCTS['moisturiser'], 'moisturiser')} → "
                f"{a(PRODUCTS['sunscreen'], 'sunscreen')}."
            ),
            related("sebum", "types", "switching", "skincare"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 3) Microencapsulation / delivery
# ---------------------------------------------------------------------------
add(
    handle="microencapsulated-acne-actives-does-delivery-matter",
    title="Microencapsulated Acne Actives: Does Delivery Matter?",
    summary=(
        "Acne actives only help if they reach the right place with less irritation. "
        "Here’s why delivery systems like microencapsulation matter for real-world results."
    ),
    tags=["acne", "encapsulation", "actives", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Ingredient lists get screenshots. Delivery rarely does — yet delivery often decides whether an active clears skin "
                "or just stings it. Two formulas can list the same percentage of an acne active and feel completely different on your face. "
                "That’s not marketing fluff; it’s formulation science."
            ),
            h2("What “delivery” means in skincare"),
            p(
                "An active has to stay stable in the bottle, spread evenly on skin, and reach the target — often the follicle — "
                "without wrecking the barrier on the way. Delivery systems (including microencapsulation) can help control release, "
                "reduce sharp irritation spikes, and keep incompatible ingredients from degrading each other in the formula."
            ),
            h2("Why acne skin is picky about delivery"),
            p(
                "Acne-prone skin is often both congested and reactive. Push a strong active too aggressively and you get redness, "
                "flaking, and a damaged barrier — which can look like “purging” but is sometimes plain irritation. "
                "A well-designed delivery approach aims for efficacy with fewer drop-offs: people stick with routines they can tolerate."
            ),
            h2("Microencapsulation, simply explained"),
            p(
                "Microencapsulation wraps actives in tiny carriers that can release them more gradually or protect them until use. "
                "For acne care, that can mean a cream that feels gentle while still carrying meaningful actives — "
                "useful when you need consistency over weeks, not a one-night chemical shock."
            ),
            h2("Does percentage still matter?"),
            p(
                "Yes — but percentage without context is incomplete. Concentration, pH (for acids), vehicle, and how often you apply "
                "all change outcomes. "
                f"That’s why {a(LINKS['bha'], 'salicylic acid')} in a rinse-off cleanser behaves differently from a leave-on BHA, "
                f"and why {a(LINKS['combine'], 'stacking actives')} needs a plan."
            ),
            h2("What to look for as a customer"),
            ul(
                [
                    "Clear active identity (what’s in it) plus a vehicle that doesn’t feel stripping.",
                    "Instructions you can follow for 6–8 weeks.",
                    "Moisturiser and SPF alongside actives — delivery fails if the barrier fails.",
                    "Scepticism toward “10 actives in one jar” with no stability story.",
                ]
            ),
            soft_close(
                f"Our {a(PRODUCTS['boba'], 'Active Boba Encapsulated Cream')} was built around measured, encapsulated actives "
                "for acne-prone skin — delivery as part of the design, not an afterthought."
            ),
            related("combine", "bha", "skincare", "switching"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 4) Salicylic acid
# ---------------------------------------------------------------------------
add(
    handle="salicylic-acid-for-acne-how-does-it-work",
    title="Salicylic Acid for Acne: How Does It Work?",
    summary=(
        "Salicylic acid (BHA) is oil-soluble and can work inside pores. "
        "Learn how it helps acne, how to use it, and how to avoid over-exfoliating."
    ),
    tags=["acne", "salicylic-acid", "bha", "ingredients", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Salicylic acid shows up on almost every acne aisle for a reason: it is a beta hydroxy acid (BHA) that is oil-soluble. "
                "That property lets it move into sebum-rich follicles more readily than many water-loving acids. "
                "Inside the pore, it helps loosen the glue between dead cells so plugs can clear — and it has mild anti-inflammatory effects."
            ),
            h2("Comedones are the first target"),
            p(
                "Blackheads and whiteheads are follicles packed with keratin and sebum. "
                "Salicylic acid helps break down that congestion. Over weeks of consistent use, many people see fewer new comedones "
                "and smoother texture. Inflamed papules may also calm, though deep cystic acne often needs medical care beyond OTC BHA."
            ),
            h2("Leave-on vs rinse-off"),
            p(
                "A cleanser with salicylic acid contacts skin briefly. Leave-on toners, serums, or creams give longer contact time. "
                "Neither is “fake”; they serve different intensities. If your barrier is fragile, start with lower frequency leave-ons "
                "or a well-formulated wash, then build up. More acid is not automatically more clear skin."
            ),
            h2("How to use it without wrecking your face"),
            ul(
                [
                    "Patch test and introduce 2–3 nights a week first.",
                    "Moisturise after. Peeling and tightness mean dial back, not scrub harder.",
                    "Use sunscreen daily — exfoliated skin is more UV-sensitive.",
                    f"Be careful combining with other strong exfoliants — see {a(LINKS['combine'], 'combining acne actives')}.",
                    "Expect weeks, not 48 hours. Follicles clear on a biological schedule.",
                ]
            ),
            h2("Who should be cautious"),
            p(
                "Very dry, eczema-prone, or freshly peeled skin may not tolerate BHA well. "
                "Pregnancy and certain medical contexts need clinician guidance. "
                "If acne is scarring or cystic, book a dermatologist rather than escalating acids at home."
            ),
            p(
                f"Salicylic acid addresses congestion; it doesn’t erase every driver of acne. "
                f"{a(LINKS['sebum'], 'Sebum balance')}, inflammation, and "
                f"{a(LINKS['pih'], 'post-inflammatory marks')} still need a full routine mindset."
            ),
            soft_close(
                f"Pair pore care with barrier care: {a(PRODUCTS['cleanser'], 'Refreshing Cleanser')}, "
                f"{a(PRODUCTS['moisturiser'], 'Calming Moisturiser')}, and "
                f"{a(PRODUCTS['sunscreen'], 'Protecting Sunscreen')}."
            ),
            related("sebum", "combine", "delivery", "types"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 5) PIH
# ---------------------------------------------------------------------------
add(
    handle="why-acne-causes-post-inflammatory-hyperpigmentation",
    title="Why Acne Causes Post-Inflammatory Hyperpigmentation",
    summary=(
        "Acne marks aren’t always scars — many are PIH, extra pigment after inflammation. "
        "Learn why Indian skin is prone to it and how to fade marks more safely."
    ),
    tags=["acne", "pih", "pigmentation", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "The pimple goes away. The mark stays. For many people with melanin-rich skin — including a large share of Indian skin tones — "
                "that leftover patch is often post-inflammatory hyperpigmentation (PIH), not a permanent scar. "
                "Understanding the difference changes how you treat it."
            ),
            h2("Inflammation talks to pigment cells"),
            p(
                "When a follicle flares, inflammatory signals can stimulate melanocytes (pigment-producing cells) in and around the lesion. "
                "Extra melanin shows up as flat brown, purple-brown, or grey-brown marks after the bump settles. "
                "Deeper or longer inflammation usually means darker or longer-lasting PIH."
            ),
            h2("Why picking makes it worse"),
            p(
                "Squeezing and picking add trauma on top of acne inflammation. More trauma, more pigment response, higher scar risk. "
                "If you only remember one behavioural rule for clear-looking skin long-term: keep hands off healing lesions."
            ),
            h2("Sunlight locks marks in"),
            p(
                "UV exposure stimulates melanin. Skipping sunscreen after acne is one of the fastest ways to keep PIH visible for months. "
                "Daily SPF is not optional if you care about marks — it’s foundational, including on cloudy days and indoor-near-window days."
            ),
            h2("Clear acne and treat pigment — in that order of priority"),
            p(
                "If new lesions keep forming, pigment care alone is a treadmill. Steady acne control reduces new PIH. "
                "Then brightening strategies (niacinamide, thoughtful exfoliation, dermatologist-led options when needed) can help existing marks fade. "
                f"Explore our {a(PRODUCTS['pigmentation'], 'pigmentation literacy')} alongside acne care."
            ),
            h2("Practical mark care"),
            ul(
                [
                    "Prevent new acne with a routine you’ll actually keep.",
                    "SPF every morning.",
                    "Moisturise — a healthy barrier tolerates pigment actives better.",
                    "Be patient: PIH often fades over weeks to months.",
                    "See a dermatologist for stubborn PIH or true textural scars.",
                ]
            ),
            soft_close(
                f"{a(PRODUCTS['serum'], '5% Niacinamide Serum')} and "
                f"{a(PRODUCTS['sunscreen'], 'Protecting Sunscreen')} are built for acne-prone skin that also worries about marks."
            ),
            related("types", "skincare", "myths", "adolescence"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 6) Skincare and acne
# ---------------------------------------------------------------------------
add(
    handle="skincare-and-acne",
    title="Skincare and Acne: Building a Routine That Clears Skin",
    summary=(
        "Acne routines fail when they’re chaotic. Learn a simple, research-minded order: "
        "cleanse, treat, moisturise, protect — and stick with it."
    ),
    tags=["acne", "routine", "skincare", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Skincare doesn’t cure every case of acne — genetics, hormones, and medicine still matter — "
                "but a good routine removes avoidable friction: excess oil and debris, unstable barriers, UV-worsened marks, "
                "and the irritation that comes from doing too much. Think of skincare as the daily operating system. Actives are apps. "
                "Without the OS, the apps crash."
            ),
            h2("The four jobs of an acne-prone routine"),
            ul(
                [
                    "<strong>Cleanse</strong> — lift sweat, SPF, and excess sebum without stripping.",
                    "<strong>Treat</strong> — use evidence-backed actives at doses and frequencies skin can handle.",
                    "<strong>Moisturise</strong> — support the barrier so treatment can continue.",
                    "<strong>Protect</strong> — SPF daily to limit PIH and photo-aggravation.",
                ]
            ),
            h2("Morning vs night"),
            p(
                "Mornings prioritise gentle cleanse (or rinse, if skin is dry), lightweight treatment if tolerated, moisturiser, SPF. "
                "Nights are for the heavier lifting: BHA, encapsulated actives, or other leave-ons your dermatologist recommends. "
                f"If you’re unsure about stacking, read {a(LINKS['combine'], 'can you combine acne actives?')}."
            ),
            h2("Match products to the lesion type"),
            p(
                f"Comedonal acne loves pore-clearing strategies. Inflammatory acne needs calming and consistent anti-acne actives. "
                f"Cystic acne needs medical input. Start with {a(LINKS['types'], 'types of acne')} so you don’t fight the wrong battle."
            ),
            h2("Indian weather reality check"),
            p(
                "Humidity, pollution, AC dryness, and festive makeup cycles all stress acne-prone skin. "
                "Adjust texture (gel vs cream) seasonally if you need to — but don’t abandon the whole routine every time the weather shifts. "
                f"And please ignore the urge to {a(LINKS['switching'], 'reboot your shelf weekly')}."
            ),
            h2("A simple project SKIN-shaped template"),
            ul(
                [
                    f"{a(PRODUCTS['cleanser'], 'Refreshing Cleanser')}",
                    f"{a(PRODUCTS['serum'], '5% Niacinamide Serum')} and/or targeted actives like {a(PRODUCTS['boba'], 'Active Boba')}",
                    f"{a(PRODUCTS['moisturiser'], 'Calming Moisturiser')}",
                    f"{a(PRODUCTS['sunscreen'], 'Protecting Sunscreen')} (AM)",
                    f"Optional spot support: {a(PRODUCTS['clear_seal'], 'Clear Seal')}",
                ]
            ),
            soft_close(
                f"Or begin with the {a(PRODUCTS['kit'], 'complete 4-step kit')} so the system is coherent from day one."
            ),
            related("switching", "combine", "bha", "pih"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 7) Switching products
# ---------------------------------------------------------------------------
add(
    handle="why-switching-products-every-week-doesnt-help",
    title="Why Switching Skincare Products Every Week Doesn’t Help Acne",
    summary=(
        "Acne routines need weeks, not weekends. Here’s why product-hopping resets progress "
        "and how to evaluate a formula like a scientist."
    ),
    tags=["acne", "routine", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "A new serum on Monday. A different cleanser by Thursday. A “holy grail” cream after one Instagram reel. "
                "If this is your pattern, acne isn’t ignoring you — biology simply hasn’t had time to answer. "
                "Follicular turnover, inflammation settling, and barrier repair run on multi-week clocks."
            ),
            h2("Skin doesn’t A/B test at influencer speed"),
            p(
                "Most topical acne strategies need consistent use for several weeks before you can judge them fairly. "
                "Early dryness or a few new lesions can be adjustment — or irritation — but you can’t tell if you change everything at once. "
                "Product-hopping destroys the only data you have: your own face under controlled conditions."
            ),
            h2("What looks like “not working” is often incomplete use"),
            ul(
                [
                    "Using an active three nights, then quitting.",
                    "Skipping moisturiser and blaming the treatment for tightness.",
                    "No SPF, then panicking about marks.",
                    "Layering five new actives the same week.",
                ]
            ),
            h2("A better evaluation protocol"),
            p(
                "Change one variable. Keep cleanse / moisturise / SPF stable. Add one treatment. "
                "Take weekly photos in the same light. Reassess at 4–8 weeks unless you have true allergy, severe irritation, "
                "or rapidly worsening cystic acne (see a clinician)."
            ),
            h2("Purging vs irritation — briefly"),
            p(
                "Some actives can accelerate the surfacing of microcomedones already forming. That “purge” should be temporary and mostly in usual breakout zones. "
                "Widespread burning, cracked skin, and swelling point to irritation — stop and repair. "
                f"Delivery systems can influence tolerability; see {a(LINKS['delivery'], 'why delivery matters')}."
            ),
            soft_close(
                "We design routines to be finished — not endlessly replaced. "
                f"Start simple with the {a(PRODUCTS['kit'], '4-step kit')} and give it a fair window."
            ),
            related("skincare", "combine", "myths", "adolescence"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 8) Combining actives
# ---------------------------------------------------------------------------
add(
    handle="can-you-combine-acne-actives",
    title="Can You Combine Acne Actives? A Practical Guide",
    summary=(
        "Yes — sometimes. Learn which acne actives pair well, which clash on skin, "
        "and how to layer without destroying your barrier."
    ),
    tags=["acne", "actives", "routine", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Combining actives is where good intentions go to flake. Used thoughtfully, combinations can address oil, congestion, "
                "and inflammation together. Used like a cocktail party in one routine, they create redness that gets mistaken for “detox.”"
            ),
            h2("Principles before products"),
            ul(
                [
                    "One new active at a time.",
                    "Alternate nights when in doubt (e.g., BHA night / niacinamide-focused night).",
                    "Never skip moisturiser when stacking.",
                    "SPF every morning.",
                    "Stop if you get persistent stinging, fissures, or swelling.",
                ]
            ),
            h2("Combinations that often make sense"),
            p(
                f"<strong>Niacinamide + moisturiser + SPF</strong> — supportive base for acne-prone and PIH-prone skin. "
                f"See our {a(PRODUCTS['serum'], '5% niacinamide serum')}. "
                f"<strong>Salicylic acid + barrier cream</strong> — congestion care with recovery; read {a(LINKS['bha'], 'how BHA works')}. "
                "<strong>Encapsulated multi-actives in one well-designed cream</strong> — sometimes safer than DIY stacking "
                f"({a(LINKS['delivery'], 'delivery matters')})."
            ),
            h2("Combinations that need caution"),
            p(
                "Multiple strong exfoliants the same night (high-strength AHA + BHA + scrub). "
                "Retinoids plus acids before your skin is primed. "
                "Benzoyl peroxide with certain actives can increase dryness or reduce stability depending on formula — follow product guidance or a dermatologist’s plan. "
                "“Natural” essential-oil heavy products plus acids — irritation risk without clear acne benefit."
            ),
            h2("A sample weekly rhythm"),
            p(
                "Nights 1, 3, 5: pore-focused active. Nights 2, 4, 6: barrier-first (niacinamide, moisturiser). "
                "Night 7: listen to your skin — treat or rest. Adjust for climate and sensitivity. "
                f"This is calmer than {a(LINKS['switching'], 'buying a new active every week')}."
            ),
            soft_close(
                f"If you want fewer layering decisions, {a(PRODUCTS['boba'], 'Active Boba')} and a short core routine "
                f"({a(PRODUCTS['cleanser'], 'cleanser')}, {a(PRODUCTS['moisturiser'], 'moisturiser')}, "
                f"{a(PRODUCTS['sunscreen'], 'SPF')}) keep the science on our side of the bottle."
            ),
            related("delivery", "bha", "skincare", "switching"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 9) Myths
# ---------------------------------------------------------------------------
add(
    handle="acne-myths",
    title="Acne Myths That Keep Breakouts Around Longer",
    summary=(
        "Dirty skin, toothpaste on pimples, starving yourself of oil — common acne myths "
        "waste time and damage barriers. Here’s what research-minded care actually says."
    ),
    tags=["acne", "myths", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Acne attracts folklore. Some myths are harmless. Others delay real treatment, worsen PIH, or destroy the barrier. "
                "Here’s a clear-eyed pass through the ones we hear most from customers."
            ),
            h2("Myth: Acne means you don’t wash enough"),
            p(
                f"Acne is not dirt. Over-washing and harsh scrubs increase irritation. "
                f"Gentle cleansing helps; punishment cleansing doesn’t. See {a(LINKS['sebum'], 'sebum and acne')}."
            ),
            h2("Myth: Sun dries up pimples"),
            p(
                f"Short-term dryness is not clearance. UV drives {a(LINKS['pih'], 'post-inflammatory hyperpigmentation')} "
                "and ages skin. SPF is part of acne care."
            ),
            h2("Myth: Toothpaste, lemon, and DIY pastes are remedies"),
            p(
                "These irritate. Irritation can look temporarily “flat” then rebound with redness and marks. "
                "Skip kitchen chemistry."
            ),
            h2("Myth: Moisturiser causes acne, so skip it"),
            p(
                "Wrong moisturisers can congest some people. No moisturiser at all often worsens tolerance to actives. "
                "Choose non-comedogenic, acne-aware textures instead of going bare."
            ),
            h2("Myth: If it burns, it’s working"),
            p(
                "Sting is not a clinical endpoint. Efficacy can be quiet. Barrier damage is loud later."
            ),
            h2("Myth: You need to switch products constantly"),
            p(
                f"Covered fully here: {a(LINKS['switching'], 'why weekly switching fails')}."
            ),
            h2("Myth: Only teens get acne"),
            p(
                "Adult acne is common — hormonal, stress-related, mask/friction-related, or unfinished adolescent acne. "
                "Age doesn’t invalidate care; it may change which clinician pathway you need."
            ),
            soft_close(
                "Beliefs shape routines. We’d rather you have mechanisms than myths — "
                f"start at {a(PRODUCTS['acne'], 'acne literacy')} and build from evidence."
            ),
            related("pih", "switching", "types", "skincare"),
        ]
    ),
)

# ---------------------------------------------------------------------------
# 10) Types of acne
# ---------------------------------------------------------------------------
add(
    handle="types-of-acne",
    title="Types of Acne: How to Tell What You’re Dealing With",
    summary=(
        "Comedones, papules, pustules, nodules, cysts — acne isn’t one thing. "
        "Learn the types so your routine and clinic visits get more precise."
    ),
    tags=["acne", "types", "education", "acne-series"],
    body="\n".join(
        [
            p(
                "Calling everything a “pimple” hides useful information. Different lesion types imply different depths of inflammation "
                "and different urgency. You don’t need to self-diagnose like a dermatologist — but a clearer vocabulary helps you choose gentler home care "
                "and know when to escalate."
            ),
            h2("Comedones (blackheads and whiteheads)"),
            p(
                "Non-inflamed plugs. Closed comedones look like small flesh-coloured bumps; open comedones (blackheads) oxidise at the surface. "
                f"Pore-clearing strategies such as {a(LINKS['bha'], 'salicylic acid')} are often relevant here, with patience."
            ),
            h2("Papules and pustules"),
            p(
                "Inflamed lesions. Papules are red raised bumps without obvious pus; pustules have a visible white/yellow centre. "
                "These respond to consistent anti-acne routines and careful hands-off healing. Picking raises PIH risk."
            ),
            h2("Nodules and cysts"),
            p(
                "Deeper, painful, longer-lasting. Higher scarring risk. Home actives alone are often insufficient — see a dermatologist. "
                "Delaying medical care to “try one more viral product” is how scars get permanent."
            ),
            h2("Fungal acne (malassezia folliculitis) — the lookalike"),
            p(
                "Itchy, uniform small bumps, often on chest/back/hairline, can be mislabelled as bacterial acne. "
                "It needs a different approach. If standard acne actives repeatedly fail and itch dominates, get a professional opinion."
            ),
            h2("Acne vs PIH vs scars"),
            p(
                f"Flat dark marks after lesions are often {a(LINKS['pih'], 'PIH')}. "
                "True scars change texture (ice-pick, boxcar, rolling). Prevention (don’t pick; treat early) beats later correction."
            ),
            h2("What to do with the map"),
            ul(
                [
                    "Mostly comedones → focus on gentle cleanse + BHA-style care + moisturiser + SPF.",
                    "Mostly inflammatory → add consistent leave-on actives; avoid aggression.",
                    "Nodulocystic → clinic pathway.",
                    "Unsure → photograph and consult; don’t stack five acids while you guess.",
                ]
            ),
            soft_close(
                f"For everyday acne-prone skin, a coherent set — "
                f"{a(PRODUCTS['cleanser'], 'cleanser')}, {a(PRODUCTS['serum'], 'serum')}, "
                f"{a(PRODUCTS['boba'], 'Active Boba')}, {a(PRODUCTS['moisturiser'], 'moisturiser')}, "
                f"{a(PRODUCTS['sunscreen'], 'SPF')} — beats random single-product hunting."
            ),
            related("sebum", "bha", "pih", "myths"),
        ]
    ),
)


def write_local_files():
    for art in ARTICLES:
        path = OUT_DIR / f"{art['handle']}.html"
        path.write_text(art["body"], encoding="utf-8")
        meta = {
            "handle": art["handle"],
            "title": art["title"],
            "summary": art["summary"],
            "tags": art["tags"],
        }
        (OUT_DIR / f"{art['handle']}.meta.json").write_text(
            json.dumps(meta, indent=2), encoding="utf-8"
        )
    print(f"Wrote {len(ARTICLES)} articles to {OUT_DIR}")


def publish_one(art: dict) -> dict:
    variables = {
        "article": {
            "blogId": BLOG_ID,
            "title": art["title"],
            "handle": art["handle"],
            "body": art["body"],
            "summary": art["summary"],
            "isPublished": True,
            "author": {"name": AUTHOR},
            "tags": art["tags"],
        }
    }
    vars_path = OUT_DIR / f"_vars_{art['handle']}.json"
    vars_path.write_text(json.dumps(variables), encoding="utf-8")
    gql_path = OUT_DIR / "_article_create.graphql"
    if not gql_path.exists():
        gql_path.write_text(
            """mutation CreateArticle($article: ArticleCreateInput!) {
  articleCreate(article: $article) {
    article { id handle title onlineStoreUrl }
    userErrors { field message }
  }
}
""",
            encoding="utf-8",
        )
    cmd = [
        "shopify",
        "store",
        "execute",
        "--store",
        STORE,
        "--allow-mutations",
        "--query-file",
        str(gql_path),
        "--variable-file",
        str(vars_path),
        "--json",
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    out = result.stdout + "\n" + result.stderr
    # Extract JSON object from mixed CLI output
    start = out.find("{")
    end = out.rfind("}")
    payload = {}
    if start >= 0 and end > start:
        try:
            payload = json.loads(out[start : end + 1])
        except json.JSONDecodeError:
            payload = {"raw": out}
    else:
        payload = {"raw": out, "returncode": result.returncode}
    return payload


def main():
    write_local_files()
    if "--dry-run" in sys.argv:
        print("Dry run only — not publishing.")
        return
    results = []
    for art in ARTICLES:
        print(f"Publishing {art['handle']}...")
        payload = publish_one(art)
        results.append({"handle": art["handle"], "result": payload})
        # Print concise status
        ac = payload.get("articleCreate") or payload.get("data", {}).get("articleCreate")
        if isinstance(payload.get("data"), dict):
            ac = payload["data"].get("articleCreate", ac)
        if ac:
            errs = ac.get("userErrors") or []
            if errs:
                print("  ERRORS:", errs)
            else:
                node = ac.get("article") or {}
                print("  OK:", node.get("handle"), node.get("onlineStoreUrl") or node.get("id"))
        else:
            print("  RAW:", json.dumps(payload)[:500])
    (OUT_DIR / "_publish_results.json").write_text(
        json.dumps(results, indent=2), encoding="utf-8"
    )
    print("Done.")


if __name__ == "__main__":
    main()
