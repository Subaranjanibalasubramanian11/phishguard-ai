# PhishGuard AI — Model Evaluation Report

**Evaluated On:** 2026-12-07  
**Environment:** Python 3.13.5 (`ml-service/.venv`), scikit-learn 1.9.1, SHAP 0.54.1, LIME 0.2.0.1

---

## 1. URL Phishing Detection Model (`url_model.joblib`)

### Dataset & Cleaning (`ml-service/data/urls.csv`)
- **Raw dataset shape:** `549,346` rows × `2` columns (`URL`, `Label`)
- **Missing values:** `0`
- **Duplicates removed:** `42,154` (after whitespace stripping and deduplicating on `URL`)
- **Clean unique URLs:** `507,192` (`good`: `392,897`, `bad`: `114,295`)
- **Balanced stratified sample for local training:** `80,000` rows (`40,000` `good` + `40,000` `bad`, `random_state=42`)
- **Root-Domain & Scheme Calibration (Stage 7 — NO Hardcoded Whitelists):**
  - *Root-cause identified:* In `urls.csv`, only `5` of `40,000` `good` URLs had `path_length == 0` (versus `838` `bad` URLs), and `0` `good` URLs had `https://` prefixes, causing clean apex domains (e.g., `google.com`, `wikipedia.org`) to trigger false positives.
  - *Fix:* Split `80/20` (`64,000` / `16,000`) **first** to prevent host leakage, then added `10,000` clean root/apex URLs (both no-slash and trailing-slash `www.`/apex formats) extracted solely from training-split benign hosts (across `.com`, `.org`, `.edu`, `.gov`, `.in`, `.net`, etc.) plus a realistic `https://` scheme mix across both classes (`74,000` total training rows).
- **Algorithm:** `RandomForestClassifier(n_estimators=180, max_depth=22, min_samples_split=5, min_samples_leaf=2, class_weight="balanced", random_state=42)`
- **Features (16 static lexical & structural features — no live HTTP requests):**
  `url_length`, `domain_length`, `dot_count`, `subdomain_count`, `hyphen_count`, `special_char_count`, `has_ip_address`, `uses_https`, `suspicious_keyword_count`, `is_shortener`, `has_punycode`, `has_suspicious_tld`, `has_at_symbol`, `digit_ratio`, `path_length`, `query_param_count`

### Calibrated Test Set Metrics
| Evaluation Split | Test Size | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Original Held-Out Test** | `16,000` | `0.8343` | `0.7995` | `0.8925` | `0.8434` | `0.9309` |
| **Calibrated Held-Out Test (+2,000 clean roots)** | `18,000` | `0.8519` | `0.7981` | `0.8925` | `0.8427` | `0.9436` |

**Confusion Matrix (Calibrated Test `n = 18,000`, rows = actual [Safe, Phishing]):**
```text
[[8194, 1806],
 [ 860, 7140]]
```
- True Negatives: `8,194` | False Positives: `1,806` | False Negatives: `860` | True Positives: `7,140`

### Top Feature Importances (Calibrated Random Forest)
1. `path_length`: `0.1725`
2. `suspicious_keyword_count`: `0.1603`
3. `digit_ratio`: `0.1176`
4. `url_length`: `0.1098`
5. `dot_count`: `0.0965`
6. `domain_length`: `0.0777`
7. `hyphen_count`: `0.0723`
8. `special_char_count`: `0.0609`
9. `has_suspicious_tld`: `0.0446`
10. `uses_https`: `0.0364`

### Explainability (`src/explainer.py` — `URLShapExplainer`)
- Uses `shap.TreeExplainer` to compute exact per-feature SHAP contributions for the phishing class and converts them into plain-English risk reasons (both risk-increasing and risk-decreasing factors).

---

## 2. Email Phishing Detection Model (`email_model.joblib`)

### Dataset & Cleaning (`ml-service/data/emails.csv`)
- **Raw dataset shape:** `18,650` rows × `3` columns (`Unnamed: 0`, `Email Text`, `Email Type`)
- **Cleaning steps:**
  - Dropped `Unnamed: 0` index column
  - Removed `16` null entries, `3` blank entries, and `533` placeholder `"empty"` rows
  - Normalized text via `clean_email_text()` and deduplicated on cleaned text to prevent train-test leakage
- **Clean unique emails:** `17,502` (`Safe Email`: `10,976`, `Phishing Email`: `6,526`)
- **Train / Test split:** `80% / 20%` stratified (`14,001` train / `3,501` test)

### Model & Heuristics (`src/email_features.py`, `src/train_email_model.py`)
- **Pipeline:** `TfidfVectorizer(max_features=20000, ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words="english")` + `LogisticRegression(max_iter=1000, C=2.0, class_weight="balanced", random_state=42)`
- **Structural & Header Heuristics (`extract_email_heuristics`):**
  - Embedded URL & suspicious embedded URL counter (reuses static URL feature rules)
  - Urgency, verification, and banking/financial keyword detectors
  - Sender vs. `Reply-To` domain mismatch check

### Test Set Metrics (`n = 3,501`)
| Metric | Score |
| :--- | :--- |
| **Accuracy** | `0.9849` (98.49%) |
| **Precision** | `0.9757` (97.57%) |
| **Recall** | `0.9839` (98.39%) |
| **F1-Score** | `0.9798` (97.98%) |
| **ROC-AUC** | `0.9980` |

**Confusion Matrix** (`rows = actual [Safe, Phishing]`, `cols = predicted [Safe, Phishing]`):
```text
[[2164,   32],
 [  21, 1284]]
```
- True Negatives: `2,164`
- False Positives: `32`
- False Negatives: `21`
- True Positives: `1,284`

### Explainability (`src/explainer.py` — `EmailLimeExplainer`)
- Uses `lime.lime_text.LimeTextExplainer` to highlight the top words/tokens pushing an email toward phishing or safe, paired with the structural/header heuristic flags.
