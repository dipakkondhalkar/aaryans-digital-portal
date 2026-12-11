import { useCallback, useEffect, useState } from "react";

import AdminHeader from "../components/AdminHeader";
import CardForm from "../components/CardForm";
import CardDatabase from "../components/CardDatabase";
import ViewCardModal from "../components/ViewCardModal";
import EditCardModal from "../components/EditCardModal";
import CredentialsModal from "../components/CredentialsModal";
import SuccessToast from "../components/SuccessToast";
import { PHONE_REGEX } from "../config";
import {
  fetchAllCards,
  createCardApi,
  updateCardApi,
  updateCardStatusApi,
  deleteCardApi,
  updateAdminCredentials,
} from "../lib/api";

const AUTO_SYNC_INTERVAL_MS = 12000;

export default function Dashboard({
  cards,
  setCards,
  loading,
  adminCreds,
  setAdminCreds,
  onLogout,
}) {
  const [viewCard, setViewCard] = useState(null);
  const [editingCard, setEditingCard] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [success, setSuccess] = useState("");

  const showSuccess = (message) => {
    setSuccess(message);
    setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  const syncCardsSilently = useCallback(async () => {
    if (isMutating || editingCard || showSettings) return;

    try {
      const latestCards = await fetchAllCards();
      if (Array.isArray(latestCards)) {
        setCards(latestCards);
      }
    } catch (err) {
      console.error("Background card sync failed:", err);
    }
  }, [isMutating, editingCard, showSettings, setCards]);

  useEffect(() => {
    syncCardsSilently();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        syncCardsSilently();
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        syncCardsSilently();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [syncCardsSilently]);

  const createCard = async (newCard) => {
    setIsMutating(true);
    try {
      const saved = await createCardApi(newCard);
      setCards((previous) => [saved || newCard, ...previous]);
      showSuccess("Form filled successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const saveEdit = async (updatedCard) => {
    if (!PHONE_REGEX.test(updatedCard.phone)) {
      showSuccess("Phone must contain 10 valid digits.");
      return;
    }

    setIsMutating(true);
    try {
      const saved = await updateCardApi(updatedCard.id, updatedCard);
      setCards((previous) =>
        previous.map((card) => (card.id === saved.id ? saved : card)),
      );
      setEditingCard(null);
      showSuccess("Card details updated successfully!");
    } catch (err) {
      showSuccess(err.message);
    } finally {
      setIsMutating(false);
    }
  };

  const handleStatusChange = async (cardId, nextStatus) => {
    setIsMutating(true);
    try {
      const updated = await updateCardStatusApi(cardId, nextStatus);
      setCards((previous) =>
        previous.map((card) =>
          card.id === cardId
            ? {
                ...(updated && typeof updated === "object" ? updated : card),
                status: nextStatus,
              }
            : card,
        ),
      );
      showSuccess(`Card marked as ${nextStatus}.`);
    } catch (err) {
      showSuccess(err.message);
    } finally {
      setIsMutating(false);
    }
  };

  const deleteCard = async (id) => {
    setIsMutating(true);
    try {
      await deleteCardApi(id);
      setCards((previous) => previous.filter((card) => card.id !== id));
      showSuccess("Card deleted successfully!");
    } catch (err) {
      showSuccess(err.message);
    } finally {
      setIsMutating(false);
    }
  };

  const saveCredentials = async (creds) => {
    setIsMutating(true);
    try {
      const updated = await updateAdminCredentials(
        creds.username,
        creds.password,
        creds.recoveryEmail,
      );
      setAdminCreds((previous) => ({
        ...previous,
        username: updated.username,
        recoveryEmail: updated.recoveryEmail ?? creds.recoveryEmail ?? "",
      }));
      setShowSettings(false);
      showSuccess("Admin credentials and recovery email updated!");
    } catch (err) {
      showSuccess(err.message);
    } finally {
      setIsMutating(false);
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
              onStatusChange={handleStatusChange}
            />
          )}
        </div>
      </div>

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
