<div align="center">

<img src="docs/logo.png" alt="Mock Interview Coach Logo" width="140" height="140" />

# Mock Interview Coach

**Practice live voice job interviews tailored to any job posting (*Stellenanzeige*) — and get structured feedback scored against the role.**  
*Real-time WebRTC voice. Bilingual German & English. Open-source & self-hostable.*

[![LiveKit Agents](https://img.shields.io/badge/LiveKit_Agents-1.4%2B-6366f1?style=for-the-badge&logo=webrtc&logoColor=white)](#%EF%B8%8F-architecture)
[![Languages](https://img.shields.io/badge/Bilingual-DE_%7C_EN-10b981?style=for-the-badge)](#%E2%9C%A8-key-features)
[![License: MIT](https://img.shields.io/badge/License-MIT-3b82f6?style=for-the-badge)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/TarDeb/livekit-mock-interview-coach?style=for-the-badge&color=f59e0b)](https://github.com/TarDeb/livekit-mock-interview-coach/stargazers)

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6.x-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Deepgram-Nova--3-13EF93?style=flat-square" alt="Deepgram Nova-3" />
</p>

<p align="center">
  <a href="#-screenshots">Screenshots</a> •
  <a href="#-key-features">Features</a> •
  <a href="#-why-mock-interview-coach">Why This?</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#%EF%B8%8F-architecture">Architecture</a> •
  <a href="#-data-channel-protocol">Protocol</a>
</p>

</div>

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshot-setup-en.png" alt="Interview Setup — English Standard" />
      <br />
      <sub><b>1. Setup Screen (EN • Standard)</b> — Paste any job posting or load a sample in one click</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshot-setup-de.png" alt="Interview Setup — German Strict" />
      <br />
      <sub><b>2. Bilingual Mode (DE • Strict)</b> — Switch to German <i>Stellenanzeigen</i> &amp; bar-raiser difficulty</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshot-interview.png" alt="Live Voice Interview Screen" />
      <br />
      <sub><b>3. Live Voice Interview</b> — WebRTC visualizer, agent state badge, Mute &amp; live transcript</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshot-summary.png" alt="Structured Interview Feedback Summary" />
      <br />
      <sub><b>4. Evaluation Report &amp; Export</b> — Score/10, strengths, gaps vs. JD &amp; Markdown transcript download</sub>
    </td>
  </tr>
</table>

---

## ✨ Key Features

- 🎙️ **Ultra-Low-Latency Voice Pipeline** — Built on `livekit-agents >= 1.4` (`AgentServer` + `@server.rtc_session`), combining **Deepgram Nova-3** multilingual STT, **Silero VAD**, **MultilingualModel** turn detection, OpenAI LLM, and **Cartesia Sonic-3** (or **OpenAI TTS** fallback).
- 🎯 **Tailored Hiring Manager Persona** — Voice-optimized prompt enforces strictly 1 question at a time, max 3 short spoken sentences per turn, role-specific probing follow-ups, and spoken closing feedback.
- 🌍 **Bilingual (`DE` / `EN`) & Adaptive Rigor (`Standard` / `Strict`)** — Switch seamlessly between English and German interviews, from supportive structured panels to rigorous bar-raiser probing for metrics and ownership.
- ⚡ **Explicit Per-Session Agent Dispatch** — FastAPI creates an isolated LiveKit room per interview, explicitly dispatches `interview-coach` via `AgentDispatch` with the job description JSON in `ctx.job.metadata`, and mints a short-lived participant JWT.
- 📊 **Structured JSON Evaluation over Data Channels** — Captures `conversation_item_added` turns and scores your answers strictly against the pasted job posting (**Score/10**, **Verdict**, **Strengths**, **Gaps vs. JD**, and **Actionable Next Steps**).
- 📝 **One-Click Markdown Export** — Download the complete evaluation card, target job posting, and timestamped transcript as a clean `.md` study sheet.

---

## 🛡️ Why Mock Interview Coach?

| Capability | **Mock Interview Coach** | Generic Chatbots | Paid Interview SaaS |
| :--- | :---: | :---: | :---: |
| **Live WebRTC Voice & Turn Detection** | ✅ **Real-time audio + EOU** | ❌ Text-only or awkward pauses | ⚠️ Proprietary black box |
| **Tailored to Any Job Posting (DE/EN)** | ✅ **100% JD-grounded** | ⚠️ Manual prompt engineering | ⚠️ Limited templates |
| **Structured Gap Analysis & MD Export** | ✅ **Score/10 + Strengths + Gaps** | ❌ Unstructured chat wall | ❌ Subscription gated |
| **Cost & Ownership** | ✅ **Free & Open Source (MIT)** | ⚠️ Usage caps | ❌ $30–$99/mo |
| **Modular, Hackable Codebase** | ✅ **3 tiny services (~900 LOC)** | ❌ Closed | ❌ Closed |

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.11+** (3.11 or 3.12 recommended)
- **Node.js 20+** and `npm`
- A free [LiveKit Cloud](https://cloud.livekit.io/) project (or self-hosted `livekit-server`)
- API keys: `DEEPGRAM_API_KEY`, `OPENAI_API_KEY`, and optional `CARTESIA_API_KEY` *(if omitted, OpenAI TTS is used automatically)*

### 1. Clone the Repository

```bash
git clone https://github.com/TarDeb/livekit-mock-interview-coach.git
cd livekit-mock-interview-coach
```

### 2. Run Locally on Windows (PowerShell)

#### Configure environment variables

```powershell
Copy-Item agent\.env.example agent\.env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Fill in your LiveKit, Deepgram, OpenAI (and optional Cartesia) credentials inside `agent\.env` and `backend\.env`.

#### Terminal 1 — Start the LiveKit Voice Agent

```powershell
cd agent
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# One-time download of Silero VAD & MultilingualModel weights
python agent.py download-files

# Start the agent worker
python agent.py dev
```

#### Terminal 2 — Start the FastAPI Backend (`:8000`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

#### Terminal 3 — Start the React Frontend (`:5173`)

```powershell
cd frontend
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser and grant microphone access.

---

### 3. Run Locally on macOS / Linux

```bash
# 1. Copy environment templates and fill in your API keys
cp agent/.env.example agent/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 2. Terminal 1 — Voice Agent
cd agent && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python agent.py download-files
python agent.py dev

# 3. Terminal 2 — FastAPI Backend
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000

# 4. Terminal 3 — React Frontend
cd frontend && npm install && npm run dev
```

> [!TIP]
> Want to test right away without copying a job posting? Click **Load Sample** (or **Beispiel einfügen** in German mode) on the Setup screen to load a ready-made Senior Full-Stack Engineer posting.

---

## ⚙️ Environment Variables

| File | Variable | Required | Description |
| :--- | :--- | :---: | :--- |
| `backend/.env` & `agent/.env` | `LIVEKIT_URL` | ✅ | LiveKit WebSocket URL (`wss://your-project.livekit.cloud`) |
| `backend/.env` & `agent/.env` | `LIVEKIT_API_KEY` | ✅ | LiveKit API key |
| `backend/.env` & `agent/.env` | `LIVEKIT_API_SECRET` | ✅ | LiveKit API secret |
| `agent/.env` | `DEEPGRAM_API_KEY` | ✅ | Deepgram API key for Nova-3 multilingual STT |
| `agent/.env` | `OPENAI_API_KEY` | ✅ | OpenAI key for interview LLM, evaluation JSON & fallback TTS |
| `agent/.env` | `CARTESIA_API_KEY` | ➖ | Optional — automatically enables Cartesia Sonic-3 TTS when set |
| `agent/.env` | `OPENAI_MODEL` | ➖ | Interview LLM model (default: `gpt-4o-mini`) |
| `frontend/.env` | `VITE_API_BASE_URL` | ➖ | FastAPI URL (default: `http://localhost:8000`) |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    UI["React Frontend<br/>(@livekit/components-react)"] -->|"POST /api/start-interview"| API["FastAPI Backend<br/>(backend/main.py)"]
    API -->|"AgentDispatch + JSON metadata"| LK["LiveKit Server<br/>(WebRTC + Data Channels)"]
    API -->|"Short-lived JWT + URL"| UI
    UI <-->|"Live Audio + Data Channels"| LK
    LK <-->|"rtc_session: interview-coach"| Agent["Python Voice Agent<br/>(agent/agent.py)"]
    Agent --> STT["Deepgram Nova-3<br/>(multi)"]
    Agent --> VAD["Silero VAD +<br/>MultilingualModel"]
    Agent --> LLM["OpenAI LLM +<br/>JSON Evaluator"]
    Agent --> TTS["Cartesia Sonic-3 /<br/>OpenAI TTS"]
```

### Project Structure

```text
livekit-mock-interview-coach/
├── agent/
│   ├── agent.py              # AgentServer, @server.rtc_session("interview-coach"), Data Channels
│   ├── prompts.py            # Voice-optimized hiring manager & evaluation prompts (DE/EN)
│   ├── evaluator.py          # Structured JSON evaluator (score/10, strengths, gaps, tips)
│   ├── requirements.txt
│   └── .env.example
├── backend/
│   ├── main.py               # FastAPI POST /api/start-interview + explicit AgentDispatch + JWT
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── SetupScreen.tsx      # Job description input, DE/EN selector, Standard/Strict toggle
│   │   │   ├── InterviewScreen.tsx  # LiveKitRoom, BarVisualizer, Mute, live transcript, End button
│   │   │   └── SummaryScreen.tsx    # Feedback score card, strengths/gaps, Markdown download
│   │   └── lib/
│   │       ├── api.ts               # Start-interview API client
│   │       └── markdown.ts          # Markdown report & transcript exporter
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── logo.png              # 256×256 brand icon
│   ├── logo.svg              # Vector brand icon
│   └── screenshot-*.png      # Showcase UI screenshots
├── LICENSE
└── README.md
```

---

## 📡 Data Channel Protocol

| Topic | Direction | Payload |
| :--- | :--- | :--- |
| `interview.transcript` | Agent → Frontend | `{ "type": "transcript_item", "entry": { "id", "role", "text", "timestamp" } }` |
| `interview.control` | Frontend → Agent | `{ "type": "end_and_evaluate" }` |
| `interview.feedback` | Agent → Frontend | `{ "type": "evaluating" }` → `{ "type": "feedback_ready", "feedback": {...}, "transcript": [...] }` → `{ "type": "session_complete" }` |

---

## 🤝 Contributing

Contributions, issues, and feature ideas (e.g., Anthropic/Gemini LLM plugins, custom voice presets, resume upload) are welcome! Open an issue or submit a pull request on [GitHub](https://github.com/TarDeb/livekit-mock-interview-coach).

## ⭐ Support the Project

If this project helped you prepare for an interview or learn LiveKit Agents, please consider **giving this repository a Star ⭐** on GitHub!

## 📄 License

Distributed under the **MIT License**. Created by [TarDeb](https://github.com/TarDeb). See [`LICENSE`](LICENSE) for full details.
