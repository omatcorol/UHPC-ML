"""
main.py — FastAPI backend for UHPC-ML Platform

Endpoints:
  POST /auth/register        Register new user
  POST /auth/login           Login → JWT token
  GET  /auth/me              Current user info

  GET  /api/features         Feature metadata (labels, ranges, defaults)
  GET  /api/model-info       R², MAE, RMSE, feature importance
  GET  /api/dataset-stats    Dataset statistics
  POST /api/predict          Predict peak strength
  POST /api/sensitivity      Sensitivity curve (vary one feature)
  POST /api/optimize         What-If optimizer (target strength)
  POST /api/impact           Component impact analysis
  GET  /api/history          User prediction history
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from contextlib import asynccontextmanager
from typing import Dict, List, Optional, Any

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, field_validator

import database as db
import auth as auth_utils
import ml_engine as ml


# ── Lifespan (startup/shutdown) ───────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[STARTUP] Initialising database …")
    db.init_db()
    print("[STARTUP] Loading / training ML model …")
    ml.initialize_model()
    print("[STARTUP] Ready.")
    yield
    print("[SHUTDOWN] Bye.")


# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="UHPC-ML Platform API",
    description="Ultra-High Performance Concrete strength prediction engine",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer(auto_error=False)


# ── Auth helpers ──────────────────────────────────────────────────────────────
def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = auth_utils.decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get_user_by_id(payload.get("user_id"))
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ── Pydantic models ───────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    username:   str
    email:      str
    password:   str
    full_name:  Optional[str] = ""

    @field_validator("password")
    @classmethod
    def password_length(cls, v):
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters")
        return v


class LoginRequest(BaseModel):
    username: str
    password: str


class PredictRequest(BaseModel):
    features: Dict[str, float]
    save:     Optional[bool] = True
    label:    Optional[str]  = ""


class SensitivityRequest(BaseModel):
    base_mix:     Dict[str, float]
    vary_feature: str
    n_points:     Optional[int] = 40


class OptimizeRequest(BaseModel):
    target_strength:  float
    base_mix:         Dict[str, float]
    locked_features:  Optional[List[str]] = None


class ImpactRequest(BaseModel):
    base_mix:        Dict[str, float]
    changed_feature: str
    new_value:       float


# ── Auth routes ───────────────────────────────────────────────────────────────
@app.post("/auth/register", tags=["Auth"])
def register(req: RegisterRequest):
    if db.get_user_by_username(req.username):
        raise HTTPException(status_code=400, detail="Username already taken")
    if db.get_user_by_email(req.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = auth_utils.get_password_hash(req.password)
    user_id = db.create_user(req.username, req.email, hashed, req.full_name or "")
    token = auth_utils.create_access_token({"user_id": user_id, "username": req.username})
    return {"access_token": token, "token_type": "bearer", "username": req.username}


@app.post("/auth/login", tags=["Auth"])
def login(req: LoginRequest):
    user = db.get_user_by_username(req.username)
    if not user or not auth_utils.verify_password(req.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    token = auth_utils.create_access_token(
        {"user_id": user["id"], "username": user["username"]}
    )
    return {
        "access_token": token,
        "token_type":   "bearer",
        "username":     user["username"],
        "full_name":    user["full_name"],
        "email":        user["email"],
    }


@app.get("/auth/me", tags=["Auth"])
def me(current_user: dict = Depends(get_current_user)):
    return {
        "id":         current_user["id"],
        "username":   current_user["username"],
        "email":      current_user["email"],
        "full_name":  current_user["full_name"],
        "created_at": current_user["created_at"],
    }


# ── ML / Data routes ──────────────────────────────────────────────────────────
@app.get("/api/features", tags=["ML"])
def features(_=Depends(get_current_user)):
    return ml.get_feature_metadata()


@app.get("/api/model-info", tags=["ML"])
def model_info(_=Depends(get_current_user)):
    return ml.get_model_info()


@app.get("/api/dataset-stats", tags=["ML"])
def dataset_stats(_=Depends(get_current_user)):
    return ml.get_dataset_stats()


@app.post("/api/predict", tags=["ML"])
def predict(req: PredictRequest, current_user: dict = Depends(get_current_user)):
    result = ml.predict(req.features)
    if req.save:
        db.save_prediction(
            user_id=current_user["id"],
            mix_design=req.features,
            predicted_strength=result["predicted_strength"],
            confidence_low=result["confidence_low"],
            confidence_high=result["confidence_high"],
            label=req.label or "",
        )
    return result


@app.post("/api/sensitivity", tags=["ML"])
def sensitivity(req: SensitivityRequest, _=Depends(get_current_user)):
    valid_keys = [k for k, _ in ml.FEATURES]
    if req.vary_feature not in valid_keys:
        raise HTTPException(status_code=400, detail=f"Unknown feature: {req.vary_feature}")
    return ml.sensitivity_analysis(req.base_mix, req.vary_feature, req.n_points)


@app.post("/api/optimize", tags=["ML"])
def optimize(req: OptimizeRequest, _=Depends(get_current_user)):
    if req.target_strength <= 0:
        raise HTTPException(status_code=400, detail="Target strength must be positive")
    return ml.what_if_optimizer(req.target_strength, req.base_mix, req.locked_features)


@app.post("/api/impact", tags=["ML"])
def impact(req: ImpactRequest, _=Depends(get_current_user)):
    valid_keys = [k for k, _ in ml.FEATURES]
    if req.changed_feature not in valid_keys:
        raise HTTPException(status_code=400, detail=f"Unknown feature: {req.changed_feature}")
    return ml.component_impact(req.base_mix, req.changed_feature, req.new_value)


@app.get("/api/history", tags=["ML"])
def history(current_user: dict = Depends(get_current_user)):
    return db.get_user_predictions(current_user["id"], limit=50)


# ── Health ────────────────────────────────────────────────────────────────────
@app.get("/health", tags=["System"])
def health():
    return {"status": "ok", "model_loaded": ml._model is not None}


# ── Dev entrypoint ────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
