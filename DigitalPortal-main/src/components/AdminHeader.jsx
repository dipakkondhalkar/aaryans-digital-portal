import { useEffect, useState } from "react";
import {
  Briefcase,
  Building2,
  Loader2,
  LogOut,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";

import aaryansLogo from "../assets/image.png";

/* =========================================================
   ADMIN HEADER
   ========================================================= */

export default function AdminHeader({
  onOpenDepartments,
  onOpenVentures,
  onOpenCredentials,
  onLogout,
}) {
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!logoutModalOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !loggingOut) {
        setLogoutModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [logoutModalOpen, loggingOut]);

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      if (typeof onLogout === "function") {
        await onLogout();
      }
    } finally {
      setLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#601D1E] text-white shadow-md">
        <div className="flex min-h-[80px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          {/* ================= LEFT SIDE ================= */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Logo */}
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <img
                src={aaryansLogo}
                alt="Aaryans"
                className="h-full w-full object-contain"
              />
            </div>

            {/* Brand */}
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                Aaryans Digital Portal
              </h1>
            </div>
          </div>

          {/* ================= RIGHT SIDE ================= */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Departments */}
            {typeof onOpenDepartments === "function" && (
              <button
                type="button"
                onClick={onOpenDepartments}
                className="
                  group
                  flex items-center gap-2
                  rounded-xl
                  border border-[#E2BA6E]/35
                  bg-white/10
                  px-3 py-2.5
                  text-xs font-semibold
                  text-[#F6DFA8]
                  backdrop-blur-sm
                  transition-all duration-200
                  hover:border-[#E2BA6E]/70
                  hover:bg-white/20
                  hover:shadow-md
                  active:scale-95
                "
              >
                <Building2 className="h-4 w-4 text-[#E2BA6E] transition-transform duration-200 group-hover:scale-105" />
                <span className="hidden sm:inline">Departments</span>
              </button>
            )}

            {/* Ventures */}
            {typeof onOpenVentures === "function" && (
              <button
                type="button"
                onClick={onOpenVentures}
                className="
                  group
                  flex items-center gap-2
                  rounded-xl
                  border border-[#E2BA6E]/35
                  bg-white/10
                  px-3 py-2.5
                  text-xs font-semibold
                  text-[#F6DFA8]
                  backdrop-blur-sm
                  transition-all duration-200
                  hover:border-[#E2BA6E]/70
                  hover:bg-white/20
                  hover:shadow-md
                  active:scale-95
                "
              >
                <Briefcase className="h-4 w-4 text-[#E2BA6E] transition-transform duration-200 group-hover:scale-105" />
                <span className="hidden sm:inline">Ventures</span>
              </button>
            )}

            {/* Credentials */}
            <button
              type="button"
              onClick={onOpenCredentials}
              className="
                group
                flex items-center gap-2
                rounded-xl
                border border-white/20
                bg-white/10
                px-3 py-2.5
                text-xs font-semibold
                text-white
                backdrop-blur-sm
                transition-all duration-200
                hover:bg-white/20
                hover:shadow-md
                active:scale-95
              "
            >
              <Settings
                className="
                  h-4 w-4
                  text-[#F3D6B3]
                  transition-transform duration-300
                  group-hover:rotate-90
                "
              />

              <span className="hidden sm:inline">Credentials</span>
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="
                group
                flex items-center gap-2
                rounded-xl
                bg-[#431415]
                px-3 py-2.5
                text-xs font-semibold
                text-white
                shadow-sm
                transition-all duration-200
                hover:bg-[#321011]
                hover:shadow-md
                active:scale-95
              "
            >
              <LogOut
                className="
                  h-4 w-4
                  transition-transform duration-200
                  group-hover:translate-x-0.5
                "
              />

              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================= PREMIUM LOGOUT POPUP ================= */}
      {logoutModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-logout-modal-title"
          onClick={() => {
            if (!loggingOut) setLogoutModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E2BA6E]/35 bg-white shadow-[0_24px_80px_-12px_rgba(30,8,10,0.55)]"
          >
            {/* Brand Gold + Maroon Top Accent */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[#431415] via-[#E2BA6E] to-[#601D1E]" />

            {/* Subtle Close Button */}
            <button
              type="button"
              disabled={loggingOut}
              aria-label="Close logout dialog"
              onClick={() => setLogoutModalOpen(false)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-slate-50/90 text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="px-7 pb-7 pt-8 text-center">
              {/* Elevated Icon Halo */}
              <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[#601D1E]/15 to-[#E2BA6E]/20 blur-md" />
                <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E2BA6E]/45 bg-gradient-to-br from-[#FAF5EC] to-[#F5E7CE] text-[#601D1E] shadow-inner ring-8 ring-[#601D1E]/[0.05]">
                  <LogOut className="h-7 w-7 stroke-[2.2]" />
                </div>
              </div>

              {/* Pill Tag */}
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#E2BA6E]/40 bg-[#FAF6EE] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#601D1E]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#B8893A]" />
                <span>Admin Session</span>
              </div>

              <h2
                id="admin-logout-modal-title"
                className="text-2xl font-extrabold tracking-tight text-slate-900"
              >
                Logout?
              </h2>

              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
                Are you sure you want to sign out of{" "}
                <span className="font-semibold text-slate-700">
                  Aaryans Digital Portal
                </span>
                ? You will need to authenticate again to access the dashboard.
              </p>

              {/* Soft Info Strip */}
              <div className="mt-5 rounded-2xl border border-slate-200/80 bg-[#FAF8F5] px-4 py-2.5 text-xs text-slate-600">
                Unsaved edits in open modals will not be carried over after
                sign-out.
              </div>

              {/* Actions */}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => setLogoutModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleConfirmLogout}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#601D1E] to-[#431415] px-4 py-3 text-sm font-bold text-[#F9E7BE] shadow-lg shadow-[#431415]/25 ring-1 ring-[#E2BA6E]/35 transition hover:from-[#732325] hover:to-[#501819] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loggingOut && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{loggingOut ? "Logging out..." : "Yes, Logout"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
