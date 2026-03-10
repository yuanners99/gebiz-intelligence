# GeBIZ Intelligence

**Stop manually hunting for government tenders. Let AI do it for you.**

GeBIZ Intelligence monitors Singapore's government procurement portal daily, scores every new opportunity against your company's tools and services, and surfaces the ones worth bidding on — ranked by relevance.

---

## The Problem

Every day, dozens of new government tenders are posted on [GeBIZ](https://www.gebiz.gov.sg). Manually checking the portal, reading each listing, and figuring out which ones your company can actually bid for is tedious and easy to miss. Most companies either skip it entirely or dedicate significant staff time to it.

## The Solution

GeBIZ Intelligence automates the entire pipeline:

1. **Crawls GeBIZ daily** using [Tinyfish](https://tinyfish.ai) AI browser automation — handles dynamic page rendering, full pagination, and extracts a unique direct link to every individual listing
2. **Scores every tender** against your company's specific tools and capabilities using your choice of AI model (Ollama, OpenAI, or Claude)
3. **Surfaces the best opportunities** in a clean dashboard, sorted by relevance score with AI-generated reasoning

---

## Features

- **AI-powered relevance scoring** — each tender gets a 0–100 score, a confidence level (High / Medium / Low), and an explanation of exactly which of your tools match and why
- **Daily automated crawl** via GitHub Actions — fresh opportunities every morning without lifting a finger
- **Direct tender links** — every listing links directly to its GeBIZ detail page, not just the generic listing overview
- **Tool management** — add your company's products/services by pasting a URL; the LLM extracts capabilities automatically, or add them manually
- **Flexible AI provider** — use Ollama (local/free), OpenAI, or Claude for analysis
- **Filter by closing date** — quickly view tenders closing today, this week, or this month

---

## Tech Stack

| Layer | Technology |
|---|---|
| Browser automation | [Tinyfish](https://tinyfish.ai) AI web agent |
| Backend API | Python + FastAPI |
| AI analysis | Ollama / OpenAI / Claude (configurable) |
| Frontend | React + TypeScript + Tailwind CSS |
| State management | Zustand |
| Build tool | Vite |
| Scheduling | GitHub Actions (daily cron) |

---

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+ with [pnpm](https://pnpm.io)
- A [Tinyfish API key](https://tinyfish.ai) — sign up at tinyfish.ai to get one
- An AI provider (pick one):
  - **Ollama** (free, local) — install from [ollama.com](https://ollama.com) and pull a model: `ollama pull llama3.1:8b`
  - **OpenAI** — API key from [platform.openai.com](https://platform.openai.com)
  - **Claude** — API key from [console.anthropic.com](https://console.anthropic.com)

---

### Step 1 — Fork & clone

Fork this repo on GitHub, then clone your fork:

```bash
git clone https://github.com/your-username/gebiz-intelligence.git
cd gebiz-intelligence
```

---

### Step 2 — Add your Tinyfish API key to GitHub

This is what powers the daily automated crawl. Without it, GitHub Actions cannot fetch GeBIZ data.

1. Go to your forked repo on GitHub
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Name: `TINYFISH_API_KEY`
5. Value: your Tinyfish API key (get one at [tinyfish.ai](https://tinyfish.ai))
6. Click **Add secret**

The GitHub Actions workflow will now run every day at midnight UTC, crawl GeBIZ, and commit fresh tender data to your repo automatically.

> To trigger the first crawl immediately without waiting for midnight: go to **Actions** → **Daily GeBIZ Crawl** → **Run workflow**.

---

### Step 3 — Install dependencies

```bash
# Backend
pip install -r backend/requirements.txt

# Frontend
pnpm install
```

---

### Step 4 — Start the app

```bash
# Terminal 1 — Backend API (port 8001)
python backend/server.py

# Terminal 2 — Frontend (port 5174)
pnpm dev
```

Open [http://localhost:5174](http://localhost:5174). Tender data loads automatically from the latest crawl committed by GitHub Actions.

---

### Step 5 — Configure AI provider

Go to **Settings** in the app and choose your AI provider:

- **Ollama** — enter your Ollama URL (default: `http://localhost:11434`) and model name
- **OpenAI** — enter your API key and model name (e.g. `gpt-4o-mini`)
- **Claude** — enter your API key and model name (e.g. `claude-haiku-4-5-20251001`)

---

### Step 6 — Add your company tools

Go to the **Tools** page and either:
- Paste in a product/service page URL — the LLM extracts the name, description, and capability tags automatically
- Or add tools manually with a name, description, and keywords

---

### Step 7 — Run AI analysis

On the **Dashboard**, click **Run AI Analysis**. Each tender is scored against your tools and sorted highest-to-lowest. Click any tender to see the full reasoning and matched tools.

---

## Project Structure

```
gebiz-intelligence/
├── backend/
│   ├── crawler_tinyfish.py   # GeBIZ crawler — Tinyfish AI browser automation
│   ├── add_tool.py           # Tool ingestion via URL scraping + LLM
│   ├── server.py             # FastAPI REST API
│   └── requirements.txt
├── src/
│   ├── pages/
│   │   ├── Dashboard.tsx     # Opportunity feed + AI scoring UI
│   │   ├── Tools.tsx         # Company tool management
│   │   └── Settings.tsx      # AI provider configuration
│   ├── services/
│   │   ├── dataService.ts    # Data fetching
│   │   └── ollama.ts         # AI analysis (routes to Ollama / OpenAI / Claude)
│   └── store/
│       └── useAppStore.ts    # Zustand global state
├── public/data/              # Runtime-generated, gitignored locally
│   ├── opportunities.json    # Crawled tenders (committed by GitHub Actions)
│   └── tools.json            # Your company tools (private, never committed)
└── .github/workflows/
    └── crawl.yml             # Daily automated crawl
```

---

## Data & Privacy

| File | Committed to repo? |
|---|---|
| `public/data/opportunities.json` | Yes — by GitHub Actions only (public GeBIZ data) |
| `public/data/tools.json` | Never — stays on your machine only |

AI analysis results are stored in your browser's localStorage only and never leave your machine.

---

## License

MIT
