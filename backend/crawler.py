import json
import os
import time
from datetime import datetime
from typing import List, Dict, Any
import re

from playwright.sync_api import sync_playwright

# Output path relative to this script
OUTPUT_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "data", "opportunities.json")
GEBIZ_URL = "https://www.gebiz.gov.sg/ptn/opportunity/BOListing.xhtml?origin=menu"

def segment_listing_texts(text: str):
    text = text.replace('\r', '')
    pattern = r'(?:Quotation\s+-\s.*?|Tender Lite\s+-\s.*?|Tender\s+-\s.*?)(?:Electronic Submission)'
    matches = re.finditer(pattern, text, flags=re.DOTALL)
    segments = []
    for m in matches:
        seg = m.group(0).strip()
        # filter obvious non-listing noise
        if 'GETTING STARTED' in seg or 'ANNOUNCEMENTS' in seg:
            continue
        segments.append(seg)
    return segments

def click_today_filter(page):
    try:
        btn = page.locator("button:has-text('Today')")
        if btn.count() > 0:
            btn.first.click()
            page.wait_for_load_state('networkidle', timeout=10000)
            return
        link = page.locator("a:has-text('Today')")
        if link.count() > 0:
            link.first.click()
            page.wait_for_load_state('networkidle', timeout=10000)
            return
        any_el = page.locator("text=Today")
        if any_el.count() > 0:
            any_el.first.click()
            page.wait_for_load_state('networkidle', timeout=10000)
            return
    except Exception as e:
        print(f"Failed to click Today filter: {e}")

def go_next_page(page, page_index):
    try:
        # Ensure pagination controls are visible
        try:
            last_height = 0
            for _ in range(8):
                page.keyboard.press("End")
                time.sleep(0.3)
                h = page.evaluate("document.body.scrollHeight")
                if h == last_height:
                    break
                last_height = h
        except Exception:
            pass
        next_link = page.locator("a:has-text('Next')")
        if next_link.count() > 0:
            try:
                next_link.first.click()
                page.wait_for_load_state('networkidle', timeout=15000)
                return True
            except Exception as e:
                print(f"Next click failed: {e}")
                # fall through to numeric pagination
        # Try numeric pagination (e.g., 2, 3, ...)
        target_num = str(page_index + 1)
        num_link = page.locator(f"a:has-text('{target_num}')")
        if num_link.count() > 0:
            try:
                num_link.first.click()
                page.wait_for_load_state('networkidle', timeout=15000)
                return True
            except Exception as e:
                print(f"Numeric page {target_num} click failed: {e}")
        return False
    except Exception as e:
        print(f"Pagination detection failed: {e}")
        return False

def scrape_gebiz():
    data = []
    
    with sync_playwright() as p:
        # Launch browser (headless for GitHub Actions)
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        
        print(f"Navigating to {GEBIZ_URL}...")
        try:
            page.goto(GEBIZ_URL, timeout=60000)
            page.wait_for_load_state('networkidle', timeout=30000)
        except Exception as e:
            print(f"Navigation timeout or error: {e}")
        
        # New strategy: filter to Today and paginate through pages, parsing visible text
        click_today_filter(page)
        processed_texts = set()
        page_index = 1
        while True:
            try:
                try:
                    container_text = page.inner_text("#contentForm")
                except Exception:
                    container_text = page.inner_text("body")
                
                segments = segment_listing_texts(container_text)
                segments = [s for s in segments if 'Agency' in s and 'Procurement Category' in s and 'Electronic Submission' in s]
                print(f"Page {page_index}: segmented {len(segments)} listing blocks.")
                
                for text_content in segments:
                    try:
                        if text_content in processed_texts:
                            continue
                        processed_texts.add(text_content)
                        
                        lines = [l.strip() for l in text_content.split('\n') if l.strip()]
                        
                        if "Published" not in text_content:
                            continue
                        
                        title = "Unknown Title"
                        agency = "Unknown Agency"
                        published_date = datetime.now().strftime("%Y-%m-%d")
                        closing_date = ""
                        reference_no = ""
                        category = "Uncategorized"
                        
                        metadata_keywords = ["NEW", "UPDATED", "Awarded", "WHOLE OF GOVT", "OPEN", "Shortlisted", "Closing on", "Closed", "Published", "Agency", "Tender Ref. No.", "Category"]
                        
                        # Document header (contains doc type and reference number)
                        doc_idx = -1
                        for i, line in enumerate(lines):
                            if line.startswith("Quotation -") or line.startswith("Tender -") or line.startswith("Tender Lite -"):
                                doc_idx = i
                                # Parse reference number from header
                                header = line.replace("Quotation -", "").replace("Tender -", "").replace("Tender Lite -", "").strip()
                                if " / " in header:
                                    header_parts = header.split(" / ")
                                    reference_no = header_parts[0].strip()
                                else:
                                    reference_no = header.strip()
                                break
                        
                        # Title: prefer longest non-label line between header and Agency
                        agency_label_idx = -1
                        for i, line in enumerate(lines):
                            if line.startswith("Agency"):
                                agency_label_idx = i
                                break
                        search_start = doc_idx + 1 if doc_idx >= 0 else 0
                        search_end = agency_label_idx if agency_label_idx >= 0 else len(lines)
                        title_candidates = []
                        for i in range(search_start, search_end):
                            line = lines[i]
                            if len(line) < 10:
                                continue
                            if any(line.startswith(k) for k in metadata_keywords):
                                continue
                            if ":" in line and not line.startswith("S/N"):
                                continue
                            if line.startswith("OPEN"):
                                continue
                            title_candidates.append(line)
                        if title_candidates:
                            title = max(title_candidates, key=len)
                        else:
                            # fallback: try to extract from description lines using OPEN marker
                            for i in range(search_start, len(lines)):
                                line = lines[i]
                                if line.startswith("OPEN") and i + 1 < len(lines):
                                    cand = lines[i+1]
                                    if len(cand) > 10 and not any(cand.startswith(k) for k in metadata_keywords):
                                        title = cand
                                        break
                        
                        if title in ["Unknown Title", "Closing on"] or len(title) < 10:
                            candidates = [l for l in lines if len(l) > 10 and "Closing on" not in l and "Closed" not in l and "Published" not in l]
                            if candidates:
                                title = max(candidates, key=len)
                        
                        # Agency: use explicit label parsing
                        for i, line in enumerate(lines):
                            if line.startswith("Agency"):
                                after = ""
                                if ":" in line:
                                    parts = line.split(":", 1)
                                    after = parts[1].strip()
                                else:
                                    after = line.replace("Agency", "").strip(" :")
                                if after:
                                    agency = after
                                else:
                                    for j in range(i+1, min(i+6, len(lines))):
                                        cand = lines[j].strip()
                                        if not cand:
                                            continue
                                        if any(cand.startswith(k) for k in ["Published", "Closing on", "Closed", "Procurement Category", "Electronic Submission", "S/N", "OPEN"]):
                                            break
                                        agency = cand
                                        break
                                break
                        
                        if agency == "Unknown Agency" and len(lines) > 1:
                            candidate = lines[1]
                            if "Published" not in candidate and "Closing" not in candidate and "Closed" not in candidate:
                                 agency = candidate
                        
                        for i, line in enumerate(lines):
                            if "Published" in line:
                                match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", line)
                                if match: 
                                    published_date = match.group(1)
                                    time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", line)
                                    if time_match: published_date += f" {time_match.group(1)}"
                                elif i + 1 < len(lines):
                                    match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", lines[i+1])
                                    if match: 
                                        published_date = match.group(1)
                                        time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+1])
                                        if time_match:
                                            published_date += f" {time_match.group(1)}"
                            
                            if "Closing on" in line or "Closed" in line:
                                match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", line)
                                if match: 
                                    closing_date = match.group(1)
                                    time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", line)
                                    if time_match: closing_date += f" {time_match.group(1)}"
                                elif i + 1 < len(lines):
                                    match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", lines[i+1])
                                    if match: 
                                        closing_date = match.group(1)
                                        time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+1])
                                        if time_match:
                                            closing_date += f" {time_match.group(1)}"
                                    elif i + 2 < len(lines):
                                         time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+2])
                                         if time_match:
                                            closing_date += f" {time_match.group(1)}"
                        
                        for line in lines:
                            if "Ref. No." in line or "Reference No." in line:
                                if " - " in line:
                                    parts = line.split(" - ")
                                    if len(parts) > 1: reference_no = parts[-1].strip()
                                else:
                                    parts = line.split(":")
                                    if len(parts) > 1: reference_no = parts[-1].strip()
                            
                            if "Procurement Category" in line:
                                pass
                        
                        for i, line in enumerate(lines):
                            if "Procurement Category" in line:
                                if i + 1 < len(lines):
                                    category = lines[i+1].strip()
                                elif ":" in line:
                                    category = line.split(":")[-1].strip()
                                elif " " in line:
                                     parts = line.replace("Procurement Category", "").strip()
                                     if parts: category = parts
                        
                        if not reference_no:
                            for line in lines:
                                if re.search(r'\b[A-Z]{2,4}/[A-Z0-9/.-]+\b', line):
                                    reference_no = line
                                    break
                        
                        if not reference_no:
                            reference_no = f"GEN-{hash(title)}"
                        
                        clean_desc_lines = [
                            l for l in lines 
                            if "Closing on" not in l 
                            and "Closed" not in l
                            and "Published" not in l 
                            and "Agency" not in l
                            and "Tender Ref. No." not in l
                        ]
                        description = " ".join(clean_desc_lines)
                        
                        tender = {
                            "id": reference_no,
                            "referenceNo": reference_no,
                            "title": title,
                            "agency": agency,
                            "publishedDate": published_date,
                            "closingDate": closing_date,
                            "description": description, 
                            "category": category,
                            "link": "https://www.gebiz.gov.sg/ptn/opportunity/BOListing.xhtml?origin=menu",
                            "crawledAt": datetime.now().isoformat()
                        }
                        
                        if len(title) > 10 and title != "Closing on" and "Closing on" not in title:
                            data.append(tender)
                        
                    except Exception as e:
                        print(f"Error extracting item: {e}")
                
                if not go_next_page(page, page_index):
                    break
                page_index += 1
            except Exception as e:
                print(f"Page processing error: {e}")
                break

        browser.close()
        return data
        
        try:
            page.wait_for_selector("text=Closing on", timeout=20000)
        except Exception as e:
            print(f"Timeout waiting for 'Closing on' text: {e}")
            
        # Strategy: GeBIZ listing items are often large buttons or divs.
        # The 'Closing on' text is deeply nested.
        # We need to find the specific container class used by GeBIZ.
        # Let's try to dump the HTML structure around 'Closing on' to debug, 
        # or use a broader search.
        
        # Let's try finding all buttons that contain "Closing on" first, 
        # as GeBIZ items are clickable.
        
        items = page.locator("button:has-text('Closing on'), a:has-text('Closing on'), div.list-view-item").all()
        
        if not items:
            # Fallback: Get elements containing "Closing on" and look for a parent with significant text
            # Previous attempts failed because we might not have gone up enough levels
            # or the structure is not what we expected.
            
            # Let's look for the main content form
            # Usually id="contentForm"
            
            # Trying a different approach: Get all text content and parse it manually?
            # No, that's messy.
            
            # Let's try to find the container by looking for "Tender Ref. No." which is also common
            items = page.locator("div:has-text('Closing on'):has-text('Published')").all()
            
            # Filter to keep only the outermost containers that look like list items
            # This is hard to do blindly.
            
            # Let's try to find the specific class names dynamically
            # We assume there's a repeating structure.
            pass

        # If we still have nothing, revert to "Closing on" text locator but go higher
        if not items:
             items = page.locator("text=Closing on").all()

        print(f"Found {len(items)} potential item anchors.")
        
        processed_texts = set()

        for item in items:
            try:
                # If it's a text node locator, we need to go up.
                # If it's a button/div locator, we might already be at the container.
                
                # Let's try to get the text of the element itself.
                text_content = item.inner_text()
                
                # If text is too short (just "Closing on"), go up
                if len(text_content) < 50:
                    # Go up 1 level
                    item = item.locator("..")
                    text_content = item.inner_text()
                    
                    if len(text_content) < 50:
                        # Go up another level
                        item = item.locator("..")
                        text_content = item.inner_text()
                        
                        if len(text_content) < 50:
                             # Go up one more level (total 3)
                            item = item.locator("..")
                            text_content = item.inner_text()
                            
                            if len(text_content) < 50:
                                 # Go up one more level (total 4)
                                item = item.locator("..")
                                text_content = item.inner_text()

                if text_content in processed_texts:
                    continue
                processed_texts.add(text_content)
                
                lines = [l.strip() for l in text_content.split('\n') if l.strip()]
                
                # DEBUG: Print lines to see what we are getting
                # print(f"DEBUG LINES: {lines}")
                
                # Check if this looks like a tender listing
                if "Closing on" not in text_content or "Published" not in text_content:
                    continue
                
                title = "Unknown Title"
                agency = "Unknown Agency"
                published_date = datetime.now().strftime("%Y-%m-%d")
                closing_date = ""
                reference_no = ""
                category = "Uncategorized"
                
                # --- Robust Parsing ---
                
                # Metadata keywords to ignore when looking for title
                metadata_keywords = ["NEW", "UPDATED", "Awarded", "WHOLE OF GOVT", "OPEN", "Shortlisted", "Closing on", "Published", "Agency", "Tender Ref. No.", "Category"]
                
                # 1. Title: Usually the first line that is NOT metadata and has sufficient length
                for line in lines:
                    # Skip short lines or metadata
                    if len(line) < 5: continue
                    if any(line.startswith(k) for k in metadata_keywords): continue
                    if "Closing on" in line or "Published" in line: continue
                    
                    # If we found a substantial line, assume it's the title
                    title = line
                    break

                # Validation: Title must not be a date or generic label
                if title in ["Unknown Title", "Closing on"] or len(title) < 10:
                     # Try finding the longest line that isn't the full description
                     candidates = [l for l in lines if len(l) > 10 and "Closing on" not in l and "Published" not in l]
                     if candidates:
                         title = max(candidates, key=len)

                # 2. Agency: Often near the title
                # Look for line that looks like an agency name (usually uppercase or Title Case, no colons)
                # Skip the title itself
                for line in lines:
                    if line == title: continue
                    if "Agency" in line: continue # Skip "Agency: " label if present, we want the value
                    if "Published" in line: break # Stop if we hit dates
                    
                    # Heuristic: Agencies often end with "Board", "Ministry", "Authority", "School", "Force"
                    if any(k in line for k in ["Ministry", "Board", "Authority", "School", "Force", "Department", "Council"]):
                        agency = line
                        break
                
                if agency == "Unknown Agency" and len(lines) > 1:
                    # If line 2 is not metadata, assume it is agency
                    candidate = lines[1]
                    if "Published" not in candidate and "Closing" not in candidate:
                         agency = candidate

                # 3. Dates
                for i, line in enumerate(lines):
                    if "Published" in line:
                        # Check same line
                        match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", line)
                        if match: 
                            published_date = match.group(1)
                            # Check for time on same line
                            time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", line)
                            if time_match: published_date += f" {time_match.group(1)}"
                        # Check next line if not found
                        elif i + 1 < len(lines):
                            match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", lines[i+1])
                            if match: 
                                published_date = match.group(1)
                                
                                # Try to grab time as well (e.g. 10:30 AM) from same line
                                time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+1])
                                if time_match:
                                    published_date += f" {time_match.group(1)}"
                    
                    if "Closing on" in line:
                        # Check same line
                        match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", line)
                        if match: 
                            closing_date = match.group(1)
                            # Check for time on same line
                            time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", line)
                            if time_match: closing_date += f" {time_match.group(1)}"
                        # Check next line if not found
                        elif i + 1 < len(lines):
                            match = re.search(r"(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})", lines[i+1])
                            if match: 
                                closing_date = match.group(1)
                                
                                # Try to grab time as well from same line
                                time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+1])
                                if time_match:
                                    closing_date += f" {time_match.group(1)}"
                            # Check next NEXT line for time (sometimes date is line 1, time is line 2)
                            elif i + 2 < len(lines):
                                 time_match = re.search(r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)", lines[i+2])
                                 if time_match:
                                    closing_date += f" {time_match.group(1)}"

                # 4. Reference No & Category
                # Look for "Tender Ref. No." or similar
                for line in lines:
                    if "Ref. No." in line or "Reference No." in line or "Quotation -" in line or "Tender -" in line or "Tender Lite -" in line:
                         # e.g. "Quotation - MHASPF03000027928"
                         if " - " in line:
                             parts = line.split(" - ")
                             if len(parts) > 1: reference_no = parts[-1].strip()
                         else:
                             parts = line.split(":")
                             if len(parts) > 1: reference_no = parts[-1].strip()
                    
                    if "Procurement Category" in line:
                         # It might be on the same line "Procurement Category IT..."
                         # Or next line
                         # Based on user data, it seems to be next line often
                         pass
                
                # Scan for Category specifically in the lines list
                for i, line in enumerate(lines):
                    if "Procurement Category" in line:
                        if i + 1 < len(lines):
                            category = lines[i+1].strip()
                        # Fallback: check same line
                        elif ":" in line:
                            category = line.split(":")[-1].strip()
                        elif " " in line: # e.g. "Procurement Category IT"
                             parts = line.replace("Procurement Category", "").strip()
                             if parts: category = parts

                # Fallback for Ref No
                if not reference_no:
                    # Look for typical ref patterns in all lines
                    for line in lines:
                        # e.g., AD/..., MOE/..., T-...
                        if re.search(r'\b[A-Z]{2,4}/[A-Z0-9/.-]+\b', line):
                            reference_no = line
                            break
                
                if not reference_no:
                     reference_no = f"GEN-{hash(title)}"
                
                # --- DEEP CRAWL: Click and get details ---
                # Find the click target (title or the button itself)
                # We need to click the specific element that matches this item
                
                # NOTE: GeBIZ is a SPA. Clicking navigates away. We must go back.
                # This is very slow and fragile.
                # For now, let's stick to list scraping but improve it.
                
                # Clean description (remove metadata lines)
                clean_desc_lines = [
                    l for l in lines 
                    if "Closing on" not in l 
                    and "Published" not in l 
                    and "Agency" not in l
                    and "Tender Ref. No." not in l
                ]
                description = " ".join(clean_desc_lines)
                
                tender = {
                    "id": reference_no,
                    "referenceNo": reference_no,
                    "title": title,
                    "agency": agency,
                    "publishedDate": published_date,
                    "closingDate": closing_date,
                    "description": description, 
                    "category": category,
                    "link": "https://www.gebiz.gov.sg/ptn/opportunity/BOListing.xhtml?origin=menu",
                    "crawledAt": datetime.now().isoformat()
                }
                
                # Validation: Title must be substantial
                if len(title) > 10 and title != "Closing on" and "Closing on" not in title:
                    data.append(tender)
                
            except Exception as e:
                print(f"Error extracting item: {e}")

        browser.close()
        
    return data

def save_data(data: List[Dict[str, Any]]):
    # Ensure output directory exists
    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)
    
    # Load existing data to merge/update
    existing_data = []
    if os.path.exists(OUTPUT_FILE):
        try:
            with open(OUTPUT_FILE, 'r', encoding='utf-8') as f:
                existing_data = json.load(f)
        except json.JSONDecodeError:
            pass
            
    # Merge: Update existing items, add new ones
    existing_map = {item.get('id'): item for item in existing_data}
    
    new_count = 0
    updated_count = 0
    
    for item in data:
        item_id = item.get('id')
        if item_id in existing_map:
            existing_map[item_id] = item
            updated_count += 1
        else:
            existing_map[item_id] = item
            new_count += 1
            
    # Convert back to list
    merged_data = list(existing_map.values())
    
    # Sort by published date (descending) if possible
    try:
        merged_data.sort(key=lambda x: x.get('publishedDate', ''), reverse=True)
    except:
        pass
        
    # Limit to last 1000 items
    merged_data = merged_data[:1000]
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(merged_data, f, indent=2, ensure_ascii=False)
        
    print(f"Saved {len(merged_data)} items ({new_count} new, {updated_count} updated) to {OUTPUT_FILE}")

if __name__ == "__main__":
    print("Starting GeBIZ Crawler...")
    try:
        data = scrape_gebiz()
        if data:
            save_data(data)
        else:
            print("No data found.")
    except Exception as e:
        print(f"Crawler failed: {e}")
