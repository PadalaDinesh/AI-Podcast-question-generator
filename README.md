# AI Podcast Studio

React + Express podcast planning with Firebase Authentication/Firestore, Groq, Deep Dive, and Wikipedia-backed research.

## One active configuration file

Use only `D:\projects\AI-Podcast\.env`. Do not create separate frontend and backend .env files.

Run the supplied `Install-AI-Podcast.ps1` from the outputs folder to install the update. It backs up replaced source files and runs the migration:
- Preserves the current backend Groq key.
- Converts existing frontend `REACT_APP_FIREBASE_*` values into server-side `FIREBASE_*` settings.
- Writes the project-root .env only when it does not already exist.
- Preserves previous frontend/backend .env files in ignored `repair-backups`; they are no longer loaded.
- Does not print secrets or commit any files.

The root .env takes precedence over old shell values for credentials. Groq credentials are re-read for every request, so rotating the key does not require a frontend rebuild. Restart the backend after changing Firebase admin credentials. Reload the page after changing Firebase web configuration.

The backend returns only an explicit allowlist of public Firebase web settings from `/api/config`. The frontend never reads Groq or Firebase service-account secrets. It uses same-origin API requests and a development proxy to the backend port in root .env.

A read-only legacy merge is supported until migration is run. The frontend and backend files are not independently used by the browser anymore.

## Settings in the root .env

Use the root `.env.example` only as a reference. Do not replace your existing secrets with placeholders.

```dotenv
PORT=5000
GROQ_API_KEY=your_actual_groq_secret
GROQ_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-120b
FIREBASE_API_KEY=your_firebase_web_api_key
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_APP_ID=your_web_app_id
FIREBASE_CLIENT_EMAIL=your_service_account_email
FIREBASE_PRIVATE_KEY="your_private_key_with_escaped_newlines"
```

`LLM_API_KEY` / `LLM_BASE_URL` remain available for an OpenAI-compatible alternative. Groq takes precedence when a Groq key exists. Firebase public settings and admin credentials must belong to the same project.

## Firebase login setup and CONFIGURATION_NOT_FOUND

During verification, the supplied Firebase web API key returned `CONFIGURATION_NOT_FOUND`. This is a Firebase project setup/key association problem, not an absent frontend file.

1. Open https://console.firebase.google.com and select the project matching FIREBASE_PROJECT_ID.
2. Open **Authentication**, choose **Get started** if shown, then open **Sign-in method**.
3. Enable **Email/Password**. Enable **Google** if you want Google sign-in.
4. Open Authentication **Settings → Authorized domains** and ensure localhost and your deployed domain are present.
5. Under **Project settings → General → Your apps**, compare the web app configuration with the four FIREBASE web values in root .env. A valid Google API key from another project is not interchangeable.
6. Reload the application. Create an account or sign in with an existing account from this Firebase project.

The app includes registration, password confirmation, show-password, password reset, Google sign-in, session restoration and actionable errors. Real account sign-in was not verified without user credentials; no test account was created in your project.

## Local startup

Requires Node.js 18 or newer. Stop old frontend/backend terminals first.

Terminal 1:
```powershell
cd D:\projects\AI-Podcast\backend
npm install
npm start
```

Terminal 2:
```powershell
cd D:\projects\AI-Podcast\frontend
npm install
npm start
```

Open http://localhost:3000. The development proxy reads the backend port from root .env; no frontend API URL or separate .env is needed.

## Research, Deep Dive and languages

Research retrieves up to three real English Wikipedia sources, builds a brief in the selected episode language, attaches source IDs to findings, and saves personal notes. No separate research/search API key is required. It uses the same Groq configuration as outline generation and Deep Dive. Try a concise English search query when multilingual source discovery returns no results.

Research is background preparation, not independent fact-checking. Verify claims before recording. Source excerpts and source titles remain in their original language; generated findings use the episode language.

Deep Dive preserves existing content until regeneration succeeds and retries invalid structured output once. English, Telugu, Hindi, Tamil, Kannada and Malayalam are supported, plus Auto/Other. For the five listed Indian languages, generated text is checked for the expected script and retried when the model replies in another language. This is a script check, not a guarantee of translation quality. If a retry still fails, the app reports it rather than silently displaying the wrong language.

Language is attached to each generated episode. Changing the new-episode brief does not translate an existing draft; regenerate the outline in the new language.

## Groq key rotation and errors

A no-expiry key can still be revoked, copied incorrectly, rate-limited, or lack model access. Use the actual secret value, not the key name or the text "no expiry". The current supplied key succeeded in live Telugu Deep Dive and research checks.

The application distinguishes missing key, rejected key, denied account/model access, unavailable model, quota limits, and invalid/mismatched language responses. It never puts provider secrets in browser responses.

## Save, exports and deployment

Firebase ID tokens protect cloud library routes. Firestore documents live under `users/{verifiedUid}/podcasts/{id}`. Deploy the provided rules to deny direct browser Firestore access; the backend Admin SDK performs authorized operations.

Browser drafts work without sign-in. TXT, Markdown and Print / Save PDF include current edits, Deep Dive, research sources and notes.

For deployment, the simplest single-.env setup is one Node service:
```powershell
cd frontend
npm run build
cd ..\backend
npm start
```
Express serves the built frontend and API from the same origin. Store root configuration securely on the host or use platform environment values if no root .env is present. If deploying the frontend separately on Vercel, configure same-origin `/api/*` and `/health` rewrites to the backend before the SPA fallback; the included generic SPA rewrite alone is insufficient. Do not publish any .env or repair-backups directory.

## Validation

```powershell
cd backend
npm test
cd ..\frontend
npm test -- --watchAll=false --runInBand
npm run build
```

Tests cover authentication boundaries, public-config allowlisting, configuration migration, credential rotation, language enforcement, provider response repair, research source validation, preservation of edits and exports.
