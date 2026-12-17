import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import shieldBgImg from "../assets/login-shield - Copy.png";
import {
  AuthGreenInput,
  AuthGreenLayout,
  AuthGreenSubmitButton,
} from "../components/AuthGreenLayout";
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
  const [showPassword, setShowPassword] = useState(false);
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
    <AuthGreenLayout
      bgImage={shieldBgImg}
      title="Login"
      staggerClass="gsap-login-stagger"
    >
      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthGreenInput
          id="login-email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter email"
          staggerClass="gsap-login-stagger"
        />

        <AuthGreenInput
          id="login-password"
          label="Password"
          icon={Lock}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          staggerClass="gsap-login-stagger"
          passwordToggle={{
            visible: showPassword,
            onToggle: () => setShowPassword((prev) => !prev),
          }}
        />

        <div className="gsap-login-stagger pt-1">
          <AuthGreenSubmitButton disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Logging in...</span>
              </>
            ) : (
              <>
                <span>Login</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
              </>
            )}
          </AuthGreenSubmitButton>
        </div>
      </form>

      <p className="gsap-login-stagger text-center text-sm font-normal text-[#94A39A]">
        Don&apos;t have an account?{" "}
        <Link
          to="/register"
          className="font-semibold text-[#00FF88] hover:text-[#86EFAC] hover:underline underline-offset-4 hover:drop-shadow-[0_0_8px_rgba(0,255,136,0.45)] transition-all duration-200"
        >
          Register
        </Link>
      </p>
    </AuthGreenLayout>
  );
}
