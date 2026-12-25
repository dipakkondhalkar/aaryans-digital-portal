const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function getAuthHeaders() {
  const token = localStorage.getItem("aaryans_admin_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function loginAdmin(username, password) {
  const res = await fetch(`${API_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Login failed");
  return data;
}

export async function sendAdminRecoveryOtp(pendingToken) {
  const res = await fetch(`${API_URL}/api/admin/send-recovery-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pendingToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to send recovery OTP");
  return data;
}

export async function verifyAdminOtp(pendingToken, otp, emailOtp = "") {
  const res = await fetch(`${API_URL}/api/admin/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pendingToken, otp, emailOtp }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "OTP verification failed");
  return data;
}

export async function updateAdminCredentials(
  username,
  password,
  recoveryEmail = undefined,
) {
  const payload = { username, password };
  if (recoveryEmail !== undefined) {
    payload.recoveryEmail = recoveryEmail;
  }

  const res = await fetch(`${API_URL}/api/admin/credentials`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update credentials");
  return data;
}

export async function fetchAllCards() {
  const res = await fetch(`${API_URL}/api/cards`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load cards");
  return data;
}

export async function createCardApi(card) {
  const res = await fetch(`${API_URL}/api/cards`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(card),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create card");
  return data;
}

export async function updateCardApi(id, card) {
  const res = await fetch(`${API_URL}/api/cards/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(card),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update card");
  return data;
}

export async function updateCardStatusApi(id, status) {
  const res = await fetch(`${API_URL}/api/cards/${id}/status`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update card status");
  return data;
}

export async function resendCardEmailApi(id) {
  const res = await fetch(
    `${API_URL}/api/cards/${encodeURIComponent(id)}/resend-email`,
    {
      method: "POST",
      headers: getAuthHeaders(),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Failed to resend email");
  return data;
}

export async function deleteCardApi(id) {
  const res = await fetch(`${API_URL}/api/cards/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete card");
  return data;
}

export async function submitPublicCard(card) {
  const res = await fetch(`${API_URL}/api/public/cards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to submit card");
  return data;
}

export async function fetchPublicCard(slugOrId) {
  const res = await fetch(
    `${API_URL}/api/public/cards/${encodeURIComponent(slugOrId)}`,
  );
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.message || "Failed to fetch public card");
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

/* =========================================================
   DEPARTMENTS API
   ========================================================= */

export async function fetchDepartments() {
  const res = await fetch(`${API_URL}/api/departments`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load departments");
  return Array.isArray(data) ? data : [];
}

export async function createDepartmentApi(name) {
  const res = await fetch(`${API_URL}/api/departments`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create department");
  return data;
}

export async function updateDepartmentApi(id, name) {
  const res = await fetch(`${API_URL}/api/departments/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update department");
  return data;
}

export async function deleteDepartmentApi(id) {
  const res = await fetch(`${API_URL}/api/departments/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete department");
  return data;
}

/* =========================================================
   VENTURES API
   ========================================================= */

export async function fetchVentures() {
  const res = await fetch(`${API_URL}/api/ventures`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load ventures");
  return Array.isArray(data) ? data : [];
}

export async function createVentureApi(name) {
  const res = await fetch(`${API_URL}/api/ventures`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create venture");
  return data;
}

export async function updateVentureApi(id, name) {
  const res = await fetch(`${API_URL}/api/ventures/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update venture");
  return data;
}

export async function deleteVentureApi(id) {
  const res = await fetch(`${API_URL}/api/ventures/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete venture");
  return data;
}
