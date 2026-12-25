import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, Share2 } from "lucide-react";

import BusinessCard from "../components/BusinessCard";
import { downloadVCard } from "../utils/card";
import { STORAGE_KEYS, COMPANY_NAME, COMPANY_WEBSITE } from "../config";
import { fetchPublicCard } from "../lib/api";
import aaryansLogo from "../assets/image.png";

const CARD_FONT =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

const createNameSlug = (name) => {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
};

const normalizeSlug = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const loadImage = (src) => {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      resolve(image);
    };

    image.onerror = () => {
      reject(new Error("Unable to load image."));
    };

    image.src = src;
  });
};

const roundedRect = (ctx, x, y, width, height, radius) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));

  if (r === 0) {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.closePath();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

const measureWrappedLines = (ctx, text, maxWidth) => {
  const raw = String(text || "").trim();
  if (!raw) return [];

  const paragraphs = raw.split(/\r?\n/);
  const allLines = [];

  paragraphs.forEach((paragraph) => {
    if (!paragraph.trim()) {
      allLines.push("");
      return;
    }

    const words = paragraph.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          allLines.push(current);
          current = "";
        }
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            const nextChunk = chunk + ch;
            if (ctx.measureText(nextChunk).width <= maxWidth) {
              chunk = nextChunk;
            } else {
              if (chunk) allLines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }

    if (current) {
      allLines.push(current);
    }
  });

  return allLines;
};

const drawLinesBlock = (ctx, lines, x, startY, lineHeight, align = "left") => {
  ctx.textAlign = align;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight);
  });
  return lines.length;
};

const drawVectorIcon = (ctx, type, cx, cy, size, color = "#F8F3EC") => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, size * 0.11);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const half = size * 0.42;

  if (type === "mail") {
    const w = half * 1.9;
    const h = half * 1.45;
    const x = cx - w / 2;
    const y = cy - h / 2;

    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(cx, cy + h * 0.08);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  } else if (type === "phone") {
    const r = half * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.65, cy - r * 0.85);
    ctx.quadraticCurveTo(
      cx - r * 0.95,
      cy - r * 0.3,
      cx - r * 0.2,
      cy + r * 0.25,
    );
    ctx.quadraticCurveTo(
      cx + r * 0.4,
      cy + r * 0.75,
      cx + r * 0.85,
      cy + r * 0.55,
    );
    ctx.lineTo(cx + r * 0.95, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.05);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.25);
    ctx.moveTo(cx - r * 0.65, cy - r * 0.85);
    ctx.lineTo(cx - r * 0.2, cy - r * 0.95);
    ctx.lineTo(cx - r * 0.05, cy - r * 0.45);
    ctx.lineTo(cx - r * 0.35, cy - r * 0.25);
    ctx.stroke();
  } else if (type === "pin") {
    const r = half * 0.68;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r, Math.PI * 0.85, Math.PI * 2.15, false);
    ctx.lineTo(cx, cy + r * 1.45);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "globe") {
    const r = half * 0.88;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.46, r, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();
  } else if (type === "blood") {
    const r = half * 0.95;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.bezierCurveTo(
      cx + r * 1.15,
      cy + r * 0.1,
      cx + r * 0.85,
      cy + r * 1.05,
      cx,
      cy + r * 1.05,
    );
    ctx.bezierCurveTo(
      cx - r * 0.85,
      cy + r * 1.05,
      cx - r * 1.15,
      cy + r * 0.1,
      cx,
      cy - r * 1.05,
    );
    ctx.stroke();
  } else if (type === "emergency") {
    const r = half * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.65, cy - r * 0.85);
    ctx.quadraticCurveTo(
      cx - r * 0.95,
      cy - r * 0.3,
      cx - r * 0.2,
      cy + r * 0.25,
    );
    ctx.quadraticCurveTo(
      cx + r * 0.4,
      cy + r * 0.75,
      cx + r * 0.85,
      cy + r * 0.55,
    );
    ctx.lineTo(cx + r * 0.95, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.05);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + r * 0.55, cy - r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "dept") {
    const w = half * 1.65;
    const h = half * 1.75;
    const x = cx - w / 2;
    const y = cy - h / 2;

    ctx.strokeRect(x, y, w, h);
    ctx.fillRect(x + w * 0.22, y + h * 0.22, w * 0.18, h * 0.16);
    ctx.fillRect(x + w * 0.6, y + h * 0.22, w * 0.18, h * 0.16);
    ctx.fillRect(x + w * 0.22, y + h * 0.52, w * 0.18, h * 0.16);
    ctx.fillRect(x + w * 0.6, y + h * 0.52, w * 0.18, h * 0.16);
  }

  ctx.restore();
};

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
};

export default function PublicCardView() {
  const { id } = useParams();

  const [card, setCard] = useState(null);
  const [approvalNotice, setApprovalNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCard() {
      try {
        setLoading(true);
        setError("");
        setApprovalNotice(null);
        setCard(null);
        setStatusMessage("");

        const requestedSlug = normalizeSlug(id);

        // 1. Always fetch from backend first so admin edits appear immediately
        try {
          const dbCard = await fetchPublicCard(id);
          if (!active) return;

          if (dbCard?.status === "pending" || dbCard?.status === "rejected") {
            setApprovalNotice({
              status: dbCard.status,
              message:
                dbCard.message ||
                (dbCard.status === "rejected"
                  ? "This digital card was not approved during review."
                  : "This digital card is currently pending administrator approval."),
              card: dbCard.card || null,
            });
            setLoading(false);
            return;
          }

          if (dbCard) {
            setCard(dbCard);
            setLoading(false);
            return;
          }
        } catch (apiError) {
          const status = apiError?.status || apiError?.response?.status;
          const payload = apiError?.data || apiError?.response?.data || {};

          if (
            status === 403 &&
            (payload?.status === "pending" || payload?.status === "rejected")
          ) {
            if (active) {
              setApprovalNotice({
                status: payload.status,
                message:
                  payload.message ||
                  "This digital card is currently pending administrator approval.",
                card: payload.card || null,
              });
              setLoading(false);
            }
            return;
          }

          console.error("Backend card fetch error:", apiError);
        }

        // 2. Fallback 1: ?data= query param on network failure
        const params = new URLSearchParams(window.location.search);
        const encodedData = params.get("data");

        if (encodedData) {
          try {
            const qrCard = JSON.parse(encodedData);

            if (qrCard) {
              const qrId = normalizeSlug(qrCard.id);
              const qrPublicSlug = normalizeSlug(
                qrCard.publicSlug || qrCard.public_slug,
              );
              const qrNameSlug = createNameSlug(
                qrCard.fullName || qrCard.full_name,
              );

              if (
                qrId === requestedSlug ||
                (qrPublicSlug && qrPublicSlug === requestedSlug) ||
                qrNameSlug === requestedSlug
              ) {
                if (active) {
                  setCard(qrCard);
                  setLoading(false);
                }
                return;
              }
            }
          } catch (qrError) {
            console.error("QR data JSON error:", qrError);
          }
        }

        // 3. Fallback 2: localStorage cache on network failure
        try {
          const savedCards = localStorage.getItem(STORAGE_KEYS.cards);

          if (savedCards) {
            const localCards = JSON.parse(savedCards);

            if (Array.isArray(localCards)) {
              const localCard = localCards.find((item) => {
                const originalId = normalizeSlug(item.id);
                const savedSlug = normalizeSlug(
                  item.publicSlug || item.public_slug,
                );
                const nameSlug = createNameSlug(
                  item.fullName || item.full_name,
                );

                return (
                  originalId === requestedSlug ||
                  (savedSlug && savedSlug === requestedSlug) ||
                  nameSlug === requestedSlug
                );
              });

              if (localCard) {
                if (active) {
                  if (
                    localCard.status === "pending" ||
                    localCard.status === "rejected"
                  ) {
                    setApprovalNotice({
                      status: localCard.status,
                      message:
                        localCard.status === "rejected"
                          ? "This digital card was not approved during review."
                          : "This digital card is currently pending administrator approval.",
                      card: localCard,
                    });
                  } else {
                    setCard(localCard);
                  }
                  setLoading(false);
                }
                return;
              }
            }
          }
        } catch (storageError) {
          console.error("Local card read error:", storageError);
        }

        if (active) {
          setError("Card Not Found");
          setLoading(false);
        }
      } catch (err) {
        console.error("Public card error:", err);

        if (active) {
          setError("Card Not Found");
          setLoading(false);
        }
      }
    }

    loadCard();

    return () => {
      active = false;
    };
  }, [id]);

  const showTempStatus = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? "" : prev));
    }, 3000);
  };

  const getNormalizedFields = (sourceCard) => {
    return {
      publicSlug: sourceCard?.publicSlug || sourceCard?.public_slug || id || "",
      fullName: sourceCard?.fullName || sourceCard?.full_name || "",
      title: sourceCard?.title || "",
      department: sourceCard?.department || sourceCard?.dep || "",
      email: sourceCard?.email || "",
      phone: sourceCard?.phone || "",
      address: sourceCard?.address || "",
      bloodGroup: sourceCard?.bloodGroup || sourceCard?.blood_group || "",
      emergencyNumber:
        sourceCard?.emergencyNumber || sourceCard?.emergency_number || "",
      website: sourceCard?.website || COMPANY_WEBSITE || "www.aaryans.group",
    };
  };

  const getFileBaseName = (fields) => {
    const rawName = fields?.fullName || fields?.publicSlug || "business-card";
    return (
      String(rawName)
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "-") || "business-card"
    );
  };

  const createCardImage = async () => {
    const fields = getNormalizedFields(card);

    const width = 460;
    const scale = 2;

    const measureCanvas = document.createElement("canvas");
    const mCtx = measureCanvas.getContext("2d");

    const nameBoxTop = 198;
    const nameMaxWidth = width - 116;
    const nameLineHeight = 32;
    const titleMaxWidth = width - 120;
    const titleLineHeight = 22;
    const deptMaxWidth = width - 168;
    const deptLineHeight = 16;

    mCtx.font = `800 26px ${CARD_FONT}`;
    const nameLines = measureWrappedLines(
      mCtx,
      String(fields.fullName || "").toUpperCase(),
      nameMaxWidth,
    );
    const effectiveNameLines = Math.max(1, nameLines.length);

    mCtx.font = `500 17px ${CARD_FONT}`;
    const titleLines = fields.title
      ? measureWrappedLines(mCtx, fields.title, titleMaxWidth)
      : [];
    const effectiveTitleLines = titleLines.length;

    mCtx.font = `600 13px ${CARD_FONT}`;
    const deptLines = fields.department
      ? measureWrappedLines(mCtx, fields.department, deptMaxWidth)
      : [];
    const effectiveDeptLines = deptLines.length;
    const deptPillHeight =
      effectiveDeptLines > 0
        ? Math.max(26, 10 + effectiveDeptLines * deptLineHeight)
        : 0;

    const goldLineY =
      nameBoxTop + 22 + effectiveNameLines * nameLineHeight + 14;
    const titleStartY = goldLineY + 12 + 15;
    const deptTopY =
      effectiveTitleLines > 0
        ? goldLineY + 12 + effectiveTitleLines * titleLineHeight + 12
        : goldLineY + 14;

    const nameBoxHeight =
      (effectiveDeptLines > 0
        ? deptTopY + deptPillHeight
        : effectiveTitleLines > 0
          ? goldLineY + 12 + effectiveTitleLines * titleLineHeight
          : goldLineY + 3) -
      nameBoxTop +
      20;

    const maroonBottomY = nameBoxTop + nameBoxHeight + 24;
    const detailsTopY = maroonBottomY + 26;

    const leftX = 24;
    const leftBadgeSize = 32;
    const leftGap = 8;
    const leftTextX = leftX + leftBadgeSize + leftGap;

    const dividerX = 232;
    const leftTextWidth = Math.max(80, dividerX - 10 - leftTextX);

    const rightX = dividerX + 12;
    const rightBadgeSize = 30;
    const rightGap = 8;
    const rightTextX = rightX + rightBadgeSize + rightGap;
    const rightTextWidth = Math.max(80, width - 22 - rightTextX);

    const leftLineHeight = 17.5;
    const leftRowSpacing = 14;
    const leftItems = [];

    mCtx.font = `500 13.5px ${CARD_FONT}`;
    if (fields.email) {
      const lines = measureWrappedLines(mCtx, fields.email, leftTextWidth);
      leftItems.push({
        iconType: "mail",
        lines,
        font: `500 13.5px ${CARD_FONT}`,
        height: Math.max(leftBadgeSize, lines.length * leftLineHeight + 4),
      });
    }

    mCtx.font = `600 14px ${CARD_FONT}`;
    if (fields.phone) {
      const lines = measureWrappedLines(
        mCtx,
        `+91 ${fields.phone}`,
        leftTextWidth,
      );
      leftItems.push({
        iconType: "phone",
        lines,
        font: `600 14px ${CARD_FONT}`,
        height: Math.max(leftBadgeSize, lines.length * leftLineHeight + 4),
      });
    }

    mCtx.font = `500 13.5px ${CARD_FONT}`;
    if (fields.address) {
      const lines = measureWrappedLines(mCtx, fields.address, leftTextWidth);
      const isSingleLineShort =
        lines.length === 1 && String(fields.address).trim().length <= 24;
      leftItems.push({
        iconType: "pin",
        lines,
        font: `500 13.5px ${CARD_FONT}`,
        centerSingleLine: isSingleLineShort,
        height: Math.max(leftBadgeSize, lines.length * leftLineHeight + 4),
      });
    }

    const totalLeftHeight =
      leftItems.length > 0
        ? leftItems.reduce((acc, item) => acc + item.height, 0) +
          (leftItems.length - 1) * leftRowSpacing
        : 0;

    const rightLabelHeight = 13;
    const rightLineHeight = 17;
    const rightRowSpacing = 14;
    const rightItems = [];

    if (fields.bloodGroup) {
      mCtx.font = `700 14px ${CARD_FONT}`;
      const lines = measureWrappedLines(
        mCtx,
        fields.bloodGroup,
        rightTextWidth,
      );
      rightItems.push({
        iconType: "blood",
        label: "BLOOD",
        lines,
        font: `700 14px ${CARD_FONT}`,
        height: Math.max(
          rightBadgeSize,
          rightLabelHeight + lines.length * rightLineHeight + 4,
        ),
      });
    }

    if (fields.emergencyNumber) {
      mCtx.font = `700 13.5px ${CARD_FONT}`;
      const lines = measureWrappedLines(
        mCtx,
        `+91 ${fields.emergencyNumber}`,
        rightTextWidth,
      );
      rightItems.push({
        iconType: "emergency",
        label: "EMERGENCY",
        lines,
        font: `700 13.5px ${CARD_FONT}`,
        height: Math.max(
          rightBadgeSize,
          rightLabelHeight + lines.length * rightLineHeight + 4,
        ),
      });
    }

    mCtx.font = `500 13px ${CARD_FONT}`;
    const websiteLines = measureWrappedLines(
      mCtx,
      fields.website,
      rightTextWidth,
    );
    rightItems.push({
      iconType: "globe",
      label: "WEBSITE",
      lines: websiteLines,
      font: `500 13px ${CARD_FONT}`,
      height: Math.max(
        rightBadgeSize,
        rightLabelHeight + websiteLines.length * rightLineHeight + 4,
      ),
    });

    const totalRightHeight =
      rightItems.length > 0
        ? rightItems.reduce((acc, item) => acc + item.height, 0) +
          (rightItems.length - 1) * rightRowSpacing
        : 0;

    const contentBlockHeight = Math.max(
      totalLeftHeight,
      totalRightHeight,
      leftBadgeSize,
    );
    const bottomRuleY = detailsTopY + contentBlockHeight + 22;
    const footerH = 36;
    const height = bottomRuleY + 18 + footerH;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.save();
    roundedRect(ctx, 0, 0, width, height, 0);
    ctx.clip();

    ctx.fillStyle = "#FAF8F5";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#681F22";
    ctx.fillRect(0, 0, width, maroonBottomY);

    try {
      const logo = await loadImage(aaryansLogo);
      const maxLogoWidth = 200;
      const maxLogoHeight = 80;
      const ratio = Math.min(
        maxLogoWidth / logo.width,
        maxLogoHeight / logo.height,
        1,
      );

      const logoWidth = logo.width * ratio;
      const logoHeight = logo.height * ratio;

      ctx.drawImage(logo, (width - logoWidth) / 2, 36, logoWidth, logoHeight);
    } catch (logoError) {
      console.error("Canvas logo error:", logoError);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#E2BA6E";
    ctx.font = `700 18px ${CARD_FONT}`;
    ctx.fillText(COMPANY_NAME || "Aaryans Group of Companies", width / 2, 148);

    const topDividerY = 170;
    ctx.strokeStyle = "rgba(226, 186, 110, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 56, topDividerY);
    ctx.lineTo(width / 2 - 12, topDividerY);
    ctx.moveTo(width / 2 + 12, topDividerY);
    ctx.lineTo(width / 2 + 56, topDividerY);
    ctx.stroke();

    ctx.fillStyle = "#E2BA6E";
    ctx.save();
    ctx.translate(width / 2, topDividerY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();

    ctx.shadowColor = "rgba(0,0,0,0.16)";
    ctx.shadowBlur = 16;

    roundedRect(ctx, 44, nameBoxTop, width - 88, nameBoxHeight, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    ctx.shadowColor = "transparent";

    ctx.fillStyle = "#681F22";
    ctx.font = `800 26px ${CARD_FONT}`;
    const nameStartY = nameBoxTop + 22 + 22;
    drawLinesBlock(
      ctx,
      nameLines.length > 0 ? nameLines : [""],
      width / 2,
      nameStartY,
      nameLineHeight,
      "center",
    );

    ctx.fillStyle = "#E2BA6E";
    roundedRect(ctx, width / 2 - 24, goldLineY, 48, 3, 1.5);
    ctx.fill();

    if (effectiveTitleLines > 0) {
      ctx.fillStyle = "#4A4A4A";
      ctx.font = `500 17px ${CARD_FONT}`;
      drawLinesBlock(
        ctx,
        titleLines,
        width / 2,
        titleStartY,
        titleLineHeight,
        "center",
      );
    }

    if (effectiveDeptLines > 0) {
      ctx.font = `600 13px ${CARD_FONT}`;
      const maxDeptLineWidth = Math.max(
        ...deptLines.map((line) => ctx.measureText(line).width),
      );
      const pillWidth = Math.min(
        width - 112,
        Math.max(96, maxDeptLineWidth + 44),
      );
      const pillX = (width - pillWidth) / 2;

      roundedRect(
        ctx,
        pillX,
        deptTopY,
        pillWidth,
        deptPillHeight,
        deptPillHeight / 2,
      );
      ctx.fillStyle = "#FAF8F4";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#E6DDD2";
      ctx.stroke();

      const textCenterX = pillX + 24 + (pillWidth - 34) / 2;
      drawVectorIcon(
        ctx,
        "dept",
        pillX + 15,
        deptTopY + deptPillHeight / 2,
        12.5,
        "#B8862D",
      );

      ctx.fillStyle = "#681F22";
      const deptFirstLineY =
        deptTopY +
        (deptPillHeight - effectiveDeptLines * deptLineHeight) / 2 +
        11;
      drawLinesBlock(
        ctx,
        deptLines,
        textCenterX,
        deptFirstLineY,
        deptLineHeight,
        "center",
      );
    }

    let leftCursorY = detailsTopY;
    leftItems.forEach((item) => {
      roundedRect(ctx, leftX, leftCursorY, leftBadgeSize, leftBadgeSize, 8);
      ctx.fillStyle = "#681F22";
      ctx.fill();

      drawVectorIcon(
        ctx,
        item.iconType,
        leftX + leftBadgeSize / 2,
        leftCursorY + leftBadgeSize / 2,
        14.5,
        "#F8F3EC",
      );

      ctx.fillStyle = "#444444";
      ctx.font = item.font;
      const textStartY = item.centerSingleLine
        ? leftCursorY + leftBadgeSize / 2 + 4.5
        : leftCursorY + 14;
      drawLinesBlock(
        ctx,
        item.lines,
        leftTextX,
        textStartY,
        leftLineHeight,
        "left",
      );

      leftCursorY += item.height + leftRowSpacing;
    });

    ctx.fillStyle = "#E6DDD2";
    ctx.fillRect(dividerX, detailsTopY - 4, 1.5, contentBlockHeight + 8);

    let rightCursorY = detailsTopY;
    rightItems.forEach((item) => {
      roundedRect(ctx, rightX, rightCursorY, rightBadgeSize, rightBadgeSize, 8);
      ctx.fillStyle = "#681F22";
      ctx.fill();

      drawVectorIcon(
        ctx,
        item.iconType,
        rightX + rightBadgeSize / 2,
        rightCursorY + rightBadgeSize / 2,
        14,
        "#F8F3EC",
      );

      ctx.textAlign = "left";
      ctx.fillStyle = "#681F22";
      ctx.font = `700 10px ${CARD_FONT}`;
      ctx.fillText(item.label, rightTextX, rightCursorY + 9);

      ctx.fillStyle = "#444444";
      ctx.font = item.font;
      drawLinesBlock(
        ctx,
        item.lines,
        rightTextX,
        rightCursorY + 24,
        rightLineHeight,
        "left",
      );

      rightCursorY += item.height + rightRowSpacing;
    });

    ctx.strokeStyle = "#DDD3C8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, bottomRuleY);
    ctx.lineTo(width / 2 - 12, bottomRuleY);
    ctx.moveTo(width / 2 + 12, bottomRuleY);
    ctx.lineTo(width - 32, bottomRuleY);
    ctx.stroke();

    ctx.fillStyle = "#E2BA6E";
    ctx.save();
    ctx.translate(width / 2, bottomRuleY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();

    ctx.fillStyle = "#681F22";
    ctx.fillRect(0, height - footerH, width, footerH);

    ctx.fillStyle = "#E2BA6E";
    ctx.font = `700 10.5px ${CARD_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "AARYANS GROUP OF COMPANIES",
      width / 2,
      height - footerH / 2 + 3.5,
    );

    ctx.restore();

    return canvas;
  };

  const handleDownloadCard = async () => {
    if (!card || busyAction) return;

    const fields = getNormalizedFields(card);

    try {
      setBusyAction("download");
      const canvas = await createCardImage();

      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/png");
      });

      if (!blob) {
        throw new Error("Unable to create card image.");
      }

      triggerBlobDownload(blob, `${getFileBaseName(fields)}-business-card.png`);
      showTempStatus("Card image downloaded.");
    } catch (downloadError) {
      console.error("Card image download error:", downloadError);
      alert("Unable to download the business card image.");
    } finally {
      setBusyAction("");
    }
  };

  const handleShare = async () => {
    if (!card || busyAction) return;

    const fields = getNormalizedFields(card);
    const fileName = `${getFileBaseName(fields)}-business-card.png`;
    const shareTitle = `${fields.fullName || "Business Card"} - Aaryans Group`;
    const deptSuffix = fields.department ? ` (${fields.department})` : "";
    const shareText = `${fields.fullName || "Business Card"}${deptSuffix}${fields.title ? ` - ${fields.title}` : ""}`;
    const shareUrl = `${window.location.origin}/card/${encodeURIComponent(fields.publicSlug || id)}`;

    try {
      setBusyAction("share");
      const canvas = await createCardImage();

      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/png");
      });

      if (!blob) {
        throw new Error("Unable to create card image.");
      }

      const file = new File([blob], fileName, { type: "image/png" });
      const fileSharePayload = {
        title: shareTitle,
        text: shareText,
        files: [file],
      };

      if (typeof navigator.share === "function") {
        const canShareFiles =
          typeof navigator.canShare === "function"
            ? navigator.canShare(fileSharePayload)
            : true;

        if (canShareFiles) {
          try {
            await navigator.share(fileSharePayload);
            return;
          } catch (fileShareError) {
            if (fileShareError?.name === "AbortError") {
              return;
            }
          }
        }

        try {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            url: shareUrl,
          });
          return;
        } catch (linkShareError) {
          if (linkShareError?.name === "AbortError") {
            return;
          }
        }
      }

      if (
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        try {
          await navigator.clipboard.writeText(`${shareText} - ${shareUrl}`);
        } catch {
          // Ignore clipboard permission errors and proceed with image download
        }
      }

      triggerBlobDownload(blob, fileName);
      showTempStatus("Card image downloaded & link copied.");
    } catch (shareError) {
      if (shareError?.name !== "AbortError") {
        console.error("Share error:", shareError);
        alert("Unable to share the business card.");
      }
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveContact = () => {
    if (!card || busyAction) return;

    const fields = getNormalizedFields(card);

    try {
      if (typeof downloadVCard === "function") {
        downloadVCard(card);
        showTempStatus("Contact card (.vcf) saved.");
        return;
      }
    } catch (utilErr) {
      console.warn("downloadVCard fallback triggered:", utilErr);
    }

    const notes = [
      fields.department ? `Department: ${fields.department}` : "",
      fields.bloodGroup ? `Blood Group: ${fields.bloodGroup}` : "",
      fields.emergencyNumber
        ? `Emergency Contact: +91 ${fields.emergencyNumber}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const vcardLines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${fields.fullName || "Contact"}`,
      "ORG:Aaryans Group of Companies",
      fields.title ? `TITLE:${fields.title}` : "",
      fields.phone ? `TEL;TYPE=CELL:+91${fields.phone}` : "",
      fields.email ? `EMAIL:${fields.email}` : "",
      fields.address
        ? `ADR;TYPE=WORK:;;${fields.address.replace(/\r?\n/g, ", ")};;;;`
        : "",
      notes ? `NOTE:${notes}` : "",
      "END:VCARD",
    ]
      .filter(Boolean)
      .join("\r\n");

    const vcfBlob = new Blob([vcardLines], {
      type: "text/vcard;charset=utf-8",
    });
    triggerBlobDownload(vcfBlob, `${getFileBaseName(fields)}.vcf`);
    showTempStatus("Contact card (.vcf) saved.");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f0e5] px-4">
        <div className="w-full max-w-xl rounded-[35px] bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-4 border-[#E2BA6E] border-t-[#5B1B20]" />
          <h1 className="text-xl font-bold text-[#321b1e]">
            Loading Business Card...
          </h1>
        </div>
      </div>
    );
  }

  if (approvalNotice) {
    const isRejected = approvalNotice.status === "rejected";
    const info = approvalNotice.card;

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f0e5] px-4 py-8">
        <div className="w-full max-w-xl overflow-hidden rounded-[32px] border border-[#E2BA6E]/45 bg-white shadow-xl">
          <div className="bg-[#681F22] px-8 py-6 text-center">
            <img
              src={aaryansLogo}
              alt={COMPANY_NAME || "Aaryans Group"}
              className="mx-auto mb-3 h-12 w-auto object-contain"
            />
            <div className="inline-flex items-center rounded-full border border-[#E2BA6E]/50 bg-white/10 px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#E2BA6E] uppercase">
              {isRejected ? "Review Status" : "Verification in Progress"}
            </div>
          </div>

          <div className="px-8 py-8 text-center">
            <h1 className="text-2xl font-bold text-[#321b1e]">
              {isRejected
                ? "Digital Card Not Approved"
                : "Digital Card Pending Approval"}
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              {info?.fullName ? (
                <>
                  The digital business card for{" "}
                  <strong className="text-[#681F22]">{info.fullName}</strong>
                  {info?.title ? ` (${info.title})` : ""} is{" "}
                  {isRejected
                    ? "currently marked as not approved after administrative review."
                    : "submitted and awaiting final administrator verification before going live."}
                </>
              ) : (
                approvalNotice.message
              )}
            </p>

            {(info?.department || info?.venture) && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#681F22]">
                {info.venture && (
                  <span className="rounded-full bg-[#FAF8F4] px-3 py-1 ring-1 ring-[#E6DDD2]">
                    {info.venture}
                  </span>
                )}
                {info.department && (
                  <span className="rounded-full bg-[#FAF8F4] px-3 py-1 ring-1 ring-[#E6DDD2]">
                    {info.department}
                  </span>
                )}
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-[#E6DDD2] bg-[#FAF8F5] p-5 text-left text-sm text-gray-700">
              <p className="font-semibold text-[#681F22]">What happens next</p>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-5 text-gray-600 sm:text-sm">
                {isRejected ? (
                  <>
                    <li>
                      Please contact your HR or reporting administrator to
                      confirm your submitted card details.
                    </li>
                    <li>
                      Once updated and approved, this same link will activate
                      automatically.
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      Once approved by an administrator, this link activates
                      automatically—no new link is needed.
                    </li>
                    <li>
                      A confirmation email with your live card details and QR
                      code will be sent to your registered inbox.
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f0e5] px-4">
        <div className="w-full max-w-xl rounded-[35px] bg-white p-8 text-center shadow-xl">
          <div className="mb-5 text-6xl">⚠️</div>
          <h1 className="mb-4 text-3xl font-bold text-[#321b1e]">
            Card Not Found
          </h1>
          <p className="text-lg text-gray-500">
            This QR code does not contain a valid business card.
          </p>
          <p className="mt-5 text-sm text-gray-400">
            Please create a new QR code from the latest deployed website.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-xl bg-[#5B1B20] px-6 py-3 font-bold text-white transition hover:bg-[#431417]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f0e5] px-3 py-4 sm:px-4 sm:py-8">
      <div className="mx-auto flex max-w-xl flex-col items-center">
        <div className="flex w-full max-w-[325px] justify-center overflow-hidden rounded-none sm:max-w-[340px]">
          <BusinessCard card={card} />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCard}
            disabled={Boolean(busyAction)}
            className="flex items-center justify-center gap-1 rounded-full bg-[#5B1B20] px-3 py-1.5 text-[10.5px] font-semibold text-white shadow-xs transition hover:bg-[#732328] active:scale-95 disabled:opacity-60"
          >
            <Download className="h-3 w-3 shrink-0 text-[#E2BA6E]" />
            <span>
              {busyAction === "download" ? "Downloading..." : "Download Card"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={Boolean(busyAction)}
            className="flex items-center justify-center gap-1 rounded-full border border-[#5B1B20]/30 bg-white px-3 py-1.5 text-[10.5px] font-semibold text-[#5B1B20] shadow-2xs transition hover:bg-[#f8eee3] active:scale-95 disabled:opacity-60"
          >
            <Share2 className="h-3 w-3 shrink-0" />
            <span>{busyAction === "share" ? "Preparing..." : "Share"}</span>
          </button>
        </div>

        <div className="mt-2 text-center">
          <button
            type="button"
            onClick={handleSaveContact}
            disabled={Boolean(busyAction)}
            className="rounded-full bg-[#E2BA6E] px-3.5 py-1 text-[10.5px] font-semibold text-[#5B1B20] shadow-xs transition hover:bg-[#d4a94f] active:scale-95 disabled:opacity-60"
          >
            Save Contact
          </button>
        </div>

        {statusMessage && (
          <p className="mt-2 text-center text-[11px] font-medium text-[#5B1B20]">
            {statusMessage}
          </p>
        )}
      </div>
    </div>
  );
}
