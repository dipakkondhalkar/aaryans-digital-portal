import { useEffect, useState } from "react";

import AdminLogin from "./AdminLogin";
import Dashboard from "./Dashboard";
import { fetchAllCards } from "../lib/api";

export default function AdminPage() {
  const [token, setToken] = useState(() =>
    localStorage.getItem("aaryans_admin_token"),
  );
  const [adminUser, setAdminUser] = useState({ username: "admin" });
  const [cards, setCards] = useState([]);
  const [loadingCards, setLoadingCards] = useState(false);

  const logout = () => {
    localStorage.removeItem("aaryans_admin_token");
    setToken(null);
    setCards([]);
  };

  useEffect(() => {
    if (!token) return;

    let active = true;
    setLoadingCards(true);

    fetchAllCards()
      .then((data) => {
        if (active) setCards(data);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setLoadingCards(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleLoginSuccess = (admin) => {
    setAdminUser(admin);
    setToken(localStorage.getItem("aaryans_admin_token"));
  };

  if (!token) {
    return <AdminLogin onLogin={handleLoginSuccess} />;
  }

  return (
    <Dashboard
      cards={cards}
      setCards={setCards}
      loading={loadingCards}
      adminCreds={adminUser}
      setAdminCreds={setAdminUser}
      onLogout={logout}
    />
  );
}
