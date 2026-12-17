import { useState } from "react";
import { Briefcase, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

export default function VenturesModal({
  ventures = [],
  onAdd,
  onRename,
  onDelete,
  onClose,
}) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setError("");
    try {
      await onAdd?.(trimmed);
      setNewName("");
    } catch (err) {
      setError(err?.message || "Failed to add venture.");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (venture) => {
    setError("");
    setEditingId(venture.id);
    setEditingName(venture.name);
  };

  const saveEdit = async (id) => {
    const trimmed = editingName.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setError("");
    try {
      await onRename?.(id, trimmed);
      setEditingId(null);
      setEditingName("");
    } catch (err) {
      setError(err?.message || "Failed to update venture.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || busy) return;
    const id = pendingDelete.id;

    setBusy(true);
    setError("");
    try {
      await onDelete?.(id);
      if (editingId === id) {
        setEditingId(null);
        setEditingName("");
      }
      setPendingDelete(null);
    } catch (err) {
      setError(err?.message || "Failed to delete venture.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ventures-modal-title"
        onClick={() => !busy && !pendingDelete && onClose?.()}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b bg-[#FAF7F4] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5B1B20] text-[#E2BA6E]">
                <Briefcase className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="ventures-modal-title"
                  className="text-lg font-extrabold text-[#321b1e]"
                >
                  Manage Ventures
                </h2>
                <p className="text-xs text-slate-500">
                  Add, rename, or remove ventures for internal and external
                  forms
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Close ventures modal"
              className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-200/70 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {/* Add New Venture */}
            <form onSubmit={handleAddSubmit} className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New venture name"
                disabled={busy}
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#5B1B20]"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B1B20] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#732328] disabled:opacity-60"
              >
                <Plus className="h-4 w-4 text-[#E2BA6E]" />
                <span>Add</span>
              </button>
            </form>

            {/* Existing Ventures List */}
            <div className="space-y-2">
              {ventures.map((venture, index) => {
                const ventureId = venture?.id ?? venture?.name ?? index;
                const ventureName =
                  typeof venture === "string" ? venture : venture?.name || "";
                const isEditing = editingId === ventureId;

                return (
                  <div
                    key={ventureId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        disabled={busy}
                        className="flex-1 rounded-lg border border-[#5B1B20] bg-white px-2.5 py-1.5 text-sm outline-none"
                      />
                    ) : (
                      <span className="text-sm font-semibold text-slate-800">
                        {ventureName}
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(ventureId)}
                            disabled={busy}
                            title="Save"
                            className="rounded-lg bg-emerald-600 p-1.5 text-white transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingName("");
                            }}
                            disabled={busy}
                            title="Cancel"
                            className="rounded-lg border bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              startEdit({ id: ventureId, name: ventureName })
                            }
                            disabled={busy}
                            title="Edit venture"
                            className="rounded-lg border border-amber-300/80 bg-amber-50 p-1.5 text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                id: ventureId,
                                name: ventureName,
                              })
                            }
                            disabled={busy}
                            title="Delete venture"
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {ventures.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">
                  No ventures added yet. Add one above.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDelete)}
        title="Delete Venture"
        message="Are you sure you want to delete this venture?"
        itemName={pendingDelete?.name || ""}
        confirmText="Delete Venture"
        loading={busy}
        onConfirm={handleConfirmDelete}
        onClose={() => !busy && setPendingDelete(null)}
      />
    </>
  );
}
