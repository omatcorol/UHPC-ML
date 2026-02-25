"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

type ToastType = "info" | "success" | "error" | "warning";
type Toast = { id: number; msg: string; type: ToastType };

const ToastContext = createContext<((msg: string, type?: ToastType) => void) | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const add = useCallback((msg: string, type: ToastType = "info") => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const bg: Record<ToastType, string> = {
    info:    "bg-blue-600",
    success: "bg-emerald-600",
    error:   "bg-red-600",
    warning: "bg-amber-600",
  };

  return (
    <ToastContext.Provider value={add}>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`${bg[t.type]} text-white px-4 py-3 rounded-lg shadow-lg text-sm max-w-xs
              animate-in slide-in-from-right-5 duration-300`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
