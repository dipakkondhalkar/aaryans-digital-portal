import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, Download, Share2, Link2, Check, Copy } from "lucide-react";

import aaryansLogo from "../assets/image.png";
import BusinessCard from "./BusinessCard";
import { getShortCardUrl } from "../utils/card";

/* =========================================================
   SENIOR-LEVEL VIEW CARD MODAL (DARK & SHARP BROWN QR)
   ========================================================= */

function createRandomNameCardUrl(card) {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://aaryans-digital-portal.vercel.app";

  const rawName = card?.fullName || card?.full_name || "";
  const nameSlug =
    String(rawName)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "") || String(card?.id || "card");

  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return `${origin}/card/${nameSlug}-${randomNum}`;
}

export default function ViewCardModal({ card, onClose }) {
  const qrRef = useRef(null);

  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [cardUrl, setCardUrl] = useState("");

  const isBusy = downloading || sharing;

  useEffect(() => {
    if (!card) {
      setCardUrl("");
      return;
    }

    const fallbackUrl = getShortCardUrl(card);
    const nextRandomUrl = createRandomNameCardUrl(card) || fallbackUrl;
    setCardUrl(nextRandomUrl);
    setCopied(false);
  }, [card]);

  useEffect(() => {
    if (!card) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isBusy) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [card, isBusy, onClose]);

  if (!card) return null;

  const memberName = card.fullName || card.full_name || "Business Card";
  const activeCardUrl = cardUrl || getShortCardUrl(card);

  const getSafeFileName = () => {
    return (
      memberName
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase() || "business-card"
    );
  };

  const imageToDataUrl = async (imageUrl) => {
    const response = await fetch(imageUrl);

    if (!response.ok) {
      throw new Error("Unable to load Aaryans logo.");
    }

    const blob = await response.blob();

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onloadend = () => {
        resolve(reader.result);
      };

      reader.onerror = reject;

      reader.readAsDataURL(blob);
    });
  };

  const createQRImage = async () => {
    const svg = qrRef.current?.querySelector("svg");

    if (!svg) {
      throw new Error("QR code not found.");
    }

    const clonedSvg = svg.cloneNode(true);
    const logoDataUrl = await imageToDataUrl(aaryansLogo);
    const imageElement = clonedSvg.querySelector("image");

    if (imageElement) {
      imageElement.setAttribute("href", logoDataUrl);
      imageElement.setAttributeNS(
        "http://www.w3.org/1999/xlink",
        "xlink:href",
        logoDataUrl,
      );
    }

    const originalViewBox = svg.getAttribute("viewBox");
    if (originalViewBox) {
      clonedSvg.setAttribute("viewBox", originalViewBox);
    }

    const finalSize = 1200;

    clonedSvg.setAttribute("width", finalSize);
    clonedSvg.setAttribute("height", finalSize);
    clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    const svgData = new XMLSerializer().serializeToString(clonedSvg);
    const svgBlob = new Blob([svgData], {
      type: "image/svg+xml;charset=utf-8",
    });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = finalSize;
      canvas.height = finalSize;

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Canvas is not supported.");
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, finalSize, finalSize);

      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, finalSize, finalSize);

      const pngBlob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/png", 1);
      });

      if (!pngBlob) {
        throw new Error("Unable to create QR image.");
      }

      return pngBlob;
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  const handleDownloadQR = async () => {
    if (downloading) return;

    try {
      setDownloading(true);
      const pngBlob = await createQRImage();
      const downloadUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `${getSafeFileName()}-qr.png`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1000);
    } catch (error) {
      console.error("QR download failed:", error);
      alert("Unable to download QR code.");
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    if (sharing) return;

    try {
      setSharing(true);
      const pngBlob = await createQRImage();
      const file = new File([pngBlob], `${getSafeFileName()}-qr.png`, {
        type: "image/png",
      });
      const shareMessage = `QR code for ${memberName} Digital Card.`;

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [file],
        })
      ) {
        await navigator.share({
          title: shareMessage,
          text: shareMessage,
          files: [file],
        });
        return;
      }

      const downloadUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `${getSafeFileName()}-qr.png`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1000);

      alert(
        "This browser cannot share image files. The QR image has been downloaded instead.",
      );
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }

      console.error("QR sharing failed:", error);
      alert("Unable to share QR code.");
    } finally {
      setSharing(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeCardUrl);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 1600);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-card-modal-title"
      onClick={() => {
        if (!isBusy) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[95vh] w-full max-w-[860px] flex-col overflow-hidden rounded-xl border border-[#4A2511]/30 bg-[#FAF7F4] shadow-2xl sm:rounded-2xl"
      >
        {/* Top Header */}
        <div className="relative shrink-0 border-b border-[#4A2511]/20 bg-white px-5 py-4 pr-14 sm:px-8 sm:py-5 sm:pr-16">
          <div className="flex flex-col items-center text-center">
            <h2
              id="view-card-modal-title"
              className="mt-1.5 text-lg font-extrabold tracking-tight text-[#2B1509] sm:text-2xl"
            >
              Digital Card Preview
            </h2>

            <p className="mt-0.5 max-w-md truncate text-xs text-slate-600 sm:text-sm">
              Previewing{" "}
              <span className="font-bold text-[#3D1E0E]">{memberName}</span> —
              scan or share the QR code below.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close modal"
            className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-[#4A2511]/25 bg-white text-[#4A2511] transition hover:border-[#4A2511] hover:bg-[#F7EFE8] active:scale-95 disabled:opacity-50 sm:right-5 sm:top-5 sm:h-10 sm:w-10"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        {/* Scrollable Two-Column Body */}
        <div className="flex-1 overflow-y-auto scrollbar-hide">
          <div className="mx-auto grid w-full max-w-[740px] grid-cols-1 items-center justify-items-center gap-5 px-3.5 py-5 sm:gap-6 sm:px-6 sm:py-7 md:grid-cols-[295px_340px] md:items-start md:justify-center md:gap-6">
            {/* Left Column: Live Card Preview */}
            <div className="flex w-full items-start justify-center">
              <div className="w-full max-w-[325px] rounded-2xl border border-[#4A2511]/15 bg-white shadow-md sm:max-w-[335px] md:max-w-[295px]">
                <BusinessCard card={card} />
              </div>
            </div>

            {/* Right Column: QR Code & Sharing Actions */}
            <div className="flex w-full items-start justify-center">
              <div className="w-full max-w-[335px] rounded-xl border border-[#4A2511]/25 bg-white p-4 shadow-sm sm:max-w-[350px] sm:rounded-2xl sm:p-5 md:max-w-[340px]">
                <div className="mb-3.5 text-center">
                  <h3 className="text-base font-extrabold tracking-tight text-[#2B1509] sm:text-lg">
                    Scan to View Card
                  </h3>
                  <p className="mx-auto mt-1 max-w-[280px] text-[11px] leading-relaxed text-slate-600 sm:text-xs">
                    Point any smartphone camera at the QR code to open the live
                    card.
                  </p>
                </div>

                {/* Sharp High-Contrast QR Frame */}
                <div className="mx-auto flex aspect-square w-full max-w-[224px] items-center justify-center rounded-xl border border-[#4A2511]/30 bg-[#F7EFE8] p-2.5 sm:max-w-[244px]">
                  <div
                    ref={qrRef}
                    className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-[#4A2511]/25 bg-white p-1.5"
                  >
                    <QRCodeSVG
                      value={activeCardUrl}
                      size={212}
                      level="Q"
                      includeMargin={true}
                      fgColor="#2B1509"
                      bgColor="#ffffff"
                      imageSettings={{
                        src: aaryansLogo,
                        width: 36,
                        height: 22,
                        excavate: true,
                      }}
                    />
                  </div>
                </div>

                {/* Helper Pill */}
                <div className="mx-auto mt-3 flex items-center justify-center rounded-lg border border-[#5C2E16]/25 bg-[#F7EFE8] px-3 py-1.5">
                  <p className="text-center text-[10px] font-bold text-[#4A2511] sm:text-[11px]">
                    Dark brown QR • Crisp scan &amp; 1200px PNG export
                  </p>
                </div>

                {/* Primary Actions: Download & Share */}
                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadQR}
                    disabled={downloading}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#4A2511] bg-[#4A2511] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#34190B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:py-3 sm:text-sm"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 text-[#E2BA6E] sm:h-4 sm:w-4" />
                    <span className="truncate">
                      {downloading ? "Downloading..." : "Download"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    disabled={sharing}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#5C2E16] bg-[#FAF4EE] px-3 py-2.5 text-xs font-bold text-[#4A2511] transition hover:bg-[#EFE2D5] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:py-3 sm:text-sm"
                  >
                    <Share2 className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                    <span className="truncate">
                      {sharing ? "Sharing..." : "Share"}
                    </span>
                  </button>
                </div>

                {/* Shareable Short Link */}
                <div className="mt-4 border-t border-[#4A2511]/15 pt-4">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C2E16]">
                      Short Card Link
                    </span>
                    {copied && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Copied to clipboard
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-[#4A2511]/25 bg-[#FAF7F4] p-1.5 pl-2.5 transition focus-within:border-[#4A2511] focus-within:bg-white">
                    <Link2 className="h-4 w-4 shrink-0 text-[#5C2E16]" />

                    <input
                      type="text"
                      value={activeCardUrl}
                      readOnly
                      title={activeCardUrl}
                      aria-label="Short card link"
                      className="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-[#2B1509] outline-none sm:text-xs"
                    />

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      title={copied ? "Copied" : "Copy card link"}
                      aria-label={copied ? "Copied" : "Copy card link"}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition active:scale-95 sm:h-9 sm:w-9 ${
                        copied
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-[#4A2511]/25 bg-white text-[#4A2511] hover:bg-[#F7EFE8]"
                      }`}
                    >
                      {copied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
