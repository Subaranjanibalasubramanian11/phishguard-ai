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
  Low: "#22C55E",
  Medium: "#F59E0B",
  High: "#F97316",
  Critical: "#EF4444",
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
      <div className="flex items-center justify-center h-72 gap-3 text-[#94A39A]">
        <Loader2 className="h-6 w-6 animate-spin text-[#22C55E]" />
        <span className="text-sm">Loading security telemetry...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#F87171] text-sm">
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
      accent: "text-[#22C55E] bg-[#14221A] border-[#1E3A2A]",
    },
    {
      label: "Phishing Signals",
      value: summary.phishingCount ?? 0,
      sub: `Avg Risk Score: ${summary.averageRiskScore ?? 0}/100`,
      icon: ShieldAlert,
      accent: "text-[#F87171] bg-[#EF4444]/10 border-[#EF4444]/25",
    },
    {
      label: "Legitimate Scans",
      value: summary.legitimateCount ?? 0,
      sub: "Low-risk verified items",
      icon: CheckCircle2,
      accent: "text-[#00FF88] bg-[#22C55E]/10 border-[#22C55E]/25",
    },
    {
      label: "High / Critical Alerts",
      value: summary.highCriticalAlerts ?? 0,
      sub: "Risk Score >= 50",
      icon: AlertTriangle,
      accent: "text-[#FB923C] bg-[#F97316]/10 border-[#F97316]/25",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
        <div>
          <h2 className="text-base font-semibold text-[#F0FDF4]">
            Multi-Channel Threat Workspace
          </h2>
          <p className="text-xs text-[#94A39A] mt-0.5">
            Run static URL inspection with SHAP or Email inspection with LIME explainability.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/scan/url"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#050807] text-xs font-semibold transition-all shadow-[0_0_16px_rgba(34,197,94,0.2)]"
          >
            <Link2 className="h-4 w-4" />
            <span>Scan URL</span>
          </Link>
          <Link
            to="/scan/email"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14221A] hover:bg-[#16A34A]/20 border border-[#1E3A2A] hover:border-[#22C55E]/40 text-[#F0FDF4] text-xs font-semibold transition-colors"
          >
            <MailWarning className="h-4 w-4 text-[#22C55E]" />
            <span>Scan Email</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5 flex items-start justify-between"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#94A39A]">{label}</p>
              <p className="text-2xl font-bold text-[#F0FDF4] font-mono-data tabular-nums">{value}</p>
              <p className="text-[11px] text-[#94A39A]">{sub}</p>
            </div>
            <div className={`p-2.5 rounded-xl border ${accent}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#F0FDF4]">Risk Severity Distribution</h3>
            <p className="text-xs text-[#94A39A]">Breakdown of scanned items by Risk Engine level</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A2A" />
                <XAxis dataKey="riskLevel" stroke="#94A39A" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94A39A" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101A14",
                    borderColor: "#1E3A2A",
                    borderRadius: "0.75rem",
                    color: "#F0FDF4",
                  }}
                />
                <Bar dataKey="count" name="Scans" radius={[6, 6, 0, 0]}>
                  {riskDist.map((entry) => (
                    <Cell
                      key={entry.riskLevel}
                      fill={RISK_BAR_COLORS[entry.riskLevel] || "#22C55E"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#F0FDF4]">Daily Detection Trends</h3>
            <p className="text-xs text-[#94A39A]">Last 14 days of phishing vs. legitimate scans</p>
          </div>
          {dailyTrends.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-[#94A39A] text-xs">
              <p>No scan activity recorded yet.</p>
              <p className="mt-1">Run your first URL or Email scan to populate trends.</p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A2A" />
                  <XAxis dataKey="date" stroke="#94A39A" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94A39A" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101A14",
                      borderColor: "#1E3A2A",
                      borderRadius: "0.75rem",
                      color: "#F0FDF4",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="phishing"
                    name="Phishing"
                    stroke="#EF4444"
                    fill="#EF4444"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="legitimate"
                    name="Legitimate"
                    stroke="#22C55E"
                    fill="#22C55E"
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
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#F0FDF4] mb-1">
            Top Suspicious Indicators
          </h3>
          <p className="text-xs text-[#94A39A] mb-4">
            Most frequent XAI & heuristic signals observed
          </p>
          {topIndicators.length === 0 ? (
            <p className="text-xs text-[#94A39A] py-6 text-center">
              No indicators recorded yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {topIndicators.map((item) => (
                <li
                  key={item.indicator}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-[#14221A] border border-[#1E3A2A] text-xs"
                >
                  <span className="text-[#F0FDF4] leading-relaxed">{item.indicator}</span>
                  <span className="shrink-0 px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#86EFAC] border border-[#22C55E]/25 font-semibold font-mono-data tabular-nums">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-2 bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F0FDF4]">Recent Scan History</h3>
              <p className="text-xs text-[#94A39A]">Click any row to inspect full XAI report</p>
            </div>
            <Link
              to="/history"
              className="text-xs font-medium text-[#22C55E] hover:text-[#86EFAC] inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentScans.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#94A39A]">
              No scans yet. Start with the URL or Email scanner above!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E3A2A] text-[#94A39A]">
                    <th className="pb-2.5 font-medium">Channel</th>
                    <th className="pb-2.5 font-medium">Target</th>
                    <th className="pb-2.5 font-medium">Assessment</th>
                    <th className="pb-2.5 font-medium">Score</th>
                    <th className="pb-2.5 font-medium">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A2A]/70">
                  {recentScans.map((scan) => (
                    <tr
                      key={scan._id}
                      onClick={() => navigate(`/reports/${scan._id}`)}
                      className="hover:bg-[#14221A] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3 uppercase text-[11px] font-semibold text-[#86EFAC]">
                        {scan.scanType}
                      </td>
                      <td className="py-3 pr-3 max-w-[220px] truncate text-[#F0FDF4] font-medium font-mono-data">
                        {scan.targetSummary}
                      </td>
                      <td className="py-3 pr-3">
                        <PredictionBadge prediction={scan.prediction} />
                      </td>
                      <td className="py-3 pr-3 font-mono-data tabular-nums font-semibold text-[#F0FDF4]">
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
