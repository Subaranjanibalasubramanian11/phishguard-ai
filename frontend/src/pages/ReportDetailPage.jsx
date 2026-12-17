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
      <div className="flex items-center justify-center h-72 gap-3 text-[#94A39A]">
        <Loader2 className="h-6 w-6 animate-spin text-[#22C55E]" />
        <span className="text-sm">Loading threat assessment report...</span>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="space-y-4">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs text-[#22C55E] hover:text-[#86EFAC]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Detection History</span>
        </Link>
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#F87171] text-sm">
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
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A39A] hover:text-[#86EFAC]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to History</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExport("json")}
            disabled={downloading === "json"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14221A] hover:bg-[#16A34A]/20 border border-[#1E3A2A] hover:border-[#22C55E]/40 text-xs font-medium text-[#F0FDF4] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#22C55E]" />
            <span>{downloading === "json" ? "Exporting..." : "Export JSON"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={downloading === "csv"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-xs font-semibold text-[#050807] shadow-[0_0_16px_rgba(34,197,94,0.2)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading === "csv" ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {/* Metadata & Score */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-[#14221A] border border-[#1E3A2A] text-[#86EFAC] text-xs font-semibold uppercase">
              {scan.channel}
            </span>
            <PredictionBadge prediction={scan.prediction} />
            <RiskBadge level={scan.riskLevel} />
          </div>

          <div>
            <p className="text-xs text-[#94A39A]">Scanned Target</p>
            <p className="text-sm font-mono-data text-[#F0FDF4] break-all mt-1">
              {scan.targetSummary}
            </p>
          </div>

          <RiskGauge score={scan.riskScore} riskLevel={scan.riskLevel} />

          <div className="p-3.5 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-xs text-[#F0FDF4] space-y-1">
            <p className="font-semibold text-[#F0FDF4]">Risk Engine Summary</p>
            <p>{exp.summary}</p>
            {exp.mlSummary && <p className="text-[#94A39A] pt-1">{exp.mlSummary}</p>}
          </div>
        </div>

        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#F0FDF4]">Scan Telemetry</h3>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2 border-b border-[#1E3A2A] pb-2">
              <dt className="text-[#94A39A]">Scan ID</dt>
              <dd className="text-[#F0FDF4] font-mono-data truncate max-w-[160px]">{scan._id}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#1E3A2A] pb-2">
              <dt className="text-[#94A39A]">ML Confidence</dt>
              <dd className="text-[#22C55E] font-semibold font-mono-data tabular-nums">
                {(scan.mlProbability * 100).toFixed(1)}%
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#1E3A2A] pb-2">
              <dt className="text-[#94A39A]">Timestamp</dt>
              <dd className="text-[#F0FDF4] font-mono-data tabular-nums">
                {new Date(scan.createdAt).toLocaleString()}
              </dd>
            </div>
            {scan.senderInfo?.senderDomain && (
              <div className="flex justify-between gap-2 border-b border-[#1E3A2A] pb-2">
                <dt className="text-[#94A39A]">Sender Domain</dt>
                <dd className="text-[#F0FDF4] font-mono-data">{scan.senderInfo.senderDomain}</dd>
              </div>
            )}
            {scan.senderInfo?.replyToDomain && (
              <div className="flex justify-between gap-2">
                <dt className="text-[#94A39A]">Reply-To Domain</dt>
                <dd className="text-[#F0FDF4] font-mono-data">{scan.senderInfo.replyToDomain}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Indicators & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#F0FDF4]">
            {isUrl ? "SHAP Feature Breakdown" : "LIME Word Contributions"}
          </h3>
          {isUrl ? (
            shapFactors.length === 0 ? (
              <p className="text-xs text-[#94A39A]">No SHAP factors available.</p>
            ) : (
              <ul className="space-y-2">
                {shapFactors.map((f) => (
                  <li
                    key={f.feature}
                    className={`p-2.5 rounded-lg border text-xs ${
                      f.shap_value >= 0
                        ? "bg-[#EF4444]/10 border-[#EF4444]/25 text-[#FECACA]"
                        : "bg-[#22C55E]/10 border-[#22C55E]/25 text-[#86EFAC]"
                    }`}
                  >
                    {f.explanation}
                  </li>
                ))}
              </ul>
            )
          ) : limeTokens.length === 0 ? (
            <p className="text-xs text-[#94A39A]">No LIME token weights available.</p>
          ) : (
            <ul className="space-y-2">
              {limeTokens.map((t) => (
                <li
                  key={t.token}
                  className={`p-2.5 rounded-lg border text-xs ${
                    t.weight >= 0
                      ? "bg-[#EF4444]/10 border-[#EF4444]/25 text-[#FECACA]"
                      : "bg-[#22C55E]/10 border-[#22C55E]/25 text-[#86EFAC]"
                  }`}
                >
                  {t.explanation}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#F0FDF4]">Top Risk Indicators</h3>
            {(scan.topIndicators || []).length === 0 ? (
              <p className="text-xs text-[#94A39A]">No risk indicators flagged.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#F0FDF4]">
                {scan.topIndicators.map((ind) => (
                  <li
                    key={ind}
                    className="p-2.5 rounded-lg bg-[#14221A] border border-[#1E3A2A]"
                  >
                    {ind}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-[#1E3A2A] pt-4">
            <h3 className="text-sm font-semibold text-[#F0FDF4] flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-[#22C55E]" />
              <span>Recommended Security Actions</span>
            </h3>
            <ul className="space-y-1.5 text-xs text-[#F0FDF4]">
              {(scan.recommendations || []).map((rec) => (
                <li key={rec} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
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
