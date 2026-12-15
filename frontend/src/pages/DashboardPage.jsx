import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Link2,
  Loader2,
  MailWarning,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PredictionBadge, RiskBadge } from "../components/RiskBadge";
import { api, getErrorMessage } from "../services/api";

const RISK_BAR_COLORS = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#f97316",
  Critical: "#f43f5e",
};

export function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      try {
        const res = await api.get("/analytics/summary");
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Failed to load dashboard metrics."));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72 gap-3 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
        <span className="text-sm">Loading security telemetry...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {error}
      </div>
    );
  }

  const summary = data?.summary || {};
  const urlStats = data?.urlVsEmail?.find((c) => c.scanType === "url") || { total: 0 };
  const emailStats = data?.urlVsEmail?.find((c) => c.scanType === "email") || { total: 0 };
  const riskDist = data?.riskDistribution || [];
  const dailyTrends = data?.dailyTrends || [];
  const topIndicators = data?.topSuspiciousIndicators || [];
  const recentScans = data?.recentScans || [];

  const kpis = [
    {
      label: "Total Scans",
      value: summary.totalScans ?? 0,
      sub: `${urlStats.total} URL · ${emailStats.total} Email`,
      icon: ShieldCheck,
      accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    },
    {
      label: "Phishing Signals",
      value: summary.phishingCount ?? 0,
      sub: `Avg Risk Score: ${summary.averageRiskScore ?? 0}/100`,
      icon: ShieldAlert,
      accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      label: "Legitimate Scans",
      value: summary.legitimateCount ?? 0,
      sub: "Low-risk verified items",
      icon: CheckCircle2,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "High / Critical Alerts",
      value: summary.highCriticalAlerts ?? 0,
      sub: "Risk Score >= 50",
      icon: AlertTriangle,
      accent: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
        <div>
          <h2 className="text-base font-semibold text-white">
            Multi-Channel Threat Workspace
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Run static URL inspection with SHAP or Email inspection with LIME explainability.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/scan/url"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-semibold transition-all"
          >
            <Link2 className="h-4 w-4" />
            <span>Scan URL</span>
          </Link>
          <Link
            to="/scan/email"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            <MailWarning className="h-4 w-4 text-cyan-400" />
            <span>Scan Email</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5 flex items-start justify-between"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-400">{label}</p>
              <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
              <p className="text-[11px] text-slate-500">{sub}</p>
            </div>
            <div className={`p-2.5 rounded-xl border ${accent}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">Risk Severity Distribution</h3>
            <p className="text-xs text-slate-400">Breakdown of scanned items by Risk Engine level</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="riskLevel" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="count" name="Scans" radius={[6, 6, 0, 0]}>
                  {riskDist.map((entry) => (
                    <Cell
                      key={entry.riskLevel}
                      fill={RISK_BAR_COLORS[entry.riskLevel] || "#38bdf8"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">Daily Detection Trends</h3>
            <p className="text-xs text-slate-400">Last 14 days of phishing vs. legitimate scans</p>
          </div>
          {dailyTrends.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 text-xs">
              <p>No scan activity recorded yet.</p>
              <p className="mt-1">Run your first URL or Email scan to populate trends.</p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                      color: "#f8fafc",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="phishing"
                    name="Phishing"
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="legitimate"
                    name="Legitimate"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Top Indicators + Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Top Suspicious Indicators
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Most frequent XAI & heuristic signals observed
          </p>
          {topIndicators.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No indicators recorded yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {topIndicators.map((item) => (
                <li
                  key={item.indicator}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-slate-900/70 border border-slate-800/80 text-xs"
                >
                  <span className="text-slate-300 leading-relaxed">{item.indicator}</span>
                  <span className="shrink-0 px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold tabular-nums">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-2 bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Recent Scan History</h3>
              <p className="text-xs text-slate-400">Click any row to inspect full XAI report</p>
            </div>
            <Link
              to="/history"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentScans.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              No scans yet. Start with the URL or Email scanner above!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="pb-2.5 font-medium">Channel</th>
                    <th className="pb-2.5 font-medium">Target</th>
                    <th className="pb-2.5 font-medium">Assessment</th>
                    <th className="pb-2.5 font-medium">Score</th>
                    <th className="pb-2.5 font-medium">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentScans.map((scan) => (
                    <tr
                      key={scan._id}
                      onClick={() => navigate(`/reports/${scan._id}`)}
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3 uppercase text-[11px] font-semibold text-cyan-300">
                        {scan.scanType}
                      </td>
                      <td className="py-3 pr-3 max-w-[220px] truncate text-slate-200 font-medium">
                        {scan.targetSummary}
                      </td>
                      <td className="py-3 pr-3">
                        <PredictionBadge prediction={scan.prediction} />
                      </td>
                      <td className="py-3 pr-3 tabular-nums font-semibold text-white">
                        {scan.riskScore}/100
                      </td>
                      <td className="py-3">
                        <RiskBadge level={scan.riskLevel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
