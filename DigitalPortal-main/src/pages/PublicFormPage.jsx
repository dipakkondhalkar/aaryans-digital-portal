import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import aaryansLogo from "../assets/image.png";
import { submitPublicCard } from "../lib/api";
import { COMPANY_NAME } from "../config";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const DEPARTMENTS = [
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
  fullName: "",
  title: "",
  department: "",
  email: "",
  phone: "",
  address: "",
  bloodGroup: "",
  emergencyNumber: "",
};

const normalizeDigits = (value, maxLength = 10) => {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(0, maxLength);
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedCard, setSubmittedCard] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "phone" || name === "emergencyNumber") {
      setForm((prev) => ({
        ...prev,
        [name]: normalizeDigits(value, 10),
      }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }

    if (error) setError("");
  };

  const validateForm = () => {
    const cleanName = form.fullName.trim();
    const cleanTitle = form.title.trim();
    const cleanDepartment = form.department.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = normalizeDigits(form.phone, 10);
    const cleanBloodGroup = form.bloodGroup.trim();
    const cleanEmergency = normalizeDigits(form.emergencyNumber, 10);
    const cleanAddress = form.address.trim();

    if (!cleanName || cleanName.length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }

    if (!cleanTitle || cleanTitle.length < 2) {
      return "Please enter your designation or role (at least 2 characters).";
    }

    if (!cleanDepartment || !DEPARTMENTS.includes(cleanDepartment)) {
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

    const cleanName = form.fullName.trim();
    const cleanTitle = form.title.trim();
    const cleanDepartment = form.department.trim();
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
                <input
                  type="text"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  className="w-full rounded-xl border border-[#d9cbb9] bg-[#fcfaf7] px-3.5 py-2.5 text-xs text-[#321b1e] outline-none focus:border-[#681F22]"
                />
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
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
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
