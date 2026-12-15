import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  History,
  Link2,
  LogOut,
  MailWarning,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: Activity },
  { to: "/scan/url", label: "URL Scanner", icon: Link2 },
  { to: "/scan/email", label: "Email Scanner", icon: MailWarning },
  { to: "/history", label: "Detection History", icon: History },
  { to: "/analytics", label: "Security Analytics", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];

const PAGE_TITLES = {
  "/dashboard": "Security Overview",
  "/scan/url": "URL Phishing Scanner (SHAP XAI)",
  "/scan/email": "Email Phishing Scanner (LIME XAI)",
  "/history": "Detection History",
  "/analytics": "Security Analytics",
  "/settings": "System Settings & Health",
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({ status: "checking" });

  useEffect(() => {
    let mounted = true;
    async function fetchHealth() {
      try {
        const { data } = await api.get("/health");
        if (mounted) {
          setHealth({
            status: data.status === "ok" ? "ok" : "degraded",
            db: Boolean(data.database?.connected),
            ml: Boolean(data.mlService?.reachable),
          });
        }
      } catch {
        if (mounted) {
          setHealth({ status: "offline", db: false, ml: false });
        }
      }
    }
    fetchHealth();
    const timer = setInterval(fetchHealth, 30000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const pageTitle = location.pathname.startsWith("/reports/")
    ? "Detailed Threat Report"
    : PAGE_TITLES[location.pathname] || "PhishGuard AI";

  const healthDot =
    health.status === "ok"
      ? "bg-emerald-400"
      : health.status === "degraded"
        ? "bg-amber-400"
        : health.status === "checking"
          ? "bg-cyan-400 animate-pulse"
          : "bg-rose-400";

  const healthLabel =
    health.status === "ok"
      ? "All Systems Online"
      : health.status === "degraded"
        ? "Partial Service"
        : health.status === "checking"
          ? "Checking Health..."
          : "Backend Offline";

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0b1528] border-r border-slate-800/80 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-white block leading-none">
                PhishGuard AI
              </span>
              <span className="text-[11px] text-cyan-400 font-medium">
                Explainable Threat SOC
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3">
            <p className="text-xs font-medium text-slate-300 truncate">
              {user?.name || "Security Analyst"}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
            <span className="mt-1.5 inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/20">
              Analyst Account
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-900 hover:bg-rose-500/15 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 bg-[#0b1528]/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-white truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/settings"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900/90 border border-slate-800 hover:border-slate-700 text-slate-300 transition-colors"
            >
              <span className={`h-2 w-2 rounded-full ${healthDot}`} />
              <span className="hidden sm:inline">{healthLabel}</span>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
