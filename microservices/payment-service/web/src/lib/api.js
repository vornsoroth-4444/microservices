const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function apiRequest(path, body) {
  const token = sessionStorage.getItem("accessToken");
  const response = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token && path !== "/api/auth/login" ? { Authorization: "Bearer " + token } : {}),
    },
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (response.status === 401 && token && path !== "/api/auth/login") {
    sessionStorage.removeItem("accessToken");
    window.dispatchEvent(new Event("session-ended"));
  }
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((e) => e.msg).join(". ")
      : data.detail;
    throw new Error(detail || "Request failed");
  }
  return data;
}
