"use client";

import React, { useId, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Cloud,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";

interface AuthSyncPanelProps {
  onAuthenticated?: () => void;
  compact?: boolean;
}

type AuthTab = "password" | "magic";
type PasswordMode = "signin" | "signup";

interface FeedbackState {
  ok: boolean;
  message: string;
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.7-5.5 3.7-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.6 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#4285F4"
        d="M21.2 10.6H12v3.9h5.5c-.3 1.4-1.1 2.5-2.3 3.2l3.5 2.7c2-1.9 3.1-4.6 3.1-7.9 0-.6-.1-1.3-.2-1.9Z"
      />
      <path
        fill="#FBBC05"
        d="M5.9 14.4c-.2-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4L2.3 6.8C1.6 8.3 1.2 10.1 1.2 12s.4 3.7 1.1 5.2l3.6-2.8Z"
      />
      <path
        fill="#34A853"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.3l-3.5-2.7c-.9.6-2 1-2.9 1-2.7 0-5-1.8-5.8-4.3l-3.6 2.8c1.6 3.3 5 5.5 9.4 5.5Z"
      />
    </svg>
  );
}

export function AuthSyncPanel({ onAuthenticated, compact = false }: AuthSyncPanelProps) {
  const idPrefix = useId();
  const { resolvedTheme } = useTheme();
  const { dict, interpolate } = useLanguage();
  const {
    cloudAvailable,
    cloudEmail,
    googleOAuthEnabled,
    storageError,
    retryCloudSync,
    sendMagicLink,
    verifyEmailOtp,
    signInWithPassword,
    signUpWithPassword,
    updateAccountPassword,
    signInWithGoogle,
    signOutCloud,
  } = useGame();

  // Signed-in controls
  const [retrying, setRetrying] = useState(false);
  const [showUpdatePassword, setShowUpdatePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordUpdateFeedback, setPasswordUpdateFeedback] = useState<FeedbackState | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Signed-out controls
  const [activeTab, setActiveTab] = useState<AuthTab>("password");
  const [passwordMode, setPasswordMode] = useState<PasswordMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [showVerifySection, setShowVerifySection] = useState(false);
  const [awaitingSignupConfirmation, setAwaitingSignupConfirmation] = useState(false);
  const [busyAction, setBusyAction] = useState<
    null | "google" | "password" | "magic" | "verify"
  >(null);
  const [googleFeedback, setGoogleFeedback] = useState<FeedbackState | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const isBusy = busyAction !== null;
  const isLight = resolvedTheme === "light";
  const amberCtaText = isLight ? "text-[#FFFDF9]" : "text-[#141210]";

  const inputClass =
    "w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 transition-colors focus:border-amber-lantern/75 focus:outline-none";

  async function handleRetrySync() {
    setRetrying(true);
    try {
      await retryCloudSync();
    } finally {
      setRetrying(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPasswordUpdateFeedback({
        ok: false,
        message: dict.auth.passwordTooShort,
      });
      return;
    }
    setUpdatingPassword(true);
    setPasswordUpdateFeedback(null);
    try {
      const res = await updateAccountPassword(newPassword);
      setPasswordUpdateFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setNewPassword("");
      }
    } finally {
      setUpdatingPassword(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOutCloud();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleGoogleSignIn() {
    setBusyAction("google");
    setGoogleFeedback(null);
    setFeedback(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok || res.message) {
        setGoogleFeedback({ ok: res.ok, message: res.message });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) return;

    setBusyAction("password");
    setFeedback(null);
    setGoogleFeedback(null);
    try {
      const res =
        passwordMode === "signin"
          ? await signInWithPassword(trimmedEmail, password)
          : await signUpWithPassword(trimmedEmail, password);

      setFeedback({ ok: res.ok, message: res.message });

      if (res.ok && res.needsConfirmation) {
        setAwaitingSignupConfirmation(true);
      } else if (res.ok) {
        setAwaitingSignupConfirmation(false);
        setPassword("");
        setOtpInput("");
        onAuthenticated?.();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    setBusyAction("magic");
    setFeedback(null);
    setGoogleFeedback(null);
    try {
      const res = await sendMagicLink(trimmedEmail);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setShowVerifySection(true);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedCode = otpInput.trim();
    if (!trimmedEmail || !trimmedCode) return;

    setBusyAction("verify");
    setFeedback(null);
    try {
      const res = await verifyEmailOtp(trimmedEmail, trimmedCode);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setOtpInput("");
        setAwaitingSignupConfirmation(false);
        onAuthenticated?.();
      }
    } finally {
      setBusyAction(null);
    }
  }

  if (cloudEmail) {
    const updatePasswordPanelId = `${idPrefix}-update-pw-panel`;
    const newPasswordInputId = `${idPrefix}-new-pw`;

    return (
      <div className={compact ? "space-y-3" : "space-y-4"}>
        {/* Connected status card */}
        <div className="flex items-start gap-3 rounded-xl border border-gold/30 bg-tavern-surface px-3.5 py-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-verdant/15 text-verdant">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium tracking-wider uppercase text-gold">
              {dict.auth.cloudSyncActive}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-parchment">
              {interpolate(dict.auth.syncedAs, { email: cloudEmail })}
            </p>
          </div>
        </div>

        {/* Retry sync when storage error is active */}
        {storageError && (
          <div
            role="status"
            className="flex flex-col gap-2.5 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-xs text-crimson"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{storageError}</span>
            </div>
            <button
              type="button"
              onClick={handleRetrySync}
              disabled={retrying}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-crimson/40 bg-tavern-walnut px-3 py-2 text-xs font-semibold text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {retrying ? dict.auth.retryingSync : dict.auth.retryCloudSync}
            </button>
          </div>
        )}

        {/* Collapsible Set / Update Password disclosure */}
        <div className="rounded-xl border border-tavern-border bg-tavern-surface">
          <button
            type="button"
            aria-expanded={showUpdatePassword}
            aria-controls={updatePasswordPanelId}
            onClick={() => {
              setShowUpdatePassword((prev) => !prev);
              setPasswordUpdateFeedback(null);
            }}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-parchment/90 transition-colors hover:text-amber-lantern"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
              {dict.auth.setUpdatePassword}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-ash transition-transform ${
                showUpdatePassword ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {showUpdatePassword && (
            <form
              id={updatePasswordPanelId}
              onSubmit={handleUpdatePassword}
              className="space-y-2.5 border-t border-tavern-border px-3.5 py-3"
            >
              <p className="text-[11px] leading-relaxed text-ash">
                {dict.auth.passwordHint}
              </p>
              <div>
                <label
                  htmlFor={newPasswordInputId}
                  className="mb-1 block text-[11px] font-medium text-parchment/85"
                >
                  {dict.auth.newPasswordLabel}
                </label>
                <input
                  id={newPasswordInputId}
                  type="password"
                  minLength={6}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={dict.auth.passwordPlaceholder}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={updatingPassword || newPassword.length < 6}
                className={`w-full rounded-xl bg-amber-lantern px-3.5 py-2 text-xs font-semibold ${amberCtaText} transition-opacity hover:opacity-90 disabled:opacity-55`}
              >
                {updatingPassword ? dict.common.saving : dict.auth.savePassword}
              </button>
              {passwordUpdateFeedback && (
                <p
                  role={passwordUpdateFeedback.ok ? "status" : "alert"}
                  className={`rounded-lg px-2.5 py-2 text-[11px] ${
                    passwordUpdateFeedback.ok
                      ? "border border-verdant/30 bg-verdant/10 text-verdant"
                      : "border border-crimson/35 bg-crimson/10 text-crimson"
                  }`}
                >
                  {passwordUpdateFeedback.message}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-tavern-border bg-tavern-walnut px-4 py-2.5 text-sm font-medium text-parchment transition-colors hover:border-gold/50 hover:bg-tavern-walnut/80 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5 text-ash" aria-hidden="true" />
          {signingOut ? dict.auth.signingOut : dict.auth.signOut}
        </button>
      </div>
    );
  }

  const passwordTabId = `${idPrefix}-tab-password`;
  const magicTabId = `${idPrefix}-tab-magic`;
  const passwordPanelId = `${idPrefix}-panel-password`;
  const magicPanelId = `${idPrefix}-panel-magic`;
  const emailInputId = `${idPrefix}-email`;
  const passwordInputId = `${idPrefix}-password`;
  const verifySectionId = `${idPrefix}-verify-section`;
  const otpInputId = `${idPrefix}-otp-input`;

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {/* Google OAuth Button */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-gold/30 bg-tavern-walnut px-4 py-2.5 text-sm font-semibold text-parchment transition-colors hover:border-amber-lantern/60 hover:bg-tavern-walnut/80 disabled:opacity-60"
        >
          <GoogleIcon />
          <span>
            {busyAction === "google"
              ? dict.auth.connectingGoogle
              : dict.auth.continueWithGoogle}
          </span>
        </button>

        {googleOAuthEnabled === false && (
          <p className="text-center text-[11px] text-ash">
            {dict.auth.googleNotEnabled}
          </p>
        )}

        {googleFeedback && (
          <p
            role={googleFeedback.ok ? "status" : "alert"}
            className={`rounded-xl px-3 py-2 text-xs ${
              googleFeedback.ok
                ? "border border-verdant/30 bg-verdant/10 text-verdant"
                : "border border-crimson/35 bg-crimson/10 text-crimson"
            }`}
          >
            {googleFeedback.message}
          </p>
        )}
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-tavern-border" aria-hidden="true" />
        <span className="text-[11px] font-medium tracking-wide text-ash">
          {dict.auth.orContinueWithEmail}
        </span>
        <span className="h-px flex-1 bg-tavern-border" aria-hidden="true" />
      </div>

      {/* 2-tab switcher */}
      <div
        role="tablist"
        aria-label={dict.auth.emailMethodAria}
        className="grid grid-cols-2 gap-1 rounded-xl border border-tavern-border bg-tavern-bg p-1"
      >
        <button
          id={passwordTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === "password"}
          aria-controls={passwordPanelId}
          onClick={() => {
            setActiveTab("password");
            setFeedback(null);
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "password"
              ? "bg-tavern-surface text-amber-lantern shadow-sm"
              : "text-ash hover:text-parchment"
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          {dict.auth.tabPassword}
        </button>
        <button
          id={magicTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === "magic"}
          aria-controls={magicPanelId}
          onClick={() => {
            setActiveTab("magic");
            setFeedback(null);
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "magic"
              ? "bg-tavern-surface text-amber-lantern shadow-sm"
              : "text-ash hover:text-parchment"
          }`}
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          {dict.auth.tabMagic}
        </button>
      </div>

      {/* Password Tab Panel */}
      {activeTab === "password" && (
        <div
          id={passwordPanelId}
          role="tabpanel"
          aria-labelledby={passwordTabId}
          className="space-y-3"
        >
          {/* Sign In vs Create Account pill toggle */}
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label={dict.auth.accountModeAria}
          >
            <button
              type="button"
              aria-pressed={passwordMode === "signin"}
              onClick={() => {
                setPasswordMode("signin");
                setAwaitingSignupConfirmation(false);
                setFeedback(null);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                passwordMode === "signin"
                  ? "border border-gold/45 bg-tavern-walnut text-parchment"
                  : "border border-transparent text-ash hover:text-parchment"
              }`}
            >
              {dict.auth.modeSignIn}
            </button>
            <button
              type="button"
              aria-pressed={passwordMode === "signup"}
              onClick={() => {
                setPasswordMode("signup");
                setFeedback(null);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                passwordMode === "signup"
                  ? "border border-gold/45 bg-tavern-walnut text-parchment"
                  : "border border-transparent text-ash hover:text-parchment"
              }`}
            >
              {dict.auth.modeCreateAccount}
            </button>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label
                htmlFor={emailInputId}
                className="mb-1 block text-xs font-medium text-parchment/90"
              >
                {dict.auth.emailLabel}
              </label>
              <input
                id={emailInputId}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={dict.auth.emailPlaceholder}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor={passwordInputId}
                className="mb-1 block text-xs font-medium text-parchment/90"
              >
                {dict.auth.passwordLabel}
              </label>
              <input
                id={passwordInputId}
                type="password"
                required
                minLength={passwordMode === "signup" ? 6 : undefined}
                autoComplete={passwordMode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={dict.auth.passwordPlaceholder}
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className={`w-full rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90 disabled:opacity-60`}
            >
              {busyAction === "password"
                ? passwordMode === "signin"
                  ? dict.auth.signingIn
                  : dict.auth.creatingAccount
                : passwordMode === "signin"
                  ? dict.auth.signInAndSync
                  : dict.auth.createAccount}
            </button>
          </form>

          {/* Inline confirmation step when signup needs email verification */}
          {awaitingSignupConfirmation && (
            <form
              onSubmit={handleVerifyOtp}
              className="space-y-2.5 rounded-xl border border-gold/30 bg-tavern-surface p-3"
            >
              <label
                htmlFor={otpInputId}
                className="block text-xs font-medium text-parchment"
              >
                {dict.auth.confirmCodeLabel}
              </label>
              <input
                id={otpInputId}
                type="text"
                required
                autoComplete="one-time-code"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder={dict.auth.confirmCodePlaceholder}
                className={inputClass}
              />
              <button
                type="submit"
                disabled={isBusy || !email.trim() || !otpInput.trim()}
                className="w-full rounded-xl border border-gold/45 bg-tavern-walnut px-3.5 py-2 text-xs font-semibold text-amber-lantern transition-colors hover:bg-tavern-walnut/80 disabled:opacity-55"
              >
                {busyAction === "verify" ? dict.auth.verifying : dict.auth.verifyAndSync}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Magic Link / Code Tab Panel */}
      {activeTab === "magic" && (
        <div
          id={magicPanelId}
          role="tabpanel"
          aria-labelledby={magicTabId}
          className="space-y-3"
        >
          <form onSubmit={handleSendMagicLink} className="space-y-3">
            <div>
              <label
                htmlFor={emailInputId}
                className="mb-1 block text-xs font-medium text-parchment/90"
              >
                {dict.auth.emailLabel}
              </label>
              <input
                id={emailInputId}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={dict.auth.emailPlaceholder}
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className={`w-full rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90 disabled:opacity-60`}
            >
              {busyAction === "magic" ? dict.auth.sendingMagicLink : dict.auth.sendMagicLink}
            </button>
          </form>

          {/* Expandable / post-send verification section */}
          <div className="rounded-xl border border-tavern-border bg-tavern-surface">
            <button
              type="button"
              aria-expanded={showVerifySection}
              aria-controls={verifySectionId}
              onClick={() => setShowVerifySection((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-parchment/90 transition-colors hover:text-amber-lantern"
            >
              <span>{dict.auth.haveCodeToggle}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-ash transition-transform ${
                  showVerifySection ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            {showVerifySection && (
              <form
                id={verifySectionId}
                onSubmit={handleVerifyOtp}
                className="space-y-2.5 border-t border-tavern-border px-3.5 py-3"
              >
                <p className="text-[11px] leading-relaxed text-ash">
                  {dict.auth.haveCodeHint}
                </p>
                <div>
                  <label
                    htmlFor={otpInputId}
                    className="mb-1 block text-[11px] font-medium text-parchment/85"
                  >
                    {dict.auth.otpLabel}
                  </label>
                  <input
                    id={otpInputId}
                    type="text"
                    required
                    autoComplete="one-time-code"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder={dict.auth.otpPlaceholder}
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isBusy || !email.trim() || !otpInput.trim()}
                  className="w-full rounded-xl border border-gold/45 bg-tavern-walnut px-3.5 py-2 text-xs font-semibold text-amber-lantern transition-colors hover:bg-tavern-walnut/80 disabled:opacity-55"
                >
                  {busyAction === "verify" ? dict.auth.verifying : dict.auth.verifyAndSync}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Status / Error feedback */}
      {feedback && (
        <p
          role={feedback.ok ? "status" : "alert"}
          className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${
            feedback.ok
              ? "border border-verdant/30 bg-verdant/10 text-verdant"
              : "border border-crimson/35 bg-crimson/10 text-crimson"
          }`}
        >
          {feedback.message}
        </p>
      )}

      {/* Local-only notice when Supabase isn't configured */}
      {!cloudAvailable && (
        <div className="flex items-start gap-2 rounded-xl border border-tavern-border bg-tavern-surface px-3 py-2 text-[11px] text-ash">
          <Cloud className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
          <p>{dict.auth.localOnlyNotice}</p>
        </div>
      )}
    </div>
  );
}
