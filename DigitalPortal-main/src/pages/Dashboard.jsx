import { useState } from "react";

import AdminHeader from "../components/AdminHeader";
import CardForm from "../components/CardForm";
import CardDatabase from "../components/CardDatabase";
import QRModal from "../components/QRModal";
import ViewCardModal from "../components/ViewCardModal";
import EditCardModal from "../components/EditCardModal";
import CredentialsModal from "../components/CredentialsModal";
import SuccessToast from "../components/SuccessToast";
import { PHONE_REGEX } from "../config";
import {
  createCardApi,
  updateCardApi,
  deleteCardApi,
  updateAdminCredentials,
} from "../lib/api";

export default function Dashboard({
  cards,
  setCards,
  loading,
  adminCreds,
  setAdminCreds,
  onLogout,
}) {
  const [generatedCard, setGeneratedCard] = useState(null);
  const [viewCard, setViewCard] = useState(null);
  const [editingCard, setEditingCard] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [success, setSuccess] = useState("");

  const showSuccess = (message) => {
    setSuccess(message);
    setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  const createCard = async (newCard) => {
    try {
      const saved = await createCardApi(newCard);
      setCards((previous) => [saved, ...previous]);
      setGeneratedCard(saved);
    } catch (err) {
      showSuccess(err.message);
    }
  };

  const saveEdit = async (updatedCard) => {
    if (!PHONE_REGEX.test(updatedCard.phone)) {
      showSuccess("Phone must contain 10 valid digits.");
      return;
    }

    try {
      const saved = await updateCardApi(updatedCard.id, updatedCard);
      setCards((previous) =>
        previous.map((card) => (card.id === saved.id ? saved : card)),
      );
      setEditingCard(null);
      showSuccess("Card details updated successfully!");
    } catch (err) {
      showSuccess(err.message);
    }
  };

  const deleteCard = async (id) => {
    try {
      await deleteCardApi(id);
      setCards((previous) => previous.filter((card) => card.id !== id));
      showSuccess("Card deleted successfully!");
    } catch (err) {
      showSuccess(err.message);
    }
  };

  const saveCredentials = async (creds) => {
    try {
      const updated = await updateAdminCredentials(
        creds.username,
        creds.password,
      );
      setAdminCreds({ username: updated.username });
      setShowSettings(false);
      showSuccess("Admin credentials updated successfully!");
    } catch (err) {
      showSuccess(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <SuccessToast message={success} onClose={() => setSuccess("")} />

      <AdminHeader
        onOpenCredentials={() => setShowSettings(true)}
        onLogout={onLogout}
      />

      <div className="max-w-[1600px] mx-auto p-4 md:p-8 grid lg:grid-cols-2 gap-8 items-start">
        <div className="max-w-xl w-full mx-auto">
          <CardForm onCreate={createCard} />
        </div>

        <div className="max-w-6xl w-full min-w-0">
          {loading ? (
            <div className="bg-white p-8 rounded-2xl border shadow-sm text-center text-sm text-slate-500">
              Loading records from SQL database...
            </div>
          ) : (
            <CardDatabase
              cards={cards}
              onView={setViewCard}
              onEdit={setEditingCard}
              onDelete={deleteCard}
            />
          )}
        </div>
      </div>

      <QRModal card={generatedCard} onClose={() => setGeneratedCard(null)} />
      <ViewCardModal card={viewCard} onClose={() => setViewCard(null)} />

      {editingCard && (
        <EditCardModal
          key={editingCard.id}
          card={editingCard}
          onSave={saveEdit}
          onClose={() => setEditingCard(null)}
        />
      )}

      {showSettings && (
        <CredentialsModal
          adminCreds={adminCreds}
          onSave={saveCredentials}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
