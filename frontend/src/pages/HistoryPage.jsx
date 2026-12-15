import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Search,
} from "lucide-react";
import { PredictionBadge, RiskBadge } from "../components/RiskBadge";
import { api, downloadScanReport, getErrorMessage } from "../services/api";

export function HistoryPage() {
  const [scans, setScans] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [q, setQ] = useState("");
  const [scanType, setScanType] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [prediction, setPrediction] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [order, setOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportingId, setExportingId] = useState("");

  const fetchScans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 10, sortBy, order };
      if (q.trim()) params.q = q.trim();
      if (scanType) params.scanType = scanType;
      if (riskLevel) params.riskLevel = riskLevel;
      if (prediction) params.prediction = prediction;

      const { data } = await api.get("/scans", { params });
      setScans(data.scans || []);
      setPagination(data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load scan history."));
    } finally {
      setLoading(false);
    }
  }, [page, q, scanType, riskLevel, prediction, sortBy, order]);

  useEffect(() => {
    fetchScans();
  }, [fetchScans]);

  const handleQuickExport = async (scanId, format) => {
    setExportingId(`${scanId}-${format}`);
    try {
      await downloadScanReport(scanId, format);
    } catch (err) {
      setError(getErrorMessage(err, "Report export failed."));
    } finally {
      setExportingId("");
    }
  };

  const resetFilters = () => {
    setQ("");
    setScanType("");
    setRiskLevel("");
    setPrediction("");
    setSortBy("createdAt");
    setOrder("desc");
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search URL or email subject..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <select
            value={scanType}
            onChange={(e) => {
              setScanType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Channels</option>
            <option value="url">URL</option>
            <option value="email">Email</option>
          </select>

          <select
            value={riskLevel}
            onChange={(e) => {
              setRiskLevel(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Severities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>

          <select
            value={prediction}
            onChange={(e) => {
              setPrediction(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Assessments</option>
            <option value="Phishing">Phishing Signal</option>
            <option value="Legitimate">Legitimate</option>
          </select>

          <select
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(":");
              setSortBy(field);
              setOrder(dir);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="riskScore:desc">Highest Risk First</option>
            <option value="riskScore:asc">Lowest Risk First</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing <strong className="text-slate-200">{scans.length}</strong> of{" "}
            <strong className="text-slate-200">{pagination.total}</strong> total scans
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-[#0b1528] border border-slate-800/80 rounded-2xl p-5">
        {loading ? (
          <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
            <span className="text-xs">Loading scan records...</span>
          </div>
        ) : scans.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-500">
            No matching scans found. Try adjusting filters or run a new scan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-3 font-medium">Type</th>
                  <th className="pb-3 font-medium">Target</th>
                  <th className="pb-3 font-medium">Assessment</th>
                  <th className="pb-3 font-medium">ML Prob</th>
                  <th className="pb-3 font-medium">Risk Score</th>
                  <th className="pb-3 font-medium">Severity</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {scans.map((scan) => (
                  <tr key={scan._id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3 uppercase font-semibold text-cyan-300">
                      {scan.scanType}
                    </td>
                    <td className="py-3 pr-3 max-w-[230px] truncate text-slate-200 font-medium">
                      {scan.targetSummary}
                    </td>
                    <td className="py-3 pr-3">
                      <PredictionBadge prediction={scan.prediction} />
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-slate-300">
                      {(scan.mlProbability * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 pr-3 tabular-nums font-semibold text-white">
                      {scan.riskScore}/100
                    </td>
                    <td className="py-3 pr-3">
                      <RiskBadge level={scan.riskLevel} />
                    </td>
                    <td className="py-3 pr-3 text-slate-400 whitespace-nowrap">
                      {new Date(scan.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/reports/${scan._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300"
                        >
                          <span>View</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleQuickExport(scan._id, "json")}
                          disabled={exportingId === `${scan._id}-json`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                          title="Export JSON"
                        >
                          <Download className="h-3 w-3" />
                          <span>JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickExport(scan._id, "csv")}
                          disabled={exportingId === `${scan._id}-csv`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                          title="Export CSV"
                        >
                          <Download className="h-3 w-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
