import { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import aaryansLogo from "../assets/image.png";
import { fetchDepartments, fetchVentures, submitPublicCard } from "../lib/api";
import { COMPANY_NAME } from "../config";

const NAME_PREFIXES = ["Mr.", "Mrs.", "Ms.", "Dr.", "Prof."];
const NAME_ONLY_REGEX = /^[A-Za-z\u00C0-\u024F]+(?: [A-Za-z\u00C0-\u024F]+)*$/;
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const FALLBACK_DEPARTMENTS = [
  "Administration",
  "Human Resources (HR)",
  "Finance & Accounts",
  "Sales & Marketing",
  "Operations",
  "IT & Tech",
  "Legal & Compliance",
  "Other",
  "Project Head",
  "Project Manager",
];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_10_DIGIT_REGEX = /^[6-9]\d{9}$/;

const INITIAL_FORM = {
  prefix: "Mr.",
  fullName: "",
  title: "",
  department: "",
  venture: "",
  email: "",
  phone: "",
  address: "",
  bloodGroup: "",
  emergencyNumber: "",
};

const sanitizeNameInput = (value) => {
  return String(value || "")
    .replace(/[^A-Za-z\u00C0-\u024F ]+/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s+/, "");
};

const normalizeDigits = (value, maxLength = 10) => {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(0, maxLength);
};

const combineNameWithPrefix = (prefix, rawName) => {
  const cleanName = sanitizeNameInput(rawName).trim();
  const cleanPrefix = String(prefix || "").trim();
  if (!cleanName) return "";
  if (!cleanPrefix) return cleanName;

  const escaped = cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const alreadyPrefixed = new RegExp(`^${escaped}\\s+`, "i").test(cleanName);
  return alreadyPrefixed ? cleanName : `${cleanPrefix} ${cleanName}`;
};

const validatePhoneNumber = (digits, label = "phone number") => {
  if (!digits) {
    return `Please enter a 10-digit ${label}.`;
  }

  if (digits.length !== 10) {
    return `${label.charAt(0).toUpperCase() + label.slice(1)} must be exactly 10 digits.`;
  }

  if (/^(\d)\1{9}$/.test(digits)) {
    return `Please enter a valid ${label} (repeated digits are not allowed).`;
  }

  if (!MOBILE_10_DIGIT_REGEX.test(digits)) {
    return `Please enter a valid 10-digit mobile ${label} starting with 6, 7, 8, or 9.`;
  }

  return "";
};

export default function PublicFormPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [departments, setDepartments] = useState(FALLBACK_DEPARTMENTS);
  const [ventures, setVentures] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedCard, setSubmittedCard] = useState(null);

  useEffect(() => {
    let active = true;
    fetchDepartments()
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const normalized = list
          .map((dept) =>
            typeof dept === "string"
              ? dept.trim()
              : String(dept?.name || "").trim(),
          )
          .filter(Boolean);
        if (normalized.length > 0) {
          setDepartments(normalized);
        }
      })
      .catch((err) => {
        console.error("Failed to load departments:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchVentures()
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const normalized = list
          .map((v) =>
            typeof v === "string" ? v.trim() : String(v?.name || "").trim(),
          )
          .filter(Boolean);
        setVentures(normalized);
      })
      .catch((err) => {
        console.error("Failed to load ventures:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "fullName") {
      setForm((prev) => ({
        ...prev,
        fullName: sanitizeNameInput(value),
      }));
    } else if (name === "phone" || name === "emergencyNumber") {
      setForm((prev) => ({
        ...prev,
        [name]: normalizeDigits(value, 10),
      }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }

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
    setForm((prev) => ({
      ...prev,
      fullName: sanitizeNameInput(`${prev.fullName} ${cleanedPaste}`).trim(),
    }));
    if (error) setError("");
  };

  const validateForm = () => {
    const rawName = sanitizeNameInput(form.fullName).trim();
    const cleanName = combineNameWithPrefix(form.prefix, rawName);
    const cleanTitle = form.title.trim();
    const cleanDepartment = form.department.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = normalizeDigits(form.phone, 10);
    const cleanBloodGroup = form.bloodGroup.trim();
    const cleanEmergency = normalizeDigits(form.emergencyNumber, 10);
    const cleanAddress = form.address.trim();

    if (!rawName || rawName.length < 2 || !NAME_ONLY_REGEX.test(rawName)) {
      return "Please enter a valid name using letters only (no numbers or special characters).";
    }

    if (!cleanName || cleanName.length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }

    if (!cleanTitle || cleanTitle.length < 2) {
      return "Please enter your designation or role (at least 2 characters).";
    }

    if (!cleanDepartment || !departments.includes(cleanDepartment)) {
      return "Please select a valid department.";
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return "Please enter a valid email address.";
    }

    const phoneError = validatePhoneNumber(cleanPhone, "phone number");
    if (phoneError) {
      return phoneError;
    }

    if (!cleanBloodGroup || !BLOOD_GROUPS.includes(cleanBloodGroup)) {
      return "Please select a valid blood group.";
    }

    const emergencyError = validatePhoneNumber(
      cleanEmergency,
      "emergency number",
    );
    if (emergencyError) {
      return emergencyError;
    }

    if (cleanPhone === cleanEmergency) {
      return "Emergency number should be different from your primary phone number.";
    }

    if (!cleanAddress || cleanAddress.length < 4) {
      return "Please enter a valid address (at least 4 characters).";
    }

    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    const cleanName = combineNameWithPrefix(form.prefix, form.fullName);
    const cleanTitle = form.title.trim();
    const cleanDepartment = form.department.trim();
    const cleanVenture = form.venture.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = normalizeDigits(form.phone, 10);
    const cleanEmergency = normalizeDigits(form.emergencyNumber, 10);
    const cleanAddress = form.address.trim();

    setSubmitting(true);
    try {
      const created = await submitPublicCard({
        fullName: cleanName,
        title: cleanTitle,
        department: cleanDepartment,
        dep: cleanDepartment,
        venture: cleanVenture,
        ventureName: cleanVenture,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        bloodGroup: form.bloodGroup,
        emergencyNumber: cleanEmergency,
        status: "pending",
      });
      setSubmittedCard(
        created || {
          fullName: cleanName,
          title: cleanTitle,
          department: cleanDepartment,
          dep: cleanDepartment,
          venture: cleanVenture,
          ventureName: cleanVenture,
          email: cleanEmail,
          phone: cleanPhone,
          address: cleanAddress,
          bloodGroup: form.bloodGroup,
          emergencyNumber: cleanEmergency,
          status: "pending",
        },
      );
    } catch (err) {
      setError(err.message || "Could not submit your details.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setSubmittedCard(null);
    setError("");
  };

  const submittedDepartment =
    submittedCard?.department || submittedCard?.dep || "";
  const submittedVenture =
    submittedCard?.venture ||
    submittedCard?.ventureName ||
    submittedCard?.venture_name ||
    "";

  return (
    <div className="min-h-screen bg-[#f7f0e5] px-4 py-8">
      <div className="mx-auto max-w-lg overflow-hidden rounded-3xl border border-[#e3d6c5] bg-white shadow-xl">
        {/* HEADER */}
        <div className="bg-[#681F22] px-6 py-6 text-center">
          {aaryansLogo && (
            <img
              src={aaryansLogo}
              alt={COMPANY_NAME || "Aaryans Group of Companies"}
              className="mx-auto mb-2.5 h-14 w-auto rounded-lg bg-white/95 object-contain p-1.5"
            />
          )}
          <h1 className="text-lg font-bold tracking-wide text-[#E2BA6E]">
            {COMPANY_NAME || "Aaryans Group of Companies"}
          </h1>
          <p className="mt-1 text-xs text-[#f7e7c8]">
            Fill in your details below to submit your card for admin approval
          </p>
        </div>

        {/* BODY */}
        <div className="p-6">
          {submittedCard ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <h2 className="text-base font-bold text-[#321b1e]">
                Submitted for Approval
              </h2>
              <p className="mt-1 text-xs text-gray-600">
                Your details are now in the <strong>Pending</strong> list for
                admin review.
              </p>

              <div className="mt-4 space-y-1.5 rounded-xl border border-[#ece2d6] bg-white p-4 text-left text-xs text-gray-700">
                <div>
                  <strong>Name:</strong>{" "}
                  {submittedCard.fullName || submittedCard.full_name}
                </div>
                <div>
                  <strong>Designation:</strong> {submittedCard.title}
                </div>
                {submittedDepartment && (
                  <div>
                    <strong>Department:</strong> {submittedDepartment}
                  </div>
                )}
                {submittedVenture && (
                  <div>
                    <strong>Venture:</strong> {submittedVenture}
                  </div>
                )}
                {submittedCard.email && (
                  <div>
                    <strong>Email:</strong> {submittedCard.email}
                  </div>
                )}
                {submittedCard.phone && (
                  <div>
                    <strong>Phone:</strong> +91 {submittedCard.phone}
                  </div>
                )}
                {(submittedCard.bloodGroup || submittedCard.blood_group) && (
                  <div>
                    <strong>Blood Group:</strong>{" "}
                    {submittedCard.bloodGroup || submittedCard.blood_group}
                  </div>
                )}
                {(submittedCard.emergencyNumber ||
                  submittedCard.emergency_number) && (
                  <div>
                    <strong>Emergency Number:</strong> +91{" "}
                    {submittedCard.emergencyNumber ||
                      submittedCard.emergency_number}
                  </div>
                )}
                {submittedCard.address && (
                  <div>
                    <strong>Address:</strong> {submittedCard.address}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#681F22] px-4 py-2 text-xs font-bold text-[#E2BA6E] transition hover:bg-[#52171a]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Submit Another Entry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                  Full Name *
                </label>
                <div className="flex gap-2">
                  <select
                    name="prefix"
                    value={form.prefix}
                    onChange={handleChange}
                    aria-label="Name title"
                    className="w-24 shrink-0 rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-2.5 py-2.5 text-xs font-semibold text-[#321b1e] outline-none focus:border-[#681F22]"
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
                    value={form.fullName}
                    onChange={handleChange}
                    onKeyDown={handleNameKeyDown}
                    onPaste={handleNamePaste}
                    placeholder="Letters only (e.g. Amit Kulkarni)"
                    className="flex-1 rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Designation / Role *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="e.g. Senior Developer"
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Department *
                  </label>
                  <select
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  >
                    <option value="">Select Department</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                  Venture
                </label>
                <select
                  name="venture"
                  value={form.venture}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                >
                  <option value="">Select Venture</option>
                  {ventures.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Phone Number (10 digits) *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Blood Group *
                  </label>
                  <select
                    name="bloodGroup"
                    value={form.bloodGroup}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  >
                    <option value="">Select Blood Group</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                    Emergency Number (10 digits) *
                  </label>
                  <input
                    type="tel"
                    name="emergencyNumber"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.emergencyNumber}
                    onChange={handleChange}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#321b1e]">
                  Address *
                </label>
                <textarea
                  name="address"
                  rows={2}
                  value={form.address}
                  onChange={handleChange}
                  placeholder="City / Office Address"
                  className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#681F22] py-3 text-xs font-bold uppercase tracking-wider text-[#E2BA6E] shadow-md transition hover:bg-[#52171a] disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit Details"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
