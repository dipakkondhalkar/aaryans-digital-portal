import { useCallback, useEffect, useRef, useState } from "react";

import AdminHeader from "../components/AdminHeader";
import CardForm from "../components/CardForm";
import CardDatabase from "../components/CardDatabase";
import ViewCardModal from "../components/ViewCardModal";
import EditCardModal from "../components/EditCardModal";
import CredentialsModal from "../components/CredentialsModal";
import DepartmentsModal from "../components/DepartmentsModal";
import VenturesModal from "../components/VenturesModal";
import SuccessToast from "../components/SuccessToast";
import { PHONE_REGEX } from "../config";
import {
  fetchAllCards,
  createCardApi,
  updateCardApi,
  updateCardStatusApi,
  resendCardEmailApi,
  deleteCardApi,
  updateAdminCredentials,
  fetchDepartments,
  createDepartmentApi,
  updateDepartmentApi,
  deleteDepartmentApi,
  fetchVentures,
  createVentureApi,
  updateVentureApi,
  deleteVentureApi,
} from "../lib/api";

const AUTO_SYNC_INTERVAL_MS = 12000;
const SECRET_CODE_STORAGE_PREFIX = "digital_portal_secret_code_";

function sanitizeDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function getSecretCodeStorageKey(cardOrId) {
  const rawId =
    typeof cardOrId === "object" && cardOrId !== null
      ? (cardOrId.id ?? cardOrId._id)
      : cardOrId;
  if (rawId === undefined || rawId === null || String(rawId).trim() === "") {
    return null;
  }
  return `${SECRET_CODE_STORAGE_PREFIX}${String(rawId).trim()}`;
}

function readCachedSecretCode(cardOrId) {
  const key = getSecretCodeStorageKey(cardOrId);
  if (!key) return "";
  try {
    return sanitizeDigits(window.localStorage.getItem(key) || "");
  } catch {
    return "";
  }
}

function writeCachedSecretCode(cardOrId, digits) {
  const key = getSecretCodeStorageKey(cardOrId);
  const cleanDigits = sanitizeDigits(digits);
  if (!key || !cleanDigits) return;
  try {
    window.localStorage.setItem(key, cleanDigits);
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

function extractSecretCode(card, fallbackDigits = "") {
  const fallback = sanitizeDigits(fallbackDigits);
  if (fallback) return fallback;

  const cached = readCachedSecretCode(card);
  if (cached) return cached;

  const raw =
    card?.secretCode ??
    card?.secret_code ??
    card?.secretcode ??
    card?.code ??
    "";
  const trimmed = String(raw ?? "").trim();
  if (/^[0-9a-f]{64}$/i.test(trimmed)) {
    return "";
  }
  return sanitizeDigits(raw);
}

function withDisplaySecretCode(card, fallbackDigits = "") {
  if (!card || typeof card !== "object") return card;
  const resolvedCode = extractSecretCode(card, fallbackDigits);
  return {
    ...card,
    secretCode: resolvedCode,
    secret_code: resolvedCode,
  };
}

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
  const [showDepartments, setShowDepartments] = useState(false);
  const [showVentures, setShowVentures] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [ventures, setVentures] = useState([]);
  const [isMutating, setIsMutating] = useState(false);
  const [resendingId, setResendingId] = useState("");
  const [success, setSuccess] = useState("");
  const toastTimerRef = useRef(null);

  const showSuccess = useCallback((message) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setSuccess(message);
    toastTimerRef.current = window.setTimeout(() => {
      setSuccess("");
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const list = await fetchDepartments();
      if (Array.isArray(list)) {
        setDepartments(list);
      }
    } catch (err) {
      console.error("Failed to load departments:", err);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const loadVentures = useCallback(async () => {
    try {
      const list = await fetchVentures();
      if (Array.isArray(list)) {
        setVentures(list);
      }
    } catch (err) {
      console.error("Failed to load ventures:", err);
    }
  }, []);

  useEffect(() => {
    loadVentures();
  }, [loadVentures]);

  const syncCardsSilently = useCallback(async () => {
    if (
      isMutating ||
      resendingId ||
      editingCard ||
      showSettings ||
      showDepartments ||
      showVentures
    ) {
      return;
    }

    try {
      const latestCards = await fetchAllCards();
      if (Array.isArray(latestCards)) {
        setCards(latestCards.map((item) => withDisplaySecretCode(item)));
      }
    } catch (err) {
      console.error("Background card sync failed:", err);
    }
  }, [
    isMutating,
    resendingId,
    editingCard,
    showSettings,
    showDepartments,
    showVentures,
    setCards,
  ]);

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
      const enteredSecretCode = sanitizeDigits(
        newCard?.secretCode ?? newCard?.secret_code ?? "",
      );
      const saved = await createCardApi(newCard);
      const baseCard = saved && typeof saved === "object" ? saved : newCard;
      const targetId = baseCard?.id ?? newCard?.id;

      if (enteredSecretCode && targetId) {
        writeCachedSecretCode(targetId, enteredSecretCode);
      }

      const displayCard = withDisplaySecretCode(baseCard, enteredSecretCode);
      setCards((previous) => [displayCard, ...previous]);
      showSuccess("Form filled successfully!");
      return displayCard;
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const saveEdit = async (updatedCard) => {
    if (!PHONE_REGEX.test(updatedCard.phone)) {
      const message = "Phone must contain 10 valid digits.";
      showSuccess(message);
      throw new Error(message);
    }

    setIsMutating(true);
    try {
      const targetId = updatedCard.id ?? editingCard?.id;
      const enteredSecretCode = sanitizeDigits(
        updatedCard?.secretCode ?? updatedCard?.secret_code ?? "",
      );
      const response = await updateCardApi(targetId, updatedCard);
      const rawSaved = response?.card ?? response ?? {};
      const resolvedId = rawSaved.id ?? targetId;
      const resolvedSecretCode = extractSecretCode(rawSaved, enteredSecretCode);

      if (enteredSecretCode && resolvedId) {
        writeCachedSecretCode(resolvedId, enteredSecretCode);
      }

      const mergedSaved = {
        ...updatedCard,
        ...rawSaved,
        id: resolvedId,
        secretCode: resolvedSecretCode,
        secret_code: resolvedSecretCode,
      };

      setCards((previous) =>
        previous.map((card) =>
          String(card.id) === String(mergedSaved.id)
            ? withDisplaySecretCode(
                { ...card, ...mergedSaved },
                resolvedSecretCode,
              )
            : card,
        ),
      );
      setEditingCard(null);
      showSuccess("Card details updated successfully!");
      return mergedSaved;
    } catch (err) {
      showSuccess(err.message);
      throw err;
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
            ? withDisplaySecretCode({
                ...(updated && typeof updated === "object" ? updated : card),
                status: nextStatus,
              })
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

  const handleResendEmail = async (card) => {
    const email = String(card?.email || "").trim();
    if (!email) {
      const message = "No email saved for this card.";
      showSuccess(message);
      throw new Error(message);
    }

    const lookupId = String(
      card?.id ?? card?.publicSlug ?? card?.public_slug ?? "",
    ).trim();
    if (!lookupId || resendingId === lookupId) {
      return;
    }

    setResendingId(lookupId);
    try {
      return await resendCardEmailApi(lookupId);
    } finally {
      setResendingId("");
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
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleAddDepartment = async (name) => {
    setIsMutating(true);
    try {
      await createDepartmentApi(name);
      await loadDepartments();
      showSuccess("Department added successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleRenameDepartment = async (id, name) => {
    setIsMutating(true);
    try {
      const result = await updateDepartmentApi(id, name);
      await loadDepartments();
      if (result?.previousName) {
        setCards((previous) =>
          previous.map((card) => {
            const currentDept = String(
              card.department || card.dep || "",
            ).trim();
            if (
              currentDept.toLowerCase() ===
              String(result.previousName).toLowerCase()
            ) {
              return { ...card, department: name, dep: name };
            }
            return card;
          }),
        );
      }
      showSuccess("Department updated successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteDepartment = async (id) => {
    setIsMutating(true);
    try {
      await deleteDepartmentApi(id);
      await loadDepartments();
      showSuccess("Department deleted successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleAddVenture = async (name) => {
    setIsMutating(true);
    try {
      await createVentureApi(name);
      await loadVentures();
      showSuccess("Venture added successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleRenameVenture = async (id, name) => {
    setIsMutating(true);
    try {
      const result = await updateVentureApi(id, name);
      await loadVentures();
      if (result?.previousName) {
        setCards((previous) =>
          previous.map((card) => {
            const currentVenture = String(
              card.venture || card.ventureName || "",
            ).trim();
            if (
              currentVenture.toLowerCase() ===
              String(result.previousName).toLowerCase()
            ) {
              return { ...card, venture: name, ventureName: name };
            }
            return card;
          }),
        );
      }
      showSuccess("Venture updated successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteVenture = async (id) => {
    setIsMutating(true);
    try {
      await deleteVentureApi(id);
      await loadVentures();
      showSuccess("Venture deleted successfully!");
    } catch (err) {
      showSuccess(err.message);
      throw err;
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <SuccessToast message={success} onClose={() => setSuccess("")} />

      <AdminHeader
        onOpenDepartments={() => setShowDepartments(true)}
        onOpenVentures={() => setShowVentures(true)}
        onOpenCredentials={() => setShowSettings(true)}
        onLogout={onLogout}
      />

      <div className="mx-auto grid max-w-[1600px] items-start gap-8 p-4 md:p-8 lg:grid-cols-2">
        <div className="mx-auto w-full max-w-xl">
          <CardForm
            departments={departments}
            ventures={ventures}
            onCreate={createCard}
          />
        </div>

        <div className="w-full max-w-6xl min-w-0">
          {loading ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
              Loading records from SQL database...
            </div>
          ) : (
            <CardDatabase
              cards={cards}
              onView={setViewCard}
              onEdit={setEditingCard}
              onDelete={deleteCard}
              onStatusChange={handleStatusChange}
              onResendEmail={handleResendEmail}
              resendingId={resendingId}
            />
          )}
        </div>
      </div>

      <ViewCardModal card={viewCard} onClose={() => setViewCard(null)} />

      {editingCard && (
        <EditCardModal
          key={editingCard.id}
          card={editingCard}
          departments={departments}
          ventures={ventures}
          onSave={saveEdit}
          onClose={() => setEditingCard(null)}
        />
      )}

      {showDepartments && (
        <DepartmentsModal
          departments={departments}
          onAdd={handleAddDepartment}
          onRename={handleRenameDepartment}
          onDelete={handleDeleteDepartment}
          onClose={() => setShowDepartments(false)}
        />
      )}

      {showVentures && (
        <VenturesModal
          ventures={ventures}
          onAdd={handleAddVenture}
          onRename={handleRenameVenture}
          onDelete={handleDeleteVenture}
          onClose={() => setShowVentures(false)}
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
