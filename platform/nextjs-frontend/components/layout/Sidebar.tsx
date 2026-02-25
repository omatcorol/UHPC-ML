"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, FlaskConical, TrendingUp, Settings2,
  Zap, PieChart, History, FlaskRound, LogOut,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { NAV_ITEMS } from "@/lib/constants";
import { useRouter } from "next/navigation";

const ICON_MAP: Record<string, React.ReactNode> = {
  LayoutDashboard: <LayoutDashboard size={16} />,
  FlaskConical:    <FlaskConical    size={16} />,
  TrendingUp:      <TrendingUp      size={16} />,
  Settings2:       <Settings2       size={16} />,
  Zap:             <Zap             size={16} />,
  PieChart:        <PieChart        size={16} />,
  History:         <History         size={16} />,
};

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router  = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const initial = (user?.full_name || user?.username || "U")[0].toUpperCase();

  return (
    <aside className="w-56 min-h-screen bg-slate-900 border-r border-slate-800 flex flex-col flex-shrink-0">
      {/* Logo */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
            <FlaskRound size={18} className="text-white" />
          </div>
          <div>
            <div className="text-white text-sm font-bold leading-tight">UHPC-ML</div>
            <div className="text-slate-500 text-xs">Platform v1.0</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 flex flex-col gap-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                transition-all w-full
                ${
                  active
                    ? "bg-blue-500/10 text-blue-300 border-l-2 border-blue-500 pl-[10px]"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                }`}
            >
              {ICON_MAP[item.icon]}
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User + Logout */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600
            flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <div className="text-white text-xs font-medium truncate">
              {user?.full_name || user?.username}
            </div>
            <div className="text-slate-500 text-xs truncate">{user?.email || "engineer"}</div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 text-xs text-slate-500 hover:text-red-400
            py-1.5 px-1 transition-colors rounded"
        >
          <LogOut size={13} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
