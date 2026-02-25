# UHPC-ML Platform — ML Engine & End-to-End Integration

**Audience:** backend/ML engineers and frontend devs building on the UHPC-ML platform.

**Scope:** This document explains every constant and function in `platform/backend/ml_engine.py`, shows how it integrates with FastAPI and the Next.js frontend, details formulas and data flow, and lists resources, run steps, and validation checks. Screenshots of the live UI are referenced for context.

> Screenshot files are expected (not committed here) at absolute paths required by the Codex app:
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-login.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-signup.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-dashboard.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-predict.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-sensitivity.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-impact.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-model.png`
> - `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-history.png`

---

## 1) Cover & Purpose
- Provide a line-by-line explanation of `ml_engine.py`.
- Show how FastAPI routes in `main.py` call these functions and how the Next.js frontend uses them.
- Summarize formulas (prediction CI, sensitivity, optimizer, impact compensation).
- Give reproducible run, retrain, and validation steps.

## 2) System Topology

```mermaid
flowchart LR
  FE[Next.js Frontend
  (app pages + api.ts)] -->|HTTP JSON
  | BE[FastAPI (main.py)
  auth + routes]
  BE -->|calls|
  MLE[ml_engine.py
  (model + analytics)]
  MLE -->|read/write| TMP[/tmp cache
  model/meta]
  BE --> DB[(SQLite /tmp/uhpc_platform.db)
  predictions]
  MLE --> DATA[data/csv/uhpc_v2_clean.csv]
```

## 3) Resources & Prereqs
- **Python:** 3.10+ (backend). Install deps: `pip install -r platform/backend/requirements.txt`.
- **Node:** 18+ (frontend). Install deps: `cd platform/nextjs-frontend && npm install`.
- **Dataset:** `data/csv/uhpc_v2_clean.csv` (cleaned, ≈2188 rows).
- **Model cache:** `/tmp/uhpc_platform_model.pkl`; **metadata:** `/tmp/model_meta.json` (created on first start or retrain).
- **Database:** SQLite at `/tmp/uhpc_platform.db` (created at startup if absent).
- **Run scripts:** `platform/run_backend.sh`, `platform/run_frontend.sh`.
- **Environment:** `NEXT_PUBLIC_API_URL` (optional; defaults to `http://localhost:8000`).

## 4) Feature / Schema Reference
| API key | CSV column | Unit | Category |
|---|---|---|---|
| cement_amount | Cement Amount  (kg/m³) | kg/m³ | Binders |
| cement_grade | Cement Grade (Mpa) | MPa | Binders |
| silica_fume | Silica Fume (kg/m³) | kg/m³ | Binders |
| fly_ash | Flayash Amount   (kg/m³) | kg/m³ | Binders |
| limestone_powder | Limestone Powder  (kg/m3) | kg/m³ | Binders |
| quartz_powder | Quartzpowder (kg/m3) | kg/m³ | Binders |
| glass_powder | Glass powder (kg/m3) | kg/m³ | Binders |
| rice_husk_ash | Rice husk ash (kg/m3) | kg/m³ | Binders |
| metakaolin | Metakaolin (kg/m³) | kg/m³ | Binders |
| ggbfs | GGBFS  (kg/m³) | kg/m³ | Binders |
| slag | Slag Amount   (kg/m³) | kg/m³ | Binders |
| nano_caco3 | Nano-CaCO3 (kg/m3) | kg/m³ | Nano Materials |
| nano_al2o3 | Nano-Al2O3 (kg/m3) | kg/m³ | Nano Materials |
| nano_tio2 | Nano-TiO2 (kg/m3) | kg/m³ | Nano Materials |
| nano_silica | Nano Silica (kg/m3) | kg/m³ | Nano Materials |
| filler | Filler (kg/m³) | kg/m³ | Aggregate |
| aggregate_amount | Amount  (kg/m³) | kg/m³ | Aggregate |
| aggregate_max_size | Max Size (mm) | mm | Aggregate |
| fiber_amount | Amount / Quantity of Fiber  | kg/m³ | Fiber |
| fiber_length | Length (mm) | mm | Fiber |
| fiber_diameter | Diameter (mm) | mm | Fiber |
| fiber_youngs_modulus | Nominal Young’s modulus, Gpa | GPa | Fiber |
| water_amount | Amount  (kg/m³).1 | kg/m³ | Mix Fluids |
| sp_amount | Amount  (kg/m³).2 | kg/m³ | Mix Fluids |
| porosity | Porosity  | % | Physical |

Other constants:
- `LEAKAGE_COLS`: [3-Day, 7-Day, 28-Day, 90-Day, Elastic Modulus (Gpa), Split Tensile Strength (Mpa), Direct Tensile Strength (Mpa), Tensile Strength (MPa)] — always dropped to prevent leakage.
- `TARGET_COL`: `Peak Strength (MPa)`.

## 5) Function-by-Function Walkthrough (`ml_engine.py`)

**Imports / warnings**
- Suppress warnings to keep logs clean. Depend on numpy/pandas/scikit-learn/scipy/joblib for data, model, optimization.

**Path constants**
- `BASE_DIR`: repo root (`UHPC-ML/`).
- `DATA_CSV`: path to cleaned dataset.
- `MODEL_PATH`, `META_PATH`: cached model + metrics in `/tmp` to speed startup.

**Feature mappings**
- `FEATURES`: ordered API→CSV pairs; defines column ordering for model inputs.
- `FEATURE_META`: labels, units, categories for UI and docs.
- Mapping helpers: `API_KEY_TO_CSV`, `CSV_TO_API_KEY`, `CSV_COLUMNS` simplify conversions.

**Leakage / target constants**
- `LEAKAGE_COLS` removed during load to avoid inflating metrics; `TARGET_COL` is the prediction target.

**Global state**
- `_model`: RandomForestRegressor instance after load/train.
- `_feature_stats`: per-feature stats dict for defaults and ranges.
- `_model_metrics`: R²/MAE/RMSE + CV stats.
- `_feature_importance`: feature importance scores for UI charts.

**Dataset loading**
- `_load_dataset()`
  - Read `DATA_CSV` with pandas.
  - Drop rows missing target.
  - Remove leakage + unnamed columns.
  - Keep only curated `CSV_COLUMNS` to align with API schema.
  - Returns `X` (features) and `y` (target).

**Stats computation**
- `_compute_feature_stats(X)`
  - For each column: min, max, mean, median, std, 5th/95th percentiles.
  - Keys use API names via `CSV_TO_API_KEY` for direct reuse in responses and UI ranges.

**Training**
- `_train_model(X, y)`
  - Split 80/20 with seed 42.
  - Train `RandomForestRegressor(n_estimators=150, min_samples_leaf=3, max_features="sqrt", n_jobs=-1, random_state=42)`.
  - Compute metrics: R², MAE, RMSE on test; 3-fold CV R² mean/std.
  - Build importance dict keyed by API feature names from `feature_importances_`.

**Initialization / caching**
- `initialize_model(force_retrain: bool = False)`
  - Always loads data and stats first.
  - If cache files exist and `force_retrain` is False, load model + meta from `/tmp`.
  - Else retrain via `_train_model`, then persist to `/tmp` (joblib + JSON).
  - Called on FastAPI startup in `main.py` lifespan hook.

**Default filling**
- `_fill_defaults(partial)`
  - For any missing API key, inserts dataset median.
  - Guarantees downstream functions can assume a complete feature vector.

**Array conversion**
- `_api_dict_to_array(features)`
  - Orders values following `FEATURES`; skips columns absent from `feature_names_in_` (robust if model trained on subset).
  - Returns 2D numpy array ready for model.

**Raw prediction**
- `_predict_raw(X_arr)`
  - Collects predictions from every tree; mean = central estimate.
  - Standard deviation of tree outputs → 95% CI using `mean ± 1.96*std` (lower bounded at 0).

**Public API helpers**
- `get_feature_metadata()` → merges meta + stats + importance for `/api/features`.
- `get_model_info()` → metrics + importance + feature_count for `/api/model-info`.
- `get_dataset_stats()` → raw stats for `/api/dataset-stats`.
- `predict(features)`
  - Fills defaults, converts to array, calls `_predict_raw`.
  - Assigns strength grade buckets: <20 Low, <30 Standard, <40 High Performance, <50 Very High Performance, else Peak Performance.
  - Used by `/api/predict`; optional persistence handled in `main.py` via `database.save_prediction`.
- `sensitivity_analysis(base_mix, vary_feature, n_points=40)`
  - Sweeps `vary_feature` from p5→p95; predicts mean/CI for each.
  - Computes local slope via finite difference: `(f(x+δ)-f(x-δ))/(2δ)` with δ=5% std (≥1e-6).
  - Returns curve, base value/prediction, slope, labels/units for UI charting.
- `what_if_optimizer(target_strength, base_mix, locked_features=None)`
  - Builds base vector and per-feature scales (std devs).
  - Free variables exclude locked features.
  - Objective: minimize Σ(Δ_i²) where Δ_i are fractional changes (scaled by stds).
  - Constraint: `model(x+Δ) - target_strength ≥ 0` evaluated via current `_model`.
  - Solver: `scipy.optimize.minimize` (SLSQP) with bounds [-3σ, +5σ].
  - Returns optimized mix, predicted strength, sorted change deltas, success flag.
- `component_impact(base_mix, changed_feature, new_value)`
  - Predicts base vs modified mix; computes strength delta and % delta.
  - For other features, estimates sensitivity via central difference (±5% std).
  - Recommended adjustments: `required_change = -strength_delta / slope_j`; filtered for meaningful magnitude; sorted by |slope|, top 8 returned.

## 6) Backend Integration (FastAPI `main.py`)
- Startup lifespan calls `ml.initialize_model()`.
- JWT auth (`auth.py`) applied via dependency; all ML routes require token except `/health`.
- Route mapping:
  - `/api/features` → `ml.get_feature_metadata`
  - `/api/model-info` → `ml.get_model_info`
  - `/api/dataset-stats` → `ml.get_dataset_stats`
  - `/api/predict` → `ml.predict` (+ optional `save_prediction`)
  - `/api/sensitivity` → `ml.sensitivity_analysis`
  - `/api/optimize` → `ml.what_if_optimizer`
  - `/api/impact` → `ml.component_impact`
  - `/api/history` → `database.get_user_predictions`

## 7) Frontend Integration (`nextjs-frontend/lib/api.ts`)
- `mlApi.predict`, `sensitivity`, `optimize`, `impact`, `modelInfo`, `features`, `history` mirror the backend routes with typed responses.
- Feature metadata powers slider ranges and grouped tabs (Binders/Nano Materials/etc.).
- Prediction results show MPa, CI, and grade badge; optimizer & impact responses populate side panels; history uses saved predictions.

## 8) Formulas & Methods (for reference)
- **Ensemble CI:** `mean = avg(tree_preds)`, `std = sd(tree_preds)`, `CI = [max(0, mean - 1.96*std), mean + 1.96*std]`.
- **Sensitivity slope:** `(f(x+δ) - f(x-δ)) / (2δ)`, `δ = max(0.05*std_feature, 1e-6)`.
- **Optimizer objective:** minimize `Σ(Δ_i²)` over free features, Δ_i scaled by feature std; constraint `f(x+Δ) ≥ target_strength`; bounds `Δ_i ∈ [-3σ, +5σ]`.
- **Impact compensation:** `required_change_j = -strength_delta / slope_j`; suggested value = `current + required_change` (clipped at 0).

## 9) Operational Runbook
- **Backend (dev):** `bash platform/run_backend.sh` → FastAPI on `http://localhost:8000` (reload); model cache created if absent.
- **Frontend (dev):** `cd platform/nextjs-frontend && npm install && npm run dev` → `http://localhost:3000`.
- **Force retrain:** delete `/tmp/uhpc_platform_model.pkl` and `/tmp/model_meta.json` or call `initialize_model(force_retrain=True)` from a Python shell.
- **Clear DB/history:** remove `/tmp/uhpc_platform.db` (recreated empty on next start).
- **Env override:** set `NEXT_PUBLIC_API_URL` for the frontend if backend not on localhost:8000.

## 10) Testing & Validation
- `/health` returns `{"status":"ok","model_loaded":true}` after startup.
- `/api/features` returns 25 features with stats/importance.
- `/api/predict` with partial dict should succeed (medians fill missing fields) and return grade + CI.
- `/api/optimize` with target > base should set `success=true` and non-empty `changes`.
- `/api/impact` with a modified feature should return non-empty `recommendations` and strength deltas.
- `/api/history` shows recent predictions after invoking `/api/predict` with `save=true`.

## 11) Version & Change Log
- Current model: RandomForestRegressor, 150 trees, `min_samples_leaf=3`, `max_features="sqrt"`, seed 42.
- Current metrics (from cached meta if loaded): see `/api/model-info` — displayed in Model Analytics UI (R², MAE, RMSE, CV mean/std).
- Update this section when hyperparameters, dataset, or leakage handling changes.

## 12) Embedded UI Gallery (absolute paths)

| Screen | Path |
|---|---|
| Login | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-login.png` |
| Signup | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-signup.png` |
| Dashboard | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-dashboard.png` |
| Predict | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-predict.png` |
| Sensitivity | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-sensitivity.png` |
| Impact | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-impact.png` |
| Model Analytics | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-model.png` |
| History | `/Users/omkumarsolanki/WorkSpace/Corol/UHPC-ML/platform/backend/docs/img/ui-history.png` |

> Once the PNGs are placed at these locations, render the doc to view the embedded gallery.

## 13) Request/Response Examples (curl)

Predict (partial payload ok; missing features filled with medians):
```bash
curl -X POST http://localhost:8000/api/predict \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"features": {"cement_amount": 800, "fiber_amount": 160}, "save": true, "label": "trial"}'
```

Sensitivity:
```bash
curl -X POST http://localhost:8000/api/sensitivity \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"base_mix": {"cement_amount": 800}, "vary_feature": "silica_fume", "n_points": 40}'
```

Optimizer:
```bash
curl -X POST http://localhost:8000/api/optimize \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"target_strength": 45, "base_mix": {"cement_amount": 800, "fiber_amount": 160}, "locked_features": ["water_amount"]}'
```

Impact:
```bash
curl -X POST http://localhost:8000/api/impact \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"base_mix": {"cement_amount": 828, "fiber_amount": 156}, "changed_feature": "cement_amount", "new_value": 727}'
```

History:
```bash
curl -H "Authorization: Bearer <token>" http://localhost:8000/api/history
```

---

This document should remain accurate as long as `ml_engine.py`, `main.py`, and `api.ts` stay in sync. Update the Feature table and formulas if the schema or model changes.
