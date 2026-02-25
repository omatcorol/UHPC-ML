"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { mlApi, FeatureMeta, OptimizeResult, ChangeDetail } from "@/lib/api";
import { Card, Spinner, Button, Badge, SectionHeader, EmptyState } from "@/components/ui";
import { strengthGrade } from "@/lib/constants";
import { Settings2 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Cell,
} from "recharts";

export default function OptimizerPage() {
  const { token } = useAuth();
  const toast     = useToast();
  const [meta, setMeta]         = useState<Record<string, FeatureMeta> | null>(null);
  const [base, setBase]         = useState<Record<string, number>>({});
  const [target, setTarget]     = useState(45);
  const [result, setResult]     = useState<OptimizeResult | null>(null);
  const [loading, setLoading]   = useState(true);
  const [running, setRunning]   = useState(false);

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
      const r = await mlApi.optimize(token, target, base);
      setResult(r);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : "Optimization failed", "error");
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Spinner size={40} /></div>;
  }

  const changes: ChangeDetail[] = result ? Object.values(result.changes) : [];
  const { label: gradeLabel, color: gradeColor } = strengthGrade(target);

  return (
    <div className="p-6">
      <SectionHeader
        title="What-If Optimizer"
        sub="Set a target strength — the optimizer finds the minimal mix adjustments to hit it"
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Controls */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-200 mb-4">
            Optimization Target
          </h2>

          <div className="mb-6">
            <label className="text-xs text-slate-400 block mb-2">Target Peak Strength</label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={10}
                max={65}
                step={1}
                value={target}
                onChange={(e) => setTarget(+e.target.value)}
                className="flex-1"
              />
              <div className="text-lg font-bold text-white w-20 text-right">
                {target} MPa
              </div>
            </div>
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>10 MPa</span>
              <span>65 MPa</span>
            </div>
            <div className="mt-3">
              <Badge color={gradeColor}>{gradeLabel}</Badge>
            </div>
          </div>

          <Button className="w-full justify-center" onClick={run} loading={running}>
            Optimize Mix →
          </Button>

          {result && (
            <div className="mt-4 space-y-2">
              {[
                { label: "Base Strength",      value: `${result.base_strength} MPa`,      cls: "text-slate-200" },
                { label: "Target",             value: `${result.target_strength} MPa`,     cls: "text-blue-300"  },
                { label: "Achieved",           value: `${result.optimized_strength} MPa`,  cls: "text-emerald-300" },
                { label: "Components Changed", value: String(changes.length),              cls: "text-slate-200" },
              ].map((r) => (
                <div key={r.label}
                  className="flex justify-between items-center p-3 bg-slate-900 rounded-lg text-xs">
                  <span className="text-slate-500">{r.label}</span>
                  <span className={`font-medium ${r.cls}`}>{r.value}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Results */}
        <div className="xl:col-span-2 space-y-4">
          {result && changes.length > 0 ? (
            <>
              {/* Bar chart */}
              <Card>
                <h2 className="text-sm font-semibold text-slate-200 mb-4">
                  Suggested Mix Adjustments (% Change)
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={changes.map((c) => ({ name: c.label, pct: c.delta_pct }))}
                      margin={{ top: 5, right: 20, left: 0, bottom: 50 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="name"
                        stroke="#64748b"
                        tick={{ fontSize: 10, fill: "#94a3b8" }}
                        angle={-30}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => `${v as number}%`}
                      />
                      <Tooltip
                        contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        formatter={(v: unknown) => [`${(v as number).toFixed(1)}%`, "Change"]}
                      />
                      <ReferenceLine y={0} stroke="#475569" />
                      <Bar dataKey="pct" radius={[4, 4, 0, 0]}>
                        {changes.map((c, i) => (
                          <Cell key={i} fill={c.delta_pct >= 0 ? "#10b981" : "#ef4444"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Table */}
              <Card>
                <h2 className="text-sm font-semibold text-slate-200 mb-3">
                  Detailed Changes
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700">
                        {["Component", "Current", "Suggested", "Change", "% Change"].map((h) => (
                          <th key={h}
                            className="text-left py-2 px-3 text-xs text-slate-500 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {changes.map((c, i) => (
                        <tr key={i} className="border-b border-slate-800 hover:bg-slate-700/20">
                          <td className="py-2 px-3 text-slate-200">{c.label}</td>
                          <td className="py-2 px-3 text-slate-400">
                            {c.from.toFixed(2)} {c.unit}
                          </td>
                          <td className="py-2 px-3 text-slate-200 font-medium">
                            {c.to.toFixed(2)} {c.unit}
                          </td>
                          <td
                            className="py-2 px-3 font-medium"
                            style={{ color: c.delta >= 0 ? "#10b981" : "#ef4444" }}
                          >
                            {c.delta >= 0 ? "+" : ""}{c.delta.toFixed(2)}
                          </td>
                          <td className="py-2 px-3">
                            <Badge color={c.delta_pct >= 0 ? "green" : "red"}>
                              {c.delta_pct >= 0 ? "+" : ""}{c.delta_pct.toFixed(1)}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                icon={<Settings2 size={32} />}
                message={
                  <>
                    Set your target and click{" "}
                    <strong className="text-white">Optimize Mix →</strong>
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
