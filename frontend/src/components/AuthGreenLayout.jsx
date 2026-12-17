import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";

/**
 * Shared Black + Neon Green glassmorphic shell with GSAP motion for auth pages.
 */
export function AuthGreenLayout({ bgImage, title, staggerClass, children }) {
  const containerRef = useRef(null);
  const bgParallaxRef = useRef(null);
  const bgImgRef = useRef(null);
  const glowLeftRef = useRef(null);
  const glowRightRef = useRef(null);
  const cardRef = useRef(null);
  const glassCardRef = useRef(null);
  const spotOrbRef = useRef(null);
  const laserRef = useRef(null);
  const badgeRef = useRef(null);
  const quickBgXRef = useRef(null);
  const quickBgYRef = useRef(null);
  const quickSpotXRef = useRef(null);
  const quickSpotYRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      if (bgImgRef.current) {
        gsap.fromTo(
          bgImgRef.current,
          { scale: 1.05 },
          {
            scale: 1.11,
            duration: 16,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          }
        );
      }

      if (bgParallaxRef.current) {
        quickBgXRef.current = gsap.quickTo(bgParallaxRef.current, "x", {
          duration: 0.9,
          ease: "power2.out",
        });
        quickBgYRef.current = gsap.quickTo(bgParallaxRef.current, "y", {
          duration: 0.9,
          ease: "power2.out",
        });
      }

      if (spotOrbRef.current) {
        quickSpotXRef.current = gsap.quickTo(spotOrbRef.current, "x", {
          duration: 0.45,
          ease: "power2.out",
        });
        quickSpotYRef.current = gsap.quickTo(spotOrbRef.current, "y", {
          duration: 0.45,
          ease: "power2.out",
        });
      }

      if (glowLeftRef.current) {
        gsap.to(glowLeftRef.current, {
          x: 26,
          y: -20,
          scale: 1.08,
          opacity: 0.95,
          duration: 10,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      if (glowRightRef.current) {
        gsap.to(glowRightRef.current, {
          x: -24,
          y: 22,
          scale: 1.08,
          opacity: 0.95,
          duration: 12,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { opacity: 0, scale: 0.94, y: 18 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
          }
        );
      }

      const staggerTargets = gsap.utils.toArray(`.${staggerClass}`);
      if (staggerTargets.length > 0) {
        gsap.fromTo(
          staggerTargets,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.07,
            ease: "power2.out",
            delay: 0.15,
          }
        );
      }

      if (badgeRef.current) {
        gsap.to(badgeRef.current, {
          boxShadow: "0 0 28px rgba(0, 255, 136, 0.58)",
          scale: 1.04,
          duration: 2.6,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      if (laserRef.current) {
        gsap.fromTo(
          laserRef.current,
          { opacity: 0.45 },
          {
            opacity: 1,
            duration: 3.5,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          }
        );
      }
    }, containerRef);

    return () => {
      quickBgXRef.current = null;
      quickBgYRef.current = null;
      quickSpotXRef.current = null;
      quickSpotYRef.current = null;
      ctx.revert();
    };
  }, [staggerClass]);

  const handleContainerPointerMove = (e) => {
    if (e.pointerType === "touch" || !quickBgXRef.current || !quickBgYRef.current) return;
    const normX = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    const normY = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
    quickBgXRef.current(Math.max(-10, Math.min(10, normX * -20)));
    quickBgYRef.current(Math.max(-10, Math.min(10, normY * -20)));
  };

  const handleContainerPointerLeave = () => {
    if (quickBgXRef.current && quickBgYRef.current) {
      quickBgXRef.current(0);
      quickBgYRef.current(0);
    }
  };

  const handleCardPointerMove = (e) => {
    if (
      e.pointerType === "touch" ||
      !glassCardRef.current ||
      !spotOrbRef.current ||
      !quickSpotXRef.current ||
      !quickSpotYRef.current
    ) {
      return;
    }
    const rect = glassCardRef.current.getBoundingClientRect();
    quickSpotXRef.current(e.clientX - rect.left);
    quickSpotYRef.current(e.clientY - rect.top);
    gsap.to(spotOrbRef.current, { opacity: 1, duration: 0.25, overwrite: "auto" });
  };

  const handleCardPointerLeave = () => {
    if (!spotOrbRef.current) return;
    gsap.to(spotOrbRef.current, { opacity: 0, duration: 0.35, overwrite: "auto" });
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handleContainerPointerMove}
      onPointerLeave={handleContainerPointerLeave}
      className="auth-page-green relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-8 bg-[#050807]"
    >
      {/* Oversized full-bleed background illustration layer */}
      <div
        ref={bgParallaxRef}
        aria-hidden="true"
        className="absolute inset-0 will-change-transform pointer-events-none"
      >
        <img
          ref={bgImgRef}
          src={bgImage}
          alt=""
          className="absolute inset-0 w-full h-full object-cover scale-110 will-change-transform select-none pointer-events-none"
        />
      </div>

      {/* Balanced dark emerald radial vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(5,8,7,0.35)_0%,rgba(5,8,7,0.68)_100%)] pointer-events-none"
      />

      {/* Floating ambient green orbs */}
      <div
        ref={glowLeftRef}
        aria-hidden="true"
        className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-[#22C55E]/12 blur-3xl pointer-events-none"
      />
      <div
        ref={glowRightRef}
        aria-hidden="true"
        className="absolute -bottom-24 -right-20 h-96 w-96 rounded-full bg-[#00FF88]/10 blur-3xl pointer-events-none"
      />

      {/* Strictly centered glassmorphic card */}
      <div ref={cardRef} className="relative z-10 w-full max-w-md mx-auto">
        <div
          ref={glassCardRef}
          onPointerMove={handleCardPointerMove}
          onPointerLeave={handleCardPointerLeave}
          className="relative overflow-hidden w-full bg-[#07100B]/72 backdrop-blur-xl border border-[#22C55E]/30 rounded-2xl p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.8),0_0_40px_rgba(34,197,94,0.12)]"
        >
          {/* 1px top specular laser accent line */}
          <div
            ref={laserRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00FF88]/60 to-transparent"
          />

          {/* Subtle GSAP cursor-follow glass sheen */}
          <div
            ref={spotOrbRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -ml-[210px] -mt-[210px] rounded-full opacity-0"
            style={{
              background:
                "radial-gradient(circle, rgba(34, 197, 94, 0.09) 0%, transparent 65%)",
            }}
          />

          <div className="relative z-10 space-y-6">
            <div className={`${staggerClass} flex items-center justify-center gap-2.5`}>
              <div
                ref={badgeRef}
                className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#00FF88] to-[#16A34A] flex items-center justify-center shadow-[0_0_20px_rgba(34,197,94,0.4)]"
              >
                <ShieldCheck className="h-5 w-5 text-[#050807]" />
              </div>
              <span className="text-lg font-bold tracking-tight text-[#F0FDF4]">
                PhishGuard AI
              </span>
            </div>

            <h1
              className={`${staggerClass} text-2xl sm:text-3xl font-bold tracking-tight text-[#F0FDF4] text-center`}
            >
              {title}
            </h1>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Green-themed auth input field with animated focus icon and optional password toggle.
 */
export function AuthGreenInput({
  id,
  label,
  icon: Icon,
  type = "text",
  autoComplete,
  value,
  onChange,
  placeholder,
  staggerClass,
  passwordToggle,
}) {
  const hasToggle = Boolean(passwordToggle);
  const inputType = hasToggle ? (passwordToggle.visible ? "text" : "password") : type;

  return (
    <div className={staggerClass}>
      <label className="text-sm font-medium text-[#F0FDF4] mb-1.5 block" htmlFor={id}>
        {label}
      </label>
      <div className="relative group">
        <Icon className="h-4 w-4 text-[#86EFAC]/65 group-focus-within:text-[#00FF88] transition-colors duration-200 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type={inputType}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`auth-input-green h-11 w-full pl-10 ${
            hasToggle ? "pr-11" : "pr-3.5"
          } rounded-xl border border-[#1E3A2A] bg-[#0B150F]/85 text-sm sm:text-base font-normal text-[#F0FDF4] placeholder:text-[#6B8073] leading-normal transition-all duration-300 focus:outline-none focus:border-[#22C55E] focus:bg-[#0D1A12]/95 focus:ring-2 focus:ring-[#22C55E]/25 focus:shadow-[0_0_18px_rgba(34,197,94,0.18)]`}
        />
        {hasToggle && (
          <button
            type="button"
            onClick={passwordToggle.onToggle}
            aria-label={passwordToggle.visible ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86EFAC]/65 hover:text-[#00FF88] transition-colors cursor-pointer"
          >
            {passwordToggle.visible ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Primary green submit CTA with GSAP periodic & hover shimmer beam.
 */
export function AuthGreenSubmitButton({ disabled, children }) {
  const shimmerRef = useRef(null);
  const prefersReducedRef = useRef(false);

  useEffect(() => {
    prefersReducedRef.current =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedRef.current || !shimmerRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        shimmerRef.current,
        { xPercent: -160 },
        {
          xPercent: 420,
          duration: 1.15,
          ease: "power2.inOut",
          repeat: -1,
          repeatDelay: 3.35,
        }
      );
    });

    return () => ctx.revert();
  }, []);

  const handleMouseEnter = () => {
    if (disabled || prefersReducedRef.current || !shimmerRef.current) return;
    gsap.fromTo(
      shimmerRef.current,
      { xPercent: -160 },
      { xPercent: 420, duration: 0.9, ease: "power2.out", overwrite: "auto" }
    );
  };

  return (
    <button
      type="submit"
      disabled={disabled}
      onMouseEnter={handleMouseEnter}
      className="group relative overflow-hidden w-full h-11 rounded-xl bg-gradient-to-r from-[#16A34A] via-[#22C55E] to-[#10B981] text-[#050807] font-semibold text-sm sm:text-base tracking-wide inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(34,197,94,0.28)] hover:shadow-[0_10px_30px_rgba(0,255,136,0.38)] hover:scale-[1.015] active:scale-[0.985] transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
    >
      <span
        ref={shimmerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent -skew-x-12"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}
