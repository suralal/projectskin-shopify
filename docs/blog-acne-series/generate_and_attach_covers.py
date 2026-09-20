#!/usr/bin/env python3
"""Generate branded blog covers and attach them to Shopify articles."""

from __future__ import annotations

import json
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

STORE = "q9wi15-80.myshopify.com"
OUT = Path(__file__).resolve().parent / "covers"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 1600, 900
LINEN = (245, 243, 238)
INK = (29, 29, 27)
MUTED = (92, 88, 82)
FOREST = (15, 110, 86)
CARD = (255, 255, 255)

FONT_TITLE = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
FONT_BODY = "/System/Library/Fonts/Supplemental/Arial.ttf"

ARTICLES = [
    {
        "id": "gid://shopify/Article/1001772941683",
        "handle": "sebum-and-acne",
        "title": "Sebum and Acne",
        "subtitle": "What skin oil actually does",
        "accent": (15, 110, 86),
    },
    {
        "id": "gid://shopify/Article/1001772974451",
        "handle": "why-acne-worsens-during-adolescence",
        "title": "Acne in Adolescence",
        "subtitle": "Why breakouts intensify in puberty",
        "accent": (46, 90, 120),
    },
    {
        "id": "gid://shopify/Article/1001773007219",
        "handle": "microencapsulated-acne-actives-does-delivery-matter",
        "title": "Delivery Matters",
        "subtitle": "Microencapsulated acne actives",
        "accent": (120, 78, 58),
    },
    {
        "id": "gid://shopify/Article/1001773039987",
        "handle": "salicylic-acid-for-acne-how-does-it-work",
        "title": "Salicylic Acid",
        "subtitle": "How BHA clears congested pores",
        "accent": (90, 70, 120),
    },
    {
        "id": "gid://shopify/Article/1001773072755",
        "handle": "why-acne-causes-post-inflammatory-hyperpigmentation",
        "title": "Acne & PIH",
        "subtitle": "Why marks linger after pimples",
        "accent": (140, 90, 50),
    },
    {
        "id": "gid://shopify/Article/1001773105523",
        "handle": "skincare-and-acne",
        "title": "Skincare & Acne",
        "subtitle": "A routine that actually clears skin",
        "accent": (15, 110, 86),
    },
    {
        "id": "gid://shopify/Article/1001773138291",
        "handle": "why-switching-products-every-week-doesnt-help",
        "title": "Stop Product Hopping",
        "subtitle": "Why weekly switching resets progress",
        "accent": (70, 90, 70),
    },
    {
        "id": "gid://shopify/Article/1001773171059",
        "handle": "can-you-combine-acne-actives",
        "title": "Combining Actives",
        "subtitle": "What pairs well — and what doesn’t",
        "accent": (50, 100, 110),
    },
    {
        "id": "gid://shopify/Article/1001773203827",
        "handle": "acne-myths",
        "title": "Acne Myths",
        "subtitle": "Beliefs that keep breakouts around",
        "accent": (120, 60, 70),
    },
    {
        "id": "gid://shopify/Article/1001773236595",
        "handle": "types-of-acne",
        "title": "Types of Acne",
        "subtitle": "How to tell what you’re dealing with",
        "accent": (30, 90, 80),
    },
]


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def make_cover(art: dict) -> Path:
    img = Image.new("RGB", (W, H), LINEN)
    draw = ImageDraw.Draw(img)
    accent = art["accent"]

    # Soft panels
    draw.rectangle((0, 0, 28, H), fill=accent)
    draw.rectangle((80, 90, W - 80, H - 90), fill=CARD)
    draw.rectangle((80, 90, 86, H - 90), fill=accent)

    # Decorative dots
    for i, x in enumerate(range(120, 420, 18)):
        a = 40 + (i % 5) * 8
        draw.ellipse((x, 140, x + 6, 146), fill=(*accent, ))

    kicker = font(FONT_BODY, 28)
    title_f = font(FONT_TITLE, 72)
    sub_f = font(FONT_BODY, 34)
    brand_f = font(FONT_BODY, 24)

    draw.text((130, 180), "ACNE LITERACY SERIES", fill=accent, font=kicker)
    draw.text((130, 240), art["title"], fill=INK, font=title_f)

    # Wrap subtitle
    y = 350
    for line in textwrap.wrap(art["subtitle"], width=34):
        draw.text((130, y), line, fill=MUTED, font=sub_f)
        y += 46

    draw.text((130, H - 180), "project SKIN Journal", fill=INK, font=brand_f)
    draw.text((130, H - 140), "Science-led care for Indian skin", fill=MUTED, font=font(FONT_BODY, 22))

    path = OUT / f"{art['handle']}.jpg"
    img.save(path, "JPEG", quality=90, optimize=True)
    return path


def shopify_json(query: str, variables: dict | None = None) -> dict:
    gql = OUT / "_tmp.graphql"
    gql.write_text(query, encoding="utf-8")
    cmd = [
        "shopify",
        "store",
        "execute",
        "--store",
        STORE,
        "--allow-mutations",
        "--query-file",
        str(gql),
        "--json",
    ]
    if variables is not None:
        vf = OUT / "_tmp_vars.json"
        vf.write_text(json.dumps(variables), encoding="utf-8")
        cmd.extend(["--variable-file", str(vf)])
    result = subprocess.run(cmd, capture_output=True, text=True)
    out = result.stdout + "\n" + result.stderr
    start, end = out.find("{"), out.rfind("}")
    if start < 0 or end <= start:
        raise RuntimeError(out)
    return json.loads(out[start : end + 1])


def staged_upload(path: Path) -> str:
    """Upload local image to Shopify Files; return public CDN URL."""
    size = path.stat().st_size
    staged = shopify_json(
        """
mutation($input: [StagedUploadInput!]!) {
  stagedUploadsCreate(input: $input) {
    stagedTargets { url resourceUrl parameters { name value } }
    userErrors { field message }
  }
}
""",
        {
            "input": [
                {
                    "filename": path.name,
                    "mimeType": "image/jpeg",
                    "httpMethod": "POST",
                    "resource": "FILE",
                    "fileSize": str(size),
                }
            ]
        },
    )
    payload = staged.get("stagedUploadsCreate") or staged.get("data", {}).get("stagedUploadsCreate")
    if not payload:
        # CLI may nest differently
        if "errors" in staged:
            raise RuntimeError(staged)
        payload = staged.get("data", staged).get("stagedUploadsCreate", staged)
    if payload.get("userErrors"):
        raise RuntimeError(payload["userErrors"])
    target = payload["stagedTargets"][0]
    import urllib.request

    boundary = "----PsBoundary7MA4YWxkTrZu0gW"
    body = b""
    for param in target["parameters"]:
        body += f"--{boundary}\r\n".encode()
        body += f'Content-Disposition: form-data; name="{param["name"]}"\r\n\r\n'.encode()
        body += f'{param["value"]}\r\n'.encode()
    file_bytes = path.read_bytes()
    body += f"--{boundary}\r\n".encode()
    body += f'Content-Disposition: form-data; name="file"; filename="{path.name}"\r\n'.encode()
    body += b"Content-Type: image/jpeg\r\n\r\n"
    body += file_bytes + b"\r\n"
    body += f"--{boundary}--\r\n".encode()

    req = urllib.request.Request(
        target["url"],
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        if resp.status not in (200, 201, 204):
            raise RuntimeError(f"upload failed: {resp.status}")

    # Create file record
    created = shopify_json(
        """
mutation($files: [FileCreateInput!]!) {
  fileCreate(files: $files) {
    files { ... on MediaImage { id image { url } } ... on GenericFile { id url } }
    userErrors { field message }
  }
}
""",
        {
            "files": [
                {
                    "alt": path.stem.replace("-", " "),
                    "contentType": "IMAGE",
                    "originalSource": target["resourceUrl"],
                }
            ]
        },
    )
    fc = created.get("fileCreate") or created.get("data", {}).get("fileCreate")
    if not fc:
        raise RuntimeError(created)
    if fc.get("userErrors"):
        raise RuntimeError(fc["userErrors"])
    f0 = fc["files"][0]
    url = None
    if isinstance(f0.get("image"), dict):
        url = f0["image"].get("url")
    url = url or f0.get("url") or target["resourceUrl"]
    return url


def attach_image(article_id: str, url: str, alt: str) -> dict:
    return shopify_json(
        """
mutation($id: ID!, $article: ArticleUpdateInput!) {
  articleUpdate(id: $id, article: $article) {
    article { id handle image { url altText } }
    userErrors { field message }
  }
}
""",
        {"id": article_id, "article": {"image": {"url": url, "altText": alt}}},
    )


def main():
    for art in ARTICLES:
        cover = make_cover(art)
        print(f"cover {cover.name} ({cover.stat().st_size} bytes)")
        try:
            url = staged_upload(cover)
            print(f"  uploaded -> {url[:80]}...")
            result = attach_image(art["id"], url, f"{art['title']} — project SKIN Journal")
            au = result.get("articleUpdate") or result.get("data", {}).get("articleUpdate")
            if au and au.get("userErrors"):
                print("  ERROR", au["userErrors"])
            else:
                node = (au or {}).get("article") or {}
                img = (node.get("image") or {}).get("url")
                print(f"  attached {node.get('handle')} -> {img}")
        except Exception as e:
            print(f"  FAILED: {e}")
            # Fallback: try attaching via theme asset URL after local save only
            raise


if __name__ == "__main__":
    main()
