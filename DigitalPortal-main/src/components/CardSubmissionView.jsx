import { useState } from "react";
import { downloadCardQrPng } from "../utils/qrDownload";

export function PublicCardForm() {
  const [submittedCard, setSubmittedCard] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const res = await fetch("/api/public/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const createdCard = await res.json();
    if (res.ok) {
      setSubmittedCard(createdCard);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit}>{/* your inputs */}</form>

      {submittedCard && (
        <button
          type="button"
          onClick={() =>
            downloadCardQrPng(
              submittedCard.id,
              `${submittedCard.fullName || "digital-card"}-qr.png`,
            )
          }
        >
          Download QR Code
        </button>
      )}
    </>
  );
}
