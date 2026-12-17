import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MailWarning,
  ShieldAlert,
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

export function EmailScannerPage() {
  const [subject, setSubject] = useState("");
  const [sender, setSender] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scan, setScan] = useState(null);

  const handleScan = async (e) => {
    e.preventDefault();
    setError("");

    if (!subject.trim() && !body.trim()) {
      setError("Please enter at least an email subject or email body.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/scans/email", {
        subject: subject.trim(),
        body: body.trim(),
        sender: sender.trim(),
        reply_to: replyTo.trim(),
      });
      setScan(data.scan);
    } catch (err) {
      setError(getErrorMessage(err, "Email scan failed."));
    } finally {
      setLoading(false);
    }
  };

  const loadPhishingSample = () => {
    setSubject("URGENT: Your Bank Account Has Been Suspended");
    setSender("security@trusted-bank.com");
    setReplyTo("collector@suspicious-domain.xyz");
    setBody(
      "Dear Customer, unauthorized activity was detected on your account. Click https://bit.ly/verify-bank-now immediately to verify your password and confirm billing details within 24 hours."
    );
  };

  const loadSafeSample = () => {
    setSubject("Project Review Meeting Notes");
    setSender("mentor@university.edu");
    setReplyTo("mentor@university.edu");
    setBody(
      "Hi team, attached are the notes from Tuesday's architecture discussion. Please review the updated timeline before Friday's lab session."
    );
  };

  const exp = scan?.explanation || {};
  const heuristics = exp.heuristics || {};
  const topTokens = exp.topTokens || [];
  const tokenChart = topTokens.map((t) => ({
    token: t.token,
    weight: t.weight,
  }));

  return (
    <div className="space-y-6">
      <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F0FDF4]">
              Email Phishing Analysis
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={loadSafeSample}
              className="px-2.5 py-1 rounded-md bg-[#14221A] hover:bg-[#16A34A]/20 border border-[#1E3A2A] text-[#86EFAC] cursor-pointer"
            >
              Safe Email Sample
            </button>
            <button
              type="button"
              onClick={loadPhishingSample}
              className="px-2.5 py-1 rounded-md bg-[#14221A] hover:bg-[#EF4444]/15 border border-[#1E3A2A] text-[#F87171] cursor-pointer"
            >
              Phishing Email Sample
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#F87171] text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleScan} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5 md:col-span-1">
              <label className="text-xs font-medium text-[#F0FDF4]" htmlFor="email-subject">
                Subject
              </label>
              <input
                id="email-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Urgent: Account Verification"
                className="w-full px-3.5 py-2 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-sm text-[#F0FDF4] placeholder-[#94A39A]/70 focus:outline-none focus:border-[#22C55E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#F0FDF4]" htmlFor="email-sender">
                Sender Address (Optional)
              </label>
              <input
                id="email-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder="support@trusted-bank.com"
                className="w-full px-3.5 py-2 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-sm font-mono-data text-[#F0FDF4] placeholder-[#94A39A]/70 focus:outline-none focus:border-[#22C55E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#F0FDF4]" htmlFor="email-reply">
                Reply-To Address (Optional)
              </label>
              <input
                id="email-reply"
                type="text"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="reply@other-domain.xyz"
                className="w-full px-3.5 py-2 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-sm font-mono-data text-[#F0FDF4] placeholder-[#94A39A]/70 focus:outline-none focus:border-[#22C55E]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#F0FDF4]" htmlFor="email-body">
              Email Body
            </label>
            <textarea
              id="email-body"
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Paste suspicious email content here..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-sm text-[#F0FDF4] placeholder-[#94A39A]/70 focus:outline-none focus:border-[#22C55E]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050807] text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-[0_0_16px_rgba(34,197,94,0.2)] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Email...</span>
              </>
            ) : (
              <>
                <MailWarning className="h-4 w-4" />
                <span>Analyze Email</span>
              </>
            )}
          </button>
        </form>
      </div>

      {scan && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <PredictionBadge prediction={scan.prediction} />
                    <RiskBadge level={scan.riskLevel} />
                  </div>
                  <p className="text-xs text-[#94A39A] pt-1">
                    Subject: <span className="text-[#F0FDF4]">{scan.targetSummary}</span>
                  </p>
                </div>

                <Link
                  to={`/reports/${scan._id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14221A] hover:bg-[#16A34A]/20 border border-[#1E3A2A] hover:border-[#22C55E]/40 text-xs font-medium text-[#86EFAC]"
                >
                  <span>Full Report</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <RiskGauge score={scan.riskScore} riskLevel={scan.riskLevel} />

              <div className="p-3.5 rounded-xl bg-[#14221A] border border-[#1E3A2A] text-xs text-[#F0FDF4]">
                {exp.summary}
              </div>
            </div>

            <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#94A39A]">
                  ML Model Confidence
                </p>
                <p className="text-3xl font-bold text-[#22C55E] mt-1 font-mono-data tabular-nums">
                  {(scan.mlProbability * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-[#94A39A] mt-1">
                  Estimated phishing probability (separate from Risk Score).
                </p>
              </div>

              <div className="space-y-2 border-t border-[#1E3A2A] pt-4">
                <p className="text-xs font-semibold text-[#F0FDF4] flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-[#22C55E]" />
                  <span>Recommended Actions</span>
                </p>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#F0FDF4]">
                  Word-Level Impact
                </h3>
                <p className="text-xs text-[#94A39A]">
                  Red tokens push toward phishing; green tokens support legitimate classification
                </p>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tokenChart} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A2A" />
                    <XAxis type="number" stroke="#94A39A" fontSize={11} />
                    <YAxis type="category" dataKey="token" width={110} stroke="#94A39A" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#101A14",
                        borderColor: "#1E3A2A",
                        borderRadius: "0.75rem",
                        color: "#F0FDF4",
                      }}
                    />
                    <Bar dataKey="weight" name="Impact Weight" radius={[0, 4, 4, 0]}>
                      {tokenChart.map((item) => (
                        <Cell
                          key={item.token}
                          fill={item.weight >= 0 ? "#EF4444" : "#22C55E"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-2">
                {topTokens.map((t) => (
                  <span
                    key={t.token}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                      t.weight >= 0
                        ? "bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/30"
                        : "bg-[#22C55E]/10 text-[#86EFAC] border-[#22C55E]/30"
                    }`}
                  >
                    {t.token}{" "}
                    <span className="font-mono-data tabular-nums">
                      ({t.weight >= 0 ? "+" : ""}
                      {t.weight.toFixed(3)})
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-[#101A14] border border-[#1E3A2A] rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#F0FDF4]">
                Header & Structural Heuristic Signals
              </h3>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#14221A] border border-[#1E3A2A]">
                  <p className="text-[#94A39A]">Embedded URLs</p>
                  <p className="text-lg font-bold text-[#F0FDF4] mt-0.5 font-mono-data tabular-nums">
                    {heuristics.embedded_url_count ?? 0}{" "}
                    <span className="text-xs font-normal text-[#F87171]">
                      ({heuristics.suspicious_url_count ?? 0} suspicious)
                    </span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#14221A] border border-[#1E3A2A]">
                  <p className="text-[#94A39A]">Sender / Reply-To</p>
                  <p
                    className={`text-sm font-semibold mt-1 ${
                      heuristics.sender_reply_to_mismatch ? "text-[#F87171]" : "text-[#00FF88]"
                    }`}
                  >
                    {heuristics.sender_reply_to_mismatch ? "Domain Mismatch" : "Consistent / N/A"}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#F0FDF4]">Heuristic Risk Flags</p>
                {(heuristics.heuristic_risk_flags || []).length === 0 ? (
                  <p className="text-xs text-[#94A39A]">
                    No header spoofing or keyword pressure flags triggered.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {heuristics.heuristic_risk_flags.map((flag) => (
                      <li
                        key={flag}
                        className="flex items-start gap-2 p-2.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/25 text-xs text-[#FCD34D]"
                      >
                        <AlertOctagon className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <span>{flag}</span>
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
