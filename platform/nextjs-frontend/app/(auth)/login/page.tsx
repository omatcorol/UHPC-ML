"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FlaskRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui";

export default function LoginPage() {
  const router      = useRouter();
  const { login }   = useAuth();
  const toast       = useToast();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authApi.login(form.username, form.password);
      login(data.access_token, {
        username:  data.username,
        full_name: data.full_name,
        email:     data.email,
      });
      toast("Welcome back!", "success");
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
      {/* Decorative blobs */}
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="absolute rounded-full opacity-5 pointer-events-none"
          style={{
            background: "#3b82f6",
            width: 300 + i * 120,
            height: 300 + i * 120,
            top: `${-5 + i * 20}%`,
            left: `${-5 + i * 18}%`,
            filter: "blur(70px)",
          }}
        />
      ))}

      <div className="w-full max-w-md relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-4 shadow-lg shadow-blue-500/30">
            <FlaskRound size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">UHPC-ML Platform</h1>
          <p className="text-slate-400 text-sm mt-1">
            Ultra-High Performance Concrete Intelligence
          </p>
        </div>

        {/* Card */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-7 shadow-2xl">
          {/* Tabs */}
          <div className="flex rounded-lg bg-slate-900 p-1 mb-6">
            <div className="flex-1 py-2 rounded-md text-sm font-medium text-center
              bg-blue-600 text-white shadow">
              Sign In
            </div>
            <Link href="/register"
              className="flex-1 py-2 rounded-md text-sm font-medium text-center
                text-slate-400 hover:text-white transition-colors">
              Create Account
            </Link>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 mb-1 block font-medium">
                Username
              </label>
              <input
                value={form.username}
                onChange={set("username")}
                placeholder="engineer_01"
                required
                autoFocus
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2.5
                  text-sm text-slate-100 focus:border-blue-500 focus:outline-none
                  placeholder:text-slate-600 transition-colors"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block font-medium">
                Password
              </label>
              <input
                value={form.password}
                onChange={set("password")}
                type="password"
                placeholder="••••••••"
                required
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2.5
                  text-sm text-slate-100 focus:border-blue-500 focus:outline-none
                  placeholder:text-slate-600 transition-colors"
              />
            </div>

            {error && (
              <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20
                rounded-lg p-3">
                {error}
              </p>
            )}

            <Button
              type="submit"
              loading={loading}
              className="w-full justify-center py-2.5 mt-1"
            >
              Sign In →
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-600 mt-4">
          UHPC-ML Platform v1.0 · Powered by RandomForest
        </p>
      </div>
    </div>
  );
}
