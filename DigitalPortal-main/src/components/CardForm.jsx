import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, X } from "lucide-react";
import { PHONE_REGEX } from "../config";
import { buildCard } from "../utils/card";
import { fetchDepartments, fetchVentures } from "../lib/api";

/* =========================================================
   CREATE CARD FORM (SCROLL TO TOP + INLINE DUPLICATE MESSAGE)
   ========================================================= */

const NAME_PREFIXES = ["Mr.", "Mrs.", "Ms.", "Dr.", "Prof."];
const NAME_ONLY_REGEX = /^[A-Za-z\u00C0-\u024F]+(?: [A-Za-z\u00C0-\u024F]+)*$/;

const EMPTY_FORM = {
  prefix: "Mr.",
  fullName: "",
  title: "",
  department: "",
  venture: "",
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
    (lower.includes("email") && lower.includes("exist")) ||
    ((lower.includes("phone") ||
      lower.includes("number") ||
      lower.includes("mobile")) &&
      lower.includes("exist"));

  if (!isDup) return "";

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
    const value = e.target.value.replace(/\D/g, "").slice(0, 10);
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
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
        }),
        fullName: formattedFullName,
        department: cleanDept,
        dep: cleanDept,
        venture: cleanVenture,
        ventureName: cleanVenture,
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
                <select
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  required
                  disabled={submitting}
                  className={`${INPUT_CLASS} bg-white font-semibold`}
                >
                  <option value="">Select department</option>
                  {departmentList.map((dept) => {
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

              <div>
                <label className={LABEL_CLASS}>Venture</label>
                <select
                  name="venture"
                  value={formData.venture}
                  onChange={handleChange}
                  disabled={submitting}
                  className={`${INPUT_CLASS} bg-white font-semibold`}
                >
                  <option value="">Select venture</option>
                  {ventureList.map((v) => {
                    const label = typeof v === "string" ? v : v.name;
                    const key = typeof v === "string" ? v : v.id;
                    return (
                      <option key={key} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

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
