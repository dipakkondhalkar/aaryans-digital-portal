import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Loader2, X } from "lucide-react";
import { PHONE_REGEX } from "../config";
import { buildCard } from "../utils/card";

/* =========================================================
   CREATE CARD FORM (SUCCESS POPUP ONLY — NO QR OR DOWNLOAD)
   ========================================================= */

const EMPTY_FORM = {
  fullName: "",
  title: "",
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

export default function CardForm({ onCreate, submitLabel = "Submit Details" }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState("");
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  useEffect(() => {
    if (!showSuccessPopup) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowSuccessPopup(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    const timer = window.setTimeout(() => {
      setShowSuccessPopup(false);
    }, 4500);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [showSuccessPopup]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDigitChange = (fieldName) => (e) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, 10);
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError("");

    if (!PHONE_REGEX.test(formData.phone)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (
      formData.emergencyNumber &&
      !PHONE_REGEX.test(formData.emergencyNumber)
    ) {
      setError("Please enter a valid 10-digit Indian emergency number.");
      return;
    }

    try {
      setSubmitting(true);
      const newCard = buildCard(formData);

      if (typeof onCreate === "function") {
        await onCreate(newCard);
      }

      setSubmittedName(
        String(newCard?.fullName || formData.fullName || "").trim(),
      );
      setFormData(EMPTY_FORM);
      setShowSuccessPopup(true);
    } catch (submitErr) {
      console.error("Form submit error:", submitErr);
      setError(
        submitErr?.message || "Unable to submit form. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl">
      {/* SUBTLE GOLD ACCENT BAR */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#5B1B20] via-[#E2BA6E] to-[#5B1B20]" />

      {/* CENTERED SUCCESS POPUP */}
      {showSuccessPopup && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowSuccessPopup(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#E2BA6E]/50 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <h3 className="text-lg font-extrabold text-[#321b1e]">
              Form filled successfully!
            </h3>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {submittedName
                ? `Details for ${submittedName} have been submitted.`
                : "Your details have been submitted."}
            </p>

            <button
              type="button"
              onClick={() => setShowSuccessPopup(false)}
              className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-[#5B1B20] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#732328]"
            >
              OK
            </button>
          </div>
        </div>
      )}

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

        {/* INLINE CONFIRMATION BANNER AFTER POPUP CLOSES */}
        {submittedName && !showSuccessPopup && (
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

        {/* ERROR ALERT */}
        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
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
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Enter your name"
                  required
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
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
