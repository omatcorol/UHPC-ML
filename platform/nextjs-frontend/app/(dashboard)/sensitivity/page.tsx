"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { mlApi, FeatureMeta, SensitivityResult } from "@/lib/api";
import { Card, Spinner, Button, SectionHeader, EmptyState } from "@/components/ui";
import { TrendingUp } from "lucide-react";
import {
  AreaChart, Area, Line, LineChart, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from "recharts";

export default function SensitivityPage() {
  const { token } = useAuth();
  const toast     = useToast();
  const [meta, setMeta]             = useState<Record<string, FeatureMeta> | null>(null);
  const [base, setBase]             = useState<Record<string, number>>({});
  const [selFeature, setSelFeature] = useState("silica_fume");
  const [result, setResult]         = useState<SensitivityResult | null>(null);
  const [loading, setLoading]       = useState(true);
  const [running, setRunning]       = useState(false);

  useEffect(() => {
    if (!token) return;
    mlApi.features(token)
      .then((m) => {
        setMeta(m);
        const d: Record<string, number> = {};
        Object.entries(m).forEach(([k, v]) => { d[k] = v.median ?? 0; });
        setBase(d);
      })
      .catch((e) => toast(e.message, "error"))
      .finally(() => setLoading(false));
  }, [token]);

  const run = async () => {
    if (!token) return;
    setRunning(true);
    try {
      const r = await mlApi.sensitivity(token, base, selFeature, 40);
      setResult(r);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : "Error", "error");
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Spinner size={40} /></div>;
  }

  const selMeta = meta?.[selFeature];
  const featureOptions = meta
    ? Object.entries(meta).map(([k, v]) => ({ key: k, label: `${v.label} (${v.unit})` }))
    : [];

  return (
    <div className="p-6">
      <SectionHeader
        title="Sensitivity Analysis"
        sub="Vary one ingredient across its full range — see the predicted strength curve"
      />

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Controls */}
        <div className="xl:col-span-1 space-y-4">
          <Card>
            <h2 className="text-sm font-semibold text-slate-200 mb-4">
              Component to Vary
            </h2>
            <select
              value={selFeature}
              onChange={(e) => { setSelFeature(e.target.value); setResult(null); }}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2
                text-sm text-slate-100 focus:border-blue-500 focus:outline-none mb-4"
            >
              {featureOptions.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>

            {selMeta && (
              <div className="space-y-2 mb-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Base value</span>
                  <span className="text-slate-200">
                    {(base[selFeature] ?? 0).toFixed(2)} {selMeta.unit}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Range (5–95%)</span>
                  <span className="text-slate-200">
                    {selMeta.p5?.toFixed(1)} – {selMeta.p95?.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Importance</span>
                  <span className="text-blue-300">
                    {((selMeta.importance ?? 0) * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            )}

            <Button className="w-full justify-center" onClick={run} loading={running}>
              Run Analysis
            </Button>
          </Card>

          {selMeta && (
            <Card>
              <h2 className="text-xs font-semibold text-slate-400 mb-3 uppercase tracking-wider">
                Adjust Base Value
              </h2>
              <input
                type="range"
                min={selMeta.min}
                max={selMeta.max}
                step={Math.max((selMeta.max - selMeta.min) / 100, 0.01)}
                value={base[selFeature] ?? 0}
                onChange={(e) =>
                  setBase((b) => ({ ...b, [selFeature]: parseFloat(e.target.value) }))
                }
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>{selMeta.min?.toFixed(1)}</span>
                <span className="text-blue-300 font-medium">
                  {(base[selFeature] ?? 0).toFixed(2)} {selMeta.unit}
                </span>
                <span>{selMeta.max?.toFixed(1)}</span>
              </div>
            </Card>
          )}
        </div>

        {/* Chart area */}
        <div className="xl:col-span-3 space-y-4">
          {result ? (
            <>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-slate-200">
                    Strength vs {result.feature_label}
                  </h2>
                  <div className="flex gap-4 text-xs flex-wrap">
                    <span className="text-slate-500">
                      Base:{" "}
                      <span className="text-blue-300 font-medium">
                        {result.base_prediction} MPa
                      </span>
                    </span>
                    <span className="text-slate-500">
                      Sensitivity:{" "}
                      <span
                        className="font-medium"
                        style={{
                          color: result.slope_mpa_per_unit >= 0 ? "#10b981" : "#ef4444",
                        }}
                      >
                        {result.slope_mpa_per_unit >= 0 ? "+" : ""}
                        {result.slope_mpa_per_unit.toFixed(3)} MPa/
                        {result.feature_unit}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={result.curve}
                      margin={{ top: 10, right: 20, left: 0, bottom: 20 }}
                    >
                      <defs>
                        <linearGradient id="ciGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="x"
                        stroke="#64748b"
                        tick={{ fontSize: 11 }}
                        label={{
                          value: `${result.feature_label} (${result.feature_unit})`,
                          position: "insideBottom",
                          dy: 16,
                          fill: "#64748b",
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11 }}
                        label={{
                          value: "Peak Strength (MPa)",
                          angle: -90,
                          position: "insideLeft",
                          dx: 8,
                          fill: "#64748b",
                          fontSize: 11,
                        }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#1e293b",
                          border: "1px solid #334155",
                          borderRadius: 8,
                        }}
                        // @ts-ignore
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        formatter={(v: unknown, name?: string) => [
                          `${v as number} MPa`,
                          (name === "y" ? "Predicted Strength" : name) ?? "",
                        ]}
                      />
                      <ReferenceLine
                        x={result.base_value}
                        stroke="#f59e0b"
                        strokeDasharray="5 3"
                        label={{ value: "Base", fill: "#f59e0b", fontSize: 10, position: "top" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="ci_hi"
                        stroke="none"
                        fill="url(#ciGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="ci_low"
                        stroke="none"
                        fill="#0f172a"
                      />
                      <Line
                        type="monotone"
                        dataKey="y"
                        stroke="#3b82f6"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <p className="text-sm text-slate-300">
                  {result.slope_mpa_per_unit >= 0
                    ? `Increasing ${result.feature_label} has a positive effect — approximately +${Math.abs(result.slope_mpa_per_unit).toFixed(3)} MPa per ${result.feature_unit}.`
                    : `Increasing ${result.feature_label} reduces strength — approximately −${Math.abs(result.slope_mpa_per_unit).toFixed(3)} MPa per ${result.feature_unit}.`}
                  {" "}The shaded region shows the 95% prediction interval of the forest.
                </p>
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                icon={<TrendingUp size={32} />}
                message={
                  <>
                    Select a component and click{" "}
                    <strong className="text-white">Run Analysis</strong>
                  </>
                }
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
