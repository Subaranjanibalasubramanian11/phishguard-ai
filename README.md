# PhishGuard AI

**AI-Powered Multi-Channel Phishing Detection and Explainable Risk Assessment System**

PhishGuard AI is a full-stack cybersecurity platform that detects phishing across **URLs**, **Emails**, and **live Chrome browser navigation**, pairing classical machine learning with **Explainable AI (SHAP & LIME)** and an authoritative **0–100 Risk Assessment Engine**. Instead of acting as an opaque black box, every scan explains *why* a link or message is flagged and provides actionable security guidance.

---

## Key Features

- **Multi-Channel Phishing Detection:**
  - **URL Scanner (`web_url` & `extension_url`):** Extracts 16 static lexical and structural URL features (zero live HTTP requests to target sites) and scores them with a calibrated Random Forest classifier.
  - **Email Scanner (`web_email`):** Analyzes email subjects and bodies with TF-IDF + Logistic Regression alongside structural & header spoofing heuristics (embedded/suspicious URLs, urgency/verification/banking keywords, and `Sender` vs. `Reply-To` domain mismatch).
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
| **ML & XAI Service** | `ml-service/` | Python 3.13, Flask 3, Scikit-learn, Pandas, NumPy, SHAP, LIME, Joblib | `http://127.0.0.1:5001` |
| **Browser Extension** | `extension/` | Chrome Extension Manifest V3 (`activeTab`, `tabs`, `storage`) | Connects to `5000` |
| **Database** | Local MongoDB | MongoDB Community Server v8.2 | `mongodb://127.0.0.1:27017/phishguard_ai` |

---

## Verified Model Evaluation Metrics

All metrics are measured on held-out 80/20 stratified test splits after deduplication (zero train-test leakage). See [docs/MODEL_EVALUATION.md](docs/MODEL_EVALUATION.md) for confusion matrices and feature importances.

| Model | Dataset | Test Split Size | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **URL Random Forest (Original Test)** | `urls.csv` (`549,346` raw → `80,000` balanced sample) | `16,000` | `83.43%` | `79.95%` | `89.25%` | `84.34%` | `0.9309` |
| **URL Random Forest (Calibrated Test)** | + `10,000` train / `2,000` test clean root domains (no-slash & trailing-slash) | `18,000` | `85.19%` | `79.81%` | `89.25%` | `84.27%` | `0.9436` |
| **Email TF-IDF + Logistic Regression** | `emails.csv` (`18,650` raw → `17,502` clean unique) | `3,501` | `98.49%` | `97.57%` | `98.39%` | `97.98%` | `0.9980` |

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
│   ├── models/               # url_model.joblib, email_model.joblib, metrics JSON
│   ├── src/                  # Feature extraction, training scripts, SHAP/LIME explainers
│   ├── tests/                # Pytest unit & Flask test-client API suite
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
- `ml-service/.env` (`FLASK_PORT=5001`, `ML_INTERNAL_API_KEY=<shared-secret>`, `CORS_ALLOWED_ORIGINS=http://localhost:5000`)
- `backend/.env` (`PORT=5000`, `MONGODB_URI=mongodb://127.0.0.1:27017/phishguard_ai`, `JWT_SECRET=<secret>`, `ML_SERVICE_URL=http://127.0.0.1:5001`, matching `ML_INTERNAL_API_KEY`, `FRONTEND_URL=http://localhost:5173`)
- `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`)

### 2. Start Terminal 1 — Flask ML & XAI Service (`5001`)
```powershell
cd ml-service
.\.venv\Scripts\python.exe app.py
```
*(Optional retraining: `.\.venv\Scripts\python.exe -m src.train_url_model` and `.\.venv\Scripts\python.exe -m src.train_email_model`)*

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

- **ML Service & Flask API (`pytest` — 15 tests):**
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
