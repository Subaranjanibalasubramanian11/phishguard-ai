import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CheckCircle2,
  Link2,
  Loader2,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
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
import { RiskGauge } from "../components/RiskGauge";
import { api, getErrorMessage } from "../services/api";

export function UrlScannerPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scan, setScan] = useState(null);

  const handleScan = async (e) => {
    e.preventDefault();
    setError("");
    const trimmed = url.trim();
    if (trimmed.length < 3 || /\s/.test(trimmed)) {
      setError("Please enter a valid URL without spaces.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/scans/url", { url: trimmed });
      setScan(data.scan);
    } catch (err) {
      setError(getErrorMessage(err, "URL scan failed."));
    } finally {
      setLoading(false);
    }
  };

  const shap = scan?.explanation || {};
  const increasing = shap.increasingRisk || [];
  const decreasing = shap.decreasingRisk || [];
  const chartFactors = (shap.topFactors || []).map((f) => ({
    name: f.label || f.feature,
    impact: f.shap_value,
  }));

  return (
    <div className="space-y-6">
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Static URL Inspection & SHAP Explainability
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Analyzes 16 lexical & structural URL features without visiting the target site.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Link2 className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/login or http://192.168.1.45/verify.tk"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : (
              <span>Analyze URL</span>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Quick samples:</span>
          <button
            type="button"
            onClick={() => setUrl("https://www.wikipedia.org/wiki/Information_security")}
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-300 cursor-pointer"
          >
            Safe URL Sample
          </button>
          <button
            type="button"
            onClick={() =>
              setUrl("http://192.168.10.55/paypal-login-verify@secure-update.tk/signin?id=99")
            }
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-rose-300 cursor-pointer"
          >
            Suspicious URL Sample
          </button>
        </div>
      </div>

      {scan && (
        <div className="space-y-6">
          {/* Result Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <PredictionBadge prediction={scan.prediction} />
                    <RiskBadge level={scan.riskLevel} />
                  </div>
                  <p className="text-xs text-slate-400 break-all pt-1">
                    Target: <span className="text-slate-200 font-mono">{scan.targetSummary}</span>
                  </p>
                </div>

                <Link
                  to={`/reports/${scan._id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300"
                >
                  <span>Full Report</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <RiskGauge score={scan.riskScore} riskLevel={scan.riskLevel} />

              <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                {shap.summary}
              </div>
            </div>

            <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  ML Model Confidence
                </p>
                <p className="text-3xl font-bold text-cyan-400 mt-1 tabular-nums">
                  {(scan.mlProbability * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Raw Random Forest phishing probability (kept separate from the 0–100 heuristic Risk Score).
                </p>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-4">
                <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-cyan-400" />
                  <span>Recommended Actions</span>
                </p>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {(scan.recommendations || []).map((rec) => (
                    <li key={rec} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* SHAP Explainability Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-white mb-1">
                SHAP Feature Impact Chart
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Positive values increase phishing risk; negative values support safety
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartFactors} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={150}
                      stroke="#94a3b8"
                      fontSize={11}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "0.75rem",
                        color: "#f8fafc",
                      }}
                    />
                    <Bar dataKey="impact" name="SHAP Value" radius={[0, 4, 4, 0]}>
                      {chartFactors.map((item) => (
                        <Cell
                          key={item.name}
                          fill={item.impact >= 0 ? "#f43f5e" : "#10b981"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-white">
                Plain-English SHAP Breakdown
              </h3>

              <div className="space-y-2">
                <p className="text-xs font-medium text-rose-400 flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4" />
                  <span>Factors Increasing Phishing Risk</span>
                </p>
                {increasing.length === 0 ? (
                  <p className="text-xs text-slate-500">No significant risk-increasing factors.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {increasing.map((f) => (
                      <li
                        key={f.feature}
                        className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-200"
                      >
                        {f.explanation}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4" />
                  <span>Factors Reducing Phishing Risk</span>
                </p>
                {decreasing.length === 0 ? (
                  <p className="text-xs text-slate-500">No risk-reducing factors dominated.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {decreasing.map((f) => (
                      <li
                        key={f.feature}
                        className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-200"
                      >
                        {f.explanation}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
