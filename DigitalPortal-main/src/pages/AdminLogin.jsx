import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  User,
  Lock,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
} from "lucide-react";

import aaryansLogo from "../assets/image.png";
import { loginAdmin, sendAdminRecoveryOtp, verifyAdminOtp } from "../lib/api";

export default function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [useEmailRecovery, setUseEmailRecovery] = useState(false);
  const [sendingMail, setSendingMail] = useState(false);
  const [pendingToken, setPendingToken] = useState("");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [manualKey, setManualKey] = useState("");
  const [step, setStep] = useState("credentials"); // "credentials" | "otp"
  const [helperText, setHelperText] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    setHelperText("");
    setLoading(true);

    try {
      const data = await loginAdmin(username, password);

      if (data?.requiresOtp && data?.pendingToken) {
        setPendingToken(data.pendingToken);
        setOtpauthUrl(data.otpauthUrl || "");
        setManualKey(data.manualKey || "");
        setOtp("");
        setEmailOtp("");
        setUseEmailRecovery(false);
        setStep("otp");
        setHelperText(
          data.message ||
            "Scan the QR code in your authenticator app and enter the 6-digit OTP.",
        );
        return;
      }

      if (data?.token && data?.admin) {
        localStorage.setItem("aaryans_admin_token", data.token);
        onLogin(data.admin);
      }
    } catch (err) {
      setLoginError(err.message || "Invalid username or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmailRecovery = async () => {
    setLoginError("");
    setHelperText("");
    setSendingMail(true);

    try {
      const res = await sendAdminRecoveryOtp(pendingToken);
      setHelperText(
        res.message || "6-digit recovery OTP sent to your recovery email.",
      );
    } catch (err) {
      setLoginError(err.message || "Failed to send recovery OTP email.");
    } finally {
      setSendingMail(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoading(true);

    try {
      const { token, admin } = await verifyAdminOtp(
        pendingToken,
        useEmailRecovery ? "" : otp,
        useEmailRecovery ? emailOtp : "",
      );
      localStorage.setItem("aaryans_admin_token", token);
      onLogin(admin);
    } catch (err) {
      setLoginError(
        err.message ||
          (useEmailRecovery
            ? "Invalid or expired 6-digit email recovery OTP."
            : "Invalid 6-digit OTP code."),
      );
    } finally {
      setLoading(false);
    }
  };

  if (step === "credentials") {
    return (
      <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-slate-950 px-4 py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-80 w-80 rounded-full bg-[#5B1B20]/30 blur-3xl"
        />

        <div className="relative w-full max-w-[392px] overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#5B1B20] via-[#E2BA6E] to-[#5B1B20]" />

          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <img
                src={aaryansLogo}
                alt="Aaryans"
                className="h-10 w-auto object-contain"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2BA6E]/60 bg-[#FAF5EA] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5B1B20]">
                <Lock className="h-3 w-3 text-[#5B1B20]" />
                Step 1 of 2
              </span>
            </div>

            <div className="mt-5">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Admin Sign In
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Enter your administrator credentials to proceed to authenticator
                verification.
              </p>
            </div>

            {loginError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleCredentialsSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    placeholder="Enter admin username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-2 focus:ring-[#5B1B20]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-2 focus:ring-[#5B1B20]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B1B20] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#732328] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {loading ? "Verifying Credentials..." : "Continue to 2FA"}
                </span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] text-slate-400">
              <span>Protected Admin Access</span>
              <span className="font-medium text-slate-500">TOTP Enabled</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full items-center justify-center overflow-hidden bg-slate-900 px-3 py-2 sm:px-6 sm:py-4">
      <div className="w-full max-w-[348px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl sm:max-w-[368px] sm:rounded-3xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#5B1B20] via-[#E2BA6E] to-[#5B1B20]" />

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <img
              src={aaryansLogo}
              alt="Aaryans"
              className="h-8 w-auto object-contain sm:h-9"
            />
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2BA6E]/60 bg-[#FAF5EA] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5B1B20]">
              {useEmailRecovery ? (
                <Mail className="h-3.5 w-3.5 text-[#5B1B20]" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#5B1B20]" />
              )}
              {useEmailRecovery ? "Email Recovery" : "Authenticator"}
            </span>
          </div>

          <h2 className="mt-2.5 text-center text-base font-bold text-slate-900 sm:text-lg">
            {useEmailRecovery
              ? "Email Recovery Verification"
              : "Two-Factor Verification"}
          </h2>

          {helperText && (
            <p className="mt-1.5 rounded-lg border border-amber-200/80 bg-amber-50 px-2.5 py-1.5 text-center text-[11px] leading-tight font-medium text-amber-950">
              {helperText}
            </p>
          )}

          {loginError && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] leading-tight text-red-700">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleOtpSubmit} className="mt-2.5 space-y-2.5">
            {useEmailRecovery ? (
              <>
                <button
                  type="button"
                  disabled={sendingMail || loading}
                  onClick={handleSendEmailRecovery}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-900 disabled:opacity-60 sm:py-2.5"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>
                    {sendingMail
                      ? "Sending Recovery OTP..."
                      : "Send Recovery OTP to Email"}
                  </span>
                </button>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={emailOtp}
                  onChange={(e) =>
                    setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-center text-sm font-bold tracking-[0.35em] text-slate-900 outline-none transition focus:border-[#5B1B20] focus:bg-white sm:text-base"
                />
              </>
            ) : (
              <>
                {otpauthUrl && (
                  <div className="flex flex-col items-center rounded-xl border border-slate-200/90 bg-slate-50 p-2">
                    <div className="rounded-lg border border-slate-100 bg-white p-1.5 shadow-2xs">
                      <QRCodeSVG
                        value={otpauthUrl}
                        size={128}
                        level="M"
                        className="h-[120px] w-[120px] sm:h-[132px] sm:w-[132px]"
                      />
                    </div>
                    {manualKey && (
                      <p
                        className="mt-1 max-w-full truncate font-mono text-[10px] text-slate-500"
                        title={manualKey}
                      >
                        Key: {manualKey}
                      </p>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-center text-sm font-bold tracking-[0.35em] text-slate-900 outline-none transition focus:border-[#5B1B20] focus:bg-white sm:text-base"
                />
              </>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                (useEmailRecovery ? emailOtp.length !== 6 : otp.length !== 6)
              }
              className="w-full rounded-xl bg-[#5B1B20] py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#732328] active:scale-[0.99] disabled:opacity-60 sm:py-2.5 sm:text-sm"
            >
              {loading ? "Verifying OTP..." : "Verify OTP & Login"}
            </button>

            <button
              type="button"
              disabled={loading || sendingMail}
              onClick={() => {
                setUseEmailRecovery((prev) => {
                  const next = !prev;
                  setHelperText(
                    next
                      ? "Click 'Send Recovery OTP to Email' to receive a 6-digit recovery code."
                      : "",
                  );
                  return next;
                });
                setLoginError("");
              }}
              className="w-full text-[11px] font-semibold text-slate-600 underline transition hover:text-slate-900"
            >
              {useEmailRecovery
                ? "Use 6-digit Authenticator OTP instead"
                : "Lost phone or 2FA failed? Recover via Email OTP"}
            </button>

            <button
              type="button"
              disabled={loading || sendingMail}
              onClick={() => {
                setStep("credentials");
                setOtp("");
                setEmailOtp("");
                setUseEmailRecovery(false);
                setOtpauthUrl("");
                setManualKey("");
                setPendingToken("");
                setLoginError("");
                setHelperText("");
              }}
              className="w-full pt-0.5 text-[11px] font-semibold text-slate-500 transition hover:text-slate-800"
            >
              Back to username & password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
