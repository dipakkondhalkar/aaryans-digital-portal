import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FileText,
  KeyRound,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { PHONE_REGEX } from "../config";
import { buildCard } from "../utils/card";
import { fetchDepartments, fetchVentures } from "../lib/api";

/* =========================================================
   CREATE CARD FORM (ADMIN ONLY SECRET CODE + VALIDATION)
   ========================================================= */

const NAME_PREFIXES = ["Mr.", "Mrs.", "Ms.", "Dr.", "Prof."];
const NAME_ONLY_REGEX = /^[A-Za-z\u00C0-\u024F]+(?: [A-Za-z\u00C0-\u024F]+)*$/;
const MAX_SECRET_CODE_DIGITS = 18;
const SECRET_CODE_REGEX = /^\d{1,18}$/;

const EMPTY_FORM = {
  prefix: "Mr.",
  fullName: "",
  title: "",
  department: "",
  venture: "",
  secretCode: "",
  email: "",
  phone: "",
  bloodGroup: "",
  emergencyNumber: "",
  address: "",
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5B1B20] focus:bg-white focus:ring-4 focus:ring-[#5B1B20]/10 disabled:cursor-not-allowed disabled:opacity-60";

const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600";

function sanitizeDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function sanitizeNameInput(value) {
  return String(value || "")
    .replace(/[^A-Za-z\u00C0-\u024F ]+/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s+/, "");
}

function combineNameWithPrefix(prefix, rawName) {
  const cleanName = sanitizeNameInput(rawName).trim();
  const cleanPrefix = String(prefix || "").trim();
  if (!cleanName) return "";
  if (!cleanPrefix) return cleanName;

  const escaped = cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const alreadyPrefixed = new RegExp(`^${escaped}\\s+`, "i").test(cleanName);
  return alreadyPrefixed ? cleanName : `${cleanPrefix} ${cleanName}`;
}

function formatTopDuplicateMessage(err) {
  const raw = String(err?.message || "").trim();
  const lower = raw.toLowerCase();

  const isDup =
    lower.includes("already exist") ||
    lower.includes("duplicate") ||
    lower.includes("409") ||
    lower.includes("secret code") ||
    lower.includes("secret_code") ||
    (lower.includes("email") && lower.includes("exist")) ||
    ((lower.includes("phone") ||
      lower.includes("number") ||
      lower.includes("mobile")) &&
      lower.includes("exist"));

  if (!isDup) return "";

  if (lower.includes("secret code") || lower.includes("secret_code")) {
    return "Secret code already exist";
  }

  const hasEmail = lower.includes("email");
  const hasNumber =
    lower.includes("mobile number") ||
    lower.includes("phone number") ||
    lower.includes("phone") ||
    lower.includes("number") ||
    lower.includes("mobile");

  if (hasEmail && hasNumber) {
    return "Email and mobile number already exist";
  }
  if (hasEmail) {
    return "Email already exist";
  }
  if (hasNumber) {
    return "Mobile number already exist";
  }
  return raw || "Already exist";
}

function SearchableSelectField({
  name,
  value = "",
  options = [],
  placeholder = "Type or select...",
  emptyText = "No matching option found",
  disabled = false,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const containerRef = useRef(null);

  const normalizedOptions = useMemo(() => {
    return (Array.isArray(options) ? options : [])
      .map((item, idx) => {
        if (typeof item === "string") {
          const clean = item.trim();
          return clean ? { key: `${clean}-${idx}`, label: clean } : null;
        }
        const clean = String(item?.name ?? item?.label ?? "").trim();
        return clean
          ? { key: item?.id ?? `${clean}-${idx}`, label: clean }
          : null;
      })
      .filter(Boolean);
  }, [options]);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = String(query || "")
      .trim()
      .toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) =>
      opt.label.toLowerCase().includes(q),
    );
  }, [normalizedOptions, query]);

  const handleSelectOption = (label) => {
    setQuery(label);
    onChange?.({ target: { name, value: label } });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={`flex items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white transition focus-within:border-[#5B1B20] focus-within:ring-4 focus-within:ring-[#5B1B20]/10 ${
          disabled ? "cursor-not-allowed opacity-60" : ""
        }`}
      >
        <span className="flex items-center pl-3 text-[#5B1B20]/75">
          <Search className="h-3.5 w-3.5" />
        </span>

        <input
          type="text"
          name={name}
          value={query}
          disabled={disabled}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const nextValue = e.target.value;
            setQuery(nextValue);
            onChange?.({ target: { name, value: nextValue } });
            setOpen(true);
          }}
          className="w-full bg-transparent px-2.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none disabled:cursor-not-allowed"
        />

        {query && !disabled && (
          <button
            type="button"
            aria-label={`Clear ${name}`}
            onClick={() => {
              setQuery("");
              onChange?.({ target: { name, value: "" } });
              setOpen(true);
            }}
            className="flex items-center justify-center px-2 text-slate-400 transition hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          aria-label={`Toggle ${name} options`}
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center justify-center border-l border-slate-200 bg-slate-50 px-2.5 text-[#5B1B20] transition hover:bg-slate-100 disabled:cursor-not-allowed"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => {
              const isSelected =
                String(value || "").toLowerCase() === opt.label.toLowerCase();
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSelectOption(opt.label)}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#5B1B20]/10 font-bold text-[#5B1B20]"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span className="text-[11px] font-bold text-[#5B1B20]">
                      Selected
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-3.5 py-2 text-xs text-slate-500">
              {emptyText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CardForm({
  departments: propDepartments,
  ventures: propVentures,
  onCreate,
  submitLabel = "Submit Details",
}) {
  const formTopRef = useRef(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [localDepartments, setLocalDepartments] = useState([]);
  const [localVentures, setLocalVentures] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState("");

  useEffect(() => {
    if (Array.isArray(propDepartments)) return;
    fetchDepartments()
      .then((list) => setLocalDepartments(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [propDepartments]);

  useEffect(() => {
    if (Array.isArray(propVentures)) return;
    fetchVentures()
      .then((list) => setLocalVentures(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [propVentures]);

  const departmentList = Array.isArray(propDepartments)
    ? propDepartments
    : localDepartments;

  const ventureList = Array.isArray(propVentures)
    ? propVentures
    : localVentures;

  const scrollToTopOfForm = () => {
    if (formTopRef.current) {
      formTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "fullName") {
      setFormData((prev) => ({
        ...prev,
        fullName: sanitizeNameInput(value),
      }));
      if (error) setError("");
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError("");
  };

  const handleNameKeyDown = (e) => {
    if (
      /^[0-9]$/.test(e.key) ||
      (e.code && e.code.startsWith("Numpad") && /[0-9]$/.test(e.code))
    ) {
      e.preventDefault();
    }
  };

  const handleNamePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData?.getData("text") || "";
    const cleanedPaste = sanitizeNameInput(pasted);
    setFormData((prev) => ({
      ...prev,
      fullName: sanitizeNameInput(`${prev.fullName} ${cleanedPaste}`).trim(),
    }));
    if (error) setError("");
  };

  const handleDigitChange = (fieldName) => (e) => {
    const value = sanitizeDigits(e.target.value).slice(0, 10);
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
    if (error) setError("");
  };

  const handleSecretCodeChange = (e) => {
    const digitsOnly = sanitizeDigits(e.target.value).slice(
      0,
      MAX_SECRET_CODE_DIGITS,
    );
    setFormData((prev) => ({
      ...prev,
      secretCode: digitsOnly,
    }));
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
    const digitsOnly = sanitizeDigits(pasted).slice(0, MAX_SECRET_CODE_DIGITS);
    setFormData((prev) => ({
      ...prev,
      secretCode: digitsOnly,
    }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError("");
    setSubmittedName("");

    const cleanRawName = sanitizeNameInput(formData.fullName).trim();
    if (
      !cleanRawName ||
      cleanRawName.length < 2 ||
      !NAME_ONLY_REGEX.test(cleanRawName)
    ) {
      setError(
        "Please enter a valid name using letters only (no numbers or special characters).",
      );
      scrollToTopOfForm();
      return;
    }

    if (!PHONE_REGEX.test(formData.phone)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      scrollToTopOfForm();
      return;
    }

    if (
      formData.emergencyNumber &&
      !PHONE_REGEX.test(formData.emergencyNumber)
    ) {
      setError("Please enter a valid 10-digit Indian emergency number.");
      scrollToTopOfForm();
      return;
    }

    const rawSecretCode = String(formData.secretCode ?? "").trim();
    const cleanSecretCode = sanitizeDigits(rawSecretCode);
    if (
      rawSecretCode &&
      (rawSecretCode !== cleanSecretCode ||
        !SECRET_CODE_REGEX.test(cleanSecretCode))
    ) {
      setError(
        "Access Card Code must contain digits only (up to 18 digits, no special characters).",
      );
      scrollToTopOfForm();
      return;
    }

    try {
      setSubmitting(true);
      const formattedFullName = combineNameWithPrefix(
        formData.prefix,
        cleanRawName,
      );
      const cleanDept = String(formData.department || "").trim();
      const cleanVenture = String(formData.venture || "").trim();

      const newCard = {
        ...buildCard({
          ...formData,
          fullName: formattedFullName,
          department: cleanDept,
          dep: cleanDept,
          venture: cleanVenture,
          ventureName: cleanVenture,
          secretCode: cleanSecretCode,
        }),
        fullName: formattedFullName,
        department: cleanDept,
        dep: cleanDept,
        venture: cleanVenture,
        ventureName: cleanVenture,
        secretCode: cleanSecretCode,
        secret_code: cleanSecretCode || null,
      };

      if (typeof onCreate === "function") {
        await onCreate(newCard);
      }

      setSubmittedName(
        String(newCard?.fullName || formattedFullName || "").trim(),
      );
      setFormData(EMPTY_FORM);
    } catch (submitErr) {
      console.error("Form submit error:", submitErr);
      setSubmittedName("");

      const dupMsg = formatTopDuplicateMessage(submitErr);
      if (dupMsg) {
        setError(dupMsg);
        scrollToTopOfForm();
        return;
      }

      setError(
        submitErr?.message || "Unable to submit form. Please try again.",
      );
      scrollToTopOfForm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={formTopRef}
      className="relative scroll-mt-6 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl"
    >
      {/* SUBTLE GOLD ACCENT BAR */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#5B1B20] via-[#E2BA6E] to-[#5B1B20]" />

      <div className="p-6 md:p-8">
        {/* HEADER */}
        <div className="mb-6 flex items-center gap-3.5 border-b border-slate-100 pb-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#5B1B20] shadow-md ring-4 ring-[#E2BA6E]/25">
            <FileText className="h-5 w-5 text-[#E2BA6E]" />
          </div>

          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Create Digital Card
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enter member, contact, and medical details to submit the form.
            </p>
          </div>
        </div>

        {/* TOP FORM ERROR MESSAGE (SHOWN AT TOP AFTER SCROLLING UP) */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="rounded-lg p-1 text-rose-700 transition hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* INLINE CONFIRMATION BANNER ON SUCCESS ONLY */}
        {!error && submittedName && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Form filled successfully! ({submittedName})</span>
            </div>

            <button
              type="button"
              onClick={() => setSubmittedName("")}
              aria-label="Dismiss message"
              className="rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* SECTION 1: PROFILE */}
          <div className="space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#5B1B20]">
              Profile Information
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Full Name</label>
                <div className="flex gap-2">
                  <select
                    name="prefix"
                    value={formData.prefix}
                    onChange={handleChange}
                    disabled={submitting}
                    aria-label="Name title"
                    className="w-24 shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#5B1B20] focus:ring-4 focus:ring-[#5B1B20]/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">Title</option>
                    {NAME_PREFIXES.map((prefix) => (
                      <option key={prefix} value={prefix}>
                        {prefix}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    onKeyDown={handleNameKeyDown}
                    onPaste={handleNamePaste}
                    placeholder="Letters only (e.g. Amit Kulkarni)"
                    required
                    disabled={submitting}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Designation / Role</label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="Director"
                  required
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Department</label>
                <SearchableSelectField
                  name="department"
                  value={formData.department}
                  options={departmentList}
                  placeholder="Type or select department..."
                  emptyText="No matching department"
                  disabled={submitting}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Venture</label>
                <SearchableSelectField
                  name="venture"
                  value={formData.venture}
                  options={ventureList}
                  placeholder="Type or select venture..."
                  emptyText="No matching venture"
                  disabled={submitting}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="abc@aaryansgroup.org"
                  required
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#5B1B20]" />
                    Access Card Code (Admin Only)
                  </span>
                </label>
                <input
                  type="text"
                  name="secretCode"
                  inputMode="numeric"
                  pattern="[0-9]{1,18}"
                  maxLength={MAX_SECRET_CODE_DIGITS}
                  value={formData.secretCode}
                  onChange={handleSecretCodeChange}
                  onKeyDown={handleSecretCodeKeyDown}
                  onPaste={handleSecretCodePaste}
                  placeholder="Up to 18 digits only"
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: CONTACT & MEDICAL */}
          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#FAF8F5] p-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#5B1B20]">
              Contact & Medical Details
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Phone Number</label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-[#5B1B20] focus-within:ring-4 focus-within:ring-[#5B1B20]/10">
                  <span className="border-r border-slate-200 bg-slate-100/80 px-3 py-2.5 text-xs font-bold text-slate-600">
                    +91
                  </span>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleDigitChange("phone")}
                    maxLength={10}
                    inputMode="numeric"
                    pattern="[6-9][0-9]{9}"
                    placeholder="9876543210"
                    required
                    disabled={submitting}
                    className="w-full bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Blood Group</label>
                <select
                  name="bloodGroup"
                  value={formData.bloodGroup}
                  onChange={handleChange}
                  required
                  disabled={submitting}
                  className={`${INPUT_CLASS} bg-white font-semibold`}
                >
                  <option value="">Select blood group</option>
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Emergency Number</label>
              <div className="flex items-center overflow-hidden rounded-xl border border-rose-200/90 bg-white focus-within:border-rose-600 focus-within:ring-4 focus-within:ring-rose-500/10">
                <span className="border-r border-rose-200/80 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700">
                  +91
                </span>
                <input
                  type="text"
                  name="emergencyNumber"
                  value={formData.emergencyNumber}
                  onChange={handleDigitChange("emergencyNumber")}
                  maxLength={10}
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  placeholder="9876543210"
                  required
                  disabled={submitting}
                  className="w-full bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: ADDRESS */}
          <div>
            <label className={LABEL_CLASS}>Address</label>
            <textarea
              name="address"
              rows="3"
              value={formData.address}
              onChange={handleChange}
              placeholder="Level 9, A Wing Part, Tower B1..."
              required
              disabled={submitting}
              className={`${INPUT_CLASS} resize-none`}
            />
          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B1B20] px-5 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:bg-[#732328] hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? "Submitting..." : submitLabel}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
