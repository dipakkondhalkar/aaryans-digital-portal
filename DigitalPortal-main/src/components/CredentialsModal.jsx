import { useState, useEffect } from "react";
import {
  X,
  KeyRound,
  User,
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
} from "lucide-react";

/* =========================================================
   UPDATE ADMIN CREDENTIALS & RECOVERY EMAIL MODAL
   ========================================================= */

export default function CredentialsModal({ adminCreds, onSave, onClose }) {
  const [newUsername, setNewUsername] = useState(adminCreds?.username || "");
  const [newPassword, setNewPassword] = useState("");
  const [newRecoveryEmail, setNewRecoveryEmail] = useState(
    adminCreds?.recoveryEmail || "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      await onSave({
        username: newUsername.trim(),
        password: newPassword || adminCreds?.password,
        recoveryEmail: newRecoveryEmail.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={!saving ? onClose : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[392px] overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl"
      >
        {/* Top Brand Accent Rule */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#5B1B20] via-[#E2BA6E] to-[#5B1B20]" />

        <div className="p-6">
          {/* Modal Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#E2BA6E]/50 bg-[#FAF5EA] text-[#5B1B20]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Update Admin Credentials
                </h2>
                <p className="text-xs text-slate-500">
                  Manage sign-in username, password, and recovery email
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close modal"
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="cred-username"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="cred-username"
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Enter admin username"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-2 focus:ring-[#5B1B20]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cred-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                New Password
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="cred-password"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-2 focus:ring-[#5B1B20]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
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

            <div>
              <label
                htmlFor="cred-recovery-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Recovery Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="cred-recovery-email"
                  type="email"
                  value={newRecoveryEmail}
                  onChange={(e) => setNewRecoveryEmail(e.target.value)}
                  placeholder="recovery-inbox@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-2 focus:ring-[#5B1B20]/15"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Receives 6-digit recovery OTPs if 2FA fails or your phone is
                lost. Your existing authenticator 2FA setup stays active.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || !newUsername.trim()}
                className="inline-flex items-center justify-center rounded-xl bg-[#5B1B20] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#732328] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
