# PhishGuard AI — Viva Voce Q&A Preparation Guide

15 high-probability technical questions and concise answers for final-year project defense.

---

### 1. Why did you choose Random Forest for URLs and TF-IDF + Logistic Regression for Emails instead of one deep-learning model?
- **Tabular vs. Text Fit:** URL features are 16 structured numerical/binary indicators (lengths, counts, ratios, flags) where tree ensembles like `RandomForestClassifier` capture non-linear feature interactions naturally and achieve **0.9436 ROC-AUC** with fast inference.
- **High-Dimensional Sparse Text:** Email text vectorized with 20,000 TF-IDF unigrams/bigrams is high-dimensional and sparse—where regularized linear models like `LogisticRegression` generalize exceptionally well (**98.49% accuracy**, **0.9980 ROC-AUC**) with millisecond latency.
- **Explainability Compatibility:** This pairing lets us use exact `shap.TreeExplainer` for Random Forest and `LimeTextExplainer` for email word perturbations.

### 2. Why did clean root websites like `https://www.wikipedia.org/` initially trigger high phishing scores, and how did you fix it without hardcoding a whitelist?
- **Root Cause:** In `urls.csv` (`549,346` rows), almost every benign URL was an inner article path (`path_length > 1`), leaving only `5` out of `40,000` `good` samples with `path_length == 0` versus `838` `bad` samples—and `0` `good` samples had `https://` prefixes. The Random Forest learned a dataset artifact (`path_length <= 1` = phishing).
- **Principled ML Fix:** After splitting 80/20 first to prevent host leakage, we generated `10,000` clean root/apex training URLs (in both no-slash and trailing-slash `www.`/apex forms) strictly from training-split benign hosts across `.com`, `.org`, `.edu`, `.gov`, `.in`, `.net`, etc., plus a realistic `https://` mix across both classes. Clean sites like `https://www.wikipedia.org/` dropped from `71/100` to **`3/100` (Low Risk)** while phishing URLs stayed `59–100/100` (**High/Critical**).

### 3. Why do you never fetch or crawl the target URL during scanning?
- **Operational Safety (SSRF & Malware):** Having the backend or ML server issue live HTTP requests to user-submitted links risks Server-Side Request Forgery (SSRF), drive-by malware delivery, tracking pixel callbacks (alerting attackers), and added latency. Static lexical/structural inspection executes in milliseconds with zero network exposure.

### 4. What is the difference between SHAP and LIME in your project?
- **SHAP (`TreeExplainer` for URLs):** Game-theoretic Shapley values that compute exact additive feature contributions for tree models (`shap_values` sum from the base expectation to the predicted probability).
- **LIME (`LimeTextExplainer` for Emails):** Model-agnostic local surrogate explainer that perturbs tokens in a single email and fits a local weighted linear model to highlight which specific words pushed the email toward phishing or safe.

### 5. Why do you keep `mlProbability` separate from `riskScore` (0–100) in the Backend Risk Engine?
- An ML model only sees statistical patterns from historical datasets. Deterministic security heuristics—such as an explicit `Sender` vs. `Reply-To` domain mismatch, raw IP addresses, `@` credential obfuscation, or Punycode (`xn--`)—carry concrete domain knowledge that should adjust severity transparently. Keeping `mlProbability` (`0–1`) separate from `riskScore` (`0–100`) prevents confusion and makes reports auditable.

### 6. Why does PhishGuard AI avoid saying "Confirmed Phishing"?
- Static ML and heuristics measure *risk indicators*, not ground-truth threat intelligence or live takedown verification. Labeling scores with severity tiers (`0–24 Low`, `25–49 Medium`, `50–74 High`, `75–100 Critical`) and cautious language ("High-Risk Phishing Signal") sets accurate expectations and avoids misleading users on edge cases.

### 7. How does the Chrome Extension preserve user privacy?
- Minimal permissions in `manifest.json` (`activeTab`, `tabs`, `storage`) and `host_permissions` limited strictly to `http://localhost:5000/*`.
- `content.js` **never** reads `document.body`, form fields, cookies, or passwords—it only listens for a `High`/`Critical` alert from `background.js` and renders an isolated Shadow DOM banner.
- Internal browser pages (`chrome://`, `edge://`) and PhishGuard's own local ports (`5173`, `5000`, `5001`) are explicitly ignored.

### 8. How does the Chrome Extension work both when logged in and without logging in?
- `POST /api/v1/extension/check-url` uses `optionalAuth` middleware. If the user pasted their JWT token from Dashboard → Settings into the popup's **Account Link**, scans are saved under their personal account. If no JWT is present, the backend falls back cleanly to a `demo@phishguard.local` (`role: "demo"`) account so scans still persist and remain viewable via **"View Full Report"** (`/reports/:id`).

### 9. How did you secure communication between the Node Backend and Flask ML Service?
- The Flask `/predict/url` and `/predict/email` endpoints enforce an internal `X-API-Key` header verified using constant-time `hmac.compare_digest` (`401 Unauthorized` if missing/invalid), preventing unauthorized direct callers from hitting ML endpoints, while keeping `/health` public for monitoring.

### 10. What security protections are implemented in the Express Backend?
- `helmet` HTTP security headers, strict `cors` allowlist (`http://localhost:5173` and `chrome-extension://*`), `express-rate-limit` (general, auth, and extension limiters), `256kb` JSON body limits, `Zod` input validation, `bcryptjs` salted password hashing (`select: false`), JWT authentication, credential masking in `sanitizeUrlSummary` (`user:pass@`), and CSV formula-injection escaping (`=`, `+`, `-`, `@`) on report exports.

### 11. What real-world integration bug did you uncover during Stage 7 End-to-End testing?
- When testing Backend → Flask ML communication on Windows with an active `http_proxy` environment variable, `axios` routed internal `127.0.0.1:5001` loopback calls through the HTTP proxy, causing `HTTP 400` failures. Adding `proxy: false` to `axios.create` in `backend/src/services/mlClient.js` ensured direct loopback communication regardless of host proxy settings.

### 12. How do you prevent train-test data leakage during model training?
- For `urls.csv`, we strip whitespace and call `drop_duplicates(subset=["URL"])`, then perform `train_test_split` **before** extracting benign hostnames for root-domain calibration (and explicitly exclude `test_hosts` from training roots and `train_hosts` from test roots).
- For `emails.csv`, we drop `Unnamed: 0`, nulls, blank rows, and `"empty"` placeholders, clean the text, and deduplicate on `cleaned_text` before stratified splitting.

### 13. Why is MongoDB a good fit for PhishGuard AI's `Scan` records?
- While `User` records are structured, `Scan` documents store heterogeneous explainability payloads (`shap_explanation` with `extractedFeatures` & `topFactors` for URLs vs. `lime_explanation` with `topTokens` & `heuristics` for Emails). MongoDB's flexible document schema (`Mixed` for `explanation`) alongside indexed relational fields (`userId`, `createdAt`, `riskLevel`) supports both fast dashboard aggregations (`$group`, `$unwind`) and rich nested XAI storage.

### 14. How did you handle Express 5 and Mongoose 9 breaking changes?
- In Mongoose 9, `async` pre-save middleware resolves via Promises rather than a `next()` callback (removing `next` fixed `User.js` password hashing).
- In Express 5, `req.query` is a read-only getter, so our Zod query validator stores parsed query parameters on `req.validatedQuery` instead of mutating `req.query`.

### 15. How would you scale PhishGuard AI for production deployment?
- Run Flask ML behind a multi-worker WSGI server (`gunicorn`/`waitress`), add Redis caching in front of `/predict/url` to avoid recomputing SHAP for repeated URLs, offload heavy batch scans to a message queue, deploy behind an HTTPS reverse proxy (Nginx) with managed MongoDB Atlas, and restrict `CORS` / `manifest.json` `host_permissions` to the production domain.
