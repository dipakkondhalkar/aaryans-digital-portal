import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  Droplets,
  HeartPulse,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from "lucide-react";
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

function SectionHeading({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-1.5 border-b border-[#681F22]/12 pb-1">
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#681F22]/10 text-[#681F22]">
        <Icon className="h-3 w-3" />
      </div>
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#3B0F11]">
        {title}
      </h2>
    </div>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-rose-700"
    >
      <AlertCircle className="h-3 w-3 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function SearchableFieldWithButton({
  name,
  value = "",
  options = [],
  placeholder = "Type or select...",
  emptyText = "No matching option found",
  hasError = false,
  onChange,
  onClearError,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const containerRef = useRef(null);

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
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, query]);

  const handleSelectOption = (option) => {
    setQuery(option);
    onChange?.({ target: { name, value: option } });
    onClearError?.();
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <div
        className={`flex w-full min-w-0 items-stretch overflow-hidden rounded-lg border bg-[#FCFAF7] transition motion-reduce:transition-none focus-within:ring-2 ${
          hasError
            ? "border-rose-400 focus-within:border-rose-600 focus-within:ring-rose-500/20"
            : "border-[#d9cbb9] focus-within:border-[#681F22] focus-within:ring-[#E2BA6E]/45"
        }`}
      >
        <span className="flex shrink-0 items-center pl-2 text-[#681F22]/75">
          <Search className="h-3.5 w-3.5" />
        </span>

        <input
          type="text"
          name={name}
          value={query}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const nextValue = e.target.value;
            setQuery(nextValue);
            onChange?.({ target: { name, value: nextValue } });
            onClearError?.();
            setOpen(true);
          }}
          className="w-full min-w-0 bg-transparent px-2 py-1.5 text-base text-[#3B0F11] placeholder:text-[#9b8c84] focus:outline-none sm:text-xs"
        />

        {query && (
          <button
            type="button"
            aria-label={`Clear ${name}`}
            onClick={() => {
              setQuery("");
              onChange?.({ target: { name, value: "" } });
              onClearError?.();
              setOpen(true);
            }}
            className="flex shrink-0 items-center justify-center px-1.5 text-[#8a7970] transition hover:text-[#3B0F11] focus:outline-none"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          aria-label={`Toggle ${name} options`}
          onClick={() => setOpen((prev) => !prev)}
          className="flex shrink-0 items-center justify-center border-l border-[#e6dac9] bg-[#f4ece0] px-2 text-[#681F22] transition hover:bg-[#eadcc7] focus:outline-none"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-40 overflow-y-auto overflow-x-hidden rounded-lg border border-[#d9cbb9] bg-white py-1 shadow-xl">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => {
              const isSelected =
                String(value || "").toLowerCase() ===
                String(option).toLowerCase();
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleSelectOption(option)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#681F22]/10 font-semibold text-[#681F22]"
                      : "text-[#3B0F11] hover:bg-[#FCFAF7]"
                  }`}
                >
                  <span className="min-w-0 break-words">{option}</span>
                  {isSelected && (
                    <span className="shrink-0 rounded bg-[#681F22] px-1.5 py-0.5 text-[10px] font-semibold text-[#E2BA6E]">
                      Selected
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-3 py-1.5 text-xs text-[#7a6a64]">
              {emptyText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SubmittedApprovalView({ card, companyName, onReset }) {
  const [copied, setCopied] = useState(false);

  const name = card.fullName || card.full_name || "Employee";
  const designation = card.title || "—";
  const department = card.department || card.dep || "";
  const venture = card.venture || card.ventureName || card.venture_name || "";
  const email = card.email || "";
  const phone = card.phone ? `+91 ${card.phone}` : "";
  const bloodGroup = card.bloodGroup || card.blood_group || "";
  const emergency =
    card.emergencyNumber || card.emergency_number
      ? `+91 ${card.emergencyNumber || card.emergency_number}`
      : "";
  const address = card.address || "";

  const handleCopyDetails = async () => {
    const lines = [
      `${companyName} — Submitted for Approval`,
      `Name: ${name}`,
      `Designation: ${designation}`,
      department ? `Department: ${department}` : "",
      venture ? `Venture: ${venture}` : "",
      email ? `Email: ${email}` : "",
      phone ? `Phone: ${phone}` : "",
      bloodGroup ? `Blood Group: ${bloodGroup}` : "",
      emergency ? `Emergency Number: ${emergency}` : "",
      address ? `Address: ${address}` : "",
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-2.5">
      <style>{`
        @keyframes agTickDraw {
          0% { transform: scale(0.5); opacity: 0; }
          65% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .ag-tick-anim {
          animation: agTickDraw 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .ag-tick-anim { animation: none !important; }
        }
      `}</style>

      {/* Compact Success + Progress Tracker */}
      <div className="rounded-xl border border-[#E2BA6E]/45 bg-[#FCFAF7] px-3 py-2.5 text-center">
        <div className="flex items-center justify-center gap-2">
          <div className="ag-tick-anim flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#681F22] to-[#3B0F11] text-[#E2BA6E]">
            <Check className="h-4 w-4 stroke-[3]" />
          </div>
          <div className="text-left">
            <h2 className="text-sm font-bold leading-tight text-[#3B0F11]">
              Submitted for Approval
            </h2>
            <p className="text-[11px] text-[#65534e]">
              Pending admin review. Card &amp; QR follow approval.
            </p>
          </div>
        </div>

        <div
          aria-label="Approval progress"
          className="mt-2.5 grid grid-cols-3 gap-1 border-t border-[#e8ddd0] pt-2 text-[10px]"
        >
          <div className="flex items-center justify-center gap-1 font-bold text-[#3B0F11]">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#681F22] text-[#E2BA6E]">
              <Check className="h-2.5 w-2.5 stroke-[3]" />
            </span>
            <span>Submitted</span>
          </div>
          <div className="flex items-center justify-center gap-1 font-bold text-[#681F22]">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#681F22] bg-[#E2BA6E]/30">
              2
            </span>
            <span>Admin review</span>
          </div>
          <div className="flex items-center justify-center gap-1 text-[#8a7970]">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#d9cbb9] bg-white">
              3
            </span>
            <span>Card emailed</span>
          </div>
        </div>
      </div>

      {/* Compact Details List */}
      <dl className="divide-y divide-[#e8ddd0] overflow-hidden rounded-xl border border-[#d9cbb9] bg-[#FCFAF7] text-xs">
        <div className="flex items-center justify-between gap-3 px-3 py-1.5">
          <dt className="shrink-0 font-semibold text-[#7a6a64]">Name</dt>
          <dd className="truncate font-semibold text-[#3B0F11]">{name}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-3 py-1.5">
          <dt className="shrink-0 font-semibold text-[#7a6a64]">Designation</dt>
          <dd className="truncate font-medium text-[#3B0F11]">{designation}</dd>
        </div>
        {department && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">
              Department
            </dt>
            <dd className="truncate font-medium text-[#3B0F11]">
              {department}
            </dd>
          </div>
        )}
        {venture && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">Venture</dt>
            <dd className="truncate font-medium text-[#3B0F11]">{venture}</dd>
          </div>
        )}
        {email && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">Email</dt>
            <dd className="break-all text-right font-medium text-[#3B0F11]">
              {email}
            </dd>
          </div>
        )}
        {phone && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">Phone</dt>
            <dd className="font-medium text-[#3B0F11]">{phone}</dd>
          </div>
        )}
        {bloodGroup && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">
              Blood Group
            </dt>
            <dd className="font-bold text-[#681F22]">{bloodGroup}</dd>
          </div>
        )}
        {emergency && (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">Emergency</dt>
            <dd className="font-medium text-[#3B0F11]">{emergency}</dd>
          </div>
        )}
        {address && (
          <div className="flex items-start justify-between gap-3 px-3 py-1.5">
            <dt className="shrink-0 font-semibold text-[#7a6a64]">Address</dt>
            <dd className="break-words text-right font-medium text-[#3B0F11]">
              {address}
            </dd>
          </div>
        )}
      </dl>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleCopyDetails}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#681F22]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B0F11] transition hover:bg-[#FCFAF7] focus:outline-none"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" />
              Copied details
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-[#681F22]" />
              Copy details
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#681F22] to-[#3B0F11] px-3 py-2 text-xs font-bold text-[#E2BA6E] shadow transition hover:brightness-110 focus:outline-none motion-reduce:transition-none"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Submit another entry
        </button>
      </div>
    </div>
  );
}

export default function PublicFormPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [departments, setDepartments] = useState(FALLBACK_DEPARTMENTS);
  const [ventures, setVentures] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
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

  const clearFieldError = (fieldName) => {
    setFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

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

    clearFieldError(name);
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
    clearFieldError("fullName");
    if (error) setError("");
  };

  const validateForm = () => {
    const nextErrors = {};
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
      nextErrors.fullName =
        "Please enter a valid name using letters only (no numbers or special characters).";
    } else if (!cleanName || cleanName.length < 2) {
      nextErrors.fullName =
        "Please enter your full name (at least 2 characters).";
    }

    if (!cleanTitle || cleanTitle.length < 2) {
      nextErrors.title =
        "Please enter your designation or role (at least 2 characters).";
    }

    if (!cleanDepartment || !departments.includes(cleanDepartment)) {
      nextErrors.department = "Please select a valid department.";
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }

    const phoneError = validatePhoneNumber(cleanPhone, "phone number");
    if (phoneError) {
      nextErrors.phone = phoneError;
    }

    if (!cleanBloodGroup || !BLOOD_GROUPS.includes(cleanBloodGroup)) {
      nextErrors.bloodGroup = "Please select a valid blood group.";
    }

    const emergencyError = validatePhoneNumber(
      cleanEmergency,
      "emergency number",
    );
    if (emergencyError) {
      nextErrors.emergencyNumber = emergencyError;
    } else if (cleanPhone && cleanPhone === cleanEmergency) {
      nextErrors.emergencyNumber =
        "Emergency number should be different from your primary phone number.";
    }

    if (!cleanAddress || cleanAddress.length < 4) {
      nextErrors.address =
        "Please enter a valid address (at least 4 characters).";
    }

    setFieldErrors(nextErrors);
    const firstKey = Object.keys(nextErrors)[0];
    return firstKey ? nextErrors[firstKey] : "";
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
      setFieldErrors({});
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
    setFieldErrors({});
    setError("");
  };

  const companyDisplayName = COMPANY_NAME || "Aaryans Group of Companies";

  const inputBaseClass = (hasError) =>
    `w-full min-w-0 rounded-lg border bg-[#FCFAF7] px-2.5 py-1.5 text-base text-[#3B0F11] placeholder:text-[#9b8c84] transition motion-reduce:transition-none focus:outline-none focus:ring-2 sm:text-xs ${
      hasError
        ? "border-rose-400 focus:border-rose-600 focus:ring-rose-500/20"
        : "border-[#d9cbb9] focus:border-[#681F22] focus:ring-[#E2BA6E]/45"
    }`;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-b from-[#f3e9d8] via-[#FCFAF7] to-[#ede0ca] px-3 py-3 sm:px-4 sm:py-5">
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#681F22]/15 bg-white shadow-[0_16px_40px_-20px_rgba(59,15,17,0.3)] sm:max-w-lg">
        {/* COMPACT HEADER */}
        <header className="relative bg-gradient-to-br from-[#681F22] via-[#511518] to-[#3B0F11] px-4 py-3 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#3B0F11] via-[#E2BA6E] to-[#3B0F11]"
          />
          <div className="flex items-center justify-center gap-2.5">
            {aaryansLogo && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2BA6E]/50 bg-[#FCFAF7] p-1">
                <img
                  src={aaryansLogo}
                  alt={companyDisplayName}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0 text-left">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#E2BA6E]/90">
                Digital Identity Portal
              </p>
              <h1 className="truncate text-sm font-bold text-[#E2BA6E] sm:text-base">
                {companyDisplayName}
              </h1>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-[#FCFAF7]/85">
            {submittedCard
              ? "Application logged for verification."
              : "Submit your profile to request a digital card."}
          </p>
        </header>

        {/* BODY */}
        <main className="min-w-0 p-3 sm:p-4">
          {submittedCard ? (
            <SubmittedApprovalView
              card={submittedCard}
              companyName={companyDisplayName}
              onReset={handleReset}
            />
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="w-full min-w-0 space-y-3"
            >
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              {/* 1. PERSONAL */}
              <section className="space-y-2">
                <SectionHeading icon={User} title="Personal" />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="fullName"
                      className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                    >
                      Full Name *
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        name="prefix"
                        aria-label="Name title"
                        value={form.prefix}
                        onChange={handleChange}
                        className="w-20 shrink-0 rounded-lg border border-[#d9cbb9] bg-[#FCFAF7] px-2 py-1.5 text-base font-semibold text-[#3B0F11] focus:border-[#681F22] focus:outline-none sm:text-xs"
                      >
                        <option value="">Title</option>
                        {NAME_PREFIXES.map((prefix) => (
                          <option key={prefix} value={prefix}>
                            {prefix}
                          </option>
                        ))}
                      </select>
                      <div className="relative flex-1 min-w-0">
                        <User className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                        <input
                          id="fullName"
                          type="text"
                          name="fullName"
                          value={form.fullName}
                          onChange={handleChange}
                          onKeyDown={handleNameKeyDown}
                          onPaste={handleNamePaste}
                          placeholder="e.g. Amit Kulkarni"
                          className={`${inputBaseClass(Boolean(fieldErrors.fullName))} pl-8`}
                        />
                      </div>
                    </div>
                    <FieldError message={fieldErrors.fullName} />
                  </div>

                  <div>
                    <label
                      htmlFor="bloodGroup"
                      className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                    >
                      Blood Group *
                    </label>
                    <div className="relative">
                      <Droplets className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                      <select
                        id="bloodGroup"
                        name="bloodGroup"
                        value={form.bloodGroup}
                        onChange={handleChange}
                        className={`${inputBaseClass(Boolean(fieldErrors.bloodGroup))} pl-8`}
                      >
                        <option value="">Select</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FieldError message={fieldErrors.bloodGroup} />
                  </div>
                </div>
              </section>

              {/* 2. WORK */}
              <section className="space-y-2">
                <SectionHeading icon={Briefcase} title="Work" />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="title"
                      className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                    >
                      Designation / Role *
                    </label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                      <input
                        id="title"
                        type="text"
                        name="title"
                        value={form.title}
                        onChange={handleChange}
                        placeholder="e.g. Senior Developer"
                        className={`${inputBaseClass(Boolean(fieldErrors.title))} pl-8`}
                      />
                    </div>
                    <FieldError message={fieldErrors.title} />
                  </div>

                  <div>
                    <label className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]">
                      <Building2 className="h-3 w-3 text-[#681F22]" />
                      Department *
                    </label>
                    <SearchableFieldWithButton
                      name="department"
                      value={form.department}
                      options={departments}
                      placeholder="Type or select..."
                      emptyText="No match"
                      hasError={Boolean(fieldErrors.department)}
                      onChange={handleChange}
                      onClearError={() => clearFieldError("department")}
                    />
                    <FieldError message={fieldErrors.department} />
                  </div>
                </div>

                <div>
                  <label className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]">
                    <Layers className="h-3 w-3 text-[#681F22]" />
                    Venture
                  </label>
                  <SearchableFieldWithButton
                    name="venture"
                    value={form.venture}
                    options={ventures}
                    placeholder="Type or select venture..."
                    emptyText="No match"
                    hasError={Boolean(fieldErrors.venture)}
                    onChange={handleChange}
                    onClearError={() => clearFieldError("venture")}
                  />
                  <FieldError message={fieldErrors.venture} />
                </div>
              </section>

              {/* 3. CONTACT */}
              <section className="space-y-2">
                <SectionHeading icon={Mail} title="Contact" />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="email"
                      className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                    >
                      Email *
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                      <input
                        id="email"
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="name@example.com"
                        className={`${inputBaseClass(Boolean(fieldErrors.email))} pl-8`}
                      />
                    </div>
                    <FieldError message={fieldErrors.email} />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                    >
                      Phone (10 digits) *
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                      <input
                        id="phone"
                        type="tel"
                        name="phone"
                        inputMode="numeric"
                        maxLength={10}
                        value={form.phone}
                        onChange={handleChange}
                        placeholder="9876543210"
                        className={`${inputBaseClass(Boolean(fieldErrors.phone))} pl-8`}
                      />
                    </div>
                    <FieldError message={fieldErrors.phone} />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="address"
                    className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                  >
                    Address *
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#681F22]/65" />
                    <input
                      id="address"
                      type="text"
                      name="address"
                      value={form.address}
                      onChange={handleChange}
                      placeholder="City / Office Address"
                      className={`${inputBaseClass(Boolean(fieldErrors.address))} pl-8`}
                    />
                  </div>
                  <FieldError message={fieldErrors.address} />
                </div>
              </section>

              {/* 4. EMERGENCY */}
              <section className="space-y-2">
                <SectionHeading icon={HeartPulse} title="Emergency" />
                <div>
                  <label
                    htmlFor="emergencyNumber"
                    className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B0F11]"
                  >
                    Emergency Number (10 digits) *
                  </label>
                  <div className="relative">
                    <ShieldAlert className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#681F22]/65" />
                    <input
                      id="emergencyNumber"
                      type="tel"
                      name="emergencyNumber"
                      inputMode="numeric"
                      maxLength={10}
                      value={form.emergencyNumber}
                      onChange={handleChange}
                      placeholder="9876543210"
                      className={`${inputBaseClass(Boolean(fieldErrors.emergencyNumber))} pl-8`}
                    />
                  </div>
                  <FieldError message={fieldErrors.emergencyNumber} />
                </div>
              </section>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#681F22] to-[#3B0F11] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#E2BA6E] shadow transition hover:brightness-110 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
              >
                {submitting && (
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                )}
                <span>
                  {submitting ? "Submitting details..." : "Submit Details"}
                </span>
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
