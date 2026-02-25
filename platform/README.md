# UHPC-ML Platform

A full-stack ML platform for predicting **Ultra-High Performance Concrete (UHPC) Peak Compressive Strength**.

## Architecture

```
platform/
├── backend/
│   ├── main.py           FastAPI server — all REST endpoints
│   ├── auth.py           JWT token creation & validation
│   ├── database.py       SQLite — users & prediction history
│   ├── ml_engine.py      ML pipeline: predict, sensitivity, optimizer, impact
│   └── requirements.txt
├── nextjs-frontend/      Next.js 16 + TypeScript + Tailwind CSS frontend
│   ├── app/              App Router pages
│   ├── components/       Reusable UI components
│   ├── contexts/         Auth & Toast contexts
│   └── lib/              API client & constants
├── run_backend.sh        Launch FastAPI backend
├── run_frontend.sh       Launch Next.js dev server
└── README.md
```

## Quick Start

**Terminal 1 — Backend:**
```bash
bash platform/run_backend.sh
```
API available at http://localhost:8000
Interactive docs at http://localhost:8000/docs

**Terminal 2 — Frontend (first run):**
```bash
cd platform/nextjs-frontend
npm install        # installs deps for your platform (required on first run)
npm run dev
```
Frontend available at http://localhost:3000

> **Note:** Always run `npm install` locally on your machine. Do not reuse `node_modules` from another OS — native packages like `lightningcss` are platform-specific.

---

## Features

| Feature | Description |
|---|---|
| **Login / Register** | JWT-secured user accounts |
| **Predict Strength** | Input 25 mix-design parameters → predicted MPa + 95% CI |
| **Sensitivity Analysis** | Vary one ingredient across its full range — live strength curve |
| **What-If Optimizer** | Set a target MPa → optimizer finds minimal mix adjustments |
| **Component Impact Analyzer** | Change one component → strength delta + compensation recommendations |
| **Model Analytics** | R², MAE, RMSE, cross-validation scores, feature importance chart |
| **Prediction History** | Full log of every prediction per user |

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register new account |
| POST | `/auth/login` | Login → JWT token |
| GET | `/auth/me` | Current user |
| GET | `/api/features` | Feature metadata, ranges, defaults |
| GET | `/api/model-info` | Metrics & importance |
| POST | `/api/predict` | Predict strength |
| POST | `/api/sensitivity` | Sensitivity curve |
| POST | `/api/optimize` | What-if optimizer |
| POST | `/api/impact` | Component impact analysis |
| GET | `/api/history` | User prediction history |

---

## ML Pipeline

- **Model**: RandomForestRegressor (150 trees, sqrt features, min_samples_leaf=3)
- **Training split**: 80% train / 20% test (seed=42), 3-fold CV
- **Features**: 25 mix-design inputs (binders, nano materials, aggregate, fiber, fluids, physical)
- **Target**: Peak Compressive Strength (MPa) — dataset range: 3–64 MPa
- **Leakage prevention**: 3/7/28/90-day strengths and correlated mechanical outputs removed
- **Confidence intervals**: std of individual tree predictions × 1.96 (95% CI)

### Strength Grades

| Grade | Range |
|---|---|
| Low Strength | < 20 MPa |
| Standard | 20–30 MPa |
| High Performance | 30–40 MPa |
| Very High Performance | 40–50 MPa |
| Peak Performance | ≥ 50 MPa |

---

## Component Impact Formula

For a change Δx to feature i:
1. New prediction = f(base_mix with x_i changed)
2. Strength delta = new_pred − base_pred
3. For each other feature j: sensitivity_j = ∂f/∂x_j (finite differences)
4. Required adjustment = −strength_delta / sensitivity_j
5. Ranked by |sensitivity| → top 8 recommendations shown
