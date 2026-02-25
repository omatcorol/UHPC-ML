# UHPC-ML

## Project Overview
This project cleans, structures, and prepares a global Ultra-High Performance Concrete (UHPC) dataset for machine learning so mechanical strength properties—starting with Peak Strength (MPa)—can be predicted reliably.

## Problem Statement
UHPC mix design data reported in academic literature is inconsistent: duplicate columns, missing values, mixed data types, and embedded metadata make the raw dataset unusable for modeling. A systematic preprocessing workflow is required to produce a trustworthy, model-ready dataset.

## Objective
Build a clean, reproducible dataset that can be used to predict UHPC strength properties (initial focus: Peak Strength in MPa).

## Dataset
- **Source:** Compiled UHPC dataset from multiple research papers  
- **Original format:** Excel (.xlsx)  
- **Processed format:** CSV (.csv)  
- **Rows after cleaning:** ~2100  
- **Features after cleaning:** ~35–40 numeric features  
- **Target variable:** Peak Strength (MPa)  

## Data Cleaning Steps
1. Promoted the correct header row from the raw dataset.  
2. Removed research metadata columns (paper details, country, references, year).  
3. Converted all feature columns to numeric values.  
4. Handled duplicate column names by enforcing uniqueness.  
5. Removed columns with excessive missing values.  
6. Dropped rows with missing target values.  
7. Saved a final model-ready CSV for downstream modeling.  

## Project Structure
- `data/` — raw and processed datasets  
- `data/csv/` — CSV versions of cleaned datasets  
- `data/xl/` — original Excel datasets  
- `data-cleaning.ipynb` — notebook for data preprocessing and cleaning  
- `README.md` — project documentation  

## Modeling Scope
- **Current status:** Data cleaning and preparation completed.  
- **Next steps:**  
  - Baseline regression modeling (Random Forest / Linear models).  
  - Evaluate models using R² and MAE.  
  - Feature importance analysis.  
  - Strength prediction for new UHPC mix designs.  

## Assumptions and Limitations
- Only numeric features are used in the current version.  
- Categorical variables (e.g., material type, curing method) are excluded.  
- Future versions may include encoded categorical features.  

## Intended Audience
- Materials engineers  
- Construction technology startups  
- ML engineers working with scientific datasets  
- Researchers in cement and concrete optimization  

## How to Reproduce the Cleaning
- Open `data-cleaning.ipynb` and run the cells in order to regenerate the cleaned CSV files under `data/csv/`.  
- Ensure the original Excel sources exist under `data/xl/` before running the notebook.  

