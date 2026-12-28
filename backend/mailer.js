import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import QRCode from "qrcode";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGO_CANDIDATES = [
  path.join(__dirname, "assets", "image.png"),
  path.resolve(__dirname, "../src/assets/image.png"),
];
const LOGO_PATH =
  LOGO_CANDIDATES.find((candidate) => fs.existsSync(candidate)) ||
  LOGO_CANDIDATES[0];

function getTokenSecret() {
  return process.env.JWT_SECRET || "dev-only-change-jwt-secret";
}

export function createOtherInfoToken(cardId) {
  const cleanId = String(cardId ?? "").trim();
  if (!cleanId) return "";
  const payload = Buffer.from(cleanId, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(`other_info:${payload}`)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function firstOrigin(rawValue, fallback = "") {
  return String(rawValue || fallback)
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBrevoSender() {
  const email = String(
    process.env.BREVO_SENDER_EMAIL ||
      process.env.MAIL_FROM_EMAIL ||
      "kondhalkardipak22@gmail.com",
  ).trim();
  const name = String(process.env.BREVO_SENDER_NAME || "Aaryans Group").trim();
  return { name, email };
}

async function sendBrevoEmail({
  toEmail,
  toName = "",
  subject,
  textContent,
  htmlContent,
  attachments = undefined,
}) {
  const apiKey = String(process.env.BREVO_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is not configured.");
  }

  console.log("BREVO_KEY_CHECK:", {
    present: true,
    len: apiKey.length,
    prefix: apiKey.slice(0, 8),
    suffix: apiKey.slice(-4),
  });

  const cleanTo = String(toEmail || "").trim();
  if (!cleanTo) {
    throw new Error("Recipient email address is required.");
  }

  const sender = getBrevoSender();
  const payload = {
    sender,
    to: [{ email: cleanTo, name: String(toName || "").trim() || undefined }],
    subject,
    textContent,
    htmlContent,
  };

  if (Array.isArray(attachments) && attachments.length > 0) {
    payload.attachment = attachments;
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Brevo API error (${res.status}): ${errText}`);
  }

  return res.json();
}

export function buildCardSlug(cardOrSlug) {
  if (typeof cardOrSlug === "string" && cardOrSlug.trim()) {
    return cardOrSlug.trim();
  }

  const savedSlug = String(
    cardOrSlug?.public_slug || cardOrSlug?.publicSlug || "",
  ).trim();
  if (savedSlug) {
    return savedSlug;
  }

  const rawId = String(cardOrSlug?.id ?? "").trim();
  const baseSlug = String(cardOrSlug?.full_name || cardOrSlug?.fullName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!baseSlug) return rawId;
  const suffix = rawId ? rawId.slice(-6) : "";
  return suffix ? `${baseSlug}-${suffix}` : baseSlug;
}

export function buildCardUrl(slugOrCard) {
  const slug = buildCardSlug(slugOrCard);
  const baseUrl = firstOrigin(
    process.env.PUBLIC_APP_URL || process.env.CLIENT_URL,
    "http://localhost:5173",
  );
  return `${baseUrl}/card/${encodeURIComponent(slug)}`;
}

export function buildOtherInfoUrl(cardId) {
  const cleanId = String(cardId ?? "").trim();
  if (!cleanId) return "";
  const baseUrl = firstOrigin(
    process.env.PUBLIC_APP_URL || process.env.CLIENT_URL,
    "http://localhost:5173",
  );
  const token = createOtherInfoToken(cleanId);
  return `${baseUrl}/otherInformation/${encodeURIComponent(token)}`;
}

export async function generateBrandedQrPng(cardUrl, size = 512) {
  const rawQr = await QRCode.toBuffer(cardUrl, {
    type: "png",
    width: size,
    margin: 4,
    errorCorrectionLevel: "Q",
    color: {
      dark: "#2B1509",
      light: "#FFFFFF",
    },
  });

  if (!fs.existsSync(LOGO_PATH)) {
    return rawQr;
  }

  try {
    const logoWidth = Math.round(size * 0.17);
    const logoHeight = Math.round(logoWidth * (22 / 36));
    const padX = Math.round(size * 0.02);
    const padY = Math.round(size * 0.016);

    const logoPng = await sharp(LOGO_PATH)
      .resize(logoWidth, logoHeight, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      })
      .png()
      .toBuffer();

    const badgePng = await sharp({
      create: {
        width: logoWidth + padX * 2,
        height: logoHeight + padY * 2,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite([{ input: logoPng, left: padX, top: padY }])
      .png()
      .toBuffer();

    return await sharp(rawQr)
      .composite([{ input: badgePng, gravity: "center" }])
      .png()
      .toBuffer();
  } catch (err) {
    console.warn("QR_LOGO_COMPOSITE_FALLBACK:", err?.message || err);
    return rawQr;
  }
}

/**
- Sent right after an external employee submits the form (status === "pending").
- Intentionally omits the card link and QR code.
 */
export async function sendEmployeeVerificationPendingEmail({
  to,
  employeeName,
  designation = "-",
  companyOrDivision = "-",
}) {
  const safeName = String(employeeName || "Team Member").trim();
  const safeDesignation = String(designation || "-").trim() || "-";
  const safeCompany = String(companyOrDivision || "-").trim() || "-";

  const escapedName = escapeHtml(safeName);
  const escapedDesignation = escapeHtml(safeDesignation);
  const escapedCompany = escapeHtml(safeCompany);

  const textContent = [
    "AARYANS GROUP OF COMPANIES",
    "",
    "Digital Card – Verification Pending",
    `Dear ${safeName},`,
    "",
    "We are pleased to inform you that your digital card has been successfully submitted for verification. Your card is currently awaiting final approval from the administrator. Once the verification process is completed, your digital card will automatically become active and ready to share.",
    "",
    "EMPLOYEE DETAILS",
    `Employee Name: ${safeName}`,
    `Designation: ${safeDesignation}`,
    `Company / Division: ${safeCompany}`,
    "Application Status: Pending Approval",
    "Verification Status: In Progress",
    "",
    "WHAT HAPPENS NEXT?",
    "1. Administrator Verification: Your submitted details will be reviewed by the administrator.",
    "2. Automatic Activation: Once approved, your digital card will become live automatically.",
    "3. Confirmation Email: You will receive an email containing your active digital card link and QR code.",
    "4. Ready to Share: You can then share your digital identity with clients, colleagues and business contacts.",
    "",
    "Important: There is no need to submit another application or create a new link. Your existing digital card link will become active after approval.",
    "",
    "Thank you for being a part of Aaryans Group of Companies.",
    "Best Regards,",
    "HR & Administration Department",
    "Aaryans Group of Companies",
    "This is an automated notification. Please do not reply directly to this email.",
    "",
    "© 2026 Aaryans Group of Companies. All Rights Reserved.",
  ].join("\n");

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #2B1509; max-width: 600px; margin: 0 auto; background: #FAF7F4; border: 1px solid rgba(74, 37, 17, 0.25); border-radius: 12px; overflow: hidden;">
      <div style="background: #2B1509; color: #E2BA6E; padding: 20px 24px;">
        <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.4px;">AARYANS GROUP OF COMPANIES</div>
      </div>

      <div style="padding: 24px;">
        <h2 style="margin: 0 0 12px; color: #5B1B20; font-size: 20px;">Digital Card – Verification Pending</h2>
        <p style="margin: 0 0 12px;">Dear ${escapedName},</p>
        <p style="margin: 0 0 18px;">
          We are pleased to inform you that your digital card has been successfully submitted for verification.
          Your card is currently awaiting final approval from the administrator. Once the verification process is completed,
          your digital card will automatically become active and ready to share.
        </p>

        <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.6px; color: #4A2511; margin-bottom: 8px;">EMPLOYEE DETAILS</div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse; background: #FFFFFF; border: 1px solid rgba(74, 37, 17, 0.2); margin-bottom: 20px; font-size: 14px;">
          <tr>
            <th align="left" style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15); background: #F7EFE8;">Field</th>
            <th align="left" style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15); background: #F7EFE8;">Details</th>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Employee Name</td>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">${escapedName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Designation</td>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">${escapedDesignation}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Company / Division</td>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">${escapedCompany}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Application Status</td>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Pending Approval</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">Verification Status</td>
            <td style="padding: 8px 12px; border: 1px solid rgba(74, 37, 17, 0.15);">In Progress</td>
          </tr>
        </table>

        <div style="font-size: 13px; font-weight: 700; color: #2B1509; margin-bottom: 6px;">WHAT HAPPENS NEXT?</div>
        <ol style="margin: 0 0 16px; padding-left: 20px; font-size: 14px;">
          <li><strong>Administrator Verification:</strong> Your submitted details will be reviewed by the administrator.</li>
          <li><strong>Automatic Activation:</strong> Once approved, your digital card will become live automatically.</li>
          <li><strong>Confirmation Email:</strong> You will receive an email containing your active digital card link and QR code.</li>
          <li><strong>Ready to Share:</strong> You can then share your digital identity with clients, colleagues and business contacts.</li>
        </ol>

        <p style="margin: 0 0 18px; font-size: 13px; color: #4A2511;">
          <strong>Important:</strong> There is no need to submit another application or create a new link. Your existing digital card link will become active after approval.
        </p>

        <p style="margin: 0 0 14px; font-size: 13px;">
          Thank you for being a part of Aaryans Group of Companies.<br />
          <strong>Best Regards,</strong><br />
          HR &amp; Administration Department<br />
          Aaryans Group of Companies<br />
          Corporate Digital Identity Management Team
        </p>

        <hr style="border: 0; border-top: 1px solid rgba(74, 37, 17, 0.15); margin: 16px 0;" />
        <p style="margin: 0 0 6px; font-size: 11px; color: #6B7280;">
          This is an automated notification. Please do not reply directly to this email.
        </p>
        <p style="margin: 0; font-size: 11px; color: #6B7280;">
          © 2026 Aaryans Group of Companies. All Rights Reserved.<br />
          Professional Identity. Corporate Excellence. Trusted Connections.
        </p>
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: to,
    toName: safeName,
    subject: "Digital Card – Verification Pending",
    textContent,
    htmlContent,
  });
}

function renderEmailButton(label, href, bgColor, textColor) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;background:${bgColor};color:${textColor};text-decoration:none;border-radius:5px;font-weight:600;font-size:12px;line-height:1.2;border:1px solid #4A2511;">${escapeHtml(label)}</a>`;
}

/**
- Sent only after approval (or internal admin create / resend of an approved card).
- Order: Card Link button -> Additional Information Form button -> Download QR link (PNG attached).
 */
export async function sendEmployeeCardEmail({
  to,
  employeeName,
  cardSlugOrId,
  cardId = "",
  otherInfoUrl = "",
  thankYouMessage,
}) {
  const cardSlug = buildCardSlug(cardSlugOrId);
  const cardUrl = buildCardUrl(cardSlug);
  const resolvedCardId =
    cardId || (typeof cardSlugOrId === "object" ? cardSlugOrId?.id : "");
  const resolvedOtherInfoUrl =
    String(otherInfoUrl || "").trim() || buildOtherInfoUrl(resolvedCardId);
  const qrBuffer = await generateBrandedQrPng(cardUrl, 512);
  console.log("QR_BUFFER_CHECK:", { bytes: qrBuffer?.length || 0, cardSlug });

  const apiBase = firstOrigin(
    process.env.API_PUBLIC_URL,
    process.env.PUBLIC_APP_URL || process.env.CLIENT_URL,
  );
  const qrDownloadUrl = apiBase
    ? `${apiBase}/api/public/cards/${encodeURIComponent(cardSlug)}/qr.png`
    : "";

  const safeName = String(employeeName || "Team Member").trim();
  const safeMessage =
    thankYouMessage || "Here is your digital card link and QR code.";
  const escapedName = escapeHtml(safeName);
  const escapedMessage = escapeHtml(safeMessage);
  const safeFileSlug = String(cardSlug || "card").replace(
    /[^a-zA-Z0-9_-]+/g,
    "-",
  );
  const qrFileName = `${safeFileSlug}-qr.png`;

  const otherInfoLineText = resolvedOtherInfoUrl
    ? `Additional Information Form: ${resolvedOtherInfoUrl}`
    : "";
  const otherInfoRowHtml = resolvedOtherInfoUrl
    ? `
      <div style="margin: 0 0 14px;">
        <div style="font-size: 13px; font-weight: 700; color: #4A2511; margin-bottom: 5px;">Additional Information Form</div>
        ${renderEmailButton("Click Here", resolvedOtherInfoUrl, "#FAF7F4", "#2B1509")}
      </div>
    `
    : "";

  const downloadLineText = qrDownloadUrl
    ? `Download QR Code: ${qrDownloadUrl}`
    : `Attachment: ${qrFileName}`;
  const downloadLineHtml = qrDownloadUrl
    ? `<p style="margin: 14px 0 0; font-size: 13px;"><a href="${escapeHtml(qrDownloadUrl)}" target="_blank" rel="noopener noreferrer" style="color:#5B1B20;font-weight:600;text-decoration:underline;">Download QR Code</a></p>`
    : `<p style="margin: 14px 0 0; font-size: 13px;">Attachment: ${escapeHtml(qrFileName)}</p>`;

  const textContent = [
    `Hello ${safeName},`,
    "",
    safeMessage,
    "",
    `Digital Card: ${cardUrl}`,
    otherInfoLineText,
    downloadLineText,
  ]
    .filter(Boolean)
    .join("\n");

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #2B1509; max-width: 600px; margin: 0 auto; background: #FAF7F4; border: 1px solid rgba(74, 37, 17, 0.25); border-radius: 12px; overflow: hidden;">
      <div style="background: #2B1509; color: #E2BA6E; padding: 18px 24px;">
        <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.4px;">AARYANS GROUP OF COMPANIES</div>
      </div>

      <div style="padding: 24px; background: #FFFFFF;">
        <p style="margin: 0 0 12px;">Hello ${escapedName},</p>
        <p style="margin: 0 0 18px;">${escapedMessage}</p>

        <div style="margin: 0 0 14px;">
          <div style="font-size: 13px; font-weight: 700; color: #4A2511; margin-bottom: 5px;">Digital Card</div>
          ${renderEmailButton("Click Here", cardUrl, "#2B1509", "#E2BA6E")}
        </div>

        ${otherInfoRowHtml}
        ${downloadLineHtml}
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: to,
    toName: safeName,
    subject: `Your Digital Card & QR Code - ${safeName}`,
    textContent,
    htmlContent,
    attachments: [
      {
        name: qrFileName,
        content: qrBuffer.toString("base64"),
      },
    ],
  });
}
