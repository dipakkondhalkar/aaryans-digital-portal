import { useEffect, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import AdminPage from "./pages/AdminPage";
import PublicFormPage from "./pages/PublicFormPage";
import PublicCardView from "./pages/PublicCardView";
import OtherInformationPage from "./pages/OtherInformationPage";
import { STORAGE_KEYS } from "./config";
import { readJSON, writeJSON } from "./utils/storage";

/* =========================================================
   APP  (state + routes only)
   ========================================================= */

export default function App() {
  const [cards, setCards] = useState(() => readJSON(STORAGE_KEYS.cards, []));

  const [adminCreds, setAdminCreds] = useState(() =>
    readJSON(STORAGE_KEYS.adminCreds, null),
  );

  useEffect(() => {
    writeJSON(STORAGE_KEYS.cards, cards);
  }, [cards]);

  useEffect(() => {
    if (adminCreds) {
      writeJSON(STORAGE_KEYS.adminCreds, adminCreds);
    }
  }, [adminCreds]);

  return (
    <Router>
      <div className="min-h-screen bg-slate-100">
        <Routes>
          {/* PUBLIC FORM-ONLY PAGE (shareable at /form) */}
          <Route
            path="/form"
            element={<PublicFormPage cards={cards} setCards={setCards} />}
          />

          {/* OTHER INFORMATION FORM PAGE (unique token URL + legacy query fallback) */}
          <Route
            path="/otherInformation/:cardCode"
            element={<OtherInformationPage cards={cards} />}
          />
          <Route
            path="/otherInformation"
            element={<OtherInformationPage cards={cards} />}
          />
          {/* ADMIN LOGIN -> FORM + DATABASE */}
          <Route
            path="/"
            element={
              <AdminPage
                cards={cards}
                setCards={setCards}
                adminCreds={adminCreds}
                setAdminCreds={setAdminCreds}
              />
            }
          />
          <Route
            path="/admin"
            element={
              <AdminPage
                cards={cards}
                setCards={setCards}
                adminCreds={adminCreds}
                setAdminCreds={setAdminCreds}
              />
            }
          />

          {/* QR CARD PAGE (public, opened by scanning the QR) */}
          <Route path="/card/:id" element={<PublicCardView />} />

          {/* ANY UNKNOWN URL GOES TO HOME */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}
