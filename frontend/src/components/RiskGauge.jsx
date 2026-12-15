export function RiskGauge({ score = 0, riskLevel = "Low" }) {
  const safeScore = Math.min(100, Math.max(0, Number(score) || 0));

  const barColor =
    riskLevel === "Critical"
      ? "from-rose-500 to-red-600"
      : riskLevel === "High"
        ? "from-orange-400 to-orange-600"
        : riskLevel === "Medium"
          ? "from-amber-400 to-yellow-500"
          : "from-emerald-400 to-teal-500";

  const textColor =
    riskLevel === "Critical"
      ? "text-rose-400"
      : riskLevel === "High"
        ? "text-orange-400"
        : riskLevel === "Medium"
          ? "text-amber-400"
          : "text-emerald-400";

  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            Authoritative Risk Score
          </p>
          <p className={`text-3xl font-bold tabular-nums ${textColor}`}>
            {safeScore}
            <span className="text-sm font-medium text-slate-500"> / 100</span>
          </p>
        </div>
        <span className={`text-xs font-semibold px-2 py-1 rounded bg-slate-900 border border-slate-800 ${textColor}`}>
          {riskLevel} Severity
        </span>
      </div>
      <div className="h-3 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
          style={{ width: `${safeScore}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-slate-500">
        <span>0–24 Low</span>
        <span>25–49 Medium</span>
        <span>50–74 High</span>
        <span>75–100 Critical</span>
      </div>
    </div>
  );
}
