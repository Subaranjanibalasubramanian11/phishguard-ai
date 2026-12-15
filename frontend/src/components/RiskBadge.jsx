const RISK_STYLES = {
  Low: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/30",
  High: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  Critical: "bg-rose-500/10 text-rose-400 border-rose-500/30",
};

const PREDICTION_STYLES = {
  Legitimate: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  Phishing: "bg-rose-500/10 text-rose-300 border-rose-500/30",
};

export function RiskBadge({ level }) {
  const style = RISK_STYLES[level] || "bg-slate-800 text-slate-300 border-slate-700";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {level || "Unknown"}
    </span>
  );
}

export function PredictionBadge({ prediction }) {
  const style =
    PREDICTION_STYLES[prediction] || "bg-slate-800 text-slate-300 border-slate-700";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${style}`}
    >
      {prediction === "Phishing" ? "High-Risk Phishing Signal" : "Likely Legitimate"}
    </span>
  );
}
