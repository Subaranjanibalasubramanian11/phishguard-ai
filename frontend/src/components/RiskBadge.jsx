const RISK_STYLES = {
  Low: "bg-[#22C55E]/10 text-[#86EFAC] border-[#22C55E]/30",
  Medium: "bg-[#F59E0B]/10 text-[#FBBF24] border-[#F59E0B]/30",
  High: "bg-[#F97316]/10 text-[#FB923C] border-[#F97316]/30",
  Critical: "bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/30",
};

const PREDICTION_STYLES = {
  Legitimate: "bg-[#22C55E]/10 text-[#86EFAC] border-[#22C55E]/30",
  Phishing: "bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/30",
};

export function RiskBadge({ level }) {
  const style = RISK_STYLES[level] || "bg-[#14221A] text-[#94A39A] border-[#1E3A2A]";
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
    PREDICTION_STYLES[prediction] || "bg-[#14221A] text-[#94A39A] border-[#1E3A2A]";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${style}`}
    >
      {prediction === "Phishing" ? "High-Risk Phishing Signal" : "Likely Legitimate"}
    </span>
  );
}
