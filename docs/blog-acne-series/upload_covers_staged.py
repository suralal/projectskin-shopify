#!/usr/bin/env python3
"""Staged-upload blog covers via curl, then attach to articles."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

STORE = "q9wi15-80.myshopify.com"
ROOT = Path("/Users/suralal/Documents/New project/shopify-theme")
ASSETS = ROOT / "assets"
OUT = ROOT / "docs/blog-acne-series/covers"
OUT.mkdir(parents=True, exist_ok=True)

ARTICLES = [
    ("gid://shopify/Article/1001772941683", "sebum-and-acne", "Sebum and Acne"),
    ("gid://shopify/Article/1001772974451", "why-acne-worsens-during-adolescence", "Acne in Adolescence"),
    ("gid://shopify/Article/1001773007219", "microencapsulated-acne-actives-does-delivery-matter", "Delivery Matters"),
    ("gid://shopify/Article/1001773039987", "salicylic-acid-for-acne-how-does-it-work", "Salicylic Acid"),
    ("gid://shopify/Article/1001773072755", "why-acne-causes-post-inflammatory-hyperpigmentation", "Acne & PIH"),
    ("gid://shopify/Article/1001773105523", "skincare-and-acne", "Skincare & Acne"),
    ("gid://shopify/Article/1001773138291", "why-switching-products-every-week-doesnt-help", "Stop Product Hopping"),
    ("gid://shopify/Article/1001773171059", "can-you-combine-acne-actives", "Combining Actives"),
    ("gid://shopify/Article/1001773203827", "acne-myths", "Acne Myths"),
    ("gid://shopify/Article/1001773236595", "types-of-acne", "Types of Acne"),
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
        body = Path("/tmp/ps_staged_body.txt").read_text(errors="ignore")
        raise RuntimeError(f"upload HTTP {code}: {body[:500]}")

    created = unwrap(
        shopify(
            """
mutation($files: [FileCreateInput!]!) {
  fileCreate(files: $files) {
    files {
      ... on MediaImage { id status image { url } }
      ... on GenericFile { id url }
    }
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
    url = None
    if isinstance(f0.get("image"), dict):
        url = f0["image"].get("url")
    url = url or f0.get("url")
    if not url:
        # File may still be processing; use resourceUrl temporarily
        url = target["resourceUrl"]
    return url


def attach(article_id: str, url: str, alt: str) -> dict:
    return unwrap(
        shopify(
            """
mutation($id: ID!, $article: ArticleUpdateInput!) {
  articleUpdate(id: $id, article: $article) {
    article { id handle image { url altText } }
    userErrors { field message }
  }
}
""",
            {"id": article_id, "article": {"image": {"url": url, "altText": alt}}},
        ),
        "articleUpdate",
    )


def main():
    import time

    for aid, handle, title in ARTICLES:
        path = ASSETS / f"ps-blog-cover-{handle}.jpg"
        if not path.exists():
            raise SystemExit(f"missing {path}")
        print(f"uploading {path.name}...")
        url = upload_file(path)
        print(f"  file url: {url}")
        # MediaImage may need a moment before articleUpdate can fetch it
        for attempt in range(5):
            result = attach(aid, url, f"{title} — project SKIN Journal")
            errs = result.get("userErrors") or []
            if not errs:
                img = (result.get("article") or {}).get("image") or {}
                print(f"  attached: {img.get('url')}")
                break
            print(f"  retry {attempt+1}: {errs}")
            time.sleep(2)
        else:
            print("  FAILED to attach")


if __name__ == "__main__":
    main()
