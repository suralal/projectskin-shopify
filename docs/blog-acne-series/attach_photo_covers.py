#!/usr/bin/env python3
"""Attach photographic covers to acne literacy articles."""

from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path

from PIL import Image

STORE = "q9wi15-80.myshopify.com"
ROOT = Path("/Users/suralal/Documents/New project/shopify-theme")
GEN = Path("/Users/suralal/.cursor/projects/Users-suralal-Documents-New-project-shopify-theme/assets")
OUT = ROOT / "docs/blog-acne-series/covers"
OUT.mkdir(parents=True, exist_ok=True)

MAP = [
    ("gid://shopify/Article/1001772941683", "sebum-and-acne", "cover-sebum.jpg", "Sebum and acne"),
    ("gid://shopify/Article/1001772974451", "why-acne-worsens-during-adolescence", "cover-adolescence.jpg", "Acne in adolescence"),
    ("gid://shopify/Article/1001773007219", "microencapsulated-acne-actives-does-delivery-matter", "cover-delivery.jpg", "Microencapsulated actives"),
    ("gid://shopify/Article/1001773039987", "salicylic-acid-for-acne-how-does-it-work", "cover-salicylic.jpg", "Salicylic acid for acne"),
    ("gid://shopify/Article/1001773072755", "why-acne-causes-post-inflammatory-hyperpigmentation", "cover-pih.jpg", "Acne and PIH"),
    ("gid://shopify/Article/1001773105523", "skincare-and-acne", "cover-skincare-routine.jpg", "Skincare and acne"),
    ("gid://shopify/Article/1001773138291", "why-switching-products-every-week-doesnt-help", "cover-switching.jpg", "Stop product hopping"),
    ("gid://shopify/Article/1001773171059", "can-you-combine-acne-actives", "cover-combine.jpg", "Combining acne actives"),
    ("gid://shopify/Article/1001773203827", "acne-myths", "cover-myths.jpg", "Acne myths"),
    ("gid://shopify/Article/1001773236595", "types-of-acne", "cover-types-of-acne.jpg", "Types of acne"),
]


def shopify(query: str, variables: dict) -> dict:
    qf = OUT / "_q.graphql"
    vf = OUT / "_v.json"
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
    if "data" in data and key in data["data"]:
        return data["data"][key]
    return data


def prepare(src_name: str, handle: str) -> Path:
    src = GEN / src_name
    if not src.exists():
        raise FileNotFoundError(src)
    img = Image.open(src).convert("RGB")
    # Normalize to 1600x900 cover crop
    target_w, target_h = 1600, 900
    src_w, src_h = img.size
    scale = max(target_w / src_w, target_h / src_h)
    nw, nh = int(src_w * scale), int(src_h * scale)
    img = img.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    top = (nh - target_h) // 2
    img = img.crop((left, top, left + target_w, top + target_h))
    dest = OUT / f"photo-{handle}.jpg"
    img.save(dest, "JPEG", quality=88, optimize=True)
    return dest


def upload_file(path: Path) -> str:
    staged = unwrap(
        shopify(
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
                        "fileSize": str(path.stat().st_size),
                    }
                ]
            },
        ),
        "stagedUploadsCreate",
    )
    if staged.get("userErrors"):
        raise RuntimeError(staged["userErrors"])
    target = staged["stagedTargets"][0]
    args = ["curl", "-sS", "-o", "/tmp/ps_staged_body.txt", "-w", "%{http_code}", target["url"]]
    for p in target["parameters"]:
        args += ["-F", f"{p['name']}={p['value']}"]
    args += ["-F", f"file=@{path};type=image/jpeg"]
    code = subprocess.check_output(args, text=True).strip()
    if code not in {"200", "201", "204"}:
        raise RuntimeError(f"upload HTTP {code}: {Path('/tmp/ps_staged_body.txt').read_text(errors='ignore')[:400]}")

    created = unwrap(
        shopify(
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
                        "alt": path.stem,
                        "contentType": "IMAGE",
                        "originalSource": target["resourceUrl"],
                    }
                ]
            },
        ),
        "fileCreate",
    )
    if created.get("userErrors"):
        raise RuntimeError(created["userErrors"])
    f0 = created["files"][0]
    return (f0.get("image") or {}).get("url") or f0.get("url") or target["resourceUrl"]


def attach(article_id: str, url: str, alt: str) -> dict:
    return unwrap(
        shopify(
            """
mutation($id: ID!, $article: ArticleUpdateInput!) {
  articleUpdate(id: $id, article: $article) {
    article { id handle image { url } }
    userErrors { field message }
  }
}
""",
            {"id": article_id, "article": {"image": {"url": url, "altText": alt}}},
        ),
        "articleUpdate",
    )


def main():
    for aid, handle, src, alt in MAP:
        path = prepare(src, handle)
        print(f"{handle}: {path.name} ({path.stat().st_size} bytes)")
        url = upload_file(path)
        print(f"  uploaded {url[:90]}")
        for attempt in range(4):
            result = attach(aid, url, f"{alt} — project SKIN Journal")
            errs = result.get("userErrors") or []
            if not errs:
                print(f"  attached {(result.get('article') or {}).get('image', {}).get('url', '')[:90]}")
                break
            print(f"  retry {attempt+1}: {errs}")
            time.sleep(2)


if __name__ == "__main__":
    main()
