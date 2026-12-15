import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { PredictionBadge, RiskBadge } from "../components/RiskBadge";
import { RiskGauge } from "../components/RiskGauge";
import { api, downloadScanReport, getErrorMessage } from "../services/api";

export function ReportDetailPage() {
  const { id } = useParams();
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    let active = true;
    async function loadReport() {
      try {
        const { data } = await api.get(`/scans/${id}`);
        if (active) setScan(data.scan);
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Unable to load scan report."));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReport();
    return () => {
      active = false;
    };
  }, [id]);

  const handleExport = async (format) => {
    setDownloading(format);
    try {
      await downloadScanReport(id, format);
    } catch (err) {
      setError(getErrorMessage(err, "Export failed."));
    } finally {
      setDownloading("");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72 gap-3 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
        <span className="text-sm">Loading threat assessment report...</span>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="space-y-4">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Detection History</span>
        </Link>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error || "Report not found."}
        </div>
      </div>
    );
  }

  const exp = scan.explanation || {};
  const isUrl = scan.scanType === "url";
  const shapFactors = exp.topFactors || [];
  const limeTokens = exp.topTokens || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-cyan-300"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to History</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExport("json")}
            disabled={downloading === "json"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            <span>{downloading === "json" ? "Exporting..." : "Export JSON"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={downloading === "csv"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading === "csv" ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {/* Metadata & Score */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-slate-800 text-cyan-300 text-xs font-semibold uppercase">
              {scan.channel}
            </span>
            <PredictionBadge prediction={scan.prediction} />
            <RiskBadge level={scan.riskLevel} />
          </div>

          <div>
            <p className="text-xs text-slate-400">Scanned Target</p>
            <p className="text-sm font-mono text-white break-all mt-1">
              {scan.targetSummary}
            </p>
          </div>

          <RiskGauge score={scan.riskScore} riskLevel={scan.riskLevel} />

          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 space-y-1">
            <p className="font-semibold text-white">Risk Engine Summary</p>
            <p>{exp.summary}</p>
            {exp.mlSummary && <p className="text-slate-400 pt-1">{exp.mlSummary}</p>}
          </div>
        </div>

        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white">Scan Telemetry</h3>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2 border-b border-slate-800/70 pb-2">
              <dt className="text-slate-400">Scan ID</dt>
              <dd className="text-slate-200 font-mono truncate max-w-[160px]">{scan._id}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-800/70 pb-2">
              <dt className="text-slate-400">ML Confidence</dt>
              <dd className="text-cyan-400 font-semibold tabular-nums">
                {(scan.mlProbability * 100).toFixed(1)}%
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-800/70 pb-2">
              <dt className="text-slate-400">Timestamp</dt>
              <dd className="text-slate-200">
                {new Date(scan.createdAt).toLocaleString()}
              </dd>
            </div>
            {scan.senderInfo?.senderDomain && (
              <div className="flex justify-between gap-2 border-b border-slate-800/70 pb-2">
                <dt className="text-slate-400">Sender Domain</dt>
                <dd className="text-slate-200 font-mono">{scan.senderInfo.senderDomain}</dd>
              </div>
            )}
            {scan.senderInfo?.replyToDomain && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Reply-To Domain</dt>
                <dd className="text-slate-200 font-mono">{scan.senderInfo.replyToDomain}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Indicators & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            {isUrl ? "SHAP Feature Breakdown" : "LIME Word Contributions"}
          </h3>
          {isUrl ? (
            shapFactors.length === 0 ? (
              <p className="text-xs text-slate-500">No SHAP factors available.</p>
            ) : (
              <ul className="space-y-2">
                {shapFactors.map((f) => (
                  <li
                    key={f.feature}
                    className={`p-2.5 rounded-lg border text-xs ${
                      f.shap_value >= 0
                        ? "bg-rose-500/10 border-rose-500/20 text-rose-200"
                        : "bg-emerald-500/10 border-emerald-500/20 text-emerald-200"
                    }`}
                  >
                    {f.explanation}
                  </li>
                ))}
              </ul>
            )
          ) : limeTokens.length === 0 ? (
            <p className="text-xs text-slate-500">No LIME token weights available.</p>
          ) : (
            <ul className="space-y-2">
              {limeTokens.map((t) => (
                <li
                  key={t.token}
                  className={`p-2.5 rounded-lg border text-xs ${
                    t.weight >= 0
                      ? "bg-rose-500/10 border-rose-500/20 text-rose-200"
                      : "bg-emerald-500/10 border-emerald-500/20 text-emerald-200"
                  }`}
                >
                  {t.explanation}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Top Risk Indicators</h3>
            {(scan.topIndicators || []).length === 0 ? (
              <p className="text-xs text-slate-500">No risk indicators flagged.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-slate-300">
                {scan.topIndicators.map((ind) => (
                  <li
                    key={ind}
                    className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800"
                  >
                    {ind}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-cyan-400" />
              <span>Recommended Security Actions</span>
            </h3>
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
    </div>
  );
}
