"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { mlApi, FeatureMeta, ImpactResult, Recommendation } from "@/lib/api";
import { Card, Spinner, Button, Badge, SectionHeader, EmptyState } from "@/components/ui";
import { Zap } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Cell,
} from "recharts";

export default function ImpactPage() {
  const { token } = useAuth();
  const toast     = useToast();
  const [meta, setMeta]             = useState<Record<string, FeatureMeta> | null>(null);
  const [base, setBase]             = useState<Record<string, number>>({});
  const [selFeature, setSelFeature] = useState("cement_amount");
  const [newValue, setNewValue]     = useState(0);
  const [result, setResult]         = useState<ImpactResult | null>(null);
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
        setNewValue(m["cement_amount"]?.median ?? 0);
      })
      .catch((e) => toast(e.message, "error"))
      .finally(() => setLoading(false));
  }, [token]);

  const handleFeatureChange = (k: string) => {
    setSelFeature(k);
    setNewValue(base[k] ?? 0);
    setResult(null);
  };

  const run = async () => {
    if (!token) return;
    setRunning(true);
    try {
      const r = await mlApi.impact(token, base, selFeature, newValue);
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
  const deltaVal = newValue - (base[selFeature] ?? 0);
  const recs: Recommendation[] = result?.recommendations ?? [];

  return (
    <div className="p-6">
      <SectionHeader
        title="Component Impact Analyzer"
        sub="Change one ingredient — see the strength delta and which other components to adjust to compensate"
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Controls */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-200 mb-4">
            Select Component to Change
          </h2>

          <div className="mb-4">
            <label className="text-xs text-slate-400 block mb-1">Component</label>
            <select
              value={selFeature}
              onChange={(e) => handleFeatureChange(e.target.value)}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2
                text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {featureOptions.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
          </div>

          {selMeta && (
            <div className="mb-4 space-y-3">
              <div className="text-xs text-slate-500">
                Base value:{" "}
                <span className="text-slate-200">
                  {(base[selFeature] ?? 0).toFixed(2)} {selMeta.unit}
                </span>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  New Value ({selMeta.unit})
                </label>
                <input
                  type="range"
                  min={selMeta.min}
                  max={selMeta.max}
                  step={Math.max((selMeta.max - selMeta.min) / 200, 0.01)}
                  value={newValue}
                  onChange={(e) => setNewValue(parseFloat(e.target.value))}
                  className="w-full mb-2"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={newValue}
                    onChange={(e) => setNewValue(parseFloat(e.target.value) || 0)}
                    min={selMeta.min}
                    max={selMeta.max}
                    className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-3 py-2
                      text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">{selMeta.unit}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600 mt-1">
                  <span>{selMeta.min?.toFixed(1)}</span>
                  <span>{selMeta.max?.toFixed(1)}</span>
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 text-xs flex justify-between">
                <span className="text-slate-500">Change</span>
                <span
                  className="font-medium"
                  style={{
                    color:
                      deltaVal > 0 ? "#10b981" : deltaVal < 0 ? "#ef4444" : "#94a3b8",
                  }}
                >
                  {deltaVal >= 0 ? "+" : ""}{deltaVal.toFixed(2)} {selMeta.unit}
                </span>
              </div>
            </div>
          )}

          <Button className="w-full justify-center" onClick={run} loading={running}>
            Analyze Impact →
          </Button>
        </Card>

        {/* Results */}
        <div className="xl:col-span-2 space-y-4">
          {result ? (
            <>
              {/* Strength Delta Summary */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Base Strength", value: result.base_strength, unit: "MPa", color: "#94a3b8" },
                  {
                    label: "New Strength",
                    value: result.new_strength,
                    unit: "MPa",
                    color: result.strength_delta >= 0 ? "#10b981" : "#ef4444",
                  },
                  {
                    label: "Δ Strength",
                    value: `${result.strength_delta >= 0 ? "+" : ""}${result.strength_delta}`,
                    unit: `MPa  (${result.strength_delta_pct >= 0 ? "+" : ""}${result.strength_delta_pct}%)`,
                    color: result.strength_delta >= 0 ? "#10b981" : "#ef4444",
                  },
                ].map((s) => (
                  <Card key={s.label} className="text-center">
                    <div className="text-xs text-slate-500 mb-1">{s.label}</div>
                    <div className="text-2xl font-bold" style={{ color: s.color }}>
                      {s.value}
                    </div>
                    <div className="text-xs text-slate-500">{s.unit}</div>
                  </Card>
                ))}
              </div>

              {/* Recommendations */}
              <Card>
                <h2 className="text-sm font-semibold text-slate-200 mb-1">
                  Compensation Recommendations
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  To restore strength to ~{result.base_strength} MPa after changing{" "}
                  {result.changed_label}, adjust these components:
                </p>

                {recs.length > 0 ? (
                  <>
                    {/* Horizontal bar chart */}
                    <div className="h-52 mb-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={recs.map((r) => ({
                            name: r.label,
                            change: r.required_change,
                          }))}
                          layout="vertical"
                          margin={{ top: 0, right: 60, left: 90, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                          <XAxis
                            type="number"
                            stroke="#64748b"
                            tick={{ fontSize: 11 }}
                            tickFormatter={(v: number) =>
                              `${v >= 0 ? "+" : ""}${(v as number).toFixed(1)}`
                            }
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            stroke="#64748b"
                            tick={{ fontSize: 11, fill: "#94a3b8" }}
                            width={90}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "#1e293b",
                              border: "1px solid #334155",
                              borderRadius: 8,
                            }}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            formatter={(v: unknown) => [
                              `${(v as number) >= 0 ? "+" : ""}${(v as number).toFixed(2)}`,
                              "Suggested change",
                            ]}
                          />
                          <ReferenceLine x={0} stroke="#475569" />
                          <Bar dataKey="change" radius={[0, 4, 4, 0]}>
                            {recs.map((r, i) => (
                              <Cell
                                key={i}
                                fill={r.required_change >= 0 ? "#10b981" : "#ef4444"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Detail table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-700">
                            {["Component", "Current", "Adjust by", "Suggested", "% Δ", "Importance"].map(
                              (h) => (
                                <th key={h}
                                  className="text-left py-2 px-2 text-xs text-slate-500 font-medium">
                                  {h}
                                </th>
                              )
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {recs.map((r, i) => (
                            <tr key={i} className="border-b border-slate-800 hover:bg-slate-700/20">
                              <td className="py-2 px-2 text-slate-200 text-xs">{r.label}</td>
                              <td className="py-2 px-2 text-slate-400 text-xs">
                                {r.current_value.toFixed(2)} {r.unit}
                              </td>
                              <td
                                className="py-2 px-2 text-xs font-medium"
                                style={{
                                  color: r.required_change >= 0 ? "#10b981" : "#ef4444",
                                }}
                              >
                                {r.required_change >= 0 ? "+" : ""}
                                {r.required_change.toFixed(2)} {r.unit}
                              </td>
                              <td className="py-2 px-2 text-slate-200 text-xs font-medium">
                                {r.suggested_value.toFixed(2)} {r.unit}
                              </td>
                              <td className="py-2 px-2 text-xs">
                                <Badge color={r.pct_change >= 0 ? "green" : "red"}>
                                  {r.pct_change >= 0 ? "+" : ""}{r.pct_change.toFixed(1)}%
                                </Badge>
                              </td>
                              <td className="py-2 px-2 text-xs text-slate-500">
                                {((r.importance ?? 0) * 100).toFixed(1)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-400 text-sm text-center py-6">
                    No significant compensating adjustments identified.
                  </p>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                icon={<Zap size={32} />}
                message={
                  <>
                    Select a component, set a new value, and click{" "}
                    <strong className="text-white">Analyze Impact →</strong>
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
