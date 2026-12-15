export function StarBorderButton({
  children,
  type = "button",
  disabled = false,
  onClick,
  className = "",
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative inline-flex w-full items-center justify-center overflow-hidden rounded-xl p-[1.5px] transition-transform duration-150 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${className}`}
    >
      {/* Animated glowing cyan-to-blue border */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[320%] w-[180%] animate-star-border bg-[conic-gradient(from_0deg,transparent_0deg,transparent_250deg,#06b6d4_300deg,#3b82f6_340deg,transparent_360deg)] opacity-90 group-hover:opacity-100"
      />

      <span className="relative flex w-full items-center justify-center gap-2 rounded-[10.5px] bg-gradient-to-r from-cyan-500/95 to-blue-600/95 px-4 py-2.5 text-sm sm:text-base font-semibold tracking-wide text-white shadow-lg shadow-cyan-500/20 transition-all group-hover:from-cyan-400 group-hover:to-blue-500">
        {children}
      </span>
    </button>
  );
}
