"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { mlApi, FeatureMeta, PredictResult } from "@/lib/api";
import {
  Card, Spinner, Button, NumInput, StrengthGauge,
  Badge, SectionHeader, EmptyState,
} from "@/components/ui";
import { CATEGORY_COLORS, FEATURE_CATEGORIES, strengthGrade } from "@/lib/constants";
import { FlaskConical } from "lucide-react";

export default function PredictPage() {
  const { token }       = useAuth();
  const toast           = useToast();
  const [meta, setMeta] = useState<Record<string, FeatureMeta> | null>(null);
  const [vals, setVals] = useState<Record<string, number>>({});
  const [label, setLabel]     = useState("");
  const [result, setResult]   = useState<PredictResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [activeTab, setActiveTab]   = useState<string>("Binders");

  useEffect(() => {
    if (!token) return;
    mlApi.features(token)
      .then((m) => {
        setMeta(m);
        const defaults: Record<string, number> = {};
        Object.entries(m).forEach(([k, v]) => { defaults[k] = v.median ?? 0; });
        setVals(defaults);
      })
      .catch((e) => toast(e.message, "error"))
      .finally(() => setLoading(false));
  }, [token]);

  const resetDefaults = () => {
    if (!meta) return;
    const defaults: Record<string, number> = {};
    Object.entries(meta).forEach(([k, v]) => { defaults[k] = v.median ?? 0; });
    setVals(defaults);
    setResult(null);
  };

  const predict = async () => {
    if (!token) return;
    setPredicting(true);
    try {
      const r = await mlApi.predict(token, vals, label, true);
      setResult(r);
      toast(`Predicted: ${r.predicted_strength} MPa`, "success");
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : "Error", "error");
    } finally {
      setPredicting(false);
    }
  };

  const setVal = useCallback(
    (k: string) => (v: number) => setVals((prev) => ({ ...prev, [k]: v })),
    []
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner size={40} />
      </div>
    );
  }

  // Group features by category
  const byCategory: Record<string, Array<[string, FeatureMeta]>> = {};
  FEATURE_CATEGORIES.forEach((c) => { byCategory[c] = []; });
  if (meta) {
    Object.entries(meta).forEach(([k, v]) => {
      const cat = v.category || "Physical";
      if (byCategory[cat]) byCategory[cat].push([k, v]);
    });
  }

  const gradeInfo = result ? strengthGrade(result.predicted_strength) : null;

  return (
    <div className="p-6">
      <SectionHeader
        title="Predict Peak Strength"
        sub="Enter your UHPC mix design — get a predicted MPa with 95% confidence interval"
        actions={
          <>
            <Button variant="secondary" onClick={resetDefaults}>Reset to Medians</Button>
            <Button onClick={predict} loading={predicting}>Predict →</Button>
          </>
        }
      />

      {/* Label */}
      <div className="mb-4">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Optional label for this prediction…"
          className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-sm
            text-slate-100 focus:border-blue-500 focus:outline-none w-64
            placeholder:text-slate-600"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form */}
        <div className="xl:col-span-2">
          {/* Category tabs */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {FEATURE_CATEGORIES.map((c) => {
              const count = byCategory[c]?.length ?? 0;
              if (count === 0) return null;
              return (
                <button
                  key={c}
                  onClick={() => setActiveTab(c)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={
                    activeTab === c
                      ? { background: CATEGORY_COLORS[c], color: "#fff" }
                      : { background: "#1e293b", color: "#94a3b8" }
                  }
                >
                  {c} ({count})
                </button>
              );
            })}
          </div>

          <Card>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {(byCategory[activeTab] ?? []).map(([k, v]) => (
                <NumInput
                  key={k}
                  label={v.label}
                  unit={v.unit}
                  value={vals[k] ?? 0}
                  min={0}
                  max={v.max || undefined}
                  step={v.unit === "mm" ? 0.01 : 1}
                  onChange={setVal(k)}
                  tip={`Range: ${v.min?.toFixed(0)}–${v.max?.toFixed(0)} ${v.unit}`}
                />
              ))}
            </div>
          </Card>
        </div>

        {/* Result Panel */}
        <div className="space-y-4">
          {result ? (
            <>
              <Card>
                <h2 className="text-sm font-semibold text-slate-300 mb-4">
                  Prediction Result
                </h2>
                <StrengthGauge
                  value={result.predicted_strength}
                  low={result.confidence_low}
                  high={result.confidence_high}
                />
                {gradeInfo && (
                  <div className="mt-4 p-3 rounded-lg bg-slate-900 border border-slate-700">
                    <div className="text-xs text-slate-500 mb-1">Classification</div>
                    <div
                      className="text-sm font-semibold"
                      style={{ color: `var(--grade-${gradeInfo.color}, #3b82f6)` }}
                    >
                      {result.grade}
                    </div>
                  </div>
                )}
              </Card>

              {/* Top inputs for current mix */}
              <Card>
                <h2 className="text-sm font-semibold text-slate-300 mb-3">
                  Current Mix — Key Params
                </h2>
                {meta &&
                  Object.entries(vals)
                    .filter(([k]) => meta[k]?.importance && meta[k].importance > 0.03)
                    .sort(([, a], [, b]) => {
                      const ia = meta[Object.keys(vals).find((x) => vals[x] === a) ?? ""]?.importance ?? 0;
                      const ib = meta[Object.keys(vals).find((x) => vals[x] === b) ?? ""]?.importance ?? 0;
                      return ib - ia;
                    })
                    .slice(0, 6)
                    .map(([k, v]) => {
                      const fm = meta[k];
                      if (!fm) return null;
                      const pct = Math.min(
                        Math.max(
                          ((v - (fm.min ?? 0)) / Math.max((fm.max ?? 1) - (fm.min ?? 0), 1)) * 100,
                          0
                        ),
                        100
                      );
                      return (
                        <div key={k} className="flex items-center gap-2 mb-2">
                          <div className="text-xs text-slate-500 w-28 truncate">{fm.label}</div>
                          <div className="flex-1 h-1.5 bg-slate-700 rounded-full relative">
                            <div
                              className="h-full rounded-full bg-slate-600 absolute inset-0"
                            />
                            <div
                              className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5
                                rounded-full bg-blue-400 border border-slate-900"
                              style={{
                                left: `${pct}%`,
                                transform: "translateX(-50%) translateY(-50%)",
                              }}
                            />
                          </div>
                          <div className="text-xs text-slate-400 w-16 text-right">
                            {v.toFixed(1)} {fm.unit}
                          </div>
                        </div>
                      );
                    })}
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                icon={<FlaskConical size={32} />}
                message={
                  <>
                    Fill in the mix design parameters
                    <br />
                    and click <strong className="text-white">Predict →</strong>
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
