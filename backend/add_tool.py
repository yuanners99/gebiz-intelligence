import argparse
import json
import os
import sys
import requests
import time
from datetime import datetime
from playwright.sync_api import sync_playwright

# Path to tools.json
TOOLS_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "data", "tools.json")
SAMPLE_TOOLS_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "data", "tools.sample.json")

def scrape_url(url):
    print(f"Scraping {url}...")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            
            page.goto(url, timeout=30000)
            page.wait_for_load_state('networkidle', timeout=10000)
            
            # Get main content text
            # Try to get meaningful text, avoiding nav/footer if possible
            # But for simplicity, let's get body text and clean it
            text = page.inner_text("body")
            
            # Cleanup: remove excessive whitespace
            clean_text = " ".join(text.split())
            browser.close()
            return clean_text[:8000] # Limit context window for LLM
            
    except Exception as e:
        print(f"Error scraping {url}: {e}")
        return None

def analyze_with_ollama(text, ollama_url, model):
    print(f"Analyzing with Ollama ({model}) at {ollama_url}...")
    
    system_prompt = """You are a technical product analyst for a government procurement intelligence firm. 
    Your goal is to extract high-value information about a software tool or product from the provided text to help match it with relevant government tenders.
    
    Return a JSON object with the following fields:
    - name: The specific name of the tool/product.
    - description: A professional, capability-focused description (2-3 sentences). Focus on what problems it solves and its unique value proposition. Avoid generic marketing fluff; be precise about its technical functions.
    - capabilities: A list of 5-8 specific technical keywords or short phrases (e.g., "Social Media Link Analysis", "Dark Web Monitoring", "Crypto Tracing"). Avoid generic terms like "Easy to use".
    - category: A specific technical category (e.g., "OSINT Profiling", "Digital Forensics", "Cyber Threat Intelligence").
    
    Return ONLY the JSON object. Do not include markdown formatting."""
    
    try:
        response = requests.post(
            f"{ollama_url}/api/generate",
            json={
                "model": model,
                "prompt": f"{system_prompt}\n\nText:\n{text}",
                "stream": False,
                "format": "json"
            }
        )
        response.raise_for_status()
        result = response.json()
        try:
            return json.loads(result['response'])
        except json.JSONDecodeError:
            print(f"Failed to parse JSON response: {result['response']}")
            return None
    except Exception as e:
        print(f"Ollama analysis failed: {e}")
        return None

def save_tool(tool_data):
    # Ensure directory exists
    os.makedirs(os.path.dirname(TOOLS_FILE), exist_ok=True)
    
    tools = []
    # Try to load existing tools, fallback to sample if tools.json doesn't exist
    if os.path.exists(TOOLS_FILE):
        try:
            with open(TOOLS_FILE, 'r', encoding='utf-8') as f:
                tools = json.load(f)
        except:
            pass
    elif os.path.exists(SAMPLE_TOOLS_FILE):
         try:
            with open(SAMPLE_TOOLS_FILE, 'r', encoding='utf-8') as f:
                tools = json.load(f)
         except:
            pass
            
    # Add new tool
    tool_id = f"tool-{int(time.time())}"
    tool_entry = {
        "id": tool_id,
        "name": tool_data.get("name", "Unknown Tool"),
        "description": tool_data.get("description", ""),
        "capabilities": tool_data.get("capabilities", []),
        "category": tool_data.get("category", "General"),
        "addedAt": datetime.now().isoformat()
    }
    
    tools.append(tool_entry)
    
    # Save to tools.json (ALWAYS save to the private file)
    with open(TOOLS_FILE, 'w', encoding='utf-8') as f:
        json.dump(tools, f, indent=2, ensure_ascii=False)
        
    print(f"Tool '{tool_entry['name']}' added to {TOOLS_FILE}")
    print(json.dumps(tool_entry, indent=2))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Add a tool by crawling a URL")
    parser.add_argument("url", help="URL of the tool/product page")
    parser.add_argument("--ollama", default="http://localhost:11434", help="Ollama URL")
    parser.add_argument("--model", default="llama3", help="Ollama model name")
    
    args = parser.parse_args()
    
    text = scrape_url(args.url)
    if text:
        tool_info = analyze_with_ollama(text, args.ollama, args.model)
        if tool_info:
            save_tool(tool_info)
        else:
            print("Failed to extract tool info.")
    else:
        print("Failed to scrape URL.")
