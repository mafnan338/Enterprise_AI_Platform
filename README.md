# Enterprise AI Platform — Local Setup Guide

Runs 100% on your PC. No API keys. No cloud. Powered by **Ollama** (free, open-source local LLM runner).

---

## What's included

```
enterprise-ai-platform/
├── server/
│   └── index.js          ← Express server (proxies to Ollama)
├── public/
│   ├── index.html        ← Main UI
│   ├── css/
│   │   └── style.css     ← All styles
│   └── js/
│       └── app.js        ← Frontend logic
├── package.json
└── README.md
```

---

## Step 1 — Install Node.js

Download from https://nodejs.org (choose LTS version).

Verify it works:
```bash
node --version   # should show v18 or higher
npm --version
```

---

## Step 2 — Install Ollama

1. Go to https://ollama.com and download for your OS (Windows / Mac / Linux)
2. Install it (standard installer)
3. Open a terminal and start Ollama:

```bash
ollama serve
```

Leave this terminal open — Ollama must keep running.

---

## Step 3 — Download an AI model

Open a **second terminal** and run:

```bash
ollama pull llama3.2
```

This downloads ~2GB. You only need to do this once.

**Other good models (optional):**
```bash
ollama pull mistral       # Fast, good for chat
ollama pull gemma2        # Google's model, very capable
ollama pull phi3          # Small and fast (1.7GB)
ollama pull qwen2.5       # Multilingual
```

---

## Step 4 — Set up the project

Open a terminal in the `enterprise-ai-platform` folder:

```bash
# If you have the zip, unzip it first, then:
cd enterprise-ai-platform

# Install dependencies
npm install
```

---

## Step 5 — Run the platform

```bash
npm start
```

You should see:
```
✅ Enterprise AI Platform running at http://localhost:3000
   Make sure Ollama is running: ollama serve
   Recommended model: ollama pull llama3.2
```

Open your browser and go to: **http://localhost:3000**

---

## Using the platform

The sidebar has 5 modules:

| Module | What it does |
|--------|-------------|
| Customer Support | Pipeline & fan-out architecture for ticket routing |
| Sales Pipeline | CRM/ERP automation, lead scoring, retry logic |
| Self-Healing Infra | Docker restart policies, circuit breakers, feedback loops |
| Recommendations | User profiling, collaborative filtering, A/B testing |
| Architecture | Cross-cutting patterns and design decisions |

Click a module → ask any question → the local AI responds.

The model selector in the sidebar lets you switch between any Ollama models you have installed.

---

## Troubleshooting

**"Ollama not found" banner appears:**
- Make sure you ran `ollama serve` in a terminal
- Make sure the terminal is still open (don't close it)
- Click the Retry button in the banner

**"No models pulled yet":**
- Run `ollama pull llama3.2` in a terminal
- Refresh the page

**Slow responses:**
- Normal on first run — the model loads into RAM
- Subsequent responses are faster
- Try `phi3` for the fastest responses

**Port 3000 already in use:**
- Edit `server/index.js` and change `const PORT = 3000` to `3001` or any free port

**VS Code tip:**
- Install the **REST Client** extension to test the `/api/chat` endpoint directly
- Install **nodemon** for auto-restart: `npm install -g nodemon` then use `npm run dev`

---

## System requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| RAM | 8GB | 16GB |
| Storage | 5GB free | 10GB free |
| CPU | Any modern | 8+ cores |
| GPU | Not required | Speeds up inference |

---

## API endpoints (for testing)

```
GET  /health                 → Server health check
GET  /api/ollama/status      → Check if Ollama is running + list models
POST /api/ollama/pull        → Pull a model { "model": "llama3.2" }
POST /api/chat               → Send a message
     Body: {
       "module": "support",       // support | sales | infra | reco | arch
       "message": "your question",
       "model": "llama3.2",
       "history": []              // optional conversation history
     }
```
