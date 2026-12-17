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
  "/scan/url": "URL Phishing Scanner",
  "/scan/email": "Email Phishing Scanner",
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
      ? "bg-[#00FF88] shadow-[0_0_8px_rgba(0,255,136,0.5)]"
      : health.status === "degraded"
        ? "bg-[#F59E0B]"
        : health.status === "checking"
          ? "bg-[#22C55E] animate-pulse"
          : "bg-[#EF4444]";

  const healthLabel =
    health.status === "ok"
      ? "All Systems Online"
      : health.status === "degraded"
        ? "Partial Service"
        : health.status === "checking"
          ? "Checking Health..."
          : "Backend Offline";

  return (
    <div className="theme-soc-green min-h-screen bg-[#050807] text-[#F0FDF4] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#080F0B] border-r border-[#1E3A2A] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#1E3A2A]">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#22C55E] flex items-center justify-center shadow-[0_0_16px_rgba(34,197,94,0.22)]">
              <ShieldCheck className="h-5 w-5 text-[#050807]" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[#F0FDF4] block leading-none">
                PhishGuard AI
              </span>
              <span className="text-[11px] text-[#86EFAC] font-medium">
                Explainable Threat SOC
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            className="lg:hidden text-[#94A39A] hover:text-[#F0FDF4]"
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
                    ? "bg-[#14221A] text-[#86EFAC] border border-[#22C55E]/40 shadow-[0_0_14px_rgba(34,197,94,0.14)]"
                    : "text-[#94A39A] hover:text-[#F0FDF4] hover:bg-[#14221A]/70 border border-transparent"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#00FF88]" : ""
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1E3A2A] space-y-3">
          <div className="rounded-lg bg-[#101A14] border border-[#1E3A2A] p-3">
            <p className="text-xs font-medium text-[#F0FDF4] truncate">
              {user?.name || "Security Analyst"}
            </p>
            <p className="text-[11px] text-[#94A39A] truncate">{user?.email}</p>
            <span className="mt-1.5 inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#14221A] text-[#86EFAC] border border-[#1E3A2A]">
              Analyst Account
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[#94A39A] bg-[#101A14] hover:bg-[#EF4444]/10 hover:text-[#F87171] border border-[#1E3A2A] hover:border-[#EF4444]/35 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 bg-[#080F0B]/90 backdrop-blur-md border-b border-[#1E3A2A] flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#94A39A] hover:text-[#F0FDF4] hover:bg-[#14221A]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-[#F0FDF4] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/settings"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-[#101A14] border border-[#1E3A2A] hover:border-[#22C55E]/50 text-[#F0FDF4] transition-colors"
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
