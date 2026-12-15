export function CyberGridBackground({ children }) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#070B14] text-slate-100">
      {/* Subtle animated dot & grid overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(rgba(34, 211, 238, 0.22) 1px, transparent 1px), linear-gradient(to right, rgba(30, 41, 59, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 41, 59, 0.35) 1px, transparent 1px)",
          backgroundSize: "32px 32px, 64px 64px, 64px 64px",
        }}
      />

      {/* Soft cyan/blue radial ambient auras */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -left-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl animate-cyber-aura"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-blue-600/15 blur-3xl animate-cyber-aura"
      />

      <div className="relative z-10 min-h-screen flex flex-col">{children}</div>
    </div>
  );
}
