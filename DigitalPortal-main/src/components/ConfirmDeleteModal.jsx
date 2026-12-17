import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Trash2, X } from "lucide-react";

export default function ConfirmDeleteModal({
  isOpen,
  title = "Confirm Delete",
  message = "Are you sure you want to delete this item? This action cannot be undone.",
  itemName = "",
  confirmText = "Delete",
  cancelText = "Cancel",
  loading = false,
  onConfirm,
  onClose,
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const frame = requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !loading) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={() => {
        if (!loading) onClose?.();
      }}
      className="fixed inset-0 z-[9999] flex min-h-screen w-screen items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-600 via-[#5B1B20] to-rose-600" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-500/10">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="Close confirmation popup"
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h3
            id="confirm-delete-title"
            className="mt-4 text-lg font-extrabold text-slate-900"
          >
            {title}
          </h3>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {message}
          </p>

          {itemName && (
            <div className="mt-3 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3.5 py-2 text-xs font-bold text-rose-900 break-words">
              {itemName}
            </div>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto sm:text-sm"
            >
              {cancelText}
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60 sm:w-auto sm:text-sm"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{loading ? "Deleting..." : confirmText}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
