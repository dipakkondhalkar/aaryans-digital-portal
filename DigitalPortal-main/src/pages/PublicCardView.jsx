import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, Share2 } from "lucide-react";

import BusinessCard from "../components/BusinessCard";
import { downloadVCard } from "../utils/card";
import { STORAGE_KEYS } from "../config";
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
  const r = Math.min(radius, width / 2, height / 2);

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

const drawText = (ctx, text, x, y, maxWidth, lineHeight) => {
  const words = String(text || "").split(" ");
  let line = "";
  const lines = [];

  for (let i = 0; i < words.length; i++) {
    const testLine = line.length > 0 ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && line.length > 0) {
      lines.push(line);
      line = words[i];
    } else {
      line = testLine;
    }
  }

  if (line) {
    lines.push(line);
  }

  lines.forEach((currentLine, index) => {
    ctx.fillText(currentLine, x, y + index * lineHeight);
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
        setCard(null);
        setStatusMessage("");

        const params = new URLSearchParams(window.location.search);
        const encodedData = params.get("data");

        if (encodedData) {
          try {
            const qrCard = JSON.parse(encodedData);

            if (qrCard) {
              const qrId = String(qrCard.id || "");
              const qrNameSlug = createNameSlug(
                qrCard.fullName || qrCard.full_name,
              );

              if (
                qrId === String(id) ||
                qrNameSlug === String(id).toLowerCase()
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

        try {
          const dbCard = await fetchPublicCard(id);
          if (!active) return;

          if (dbCard) {
            setCard(dbCard);
            setLoading(false);
            return;
          }
        } catch (apiError) {
          console.error("Backend card fetch error:", apiError);
        }

        try {
          const savedCards = localStorage.getItem(STORAGE_KEYS.cards);

          if (savedCards) {
            const localCards = JSON.parse(savedCards);

            if (Array.isArray(localCards)) {
              const requestedId = String(id || "").toLowerCase();

              const localCard = localCards.find((item) => {
                const originalId = String(item.id || "").toLowerCase();
                const nameSlug = createNameSlug(
                  item.fullName || item.full_name,
                );

                return originalId === requestedId || nameSlug === requestedId;
              });

              if (localCard) {
                if (active) {
                  setCard(localCard);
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
      fullName: sourceCard?.fullName || sourceCard?.full_name || "",
      title: sourceCard?.title || "",
      email: sourceCard?.email || "",
      phone: sourceCard?.phone || "",
      address: sourceCard?.address || "",
      bloodGroup: sourceCard?.bloodGroup || sourceCard?.blood_group || "",
      emergencyNumber:
        sourceCard?.emergencyNumber || sourceCard?.emergency_number || "",
    };
  };

  const getFileBaseName = (fields) => {
    const rawName = fields?.fullName || "business-card";
    return (
      String(rawName)
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "-") || "business-card"
    );
  };

  const createCardImage = async () => {
    const fields = getNormalizedFields(card);

    const width = 560;
    const height = 940;
    const scale = 2;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const drawWrappedAnywhere = (text, x, y, maxWidth, lineHeight) => {
      const raw = String(text || "").trim();
      if (!raw) return 0;

      const words = raw.split(/\s+/);
      const lines = [];
      let current = "";

      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          if (current) {
            lines.push(current);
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
                if (chunk) lines.push(chunk);
                chunk = ch;
              }
            }
            current = chunk;
          }
        }
      }

      if (current) lines.push(current);

      lines.forEach((line, idx) => {
        ctx.fillText(line, x, y + idx * lineHeight);
      });

      return lines.length;
    };

    ctx.save();
    roundedRect(ctx, 0, 0, width, height, 34);
    ctx.clip();

    // Base card background
    ctx.fillStyle = "#FAF8F5";
    ctx.fillRect(0, 0, width, height);

    // Top maroon brand block
    const maroonBottomY = 468;
    ctx.fillStyle = "#681F22";
    ctx.fillRect(0, 0, width, maroonBottomY);

    try {
      const logo = await loadImage(aaryansLogo);
      const maxLogoWidth = 230;
      const maxLogoHeight = 88;
      const ratio = Math.min(
        maxLogoWidth / logo.width,
        maxLogoHeight / logo.height,
        1,
      );

      const logoWidth = logo.width * ratio;
      const logoHeight = logo.height * ratio;

      ctx.drawImage(logo, (width - logoWidth) / 2, 42, logoWidth, logoHeight);
    } catch (logoError) {
      console.error("Canvas logo error:", logoError);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#E2BA6E";
    ctx.font = `700 20px ${CARD_FONT}`;
    ctx.fillText("Aaryans Group of Companies", width / 2, 162);

    // Top gold divider with small center diamond
    const topDividerY = 184;
    ctx.strokeStyle = "rgba(226, 186, 110, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 64, topDividerY);
    ctx.lineTo(width / 2 - 14, topDividerY);
    ctx.moveTo(width / 2 + 14, topDividerY);
    ctx.lineTo(width / 2 + 64, topDividerY);
    ctx.stroke();

    ctx.fillStyle = "#E2BA6E";
    ctx.save();
    ctx.translate(width / 2, topDividerY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();

    // White name & designation card
    ctx.shadowColor = "rgba(0,0,0,0.16)";
    ctx.shadowBlur = 16;

    roundedRect(ctx, 56, 206, width - 112, 224, 26);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    ctx.shadowColor = "transparent";

    ctx.fillStyle = "#681F22";
    ctx.font = `800 31px ${CARD_FONT}`;
    ctx.textAlign = "center";

    const nameCount = drawText(
      ctx,
      String(fields.fullName || "").toUpperCase(),
      width / 2,
      274,
      width - 150,
      36,
    );

    const nameBottomY = 274 + Math.max(1, nameCount - 1) * 36;

    // Small gold bar inside white box
    ctx.fillStyle = "#E2BA6E";
    roundedRect(ctx, width / 2 - 26, nameBottomY + 18, 52, 3, 1.5);
    ctx.fill();

    ctx.fillStyle = "#4A4A4A";
    ctx.font = `500 20px ${CARD_FONT}`;
    drawText(
      ctx,
      fields.title || "",
      width / 2,
      nameBottomY + 52,
      width - 150,
      25,
    );

    // LEFT COLUMN (3 ITEMS: EMAIL, PHONE, ADDRESS)
    const leftX = 36;
    const leftTextX = leftX + 46;
    const leftTextWidth = 192;
    let leftY = 524;

    const drawLeftRow = (iconType, text, isPhone = false) => {
      roundedRect(ctx, leftX, leftY - 16, 36, 36, 9);
      ctx.fillStyle = "#681F22";
      ctx.fill();

      drawVectorIcon(ctx, iconType, leftX + 18, leftY + 2, 16, "#F8F3EC");

      ctx.fillStyle = "#444444";
      ctx.font = isPhone ? `600 15.5px ${CARD_FONT}` : `500 15px ${CARD_FONT}`;
      ctx.textAlign = "left";

      const linesCount = drawWrappedAnywhere(
        text,
        leftTextX,
        leftY + 4,
        leftTextWidth,
        19,
      );

      leftY += Math.max(66, linesCount * 19 + 24);
    };

    if (fields.email) {
      drawLeftRow("mail", fields.email, false);
    }

    if (fields.phone) {
      drawLeftRow("phone", `+91 ${fields.phone}`, true);
    }

    if (fields.address) {
      drawLeftRow("pin", fields.address, false);
    }

    // CENTER VERTICAL DIVIDER
    const dividerX = 286;
    ctx.fillStyle = "#E6DDD2";
    ctx.fillRect(dividerX, 508, 1.5, 315);

    // RIGHT COLUMN (3 ITEMS: BLOOD, EMERGENCY, WEBSITE)
    const rightX = 304;
    const rightTextX = rightX + 44;
    const rightTextWidth = width - 32 - rightTextX;
    let rightY = 524;

    const drawRightLabeledRow = (iconType, label, value, boldValue = true) => {
      roundedRect(ctx, rightX, rightY - 15, 34, 34, 9);
      ctx.fillStyle = "#681F22";
      ctx.fill();

      drawVectorIcon(ctx, iconType, rightX + 17, rightY + 2, 15, "#F8F3EC");

      ctx.textAlign = "left";
      ctx.fillStyle = "#681F22";
      ctx.font = `700 11px ${CARD_FONT}`;
      ctx.fillText(label, rightTextX, rightY - 3);

      ctx.fillStyle = "#444444";
      ctx.font = boldValue
        ? `700 15.5px ${CARD_FONT}`
        : `500 14.5px ${CARD_FONT}`;
      const linesCount = drawWrappedAnywhere(
        value,
        rightTextX,
        rightY + 15,
        rightTextWidth,
        18,
      );

      rightY += Math.max(76, linesCount * 18 + 34);
    };

    if (fields.bloodGroup) {
      drawRightLabeledRow("blood", "BLOOD", fields.bloodGroup, true);
    }

    if (fields.emergencyNumber) {
      drawRightLabeledRow(
        "emergency",
        "EMERGENCY",
        `+91 ${fields.emergencyNumber}`,
        true,
      );
    }

    drawRightLabeledRow("globe", "WEBSITE", "www.aaryans.group", false);

    // Bottom horizontal rule with small gold diamond
    const bottomRuleY = 868;
    ctx.strokeStyle = "#DDD3C8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(42, bottomRuleY);
    ctx.lineTo(width / 2 - 14, bottomRuleY);
    ctx.moveTo(width / 2 + 14, bottomRuleY);
    ctx.lineTo(width - 42, bottomRuleY);
    ctx.stroke();

    ctx.fillStyle = "#E2BA6E";
    ctx.save();
    ctx.translate(width / 2, bottomRuleY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();

    // Footer brand strip
    const footerH = 38;
    ctx.fillStyle = "#681F22";
    ctx.fillRect(0, height - footerH, width, footerH);

    ctx.fillStyle = "#E2BA6E";
    ctx.font = `700 11px ${CARD_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "AARYANS GROUP OF COMPANIES",
      width / 2,
      height - footerH / 2 + 4,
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
    const shareText = `${fields.fullName || "Business Card"}${fields.title ? ` - ${fields.title}` : ""}`;
    const shareUrl = window.location.href;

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
        <div className="flex w-full max-w-[275px] justify-center sm:max-w-[330px]">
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
