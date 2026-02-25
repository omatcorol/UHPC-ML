"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { mlApi, ModelInfo } from "@/lib/api";
import { Card, Spinner, SectionHeader } from "@/components/ui";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";

const MODEL_INFO_ROWS = [
  { label: "Algorithm",        value: "Random Forest Regressor" },
  { label: "n_estimators",     value: "150 trees" },
  { label: "max_features",     value: "sqrt" },
  { label: "min_samples_leaf", value: "3" },
  { label: "Train / Test",     value: "80% / 20%  (seed = 42)" },
  { label: "Cross-validation", value: "3-fold CV" },
];

export default function ModelPage() {
  const { token } = useAuth();
  const [info, setInfo]     = useState<ModelInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    mlApi.modelInfo(token)
      .then(setInfo)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Spinner size={40} /></div>;
  }

  const importanceData = info
    ? Object.entries(info.importance)
        .map(([k, v]) => ({ name: k.replace(/_/g, " "), value: +(v * 100).toFixed(2) }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 15)
    : [];

  return (
    <div className="p-6 space-y-6">
      <SectionHeader
        title="Model Analytics"
        sub="RandomForestRegressor — performance metrics and feature importance"
      />

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { key: "r2",         label: "R²",           fmt: (v: number) => v.toFixed(4), color: "text-blue-400"    },
          { key: "mae",        label: "MAE (MPa)",    fmt: (v: number) => v.toFixed(2), color: "text-purple-400"  },
          { key: "rmse",       label: "RMSE (MPa)",   fmt: (v: number) => v.toFixed(2), color: "text-amber-400"   },
          { key: "cv_r2_mean", label: "CV R² Mean",   fmt: (v: number) => v.toFixed(4), color: "text-emerald-400" },
          { key: "cv_r2_std",  label: "CV R² Std",    fmt: (v: number) => v.toFixed(4), color: "text-slate-400"   },
        ].map((m) => (
          <Card key={m.key} className="text-center">
            <div className="text-xs text-slate-500 mb-1">{m.label}</div>
            <div className={`text-xl font-bold ${m.color}`}>
              {info?.metrics?.[m.key as keyof typeof info.metrics] != null
                ? m.fmt(info!.metrics[m.key as keyof typeof info.metrics] as number)
                : "–"}
            </div>
          </Card>
        ))}
      </div>

      {/* Info rows */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          ...MODEL_INFO_ROWS,
          {
            label: "Features Used",
            value: `${info?.feature_count ?? "–"} input features`,
          },
          {
            label: "Train Rows",
            value: `${info?.metrics?.train_size ?? "–"} samples`,
          },
          {
            label: "Test Rows",
            value: `${info?.metrics?.test_size ?? "–"} samples`,
          },
        ].map((r) => (
          <div key={r.label} className="p-3 bg-slate-800 border border-slate-700 rounded-lg">
            <div className="text-xs text-slate-500">{r.label}</div>
            <div className="text-sm text-slate-200 font-medium mt-0.5">{r.value}</div>
          </div>
        ))}
      </div>

      {/* Feature Importance Chart */}
      <Card>
        <h2 className="text-sm font-semibold text-slate-200 mb-4">
          Feature Importance (Top 15)
        </h2>
        <div className="h-[450px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={importanceData}
              layout="vertical"
              margin={{ top: 0, right: 60, left: 140, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
              <XAxis
                type="number"
                stroke="#64748b"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${v as number}%`}
              />
              <YAxis
                type="category"
                dataKey="name"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                width={140}
              />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(v: unknown) => [`${v as number}%`, "Importance"]}
              />
              <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                {importanceData.map((_, i) => (
                  <Cell
                    key={i}
                    fill={
                      i === 0 ? "#3b82f6"
                      : i === 1 ? "#8b5cf6"
                      : i === 2 ? "#10b981"
                      : "#475569"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* CI Method note */}
      <Card>
        <h2 className="text-sm font-semibold text-slate-200 mb-2">
          Confidence Interval Method
        </h2>
        <p className="text-sm text-slate-400">
          The 95% confidence intervals are derived from the standard deviation of
          predictions across all 150 individual decision trees: <em>CI = mean ± 1.96 × σ(trees)</em>.
          This gives an empirical measure of prediction uncertainty based on model variance,
          not residual variance.
        </p>
      </Card>
    </div>
  );
}
