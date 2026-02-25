import { API_BASE } from "./constants";

export type FeatureMeta = {
  label: string;
  unit: string;
  category: string;
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  p5: number;
  p95: number;
  importance: number;
};

export type PredictResult = {
  predicted_strength: number;
  confidence_low: number;
  confidence_high: number;
  grade: string;
};

export type SensitivityPoint = { x: number; y: number; ci_low: number; ci_hi: number };

export type SensitivityResult = {
  curve: SensitivityPoint[];
  base_value: number;
  base_prediction: number;
  slope_mpa_per_unit: number;
  feature_label: string;
  feature_unit: string;
};

export type ChangeDetail = {
  from: number;
  to: number;
  delta: number;
  delta_pct: number;
  label: string;
  unit: string;
};

export type OptimizeResult = {
  target_strength: number;
  base_strength: number;
  optimized_strength: number;
  optimized_mix: Record<string, number>;
  changes: Record<string, ChangeDetail>;
  success: boolean;
};

export type Recommendation = {
  feature: string;
  label: string;
  unit: string;
  current_value: number;
  suggested_value: number;
  required_change: number;
  pct_change: number;
  slope_mpa_per_unit: number;
  importance: number;
};

export type ImpactResult = {
  changed_feature: string;
  changed_label: string;
  changed_from: number;
  changed_to: number;
  base_strength: number;
  new_strength: number;
  strength_delta: number;
  strength_delta_pct: number;
  base_ci: [number, number];
  new_ci: [number, number];
  recommendations: Recommendation[];
};

export type ModelInfo = {
  metrics: {
    r2: number;
    mae: number;
    rmse: number;
    cv_r2_mean: number;
    cv_r2_std: number;
    train_size: number;
    test_size: number;
    n_features: number;
  };
  importance: Record<string, number>;
  feature_count: number;
};

export type PredictionRecord = {
  id: number;
  mix_design: Record<string, number>;
  predicted_strength: number;
  confidence_low: number;
  confidence_high: number;
  label: string;
  created_at: string;
};

// ── Core fetch ────────────────────────────────────────────────────────────────
async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const { method = "GET", body, token } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail ?? "Request failed");
  return data as T;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (body: {
    username: string;
    email: string;
    password: string;
    full_name?: string;
  }) => apiFetch<{ access_token: string; username: string }>("/auth/register", { method: "POST", body }),

  login: (username: string, password: string) =>
    apiFetch<{
      access_token: string;
      username: string;
      full_name: string;
      email: string;
    }>("/auth/login", { method: "POST", body: { username, password } }),

  me: (token: string) =>
    apiFetch<{ id: number; username: string; email: string; full_name: string; created_at: string }>(
      "/auth/me",
      { token }
    ),
};

// ── ML ────────────────────────────────────────────────────────────────────────
export const mlApi = {
  features: (token: string) =>
    apiFetch<Record<string, FeatureMeta>>("/api/features", { token }),

  modelInfo: (token: string) =>
    apiFetch<ModelInfo>("/api/model-info", { token }),

  predict: (token: string, features: Record<string, number>, label = "", save = true) =>
    apiFetch<PredictResult>("/api/predict", {
      method: "POST", token,
      body: { features, label, save },
    }),

  sensitivity: (
    token: string,
    base_mix: Record<string, number>,
    vary_feature: string,
    n_points = 40
  ) =>
    apiFetch<SensitivityResult>("/api/sensitivity", {
      method: "POST", token,
      body: { base_mix, vary_feature, n_points },
    }),

  optimize: (
    token: string,
    target_strength: number,
    base_mix: Record<string, number>,
    locked_features?: string[]
  ) =>
    apiFetch<OptimizeResult>("/api/optimize", {
      method: "POST", token,
      body: { target_strength, base_mix, locked_features },
    }),

  impact: (
    token: string,
    base_mix: Record<string, number>,
    changed_feature: string,
    new_value: number
  ) =>
    apiFetch<ImpactResult>("/api/impact", {
      method: "POST", token,
      body: { base_mix, changed_feature, new_value },
    }),

  history: (token: string) =>
    apiFetch<PredictionRecord[]>("/api/history", { token }),
};
