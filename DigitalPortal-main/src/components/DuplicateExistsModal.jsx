import { AlertCircle, X } from "lucide-react";

export default function DuplicateExistsModal({ message, onClose }) {
  if (!message) return null;

  const text = String(message);
  const lower = text.toLowerCase();
  const hasEmail = lower.includes("email");
  const hasNumber =
    lower.includes("mobile number") ||
    lower.includes("phone number") ||
    lower.includes("phone") ||
    lower.includes("number");

  const title =
    hasEmail && hasNumber
      ? "Email & Mobile Number Already Exist"
      : hasEmail
        ? "Email Already Exist"
        : hasNumber
          ? "Mobile Number Already Exist"
          : "Already Exist";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-exists-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#601D1E]/25 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#601D1E] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0 text-[#E2BA6E]" />
            <h3 id="duplicate-exists-title" className="text-sm font-bold">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="rounded-lg p-1 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-center">
          <p className="text-sm font-semibold text-slate-800">{text}</p>
          <p className="text-xs text-slate-500">
            Please enter a different{" "}
            {hasEmail && hasNumber
              ? "email and mobile number"
              : hasEmail
                ? "email"
                : hasNumber
                  ? "mobile number"
                  : "value"}{" "}
            to submit.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#601D1E] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#491415]"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
