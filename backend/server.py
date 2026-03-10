import json
import os
import sys
from typing import List, Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel
import uvicorn
from fastapi.middleware.cors import CORSMiddleware

# Import logic from existing scripts
# We need to ensure add_tool.py is in the python path or importable
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import add_tool
import crawler_tinyfish as crawler

app = FastAPI(title="GeBIZ Intelligence API")

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
TOOLS_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "data", "tools.json")
OPPORTUNITIES_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "data", "opportunities.json")

class ToolModel(BaseModel):
    id: str
    name: str
    description: str
    capabilities: List[str]
    category: Optional[str] = "General"
    url: Optional[str] = None
    addedAt: Optional[str] = None

class UrlRequest(BaseModel):
    url: str
    ollama_url: Optional[str] = "http://10.9.12.11:11434"
    model: Optional[str] = "llama3.1:8b"

@app.get("/api/tools")
def get_tools():
    if os.path.exists(TOOLS_FILE):
        try:
            with open(TOOLS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return []
    return []

@app.post("/api/tools")
def save_tool(tool: ToolModel):
    # Load existing
    tools = []
    if os.path.exists(TOOLS_FILE):
        try:
            with open(TOOLS_FILE, 'r', encoding='utf-8') as f:
                tools = json.load(f)
        except:
            pass
    
    # Check if exists (update) or add
    existing_index = next((index for (index, d) in enumerate(tools) if d["id"] == tool.id), None)
    
    tool_dict = tool.dict()
    if existing_index is not None:
        tools[existing_index] = tool_dict
    else:
        tools.append(tool_dict)
        
    # Save
    os.makedirs(os.path.dirname(TOOLS_FILE), exist_ok=True)
    with open(TOOLS_FILE, 'w', encoding='utf-8') as f:
        json.dump(tools, f, indent=2, ensure_ascii=False)
        
    return {"status": "success", "tool": tool_dict}

@app.delete("/api/tools/{tool_id}")
def delete_tool(tool_id: str):
    if not os.path.exists(TOOLS_FILE):
        return {"status": "not found"}
        
    try:
        with open(TOOLS_FILE, 'r', encoding='utf-8') as f:
            tools = json.load(f)
            
        tools = [t for t in tools if t["id"] != tool_id]
        
        with open(TOOLS_FILE, 'w', encoding='utf-8') as f:
            json.dump(tools, f, indent=2, ensure_ascii=False)
            
        return {"status": "deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze-url")
def analyze_url(request: UrlRequest):
    print(f"Analyzing URL: {request.url}")
    text = add_tool.scrape_url(request.url)
    if not text:
        raise HTTPException(status_code=400, detail="Failed to scrape URL")
        
    tool_info = add_tool.analyze_with_ollama(text, request.ollama_url, request.model)
    if not tool_info:
        raise HTTPException(status_code=500, detail="Failed to analyze content with Ollama")
        
    return tool_info

@app.post("/api/crawl")
def trigger_crawl(background_tasks: BackgroundTasks):
    background_tasks.add_task(run_crawl)
    return {"status": "started", "message": "Crawler started in background"}

def run_crawl():
    print("Starting background crawl...")
    try:
        data = crawler.scrape_gebiz()
        if data:
            crawler.save_data(data)
            print("Background crawl completed successfully.")
        else:
            print("Background crawl found no data.")
    except Exception as e:
        print(f"Background crawl failed: {e}")

@app.get("/api/tenders")
def get_tenders():
    if os.path.exists(OPPORTUNITIES_FILE):
        try:
            with open(OPPORTUNITIES_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return []
    return []

if __name__ == "__main__":
    uvicorn.run("server:app", host="0.0.0.0", port=8001, reload=True)
