import QRCode from "qrcode";

export async function downloadCardQrPng(
  cardSlugOrId,
  fileName = "card-qr.png",
) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("downloadCardQrPng can only run in a browser.");
  }

  const rawBase = import.meta.env.VITE_CLIENT_URL || window.location.origin;
  const baseUrl = String(rawBase)
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "");

  const cardUrl = `${baseUrl}/card/${encodeURIComponent(String(cardSlugOrId))}`;

  const dataUrl = await QRCode.toDataURL(cardUrl, {
    type: "image/png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
