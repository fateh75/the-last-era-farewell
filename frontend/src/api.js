const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export function getStoredToken() {
  return sessionStorage.getItem("tle_organizer_token") || "";
}

export function setStoredToken(token) {
  if (token) {
    sessionStorage.setItem("tle_organizer_token", token);
  } else {
    sessionStorage.removeItem("tle_organizer_token");
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || "Request failed");
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (pin) => request("/api/auth/login", { method: "POST", body: JSON.stringify({ pin }) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  listPasses: () => request("/api/passes"),
  createPass: (name, purchaseDate) =>
    request("/api/passes", {
      method: "POST",
      body: JSON.stringify({ name, purchase_date: purchaseDate }),
    }),
  revokePass: (serial) => request(`/api/passes/${encodeURIComponent(serial)}/revoke`, { method: "POST" }),
  scanPass: (code) => request("/api/scan", { method: "POST", body: JSON.stringify({ code }) }),
};
