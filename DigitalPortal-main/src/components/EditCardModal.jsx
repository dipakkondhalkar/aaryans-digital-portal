import { useEffect, useMemo, useState } from "react";
import {
  X,
  ShieldAlert,
  Droplets,
  MapPin,
  Mail,
  Phone,
  Briefcase,
  User,
  Building2,
  KeyRound,
} from "lucide-react";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const MAX_SECRET_CODE_DIGITS = 18;
const SECRET_CODE_REGEX = /^\d{1,18}$/;

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-2xs transition duration-150 focus:border-[#5B1B20] focus:outline-none focus:ring-3 focus:ring-[#5B1B20]/15";

const LABEL_CLASS =
  "mb-1.5 flex items-center justify-between text-xs font-semibold tracking-wide text-slate-700";

const SECRET_CODE_STORAGE_PREFIX = "digital_portal_secret_code_";

function sanitizeDigits(value, maxLength = null) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return typeof maxLength === "number" ? digits.slice(0, maxLength) : digits;
}

function getSecretCodeStorageKey(card) {
  const cardId = card?.id ?? card?._id;
  if (cardId === undefined || cardId === null || String(cardId).trim() === "") {
    return null;
  }
  return `${SECRET_CODE_STORAGE_PREFIX}${String(cardId).trim()}`;
}

function readStoredSecretCode(card) {
  const key = getSecretCodeStorageKey(card);
  if (!key) return "";
  try {
    return sanitizeDigits(
      window.localStorage.getItem(key) || "",
      MAX_SECRET_CODE_DIGITS,
    );
  } catch {
    return "";
  }
}

function writeStoredSecretCode(card, cleanDigits) {
  const key = getSecretCodeStorageKey(card);
  if (!key) return;
  try {
    if (cleanDigits) {
      window.localStorage.setItem(key, cleanDigits);
    }
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

function extractSecretCode(card) {
  const storedDigits = readStoredSecretCode(card);
  if (storedDigits) return storedDigits;

  const raw =
    card?.secretCode ??
    card?.secret_code ??
    card?.secretcode ??
    card?.code ??
    "";
  // Ignore long SHA-256 / HMAC hex digests (64 hex chars) so only plain numbers appear
  if (/^[0-9a-f]{64}$/i.test(String(raw ?? "").trim())) {
    return "";
  }
  return sanitizeDigits(raw, MAX_SECRET_CODE_DIGITS);
}

/* =========================================================
   SENIOR-LEVEL EDIT CARD MODAL
   ========================================================= */

export default function EditCardModal({
  card,
  departments = [],
  ventures = [],
  onSave,
  onClose,
}) {
  const initialState = useMemo(
    () => ({
      ...card,
      fullName: card?.fullName || card?.full_name || "",
      title: card?.title || "",
      department: card?.department || card?.dep || "",
      venture: card?.venture || card?.ventureName || card?.venture_name || "",
      secretCode: extractSecretCode(card),
      email: card?.email || "",
      phone: sanitizeDigits(card?.phone || "", 10),
      address: card?.address || "",
      bloodGroup: card?.bloodGroup || card?.blood_group || "",
      emergencyNumber: sanitizeDigits(
        card?.emergencyNumber || card?.emergency_number || "",
        10,
      ),
    }),
    [card],
  );

  const [editingCard, setEditingCard] = useState(initialState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setEditingCard(initialState);
    setError("");
  }, [initialState]);

  useEffect(() => {
    if (!card) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [card, submitting, onClose]);

  if (!card) return null;

  const isDirty = JSON.stringify(editingCard) !== JSON.stringify(initialState);

  const updateField = (key, value) => {
    setEditingCard((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
  };

  const handleSecretCodeKeyDown = (e) => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      [
        "Backspace",
        "Delete",
        "Tab",
        "Enter",
        "Escape",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
      ].includes(e.key)
    ) {
      return;
    }

    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSecretCodePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData?.getData("text") || "";
    updateField("secretCode", sanitizeDigits(pasted, MAX_SECRET_CODE_DIGITS));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const rawSecretCode = String(editingCard.secretCode ?? "").trim();
    const cleanSecretCode = sanitizeDigits(
      rawSecretCode,
      MAX_SECRET_CODE_DIGITS,
    );

    if (
      rawSecretCode &&
      (rawSecretCode !== cleanSecretCode ||
        !SECRET_CODE_REGEX.test(cleanSecretCode))
    ) {
      setError(
        "Access Card Code must contain digits only (up to 18 digits, no special characters).",
      );
      return;
    }

    const cleanDept = (editingCard.department || "").trim();
    const cleanVenture = (editingCard.venture || "").trim();

    const normalizedPayload = {
      ...editingCard,
      fullName: (editingCard.fullName || "").trim(),
      title: (editingCard.title || "").trim(),
      department: cleanDept,
      dep: cleanDept,
      venture: cleanVenture,
      ventureName: cleanVenture,
      secretCode: cleanSecretCode,
      secret_code: cleanSecretCode || null,
      email: (editingCard.email || "").trim(),
      phone: sanitizeDigits(editingCard.phone || "", 10),
      address: (editingCard.address || "").trim(),
      bloodGroup: (editingCard.bloodGroup || "").trim(),
      emergencyNumber: sanitizeDigits(editingCard.emergencyNumber || "", 10),
    };

    try {
      setSubmitting(true);
      setError("");
      const savedCard = await onSave?.(normalizedPayload);
      const targetCard =
        savedCard && typeof savedCard === "object" ? savedCard : card;
      const resolvedCode =
        cleanSecretCode ||
        readStoredSecretCode(targetCard) ||
        extractSecretCode(targetCard);

      if (cleanSecretCode) {
        writeStoredSecretCode(targetCard, cleanSecretCode);
      }

      if (savedCard && typeof savedCard === "object") {
        setEditingCard((prev) => ({
          ...prev,
          ...savedCard,
          secretCode: resolvedCode,
        }));
      } else if (cleanSecretCode) {
        setEditingCard((prev) => ({
          ...prev,
          secretCode: cleanSecretCode,
        }));
      }
    } catch (err) {
      setError(err?.message || "Could not save changes.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-card-modal-title"
      onClick={() => {
        if (!submitting) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-[2px] sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-[#FCFBF9] shadow-2xl"
      >
        {/* Top Branded Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#5B1B20]" />
              <h2
                id="edit-card-modal-title"
                className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
              >
                Edit Card Details
              </h2>
              {isDirty && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">
              Updating directory record for{" "}
              <span className="font-semibold text-slate-700">
                {initialState.fullName || "Member"}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="edit-card-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
            >
              {error}
            </div>
          )}

          {/* Section 1: Identity */}
          <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B1B20]">
              Identity &amp; Designation
            </p>

            <div>
              <label htmlFor="edit-full-name" className={LABEL_CLASS}>
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[#5B1B20]" />
                  Full Name
                </span>
                <span className="text-[11px] font-normal text-slate-400">
                  Required
                </span>
              </label>
              <input
                id="edit-full-name"
                value={editingCard.fullName || ""}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="e.g. Dipak Kondhalkar"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-title" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Designation / Role
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Required
                  </span>
                </label>
                <input
                  id="edit-title"
                  value={editingCard.title || ""}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="e.g. Senior Java Developer"
                  required
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="edit-department" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Department
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Dropdown
                  </span>
                </label>
                <select
                  id="edit-department"
                  name="department"
                  value={editingCard.department || ""}
                  onChange={(e) => updateField("department", e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => {
                    const label = typeof dept === "string" ? dept : dept.name;
                    const key = typeof dept === "string" ? dept : dept.id;
                    return (
                      <option key={key} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-venture" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Venture
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Dropdown
                  </span>
                </label>
                <select
                  id="edit-venture"
                  name="venture"
                  value={editingCard.venture || ""}
                  onChange={(e) => updateField("venture", e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select Venture</option>
                  {ventures.map((v, idx) => {
                    const label = typeof v === "string" ? v : v?.name || "";
                    const key = typeof v === "string" ? v : (v?.id ?? idx);
                    return (
                      <option key={key} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="edit-secret-code" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Access Card Code (Admin Only)
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    {editingCard.secretCode
                      ? `Saved: ${editingCard.secretCode}`
                      : "Up to 18 digits"}
                  </span>
                </label>
                <input
                  id="edit-secret-code"
                  name="secretCode"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{1,18}"
                  maxLength={MAX_SECRET_CODE_DIGITS}
                  value={editingCard.secretCode || ""}
                  onChange={(e) =>
                    updateField(
                      "secretCode",
                      sanitizeDigits(e.target.value, MAX_SECRET_CODE_DIGITS),
                    )
                  }
                  onKeyDown={handleSecretCodeKeyDown}
                  onPaste={handleSecretCodePaste}
                  placeholder="Up to 18 digits only"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Primary Contact */}
          <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B1B20]">
              Primary Contact
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-email" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Email Address
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Required
                  </span>
                </label>
                <input
                  id="edit-email"
                  type="email"
                  value={editingCard.email || ""}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="name@company.com"
                  required
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="edit-phone" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Mobile Number
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    10 digits
                  </span>
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xs transition duration-150 focus-within:border-[#5B1B20] focus-within:ring-3 focus-within:ring-[#5B1B20]/15">
                  <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-600 select-none">
                    +91
                  </span>
                  <input
                    id="edit-phone"
                    value={editingCard.phone || ""}
                    onChange={(e) =>
                      updateField(
                        "phone",
                        e.target.value.replace(/\D/g, "").slice(0, 10),
                      )
                    }
                    maxLength={10}
                    inputMode="numeric"
                    placeholder="9876543210"
                    required
                    className="w-full bg-transparent px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Safety & Emergency */}
          <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B1B20]">
              Health &amp; Emergency Info
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-blood-group" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <Droplets className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Blood Group
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Optional
                  </span>
                </label>
                <select
                  id="edit-blood-group"
                  value={editingCard.bloodGroup || ""}
                  onChange={(e) => updateField("bloodGroup", e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select Blood Group</option>
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-emergency" className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Emergency Number
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    10 digits
                  </span>
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xs transition duration-150 focus-within:border-[#5B1B20] focus-within:ring-3 focus-within:ring-[#5B1B20]/15">
                  <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-600 select-none">
                    +91
                  </span>
                  <input
                    id="edit-emergency"
                    value={editingCard.emergencyNumber || ""}
                    onChange={(e) =>
                      updateField(
                        "emergencyNumber",
                        e.target.value.replace(/\D/g, "").slice(0, 10),
                      )
                    }
                    maxLength={10}
                    inputMode="numeric"
                    placeholder="9876543210"
                    className="w-full bg-transparent px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Address */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <label htmlFor="edit-address" className={LABEL_CLASS}>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#5B1B20]" />
                Office / Residential Address
              </span>
              <span className="text-[11px] font-normal text-slate-400">
                Required
              </span>
            </label>
            <textarea
              id="edit-address"
              value={editingCard.address || ""}
              onChange={(e) => updateField("address", e.target.value)}
              rows={3}
              placeholder="Enter full address..."
              required
              className={`${INPUT_CLASS} resize-y min-h-[84px]`}
            />
          </div>
        </form>

        {/* Footer Action Bar */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200/80 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto sm:text-sm"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="edit-card-form"
            disabled={submitting}
            className="w-full rounded-xl border border-[#491418] bg-[#5B1B20] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#732328] active:scale-[0.99] disabled:opacity-60 sm:w-auto sm:text-sm"
          >
            {submitting ? "Saving Changes..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
