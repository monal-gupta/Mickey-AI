# MICKEY AI — Multilingual AI Companion & Mock Interview Coach

> **"Your little corner of conversations."**

MICKEY AI is a warm, multilingual AI virtual human companion and mock interview coach crafted with a soft pastel editorial aesthetic (`#F7F2EC` warm cream, `#E8DDF7` soft lavender, `#F5DDE5` blush pink, `#DDEBE2` sage green, `#40343A` espresso ink, `#FFFFFF` paper white).

---

## Implemented MVP Features

- **Live Multilingual Gemini Chat (`/assistant`)**
  - Powered by Google Gemini (`google-genai` SDK) via FastAPI (`POST /api/v1/assistant`).
  - Supports **Auto-detect, English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Spanish, French, German**, and natural mid-conversation language switching while preserving multi-turn history in SQLite (`backend/mickey_ai.db`).
- **3D Cartoon Girl Avatar (`frontend/public/models/mickey.glb`)**
  - Built with Three.js / React Three Fiber (`AvatarThreeStage` + `HumanAvatar`), styled with chocolate-brown hair, a lavender outfit, soft pastel studio lighting, idle breathing, natural blinking, and vowel morph targets synchronized to speech.
  - Graceful fallback to `HumanPortraitArtwork` if WebGL is unavailable.
  - **3D Model Attribution:** Base model *"Vivi"* by **Emma-3D** (CC0 1.0 Public Domain license, sourced from OpenGameArt).
- **Free Browser Voice & Microphone Input**
  - Female-first browser voice selection (`window.speechSynthesis`) with Play, Pause, Resume, Stop, Mute, and speaking rate controls (`0.85x`–`1.3x`).
  - Browser Speech-to-Text (`SpeechRecognition` / `webkitSpeechRecognition`) with live `listening` avatar state and editable transcripts.
- **Adaptive Gemini Mock Interviews & Structured Reports (`/interview/setup`, `/interview/room`, `/interview/report/:reportId`)**
  - Configurable category (`Technical`, `HR`, `Behavioral`, `General`), job role (including custom `Other`), difficulty, experience level, question count (`3–10`), language, and session timer.
  - Adaptive follow-up probing, interviewer feedback, and structured 5-criteria evaluation (`Relevance`, `Technical Correctness`, `Clarity`, `Completeness`, `Communication`) with a 5-axis radar chart, missing concepts, and stronger model answers saved in SQLite.
- **Conversation & Report History (`/history`) & Preferences (`/settings`)**
  - Unified search/filter across saved SQLite conversations and mock interview reports, direct report reopening (`/interview/report/:reportId`), delete support, and local browser customization.

---

## Project Architecture

```text
Mikey AI/
├── .env.example
├── .gitignore
├── README.md
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── public/models/mickey.glb
│   └── src/
│       ├── components/
│       │   ├── avatar/        # HumanAvatar, AvatarThreeStage, HumanPortraitArtwork, AvatarStatusPill
│       │   ├── chat/          # ChatMessageList, ChatComposer (IME-safe), ConversationHistoryPanel
│       │   ├── common/        # Button, Card, Badge, DemoNotice, LanguageSelector, illustrations
│       │   ├── interview/     # OptionSelectorGroup, ScoreCharts (5-criteria bars + radar)
│       │   ├── navigation/    # Navbar, Footer, AppShell
│       │   ├── settings/      # AccessibleSwitch, SettingsSectionCard
│       │   └── voice/         # MicrophoneButton, AudioPlaybackControls
│       ├── context/           # AppContext (settings, language, speech, interview reports, history)
│       ├── hooks/             # useConversation, useSpeechSynthesis, useSpeechRecognition, useLocalStorage
│       ├── pages/             # Home, Assistant, InterviewSetup, InterviewRoom, InterviewReport, History, Settings
│       ├── services/          # apiClient, languages, demoAssistant, demoInterview, demoHistory
│       └── types/             # TypeScript interfaces for avatar, chat, interview, language, settings
└── backend/
    ├── .env                   # Local Gemini API key (git-ignored; never commit)
    ├── requirements.txt
    └── app/
        ├── main.py            # FastAPI application entry point
        ├── core/              # Settings & CORS configuration
        ├── api/routes/        # health, languages, assistant, interviews, history, settings
        ├── schemas/           # Pydantic v2 request & response models
        ├── models/            # Domain blueprints
        ├── db/                # SQLite persistence (conversations & interview_reports)
        └── services/
            ├── ai/            # AIConversationProvider ABC + GeminiConversationProvider
            ├── speech/        # Multilingual language registry & speech contracts
            └── interview/     # GeminiInterviewService + sample preview rubric
```

---

## Prerequisites (Windows)

- **Node.js** 20+
- **Python** 3.11+
- A free **Google Gemini API key** placed in `backend/.env` as `GEMINI_API_KEY=your_key_here`

> **Windows PowerShell Tip:** If PowerShell execution policy blocks `npm`, use `npm.cmd` and `npx.cmd`.

---

## Running on Windows PowerShell

### Terminal 1 — Start the FastAPI Backend

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Verify backend health at `http://127.0.0.1:8000/api/v1/health` (Swagger docs at `http://127.0.0.1:8000/docs`).

### Terminal 2 — Start the React + Vite Frontend

```powershell
Set-Location frontend
npm.cmd run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).
