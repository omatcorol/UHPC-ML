export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export const FEATURE_CATEGORIES = [
  "Binders",
  "Nano Materials",
  "Aggregate",
  "Fiber",
  "Mix Fluids",
  "Physical",
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  Binders:         "#3b82f6",
  "Nano Materials": "#8b5cf6",
  Aggregate:       "#f59e0b",
  Fiber:           "#10b981",
  "Mix Fluids":    "#06b6d4",
  Physical:        "#f43f5e",
};

export const GRADE_COLORS: Record<string, string> = {
  "Low Strength":          "#ef4444",
  Standard:                "#f59e0b",
  "High Performance":      "#3b82f6",
  "Very High Performance": "#8b5cf6",
  "Peak Performance":      "#10b981",
};

export type GradeColor = "red" | "amber" | "blue" | "purple" | "green";

export function strengthGrade(mpa: number): { label: string; color: GradeColor } {
  if (mpa < 20) return { label: "Low Strength",          color: "red"    };
  if (mpa < 30) return { label: "Standard",              color: "amber"  };
  if (mpa < 40) return { label: "High Performance",      color: "blue"   };
  if (mpa < 50) return { label: "Very High Performance", color: "purple" };
  return             { label: "Peak Performance",        color: "green"  };
}

export const NAV_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: "LayoutDashboard",
  },
  {
    id: "predict",
    label: "Predict Strength",
    href: "/predict",
    icon: "FlaskConical",
  },
  {
    id: "sensitivity",
    label: "Sensitivity",
    href: "/sensitivity",
    icon: "TrendingUp",
  },
  {
    id: "optimizer",
    label: "What-If Optimizer",
    href: "/optimizer",
    icon: "Settings2",
  },
  {
    id: "impact",
    label: "Component Impact",
    href: "/impact",
    icon: "Zap",
  },
  {
    id: "model",
    label: "Model Analytics",
    href: "/model",
    icon: "PieChart",
  },
  {
    id: "history",
    label: "History",
    href: "/history",
    icon: "History",
  },
] as const;
