# PhishGuard AI

**AI-Powered Multi-Channel Phishing Detection and Explainable Risk Assessment System**

PhishGuard AI is a full-stack cybersecurity platform that detects phishing across **URLs**, **Emails**, and **live Chrome browser navigation**, pairing classical machine learning with **Explainable AI (SHAP & LIME)** and an authoritative **0–100 Risk Assessment Engine**. Instead of acting as an opaque black box, every scan explains *why* a link or message is flagged and provides actionable security guidance.

---

## Key Features

- **Multi-Channel Phishing Detection:**
  - **URL Scanner (`web_url` & `extension_url`):** Supports instant rollback between **v1** (16 static lexical features + Random Forest) and **v2 (`v2.3-B`)** (32 scheme-blind, context-aware lexical features + 3,000 char `(3,5)` TF-IDF n-grams + Isotonic-calibrated LightGBM, using offline `tldextract(suffix_list_urls=())` and `rapidfuzz` with zero live HTTP requests to target sites).
  - **Email Scanner (`web_email`):** Unchanged TF-IDF + Logistic Regression model (`98.49%` Accuracy, `0.9980` ROC-AUC) alongside structural & header spoofing heuristics (embedded/suspicious URLs, urgency/verification/banking keywords, and `Sender` vs. `Reply-To` domain mismatch).
- **Explainable AI (XAI):**
  - **SHAP (`shap.TreeExplainer`):** Computes exact per-feature risk-increasing and risk-decreasing contributions for URLs, translated into plain English.
  - **LIME (`LimeTextExplainer`):** Highlights the exact words/tokens driving email phishing predictions with contribution weights.
- **Authoritative 0–100 Risk Assessment Engine:**
  - Separates raw ML model probability (`mlProbability`) from the final heuristic-augmented `riskScore` (`0–24 Low`, `25–49 Medium`, `50–74 High`, `75–100 Critical`), avoids absolute "confirmed phishing" claims, and generates tailored recommendations.
- **9-Page React Security Dashboard:**
  - Dark-navy SOC UI with `/login` (plus one-click **Launch Demo Mode**), `/register`, `/dashboard`, `/scan/url`, `/scan/email`, `/history` (search/filter/sort/pagination), `/reports/:id` (JSON & CSV downloads), `/analytics` (Recharts aggregations), and `/settings` (live health + JWT copy helper).
- **Privacy-Safe Chrome Extension (Manifest V3):**
  - Monitors active `http://` / `https://` tabs via `background.js` with a 10-minute local cache, displays color-coded risk badges (`LOW`/`MED`/`HIGH`/`CRIT`), injects an isolated Shadow DOM warning banner (`content.js`) only on `High`/`Critical` risk sites without reading page forms or passwords, and deep-links straight to `/reports/:id`.

---

## Tech Stack & Local Ports

| Service | Directory | Technologies | Local Endpoint |
| :--- | :--- | :--- | :--- |
| **Frontend Dashboard** | `frontend/` | React, Vite, Tailwind CSS v4, Recharts, Lucide React, Axios | `http://localhost:5173` |
| **Backend API** | `backend/` | Node.js, Express 5, MongoDB (Mongoose 9), JWT, bcryptjs, Zod, Helmet | `http://localhost:5000` |
| **ML & XAI Service** | `ml-service/` | Python 3.13, Flask 3, Scikit-learn (`1.9.1`), LightGBM (`4.7.0`), SHAP, LIME, `tldextract` (offline), `rapidfuzz`, Joblib | `http://127.0.0.1:5001` |
| **Browser Extension** | `extension/` | Chrome Extension Manifest V3 (`activeTab`, `tabs`, `storage`) | Connects to `5000` |
| **Database** | Local MongoDB | MongoDB Community Server v8.2 | `mongodb://127.0.0.1:27017/phishguard_ai` |

---

## Verified Model Evaluation Metrics

All offline ML metrics are measured strictly on held-out test splits after deduplication (zero train-test leakage; runtime hybrid guards are never applied during offline ML evaluation). See [docs/MODEL_EVALUATION.md](docs/MODEL_EVALUATION.md) for v1 confusion matrices and feature importances.

### URL Model v1 vs. v2 Upgrade Summary

| Property / Metric | URL Model v1 (`url_model.joblib`) | URL Model v2 (`url_model_v2.joblib`, `v2.3-B`) |
| :--- | :--- | :--- |
| **Algorithm & Calibration** | Random Forest (`180` trees) | LightGBM (`4.7.0`) + Isotonic Calibration (`CalibratedClassifierCV`) under `scikit-learn==1.9.1` |
| **Feature Pipeline** | `16` lexical & structural features | `32` scheme-blind, context-aware lexical features + `3,000` char `(3,5)` TF-IDF n-grams + offline `tldextract(suffix_list_urls=())` |
| **Training Corpus** | `urls.csv` (`80,000` balanced sample + root calibration) | Unified `urls.csv` + external Common Crawl/PhishTank corpus (`dataset2.csv`), domain-grouped 70/15/15 `GroupShuffleSplit` |
| **Artifact Size** | `23.36 MB` (`24,497,504` bytes) | **`3.03 MB`** (`3,172,025` bytes — **~7.7x smaller / ~87.1% reduction**) |
| **`urls.csv` Test (Acc / Prec / Rec / F1 / ROC-AUC)** | `85.19%` / `79.81%` / `89.25%` / `84.27%` / `0.9436` *(18k cal test)* | **`96.76%`** / **`91.34%`** / **`92.42%`** / **`91.88%`** / **`0.9892`** *(84,940 domain-grouped test)* |
| **Combined Multi-Source Test (`100,052` rows)** | — | **`94.85%`** Acc / `85.88%` Prec / `89.34%` Rec / `87.57%` F1 / **`0.9806`** ROC-AUC |
| **External Corpus Generalization** | — | External Legit Pass: **`86.98%`** \| External PhishTank HTTPS Recall: **`74.54%`** |

### Full Evaluation Table

| Model | Dataset / Split | Test Split Size | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **URL v1 Random Forest (Original Test)** | `urls.csv` (`549,346` raw → `80,000` balanced sample) | `16,000` | `83.43%` | `79.95%` | `89.25%` | `84.34%` | `0.9309` |
| **URL v1 Random Forest (Calibrated Test)** | + `10,000` train / `2,000` test clean root domains | `18,000` | `85.19%` | `79.81%` | `89.25%` | `84.27%` | `0.9436` |
| **URL v2 LightGBM + Isotonic (`urls.csv` Test)** | Unified domain-grouped `urls.csv` test slice (`v2.3-B`) | `84,940` | `96.76%` | `91.34%` | `92.42%` | `91.88%` | `0.9892` |
| **URL v2 LightGBM + Isotonic (Combined Test)** | `urls.csv` + external Common Crawl & PhishTank (`v2.3-B`) | `100,052` | `94.85%` | `85.88%` | `89.34%` | `87.57%` | `0.9806` |
| **Email TF-IDF + Logistic Regression *(Unchanged)*** | `emails.csv` (`18,650` raw → `17,502` clean unique) | `3,501` | `98.49%` | `97.57%` | `98.39%` | `97.98%` | `0.9980` |

### Reversible Runtime Feature Flags & Rollback (`url-model-v2`)

The Flask ML service keeps **v1** and **guard OFF** as safe defaults in `app.py` and `docker-compose.yml`:
- `URL_MODEL_VERSION`: `v1` | `v2` (default: `v1` loads `models/url_model.joblib`; `v2` loads `models/url_model_v2.joblib`).
- `ENABLE_TRUSTED_DOMAIN_GUARD`: `false` | `true` (default: `false`). Optional runtime hybrid guard (inspired by Shoaib & Umar, 2025 list + ML hybrid filtering) for live browser UX — strictly excluded from offline ML benchmarks. When `true`, it verifies exact apex domain match via offline `tldextract(suffix_list_urls=())` over `https://` only, excludes shared UGC hosting domains (`github.io`, `sites.google.com`, `vercel.app`, etc.), rejects `@`/`%40`, punycode (`xn--`), IP hosts, non-443 ports, and open-redirect query parameters, and always preserves `raw_ml_probability` transparently in the API response.

**1-Line Rollback Back to `v1`:**
- **Windows PowerShell:**
  ```powershell
  $env:URL_MODEL_VERSION="v1"; $env:ENABLE_TRUSTED_DOMAIN_GUARD="false"; docker compose up -d ml-service
  ```
- **Windows CMD:**
  ```cmd
  set URL_MODEL_VERSION=v1 && set ENABLE_TRUSTED_DOMAIN_GUARD=false && docker compose up -d ml-service
  ```
  *(If persisted in `.env` or `ml-service/.env`, update `URL_MODEL_VERSION=v1` and `ENABLE_TRUSTED_DOMAIN_GUARD=false` there as well.)*

---

## Project Directory Structure

```text
phishguard-ai/
├── backend/                  # Node.js + Express REST API (port 5000)
│   ├── scripts/e2eVerify.mjs # Live end-to-end integration verifier
│   ├── src/
│   │   ├── config/           # Environment & MongoDB connection
│   │   ├── controllers/      # Auth, Scans, Extension, Analytics handlers
│   │   ├── middleware/       # Helmet, CORS, rate-limit, JWT, Zod, errors
│   │   ├── models/           # Mongoose User & Scan schemas
│   │   ├── routes/           # /api/v1/* Express routers
│   │   ├── services/         # riskEngine.js & mlClient.js
│   │   └── validators/       # Zod validation schemas
│   └── tests/                # Risk Engine & Supertest API integration tests
├── ml-service/               # Python Flask ML & XAI service (port 5001)
│   ├── data/                 # urls.csv & emails.csv (gitignored)
│   ├── models/               # url_model.joblib, url_model_v2.joblib (gitignored), email_model.joblib, metrics JSON
│   ├── src/                  # Feature extraction (v1 & v2), training scripts, SHAP/LIME explainers
│   ├── tests/                # Pytest unit, v2 guard, & Flask test-client API suite
│   └── app.py                # Flask entry point
├── frontend/                 # React + Vite + Tailwind CSS dashboard (port 5173)
│   └── src/
│       ├── components/       # AppLayout, ProtectedRoute, RiskBadge, RiskGauge
│       ├── context/          # AuthContext (JWT session + Demo Mode)
│       ├── pages/            # Login, Register, Dashboard, Scanners, History, Report, Analytics, Settings
│       └── services/         # Axios client + blob report download helper
├── extension/                # Chrome Extension (Manifest V3)
│   ├── icons/                # 16px, 48px, 128px PNG icons
│   ├── popup/                # popup.html, popup.css, popup.js
│   ├── background.js         # Service worker, cache, badge & API integration
│   ├── content.js            # Privacy-safe Shadow DOM High/Critical alert banner
│   └── manifest.json
└── docs/                     # Reports, metrics, architecture diagrams & viva prep
```

---

## Step-by-Step Local Setup & Startup (Windows PowerShell)

### Prerequisites
- **Node.js** v22+ and **npm** v10+
- **Python** 3.13+ (`python`)
- **MongoDB Community Server** running locally on `127.0.0.1:27017`
- Datasets placed in `ml-service/data/urls.csv` and `ml-service/data/emails.csv`

### 1. Configure Environment Files
Copy each `.env.example` to `.env` if not already present:
- `ml-service/.env` (`FLASK_PORT=5001`, `ML_INTERNAL_API_KEY=<shared-secret>`, `CORS_ALLOWED_ORIGINS=http://localhost:5000`, `URL_MODEL_VERSION=v1`, `ENABLE_TRUSTED_DOMAIN_GUARD=false`)
- `backend/.env` (`PORT=5000`, `MONGODB_URI=mongodb://127.0.0.1:27017/phishguard_ai`, `JWT_SECRET=<secret>`, `ML_SERVICE_URL=http://127.0.0.1:5001`, matching `ML_INTERNAL_API_KEY`, `FRONTEND_URL=http://localhost:5173`)
- `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`)

### 2. Start Terminal 1 — Flask ML & XAI Service (`5001`)
```powershell
cd ml-service
.\.venv\Scripts\python.exe app.py
```
*(Optional retraining: `.\.venv\Scripts\python.exe -m src.train_url_model` and `.\.venv\Scripts\python.exe -m src.train_email_model`. Trained `ml-service/models/*.joblib` artifacts are git-ignored; reproduce `url_model_v2.joblib` via `.\.venv\Scripts\python.exe -m src.train_url_model_v2 --ext-data <path-to-dataset2.csv>` without committing `dataset2.csv`.)*

### 3. Start Terminal 2 — Node.js Backend API (`5000`)
```powershell
cd backend
npm run dev
```

### 4. Start Terminal 3 — React Frontend Dashboard (`5173`)
```powershell
cd frontend
npm run dev
```
Open **`http://localhost:5173`** and click **Launch Demo Mode** or register an analyst account.

### 5. Load Chrome Extension (Manifest V3)
1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select `phishguard-ai/extension`.
4. *(Optional)* Copy your JWT token from Dashboard → **Settings** and paste it under **Account Link (Optional)** in the extension popup.

---

## Running with Docker Compose

You can run the entire stack (**MongoDB**, **Flask ML Service**, **Node.js Backend**, and **Nginx-served React Frontend**) with a single command using Docker Desktop:

1. **Build and start all containers:**
   ```powershell
   cd phishguard-ai
   docker compose up --build
   ```
   - Frontend Dashboard: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api/v1/health`
   - ML Service: `http://localhost:5001/health`
   - Containerized MongoDB: exposed on host port `27018` (`27018:27017`) so it never conflicts with a local Windows MongoDB instance on `27017`.
   - Containerized `ml-service` (`python:3.12-slim`) installs `libgomp1` for LightGBM runtime support and uses `tldextract(suffix_list_urls=())` so URL domain parsing runs completely offline inside containers.
   - *(Note: If you have local dev servers already running on `5173`, `5000`, or `5001`, stop them first before running `docker compose up --build`.)*

2. **Use the Chrome Extension with Docker:**
   - Load `phishguard-ai/extension` in Chrome (`chrome://extensions` → **Load unpacked**).
   - The Manifest V3 extension automatically communicates with the containerized backend on `http://localhost:5000` and deep-links reports to `http://localhost:5173/reports/<scanId>`.

3. **Stop and clean up containers:**
   ```powershell
   docker compose down
   ```
   *(Persistent MongoDB data is preserved in the `mongo_data` Docker volume unless you pass `-v`.)*

---

## Automated Testing Commands

- **ML Service & Flask API (`pytest` — 20 tests):**
  ```powershell
  cd ml-service
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Backend Unit & API Integration (`node --test` — 9 tests):**
  ```powershell
  cd backend
  npm test
  ```
- **Live End-to-End Verification (Spawns Flask `5011` + Node `5010` + MongoDB):**
  ```powershell
  cd backend
  npm run test:e2e
  ```
- **Frontend Production Build:**
  ```powershell
  cd frontend
  npm run build
  ```

---

## Documentation Index

- [docs/FINAL_PROJECT_REPORT.md](docs/FINAL_PROJECT_REPORT.md) — Complete academic capstone project report
- [docs/SYSTEM_DIAGRAMS.md](docs/SYSTEM_DIAGRAMS.md) — Architecture, sequence, risk-flow, and ER Mermaid diagrams
- [docs/MODEL_EVALUATION.md](docs/MODEL_EVALUATION.md) — Dataset cleaning, calibration, confusion matrices, and feature importances
- [docs/VIVA_PREP.md](docs/VIVA_PREP.md) — 15 technical Viva Voce questions & answers
- [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md) — 8-stage engineering log
