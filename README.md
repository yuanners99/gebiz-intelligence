# GeBIZ Intelligence

**Stop manually hunting for government tenders. Let AI do it for you.**

GeBIZ Intelligence monitors Singapore's government procurement portal daily, scores every new opportunity against your company's tools and services, and surfaces the ones worth bidding on — ranked by relevance.

---

## The Problem

Every day, dozens of new government tenders are posted on [GeBIZ](https://www.gebiz.gov.sg). Manually checking the portal, reading each listing, and figuring out which ones your company can actually bid for is tedious and easy to miss. Most companies either skip it entirely or dedicate significant staff time to it.

## The Solution

GeBIZ Intelligence automates the entire pipeline:

1. **Crawls GeBIZ daily** using [Tinyfish](https://tinyfish.ai) AI browser automation — handles dynamic page rendering, full pagination, and extracts a unique direct link to every individual listing
2. **Scores every tender** against your company's specific tools and capabilities using a local LLM via [Ollama](https://ollama.com)
3. **Surfaces the best opportunities** in a clean dashboard, sorted by relevance score with AI-generated reasoning

---

## Features

- **AI-powered relevance scoring** — each tender gets a 0–100 score, a confidence level (High / Medium / Low), and an explanation of exactly which of your tools match and why
- **Daily automated crawl** via GitHub Actions — fresh opportunities every morning without lifting a finger
- **Direct tender links** — every listing links directly to its GeBIZ detail page via `directlink.xhtml?docCode=...`, not just the generic listing overview
- **Tool management** — add your company's products/services by pasting a URL; the LLM extracts capabilities automatically, or add them manually
- **Privacy-first** — your company tools and all AI analysis stay on your machine; Ollama runs locally and nothing is sent to the cloud
- **Fully local** — React frontend + FastAPI backend, runs entirely on your laptop with no SaaS dependency

---

## Tech Stack

| Layer | Technology |
|---|---|
| Browser automation | [Tinyfish](https://tinyfish.ai) AI web agent |
| Backend API | Python + FastAPI |
| AI analysis | [Ollama](https://ollama.com) (local LLM) |
| Frontend | React + TypeScript + Tailwind CSS |
| State management | Zustand (persisted to localStorage) |
| Build tool | Vite |
| Scheduling | GitHub Actions (daily cron) |

---

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+ with [pnpm](https://pnpm.io)
- [Ollama](https://ollama.com) running locally with a model pulled (e.g. `ollama pull llama3.1:8b`)
- A [Tinyfish API key](https://tinyfish.ai)

### 1. Clone & install

```bash
git clone https://github.com/your-username/gebiz-intelligence.git
cd gebiz-intelligence

# Backend
pip install -r backend/requirements.txt

# Frontend
pnpm install
```

### 2. Configure your API key

Set your Tinyfish API key as an environment variable before running the crawler:

```bash
# Windows
set TINYFISH_API_KEY=sk-tinyfish-your-key-here

# macOS / Linux
export TINYFISH_API_KEY=sk-tinyfish-your-key-here
```

### 3. Run the crawler

```bash
python backend/crawler_tinyfish.py
```

This fetches today's GeBIZ listings and saves them to `public/data/opportunities.json`.

### 4. Start the app

```bash
# Terminal 1 — Backend API (port 8001)
python backend/server.py

# Terminal 2 — Frontend (port 5174)
pnpm dev
```

Open [http://localhost:5174](http://localhost:5174).

### 5. Add your company tools

Go to the **Tools** page and either:
- Paste in a product/service page URL — the LLM extracts the name, description, and capability tags automatically
- Or add tools manually

### 6. Run AI analysis

On the **Dashboard**, click **Run AI Analysis**. Each tender is scored against your tools and sorted highest-to-lowest.

---

## Automated Daily Crawl

The GitHub Actions workflow (`.github/workflows/crawl.yml`) runs the crawler every day at midnight UTC and commits the updated data automatically.

To enable it on your fork:
1. Add `TINYFISH_API_KEY` as a repository secret: **Settings → Secrets and variables → Actions → New repository secret**
2. The workflow handles the rest — no servers to manage

---

## Project Structure

```
gebiz-intelligence/
├── backend/
│   ├── crawler_tinyfish.py   # GeBIZ crawler — Tinyfish AI browser automation
│   ├── add_tool.py           # Tool ingestion via URL scraping + Ollama
│   ├── server.py             # FastAPI REST API
│   └── requirements.txt
├── src/
│   ├── pages/
│   │   ├── Dashboard.tsx     # Opportunity feed + AI scoring UI
│   │   ├── Tools.tsx         # Company tool management
│   │   └── Settings.tsx      # Ollama configuration
│   ├── services/
│   │   ├── dataService.ts    # Data fetching helpers
│   │   └── ollama.ts         # LLM relevance analysis
│   └── store/
│       └── useAppStore.ts    # Zustand global state
├── public/data/              # Runtime-generated, gitignored
│   ├── opportunities.json    # Crawled tenders (generated by crawler)
│   └── tools.json            # Your company tools (private, local only)
└── .github/workflows/
    └── crawl.yml             # Daily automated crawl via GitHub Actions
```

---

## Data & Privacy

| File | Description | Committed? |
|---|---|---|
| `public/data/opportunities.json` | Crawled GeBIZ tenders | No — generated on each run |
| `public/data/tools.json` | Your company's tools & capabilities | No — stays local only |

All AI scoring runs locally via Ollama. Analysis results are stored in your browser's localStorage only.

---

## License

MIT
