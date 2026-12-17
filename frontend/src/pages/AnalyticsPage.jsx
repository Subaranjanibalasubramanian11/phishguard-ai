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
  Low: "#22C55E",
  Medium: "#F59E0B",
  High: "#F97316",
  Critical: "#EF4444",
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
      <div className="flex items-center justify-center h-72 gap-3 text-[#94A39A]">
        <Loader2 className="h-6 w-6 animate-spin text-[#22C55E]" />
        <span className="text-sm">Aggregating MongoDB analytics...</span>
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
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-4">
          <p className="text-xs text-[#94A39A]">Total Analyzed</p>
          <p className="text-2xl font-bold text-[#F0FDF4] mt-1 font-mono-data tabular-nums">
            {summary.totalScans ?? 0}
          </p>
        </div>
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-4">
          <p className="text-xs text-[#94A39A]">Phishing Rate</p>
          <p className="text-2xl font-bold text-[#F87171] mt-1 font-mono-data tabular-nums">
            {summary.totalScans
              ? `${Math.round((summary.phishingCount / summary.totalScans) * 100)}%`
              : "0%"}
          </p>
        </div>
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-4">
          <p className="text-xs text-[#94A39A]">Average Risk Score</p>
          <p className="text-2xl font-bold text-[#22C55E] mt-1 font-mono-data tabular-nums">
            {summary.averageRiskScore ?? 0}/100
          </p>
        </div>
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-4">
          <p className="text-xs text-[#94A39A]">High/Critical Alerts</p>
          <p className="text-2xl font-bold text-[#FB923C] mt-1 font-mono-data tabular-nums">
            {summary.highCriticalAlerts ?? 0}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#F0FDF4] mb-1">
            Channel Comparison (URL vs. Email)
          </h3>
          <p className="text-xs text-[#94A39A] mb-4">
            Phishing vs. legitimate detections across channels
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={urlVsEmail}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A2A" />
                <XAxis dataKey="channelLabel" stroke="#94A39A" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94A39A" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101A14",
                    borderColor: "#1E3A2A",
                    borderRadius: "0.75rem",
                    color: "#F0FDF4",
                  }}
                />
                <Legend wrapperStyle={{ color: "#94A39A" }} />
                <Bar dataKey="phishing" name="Phishing" fill="#EF4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="legitimate" name="Legitimate" fill="#22C55E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#F0FDF4] mb-1">
            Risk Severity Breakdown
          </h3>
          <p className="text-xs text-[#94A39A] mb-4">
            Proportional distribution across Low, Medium, High, and Critical
          </p>
          {riskDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#94A39A]">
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
                        fill={RISK_COLORS[entry.riskLevel] || "#22C55E"}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101A14",
                      borderColor: "#1E3A2A",
                      borderRadius: "0.75rem",
                      color: "#F0FDF4",
                    }}
                  />
                  <Legend wrapperStyle={{ color: "#94A39A" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#F0FDF4] mb-1">
            Daily Threat Volume
          </h3>
          <p className="text-xs text-[#94A39A] mb-4">
            Total scans vs. flagged phishing trends
          </p>
          {dailyTrends.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#94A39A]">
              No trend points yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyTrends}>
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
                  <Legend wrapperStyle={{ color: "#94A39A" }} />
                  <Line type="monotone" dataKey="total" name="Total Scans" stroke="#86EFAC" strokeWidth={2} />
                  <Line type="monotone" dataKey="phishing" name="Phishing" stroke="#EF4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#F0FDF4] mb-1">
            Most Common Risk Indicators
          </h3>
          <p className="text-xs text-[#94A39A] mb-4">
            Aggregated across all recorded scans
          </p>
          {topIndicators.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#94A39A]">
              No indicators recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {topIndicators.map((item) => (
                <div
                  key={item.indicator}
                  className="p-3 rounded-xl bg-[#14221A] border border-[#1E3A2A] flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-[#F0FDF4]">{item.indicator}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#86EFAC] border border-[#22C55E]/25 font-semibold font-mono-data tabular-nums shrink-0">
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
