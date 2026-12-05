import { useState } from "react";
import { User, Lock, KeyRound, ShieldAlert } from "lucide-react";

import aaryansLogo from "../assets/image.png";
import { loginAdmin } from "../lib/api";

export default function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoading(true);

    try {
      const { token, admin } = await loginAdmin(username, password);
      localStorage.setItem("aaryans_admin_token", token);
      onLogin(admin);
    } catch (err) {
      setLoginError(err.message || "Invalid username or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl">
        <div className="flex justify-center mb-5">
          <img src={aaryansLogo} alt="Aaryans" className="h-14" />
        </div>

        <div className="w-14 h-14 bg-[#5B1B20]/10 text-[#5B1B20] rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Lock className="w-7 h-7" />
        </div>

        <h2 className="text-xl font-bold text-center">Admin Authentication</h2>

        {loginError && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-xs flex gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {loginError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div className="relative">
            <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full pl-10 pr-3 py-3 border rounded-xl text-sm"
            />
          </div>

          <div className="relative">
            <KeyRound className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full pl-10 pr-3 py-3 border rounded-xl text-sm"
            />
          </div>

          <button
            disabled={loading}
            className="w-full bg-[#5B1B20] text-white py-3 rounded-xl font-bold text-sm disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Login to Admin Panel"}
          </button>
        </form>
      </div>
    </div>
  );
}
