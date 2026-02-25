# UHPC-ML Platform — Peak Strength Modeling

Predict Ultra-High Performance Concrete (UHPC) peak compressive strength from mix design and material properties while avoiding data leakage and respecting materials-science constraints.

## Project Overview
- Notebook-driven workflow in `uhpc-modeling.ipynb` trains and validates a RandomForestRegressor.
- Dataset: `data/csv/uhpc_v2_clean.csv` (≈2188 rows after cleaning). Target column: `Peak Strength (MPa)`.
- Output: trained model saved as `uhpc_peak_strength_model.pkl` for inference on new mix designs.
- Audience: civil/materials engineering students, UHPC researchers, construction materials engineers, applied ML practitioners.

## Workflow (mirrors notebook)
1) Load cleaned dataset and drop rows with missing target.
2) Split 80/20 into train/test using `random_state=42`.
3) Train `RandomForestRegressor` (n_estimators=300, n_jobs=-1).
4) Evaluate with R², MAE, RMSE; plot Actual vs Predicted and feature importance.
5) Identify and remove leakage-prone columns (early-age strengths & correlated mechanical outputs).
6) Retrain and re-evaluate; expect R² in ~0.75–0.85 with MAE/RMSE in MPa.
7) Persist final model via `joblib.dump(model, "uhpc_peak_strength_model.pkl")`.

## Data Leakage Handling
Removed columns before final training to prevent target leakage:
- 3-Day, 7-Day, 28-Day, 90-Day
- Elastic Modulus (Gpa)
- Split Tensile Strength (Mpa)
- Direct Tensile Strength (Mpa)
- Tensile Strength (MPa)
Rationale: these are downstream strength/elastic properties that would artificially boost metrics if left in.

## Repository Structure
- `uhpc-modeling.ipynb` — end-to-end modeling notebook (primary).
- `data-cleaning.ipynb` — preprocessing steps that produced `uhpc_v2_clean.csv`.
- `data/csv/uhpc_v2_clean.csv` — cleaned dataset used for modeling.
- `uhpc_peak_strength_model.pkl` — persisted RandomForestRegressor artifact.
- `Data-Cleaning-README.md` — notes on data preparation.

## Running the Modeling Notebook
1) Create/activate an environment with Python 3.10+.
2) Install deps (adjust as needed):
   ```bash
   pip install scikit-learn pandas numpy matplotlib seaborn joblib
   ```
3) Launch Jupyter and open `uhpc-modeling.ipynb`:
   ```bash
   jupyter lab
   ```
4) Run cells in order; metrics and plots are generated inline.

## Using the Saved Model
```python
import joblib
import pandas as pd

model = joblib.load("uhpc_peak_strength_model.pkl")
X_new = pd.DataFrame([...])  # mix design/features matching training schema
preds = model.predict(X_new)
```

## Interpretation Notes
- Feature importance typically highlights fiber content, silica fume, and aggregate size as dominant drivers; cement amount is comparatively less influential.
- Predictions are most reliable within the feature ranges present in `uhpc_v2_clean.csv`; laboratory validation is still required for deployment decisions.

## Limitations
- Trained only on available experimental data; extrapolation beyond observed mix designs may be unreliable.
- Model complements but does not replace physical testing.

## Reproducibility Tips
- Keep `random_state=42` for comparable splits.
- Verify no reintroduction of leakage columns when iterating on features.
- Re-run evaluation after any feature/parameter changes to confirm metrics stay within expected ranges.
# UHPC-ML
