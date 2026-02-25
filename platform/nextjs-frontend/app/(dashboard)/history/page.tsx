"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { mlApi, PredictionRecord } from "@/lib/api";
import { Card, Spinner, Badge, SectionHeader } from "@/components/ui";
import { strengthGrade } from "@/lib/constants";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

export default function HistoryPage() {
  const { token }  = useAuth();
  const [history, setHistory] = useState<PredictionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    mlApi.history(token)
      .then(setHistory)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Spinner size={40} /></div>;
  }

  const sparkData = [...history].reverse().map((p) => ({ v: p.predicted_strength }));

  return (
    <div className="p-6 space-y-6">
      <SectionHeader
        title="Prediction History"
        sub={`${history.length} saved predictions`}
      />

      {history.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Prediction Trend (chronological)
          </h2>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}   />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis hide />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={(v: unknown) => [`${v as number} MPa`, "Predicted Strength"]}
                />
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#trendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card>
        {history.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            No predictions yet. Head to{" "}
            <a href="/predict" className="text-blue-400 hover:underline">Predict Strength</a>
            {" "}to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700">
                  {["#", "Label", "Predicted", "95% CI", "Grade", "Date"].map((h) => (
                    <th key={h}
                      className="text-left py-2 px-3 text-xs text-slate-500 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((p, i) => {
                  const { label: grade, color } = strengthGrade(p.predicted_strength);
                  return (
                    <tr key={p.id} className="border-b border-slate-800 hover:bg-slate-700/20">
                      <td className="py-2 px-3 text-slate-500 text-xs">{i + 1}</td>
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
                        {new Date(p.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
