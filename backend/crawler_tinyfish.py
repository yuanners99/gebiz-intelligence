import json
import os
from datetime import datetime
from typing import List, Dict, Any

TINYFISH_API_KEY = os.environ.get("TINYFISH_API_KEY", "sk-tinyfish-zUbQ9PUGDrqWRBdj9a3Y5mnLIgdYdqT4")
GEBIZ_URL = "https://www.gebiz.gov.sg/ptn/opportunity/BOListing.xhtml?origin=menu"
OUTPUT_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public", "data", "opportunities.json"
)

EXTRACTION_GOAL = """
You are scraping the GeBIZ Singapore government procurement portal. Follow every step carefully.

STEP 1 — Filter to today:
Click the tab or button labeled exactly "Today" to show only today's listings. Wait for the list to reload before proceeding.

STEP 2 — Extract all listings on this page:
Each listing card shows: a type label (Quotation / Tender Lite / Tender), a reference number, a title, an agency, a published date, a closing date, and a procurement category.

For every listing card visible on the page, extract these fields:
- referenceNo: the reference number shown on the card (e.g. "CAA000ETQ26000006"). If the card shows two ref numbers separated by " / ", use only the FIRST one.
- title: the full tender/quotation title text
- agency: the procuring agency name
- publishedDate: the published date+time exactly as shown
- closingDate: the closing date+time exactly as shown
- category: the procurement category label (e.g. "IT&Telecommunication ⇒ Softwares & Licences")
- type: one of "Quotation", "Tender Lite", or "Tender"
- link: find the <a> anchor tag on the listing card and copy its href attribute exactly. It should look like "https://www.gebiz.gov.sg/ptn/opportunity/directlink.xhtml?docCode=REFNO". Do NOT construct or guess the URL — read the actual href from the HTML.

STEP 3 — Paginate through ALL pages:
After extracting all listings on the current page, look for pagination controls at the bottom of the listing area. GeBIZ shows page numbers (1, 2, 3...) and a right-arrow or "Next" link. If there are more pages:
  a. Click the next page number or the Next/right-arrow control.
  b. Wait for the new page of listings to load fully.
  c. Extract all listings from that page using the same fields above.
  d. Repeat until you have gone through every page and there is no more Next button.

STEP 4 — Return results:
Return a single JSON object with ALL tenders collected across all pages:
{
  "tenders": [
    {
      "referenceNo": "...",
      "title": "...",
      "agency": "...",
      "publishedDate": "...",
      "closingDate": "...",
      "category": "...",
      "type": "...",
      "link": "..."
    }
  ],
  "totalCount": <integer — total tenders extracted>,
  "pagesScraped": <integer — number of pages visited>
}

Rules:
- Do not skip any listing. Capture every single card on every page.
- The link must be the real href from the anchor tag, not a constructed URL.
- If a listing has no anchor href, set link to null.
- Do not stop after page 1 — paginate fully.
"""


def scrape_gebiz() -> List[Dict[str, Any]]:
    """Scrape GeBIZ tender listings using Tinyfish AI browser automation."""
    os.environ["TINYFISH_API_KEY"] = TINYFISH_API_KEY

    try:
        from tinyfish import TinyFish
    except ImportError:
        raise RuntimeError(
            "tinyfish package not installed. Run: pip install tinyfish"
        )

    client = TinyFish()
    print(f"Starting GeBIZ scrape via Tinyfish...")

    result_json = None

    try:
        with client.agent.stream(
            url=GEBIZ_URL,
            goal=EXTRACTION_GOAL,
            browser_profile="stealth",
        ) as stream:
            for event in stream:
                event_type = getattr(event, "type", None)

                if event_type == "STARTED":
                    print(f"[Started] Run ID: {event.run_id}")

                elif event_type == "PROGRESS":
                    print(f"[Progress] {event.purpose}")

                elif event_type == "COMPLETE":
                    print(f"[Complete] Status: {event.status}")
                    result_json = event.result_json

                    if str(event.status) != "COMPLETED":
                        print(f"[Error] {event.error}")

                elif event_type == "HEARTBEAT":
                    pass  # keepalive, ignore

    except Exception as e:
        print(f"Tinyfish request failed: {e}")
        raise

    if not result_json:
        print("No result data returned from Tinyfish")
        return []

    # SDK may return a string or already-parsed dict
    if isinstance(result_json, str):
        try:
            result_json = json.loads(result_json)
        except json.JSONDecodeError as e:
            print(f"Failed to parse result JSON: {e}")
            print(f"Raw result: {result_json[:500]}")
            return []

    tenders_raw = result_json.get("tenders", [])
    pages_scraped = result_json.get("pagesScraped", 1)
    print(f"Extracted {len(tenders_raw)} tenders from {pages_scraped} page(s)")

    tenders = []
    now = datetime.now().isoformat()

    for raw in tenders_raw:
        reference_no = raw.get("referenceNo") or f"GEN-{abs(hash(raw.get('title', '')))}"
        # Strip secondary reference (e.g. "HLTHQ0ETT26000006 / MOH ITT B44/25" → "HLTHQ0ETT26000006")
        primary_ref = reference_no.split(" / ")[0].strip()

        # Use the link from tinyfish if valid, otherwise fall back to directlink with primary ref
        raw_link = raw.get("link") or ""
        if raw_link and "directlink.xhtml" in raw_link:
            tender_link = raw_link
        elif primary_ref and not primary_ref.startswith("GEN-"):
            tender_link = f"https://www.gebiz.gov.sg/ptn/opportunity/directlink.xhtml?docCode={primary_ref}"
        else:
            tender_link = GEBIZ_URL

        tender = {
            "id": primary_ref,
            "referenceNo": reference_no,
            "title": raw.get("title", "Unknown Title"),
            "agency": raw.get("agency", "Unknown Agency"),
            "publishedDate": raw.get("publishedDate", ""),
            "closingDate": raw.get("closingDate", ""),
            "description": (
                f"{raw.get('type', 'Tender')} - {reference_no} | "
                f"Agency: {raw.get('agency', '')} | "
                f"Category: {raw.get('category', '')}"
            ),
            "category": raw.get("category", "Uncategorized"),
            "link": tender_link,
            "crawledAt": now,
        }

        # Basic validation
        if len(tender["title"]) > 5 and tender["title"] != "Unknown Title":
            tenders.append(tender)

    return tenders


def save_data(data: List[Dict[str, Any]]):
    """Merge new tender data with existing data and persist to JSON."""
    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)

    existing_data = []
    if os.path.exists(OUTPUT_FILE):
        try:
            with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
                existing_data = json.load(f)
        except json.JSONDecodeError:
            pass

    existing_map = {item.get("id"): item for item in existing_data}
    new_count = 0
    updated_count = 0

    for item in data:
        item_id = item.get("id")
        if item_id in existing_map:
            existing_map[item_id] = item
            updated_count += 1
        else:
            existing_map[item_id] = item
            new_count += 1

    merged_data = list(existing_map.values())

    try:
        merged_data.sort(key=lambda x: x.get("publishedDate", ""), reverse=True)
    except Exception:
        pass

    merged_data = merged_data[:1000]

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(merged_data, f, indent=2, ensure_ascii=False)

    print(
        f"Saved {len(merged_data)} items "
        f"({new_count} new, {updated_count} updated) to {OUTPUT_FILE}"
    )


if __name__ == "__main__":
    print("Starting GeBIZ Crawler (Tinyfish)...")
    try:
        data = scrape_gebiz()
        if data:
            save_data(data)
        else:
            print("No data found.")
    except Exception as e:
        print(f"Crawler failed: {e}")
