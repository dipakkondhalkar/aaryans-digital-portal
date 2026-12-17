import {
  Mail,
  Phone,
  MapPin,
  Globe,
  Droplets,
  PhoneCall,
  Building2,
  Download,
  Share2,
  UserPlus,
} from "lucide-react";

import aaryansLogo from "../assets/image.png";

import { COMPANY_NAME, COMPANY_WEBSITE, COMPANY_WEBSITE_URL } from "../config";

/* =========================================================
   PREMIUM RESPONSIVE AARYANS BUSINESS CARD
   ========================================================= */

export default function BusinessCard({
  card,
  onDownload,
  onShare,
  onSaveContact,
}) {
  if (!card) return null;

  const fullName = card.fullName || card.full_name || "";
  const title = card.title || "";
  const department = card.department || card.dep || "";
  const email = card.email || "";
  const phone = card.phone || "";
  const address = card.address || "";
  const trimmedAddress = String(address).trim();
  const isShortAddress =
    trimmedAddress.length > 0 &&
    trimmedAddress.length <= 24 &&
    !/\r?\n/.test(trimmedAddress);
  const bloodGroup = card.bloodGroup || card.blood_group || "";
  const emergencyNumber = card.emergencyNumber || card.emergency_number || "";
  const website = COMPANY_WEBSITE || "www.aaryans.group";
  const hasActions = Boolean(onDownload || onShare || onSaveContact);

  return (
    <div className="w-full max-w-[385px] lg:max-w-[265px]">
      <div
        className="
          business-card-font
          w-full
          overflow-hidden
          rounded-none
          border
          border-[#ded5ca]
          bg-[#faf8f4]
          shadow-[0_18px_45px_rgba(59,24,26,0.18)]
        "
      >
        {/* =====================================================
            BROWN BRAND + NAME SECTION
            ===================================================== */}

        <div
          className="
            bg-[#681F22]
            px-4
            pb-6
            pt-6
            lg:px-3.5
            lg:pb-4
            lg:pt-4
          "
        >
          {/* =================================================
              LOGO
              ================================================= */}

          <div className="flex justify-center">
            <img
              src={aaryansLogo}
              alt="Aaryans"
              className="
                h-[68px]
                w-auto
                max-w-[190px]
                object-contain
                drop-shadow-[0_5px_10px_rgba(0,0,0,0.20)]

                lg:h-[52px]
                lg:max-w-[150px]
              "
            />
          </div>

          {/* =================================================
              COMPANY NAME
              ================================================= */}

          <p
            className="
              mt-2
              text-center
              text-[14px]
              font-bold
              tracking-[0.1px]
              text-[#E2BA6E]

              lg:mt-1.5
              lg:text-[10px]
            "
          >
            {COMPANY_NAME}
          </p>

          {/* =================================================
              GOLD DIVIDER
              ================================================= */}

          <div
            className="
              mx-auto
              mt-3
              flex
              items-center
              justify-center
              gap-2

              lg:mt-2
            "
          >
            <span className="h-px w-7 bg-[#E2BA6E]/60 lg:w-5" />

            <span
              className="
                h-1.5
                w-1.5
                rotate-45
                bg-[#E2BA6E]

                lg:h-1
                lg:w-1
              "
            />

            <span className="h-px w-7 bg-[#E2BA6E]/60 lg:w-5" />
          </div>

          {/* =================================================
              WHITE NAME + DESIGNATION + DEPARTMENT BOX
              ================================================= */}

          <div
            className="
              mt-5
              min-w-0
              rounded-[18px]
              bg-white
              px-4
              py-6
              text-center
              shadow-[0_10px_25px_rgba(0,0,0,0.18)]

              lg:mt-3
              lg:rounded-[14px]
              lg:px-3
              lg:py-4
            "
          >
            {/* NAME */}

            <h1
              className="
                [overflow-wrap:anywhere]
                text-[20px]
                font-extrabold
                uppercase
                leading-tight
                tracking-[0.3px]
                text-[#681F22]

                lg:text-[15px]
                lg:tracking-[0.2px]
              "
            >
              {fullName}
            </h1>

            {/* GOLD DIVIDER */}

            <div
              className="
                mx-auto
                mt-3
                h-[2px]
                w-10
                rounded-full
                bg-[#E2BA6E]

                lg:mt-2
                lg:w-7
              "
            />

            {/* DESIGNATION */}

            <p
              className="
                mt-2
                [overflow-wrap:anywhere]
                text-[13.5px]
                font-medium
                leading-snug
                text-[#4A4A4A]

                lg:mt-1.5
                lg:text-[10.5px]
              "
            >
              {title}
            </p>

            {/* DEPARTMENT */}

            {department && (
              <div
                className="
                  mt-2.5
                  inline-flex
                  max-w-full
                  items-center
                  gap-1.5
                  rounded-full
                  border
                  border-[#e6ddd2]
                  bg-[#faf8f4]
                  px-2.5
                  py-0.5
                  text-[10.5px]
                  font-semibold
                  text-[#681F22]

                  lg:mt-2
                  lg:px-2
                  lg:text-[8.5px]
                "
              >
                <Building2 className="h-3 w-3 shrink-0 text-[#b8862d] lg:h-2.5 lg:w-2.5" />
                <span className="[overflow-wrap:anywhere]">{department}</span>
              </div>
            )}
          </div>
        </div>

        {/* =====================================================
            CONTACT INFORMATION (2 STRICT COLUMNS: LEFT + RIGHT)
            ===================================================== */}

        <div
          className="
            bg-[#FAF8F5]
            px-3
            py-5

            lg:px-2.5
            lg:py-3.5
          "
        >
          <div className="grid min-w-0 grid-cols-[1.08fr_1fr] items-start gap-2 lg:gap-2">
            {/* LEFT COLUMN: EMAIL, PHONE, ADDRESS */}
            <div
              className="
                min-w-0
                space-y-3.5
                pr-1

                lg:space-y-2.5
                lg:pr-0
              "
            >
              {/* EMAIL (wraps to next line only when long) */}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="
                    flex
                    min-w-0
                    items-start
                    gap-1.5
                    no-underline
                  "
                >
                  <div
                    className="
                      mt-0.5
                      flex
                      h-7
                      w-7
                      shrink-0
                      items-center
                      justify-center
                      rounded-[8px]
                      bg-[#681F22]
                      text-[#E2BA6E]

                      lg:h-6
                      lg:w-6
                      lg:rounded-[7px]
                    "
                  >
                    <Mail
                      className="
                        h-[13px]
                        w-[13px]

                        lg:h-3
                        lg:w-3
                      "
                      strokeWidth={2}
                    />
                  </div>

                  <span
                    className="
                      min-w-0
                      flex-1
                      break-words
                      text-[10px]
                      font-medium
                      leading-3.5
                      text-[#444444]

                      lg:text-[8.5px]
                      lg:leading-3.5
                    "
                  >
                    {email}
                  </span>
                </a>
              )}

              {/* PHONE (single line inside left column) */}
              {phone && (
                <a
                  href={`tel:+91${phone}`}
                  className="
                    flex
                    min-w-0
                    items-center
                    gap-1.5
                    no-underline
                  "
                >
                  <div
                    className="
                      flex
                      h-7
                      w-7
                      shrink-0
                      items-center
                      justify-center
                      rounded-[8px]
                      bg-[#681F22]
                      text-[#E2BA6E]

                      lg:h-6
                      lg:w-6
                      lg:rounded-[7px]
                    "
                  >
                    <Phone
                      className="
                        h-[13px]
                        w-[13px]

                        lg:h-3
                        lg:w-3
                      "
                      strokeWidth={2}
                    />
                  </div>

                  <span
                    className="
                      min-w-0
                      whitespace-nowrap
                      text-[10px]
                      font-medium
                      leading-none
                      tracking-[-0.2px]
                      text-[#444444]

                      lg:text-[8.5px]
                      lg:tracking-normal
                    "
                  >
                    +91 {phone}
                  </span>
                </a>
              )}

              {/* ADDRESS (centered right in front of icon when short; wraps when long) */}
              {address && (
                <div
                  className={`flex min-w-0 gap-1.5 ${
                    isShortAddress ? "items-center" : "items-start"
                  }`}
                >
                  <div
                    className={`
                      flex
                      h-7
                      w-7
                      shrink-0
                      items-center
                      justify-center
                      rounded-[8px]
                      bg-[#681F22]
                      text-[#E2BA6E]

                      lg:h-6
                      lg:w-6
                      lg:rounded-[7px]
                      ${isShortAddress ? "" : "mt-0.5"}
                    `}
                  >
                    <MapPin
                      className="
                        h-[13px]
                        w-[13px]

                        lg:h-3
                        lg:w-3
                      "
                      strokeWidth={2}
                    />
                  </div>

                  <span
                    className={`
                      min-w-0
                      flex-1
                      whitespace-pre-line
                      break-words
                      text-[10px]
                      font-medium
                      text-[#444444]

                      lg:text-[8.5px]
                      ${isShortAddress ? "leading-none" : "leading-3.5"}
                    `}
                  >
                    {address}
                  </span>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: BLOOD GROUP, EMERGENCY NUMBER, WEBSITE */}
            <div className="min-w-0 space-y-3.5 border-l border-[#e6ddd2] pl-2 lg:space-y-2.5 lg:pl-2">
              {bloodGroup && (
                <div className="flex min-w-0 items-start gap-1.5">
                  <div
                    className="
                      mt-0.5
                      flex
                      h-7
                      w-7
                      shrink-0
                      items-center
                      justify-center
                      rounded-[8px]
                      bg-[#681F22]
                      text-[#E2BA6E]

                      lg:h-6
                      lg:w-6
                      lg:rounded-[7px]
                    "
                  >
                    <Droplets
                      className="h-[13px] w-[13px] lg:h-3 lg:w-3"
                      strokeWidth={2}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[8px] font-bold uppercase text-[#681F22]/70 lg:text-[7px]">
                      Blood
                    </p>
                    <p className="whitespace-nowrap text-[10px] font-bold leading-3.5 text-[#444444] lg:text-[8.5px] lg:leading-3.5">
                      {bloodGroup}
                    </p>
                  </div>
                </div>
              )}

              {emergencyNumber && (
                <a
                  href={`tel:+91${emergencyNumber}`}
                  className="flex min-w-0 items-start gap-1.5 no-underline"
                >
                  <div
                    className="
                      mt-0.5
                      flex
                      h-7
                      w-7
                      shrink-0
                      items-center
                      justify-center
                      rounded-[8px]
                      bg-[#681F22]
                      text-[#E2BA6E]

                      lg:h-6
                      lg:w-6
                      lg:rounded-[7px]
                    "
                  >
                    <PhoneCall
                      className="h-[13px] w-[13px] lg:h-3 lg:w-3"
                      strokeWidth={2}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[8px] font-bold uppercase text-[#681F22]/70 lg:text-[7px]">
                      Emergency
                    </p>
                    <p className="whitespace-nowrap text-[10px] font-semibold leading-3.5 tracking-[-0.2px] text-[#444444] lg:text-[8px] lg:leading-3.5 lg:tracking-normal">
                      +91 {emergencyNumber}
                    </p>
                  </div>
                </a>
              )}

              {/* WEBSITE */}
              <a
                href={COMPANY_WEBSITE_URL}
                target="_blank"
                rel="noreferrer"
                className="
                  flex
                  min-w-0
                  items-start
                  gap-1.5
                  no-underline
                "
              >
                <div
                  className="
                    mt-0.5
                    flex
                    h-7
                    w-7
                    shrink-0
                    items-center
                    justify-center
                    rounded-[8px]
                    bg-[#681F22]
                    text-[#E2BA6E]

                    lg:h-6
                    lg:w-6
                    lg:rounded-[7px]
                  "
                >
                  <Globe
                    className="
                      h-[13px]
                      w-[13px]

                      lg:h-3
                      lg:w-3
                    "
                    strokeWidth={2}
                  />
                </div>

                <div className="min-w-0">
                  <p className="text-[8px] font-bold uppercase text-[#681F22]/70 lg:text-[7px]">
                    Website
                  </p>
                  <span
                    className="
                      block
                      whitespace-nowrap
                      text-[10px]
                      font-medium
                      leading-3.5
                      text-[#444444]

                      lg:text-[7.5px]
                      lg:leading-3.5
                    "
                  >
                    {website}
                  </span>
                </div>
              </a>
            </div>
          </div>

          {/* =================================================
              BOTTOM DECORATION
              ================================================= */}

          <div
            className="
              mt-5
              flex
              items-center
              gap-3

              lg:mt-3
              lg:gap-2
            "
          >
            <div className="h-px flex-1 bg-[#ddd3c8]" />

            <div
              className="
                h-1.5
                w-1.5
                rotate-45
                bg-[#E2BA6E]

                lg:h-1
                lg:w-1
              "
            />

            <div className="h-px flex-1 bg-[#ddd3c8]" />
          </div>
        </div>

        {/* =====================================================
            BOTTOM BRAND STRIP
            ===================================================== */}

        <div
          className="
            bg-[#681F22]
            px-4
            py-2.5
            text-center

            lg:px-3
            lg:py-1.5
          "
        >
          <p
            className="
              text-[8px]
              font-bold
              uppercase
              tracking-[2px]
              text-[#E2BA6E]

              lg:text-[6px]
              lg:tracking-[1.5px]
            "
          >
            Aaryans Group of Companies
          </p>
        </div>
      </div>

      {/* =====================================================
          FULL-SIZE SENIOR-STYLE ACTION BUTTONS
          ===================================================== */}

      {hasActions && (
        <div className="mt-4 space-y-2.5">
          {(onDownload || onShare) && (
            <div className="grid grid-cols-2 gap-2.5">
              {onDownload && (
                <button
                  type="button"
                  onClick={onDownload}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#491418] bg-[#5B1B20] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:border-[#6e2127] hover:bg-[#732328] focus:outline-none focus:ring-2 focus:ring-[#5B1B20]/30 active:scale-[0.99]"
                >
                  <Download className="h-4 w-4 shrink-0 text-[#E2BA6E]" />
                  <span>Download Card</span>
                </button>
              )}

              {onShare && (
                <button
                  type="button"
                  onClick={onShare}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6c7b7] bg-white px-4 py-2.5 text-xs font-semibold text-[#5B1B20] shadow-xs transition hover:border-[#5B1B20]/40 hover:bg-[#faf5ee] focus:outline-none focus:ring-2 focus:ring-[#5B1B20]/20 active:scale-[0.99]"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span>Share</span>
                </button>
              )}
            </div>
          )}

          {onSaveContact && (
            <button
              type="button"
              onClick={onSaveContact}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#cfa24c]/70 bg-[#E2BA6E] px-4 py-2.5 text-xs font-bold text-[#4a1418] shadow-xs transition hover:border-[#be903b] hover:bg-[#d7ad5c] focus:outline-none focus:ring-2 focus:ring-[#E2BA6E]/40 active:scale-[0.99]"
            >
              <UserPlus className="h-4 w-4 shrink-0" />
              <span>Save Contact</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
