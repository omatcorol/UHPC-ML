"""
ml_engine.py — Core ML pipeline for UHPC Peak Strength Platform

Features:
  • Retrain / load a RandomForestRegressor from the cleaned CSV
  • Predict peak strength with 95% confidence interval (tree-std method)
  • Sensitivity analysis: vary one ingredient, return strength curve
  • What-If Optimizer: given a target strength, find optimal mix adjustments
  • Component Impact: change one component → strength delta + recommendations
"""
import os
import json
import warnings
import numpy as np
import pandas as pd
import joblib
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error
from scipy.optimize import minimize, differential_evolution

warnings.filterwarnings("ignore")

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR   = Path(__file__).parent.parent.parent          # UHPC-ML/
DATA_CSV   = BASE_DIR / "data" / "csv" / "uhpc_v2_clean.csv"
MODEL_PATH = Path("/tmp") / "uhpc_platform_model.pkl"
META_PATH  = Path("/tmp") / "model_meta.json"

# ── Feature definitions ───────────────────────────────────────────────────────
# (api_key, csv_column_name)
FEATURES: List[Tuple[str, str]] = [
    ("cement_amount",        "Cement Amount  (kg/m³)"),
    ("cement_grade",         "Cement Grade (Mpa)"),
    ("silica_fume",          "Silica Fume (kg/m³)"),
    ("fly_ash",              "Flayash Amount   (kg/m³)"),
    ("limestone_powder",     "Limestone Powder  (kg/m3)"),
    ("quartz_powder",        "Quartzpowder (kg/m3)"),
    ("glass_powder",         "Glass powder (kg/m3)"),
    ("rice_husk_ash",        "Rice husk ash (kg/m3)"),
    ("metakaolin",           "Metakaolin (kg/m³)"),
    ("ggbfs",                "GGBFS  (kg/m³)"),
    ("slag",                 "Slag Amount   (kg/m³)"),
    ("nano_caco3",           "Nano-CaCO3 (kg/m3)"),
    ("nano_al2o3",           "Nano-Al2O3 (kg/m3)"),
    ("nano_tio2",            "Nano-TiO2 (kg/m3)"),
    ("nano_silica",          "Nano Silica (kg/m3)"),
    ("filler",               "Filler (kg/m³)"),
    ("aggregate_amount",     "Amount  (kg/m³)"),
    ("aggregate_max_size",   "Max Size (mm)"),
    ("fiber_amount",         "Amount / Quantity of Fiber "),
    ("fiber_length",         "Length (mm)"),
    ("fiber_diameter",       "Diameter (mm)"),
    ("fiber_youngs_modulus", "Nominal Young\u2019s modulus, Gpa"),
    ("water_amount",         "Amount  (kg/m³).1"),
    ("sp_amount",            "Amount  (kg/m³).2"),
    ("porosity",             "Porosity "),
]

FEATURE_META: Dict[str, dict] = {
    "cement_amount":        {"label": "Cement Amount",         "unit": "kg/m³",  "category": "Binders"},
    "cement_grade":         {"label": "Cement Grade",          "unit": "MPa",    "category": "Binders"},
    "silica_fume":          {"label": "Silica Fume",           "unit": "kg/m³",  "category": "Binders"},
    "fly_ash":              {"label": "Fly Ash",               "unit": "kg/m³",  "category": "Binders"},
    "limestone_powder":     {"label": "Limestone Powder",      "unit": "kg/m³",  "category": "Binders"},
    "quartz_powder":        {"label": "Quartz Powder",         "unit": "kg/m³",  "category": "Binders"},
    "glass_powder":         {"label": "Glass Powder",          "unit": "kg/m³",  "category": "Binders"},
    "rice_husk_ash":        {"label": "Rice Husk Ash",         "unit": "kg/m³",  "category": "Binders"},
    "metakaolin":           {"label": "Metakaolin",            "unit": "kg/m³",  "category": "Binders"},
    "ggbfs":                {"label": "GGBFS",                 "unit": "kg/m³",  "category": "Binders"},
    "slag":                 {"label": "Slag",                  "unit": "kg/m³",  "category": "Binders"},
    "nano_caco3":           {"label": "Nano-CaCO3",            "unit": "kg/m³",  "category": "Nano Materials"},
    "nano_al2o3":           {"label": "Nano-Al2O3",            "unit": "kg/m³",  "category": "Nano Materials"},
    "nano_tio2":            {"label": "Nano-TiO2",             "unit": "kg/m³",  "category": "Nano Materials"},
    "nano_silica":          {"label": "Nano Silica",           "unit": "kg/m³",  "category": "Nano Materials"},
    "filler":               {"label": "Filler",                "unit": "kg/m³",  "category": "Aggregate"},
    "aggregate_amount":     {"label": "Aggregate Amount",      "unit": "kg/m³",  "category": "Aggregate"},
    "aggregate_max_size":   {"label": "Max Aggregate Size",    "unit": "mm",     "category": "Aggregate"},
    "fiber_amount":         {"label": "Fiber Amount",          "unit": "kg/m³",  "category": "Fiber"},
    "fiber_length":         {"label": "Fiber Length",          "unit": "mm",     "category": "Fiber"},
    "fiber_diameter":       {"label": "Fiber Diameter",        "unit": "mm",     "category": "Fiber"},
    "fiber_youngs_modulus": {"label": "Fiber Young's Modulus", "unit": "GPa",    "category": "Fiber"},
    "water_amount":         {"label": "Water Amount",          "unit": "kg/m³",  "category": "Mix Fluids"},
    "sp_amount":            {"label": "Superplasticizer",      "unit": "kg/m³",  "category": "Mix Fluids"},
    "porosity":             {"label": "Porosity",              "unit": "%",      "category": "Physical"},
}

API_KEY_TO_CSV = {k: v for k, v in FEATURES}
CSV_TO_API_KEY = {v: k for k, v in FEATURES}
CSV_COLUMNS    = [v for _, v in FEATURES]

LEAKAGE_COLS = [
    "3-Day", "7-Day", "28-Day", "90-Day",
    "Elastic Modulus (Gpa)", "Split Tensile Strength (Mpa)",
    "Direct Tensile Strength (Mpa)", "Tensile Strength (MPa)",
]
TARGET_COL = "Peak Strength (MPa)"

# ── Global model state ────────────────────────────────────────────────────────
_model: Optional[RandomForestRegressor] = None
_feature_stats: Optional[Dict] = None
_model_metrics: Optional[Dict] = None
_feature_importance: Optional[Dict] = None


# ── Dataset loading ───────────────────────────────────────────────────────────
def _load_dataset() -> Tuple[pd.DataFrame, pd.Series]:
    df = pd.read_csv(DATA_CSV)
    df = df.dropna(subset=[TARGET_COL])
    # Drop leakage and unnamed columns
    drop_cols = LEAKAGE_COLS + [c for c in df.columns if c.startswith("Unnamed")]
    drop_cols = [c for c in drop_cols if c in df.columns]
    X = df.drop(columns=drop_cols + [TARGET_COL])
    # Keep only our defined feature columns
    X = X[[c for c in CSV_COLUMNS if c in X.columns]]
    y = df[TARGET_COL]
    return X, y


def _compute_feature_stats(X: pd.DataFrame) -> Dict:
    stats = {}
    for col in X.columns:
        api_key = CSV_TO_API_KEY.get(col, col)
        stats[api_key] = {
            "min":    float(X[col].min()),
            "max":    float(X[col].max()),
            "mean":   float(X[col].mean()),
            "median": float(X[col].median()),
            "std":    float(X[col].std()),
            "p5":     float(X[col].quantile(0.05)),
            "p95":    float(X[col].quantile(0.95)),
        }
    return stats


# ── Model training / loading ──────────────────────────────────────────────────
def _train_model(X: pd.DataFrame, y: pd.Series) -> Tuple[RandomForestRegressor, Dict, Dict]:
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )
    model = RandomForestRegressor(
        n_estimators=150,
        min_samples_leaf=3,
        max_features="sqrt",
        n_jobs=-1,
        random_state=42,
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    r2   = float(r2_score(y_test, y_pred))
    mae  = float(mean_absolute_error(y_test, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))

    cv_scores = cross_val_score(model, X, y, cv=3, scoring="r2", n_jobs=-1)

    metrics = {
        "r2":          round(r2, 4),
        "mae":         round(mae, 2),
        "rmse":        round(rmse, 2),
        "cv_r2_mean":  round(float(cv_scores.mean()), 4),
        "cv_r2_std":   round(float(cv_scores.std()), 4),
        "train_size":  int(len(X_train)),
        "test_size":   int(len(X_test)),
        "n_features":  int(X.shape[1]),
    }

    importance_pairs = sorted(
        zip(X.columns, model.feature_importances_),
        key=lambda x: x[1], reverse=True
    )
    importance = {
        CSV_TO_API_KEY.get(col, col): round(float(imp), 5)
        for col, imp in importance_pairs
    }

    return model, metrics, importance


def initialize_model(force_retrain: bool = False):
    """Load cached model or retrain from scratch."""
    global _model, _feature_stats, _model_metrics, _feature_importance

    X, y = _load_dataset()
    _feature_stats = _compute_feature_stats(X)

    if not force_retrain and MODEL_PATH.exists() and META_PATH.exists():
        try:
            _model = joblib.load(MODEL_PATH)
            with open(META_PATH) as f:
                meta = json.load(f)
            _model_metrics      = meta["metrics"]
            _feature_importance = meta["importance"]
            print(f"[ML] Loaded cached model  R²={_model_metrics['r2']}")
            return
        except Exception as e:
            print(f"[ML] Cache load failed ({e}), retraining …")

    print("[ML] Training model …")
    _model, _model_metrics, _feature_importance = _train_model(X, y)
    joblib.dump(_model, MODEL_PATH)
    with open(META_PATH, "w") as f:
        json.dump({"metrics": _model_metrics, "importance": _feature_importance}, f)
    print(f"[ML] Training done   R²={_model_metrics['r2']}  MAE={_model_metrics['mae']} MPa")


# ── Core prediction helper ────────────────────────────────────────────────────
def _api_dict_to_array(features: Dict[str, float]) -> np.ndarray:
    """Convert {api_key: value} dict → ordered numpy array."""
    row = []
    for api_key, csv_col in FEATURES:
        if csv_col not in [c for c in _model.feature_names_in_]:
            continue
        row.append(features.get(api_key, _feature_stats[api_key]["median"]))
    return np.array(row).reshape(1, -1)


def _fill_defaults(partial: Dict[str, float]) -> Dict[str, float]:
    """Fill missing features with dataset medians."""
    filled = {}
    for api_key, _ in FEATURES:
        filled[api_key] = partial.get(api_key, _feature_stats[api_key]["median"])
    return filled


def _predict_raw(X_arr: np.ndarray) -> Tuple[float, float, float]:
    """Return (mean, ci_low, ci_high) using tree-level predictions."""
    tree_preds = np.array([t.predict(X_arr)[0] for t in _model.estimators_])
    mean  = float(tree_preds.mean())
    std   = float(tree_preds.std())
    ci_lo = max(0.0, mean - 1.96 * std)
    ci_hi = mean + 1.96 * std
    return mean, ci_lo, ci_hi


# ── Public API ────────────────────────────────────────────────────────────────

def get_feature_metadata() -> Dict:
    """Return feature labels, units, categories and dataset ranges."""
    result = {}
    for api_key, _ in FEATURES:
        meta  = FEATURE_META.get(api_key, {})
        stats = _feature_stats.get(api_key, {})
        result[api_key] = {
            **meta,
            **stats,
            "importance": _feature_importance.get(api_key, 0.0),
        }
    return result


def get_model_info() -> Dict:
    return {
        "metrics":    _model_metrics,
        "importance": _feature_importance,
        "feature_count": len(_feature_importance),
    }


def get_dataset_stats() -> Dict:
    return _feature_stats


def predict(features: Dict[str, float]) -> Dict:
    """Predict peak strength with 95% CI."""
    filled = _fill_defaults(features)
    X_arr  = _api_dict_to_array(filled)
    mean, ci_lo, ci_hi = _predict_raw(X_arr)

    # Strength grade classification (based on dataset range 3–64 MPa)
    if mean < 20:
        grade = "Low Strength"
    elif mean < 30:
        grade = "Standard"
    elif mean < 40:
        grade = "High Performance"
    elif mean < 50:
        grade = "Very High Performance"
    else:
        grade = "Peak Performance"

    return {
        "predicted_strength": round(mean, 2),
        "confidence_low":     round(ci_lo, 2),
        "confidence_high":    round(ci_hi, 2),
        "grade":              grade,
    }


def sensitivity_analysis(
    base_mix: Dict[str, float],
    vary_feature: str,
    n_points: int = 40,
) -> Dict:
    """
    Vary `vary_feature` from its dataset min→max while holding others constant.
    Returns a list of {x, y, ci_low, ci_high} points plus the base prediction.
    """
    filled      = _fill_defaults(base_mix)
    stats       = _feature_stats[vary_feature]
    x_values    = np.linspace(stats["p5"], stats["p95"], n_points)
    curve       = []

    for x_val in x_values:
        test_mix           = filled.copy()
        test_mix[vary_feature] = float(x_val)
        X_arr              = _api_dict_to_array(test_mix)
        mean, lo, hi       = _predict_raw(X_arr)
        curve.append({
            "x":      round(float(x_val), 4),
            "y":      round(mean, 2),
            "ci_low": round(lo, 2),
            "ci_hi":  round(hi, 2),
        })

    base_val  = filled[vary_feature]
    base_arr  = _api_dict_to_array(filled)
    base_pred, _, _ = _predict_raw(base_arr)

    # Compute marginal sensitivity (slope at base point using finite diff)
    step  = max(stats["std"] * 0.05, 1e-6)
    mix_p = filled.copy(); mix_p[vary_feature] = base_val + step
    mix_m = filled.copy(); mix_m[vary_feature] = base_val - step
    slope = (_predict_raw(_api_dict_to_array(mix_p))[0] -
             _predict_raw(_api_dict_to_array(mix_m))[0]) / (2 * step)

    return {
        "curve":              curve,
        "base_value":         round(base_val, 4),
        "base_prediction":    round(base_pred, 2),
        "slope_mpa_per_unit": round(slope, 4),
        "feature_label":      FEATURE_META[vary_feature]["label"],
        "feature_unit":       FEATURE_META[vary_feature]["unit"],
    }


def what_if_optimizer(
    target_strength: float,
    base_mix: Dict[str, float],
    locked_features: Optional[List[str]] = None,
) -> Dict:
    """
    Given a target peak strength, find the smallest mix adjustments
    (L2-norm on fractional changes) that hit or exceed the target.
    Locked features are not adjusted.
    """
    filled   = _fill_defaults(base_mix)
    locked   = set(locked_features or [])
    free_keys = [k for k, _ in FEATURES if k not in locked]

    base_arr = np.array([filled[k] for k, _ in FEATURES])
    scales   = np.array([max(_feature_stats[k]["std"], 1e-6) for k, _ in FEATURES])

    # Index mapping for free variables
    free_idx = [i for i, (k, _) in enumerate(FEATURES) if k not in locked]

    def objective(delta_free):
        x = base_arr.copy()
        for i, idx in enumerate(free_idx):
            x[idx] = base_arr[idx] + delta_free[i] * scales[idx]
        x = np.clip(x, 0, None)
        return float(np.sum(delta_free ** 2))   # minimize change magnitude

    def constraint_strength(delta_free):
        x = base_arr.copy()
        for i, idx in enumerate(free_idx):
            x[idx] = base_arr[idx] + delta_free[i] * scales[idx]
        x = np.clip(x, 0, None)
        col_order = [API_KEY_TO_CSV[k] for k, _ in FEATURES]
        feat_names = list(_model.feature_names_in_)
        row = np.array([x[i] for i, (k, _) in enumerate(FEATURES)
                        if API_KEY_TO_CSV[k] in feat_names]).reshape(1, -1)
        pred = _model.predict(row)[0]
        return pred - target_strength   # ≥ 0

    x0 = np.zeros(len(free_idx))
    bounds = [(-3.0, 5.0)] * len(free_idx)  # max ±3 std devs

    result = minimize(
        objective, x0,
        method="SLSQP",
        bounds=bounds,
        constraints=[{"type": "ineq", "fun": constraint_strength}],
        options={"maxiter": 500, "ftol": 1e-6},
    )

    optimized_mix = filled.copy()
    changes = {}
    for i, idx in enumerate(free_idx):
        api_key   = FEATURES[idx][0]
        new_val   = float(np.clip(base_arr[idx] + result.x[i] * scales[idx], 0, None))
        delta     = new_val - filled[api_key]
        optimized_mix[api_key] = round(new_val, 4)
        if abs(delta) > 0.01:
            pct = (delta / max(abs(filled[api_key]), 1e-6)) * 100
            changes[api_key] = {
                "from":    round(filled[api_key], 4),
                "to":      round(new_val, 4),
                "delta":   round(delta, 4),
                "delta_pct": round(pct, 1),
                "label":   FEATURE_META[api_key]["label"],
                "unit":    FEATURE_META[api_key]["unit"],
            }

    opt_pred = predict(optimized_mix)
    base_pred = predict(filled)

    # Sort changes by abs delta_pct descending
    sorted_changes = dict(
        sorted(changes.items(), key=lambda x: abs(x[1]["delta_pct"]), reverse=True)
    )

    return {
        "target_strength":      target_strength,
        "base_strength":        base_pred["predicted_strength"],
        "optimized_strength":   opt_pred["predicted_strength"],
        "optimized_mix":        optimized_mix,
        "changes":              sorted_changes,
        "success":              result.success,
    }


def component_impact(
    base_mix: Dict[str, float],
    changed_feature: str,
    new_value: float,
) -> Dict:
    """
    Predict the effect of changing one component to `new_value`.
    Then recommend how to adjust other top-N components (by importance)
    to compensate and restore / improve strength back to the base level.
    """
    filled     = _fill_defaults(base_mix)
    base_pred, base_lo, base_hi = _predict_raw(_api_dict_to_array(filled))

    modified   = filled.copy()
    modified[changed_feature] = new_value
    new_pred, new_lo, new_hi  = _predict_raw(_api_dict_to_array(modified))

    strength_delta = new_pred - base_pred

    # Per-feature finite-difference sensitivities (for the modified mix)
    sensitivities = {}
    for api_key, _ in FEATURES:
        if api_key == changed_feature:
            continue
        stats = _feature_stats[api_key]
        step  = max(stats["std"] * 0.05, 1e-6)
        mix_p = modified.copy(); mix_p[api_key] = modified[api_key] + step
        mix_m = modified.copy(); mix_m[api_key] = modified[api_key] - step
        slope = (_predict_raw(_api_dict_to_array(mix_p))[0] -
                 _predict_raw(_api_dict_to_array(mix_m))[0]) / (2 * step)
        sensitivities[api_key] = slope  # MPa per unit of feature

    # To compensate `strength_delta`, rank features by |slope|
    # Required delta for each feature = -strength_delta / slope
    recommendations = []
    for api_key, slope in sorted(sensitivities.items(),
                                  key=lambda x: abs(x[1]), reverse=True)[:10]:
        if abs(slope) < 1e-6:
            continue
        required_change = -strength_delta / slope
        current_val     = modified[api_key]
        suggested_val   = max(0.0, current_val + required_change)
        pct_change      = (required_change / max(abs(current_val), 1e-6)) * 100

        # Only show if change is meaningful (>1% or >0.5 unit)
        if abs(required_change) < 0.5 and abs(pct_change) < 1:
            continue

        recommendations.append({
            "feature":        api_key,
            "label":          FEATURE_META[api_key]["label"],
            "unit":           FEATURE_META[api_key]["unit"],
            "current_value":  round(current_val, 4),
            "suggested_value": round(suggested_val, 4),
            "required_change": round(required_change, 4),
            "pct_change":     round(pct_change, 1),
            "slope_mpa_per_unit": round(slope, 4),
            "importance":     _feature_importance.get(api_key, 0),
        })

    return {
        "changed_feature":     changed_feature,
        "changed_label":       FEATURE_META[changed_feature]["label"],
        "changed_from":        round(filled[changed_feature], 4),
        "changed_to":          round(new_value, 4),
        "base_strength":       round(base_pred, 2),
        "new_strength":        round(new_pred, 2),
        "strength_delta":      round(strength_delta, 2),
        "strength_delta_pct":  round((strength_delta / max(abs(base_pred), 1e-6)) * 100, 1),
        "base_ci":             [round(base_lo, 2), round(base_hi, 2)],
        "new_ci":              [round(new_lo, 2),  round(new_hi, 2)],
        "recommendations":     recommendations[:8],
    }
