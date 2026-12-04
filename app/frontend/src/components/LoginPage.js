import React, { useState } from "react";
import plannerBg from "../assets/planner-bg.jpg";
import {
  SparkleIcon,
  MailIcon,
  LockIcon,
  UserIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  TargetIcon,
  CalendarIcon,
} from "./Icons";

const ACCOUNTS_KEY = "taskflow_accounts";

const readAccounts = () => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeAccounts = (accounts) => {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
};

const deriveDisplayName = (identifier) => {
  const clean = identifier.trim();
  const base = clean.includes("@") ? clean.split("@")[0] : clean;
  return base
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "Planner User";
};

function LoginPage({ onLogin, bgMood, onChangeMood, moods }) {
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFormError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError("");

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === "signup" && trimmedName.length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (trimmedEmail.length < 3) {
      setFormError("Please enter a valid email address or username.");
      return;
    }

    if (password.length < 4) {
      setFormError("Password must be at least 4 characters long.");
      return;
    }

    const accounts = readAccounts();
    const normalizedId = trimmedEmail.toLowerCase();
    const existing = accounts.find((a) => a.email.toLowerCase() === normalizedId);

    if (mode === "signup") {
      if (existing) {
        setFormError("An account with this email already exists. Please sign in instead.");
        return;
      }
      const newAccount = {
        name: trimmedName,
        email: trimmedEmail,
        password,
        createdAt: new Date().toISOString(),
      };
      writeAccounts([...accounts, newAccount]);
      setSubmitting(true);
      setTimeout(() => {
        onLogin({ name: newAccount.name, email: newAccount.email, role: "Workspace Member" }, remember);
      }, 220);
      return;
    }

    if (existing && existing.password !== password) {
      setFormError("Incorrect password for this account.");
      return;
    }

    const resolvedName = existing ? existing.name : deriveDisplayName(trimmedEmail);
    setSubmitting(true);
    setTimeout(() => {
      onLogin(
        {
          name: resolvedName,
          email: trimmedEmail,
          role: "Workspace Member",
        },
        remember
      );
    }, 220);
  };

  const handleDemoAccess = () => {
    setFormError("");
    setSubmitting(true);
    setTimeout(() => {
      onLogin(
        {
          name: "Alex Mercer",
          email: "demo@taskflow.app",
          role: "Demo Workspace",
        },
        remember
      );
    }, 180);
  };

  return (
    <div
      className={`app auth-shell mood--${bgMood}`}
      style={{ "--planner-bg": `url(${plannerBg})` }}
    >
      <div className="ambient-grid" aria-hidden="true" />

      <div className="auth-topbar">
        <div className="brand">
          <span className="brand-icon-badge">
            <SparkleIcon size={16} />
          </span>
          <div>
            <span className="brand-name">TASKFLOW</span>
            <span className="brand-sub">Focus &amp; Task Studio</span>
          </div>
        </div>

        <div className="mood-switcher" role="group" aria-label="Background mood">
          {moods.map((m) => (
            <button
              key={m}
              type="button"
              className={`mood-btn ${bgMood === m ? "mood-btn--active" : ""}`}
              onClick={() => onChangeMood(m)}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="auth-container">
        <section className="auth-hero">
          <div className="auth-pill">
            <span className="auth-pill-dot" />
            Dark Glass Productivity Workspace
          </div>

          <h1 className="auth-hero-title">
            Turn daily chaos into calm, focused momentum.
          </h1>
          <p className="auth-hero-copy">
            Plan smarter with AI-assisted task parsing, spotlight your single highest-impact priority,
            and keep every deadline crystal clear.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <TargetIcon size={18} />
              </span>
              <div>
                <strong>One Thing Today &amp; Top 3</strong>
                <p>Automatically surfaces overdue and high-priority tasks so you know where to start.</p>
              </div>
            </div>

            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <SparkleIcon size={18} />
              </span>
              <div>
                <strong>Hawkins AI Brain Dump</strong>
                <p>Drop a rough thought to extract priority, category, and due dates—or build a focus plan.</p>
              </div>
            </div>

            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CalendarIcon size={18} />
              </span>
              <div>
                <strong>Bare Minimum &amp; Analytics</strong>
                <p>Filter down to essentials on busy days and track progress in real time.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="auth-card-wrap">
          <div className="auth-card">
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={`auth-tab ${mode === "signin" ? "auth-tab--active" : ""}`}
                onClick={() => switchMode("signin")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={`auth-tab ${mode === "signup" ? "auth-tab--active" : ""}`}
                onClick={() => switchMode("signup")}
              >
                Create Account
              </button>
            </div>

            <div className="auth-card-header">
              <h2>{mode === "signin" ? "Welcome back" : "Create your workspace"}</h2>
              <p>
                {mode === "signin"
                  ? "Sign in to access your tasks, analytics, and AI focus plans."
                  : "Set up a local profile to personalize your TaskFlow dashboard."}
              </p>
            </div>

            {formError && (
              <div className="error-banner auth-error" role="alert">
                {formError}
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {mode === "signup" && (
                <label className="auth-field">
                  <span className="auth-label">Full name</span>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon">
                      <UserIcon size={16} />
                    </span>
                    <input
                      type="text"
                      className="auth-input"
                      placeholder="Alex Mercer"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                    />
                  </div>
                </label>
              )}

              <label className="auth-field">
                <span className="auth-label">Email or username</span>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <MailIcon size={16} />
                  </span>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                  />
                </div>
              </label>

              <label className="auth-field">
                <span className="auth-label">Password</span>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <LockIcon size={16} />
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    className="auth-input auth-input--password"
                    placeholder="Enter password (min 4 chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                </div>
              </label>

              <div className="auth-row">
                <label className="auth-checkbox">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span>Keep me signed in</span>
                </label>
                <span className="auth-session-note">Local session</span>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={submitting}>
                <span>
                  {submitting
                    ? "Entering Workspace..."
                    : mode === "signin"
                    ? "Sign In to TaskFlow"
                    : "Create & Enter Workspace"}
                </span>
                <ArrowRightIcon size={16} />
              </button>
            </form>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button
              type="button"
              className="auth-demo-btn"
              onClick={handleDemoAccess}
              disabled={submitting}
            >
              <SparkleIcon size={15} />
              <span>Continue as Demo User</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default LoginPage;
