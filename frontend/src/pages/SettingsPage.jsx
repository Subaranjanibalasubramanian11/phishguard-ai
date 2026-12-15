import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Database,
  KeyRound,
  Loader2,
  RefreshCw,
  Server,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, getErrorMessage } from "../services/api";

export function SettingsPage() {
  const { user, token } = useAuth();
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState("");
  const [copied, setCopied] = useState(false);

  const checkHealth = useCallback(async () => {
    setLoadingHealth(true);
    setHealthError("");
    try {
      const { data } = await api.get("/health");
      setHealth(data);
    } catch (err) {
      setHealthError(getErrorMessage(err, "Unable to reach backend /health endpoint."));
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const handleCopyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const maskedToken = token
    ? `${token.slice(0, 16)}••••••••••••••••${token.slice(-12)}`
    : "No active token";

  return (
    <div className="space-y-6 max-w-4xl">
      {/* User Profile */}
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-cyan-400" />
          <h2 className="text-base font-semibold text-white">Analyst Profile</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-slate-400">Name</p>
            <p className="text-sm font-semibold text-white mt-1">{user?.name}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-slate-400">Email</p>
            <p className="text-sm font-semibold text-white mt-1 truncate">{user?.email}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-slate-400">Account Role</p>
            <p className="text-sm font-semibold text-cyan-300 mt-1 uppercase">
              {user?.role || "user"}
            </p>
          </div>
        </div>
      </div>

      {/* Live Service Health */}
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-semibold text-white">Live Service Health</h2>
              <p className="text-xs text-slate-400">
                Real-time connectivity check across Backend (5000), MongoDB (27017), and Flask ML (5001)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={checkHealth}
            disabled={loadingHealth}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
          >
            {loadingHealth ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {healthError ? (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {healthError}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Backend API (5000)</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                  Online
                </span>
              </div>
              <p className="text-slate-300 pt-1">{health?.service || "phishguard-backend"}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 flex items-center gap-1">
                  <Database className="h-3.5 w-3.5" />
                  <span>MongoDB</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    health?.database?.connected
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-rose-500/15 text-rose-400"
                  }`}
                >
                  {health?.database?.connected ? "Connected" : "Disconnected"}
                </span>
              </div>
              <p className="text-slate-300 pt-1">phishguard_ai</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Flask ML (5001)</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    health?.mlService?.reachable
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-amber-500/15 text-amber-400"
                  }`}
                >
                  {health?.mlService?.reachable ? "Reachable" : "Offline"}
                </span>
              </div>
              <p className="text-slate-300 pt-1">
                {health?.mlService?.models_loaded?.url_model &&
                health?.mlService?.models_loaded?.email_model
                  ? "URL + Email XAI Loaded"
                  : "Check ML service status"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Extension JWT Helper */}
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-cyan-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Chrome Extension Sync Token (Optional)
            </h2>
            <p className="text-xs text-slate-400">
              Copy your session JWT token to link extension scans directly to your analyst account.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 font-mono truncate">
            {maskedToken}
          </code>
          <button
            type="button"
            onClick={handleCopyToken}
            disabled={!token}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copy JWT Token</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
