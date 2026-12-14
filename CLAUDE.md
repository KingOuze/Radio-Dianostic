# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Radio-Diagnostic is a chest X-ray image/text analysis platform built on the pre-trained **GLoRIA** model. A user uploads a radiograph, chooses medical descriptions (typed by hand or picked from a stored library), and gets back cosine-similarity scores between the image and each description, plus GLoRIA word-level attention maps. The code, comments, UI text and API messages are in **French**: keep new user-facing strings in French.

Note: the parent directory (`/home/aldiey/Documents/projet`) is the git repository of a **different, unrelated project** (an Angular app), and this folder is untracked inside it. Do not commit Radio-Diagnostic files to that repository. `backend/uploads/` holds real patient radiographs: it is gitignored and must never be committed. Environment variables are documented in `backend/.env.example` and `frontend/.env.example`.

## Architecture: three services in a chain

```
frontend (React/Vite)  →  backend (Express, :3000)  →  ai_service (FastAPI, :8000)  →  GLoRIA (PyTorch, GPU)
                               ↓
                         MySQL (Sequelize) + uploads/analyses/
```

- The **frontend** only talks to the backend (`VITE_API_URL`, default `http://localhost:3000/api`). It never calls the AI service directly.
- The **backend** handles auth (JWT), roles, persistence and history. It receives uploads in memory (multer `memoryStorage`, PNG/JPG/JPEG, 10 MB max), forwards them as multipart to FastAPI (`backend/src/services/ai.service.js`), then writes the image to `backend/uploads/analyses/<uuid>.<ext>` and stores an `Analysis` row whose `results` JSON column holds `{ descriptions, response }`. If saving fails, the image file is deleted again.
- `/api/health` on the backend also probes the AI service's `/api/ai/health`. The frontend's `BackendStatusContext` uses it to show the status of both.
- The **AI service** loads GLoRIA once at startup (FastAPI `lifespan` → `app.state.gloria_service`). It exposes `POST /api/ai/analyze` (file + repeated `descriptions` form fields; results sorted by similarity, highest first) and `POST /api/ai/attention` (file + one `description`). Uploads go to a temp file that is removed once the request ends.

### AI service / GLoRIA loading
- Imports are absolute (`ai_service.app...`), so the service runs from this folder as `ai_service.app.main`. Python env: conda **`ia_env`**; dependencies are pinned in `ai_service/requirements.txt` (including the `gloria` package from GitHub at a fixed commit).
- `ai_service/app/services/gloria_loader.py` loads the model. Paths come from `GLORIA_CHECKPOINT_PATH` and `GLORIA_BERT_PATH`, and default to the original machine's checkpoint and its Hugging Face cache. It forces `HF_HUB_OFFLINE`/`TRANSFORMERS_OFFLINE`, loads with `torch.load(weights_only=True)` plus an allow-list of `safe_globals`, and strips the `gloria.` prefix from state_dict keys. The top-level `load_gloria.py` only re-exports it for the research scripts.
- `GloriaService` serializes all inference with a `threading.Lock`. The routes are plain `def`, so FastAPI runs them in its threadpool and `/api/ai/health` stays responsive during an analysis. Keep new inference routes `def` and keep them inside the lock.
- `compare_descriptions` encodes the image **once** with `image_encoder_forward`, then the descriptions in batches (`GLORIA_TEXT_BATCH_SIZE`, default 32) with `text_encoder_forward`. Scores match per-description `model(inputs)` calls to within 1e-6. Attention maps still use the full `model(inputs)` forward.

### Backend layout (`backend/src`)
`routes/` → `controllers/` → `models/` (Sequelize/MySQL), with `middlewares/auth.middleware.js` providing `requireAuth` (verifies the JWT and that the user exists and `isActive`) and `requireSuperAdmin`. Associations are defined centrally in `models/index.js`: User 1–N Analysis, User 1–N ExperimentalCase, ExperimentalCase 1–N Analysis (nullable, `SET NULL`). Roles are `super_admin` | `user`. Non-admins only see their own analyses and experimental cases, and the controllers enforce this by adding `userId` to `where`. Analyses cannot be added to an `archived` experimental case.

**Expert feedback** (`AnalysisFeedback`, table `analysis_feedbacks`): one verdict (`pertinent` | `non_pertinent` | `incertain`) plus an optional comment of up to 1000 characters, per user, per analysis, per result description. Several experts can rate the same analysis, which is meant to build a human-validated ground truth. Results are identified by their **description text**, not by their index, because the frontend re-sorts them. Uniqueness uses `descriptionHash` (SHA-256), since MySQL cannot index a whole `TEXT`. The routes are `GET|PUT|DELETE /api/history/:id/feedback` (`feedback.controller.js`) and follow the history access rules (author or super_admin). A verdict is accepted only for a description present in `results.response.results`. Deleting an analysis cascades to its feedback. In the UI, `components/feedback/ResultFeedback.jsx` sits under each result in `HistoryDetail`; clicking the active verdict again removes it. The schema is managed with `sequelize-cli` migrations in `src/database/migrations/` (config: `.sequelizerc` → `src/database/config.js`, same `DB_*` env vars). There is no `sequelize.sync()`. A schema change means a new migration plus the matching model update. The initial migration skips any table that already exists. `db:migrate:undo` on it **drops all tables and their data**.

Config comes from `backend/.env` through `config/env.js` (`PORT`, `NODE_ENV`, `AI_SERVICE_URL`, `AI_TIMEOUT_MS`, `CORS_ORIGINS`, and `JWT_SECRET`, which is required: the server refuses to start without it) and `config/database.js` (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`).

### Frontend layout (`frontend`)
- All source is under `src/` (`pages/`, `components/`, `context/`, `services/`, `constants/`, `styles/`).
- Routing uses `react-router` (v7, `BrowserRouter`) in `src/App.jsx`. URLs are French: `/`, `/analyse` (`?cas=<id>` attaches the analysis to an experimental case), `/historique`, `/historique/:id`, `/cas`, `/cas/:caseId`, `/cas/:caseId/analyses/:id` (same `HistoryDetail` page; « Retour » goes back to the case), `/bibliotheque`, `/utilisateurs` (super_admin only, otherwise redirects to `/`). Unknown URLs redirect to `/`.
- Pages do not use the router directly. They take callback props (`onView`, `onBack`, `onNavigate(pageKey)`, …), and small `*Route` wrappers in `App.jsx` map those to `navigate()` and URL params. The Sidebar and Dashboard still use page keys, which `PAGE_PATHS` translates to URLs. When adding a page, add its route, a `PAGE_PATHS` entry and a case in `activePageFromPath`.
- When not logged in, `<Login />` renders whatever the URL, and the URL is kept. A production deployment needs an SPA fallback (every path serves `index.html`) for deep links. `vite dev`/`vite preview` already handle this.
- Every HTTP call goes through `services/api.js` (`apiFetch` adds the `Bearer` token from `sessionStorage` key `radio_diagnostic_token`). Images in the history are fetched as blobs with the JWT. `AuthContext` holds the session.
- PDF export uses `jspdf` + `jspdf-autotable`. Icons come from `lucide-react`.

### Research scripts (top level)
`test_inference.py`, `experience_iu_xray.py`, `evaluate_model_enriched.py` and `evaluate_model_with_PROBLEM.py` are standalone GLoRIA experiments on the IU X-Ray dataset (paths hard-coded under `/home/aldiey/Documents/model fusion/iu_xray/archive`). They import `load_gloria` (the re-export module), so run them from this folder. They write CSVs. Labels are extracted automatically from reports and annotations, with handling for negated and uncertain wording, so they are not certified clinical ground truth (see `note.txt`). These scripts are not part of the web app.

## Commands

Start each service in its own terminal:

```bash
# AI service: run from this folder (Radio-Dianostic/)
conda activate ia_env
uvicorn ai_service.app.main:app --host 127.0.0.1 --port 8000

# Backend
cd backend && npm install
npm run dev        # nodemon
npm start          # plain node
npm run db:migrate          # apply pending migrations
npm run db:migrate:status
npm run db:seed:admin       # first super_admin from ADMIN_EMAIL / ADMIN_PASSWORD (.env)

# Frontend
cd frontend && npm install
npm run dev        # Vite dev server
npm run build
npm run lint       # oxlint (config: frontend/.oxlintrc.json)
```

### Backend tests

```bash
cd backend
npm test                                          # all suites (node:test + supertest)
node --test test/analysis.test.js                 # one file
node --test --test-name-pattern="cas archivé" test/analysis.test.js   # one test by name
```

- `test/helpers.js` must be the **first** require in every test file. It sets `NODE_ENV=test` (so `config/database.js` switches to in-memory SQLite), a throwaway `UPLOAD_DIR` that is deleted on exit, an unreachable `AI_SERVICE_URL`, and replaces `aiService.analyzeImage` with a fake (`ai.fail = true` simulates an outage, `ai.calls` records the calls).
- `resetDatabase()` runs `sequelize.sync({ force: true })`, but only after checking that the dialect is SQLite. It then seeds `admin` (super_admin), `alice`, `bob` and an inactive user, all with the password `PASSWORD`. Never remove that guard.
- The login rate limiter is shared within one process, so the test that exhausts it is the last one in `app.test.js`.
- The frontend and AI service have no automated tests. The `test*.py` files are manual experiment scripts that need the local checkpoint.
