export function RiskGauge({ score = 0, riskLevel = "Low" }) {
  const safeScore = Math.min(100, Math.max(0, Number(score) || 0));

  const barColor =
    riskLevel === "Critical"
      ? "from-[#EF4444] to-[#DC2626]"
      : riskLevel === "High"
        ? "from-[#F97316] to-[#EA580C]"
        : riskLevel === "Medium"
          ? "from-[#F59E0B] to-[#D97706]"
          : "from-[#22C55E] to-[#00FF88]";

  const textColor =
    riskLevel === "Critical"
      ? "text-[#F87171]"
      : riskLevel === "High"
        ? "text-[#FB923C]"
        : riskLevel === "Medium"
          ? "text-[#FBBF24]"
          : "text-[#00FF88]";

  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#94A39A]">
            Authoritative Risk Score
          </p>
          <p className={`text-3xl font-bold font-mono-data tabular-nums ${textColor}`}>
            {safeScore}
            <span className="text-sm font-medium text-[#94A39A]"> / 100</span>
          </p>
        </div>
        <span className={`text-xs font-semibold px-2 py-1 rounded bg-[#14221A] border border-[#1E3A2A] ${textColor}`}>
          {riskLevel} Severity
        </span>
      </div>
      <div className="h-3 w-full rounded-full bg-[#14221A] border border-[#1E3A2A] overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
          style={{ width: `${safeScore}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-[#94A39A]">
        <span>0–24 Low</span>
        <span>25–49 Medium</span>
        <span>50–74 High</span>
        <span>75–100 Critical</span>
      </div>
    </div>
  );
}
