import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";

const createMemberProfile = () => ({
  name: "",
  dob: "",
  gender: "",
  relationNote: "",
  mobileNumber: "",
  occupation: "",
});

const INITIAL_FORM = {
  personal: {
    name: "",
    dob: "",
    placeOfBirth: "",
    gender: "",
    maritalStatus: "",
    nationality: "Indian",
    bloodGroup: "",
    panNo: "",
    aadhaarNo: "",
    passportNo: "",
    passportValidTill: "",
    drivingLicenceNo: "",
    dlValidTill: "",
    lifeInsuranceNo: "",
    lifeInsuranceValidTill: "",
    mediclaimNo: "",
    mediclaimValidTill: "",
    identificationMark: "",
    education: "",
    otherEducation: "",
    training: "",
    hobbies: "",
  },
  contact: {
    residentialAddress: "",
    currentAddress: "",
    mobileNumber: "",
    alternateMobileNumber: "",
    whatsappNumbers: "",
    telegramNumbers: "",
    emailId: "",
    otherEmailId: "",
    facebook: "",
    xHandle: "",
    instagram: "",
    linkedinId: "",
    otherSocialMediaIds: "",
  },
  bankAndFinancial: {
    bankAccount01: "",
    bankAccount02: "",
    bankAccount03: "",
    bankAccount04: "",
    ifscCode: "",
    financialInformation: "",
    pastWorkExperience: "",
    currentWorkOutsideAaryans: "",
    emergencyContactDetails: "",
  },
  advisorsAndDeclaration: {
    legalAdvisorName: "",
    legalAdvisorMobile: "",
    legalAdvisorEmail: "",
    caName: "",
    caMobile: "",
    caEmail: "",
    doctorName: "",
    doctorMobile: "",
    doctorEmail: "",
    selfDeclaration: "",
    selfCertification: "",
    signatureThumbNote: "",
    declarationDate: "",
  },
  family: {
    mother: createMemberProfile(),
    father: createMemberProfile(),
    spouse: createMemberProfile(),
    children: createMemberProfile(),
    siblings: createMemberProfile(),
  },
  sectionDExtra: {
    sectionLabel: "",
    includeGroupNote: "",
    profile: createMemberProfile(),
  },
};

const STEPS = [
  { id: "personal", label: "Personal" },
  { id: "contact", label: "Contact" },
  { id: "bank", label: "Bank & Work" },
  { id: "advisors", label: "Advisors & Declaration" },
  { id: "mother", label: "Mother" },
  { id: "father", label: "Father" },
  { id: "spouse", label: "Spouse" },
  { id: "children", label: "Children" },
  { id: "siblings", label: "Siblings" },
  { id: "sectionDExtra", label: "Additional" },
  { id: "review", label: "Review & Submit" },
];

const baseInputClass =
  "w-full rounded-md border bg-white px-2.5 py-2 text-[13px] text-[#2B1509] placeholder:text-[#2B1509]/40 transition focus:outline-none focus:ring-2";
const normalInputClass = `${baseInputClass} border-[#4A2511]/25 focus:border-[#4A2511] focus:ring-[#E2BA6E]/50`;
const errorInputClass = `${baseInputClass} border-rose-500 bg-rose-50/40 focus:border-rose-600 focus:ring-rose-200`;

const FAKE_WORDS = new Set([
  "test",
  "testing",
  "asdf",
  "qwerty",
  "na",
  "n/a",
  "none",
  "null",
  "fake",
  "dummy",
  "abc",
  "xyz",
  "demo",
]);

function hasFakeText(value = "") {
  const trimmed = String(value).trim().toLowerCase();
  if (!trimmed) return false;
  if (FAKE_WORDS.has(trimmed)) return true;
  if (/^(.)\1{2,}$/.test(trimmed.replace(/\s+/g, ""))) return true;
  return false;
}

function digitsOnly(value = "") {
  return String(value).replace(/\D/g, "");
}

function sanitizeNameInput(value = "") {
  return String(value)
    .replace(/[^A-Za-z .'-]/g, "")
    .replace(/\s{2,}/g, " ");
}

function sanitizeMobileInput(value = "") {
  return digitsOnly(value).slice(0, 10);
}

function sanitizeId12Input(value = "") {
  return digitsOnly(value).slice(0, 12);
}

function sanitizeBankAccountInput(value = "") {
  return digitsOnly(value).slice(0, 18);
}

function sanitizePanInput(value = "") {
  return String(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
}

function sanitizeIfscInput(value = "") {
  return String(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 11);
}

function normalizePhone10(value = "") {
  const d = digitsOnly(value);
  return d.length === 12 && d.startsWith("91") ? d.slice(2) : d;
}

function isValidMobile10(value = "") {
  const d = normalizePhone10(value);
  if (!/^[6-9]\d{9}$/.test(d)) return false;
  if (/^(\d)\1{9}$/.test(d)) return false;
  if (d === "1234567890" || d === "9876543210") return false;
  return true;
}

function isValidEmail(value = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value).trim());
}

function isPastOrToday(dateStr = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  return dateStr <= new Date().toISOString().slice(0, 10);
}

function parseJsonSafe(val) {
  if (!val) return {};
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return {};
  }
}

function validateOptionalAccount(val = "") {
  const trimmed = String(val).trim();
  if (!trimmed) return true;
  const d = digitsOnly(trimmed);
  return d.length >= 9 && d.length <= 18 && !/^(\d)\1+$/.test(d);
}

function validateStep(stepId, form) {
  const errors = {};

  if (stepId === "personal") {
    const p = form.personal;
    const name = p.name.trim();
    if (name.length < 2 || hasFakeText(name) || !/^[A-Za-z .'-]+$/.test(name)) {
      errors["personal.name"] = "Enter a valid full name (letters only).";
    }
    if (!isPastOrToday(p.dob)) {
      errors["personal.dob"] = "Select a valid past date of birth.";
    }
    if (p.placeOfBirth.trim().length < 2 || hasFakeText(p.placeOfBirth)) {
      errors["personal.placeOfBirth"] = "Enter a valid place of birth.";
    }
    if (!p.gender) errors["personal.gender"] = "Please select gender.";
    if (!p.maritalStatus) errors["personal.maritalStatus"] = "Please select marital status.";
    if (p.nationality.trim().length < 2 || hasFakeText(p.nationality)) {
      errors["personal.nationality"] = "Enter nationality.";
    }
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(p.panNo.trim().toUpperCase())) {
      errors["personal.panNo"] = "Use PAN format ABCDE1234F.";
    }
    const idDigits = digitsOnly(p.aadhaarNo);
    if (!/^[2-9]\d{11}$/.test(idDigits) || /^(\d)\1{11}$/.test(idDigits)) {
      errors["personal.aadhaarNo"] = "Enter exactly 12 digits (no spaces or symbols).";
    }
    if (!p.bloodGroup) errors["personal.bloodGroup"] = "Please select blood group.";
    if (p.education.trim().length < 2 || hasFakeText(p.education)) {
      errors["personal.education"] = "Enter education qualification.";
    }
    if (
      p.passportNo.trim() &&
      !/^[A-PR-WY][1-9]\d\s?\d{4}[1-9]$/.test(p.passportNo.trim().toUpperCase())
    ) {
      errors["personal.passportNo"] = "Enter a valid passport number (e.g., J1234567).";
    }
    if (p.passportValidTill && !/^\d{4}-\d{2}-\d{2}$/.test(p.passportValidTill)) {
      errors["personal.passportValidTill"] = "Select a valid date.";
    }
    if (p.dlValidTill && !/^\d{4}-\d{2}-\d{2}$/.test(p.dlValidTill)) {
      errors["personal.dlValidTill"] = "Select a valid date.";
    }
  }

  if (stepId === "contact") {
    const c = form.contact;
    if (c.residentialAddress.trim().length < 8 || hasFakeText(c.residentialAddress)) {
      errors["contact.residentialAddress"] = "Enter complete residential address (min 8 chars).";
    }
    if (c.currentAddress.trim().length < 8 || hasFakeText(c.currentAddress)) {
      errors["contact.currentAddress"] = "Enter complete current address (min 8 chars).";
    }
    if (!isValidMobile10(c.mobileNumber)) {
      errors["contact.mobileNumber"] = "Enter exactly 10 digits starting with 6-9.";
    }
    if (c.alternateMobileNumber.trim() && !isValidMobile10(c.alternateMobileNumber)) {
      errors["contact.alternateMobileNumber"] = "Enter 10 digits starting with 6-9.";
    }
    if (!isValidEmail(c.emailId)) {
      errors["contact.emailId"] = "Enter a valid email (e.g., name@company.com).";
    }
    if (c.otherEmailId.trim() && !isValidEmail(c.otherEmailId)) {
      errors["contact.otherEmailId"] = "Enter a valid secondary email.";
    }
  }

  if (stepId === "bank") {
    const b = form.bankAndFinancial;
    const acc1 = digitsOnly(b.bankAccount01);
    if (acc1.length < 9 || acc1.length > 18 || /^(\d)\1+$/.test(acc1)) {
      errors["bankAndFinancial.bankAccount01"] = "Primary account must be 9-18 digits.";
    }
    if (!validateOptionalAccount(b.bankAccount02)) {
      errors["bankAndFinancial.bankAccount02"] = "Account 02 must be 9-18 digits.";
    }
    if (!validateOptionalAccount(b.bankAccount03)) {
      errors["bankAndFinancial.bankAccount03"] = "Account 03 must be 9-18 digits.";
    }
    if (!validateOptionalAccount(b.bankAccount04)) {
      errors["bankAndFinancial.bankAccount04"] = "Account 04 must be 9-18 digits.";
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifscCode.trim().toUpperCase())) {
      errors["bankAndFinancial.ifscCode"] = "Enter valid IFSC (e.g., HDFC0001234).";
    }
    if (b.emergencyContactDetails.trim().length < 6 || hasFakeText(b.emergencyContactDetails)) {
      errors["bankAndFinancial.emergencyContactDetails"] = "Enter emergency contact details.";
    }
  }

  if (stepId === "advisors") {
    const a = form.advisorsAndDeclaration;
    if (a.legalAdvisorName.trim() && !/^[A-Za-z .'-]+$/.test(a.legalAdvisorName.trim())) {
      errors["advisorsAndDeclaration.legalAdvisorName"] = "Letters only.";
    }
    if (a.caName.trim() && !/^[A-Za-z .'-]+$/.test(a.caName.trim())) {
      errors["advisorsAndDeclaration.caName"] = "Letters only.";
    }
    if (a.doctorName.trim() && !/^[A-Za-z .'-]+$/.test(a.doctorName.trim())) {
      errors["advisorsAndDeclaration.doctorName"] = "Letters only.";
    }
    if (a.legalAdvisorEmail.trim() && !isValidEmail(a.legalAdvisorEmail)) {
      errors["advisorsAndDeclaration.legalAdvisorEmail"] = "Enter a valid email.";
    }
    if (a.caEmail.trim() && !isValidEmail(a.caEmail)) {
      errors["advisorsAndDeclaration.caEmail"] = "Enter a valid email.";
    }
    if (a.doctorEmail.trim() && !isValidEmail(a.doctorEmail)) {
      errors["advisorsAndDeclaration.doctorEmail"] = "Enter a valid email.";
    }
    if (a.legalAdvisorMobile.trim() && !isValidMobile10(a.legalAdvisorMobile)) {
      errors["advisorsAndDeclaration.legalAdvisorMobile"] = "Enter 10 digits starting with 6-9.";
    }
    if (a.caMobile.trim() && !isValidMobile10(a.caMobile)) {
      errors["advisorsAndDeclaration.caMobile"] = "Enter 10 digits starting with 6-9.";
    }
    if (a.doctorMobile.trim() && !isValidMobile10(a.doctorMobile)) {
      errors["advisorsAndDeclaration.doctorMobile"] = "Enter 10 digits starting with 6-9.";
    }
    if (a.selfDeclaration.trim().length < 10 || hasFakeText(a.selfDeclaration)) {
      errors["advisorsAndDeclaration.selfDeclaration"] = "Write at least 10 characters.";
    }
    if (a.selfCertification.trim().length < 10 || hasFakeText(a.selfCertification)) {
      errors["advisorsAndDeclaration.selfCertification"] = "Write at least 10 characters.";
    }
    if (!isPastOrToday(a.declarationDate)) {
      errors["advisorsAndDeclaration.declarationDate"] = "Select a valid declaration date.";
    }
  }

  if (["mother", "father", "spouse", "children", "siblings"].includes(stepId)) {
    const m = form.family[stepId];
    if (m.name.trim() && !/^[A-Za-z .'-]+$/.test(m.name.trim())) {
      errors[`family.${stepId}.name`] = "Letters only.";
    }
    if (m.mobileNumber.trim() && !isValidMobile10(m.mobileNumber)) {
      errors[`family.${stepId}.mobileNumber`] = "Enter 10 digits starting with 6-9.";
    }
    if (m.dob && !isPastOrToday(m.dob)) {
      errors[`family.${stepId}.dob`] = "Date of birth must be today or earlier.";
    }
  }

  if (stepId === "sectionDExtra") {
    const p = form.sectionDExtra.profile;
    if (p.name.trim() && !/^[A-Za-z .'-]+$/.test(p.name.trim())) {
      errors["sectionDExtra.profile.name"] = "Letters only.";
    }
    if (p.mobileNumber.trim() && !isValidMobile10(p.mobileNumber)) {
      errors["sectionDExtra.profile.mobileNumber"] = "Enter 10 digits starting with 6-9.";
    }
    if (p.dob && !isPastOrToday(p.dob)) {
      errors["sectionDExtra.profile.dob"] = "Date of birth must be today or earlier.";
    }
  }

  return errors;
}

function SectionCard({ title, subtitle, children }) {
  return (
    <section className="rounded-xl border border-[#4A2511]/20 bg-[#FAF7F4] p-3.5 sm:p-4">
      <div className="mb-3 border-b border-[#4A2511]/15 pb-2">
        <h2 className="text-sm font-bold text-[#2B1509] sm:text-base">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#2B1509]/70">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ fieldKey, label, error, hint, children, full = false }) {
  return (
    <label data-field-key={fieldKey} className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-xs font-semibold text-[#4A2511]">{label}</span>
      {children}
      {hint && !error && <span className="mt-0.5 block text-[11px] text-[#2B1509]/60">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-semibold text-rose-700">{error}</span>}
    </label>
  );
}

function MemberFields({ data, errors = {}, prefix, onChange, notePlaceholder }) {
  const cls = (k) => (errors[`${prefix}.${k}`] ? errorInputClass : normalInputClass);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field fieldKey={`${prefix}.name`} label="Full Name" error={errors[`${prefix}.name`]}>
        <input
          className={cls("name")}
          placeholder="e.g., Sunita Deshmukh"
          value={data.name}
          onChange={(e) => onChange("name", sanitizeNameInput(e.target.value))}
        />
      </Field>
      <Field fieldKey={`${prefix}.dob`} label="Date of Birth" error={errors[`${prefix}.dob`]}>
        <input
          type="date"
          className={cls("dob")}
          value={data.dob}
          onChange={(e) => onChange("dob", e.target.value)}
        />
      </Field>
      <Field fieldKey={`${prefix}.gender`} label="Gender" error={errors[`${prefix}.gender`]}>
        <select
          className={cls("gender")}
          value={data.gender}
          onChange={(e) => onChange("gender", e.target.value)}
        >
          <option value="">Select</option>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
          <option value="Other">Other</option>
        </select>
      </Field>
      <Field fieldKey={`${prefix}.mobileNumber`} label="Mobile Number" error={errors[`${prefix}.mobileNumber`]}>
        <input
          inputMode="numeric"
          maxLength={10}
          className={cls("mobileNumber")}
          placeholder="e.g., 9876543210"
          value={data.mobileNumber}
          onChange={(e) => onChange("mobileNumber", sanitizeMobileInput(e.target.value))}
        />
      </Field>
      <Field fieldKey={`${prefix}.occupation`} label="Occupation" error={errors[`${prefix}.occupation`]}>
        <input
          className={cls("occupation")}
          placeholder="e.g., Homemaker / Engineer"
          value={data.occupation}
          onChange={(e) => onChange("occupation", e.target.value)}
        />
      </Field>
      <Field fieldKey={`${prefix}.relationNote`} label="Notes / Relation Details" error={errors[`${prefix}.relationNote`]}>
        <input
          className={cls("relationNote")}
          placeholder={notePlaceholder || "e.g., Retired teacher"}
          value={data.relationNote}
          onChange={(e) => onChange("relationNote", e.target.value)}
        />
      </Field>
    </div>
  );
}

export default function OtherInformationPage() {
  const { cardCode } = useParams();
  const cardTopRef = useRef(null);
  const formRef = useRef(null);

  const { code, isTokenLink } = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const queryToken = (params.get("t") || params.get("token") || "").trim();
    if (queryToken) return { code: queryToken, isTokenLink: true };
    if (cardCode) return { code: String(cardCode).trim(), isTokenLink: true };
    const match = window.location.pathname.match(/\/otherinformation-(.+)$/i);
    if (match?.[1]) {
      return { code: decodeURIComponent(match[1]).trim(), isTokenLink: false };
    }
    return { code: (params.get("cardId") || "").trim(), isTokenLink: false };
  }, [cardCode]);

  const apiBase = useMemo(
    () => (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, ""),
    [],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!code) {
      setLoadError("Missing secure link token. Open /otherInformation/<token>.");
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError("");

    fetch(`${apiBase}/api/public/other-information/by-code/${encodeURIComponent(code)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || `Request failed (${res.status})`);
        }
        return data;
      })
      .then((data) => {
        if (!active || !data) return;
        const card = data.card || {};
        const saved = data.otherInformation || {};
        const personalSaved = parseJsonSafe(saved.personal_json);
        const contactSaved = parseJsonSafe(saved.contact_json);
        const bankSaved = parseJsonSafe(saved.bank_financial_json);
        const advisorsSaved = parseJsonSafe(saved.advisors_declaration_json);
        const familySaved = parseJsonSafe(saved.family_json);
        const extraSaved = parseJsonSafe(saved.extra_details_json);

        const {
          mothersName: _m,
          fathersName: _f,
          spousesName: _s,
          ...cleanPersonalSaved
        } = personalSaved;

        const cardName = card.fullName || card.full_name || "";
        const cardBlood = card.bloodGroup || card.blood_group || "";

        setForm((prev) => ({
          ...prev,
          personal: {
            ...prev.personal,
            name: cleanPersonalSaved.name || saved.full_name || cardName,
            bloodGroup: cleanPersonalSaved.bloodGroup || cardBlood,
            panNo: cleanPersonalSaved.panNo || saved.pan_no || "",
            ...cleanPersonalSaved,
          },
          contact: {
            ...prev.contact,
            mobileNumber: contactSaved.mobileNumber || saved.mobile || card.phone || "",
            emailId: contactSaved.emailId || saved.email || card.email || "",
            residentialAddress: contactSaved.residentialAddress || card.address || "",
            currentAddress: contactSaved.currentAddress || card.address || "",
            ...contactSaved,
          },
          bankAndFinancial: { ...prev.bankAndFinancial, ...bankSaved },
          advisorsAndDeclaration: { ...prev.advisorsAndDeclaration, ...advisorsSaved },
          family: {
            mother: { ...prev.family.mother, ...(familySaved.mother || {}) },
            father: { ...prev.family.father, ...(familySaved.father || {}) },
            spouse: { ...prev.family.spouse, ...(familySaved.spouse || {}) },
            children: { ...prev.family.children, ...(familySaved.children || {}) },
            siblings: { ...prev.family.siblings, ...(familySaved.siblings || {}) },
          },
          sectionDExtra: {
            ...prev.sectionDExtra,
            ...(extraSaved.sectionDExtra || {}),
            profile: {
              ...prev.sectionDExtra.profile,
              ...(extraSaved.sectionDExtra?.profile || {}),
            },
          },
        }));
      })
      .catch((err) => {
        if (active) setLoadError(err.message || "Unable to load form.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [apiBase, code]);

  const currentStep = STEPS[stepIndex];
  const progressPct = Math.round(((stepIndex + 1) / STEPS.length) * 100);
  const inputCls = (key) => (errors[key] ? errorInputClass : normalInputClass);

  const scrollToTop = () => {
    cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const focusErrorField = (errObj) => {
    const firstKey = Object.keys(errObj || {})[0];
    if (!firstKey) return;
    requestAnimationFrame(() => {
      const container = formRef.current?.querySelector(`[data-field-key="${firstKey}"]`);
      if (!container) return;
      container.scrollIntoView({ behavior: "smooth", block: "center" });
      const control = container.querySelector("input, select, textarea");
      control?.focus?.({ preventScroll: true });
    });
  };

  const clearErrorKey = (errKey) => {
    setErrors((prev) => {
      if (!prev[errKey]) return prev;
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
  };

  const updateGroup = (groupKey, fieldKey, value) => {
    clearErrorKey(`${groupKey}.${fieldKey}`);
    setForm((prev) => ({
      ...prev,
      [groupKey]: { ...prev[groupKey], [fieldKey]: value },
    }));
  };

  const updateFamilyMember = (memberKey, fieldKey, value) => {
    clearErrorKey(`family.${memberKey}.${fieldKey}`);
    setForm((prev) => ({
      ...prev,
      family: {
        ...prev.family,
        [memberKey]: { ...prev.family[memberKey], [fieldKey]: value },
      },
    }));
  };

  const handleNextPage = () => {
    const stepErrors = validateStep(currentStep.id, form);
    if (Object.keys(stepErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...stepErrors }));
      setSubmitError("Please fix the highlighted field(s) below to continue.");
      focusErrorField(stepErrors);
      return;
    }
    setSubmitError("");
    setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
    scrollToTop();
  };

  const collectAllValidationErrors = () => {
    const allErrors = {};
    let firstInvalid = -1;
    STEPS.forEach((step, idx) => {
      if (step.id === "review") return;
      const errs = validateStep(step.id, form);
      Object.assign(allErrors, errs);
      if (Object.keys(errs).length > 0 && firstInvalid === -1) {
        firstInvalid = idx;
      }
    });
    return { allErrors, firstInvalid };
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    setSubmitError("");

    const { allErrors, firstInvalid } = collectAllValidationErrors();
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      setSubmitError("Some required or invalid fields need attention.");
      if (firstInvalid >= 0 && firstInvalid !== stepIndex) {
        setStepIndex(firstInvalid);
      }
      focusErrorField(allErrors);
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmSubmit = async () => {
    setShowConfirmModal(false);
    setSubmitError("");
    setSubmitting(true);

    try {
      const { aadhaarNo: _ignoredId, ...safePersonal } = form.personal;
      const res = await fetch(
        `${apiBase}/api/public/other-information/by-code/${encodeURIComponent(code)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: form.personal.name.trim(),
            email: form.contact.emailId.trim().toLowerCase(),
            mobile: normalizePhone10(form.contact.mobileNumber),
            panNo: form.personal.panNo.trim().toUpperCase(),
            personal: safePersonal,
            contact: form.contact,
            bankAndFinancial: form.bankAndFinancial,
            advisorsAndDeclaration: form.advisorsAndDeclaration,
            family: form.family,
            extraDetails: { sectionDExtra: form.sectionDExtra },
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) {
          setErrors(data.errors);
          focusErrorField(data.errors);
        }
        throw new Error(data.message || "Could not save Other Information.");
      }
      setSubmittedSuccess(true);
      scrollToTop();
    } catch (err) {
      setSubmitError(err.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F4] p-4 text-sm text-[#2B1509]">
        Loading your pre-filled form...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F4] p-4">
        <div className="w-full max-w-md rounded-xl border border-rose-300 bg-white p-5 text-sm shadow-sm">
          <p className="font-bold text-rose-700">Invalid link or lookup error</p>
          <p className="mt-1.5 text-[#2B1509]/80">{loadError}</p>
          <p className="mt-3 break-all text-xs text-[#2B1509]/60">
            Requested: {apiBase}/api/public/other-information/by-code/
            {code ? (isTokenLink ? "token" : code) : "(empty)"}
          </p>
        </div>
      </div>
    );
  }

  if (submittedSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F4] px-4 py-10 text-[#2B1509]">
        <div className="w-full max-w-md rounded-2xl border border-[#4A2511]/25 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#2B1509] text-xl text-[#E2BA6E]">
            ✓
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#4A2511]">
            Aaryans Group of Companies
          </p>
          <h1 className="mt-1.5 text-xl font-bold text-[#2B1509]">
            Form Filled Successfully
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#2B1509]/75 sm:text-sm">
            Your Other Information has been saved for{" "}
            <strong>{form.personal.name || "Employee"}</strong>.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubmittedSuccess(false);
              setStepIndex(0);
            }}
            className="mt-5 rounded-lg border border-[#4A2511]/30 bg-[#FAF7F4] px-4 py-2 text-xs font-semibold text-[#2B1509] hover:bg-[#F7EFE8] sm:text-sm"
          >
            Review or Update Details
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={cardTopRef} className="min-h-screen bg-[#FAF7F4] px-3 py-4 text-[#2B1509] sm:px-4 sm:py-6">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-[#4A2511]/25 bg-white shadow-sm">
        <div className="bg-[#2B1509] px-4 py-3.5 text-[#E2BA6E] sm:px-5 sm:py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#E2BA6E]/80">
              Aaryans Group of Companies
            </p>
            <h1 className="text-base font-bold text-white sm:text-lg">
              Other Information Form
            </h1>
            <p className="mt-0.5 text-[11px] text-[#E2BA6E]/90">
              Step {stepIndex + 1} of {STEPS.length}: {currentStep.label}
            </p>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#E2BA6E] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
            {STEPS.map((s, idx) => {
              const hasStepErr = Object.keys(validateStep(s.id, form)).length > 0;
              const active = idx === stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSubmitError("");
                    setStepIndex(idx);
                    scrollToTop();
                  }}
                  className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-[#E2BA6E] text-[#2B1509]"
                      : hasStepErr && idx < stepIndex
                        ? "bg-rose-950 text-rose-200 ring-1 ring-rose-400"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  {idx + 1}. {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <form ref={formRef} onSubmit={handleRequestSubmit} noValidate className="space-y-4 p-3.5 sm:p-5">
          {currentStep.id === "personal" && (
            <SectionCard
              title="Personal Details"
              subtitle="Core identity, education, and document numbers."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field fieldKey="personal.name" label="Full Name *" error={errors["personal.name"]}>
                  <input
                    className={inputCls("personal.name")}
                    placeholder="e.g., Vivek Kulkarni"
                    value={form.personal.name}
                    onChange={(e) => updateGroup("personal", "name", sanitizeNameInput(e.target.value))}
                  />
                </Field>
                <Field fieldKey="personal.dob" label="Date of Birth *" error={errors["personal.dob"]}>
                  <input
                    type="date"
                    className={inputCls("personal.dob")}
                    value={form.personal.dob}
                    onChange={(e) => updateGroup("personal", "dob", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.placeOfBirth" label="Place of Birth *" error={errors["personal.placeOfBirth"]}>
                  <input
                    className={inputCls("personal.placeOfBirth")}
                    placeholder="e.g., Pune, Maharashtra"
                    value={form.personal.placeOfBirth}
                    onChange={(e) => updateGroup("personal", "placeOfBirth", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.gender" label="Gender *" error={errors["personal.gender"]}>
                  <select
                    className={inputCls("personal.gender")}
                    value={form.personal.gender}
                    onChange={(e) => updateGroup("personal", "gender", e.target.value)}
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field fieldKey="personal.maritalStatus" label="Marital Status *" error={errors["personal.maritalStatus"]}>
                  <select
                    className={inputCls("personal.maritalStatus")}
                    value={form.personal.maritalStatus}
                    onChange={(e) => updateGroup("personal", "maritalStatus", e.target.value)}
                  >
                    <option value="">Select status</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </Field>
                <Field fieldKey="personal.nationality" label="Nationality *" error={errors["personal.nationality"]}>
                  <input
                    className={inputCls("personal.nationality")}
                    placeholder="e.g., Indian"
                    value={form.personal.nationality}
                    onChange={(e) => updateGroup("personal", "nationality", sanitizeNameInput(e.target.value))}
                  />
                </Field>
                <Field fieldKey="personal.bloodGroup" label="Blood Group *" error={errors["personal.bloodGroup"]}>
                  <select
                    className={inputCls("personal.bloodGroup")}
                    value={form.personal.bloodGroup}
                    onChange={(e) => updateGroup("personal", "bloodGroup", e.target.value)}
                  >
                    <option value="">Select blood group</option>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field fieldKey="personal.panNo" label="PAN Number *" error={errors["personal.panNo"]} hint="10 chars: ABCDE1234F">
                  <input
                    maxLength={10}
                    className={inputCls("personal.panNo")}
                    placeholder="e.g., ABCDE1234F"
                    value={form.personal.panNo}
                    onChange={(e) => updateGroup("personal", "panNo", sanitizePanInput(e.target.value))}
                  />
                </Field>
                <Field fieldKey="personal.aadhaarNo" label="National ID Number *" error={errors["personal.aadhaarNo"]} hint="12 digits only">
                  <input
                    inputMode="numeric"
                    maxLength={12}
                    className={inputCls("personal.aadhaarNo")}
                    placeholder="e.g., 234567890123"
                    value={form.personal.aadhaarNo}
                    onChange={(e) => updateGroup("personal", "aadhaarNo", sanitizeId12Input(e.target.value))}
                  />
                </Field>
                <Field fieldKey="personal.education" label="Education *" error={errors["personal.education"]}>
                  <input
                    className={inputCls("personal.education")}
                    placeholder="e.g., B.E. Computer Engineering"
                    value={form.personal.education}
                    onChange={(e) => updateGroup("personal", "education", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.passportNo" label="Passport Number" error={errors["personal.passportNo"]}>
                  <input
                    maxLength={9}
                    className={inputCls("personal.passportNo")}
                    placeholder="e.g., J1234567"
                    value={form.personal.passportNo}
                    onChange={(e) =>
                      updateGroup(
                        "personal",
                        "passportNo",
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 9),
                      )
                    }
                  />
                </Field>
                <Field fieldKey="personal.passportValidTill" label="Passport Valid Till" error={errors["personal.passportValidTill"]}>
                  <input
                    type="date"
                    className={inputCls("personal.passportValidTill")}
                    value={form.personal.passportValidTill}
                    onChange={(e) => updateGroup("personal", "passportValidTill", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.drivingLicenceNo" label="Driving Licence Number">
                  <input
                    maxLength={16}
                    className={normalInputClass}
                    placeholder="e.g., MH1220200012345"
                    value={form.personal.drivingLicenceNo}
                    onChange={(e) =>
                      updateGroup(
                        "personal",
                        "drivingLicenceNo",
                        e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, "").slice(0, 16),
                      )
                    }
                  />
                </Field>
                <Field fieldKey="personal.dlValidTill" label="DL Valid Till" error={errors["personal.dlValidTill"]}>
                  <input
                    type="date"
                    className={inputCls("personal.dlValidTill")}
                    value={form.personal.dlValidTill}
                    onChange={(e) => updateGroup("personal", "dlValidTill", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.lifeInsuranceNo" label="Life Insurance No">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., LIC-987654321"
                    value={form.personal.lifeInsuranceNo}
                    onChange={(e) => updateGroup("personal", "lifeInsuranceNo", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.mediclaimNo" label="Mediclaim No">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., MED-456789"
                    value={form.personal.mediclaimNo}
                    onChange={(e) => updateGroup("personal", "mediclaimNo", e.target.value)}
                  />
                </Field>
                <Field fieldKey="personal.identificationMark" label="Identification Mark" full>
                  <input
                    className={normalInputClass}
                    placeholder="e.g., Small mole on left forearm"
                    value={form.personal.identificationMark}
                    onChange={(e) => updateGroup("personal", "identificationMark", e.target.value)}
                  />
                </Field>
              </div>
            </SectionCard>
          )}

          {currentStep.id === "contact" && (
            <SectionCard
              title="Contact & Social Details"
              subtitle="Addresses, phone numbers, email IDs, and social handles."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field fieldKey="contact.residentialAddress" label="Residential Address *" error={errors["contact.residentialAddress"]} full>
                  <textarea
                    rows={2}
                    className={inputCls("contact.residentialAddress")}
                    placeholder="e.g., Flat 402, Sunrise Residency, Sinhagad Road, Pune 411041"
                    value={form.contact.residentialAddress}
                    onChange={(e) => updateGroup("contact", "residentialAddress", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.currentAddress" label="Current Address *" error={errors["contact.currentAddress"]} full>
                  <textarea
                    rows={2}
                    className={inputCls("contact.currentAddress")}
                    placeholder="e.g., Same as residential address"
                    value={form.contact.currentAddress}
                    onChange={(e) => updateGroup("contact", "currentAddress", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.mobileNumber" label="Mobile Number *" error={errors["contact.mobileNumber"]} hint="10 digits">
                  <input
                    inputMode="numeric"
                    maxLength={10}
                    className={inputCls("contact.mobileNumber")}
                    placeholder="e.g., 9876543210"
                    value={form.contact.mobileNumber}
                    onChange={(e) => updateGroup("contact", "mobileNumber", sanitizeMobileInput(e.target.value))}
                  />
                </Field>
                <Field fieldKey="contact.alternateMobileNumber" label="Alternate Mobile Number" error={errors["contact.alternateMobileNumber"]} hint="10 digits">
                  <input
                    inputMode="numeric"
                    maxLength={10}
                    className={inputCls("contact.alternateMobileNumber")}
                    placeholder="e.g., 9123456780"
                    value={form.contact.alternateMobileNumber}
                    onChange={(e) =>
                      updateGroup("contact", "alternateMobileNumber", sanitizeMobileInput(e.target.value))
                    }
                  />
                </Field>
                <Field fieldKey="contact.emailId" label="Email ID *" error={errors["contact.emailId"]}>
                  <input
                    type="email"
                    className={inputCls("contact.emailId")}
                    placeholder="e.g., vivek.kulkarni@aaryansgroup.org"
                    value={form.contact.emailId}
                    onChange={(e) => updateGroup("contact", "emailId", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.otherEmailId" label="Other Email ID" error={errors["contact.otherEmailId"]}>
                  <input
                    type="email"
                    className={inputCls("contact.otherEmailId")}
                    placeholder="e.g., vivek.personal@gmail.com"
                    value={form.contact.otherEmailId}
                    onChange={(e) => updateGroup("contact", "otherEmailId", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.whatsappNumbers" label="WhatsApp Number(s)">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., 9876543210"
                    value={form.contact.whatsappNumbers}
                    onChange={(e) => updateGroup("contact", "whatsappNumbers", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.telegramNumbers" label="Telegram Number(s)">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., @vivek_k"
                    value={form.contact.telegramNumbers}
                    onChange={(e) => updateGroup("contact", "telegramNumbers", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.linkedinId" label="LinkedIn ID">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., linkedin.com/in/vivek-kulkarni"
                    value={form.contact.linkedinId}
                    onChange={(e) => updateGroup("contact", "linkedinId", e.target.value)}
                  />
                </Field>
                <Field fieldKey="contact.instagram" label="Instagram">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., @vivek.kulkarni"
                    value={form.contact.instagram}
                    onChange={(e) => updateGroup("contact", "instagram", e.target.value)}
                  />
                </Field>
              </div>
            </SectionCard>
          )}

          {currentStep.id === "bank" && (
            <SectionCard
              title="Bank, Financial & Work History"
              subtitle="Accounts, IFSC, emergency contact, and prior work experience."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field fieldKey="bankAndFinancial.bankAccount01" label="Primary Bank Account No *" error={errors["bankAndFinancial.bankAccount01"]} hint="9-18 digits">
                  <input
                    inputMode="numeric"
                    maxLength={18}
                    className={inputCls("bankAndFinancial.bankAccount01")}
                    placeholder="e.g., 50100456789012"
                    value={form.bankAndFinancial.bankAccount01}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "bankAccount01", sanitizeBankAccountInput(e.target.value))
                    }
                  />
                </Field>
                <Field fieldKey="bankAndFinancial.ifscCode" label="Primary IFSC Code *" error={errors["bankAndFinancial.ifscCode"]} hint="11 chars: HDFC0001234">
                  <input
                    maxLength={11}
                    className={inputCls("bankAndFinancial.ifscCode")}
                    placeholder="e.g., HDFC0001234"
                    value={form.bankAndFinancial.ifscCode}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "ifscCode", sanitizeIfscInput(e.target.value))
                    }
                  />
                </Field>
                <Field fieldKey="bankAndFinancial.bankAccount02" label="Bank Account No 02" error={errors["bankAndFinancial.bankAccount02"]}>
                  <input
                    inputMode="numeric"
                    maxLength={18}
                    className={inputCls("bankAndFinancial.bankAccount02")}
                    placeholder="e.g., 30987654321"
                    value={form.bankAndFinancial.bankAccount02}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "bankAccount02", sanitizeBankAccountInput(e.target.value))
                    }
                  />
                </Field>
                <Field fieldKey="bankAndFinancial.bankAccount03" label="Bank Account No 03" error={errors["bankAndFinancial.bankAccount03"]}>
                  <input
                    inputMode="numeric"
                    maxLength={18}
                    className={inputCls("bankAndFinancial.bankAccount03")}
                    placeholder="Optional"
                    value={form.bankAndFinancial.bankAccount03}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "bankAccount03", sanitizeBankAccountInput(e.target.value))
                    }
                  />
                </Field>
                <Field
                  fieldKey="bankAndFinancial.emergencyContactDetails"
                  label="Emergency Contact Details *"
                  error={errors["bankAndFinancial.emergencyContactDetails"]}
                  full
                >
                  <textarea
                    rows={2}
                    className={inputCls("bankAndFinancial.emergencyContactDetails")}
                    placeholder="e.g., Rajesh Kulkarni (Brother) - 9876543211"
                    value={form.bankAndFinancial.emergencyContactDetails}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "emergencyContactDetails", e.target.value)
                    }
                  />
                </Field>
                <Field fieldKey="bankAndFinancial.financialInformation" label="Financial Information" full>
                  <textarea
                    rows={2}
                    className={normalInputClass}
                    placeholder="e.g., Salary account with HDFC Bank, no active loans"
                    value={form.bankAndFinancial.financialInformation}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "financialInformation", e.target.value)
                    }
                  />
                </Field>
                <Field fieldKey="bankAndFinancial.pastWorkExperience" label="Past Work Experience" full>
                  <textarea
                    rows={2}
                    className={normalInputClass}
                    placeholder="e.g., 3 years as Operations Executive at ABC Pvt Ltd (2021-2024)"
                    value={form.bankAndFinancial.pastWorkExperience}
                    onChange={(e) =>
                      updateGroup("bankAndFinancial", "pastWorkExperience", e.target.value)
                    }
                  />
                </Field>
              </div>
            </SectionCard>
          )}

          {currentStep.id === "advisors" && (
            <SectionCard
              title="Advisors & Declaration"
              subtitle="Legal, CA, and doctor contacts plus mandatory declarations."
            >
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field fieldKey="advisorsAndDeclaration.legalAdvisorName" label="Legal Advisor Name" error={errors["advisorsAndDeclaration.legalAdvisorName"]}>
                    <input
                      className={inputCls("advisorsAndDeclaration.legalAdvisorName")}
                      placeholder="e.g., Adv. Mehta"
                      value={form.advisorsAndDeclaration.legalAdvisorName}
                      onChange={(e) =>
                        updateGroup(
                          "advisorsAndDeclaration",
                          "legalAdvisorName",
                          sanitizeNameInput(e.target.value),
                        )
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.caName" label="CA Name" error={errors["advisorsAndDeclaration.caName"]}>
                    <input
                      className={inputCls("advisorsAndDeclaration.caName")}
                      placeholder="e.g., CA R. Joshi"
                      value={form.advisorsAndDeclaration.caName}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "caName", sanitizeNameInput(e.target.value))
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.doctorName" label="Family Doctor Name" error={errors["advisorsAndDeclaration.doctorName"]}>
                    <input
                      className={inputCls("advisorsAndDeclaration.doctorName")}
                      placeholder="e.g., Dr. S. Patwardhan"
                      value={form.advisorsAndDeclaration.doctorName}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "doctorName", sanitizeNameInput(e.target.value))
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.legalAdvisorMobile" label="Legal Advisor Mobile" error={errors["advisorsAndDeclaration.legalAdvisorMobile"]}>
                    <input
                      inputMode="numeric"
                      maxLength={10}
                      className={inputCls("advisorsAndDeclaration.legalAdvisorMobile")}
                      placeholder="e.g., 9822011122"
                      value={form.advisorsAndDeclaration.legalAdvisorMobile}
                      onChange={(e) =>
                        updateGroup(
                          "advisorsAndDeclaration",
                          "legalAdvisorMobile",
                          sanitizeMobileInput(e.target.value),
                        )
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.caMobile" label="CA Mobile" error={errors["advisorsAndDeclaration.caMobile"]}>
                    <input
                      inputMode="numeric"
                      maxLength={10}
                      className={inputCls("advisorsAndDeclaration.caMobile")}
                      placeholder="e.g., 9822033344"
                      value={form.advisorsAndDeclaration.caMobile}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "caMobile", sanitizeMobileInput(e.target.value))
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.doctorMobile" label="Doctor Mobile" error={errors["advisorsAndDeclaration.doctorMobile"]}>
                    <input
                      inputMode="numeric"
                      maxLength={10}
                      className={inputCls("advisorsAndDeclaration.doctorMobile")}
                      placeholder="e.g., 9822055566"
                      value={form.advisorsAndDeclaration.doctorMobile}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "doctorMobile", sanitizeMobileInput(e.target.value))
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.legalAdvisorEmail" label="Legal Advisor Email" error={errors["advisorsAndDeclaration.legalAdvisorEmail"]}>
                    <input
                      type="email"
                      className={inputCls("advisorsAndDeclaration.legalAdvisorEmail")}
                      placeholder="e.g., legal@example.com"
                      value={form.advisorsAndDeclaration.legalAdvisorEmail}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "legalAdvisorEmail", e.target.value)
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.caEmail" label="CA Email" error={errors["advisorsAndDeclaration.caEmail"]}>
                    <input
                      type="email"
                      className={inputCls("advisorsAndDeclaration.caEmail")}
                      placeholder="e.g., ca@example.com"
                      value={form.advisorsAndDeclaration.caEmail}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "caEmail", e.target.value)
                      }
                    />
                  </Field>
                  <Field fieldKey="advisorsAndDeclaration.doctorEmail" label="Doctor Email" error={errors["advisorsAndDeclaration.doctorEmail"]}>
                    <input
                      type="email"
                      className={inputCls("advisorsAndDeclaration.doctorEmail")}
                      placeholder="e.g., clinic@example.com"
                      value={form.advisorsAndDeclaration.doctorEmail}
                      onChange={(e) =>
                        updateGroup("advisorsAndDeclaration", "doctorEmail", e.target.value)
                      }
                    />
                  </Field>
                </div>
                <Field
                  fieldKey="advisorsAndDeclaration.selfDeclaration"
                  label="Self-Declaration *"
                  error={errors["advisorsAndDeclaration.selfDeclaration"]}
                  full
                >
                  <textarea
                    rows={2}
                    className={inputCls("advisorsAndDeclaration.selfDeclaration")}
                    placeholder="e.g., I hereby declare that all information provided above is true and accurate."
                    value={form.advisorsAndDeclaration.selfDeclaration}
                    onChange={(e) =>
                      updateGroup("advisorsAndDeclaration", "selfDeclaration", e.target.value)
                    }
                  />
                </Field>
                <Field
                  fieldKey="advisorsAndDeclaration.selfCertification"
                  label="Self-Certification *"
                  error={errors["advisorsAndDeclaration.selfCertification"]}
                  full
                >
                  <textarea
                    rows={2}
                    className={inputCls("advisorsAndDeclaration.selfCertification")}
                    placeholder="e.g., I certify that my bank and tax details belong to me."
                    value={form.advisorsAndDeclaration.selfCertification}
                    onChange={(e) =>
                      updateGroup("advisorsAndDeclaration", "selfCertification", e.target.value)
                    }
                  />
                </Field>
                <Field
                  fieldKey="advisorsAndDeclaration.declarationDate"
                  label="Declaration Date *"
                  error={errors["advisorsAndDeclaration.declarationDate"]}
                >
                  <input
                    type="date"
                    className={inputCls("advisorsAndDeclaration.declarationDate")}
                    value={form.advisorsAndDeclaration.declarationDate}
                    onChange={(e) =>
                      updateGroup("advisorsAndDeclaration", "declarationDate", e.target.value)
                    }
                  />
                </Field>
              </div>
            </SectionCard>
          )}

          {["mother", "father", "spouse", "children", "siblings"].includes(currentStep.id) && (
            <SectionCard
              title={`${currentStep.label} Details`}
              subtitle="Separate family member record."
            >
              <MemberFields
                data={form.family[currentStep.id]}
                errors={errors}
                prefix={`family.${currentStep.id}`}
                onChange={(k, v) => updateFamilyMember(currentStep.id, k, v)}
              />
            </SectionCard>
          )}

          {currentStep.id === "sectionDExtra" && (
            <SectionCard
              title="Additional Details"
              subtitle="Optional extra nominee or reference record."
            >
              <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field fieldKey="sectionDExtra.sectionLabel" label="Section Label">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., Nominee / Guardian"
                    value={form.sectionDExtra.sectionLabel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sectionDExtra: { ...prev.sectionDExtra, sectionLabel: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field fieldKey="sectionDExtra.includeGroupNote" label="Group Note">
                  <input
                    className={normalInputClass}
                    placeholder="e.g., Covered under family policy"
                    value={form.sectionDExtra.includeGroupNote}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sectionDExtra: { ...prev.sectionDExtra, includeGroupNote: e.target.value },
                      }))
                    }
                  />
                </Field>
              </div>
              <MemberFields
                data={form.sectionDExtra.profile}
                errors={errors}
                prefix="sectionDExtra.profile"
                onChange={(k, v) =>
                  setForm((prev) => ({
                    ...prev,
                    sectionDExtra: {
                      ...prev.sectionDExtra,
                      profile: { ...prev.sectionDExtra.profile, [k]: v },
                    },
                  }))
                }
              />
            </SectionCard>
          )}

          {currentStep.id === "review" && (
            <SectionCard
              title="Review Before Submit"
              subtitle="Check your details before saving."
            >
              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 sm:text-[13px]">
                <div className="rounded-lg border border-[#4A2511]/15 bg-white p-3">
                  <p className="font-bold text-[#4A2511]">Personal</p>
                  <p className="mt-1">Name: {form.personal.name || "-"}</p>
                  <p>PAN: {form.personal.panNo || "-"} · Blood: {form.personal.bloodGroup || "-"}</p>
                </div>
                <div className="rounded-lg border border-[#4A2511]/15 bg-white p-3">
                  <p className="font-bold text-[#4A2511]">Contact</p>
                  <p className="mt-1">Mobile: {form.contact.mobileNumber || "-"}</p>
                  <p>Email: {form.contact.emailId || "-"}</p>
                </div>
                <div className="rounded-lg border border-[#4A2511]/15 bg-white p-3">
                  <p className="font-bold text-[#4A2511]">Bank & Work</p>
                  <p className="mt-1">Account 01: {form.bankAndFinancial.bankAccount01 || "-"}</p>
                  <p>IFSC: {form.bankAndFinancial.ifscCode || "-"}</p>
                </div>
                <div className="rounded-lg border border-[#4A2511]/15 bg-white p-3">
                  <p className="font-bold text-[#4A2511]">Family & Additional</p>
                  <p className="mt-1">
                    Mother: {form.family.mother.name || "-"} · Father: {form.family.father.name || "-"}
                  </p>
                  <p>Extra: {form.sectionDExtra.profile.name || "-"}</p>
                </div>
              </div>
            </SectionCard>
          )}

          {submitError && (
            <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 sm:text-[13px]">
              {submitError}
            </p>
          )}

          <div className="flex items-center justify-between border-t border-[#4A2511]/15 pt-3">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => {
                setSubmitError("");
                setStepIndex((i) => Math.max(0, i - 1));
                scrollToTop();
              }}
              className="rounded-lg border border-[#4A2511]/30 bg-[#FAF7F4] px-3.5 py-2 text-xs font-semibold text-[#2B1509] disabled:opacity-40 sm:text-sm"
            >
              Back
            </button>

            {stepIndex < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={handleNextPage}
                className="rounded-lg bg-[#4A2511] px-4 py-2 text-xs font-bold text-[#E2BA6E] hover:bg-[#2B1509] sm:text-sm"
              >
                Next
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#4A2511] px-5 py-2 text-xs font-bold text-[#E2BA6E] hover:bg-[#2B1509] disabled:opacity-50 sm:text-sm"
              >
                {submitting ? "Submitting..." : "Submit"}
              </button>
            )}
          </div>
        </form>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1509]/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#4A2511]/30 bg-[#FAF7F4] p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#2B1509]">Confirm Submission</h3>
            <p className="mt-1.5 text-xs text-[#2B1509]/80 sm:text-sm">
              Submit Other Information for <strong>{form.personal.name || "this employee"}</strong>?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-lg border border-[#4A2511]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2B1509] sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSubmit}
                className="rounded-lg bg-[#4A2511] px-4 py-1.5 text-xs font-bold text-[#E2BA6E] hover:bg-[#2B1509] disabled:opacity-50 sm:text-sm"
              >
                {submitting ? "Saving..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}