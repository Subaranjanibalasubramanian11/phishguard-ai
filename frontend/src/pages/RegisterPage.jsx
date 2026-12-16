import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck, User } from "lucide-react";
import radarBgImg from "../assets/register-radar.png";
import { SpotlightCard } from "../components/reactbits/SpotlightCard";
import { StarBorderButton } from "../components/reactbits/StarBorderButton";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const containerRef = useRef(null);
  const bgParallaxRef = useRef(null);
  const bgImgRef = useRef(null);
  const overlayRef = useRef(null);
  const glowLeftRef = useRef(null);
  const glowRightRef = useRef(null);
  const cardRef = useRef(null);
  const quickXRef = useRef(null);
  const quickYRef = useRef(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) return undefined;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      if (bgImgRef.current) {
        gsap.fromTo(
          bgImgRef.current,
          { scale: 1.06 },
          {
            scale: 1.13,
            duration: 14,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          }
        );
      }

      if (bgParallaxRef.current) {
        quickXRef.current = gsap.quickTo(bgParallaxRef.current, "x", {
          duration: 0.9,
          ease: "power2.out",
        });
        quickYRef.current = gsap.quickTo(bgParallaxRef.current, "y", {
          duration: 0.9,
          ease: "power2.out",
        });
      }

      if (overlayRef.current) {
        gsap.fromTo(
          overlayRef.current,
          { opacity: 0.85 },
          {
            opacity: 1,
            duration: 8,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          }
        );
      }

      if (glowLeftRef.current) {
        gsap.to(glowLeftRef.current, {
          x: 24,
          y: -18,
          scale: 1.08,
          opacity: 0.95,
          duration: 9,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      if (glowRightRef.current) {
        gsap.to(glowRightRef.current, {
          x: -24,
          y: 20,
          scale: 1.08,
          opacity: 0.95,
          duration: 11,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { opacity: 0, scale: 0.94, y: 16 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
          }
        );
      }

      const staggerTargets = gsap.utils.toArray(".gsap-register-stagger");
      if (staggerTargets.length > 0) {
        gsap.fromTo(
          staggerTargets,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.06,
            ease: "power2.out",
            delay: 0.2,
          }
        );
      }
    }, containerRef);

    return () => {
      quickXRef.current = null;
      quickYRef.current = null;
      ctx.revert();
    };
  }, [isAuthenticated]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handlePointerMove = (e) => {
    if (e.pointerType === "touch" || !quickXRef.current || !quickYRef.current) return;
    const normX = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    const normY = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
    const targetX = Math.max(-12, Math.min(12, normX * -24));
    const targetY = Math.max(-12, Math.min(12, normY * -24));
    quickXRef.current(targetX);
    quickYRef.current(targetY);
  };

  const handlePointerLeave = () => {
    if (quickXRef.current && quickYRef.current) {
      quickXRef.current(0);
      quickYRef.current(0);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-8 bg-[#070B14]"
    >
      {/* Oversized full-bleed background illustration layer */}
      <div
        ref={bgParallaxRef}
        aria-hidden="true"
        className="absolute inset-0 will-change-transform pointer-events-none"
      >
        <img
          ref={bgImgRef}
          src={radarBgImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover scale-110 will-change-transform select-none pointer-events-none"
        />
      </div>

      {/* Animated dark gradient overlay */}
      <div
        ref={overlayRef}
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#070B14]/65 via-[#070B14]/45 to-[#0A192F]/65 pointer-events-none"
      />

      {/* Subtle ambient radial glows behind the card */}
      <div
        ref={glowLeftRef}
        aria-hidden="true"
        className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none"
      />
      <div
        ref={glowRightRef}
        aria-hidden="true"
        className="absolute -bottom-24 -right-20 h-96 w-96 rounded-full bg-blue-600/15 blur-3xl pointer-events-none"
      />

      {/* Strictly centered glassmorphic card */}
      <div ref={cardRef} className="relative z-10 w-full max-w-md mx-auto">
        <SpotlightCard className="w-full max-w-md !bg-slate-900/70 backdrop-blur-xl border !border-cyan-400/25 rounded-2xl p-6 sm:p-8 !shadow-[0_24px_64px_rgba(0,0,0,0.65),0_0_32px_rgba(6,182,212,0.12)]">
          <div className="space-y-6">
            <div className="gsap-register-stagger flex items-center justify-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                <ShieldCheck className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-slate-100">
                PhishGuard AI
              </span>
            </div>

            <h1 className="gsap-register-stagger text-2xl sm:text-3xl font-bold tracking-tight text-white text-center">
              Register
            </h1>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="gsap-register-stagger">
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="reg-name"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter full name"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl border border-slate-700/80 bg-slate-950/60 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal transition-all duration-300 focus:outline-none focus:border-cyan-400 focus:bg-slate-950/85 focus:ring-2 focus:ring-cyan-400/25 focus:shadow-[0_0_16px_rgba(6,182,212,0.18)]"
                  />
                </div>
              </div>

              <div className="gsap-register-stagger">
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="reg-email"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl border border-slate-700/80 bg-slate-950/60 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal transition-all duration-300 focus:outline-none focus:border-cyan-400 focus:bg-slate-950/85 focus:ring-2 focus:ring-cyan-400/25 focus:shadow-[0_0_16px_rgba(6,182,212,0.18)]"
                  />
                </div>
              </div>

              <div className="gsap-register-stagger">
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="reg-pass"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl border border-slate-700/80 bg-slate-950/60 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal transition-all duration-300 focus:outline-none focus:border-cyan-400 focus:bg-slate-950/85 focus:ring-2 focus:ring-cyan-400/25 focus:shadow-[0_0_16px_rgba(6,182,212,0.18)]"
                  />
                </div>
              </div>

              <div className="gsap-register-stagger">
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="reg-confirm"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl border border-slate-700/80 bg-slate-950/60 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal transition-all duration-300 focus:outline-none focus:border-cyan-400 focus:bg-slate-950/85 focus:ring-2 focus:ring-cyan-400/25 focus:shadow-[0_0_16px_rgba(6,182,212,0.18)]"
                  />
                </div>
              </div>

              <div className="gsap-register-stagger pt-1">
                <StarBorderButton
                  type="submit"
                  disabled={submitting}
                  className="transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_24px_rgba(6,182,212,0.35)] active:scale-[0.99]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Register</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </StarBorderButton>
              </div>
            </form>

            <p className="gsap-register-stagger text-center text-sm font-normal text-slate-300">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-cyan-400 hover:text-cyan-300 hover:underline underline-offset-4 hover:drop-shadow-[0_0_8px_rgba(34,211,238,0.45)] transition-all duration-200"
              >
                Login
              </Link>
            </p>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
