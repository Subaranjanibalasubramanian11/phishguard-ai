# PhishGuard AI: AI-Powered Multi-Channel Phishing Detection and Explainable Risk Assessment System

**Capstone Project Report**

- **Candidate:** K B Subaranjani  
- **Roll Number:** 24BIT159  
- **Department:** Department of IT & Cognitive Systems  
- **Institution:** Sri Krishna Arts and Science College  
- **Academic Year:** 2026–2027  

---

## 1. Abstract & Introduction

### 1.1 Abstract
Phishing attacks remain one of the most pervasive vectors for credential theft, financial fraud, and enterprise compromise, increasingly spanning web URLs, emails, and real-time browser sessions. Traditional signature blocklists fail to catch newly registered or zero-day phishing domains, while conventional "black-box" machine learning classifiers offer binary verdicts without explaining *why* a resource is risky—reducing user trust and limiting educational awareness.

**PhishGuard AI** addresses these gaps through an integrated, multi-channel architecture combining a **Python Flask Machine Learning & Explainable AI (XAI) microservice**, a **Node.js + Express + MongoDB backend**, a **9-page React + Tailwind CSS security dashboard**, and a **privacy-safe Chrome Browser Extension (Manifest V3)**. URL threats are evaluated strictly via 16 static lexical and structural features (with zero live HTTP fetches to target sites) using a calibrated Random Forest classifier paired with **SHAP (`TreeExplainer`)**. Email threats are evaluated using a TF-IDF + Logistic Regression pipeline paired with **LIME (`LimeTextExplainer`)** and structural header-spoofing heuristics (including `Sender` vs. `Reply-To` domain mismatch, embedded URL inspection, and urgency/verification/banking keyword detection). An authoritative **0–100 Risk Engine** fuses ML probabilities with deterministic heuristic signals, separating raw ML confidence from final severity tiers (`Low`, `Medium`, `High`, `Critical`) and generating actionable user recommendations.

Experimental evaluation demonstrates strong generalization: after leakage-free root-domain calibration, the URL Random Forest achieves **85.19% accuracy** and **0.9436 ROC-AUC** (`18,000` held-out test samples), while the Email classifier achieves **98.49% accuracy** and **0.9980 ROC-AUC** (`3,501` held-out test samples). Full automated unit, API, and live end-to-end verification tests pass across all system tiers.

### 1.2 Introduction
Modern phishing campaigns exploit urgency, brand impersonation, URL obfuscation (raw IP addresses, `@` redirects, punycode `xn--`, URL shorteners, high-abuse TLDs), and deceptive email headers. End-users and junior analysts need immediate, multi-channel protection that operates seamlessly both on demand (via a web console) and passively during everyday browsing (via a browser extension), while clearly communicating the exact evidence behind every risk alert.

---

## 2. Problem Statement, Objectives, Scope & Significance

### 2.1 Problem Statement
1. **Static Blocklist Blind Spots:** Traditional anti-phishing tools rely on known malicious URL feeds that lag behind rapidly rotating phishing infrastructure.
2. **Opaque Black-Box Predictions:** Standard ML detectors output a label or probability without attributing risk to human-understandable indicators.
3. **Single-Channel Silos:** Many student/research prototypes inspect only URLs or only emails, lacking unified persistence, risk scoring, and real-time browser alerting.
4. **Browser Privacy Risks:** Browser plugins that scrape page DOMs, form inputs, or passwords introduce severe privacy concerns.

### 2.2 Objectives
- Design a **zero-visit static URL analysis pipeline** using 16 lexical/structural features and a Random Forest model calibrated against root-domain skew without hardcoded whitelists.
- Build an **NLP + Heuristic Email detection pipeline** using TF-IDF, Logistic Regression, and header/link checks.
- Integrate **SHAP** and **LIME** explainers that translate model outputs into plain-English risk indicators.
- Implement a decoupled **0–100 Risk Assessment Engine** that keeps ML probability separate from heuristic severity and avoids overconfident "confirmed phishing" claims.
- Deliver a full-stack **React SOC Dashboard**, **Express + MongoDB REST API**, and **privacy-safe Manifest V3 Chrome Extension** with deep-linked threat reports and JSON/CSV export.

### 2.3 Scope & Significance
The system serves students, everyday web users, and SOC/IT analysts who want transparent, auditable phishing triage across web links, emails, and active Chrome tabs. By avoiding live HTTP requests to suspicious URLs and refusing to inspect webpage DOM inputs/passwords, PhishGuard AI maintains strict operational safety and user privacy.

---

## 3. Literature Review & Research Gaps

| Approach | Strengths | Limitations / Research Gap Addressed by PhishGuard AI |
| :--- | :--- | :--- |
| **Blacklist / Signature Filtering** | Very low false positives on known threats | Fails on zero-day or short-lived URLs; requires continuous feed updates |
| **Live Webpage Crawling / DOM Scraping** | Captures visual brand cloning | High latency; exposes client/server to drive-by payloads and privacy risks |
| **Black-Box Deep Learning / Ensemble ML** | High classification accuracy on benchmark sets | Lacks human-readable interpretability; difficult for users to verify alerts |
| **Single-Channel Academic Prototypes** | Demonstrates isolated URL or email accuracy | Missing end-to-end persistence, unified risk scoring, RBAC/JWT auth, and browser integration |
| **Dataset Skew in Public URL Corpora** | Large sample sizes (e.g., 500k+ URLs) | Inner-path skew (`path_length > 0`) and stripped `https://` prefixes cause false positives on clean root homepages unless calibrated |

PhishGuard AI bridges these gaps through static feature extraction, post-split root-domain calibration, dual XAI (`SHAP` + `LIME`), heuristic fusion, and a production-structured multi-service architecture.

---

## 4. Hardware/Software Specifications & Existing vs. Proposed System

### 4.1 Hardware & Software Specifications
- **Development Environment:** Windows 11 (x64)
- **ML & XAI Service (`ml-service/`, port `5001`):** Python `3.13.5`, Flask `3.1.3`, Flask-CORS `6.0.5`, Scikit-learn `1.9.1`, Pandas `3.1.2`, NumPy `2.5.5`, SHAP `0.54.1`, LIME `0.2.0.1`, Joblib `1.6.0`, python-dotenv `1.2.4`, pytest `9.2.0`
- **Backend API (`backend/`, port `5000`):** Node.js `v22.17.1`, npm `10.9.2`, Express `5.3.0`, Mongoose `9.13.2`, MongoDB Server `v8.2.5` (`mongosh 2.5.9`), `jsonwebtoken 9.0.3`, `bcryptjs 3.0.3`, `zod 4.6.7`, `helmet 8.3.0`, `cors 2.8.6`, `express-rate-limit 8.7.5`, `axios 1.22.0`, `morgan 1.12.1`, `supertest 7.3.2`
- **Frontend Web App (`frontend/`, port `5173`):** React, Vite `8.4.1`, `@tailwindcss/vite` (Tailwind CSS v4), `react-router-dom`, `recharts`, `lucide-react`, `axios`
- **Browser Extension (`extension/`):** Google Chrome Manifest V3 (`activeTab`, `tabs`, `storage`)

### 4.2 Existing System vs. Proposed System
| Dimension | Existing / Traditional Systems | PhishGuard AI (Proposed System) |
| :--- | :--- | :--- |
| **Detection Scope** | Single channel (URL *or* email) | Multi-channel (`web_url`, `web_email`, `extension_url`) |
| **Explainability** | None (binary Safe/Unsafe alert) | Per-scan SHAP feature impact (URL) & LIME word weights (Email) |
| **Risk Scoring** | Raw model threshold (`>= 0.5`) | Dedicated 0–100 Risk Engine combining ML probability + heuristic signals |
| **Target Safety** | Often fetches live target URLs | Strictly static lexical/structural inspection (zero live HTTP fetches) |
| **Browser Privacy** | Often reads full page DOM | Zero DOM form/input scraping; Shadow DOM warning banner on High/Critical only |
| **Reporting** | Ephemeral alerts | MongoDB persistence, search/filter history, real-time analytics, JSON & CSV export |

---

## 5. System Architecture & MongoDB Schema

PhishGuard AI follows a decoupled **three-tier + browser extension** microservice architecture (detailed Mermaid diagrams are provided in [SYSTEM_DIAGRAMS.md](SYSTEM_DIAGRAMS.md)):

1. **Client Channels:** React Dashboard (`http://localhost:5173`) and Chrome Extension MV3.
2. **Backend Orchestration & Security Layer (`http://localhost:5000`):** Handles authentication (JWT + `bcryptjs`), Zod input validation, rate limiting, `Helmet` security headers, CORS (for `localhost:5173` and `chrome-extension://*`), Risk Engine scoring, and MongoDB persistence.
3. **ML & Explainability Microservice (`http://127.0.0.1:5001`):** Protected via constant-time `X-API-Key` validation; serves preloaded Scikit-learn models and SHAP/LIME explainers.

### 5.1 MongoDB Collections
- **`Users` (`backend/src/models/User.js`):**
  - `name` (String, 2–80 chars)
  - `email` (String, unique, lowercase, indexed)
  - `password` (String, `bcryptjs` salted hash, `select: false`)
  - `role` (`"user"` | `"demo"`)
  - `createdAt`, `updatedAt` (Mongoose timestamps)
- **`Scans` (`backend/src/models/Scan.js`):**
  - `userId` (ObjectId ref `User`, indexed with `createdAt: -1`)
  - `channel` (`"web_url"` | `"web_email"` | `"extension_url"`)
  - `scanType` (`"url"` | `"email"`)
  - `targetSummary` (Sanitized URL with any embedded `user:pass@` credentials redacted, or email subject)
  - `senderInfo` (`{ senderDomain, replyToDomain }`)
  - `prediction` (`"Legitimate"` | `"Phishing"`)
  - `mlProbability` (`0.0–1.0`, kept separate from `riskScore`)
  - `riskScore` (`0–100` integer)
  - `riskLevel` (`"Low"` | `"Medium"` | `"High"` | `"Critical"`)
  - `topIndicators` (`[String]`)
  - `explanation` (Mixed object containing SHAP factors or LIME tokens + heuristics + summary)
  - `recommendations` (`[String]`)
  - `createdAt`, `updatedAt`

---

## 6. Detailed Module Design

### 6.1 URL Lexical Feature Pipeline & SHAP Explainer (`ml-service/src/url_features.py`, `train_url_model.py`)
Extracts 16 static features with defensive malformed-IPv6 parsing and zero live network calls:
`url_length`, `domain_length`, `dot_count`, `subdomain_count`, `hyphen_count`, `special_char_count`, `has_ip_address`, `uses_https`, `suspicious_keyword_count`, `is_shortener`, `has_punycode`, `has_suspicious_tld`, `has_at_symbol`, `digit_ratio`, `path_length`, `query_param_count`.

- **Root-Domain Calibration (No Hardcoded Whitelists):** Inspection of `urls.csv` (`549,346` raw rows; `507,192` unique) revealed that only `5` of `40,000` sampled `good` URLs had `path_length == 0` (versus `838` `bad` URLs), and `0` `good` rows retained `https://`. Splitting `80/20` *before* calibration, `train_url_model.py` augments the training split with `10,000` benign root/apex URLs (across `.com`, `.org`, `.edu`, `.gov`, `.in`, `.net`, etc., in both no-slash and trailing-slash `www.`/apex forms) drawn strictly from training-split clean hosts plus a realistic `https://` scheme mix across both classes.
- **SHAP Integration (`URLShapExplainer`):** Uses `shap.TreeExplainer` to compute exact positive (risk-increasing) and negative (risk-decreasing) feature attributions rendered in plain English.

### 6.2 Email NLP + Header Heuristic Pipeline & LIME Explainer (`ml-service/src/email_features.py`, `train_email_model.py`)
- Cleans HTML tags, control characters, and noise while preserving URLs and security indicators.
- Trains `TfidfVectorizer(max_features=20000, ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words="english")` + `LogisticRegression(max_iter=1000, C=2.0, class_weight="balanced")`.
- Extracts structural & header heuristics (`extract_email_heuristics`): embedded & suspicious URL counts, urgency/verification/banking keyword counts, and `Sender` vs. `Reply-To` domain mismatch detection.
- **LIME Integration (`EmailLimeExplainer`):** Uses `LimeTextExplainer` to highlight exact words pushing the message toward phishing or safe classification.

### 6.3 Authoritative 0–100 Risk Engine (`backend/src/services/riskEngine.js`)
Computes `riskScore = min(100, round(mlProbability * 80) + heuristicBonus)` and assigns severity tiers:
- `0–24`: **Low**
- `25–49`: **Medium**
- `50–74`: **High**
- `75–100`: **Critical**

Phrasing deliberately avoids claiming "confirmed phishing" solely from ML output and produces channel-specific security recommendations.

### 6.4 9-Page React Analytics Dashboard (`frontend/`)
Built with a dark navy SOC aesthetic (`#060d1f` / `#0b1528`, cyan/blue accents):
1. `/login` (email/password + one-click **Launch Demo Mode** + deep-link redirect support)
2. `/register` (client + Zod server validation)
3. `/dashboard` (live MongoDB KPIs, Recharts risk distribution & 14-day trends, top indicators, clickable recent scans)
4. `/scan/url` (URL submission, ML confidence vs. Risk Gauge, SHAP bar chart & English factors, recommendations)
5. `/scan/email` (Subject/Sender/Reply-To/Body form, LIME token chart & pills, header/link heuristics)
6. `/history` (search, `scanType`/`riskLevel`/`prediction` filters, sorting, pagination, quick JSON/CSV export)
7. `/reports/:id` (full telemetry, SHAP/LIME breakdown, JSON & CSV report downloads with formula-injection protection)
8. `/analytics` (channel comparison, severity donut chart, daily volume line chart, top indicators)
9. `/settings` (user profile, live Backend/MongoDB/ML health check, masked JWT copy helper for Chrome extension linking)

### 6.5 Privacy-Safe Chrome Extension (`extension/`)
- `manifest.json` (MV3): `activeTab`, `tabs`, `storage`; `host_permissions` restricted to `http://localhost:5000/*`.
- `background.js`: Scans active `http://`/`https://` tabs, excludes internal browser schemes and local dashboard ports (`5173`, `5000`, `5001`), caches results for 10 minutes, updates color-coded `LOW`/`MED`/`HIGH`/`CRIT` badges, and supports optional JWT linking.
- `content.js`: Injects an isolated Shadow DOM top alert banner only for `High` or `Critical` URLs with **"View Full Report"** (`http://localhost:5173/reports/<scanId>`) and **"Dismiss"** controls—never touching webpage DOM inputs, forms, or passwords.
- `popup/`: Displays Risk Score, Severity badge, ML Confidence, Top Indicators, Recommendations, Re-scan button, Dashboard Report link, and collapsible Account Link panel.

---

## 7. Implementation, Evaluation Metrics & End-to-End Testing Results

### 7.1 URL Phishing Model (`url_model.joblib`)
- **Dataset (`urls.csv`):** `549,346` raw → `507,192` unique → `80,000` balanced sample (`64,000` train + `10,000` calibrated roots = `74,000` train; `16,000` original test + `2,000` calibrated test roots = `18,000` calibrated test).
- **Original Held-Out Test (`n = 16,000`):** Accuracy `83.43%` | Precision `79.95%` | Recall `89.25%` | F1 `84.34%` | ROC-AUC `0.9309` (`[[6209, 1791], [860, 7140]]`)
- **Calibrated Held-Out Test (`n = 18,000`):** Accuracy `85.19%` | Precision `79.81%` | Recall `89.25%` | F1 `84.27%` | ROC-AUC `0.9436` (`[[8194, 1806], [860, 7140]]`)

### 7.2 Email Phishing Model (`email_model.joblib`)
- **Dataset (`emails.csv`):** `18,650` raw → `17,502` clean unique emails (`14,001` train / `3,501` test).
- **Held-Out Test (`n = 3,501`):** Accuracy `98.49%` | Precision `97.57%` | Recall `98.39%` | F1 `97.98%` | ROC-AUC `0.9980` (`[[2164, 32], [21, 1284]]`)

### 7.3 Automated Verification Results
| Suite | Scope | Result |
| :--- | :--- | :--- |
| **`ml-service` (`pytest -v`)** | Feature extraction, malformed IPv6, URL/Email models, SHAP, LIME, Flask API auth/validation | **15 passed** (`51.61s`) |
| **`backend` (`npm test`)** | Risk Engine thresholds, credential sanitization, Auth, Scans, `chrome-extension://*` CORS, deep-link, JSON/CSV export, MongoDB aggregations | **9 passed, 0 failed** |
| **`frontend` (`npm run build`)** | Vite production bundle & Tailwind CSS compilation | **Built cleanly** (`7.79s`, `0` errors) |
| **Live E2E (`npm run test:e2e`)** | Live Flask (`5011`) + Express (`5010`) + MongoDB (`27017`): clean URLs (`google.com` `5/100`, `wikipedia.org/` `3/100`, `github.com/` `3/100`), phishing URLs (`100/100`, `55–59/100`), extension unauth/auth + deep-link, LIME email + header mismatch, exports & analytics | **ALL LIVE E2E INTEGRATION CHECKS PASSED (exit code 0)** |

---

## 8. Conclusion & Future Enhancements

### 8.1 Conclusion
PhishGuard AI successfully demonstrates an end-to-end, explainable, multi-channel phishing detection platform suitable for real-world security triage. By combining static ML classification, dataset-calibrated generalization without hardcoded domain whitelists, SHAP and LIME interpretability, an authoritative 0–100 Risk Engine, a responsive React analytics dashboard, and a privacy-preserving Manifest V3 Chrome extension, the system provides transparent and actionable cyber defense.

### 8.2 Future Enhancements
1. **SMS / Messaging & QR-Code Channels:** Extend detection to smishing texts and QR-encoded URLs decoded client-side.
2. **Optional Asynchronous Threat-Intel Enrichment:** Allow opt-in domain age (WHOIS/RDAP) and TLS certificate age enrichment inside the backend without blocking fast static scans.
3. **Human-in-the-Loop Feedback:** Add an analyst false-positive/false-negative feedback button in `/reports/:id` for periodic active-learning retraining.
4. **Containerized Deployment:** Package `ml-service`, `backend`, `frontend`, and MongoDB via Docker Compose with HTTPS reverse proxying for cloud hosting.
