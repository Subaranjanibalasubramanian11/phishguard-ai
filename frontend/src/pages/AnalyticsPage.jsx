import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, getErrorMessage } from "../services/api";

const RISK_COLORS = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#f97316",
  Critical: "#f43f5e",
};

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get("/analytics/summary");
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Failed to load analytics."));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72 gap-3 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
        <span className="text-sm">Aggregating MongoDB analytics...</span>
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
  const urlVsEmail = (data?.urlVsEmail || []).map((item) => ({
    ...item,
    channelLabel: item.scanType === "url" ? "URL Scans" : "Email Scans",
  }));
  const riskDistribution = (data?.riskDistribution || []).filter((r) => r.count > 0);
  const dailyTrends = data?.dailyTrends || [];
  const topIndicators = data?.topSuspiciousIndicators || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Analyzed</p>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">
            {summary.totalScans ?? 0}
          </p>
        </div>
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-xs text-slate-400">Phishing Rate</p>
          <p className="text-2xl font-bold text-rose-400 mt-1 tabular-nums">
            {summary.totalScans
              ? `${Math.round((summary.phishingCount / summary.totalScans) * 100)}%`
              : "0%"}
          </p>
        </div>
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-xs text-slate-400">Average Risk Score</p>
          <p className="text-2xl font-bold text-cyan-400 mt-1 tabular-nums">
            {summary.averageRiskScore ?? 0}/100
          </p>
        </div>
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-xs text-slate-400">High/Critical Alerts</p>
          <p className="text-2xl font-bold text-orange-400 mt-1 tabular-nums">
            {summary.highCriticalAlerts ?? 0}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Channel Comparison (URL vs. Email)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Phishing vs. legitimate detections across channels
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={urlVsEmail}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="channelLabel" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Bar dataKey="phishing" name="Phishing" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="legitimate" name="Legitimate" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Risk Severity Breakdown
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Proportional distribution across Low, Medium, High, and Critical
          </p>
          {riskDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              No scan data available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskDistribution}
                    dataKey="count"
                    nameKey="riskLevel"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {riskDistribution.map((entry) => (
                      <Cell
                        key={entry.riskLevel}
                        fill={RISK_COLORS[entry.riskLevel] || "#38bdf8"}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                      color: "#f8fafc",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Daily Threat Volume
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Total scans vs. flagged phishing trends
          </p>
          {dailyTrends.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              No trend points yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyTrends}>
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
                  <Legend />
                  <Line type="monotone" dataKey="total" name="Total Scans" stroke="#38bdf8" strokeWidth={2} />
                  <Line type="monotone" dataKey="phishing" name="Phishing" stroke="#f43f5e" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Most Common Risk Indicators
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Aggregated across all recorded scans
          </p>
          {topIndicators.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              No indicators recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {topIndicators.map((item) => (
                <div
                  key={item.indicator}
                  className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-slate-300">{item.indicator}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-semibold tabular-nums shrink-0">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
