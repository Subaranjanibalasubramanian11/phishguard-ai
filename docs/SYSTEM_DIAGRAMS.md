# PhishGuard AI — System & Data-Flow Diagrams

This document provides clean Mermaid diagrams illustrating the architecture, multi-channel scanning sequence, risk scoring logic, and MongoDB database schema of **PhishGuard AI**.

---

## 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph ClientLayer["Client Channels"]
        WebUI["React + Vite Dashboard (localhost:5173)"]
        Ext["Chrome Extension MV3 (Popup & Content Script)"]
    end

    subgraph BackendLayer["Node.js + Express API (localhost:5000)"]
        Security["Helmet, CORS, Rate Limiter, Zod, JWT Auth"]
        Controllers["Auth, Scans, Extension & Analytics Controllers"]
        RiskEngine["Authoritative Risk Engine (0-100 Score & Recommendations)"]
        MLClient["ML Client (Axios, proxy: false, X-API-Key)"]
    end

    subgraph DataLayer["Persistence"]
        Mongo["MongoDB (phishguard_ai: Users & Scans)"]
    end

    subgraph MLLayer["Python + Flask ML & XAI Service (127.0.0.1:5001)"]
        APIKey["X-API-Key Constant-Time Guard"]
        URLPipe["URL Feature Extractor (16 Lexical Features) + Random Forest"]
        EmailPipe["Email Cleaner + TF-IDF + Logistic Regression + Heuristics"]
        SHAP["SHAP TreeExplainer"]
        LIME["LIME TextExplainer"]
    end

    WebUI -->|"REST / Bearer JWT"| Security
    Ext -->|"POST /api/v1/extension/check-url"| Security
    Security --> Controllers
    Controllers -->|"Read / Write"| Mongo
    Controllers --> MLClient
    MLClient -->|"POST /predict/url or /predict/email"| APIKey
    APIKey --> URLPipe
    APIKey --> EmailPipe
    URLPipe --> SHAP
    EmailPipe --> LIME
    SHAP -->|"Probability + Factors"| RiskEngine
    LIME -->|"Probability + Weights + Heuristics"| RiskEngine
    RiskEngine -->|"Score, Severity, Indicators, Actions"| Controllers
```

---

## 2. Multi-Channel URL & Email Scanning Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Analyst / Browser User
    participant Client as React Dashboard / Chrome Extension
    participant Backend as Express Backend (5000)
    participant ML as Flask ML Service (5001)
    participant XAI as SHAP / LIME Explainer
    participant DB as MongoDB (27017)

    User->>Client: Submit URL or Email (or visit webpage)
    Client->>Backend: POST /api/v1/scans/url (or /scans/email or /extension/check-url)
    Backend->>Backend: Validate payload (Zod) & verify JWT (or Demo fallback)
    Backend->>ML: POST /predict/url or /predict/email (Header: X-API-Key)
    ML->>ML: Verify X-API-Key & extract static lexical/text features (no HTTP fetch)
    ML->>XAI: Run Random Forest + SHAP (URL) or LogReg + LIME + Heuristics (Email)
    XAI-->>ML: Return phishing_probability + human-readable feature/token weights
    ML-->>Backend: JSON prediction + XAI explanation
    Backend->>Backend: Risk Engine computes 0-100 riskScore, riskLevel & recommendations
    Backend->>DB: Save Scan document (sanitized targetSummary, mlProbability, riskScore)
    DB-->>Backend: Saved Scan ID (_id)
    Backend-->>Client: Return scan result, scanId, topIndicators & explanations
    Client-->>User: Render Risk Gauge, SHAP/LIME Charts & Dashboard Report Link
```

---

## 3. Authoritative 0–100 Risk Scoring Flow

```mermaid
flowchart TD
    Start["ML Service Output (phishing_probability 0.0 - 1.0)"] --> Base["Base Score = round(mlProbability * 80)"]
    Base --> Channel{"Scan Channel?"}

    Channel -->|"URL"| URLChecks["Add URL Heuristic Bonuses: IP (+25), '@' (+20), Punycode (+18), Shortener (+12), Risky TLD (+10), Keywords (+5/+10), Unencrypted HTTP (+5)"]
    Channel -->|"Email"| EmailChecks["Add Email Heuristic Bonuses: Sender/Reply-To Mismatch (+20), Suspicious URLs (+15), Urgency (+5/+10), Verification (+8), Banking (+7)"]

    URLChecks --> Clamp["Clamp Total Risk Score: min(100, max(0, Base + Bonus))"]
    EmailChecks --> Clamp

    Clamp --> Threshold{"Classify Risk Severity"}
    Threshold -->|"0 - 24"| Low["Low Risk"]
    Threshold -->|"25 - 49"| Medium["Medium Risk"]
    Threshold -->|"50 - 74"| High["High Risk"]
    Threshold -->|"75 - 100"| Critical["Critical Risk"]

    Low --> Output["Generate Cautious Risk Summary & Tailored Recommendations"]
    Medium --> Output
    High --> Output
    Critical --> Output
```

---

## 4. MongoDB Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ SCANS : "owns / initiates"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "bcryptjs hashed (select: false)"
        string role "user | demo"
        date createdAt
        date updatedAt
    }

    SCANS {
        ObjectId _id PK
        ObjectId userId FK
        string channel "web_url | web_email | extension_url"
        string scanType "url | email"
        string targetSummary "sanitized URL or email subject"
        object senderInfo "senderDomain, replyToDomain"
        string prediction "Legitimate | Phishing"
        number mlProbability "0.0 - 1.0"
        number riskScore "0 - 100"
        string riskLevel "Low | Medium | High | Critical"
        array topIndicators
        object explanation "SHAP or LIME structured data"
        array recommendations
        date createdAt
        date updatedAt
    }
```
