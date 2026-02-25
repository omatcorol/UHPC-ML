"use client";

import React from "react";
import { strengthGrade, GRADE_COLORS } from "@/lib/constants";

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ size = 32 }: { size?: number }) {
  return (
    <div
      className="rounded-full border-slate-700 border-solid animate-spin"
      style={{
        width: size,
        height: size,
        border: `${size / 10}px solid #334155`,
        borderTopColor: "#3b82f6",
      }}
    />
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-slate-800 border border-slate-700 rounded-xl p-5 ${className}`}
    >
      {children}
    </div>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────────
type BadgeColor = "blue" | "green" | "amber" | "red" | "purple" | "slate";

const BADGE_CLASSES: Record<BadgeColor, string> = {
  blue:   "bg-blue-500/20   text-blue-300   border-blue-500/30",
  green:  "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  amber:  "bg-amber-500/20  text-amber-300  border-amber-500/30",
  red:    "bg-red-500/20    text-red-300    border-red-500/30",
  purple: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  slate:  "bg-slate-500/20  text-slate-300  border-slate-500/30",
};

export function Badge({
  children,
  color = "blue",
}: {
  children: React.ReactNode;
  color?: BadgeColor;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border
        ${BADGE_CLASSES[color]}`}
    >
      {children}
    </span>
  );
}

// ── Button ────────────────────────────────────────────────────────────────────
type BtnVariant = "primary" | "secondary" | "danger" | "ghost" | "success";

const BTN_STYLES: Record<BtnVariant, string> = {
  primary:   "bg-blue-600 hover:bg-blue-500 text-white shadow",
  secondary: "bg-slate-700 hover:bg-slate-600 text-slate-100",
  danger:    "bg-red-600 hover:bg-red-500 text-white",
  ghost:     "hover:bg-slate-700 text-slate-300",
  success:   "bg-emerald-600 hover:bg-emerald-500 text-white",
};

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled = false,
  loading = false,
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  type?: "button" | "submit" | "reset";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm
        transition-all focus:outline-none disabled:opacity-50 cursor-pointer
        ${BTN_STYLES[variant]} ${className}`}
    >
      {loading && (
        <span
          className="rounded-full border-solid animate-spin flex-shrink-0"
          style={{
            width: 14,
            height: 14,
            border: "2px solid rgba(255,255,255,0.3)",
            borderTopColor: "white",
          }}
        />
      )}
      {children}
    </button>
  );
}

// ── NumInput ──────────────────────────────────────────────────────────────────
export function NumInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit = "",
  tip = "",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  tip?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400 font-medium flex items-center gap-1">
        {label}
        {unit && <span className="text-slate-500">({unit})</span>}
      </label>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm
          text-slate-100 focus:border-blue-500 focus:outline-none w-full"
      />
      {tip && <p className="text-xs text-slate-500">{tip}</p>}
    </div>
  );
}

// ── StrengthGauge ─────────────────────────────────────────────────────────────
export function StrengthGauge({
  value,
  low,
  high,
}: {
  value: number;
  low: number;
  high: number;
}) {
  const maxVal = 65;
  const pct = Math.min((value / maxVal) * 100, 100);
  const { label: grade, color: gradeColor } = strengthGrade(value);
  const hex = GRADE_COLORS[grade] ?? "#3b82f6";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2 flex-wrap">
        <span className="text-5xl font-bold tabular-nums" style={{ color: hex }}>
          {value}
        </span>
        <span className="text-xl text-slate-400 mb-1">MPa</span>
        <Badge color={gradeColor}>{grade}</Badge>
      </div>
      <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, #3b82f6, ${hex})`,
          }}
        />
      </div>
      <div className="flex justify-between text-xs text-slate-500">
        <span>95% CI: {low} MPa</span>
        <span>{high} MPa</span>
      </div>
    </div>
  );
}

// ── StatCard ──────────────────────────────────────────────────────────────────
export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = "blue",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  accent?: "blue" | "purple" | "amber" | "green";
}) {
  const bg: Record<string, string> = {
    blue:   "bg-blue-500/20",
    purple: "bg-purple-500/20",
    amber:  "bg-amber-500/20",
    green:  "bg-emerald-500/20",
  };
  const text: Record<string, string> = {
    blue:   "text-blue-400",
    purple: "text-purple-400",
    amber:  "text-amber-400",
    green:  "text-emerald-400",
  };
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 font-medium">{label}</span>
        {icon && (
          <div className={`w-8 h-8 rounded-lg ${bg[accent]} flex items-center justify-center`}>
            <span className={text[accent]}>{icon}</span>
          </div>
        )}
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </Card>
  );
}

// ── SectionHeader ─────────────────────────────────────────────────────────────
export function SectionHeader({
  title,
  sub,
  actions,
}: {
  title: string;
  sub?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between mb-6 gap-4">
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        {sub && <p className="text-slate-400 text-sm mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────
export function EmptyState({
  icon,
  message,
}: {
  icon: React.ReactNode;
  message: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 gap-4">
      <div className="w-16 h-16 rounded-2xl bg-slate-700 flex items-center justify-center text-slate-500">
        {icon}
      </div>
      <p className="text-slate-400 text-sm">{message}</p>
    </div>
  );
}
