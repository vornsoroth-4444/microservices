export const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function apiRequest(path, body, method = body ? "POST" : "GET") {
  const multipart = body instanceof FormData;
  const token = sessionStorage.getItem("accessToken");
  const response = await fetch(API + path, {
    method,
    headers: {
      ...(multipart ? {} : { "Content-Type": "application/json" }),
      ...(token && path !== "/api/auth/login" ? { Authorization: "Bearer " + token } : {}),
    },
    cache: "no-store",
    body: multipart ? body : body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401 && token && token === sessionStorage.getItem("accessToken") && path !== "/api/auth/login") {
    sessionStorage.removeItem("accessToken");
    window.dispatchEvent(new Event("session-ended"));
  }
  const data = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((e) => e.msg).join(". ")
      : data.detail;
    throw new Error(detail || "Request failed");
  }
  return data;
}
