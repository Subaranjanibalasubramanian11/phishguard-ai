import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Lock, Mail, User } from "lucide-react";
import radarBgImg from "../assets/register-radar.png";
import {
  AuthGreenInput,
  AuthGreenLayout,
  AuthGreenSubmitButton,
} from "../components/AuthGreenLayout";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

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
    <AuthGreenLayout
      bgImage={radarBgImg}
      title="Register"
      staggerClass="gsap-register-stagger"
    >
      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthGreenInput
          id="reg-name"
          label="Full Name"
          icon={User}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter full name"
          staggerClass="gsap-register-stagger"
        />

        <AuthGreenInput
          id="reg-email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter email"
          staggerClass="gsap-register-stagger"
        />

        <AuthGreenInput
          id="reg-pass"
          label="Password"
          icon={Lock}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          staggerClass="gsap-register-stagger"
          passwordToggle={{
            visible: showPassword,
            onToggle: () => setShowPassword((prev) => !prev),
          }}
        />

        <AuthGreenInput
          id="reg-confirm"
          label="Confirm Password"
          icon={Lock}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm password"
          staggerClass="gsap-register-stagger"
          passwordToggle={{
            visible: showConfirmPassword,
            onToggle: () => setShowConfirmPassword((prev) => !prev),
          }}
        />

        <div className="gsap-register-stagger pt-1">
          <AuthGreenSubmitButton disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>Register</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
              </>
            )}
          </AuthGreenSubmitButton>
        </div>
      </form>

      <p className="gsap-register-stagger text-center text-sm font-normal text-[#94A39A]">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-semibold text-[#00FF88] hover:text-[#86EFAC] hover:underline underline-offset-4 hover:drop-shadow-[0_0_8px_rgba(0,255,136,0.45)] transition-all duration-200"
        >
          Login
        </Link>
      </p>
    </AuthGreenLayout>
  );
}
