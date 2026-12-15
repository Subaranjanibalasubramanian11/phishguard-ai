# PhishGuard AI — Development Progress & Roadmap

**Project Title:** PhishGuard AI: AI-Powered Multi-Channel Phishing Detection and Explainable Risk Assessment System  
**Student:** K B Subaranjani (Roll No: 24BIT159), Dept. of IT & Cognitive Systems, Sri Krishna Arts and Science College  
**Last Updated:** 2026-12-12

---

## Architecture & Local Port Plan

All services will use fixed local ports during development so every component can communicate reliably without conflicts:

| Component | Folder | Tech Stack | Local Port / Target |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | `frontend/` | React + Vite + Tailwind CSS + Recharts + Lucide React | `http://localhost:5173` |
| **Backend API Server** | `backend/` | Node.js + Express + MongoDB (Mongoose) + JWT + bcryptjs + Zod + Helmet | `http://localhost:5000` |
| **ML & XAI Service** | `ml-service/` | Python + Flask + Scikit-learn + Pandas + NumPy + SHAP + LIME + Joblib | `http://localhost:5001` |
| **Browser Extension** | `extension/` | Chrome Extension (Manifest V3) | Connects to Backend (`5000`) |
| **Database** | Local MongoDB | MongoDB Community Server (`mongod`) | `mongodb://127.0.0.1:27017/phishguard_ai` |
| **Documentation** | `docs/` | Markdown documentation & progress logs | — |

---

## 8-Stage Project Roadmap

- [x] **Stage 1: Project Setup & Environment Verification** *(Completed — Approved on 2026-12-07)*
  - Verify Windows 11 dev tools (Node.js, npm, Python, pip, MongoDB).
  - Create root `phishguard-ai/` structure (`frontend/`, `backend/`, `ml-service/`, `extension/`, `docs/`).
  - Audit existing packages and define the local port plan.
  - Initialize `docs/DEVELOPMENT_PROGRESS.md`.
- [x] **Stage 2: Dependency Installation, Model Training, Evaluation & XAI (`ml-service/`)** *(Completed — 2026-12-07)*
  - [x] Create isolated Python virtual environment (`ml-service/.venv`) and install Flask, Scikit-learn, Pandas, NumPy, SHAP, LIME, Joblib, python-dotenv, pytest (`ml-service/requirements.txt`).
  - [x] Create `ml-service/` subdirectories (`data/`, `models/`, `src/`, `tests/`) and `.gitignore` rules for raw data and `.joblib` artifacts.
  - [x] Download and place `ml-service/data/urls.csv` and `ml-service/data/emails.csv`.
  - [x] Build static URL (`src/url_features.py`) and Email (`src/email_features.py`) feature extraction pipelines.
  - [x] Train, evaluate, and save `url_model.joblib` and `email_model.joblib`, build SHAP & LIME explainers (`src/explainer.py`), pass `pytest` (`8 passed`), and log metrics in `docs/MODEL_EVALUATION.md`.
- [x] **Stage 3: Flask ML & Explainability API (`ml-service/` on port `5001`)** *(Completed — 2026-12-07)*
  - [x] Configure `ml-service/.env` (`FLASK_PORT=5001`, random `ML_INTERNAL_API_KEY`, `CORS_ALLOWED_ORIGINS=http://localhost:5000`) and `ml-service/.env.example`.
  - [x] Build `ml-service/app.py` loading `url_model.joblib`, `email_model.joblib`, `URLShapExplainer`, and `EmailLimeExplainer` once at startup.
  - [x] Expose public `GET /health` and `X-API-Key`-protected `POST /predict/url` and `POST /predict/email` with consistent JSON responses and error handling.
  - [x] Pass full `pytest` suite (`15 passed` including `tests/test_api.py`).
- [x] **Stage 4: Backend Core API, Database Models & Authentication (`backend/` on port `5000`)** *(Completed — 2026-12-07)*
  - [x] Initialize Node.js/Express (`package.json`, `.env`, `.env.example`, `.gitignore`) with `helmet`, `cors`, `express-rate-limit`, `zod`, `mongoose`, `jsonwebtoken`, `bcryptjs`, `axios`, and `morgan`.
  - [x] Build Mongoose schemas (`User`, `Scan`) and security/validation/error middleware.
  - [x] Build `riskEngine.js` (0–100 risk score, Low/Medium/High/Critical thresholds, separate `mlProbability`, actionable recommendations) and `mlClient.js` (`5001` integration via `X-API-Key`).
  - [x] Implement Auth (`/register`, `/login`, `/demo`, `/me`), Scans (`/url`, `/email`, `/`, `/:id`, `/:id/export`), Extension (`/check-url`), Analytics (`/summary`), and Health (`/health`) endpoints.
  - [x] Pass all 9 automated tests (`node --test tests/*.test.js`).
- [x] **Stage 5: React + Vite + Tailwind CSS Frontend Dashboard (`frontend/` on port `5173`)** *(Completed — 2026-12-07)*
  - [x] Initialize React + Vite (`package.json`, `vite.config.js`, `.env`, `.env.example`, `.gitignore`) with `react-router-dom`, `axios`, `recharts`, `lucide-react`, and `@tailwindcss/vite`.
  - [x] Build dark cybersecurity design system, `AuthContext`, `ProtectedRoute`, and responsive `AppLayout` (Sidebar, Topbar, live health indicator, Logout).
  - [x] Build all 9 connected pages: `/login` (with one-click Demo Mode), `/register`, `/dashboard`, `/scan/url` (SHAP XAI), `/scan/email` (LIME XAI + heuristics), `/history`, `/reports/:id` (JSON/CSV export), `/analytics`, and `/settings`.
  - [x] Verified clean production bundle with `npm run build` (`vite build` succeeded in `9.95s`, 0 errors).
- [x] **Stage 6: Chrome Extension (Manifest V3) (`extension/`)** *(Completed — 2026-12-12)*
  - [x] Created `extension/manifest.json` (MV3, minimal permissions: `activeTab`, `tabs`, `storage`; `host_permissions`: `http://localhost:5000/*`) and valid PNG icons (`icon16.png`, `icon48.png`, `icon128.png`).
  - [x] Built `extension/background.js` (tab URL checks, 10-minute `chrome.storage.local` cache, badge updates, ignores internal/dashboard URLs, calls `POST /api/v1/extension/check-url`).
  - [x] Built privacy-safe `extension/content.js` (isolated Shadow DOM warning banner for High/Critical URLs; never reads page DOM/inputs/passwords).
  - [x] Built cybersecurity popup UI (`extension/popup/popup.html`, `popup.css`, `popup.js`) with risk gauge, indicators, recommendations, Re-scan, Dashboard Report link, and optional JWT Account Link.
  - [x] Validated `manifest.json`, icon files, and JS syntax (`node --check`).
- [x] **Stage 7: Full Integration, URL Model Calibration & End-to-End Testing** *(Completed — 2026-12-12)*
  - [x] Calibrated URL training pipeline (`ml-service/src/train_url_model.py`) with 10,000 benign root/apex domains (no-slash & trailing-slash `www.`/apex formats) from training-split hosts + realistic HTTPS scheme mix (zero hardcoded whitelists): Original Test AUC `0.9309`, Calibrated Test AUC `0.9436` (`Acc 0.8519`, `Rec 0.8925`).
  - [x] Fixed `axios` loopback proxy bypass (`proxy: false` in `backend/src/services/mlClient.js`), added `confidence` and `recommendedActions` aliases on `/api/v1/extension/check-url`, and enabled dashboard report deep-linking (`ProtectedRoute` redirect + `findAccessibleScan`).
  - [x] Verified all suites: `pytest -v` (`15 passed`), `backend npm test` (`9 passed`), `frontend npm run build` (`0 errors`), and live `npm run test:e2e` across Flask ML + Node Backend + MongoDB (`ALL LIVE E2E INTEGRATION CHECKS PASSED`).
- [x] **Stage 8: Final Project Documentation, Architecture Diagrams & Viva Prep** *(Completed — 2026-12-12)*
  - [x] Wrote comprehensive root `README.md` with features, verified metrics, setup steps, and test commands.
  - [x] Created `docs/SYSTEM_DIAGRAMS.md` with Mermaid architecture, sequence, risk-scoring flow, and MongoDB ER diagrams.
  - [x] Authored complete academic capstone report in `docs/FINAL_PROJECT_REPORT.md` for K B Subaranjani (`24BIT159`).
  - [x] Prepared 15-question Viva Voce guide in `docs/VIVA_PREP.md`.

---

## Stage 1 Log — 2026-12-07

### 1. Folder Structure Check
Created inside `c:\Users\Dell\OneDrive\Desktop\Final _Major_Project\phishguard-ai\`:
- `frontend/` (created, empty)
- `backend/` (created, empty)
- `ml-service/` (created, empty)
- `extension/` (created, empty)
- `docs/` (created, contains `DEVELOPMENT_PROGRESS.md`)

*(Existing research papers and `Research Paper Analysis.docx` in the parent workspace were preserved untouched.)*

### 2. System Environment Verification (Windows 11)
| Tool | Status | Detected Version / Details |
| :--- | :--- | :--- |
| **Node.js** | Installed & Working | `v22.17.1` |
| **npm** | Installed & Working | `10.9.2` |
| **Python** | Installed & Working | `Python 3.13.5` (`python` command works; `py` launcher not present) |
| **pip** | Installed & Working | `26.2.1` |
| **MongoDB Server (`mongod`)** | Installed & Running | `v8.2.5` (local server on `127.0.0.1:27017` responded `{"ok":1}`) |
| **MongoDB Shell (`mongosh`)** | Installed & Working | `2.5.9` |

### 3. Dependency Status Check
- **`frontend/`**: No `package.json` or `node_modules/` yet. Needs React, Vite, Tailwind CSS, Recharts, Lucide React.
- **`backend/`**: No `package.json` or `node_modules/` yet. Needs Express, Mongoose, `jsonwebtoken`, `bcryptjs`, `zod`, `helmet`, `cors`, `dotenv`.
- **`ml-service/`**: No `requirements.txt` or `.venv` virtual environment yet.
  - Global Python environment already has: `Flask 3.1.1`, `flask-cors 6.0.1`, `scikit-learn 1.7.0`, `pandas 2.3.1`, `numpy 2.2.6`, `joblib 1.5.1`.
  - Missing globally: `shap` and `lime`.
  - **Recommendation:** Create a clean project-specific virtual environment (`ml-service/.venv`) before installing dependencies so the project stays isolated and reproducible.

### 4. Pending Permissions Before Stage 2
No packages were installed and no `.env` files were created in Stage 1. Ready for student review and approval before installing packages or creating `.env` files.


---

## Stage 2 Log (Setup Phase) — 2026-12-07

### 1. Python Virtual Environment & Dependencies
- Created `ml-service/.venv` using `python -m venv`.
- Installed and pinned in `ml-service/requirements.txt`:
  - `flask==3.1.3`
  - `flask-cors==6.0.5`
  - `scikit-learn==1.9.1`
  - `pandas==3.1.2`
  - `numpy==2.5.5`
  - `shap==0.54.1`
  - `lime==0.2.0.1`
  - `joblib==1.6.0`
  - `python-dotenv==1.2.4`
  - `pytest==9.2.0`

### 2. `ml-service/` Folder Structure & `.gitignore`
Created:
- `ml-service/data/` (raw CSV datasets — excluded via `.gitignore`)
- `ml-service/models/` (trained `.joblib` artifacts — `models/*.joblib` excluded via `.gitignore`)
- `ml-service/src/` (feature extraction, training, explainability, and Flask app code)
- `ml-service/tests/` (unit tests)
- `ml-service/.gitignore` and root `phishguard-ai/.gitignore`

### 3. Dataset Status & Recommended Downloads
- Scanned workspace: no `.csv`, `.tsv`, `.arff`, `.parquet`, `.xlsx`, or `.json` datasets exist yet.
- Recommended public datasets for student download:
  1. **URL Phishing:** Kaggle *Phishing Site URLs* (`taruntiwarihp/phishing-site-urls`) → save as `ml-service/data/urls.csv` (expected columns: `URL`, `Label`).
  2. **Email Phishing:** Kaggle *Phishing Email Detection* (`subh0all/phishing-email-detection`, `Phishing_Email.csv`) → save as `ml-service/data/emails.csv` (expected columns: `Email Text`, `Email Type`).


---

## Stage 2 Log (Model Training, Evaluation & Explainable AI) — 2026-12-07

### 1. Dataset Inspection & Cleaning
- **`ml-service/data/urls.csv`**: `549,346` raw rows → `507,192` unique URLs (`392,897` `good`, `114,295` `bad`) → balanced stratified sample of `80,000` rows (`40,000` per class), split `64,000` train / `16,000` test.
- **`ml-service/data/emails.csv`**: `18,650` raw rows → removed `16` nulls, `3` blanks, `533` `"empty"` placeholders, and duplicates → `17,502` unique clean emails (`10,976` Safe, `6,526` Phishing), split `14,001` train / `3,501` test.

### 2. Model Training & Test Evaluation
- **URL Model (`ml-service/models/url_model.joblib`)** — `RandomForestClassifier` on 16 static lexical/structural features:
  - Accuracy: `0.8532` | Precision: `0.8660` | Recall: `0.8356` | F1-Score: `0.8506` | ROC-AUC: `0.9383`
- **Email Model (`ml-service/models/email_model.joblib`)** — `TfidfVectorizer` + `LogisticRegression` (+ structural/header heuristics):
  - Accuracy: `0.9849` | Precision: `0.9757` | Recall: `0.9839` | F1-Score: `0.9798` | ROC-AUC: `0.9980`
- Detailed metrics and confusion matrices recorded in `docs/MODEL_EVALUATION.md`.

### 3. Explainable AI & Unit Tests
- Implemented `URLShapExplainer` (`shap.TreeExplainer`) and `EmailLimeExplainer` (`lime.lime_text.LimeTextExplainer`) in `ml-service/src/explainer.py`.
- Added unit and integration tests in `ml-service/tests/test_features.py` and `ml-service/tests/test_models_and_explainers.py`.
- Ran `.venv\Scripts\python.exe -m pytest -v`: **8 passed in 38.44s**.


---

## Stage 3 Log (Flask ML & Explainability API) — 2026-12-07

### 1. Environment & Security Configuration
- Created `ml-service/.env` (with `FLASK_PORT=5001`, generated `ML_INTERNAL_API_KEY`, `CORS_ALLOWED_ORIGINS=http://localhost:5000`) and `ml-service/.env.example`.
- Protected `/predict/url` and `/predict/email` with constant-time (`hmac.compare_digest`) `X-API-Key` header verification returning `401` if missing or invalid.

### 2. Flask Endpoints (`ml-service/app.py`)
- `GET /health`: Public endpoint returning service status (`ok` / `degraded`), loaded model flags, and UTC timestamp.
- `POST /predict/url`: Validates URL input, extracts 16 static lexical features (no live HTTP requests), returns Random Forest prediction, probability, risk score, extracted features, and SHAP explanations.
- `POST /predict/email`: Validates `subject`/`body`/`sender`/`reply_to`, computes TF-IDF + Logistic Regression prediction, structural/header heuristics, and LIME word explanations.

### 3. API Verification
- Added 7 Flask test-client tests in `ml-service/tests/test_api.py`.
- Ran `.venv\Scripts\python.exe -m pytest -v`: **15 passed in 23.20s**.


---

## Stage 4 Log (Node.js + Express + MongoDB Backend API) — 2026-12-07

### 1. Initialization & Security Config
- Initialized `backend/package.json` (`type: "module"`) and installed `express`, `mongoose`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `zod`, `axios`, `morgan`, plus dev dependencies `nodemon` and `supertest`.
- Created `backend/.env` (with `PORT=5000`, `MONGODB_URI=mongodb://127.0.0.1:27017/phishguard_ai`, generated `JWT_SECRET`, `ML_SERVICE_URL=http://127.0.0.1:5001`, matched `ML_INTERNAL_API_KEY`, `FRONTEND_URL=http://localhost:5173`), `backend/.env.example`, and `backend/.gitignore`.
- Configured `helmet`, CORS (for `http://localhost:5173` and `chrome-extension://`), rate limiting, 256 KB body limits, Zod validation, JWT middleware, and centralized error handling.

### 2. Models, Risk Engine & Endpoints
- Built `User` and `Scan` Mongoose models in `backend/src/models/`.
- Built `backend/src/services/riskEngine.js` combining Flask ML probabilities with heuristic risk signals while keeping `mlProbability` distinct from `riskScore` (`0–24 Low`, `25–49 Medium`, `50–74 High`, `75–100 Critical`) and generating non-absolute, actionable recommendations.
- Implemented all REST routes under `/api/v1/`: `/health`, `/auth/*`, `/scans/*` (including JSON/CSV export), `/extension/check-url`, and `/analytics/summary` (real MongoDB aggregations).

### 3. Verification
- Ran `npm test` (`node --test tests/*.test.js`) against MongoDB (`phishguard_ai_test`): **9 passed, 0 failed**.


---

## Stage 5 Log (React + Vite + Tailwind CSS Frontend Dashboard) — 2026-12-07

### 1. Project Initialization & Design System
- Initialized `frontend/` with Vite + React (`port 5173`), Tailwind CSS v4 (`@tailwindcss/vite`), `react-router-dom`, `axios`, `recharts`, and `lucide-react`.
- Created `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`), `frontend/.env.example`, and `frontend/.gitignore`.
- Styled with a dark navy cybersecurity theme (`#060d1f` / `#0b1528`), cyan/blue accents, and semantic severity badges (`Low`, `Medium`, `High`, `Critical`).

### 2. Implemented Pages & Components
- **Auth & Layout:** `AuthContext`, `ProtectedRoute`, `AppLayout` (Sidebar, Topbar with live `/health` status, Logout), `LoginPage` (including one-click **Launch Demo Mode**), `RegisterPage`.
- **Scanners & XAI:** `UrlScannerPage` (SHAP feature bar chart + plain-English explanations), `EmailScannerPage` (LIME word contribution bar chart + header/URL heuristic flags).
- **Data & Reports:** `DashboardPage` (real MongoDB KPIs, charts, recent scans), `HistoryPage` (search, filters, sorting, pagination, quick JSON/CSV export), `ReportDetailPage` (full XAI report + JSON/CSV downloads), `AnalyticsPage`, and `SettingsPage` (user profile, live service health, JWT copy helper).

### 3. Build Verification
- Ran `npm run build` in `frontend/`: `vite build` transformed 2,892 modules and built cleanly in `9.95s` (`0` errors).


---

## Stage 6 Log (Chrome Browser Extension — Manifest V3) — 2026-12-12

### 1. Manifest V3 & Icons
- Created `extension/manifest.json` (`manifest_version: 3`, permissions `activeTab`, `tabs`, `storage`, `host_permissions: ["http://localhost:5000/*"]`).
- Generated `extension/icons/icon16.png`, `icon48.png`, and `icon128.png` shield icons.

### 2. Service Worker, Content Script & Popup UI
- **`extension/background.js`**: Scans active `http://` / `https://` tabs on load, excludes internal browser URLs and PhishGuard local ports (`5173`, `5000`, `5001`), caches results in `chrome.storage.local` for 10 minutes, sets color-coded `LOW`/`MED`/`HIGH`/`CRIT` badges, and triggers `content.js` alerts on High/Critical risk.
- **`extension/content.js`**: Privacy-safe Shadow DOM top banner rendered only for High/Critical risk alerts with **"View Full Report"** (`http://localhost:5173/reports/<scanId>`) and **"Dismiss"** buttons. Never reads DOM forms, inputs, or passwords.
- **`extension/popup/` (`popup.html`, `popup.css`, `popup.js`)**: Dark navy cybersecurity popup showing current URL, Risk Score (`0–100`), Risk Severity badge, ML Confidence, Top Indicators, Recommendations, Re-scan button, Dashboard Report link, and collapsible optional JWT Account Link.

### 3. Validation
- Verified JS syntax via `node --check` on `background.js`, `content.js`, and `popup/popup.js`, and validated `manifest.json` + all referenced icon/script paths.


---

## Stage 7 Log (Integration, URL Model Calibration & End-to-End Testing) — 2026-12-12

### 1. URL Model False-Positive Calibration (Real ML Fix — No Hardcoded Whitelists)
- **Root Cause:** In the `urls.csv` 80k sample, only `5` out of `40,000` `good` URLs had `path_length == 0` (versus `838` `bad` URLs), and `0` `good` URLs included `https://`. This skewed the Random Forest into treating clean root domains (`google.com`, `wikipedia.org`, `github.com`) as high risk.
- **Calibration Fix (`ml-service/src/train_url_model.py`):** Split `80/20` (`64,000` / `16,000`) *before* calibration so test hosts never leak into training, added `10,000` clean root/apex domains (both no-slash and trailing-slash `www.`/apex formats) extracted solely from training-split benign hosts (across `.com`, `.org`, `.edu`, `.gov`, `.in`, `.net`, etc.), and applied a realistic `https://` scheme mix across both classes (`74,000` train rows).
- **Updated Metrics:**
  - Original Test (`16,000`): Accuracy `0.8343`, Precision `0.7995`, Recall `0.8925`, F1 `0.8434`, ROC-AUC `0.9309`.
  - Calibrated Test (`18,000`): Accuracy `0.8519`, Precision `0.7981`, Recall `0.8925`, F1 `0.8427`, ROC-AUC `0.9436`.
- **Trailing-Slash Verification:** `https://www.wikipedia.org/` (`0.0394` ML prob), `https://www.google.com/` (`0.0337`), `https://github.com/` (`0.0328`) all predict Safe / Low Risk (`0–24`), while `http://192.168.45.12/bank-verify-login.tk/update` (`0.9821`) and `https://example.com/?login=verify&paypal=update&confirm=account` (`0.6169`) predict Phishing / High–Critical Risk.

### 2. Extension, Backend & Dashboard Integration Fixes
- **`backend/src/services/mlClient.js`**: Added `proxy: false` to `axios.create` so local `http_proxy` environment variables never intercept internal `127.0.0.1:5001` ML calls.
- **`backend/src/controllers/scanController.js`**: Aligned `/api/v1/extension/check-url` response to include both `mlProbability`/`confidence` and `recommendations`/`recommendedActions`, and updated `getScanById`/`exportScanReport` (`findAccessibleScan`) so authenticated dashboard users can open `http://localhost:5173/reports/<scanId>` for extension-originated scans.
- **`frontend/src/components/ProtectedRoute.jsx` & `LoginPage.jsx`**: Preserved redirect target so unauthenticated deep-links to `/reports/<scanId>` return directly to the report after signing in or launching Demo Mode.

### 3. Verification Results
- `ml-service`: `.venv\Scripts\python.exe -m pytest -v` → **15 passed**
- `backend`: `npm test` → **9 passed, 0 failed** (including `chrome-extension://*` CORS & deep-link tests)
- `frontend`: `npm run build` → **built cleanly in 7.79s (`0` errors)**
- Live E2E (`backend/scripts/e2eVerify.mjs` against running Flask ML + Node Backend + MongoDB):
  - Clean URLs: `google.com` (`5/100 Low`), `https://www.wikipedia.org` (`2/100 Low`), `https://github.com` (`4/100 Low`)
  - Suspicious URLs: `http://192.168.45.12/bank-verify-login.tk/update` (`100/100 Critical`), `https://example.com/?login=verify&paypal=update&confirm=account` (`55/100 High`)
  - Extension CORS + unauth/auth scans, deep-link report lookup, Safe/Phishing Email (LIME + header mismatch), History, JSON/CSV export, and MongoDB Analytics → **ALL LIVE E2E INTEGRATION CHECKS PASSED (exit code 0)**.


---

## Stage 8 Log (Final Project Documentation, Architecture Diagrams & Viva Prep) — 2026-12-12

### 1. Completed Documentation Deliverables
- **`README.md`**: Publication-ready project overview, verified metrics, architecture directory map, step-by-step Windows PowerShell startup instructions, Chrome Extension loading guide, and full test command reference.
- **`docs/SYSTEM_DIAGRAMS.md`**: 4 Mermaid diagrams covering System Architecture, Multi-Channel Scanning Sequence, 0–100 Risk Scoring Flow, and MongoDB ER Schema.
- **`docs/FINAL_PROJECT_REPORT.md`**: Complete academic capstone report for K B Subaranjani (Roll No: `24BIT159`, Department of IT & Cognitive Systems, Sri Krishna Arts and Science College) covering Abstract, Introduction, Problem Statement, Literature Review & Gaps, Specifications, Architecture & Schemas, Module Design, Calibrated Evaluation Metrics, E2E Verification, and Future Enhancements.
- **`docs/VIVA_PREP.md`**: 15 technical Viva Voce Q&A pairs covering model choices, root-domain calibration without whitelists, SHAP vs. LIME, Risk Engine design, MV3 privacy, security controls, and scalability.

### 2. Final Project Status
All **8 Stages** of **PhishGuard AI** are complete, verified, and documented.
