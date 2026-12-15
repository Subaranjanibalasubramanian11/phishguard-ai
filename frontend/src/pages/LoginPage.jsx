import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import shieldBgImg from "../assets/login-shield - Copy.png";
import { SpotlightCard } from "../components/reactbits/SpotlightCard";
import { StarBorderButton } from "../components/reactbits/StarBorderButton";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTarget = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ""}`
    : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in. Check your credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat relative flex items-center justify-center px-4 py-8"
      style={{ backgroundImage: `url(${shieldBgImg})` }}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-[#070B14]/55" />

      <div className="relative z-10 w-full max-w-md">
        <SpotlightCard className="w-full max-w-md bg-slate-900/75 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="space-y-6">
            <div className="flex items-center justify-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                <ShieldCheck className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-slate-100">
                PhishGuard AI
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-center">
              Login
            </h1>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="login-email"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl bg-slate-950/75 border border-slate-800 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  className="text-sm font-medium text-slate-200 mb-1.5 block"
                  htmlFor="login-password"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-11 w-full pl-10 pr-3.5 rounded-xl bg-slate-950/75 border border-slate-800 text-sm sm:text-base font-normal text-white placeholder:text-slate-400 leading-normal focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors"
                  />
                </div>
              </div>

              <div className="pt-1">
                <StarBorderButton type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Logging in...</span>
                    </>
                  ) : (
                    <>
                      <span>Login</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </StarBorderButton>
              </div>
            </form>

            <p className="text-center text-sm font-normal text-slate-300">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                Register
              </Link>
            </p>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
