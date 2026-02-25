"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { mlApi, ModelInfo, PredictionRecord } from "@/lib/api";
import { Card, Spinner, StatCard, Badge } from "@/components/ui";
import { strengthGrade } from "@/lib/constants";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";

const QUICK_ACTIONS = [
  { label: "Predict Strength",  desc: "Enter mix design, get predicted MPa", href: "/predict",     color: "bg-blue-600"    },
  { label: "Sensitivity Chart", desc: "How one ingredient affects strength",  href: "/sensitivity", color: "bg-purple-600"  },
  { label: "Optimize Mix",      desc: "Hit a target strength automatically",  href: "/optimizer",   color: "bg-emerald-600" },
  { label: "Impact Analyzer",   desc: "Change one component, see ripple",     href: "/impact",      color: "bg-amber-600"   },
];

export default function DashboardPage() {
  const { token } = useAuth();
  const [info,    setInfo]    = useState<ModelInfo | null>(null);
  const [history, setHistory] = useState<PredictionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      mlApi.modelInfo(token),
      mlApi.history(token),
    ]).then(([inf, hist]) => { setInfo(inf); setHistory(hist); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-screen">
        <Spinner size={40} />
      </div>
    );
  }

  const topFeatures = info
    ? Object.entries(info.importance)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, v]) => ({ name: k.replace(/_/g, " "), value: +(v * 100).toFixed(2) }))
    : [];

  const recentPreds = history.slice(0, 5);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">
          UHPC Peak Strength Prediction Platform
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Model R²"
          value={info?.metrics?.r2 ?? "–"}
          sub="Coefficient of determination"
          accent="blue"
        />
        <StatCard
          label="MAE"
          value={`${info?.metrics?.mae ?? "–"} MPa`}
          sub="Mean absolute error"
          accent="purple"
        />
        <StatCard
          label="RMSE"
          value={`${info?.metrics?.rmse ?? "–"} MPa`}
          sub="Root mean squared error"
          accent="amber"
        />
        <StatCard
          label="Train Rows"
          value={info?.metrics?.train_size ?? "–"}
          sub="Dataset samples used"
          accent="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feature Importance Bar Chart */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-200 mb-4">
            Top Feature Importances
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topFeatures}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 110, bottom: 0 }}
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
                  width={110}
                />
                <Tooltip
                  contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={(v: unknown) => [`${v as number}%`, "Importance"]}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {topFeatures.map((_, i) => (
                    <Cell
                      key={i}
                      fill={i === 0 ? "#3b82f6" : i === 1 ? "#8b5cf6" : i === 2 ? "#10b981" : "#475569"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Quick Actions */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-200 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 gap-3">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="flex items-center gap-3 p-3 rounded-lg bg-slate-900
                  hover:bg-slate-700 transition-all"
              >
                <div className={`w-2 h-8 ${a.color} rounded-full flex-shrink-0`} />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100">{a.label}</div>
                  <div className="text-xs text-slate-500 truncate">{a.desc}</div>
                </div>
                <svg
                  className="w-4 h-4 text-slate-600 ml-auto flex-shrink-0"
                  fill="none" viewBox="0 0 24 24" stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        </Card>

        {/* Recent Predictions */}
        {recentPreds.length > 0 && (
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-200">Recent Predictions</h2>
              <Link href="/history" className="text-xs text-blue-400 hover:text-blue-300">
                View all →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    {["Label", "Predicted", "95% CI", "Grade", "Date"].map((h) => (
                      <th key={h} className="text-left py-2 px-3 text-xs text-slate-500 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentPreds.map((p) => {
                    const { label: grade, color } = strengthGrade(p.predicted_strength);
                    return (
                      <tr key={p.id} className="border-b border-slate-800 hover:bg-slate-700/20">
                        <td className="py-2 px-3 text-slate-300">{p.label || "—"}</td>
                        <td className="py-2 px-3 font-semibold text-white">
                          {p.predicted_strength?.toFixed(1)} MPa
                        </td>
                        <td className="py-2 px-3 text-slate-500 text-xs">
                          [{p.confidence_low?.toFixed(1)}, {p.confidence_high?.toFixed(1)}]
                        </td>
                        <td className="py-2 px-3">
                          <Badge color={color}>{grade}</Badge>
                        </td>
                        <td className="py-2 px-3 text-slate-500 text-xs">
                          {new Date(p.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
