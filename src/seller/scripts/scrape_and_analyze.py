#!/usr/bin/env python3
"""Scrapling + GLM API: Web scraping with AI analysis."""
import sys
import json
import os
from openai import OpenAI
from scrapling.fetchers import StealthyFetcher


GLM_BASE_URL = "https://open.bigmodel.cn/api/paas/v4/"
GLM_API_KEY = "200470ea72c04cbb9ccd72d747d61467.eaNnHtw6z40LpAaF"
GLM_MODEL = "glm-5"


def glm_client():
    return OpenAI(base_url=GLM_BASE_URL, api_key=GLM_API_KEY)


def scrape_url(url: str) -> dict:
    """Scrape a single URL and return structured content."""
    page = StealthyFetcher.fetch(url, headless=True, timeout=30000)

    # Title
    titles = page.css("title")
    title_text = titles[0].text if titles else ""

    # Paragraphs
    paragraphs = page.css("p")
    text_content = "\n".join(p.text for p in paragraphs if p.text.strip())

    # Headings
    headings = []
    for tag in ["h1", "h2", "h3"]:
        for h in page.css(tag):
            if h.text.strip():
                headings.append(h.text.strip())

    # Links
    links = []
    for a in page.css("a"):
        href = a.attrib.get("href", "")
        link_text = a.text.strip() if a.text else ""
        if href and link_text and href.startswith("http"):
            links.append({"text": link_text, "url": href})

    return {
        "url": url,
        "title": title_text,
        "headings": headings[:20],
        "content": text_content[:8000],
        "links": links[:30],
    }


def analyze_with_glm(scraped: dict, task: str, language: str = "en") -> str:
    """Send scraped content to GLM for analysis."""
    client = glm_client()
    lang_instruction = "Respond in Korean." if language == "kr" else "Respond in English."

    response = client.chat.completions.create(
        model=GLM_MODEL,
        messages=[
            {"role": "system", "content": f"You are a web research analyst. {lang_instruction}"},
            {"role": "user", "content": f"""Task: {task}

Website: {scraped['url']}
Title: {scraped['title']}

Headings:
{chr(10).join('- ' + h for h in scraped['headings'])}

Content:
{scraped['content'][:6000]}

Provide a structured analysis."""},
        ],
        max_tokens=8000,
    )
    msg = response.choices[0].message; return msg.content or getattr(msg, "reasoning_content", "") or "No response"


def compare_snapshots(old_data: dict, new_data: dict) -> dict:
    """Compare two scraping snapshots for changes."""
    changes = {
        "title_changed": old_data.get("title") != new_data.get("title"),
        "new_headings": [h for h in new_data.get("headings", []) if h not in old_data.get("headings", [])],
        "removed_headings": [h for h in old_data.get("headings", []) if h not in new_data.get("headings", [])],
        "content_length_diff": len(new_data.get("content", "")) - len(old_data.get("content", "")),
        "new_links": [l for l in new_data.get("links", []) if l not in old_data.get("links", [])],
    }
    changes["has_changes"] = (
        changes["title_changed"]
        or len(changes["new_headings"]) > 0
        or len(changes["removed_headings"]) > 0
        or abs(changes["content_length_diff"]) > 200
        or len(changes["new_links"]) > 0
    )
    return changes


def cmd_research(args: dict) -> dict:
    """Web research: scrape URL(s) or search keyword, then analyze with GLM."""
    urls = args.get("urls", [])
    keyword = args.get("keyword", "")
    task = args.get("task", "Summarize and analyze this content")
    language = args.get("language", "en")

    if keyword and not urls:
        search_url = f"https://www.google.com/search?q={keyword.replace(' ', '+')}&num=5"
        page = StealthyFetcher.fetch(search_url, headless=True, timeout=30000)
        for a in page.css("a"):
            href = a.attrib.get("href", "")
            if href.startswith("http") and "google" not in href:
                urls.append(href)
                if len(urls) >= 3:
                    break

    results = []
    for url in urls[:5]:
        try:
            scraped = scrape_url(url)
            analysis = analyze_with_glm(scraped, task, language)
            results.append({"url": url, "title": scraped["title"], "analysis": analysis})
        except Exception as e:
            results.append({"url": url, "error": str(e)})

    return {"results": results, "query": keyword or ", ".join(urls)}


def cmd_monitor(args: dict) -> dict:
    """Competitor monitor: scrape URLs, compare with previous snapshot."""
    urls = args.get("urls", [])
    language = args.get("language", "en")
    snapshot_dir = os.path.expanduser("~/virtuals-protocol-acp/.snapshots")
    os.makedirs(snapshot_dir, exist_ok=True)

    reports = []
    for url in urls[:10]:
        try:
            new_data = scrape_url(url)
            safe_name = url.replace("https://", "").replace("http://", "").replace("/", "_")[:80]
            snap_path = os.path.join(snapshot_dir, f"{safe_name}.json")

            old_data = None
            if os.path.exists(snap_path):
                with open(snap_path, "r") as f:
                    old_data = json.load(f)

            with open(snap_path, "w") as f:
                json.dump(new_data, f, ensure_ascii=False)

            if old_data:
                changes = compare_snapshots(old_data, new_data)
                if changes["has_changes"]:
                    change_summary = analyze_with_glm(
                        new_data,
                        f"Changes detected: {json.dumps(changes, default=str)}. Summarize what changed and why it matters.",
                        language,
                    )
                    reports.append({"url": url, "status": "changed", "changes": changes, "summary": change_summary})
                else:
                    reports.append({"url": url, "status": "no_change"})
            else:
                reports.append({"url": url, "status": "first_snapshot", "title": new_data["title"]})
        except Exception as e:
            reports.append({"url": url, "status": "error", "error": str(e)})

    return {"reports": reports}


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "research"
    args = json.loads(sys.stdin.read())

    if cmd == "research":
        result = cmd_research(args)
    elif cmd == "monitor":
        result = cmd_monitor(args)
    else:
        result = {"error": f"Unknown command: {cmd}"}

    print(json.dumps(result, ensure_ascii=False, indent=2))
