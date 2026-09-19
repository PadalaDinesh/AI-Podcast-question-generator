# AI Podcast Studio

React + Express podcast outline and script editor, with Groq/OpenAI-compatible AI and Firebase Authentication / Firestore.

## What was repaired

The original frontend contained only `src/firebase.js`. This version supplies `public/index.html`, `src/index.js`, the complete React application, responsive styles, API client and script exports. The backend now starts without credentials, initializes external services only when needed, validates AI responses and protects saved episodes with Firebase ID tokens.

## Run on Windows

Install Node.js 18 or newer. Keep your existing `.env` files; **do not replace them with the examples**.

In a first terminal:

```powershell
cd D:\projects\AI-Podcast\backend
npm install
npm start
```

In a second terminal:

```powershell
cd D:\projects\AI-Podcast\frontend
npm install
npm start
```

Open http://localhost:3000. The frontend development server proxies API calls to http://127.0.0.1:5000. If your backend uses a different port, set `REACT_APP_API_URL` in `frontend/.env` and restart the frontend.

## Existing keys and configuration

The backend reads `.env` beside `backend/index.js` regardless of the terminal's working directory. Existing `GROQ_API_KEY`, `GROQ_BASE_URL`, `LLM_API_KEY`, `LLM_BASE_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` names remain supported. Groq takes precedence when both provider keys are present. `LLM_MODEL` (or `GROQ_MODEL`) controls the model; the default is `openai/gpt-oss-120b` on Groq. The original hard-coded Llama model returned `model_not_found` during the live test; the replacement was listed by your account's models endpoint. Explicit model settings are never overwritten. Provider quotas and available models depend on your account. See [Groq's supported models](https://console.groq.com/docs/models).

The Firebase browser SDK additionally needs its **web app** config, which is different from service-account credentials. Add the following to `frontend/.env`, or use the corresponding names without `REACT_APP_` in `backend/.env`:

```dotenv
REACT_APP_FIREBASE_API_KEY=your_web_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_APP_ID=your_web_app_id
```

Never put Groq keys, LLM keys or Firebase private keys in frontend variables. The public configuration endpoint returns only an explicit allowlist of Firebase web config fields.

Enable Email/Password authentication in Firebase, create a Firestore database, and add localhost and your deployment domain to authorized authentication domains. The backend accesses Firestore through the Admin SDK; the supplied rules deny direct browser access. Saved episodes are under `users/{verifiedUid}/podcasts/{id}`. The original insecure top-level `podcasts` records are not migrated automatically because their ownership was supplied by the browser and cannot be trusted.

Without configured Firebase web/admin credentials, local drafting and exports remain available; cloud sign-in/save displays a configuration message. AI generation requires a real provider key. There is no fake AI fallback.

## Features

### Sign-in, Deep Dive and research update

Sign-in now has a dedicated form with registration, password confirmation, show-password, password reset, Google sign-in and actionable Firebase errors. Enable Email/Password and (optionally) Google in Firebase Authentication. No user passwords are stored in application files. Real sign-in still requires your Firebase web app configuration and authorized domain.

Deep Dive has an explicit regeneration action. Existing notes remain visible while a new request is running or fails, and segment edits no longer silently delete them. The backend retries an incomplete structured response once and accepts both camelCase and snake_case Deep Dive field names. Provider calls have bounded timeouts.

The Research desk searches English Wikipedia for up to three sources, generates a brief in the episode language using those excerpts, attaches source links to findings, and lists questions to verify before recording. Try a short English query for better source discovery. No additional search API key is required. Wikipedia access needs an internet connection; research generation uses the existing LLM key. Retrieved excerpts are background sources, not independently verified facts. Other web sources and live news search are not included. Research and personal notes are preserved in browser drafts, Firebase saves and all exports.

- Topic, tone, podcast name, 1–4 hosts and optional guest brief.
- Structured 5–8 segment generation, each with 3–5 talking points, duration and transition.
- Collapsible segment cards, inline editing, preview and browser draft recovery.
- Deep Dive expansion with 2–3 research-note paragraphs, additional points and follow-up questions. Results stay in the episode and are reused until the segment is edited.
- 5–8 AI guest questions; edit, delete, add or regenerate them.
- English, Telugu, Hindi, Tamil, Kannada and Malayalam generation, plus Auto/Other. The interface stays English; generated content uses the selected language throughout.
- TXT and Markdown downloads use the current edited state. Print / Save PDF opens the browser print dialog; select Save as PDF. The print view includes edited content, Deep Dive and guest questions with Unicode text.
- Firebase email/password registration, sign-in, password reset and private save/load library.
- Request timeouts, validation, safe error messages and an in-memory AI request limit.

Guest questions can be deleted; save permits 0–30 edited questions. Core outline structure still requires 5–8 segments and 3–5 nonempty points per segment when saving. The latest 100 saved episodes appear in the library. AI research notes must be fact-checked before recording.

## Production / deployment

```powershell
cd frontend
npm run build
cd ..\backend
npm start
```

The backend also serves `frontend/build`, so a single Node host can serve the full app at its configured `PORT`. Leave `REACT_APP_API_URL` unset for this same-origin setup. On Vercel, set the project root to `frontend` and set `REACT_APP_API_URL` to the deployed backend HTTPS URL before building. Set backend `FRONTEND_URL` to the exact deployed frontend origin. Never expose `.env` or service-account files. Deploy `firestore.rules` through your Firebase project.

The development rate limiter is per process and per observed IP. For a public multi-instance deployment, put a shared rate limiter / abuse protection in front of AI routes; behind a reverse proxy the default limit is conservatively shared rather than trusting arbitrary forwarded IP headers.

## Verification

```powershell
cd backend
npm test
cd ..\frontend
npm run build
```

Backend tests cover credential-free startup, authenticated library boundaries, malformed input, structured outline validation, preserving edits, language/guest prompt context and provider error handling without spending API credits. Live Firebase and provider tests require your configured accounts.
