import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import Brand from "./Brand";
import LoginPage from "./LoginPage";

export default function Session({ children }) {
  const [customer, setCustomer] = useState(null);
  const [checking, setChecking] = useState(() =>
    !!sessionStorage.getItem("accessToken") || new URLSearchParams(window.location.search).has("token"),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    function expired() {
      setCustomer(null);
      setError("Your session has expired. Please sign in again.");
    }
    window.addEventListener("session-ended", expired);
    const params = new URLSearchParams(window.location.search);
    const socialToken = params.get("token");
    if (socialToken) {
      sessionStorage.setItem("accessToken", socialToken);
      params.delete("token");
      params.delete("social");
      const query = params.toString();
      history.replaceState(null, "", location.pathname + (query ? `?${query}` : "") + location.hash);
    }
    if (sessionStorage.getItem("accessToken")) {
      apiRequest("/api/customers/me")
        .then(profile => { if (mounted) setCustomer(profile); })
        .catch(cause => { if (mounted) setError(cause.message); })
        .finally(() => { if (mounted) setChecking(false); });
    }
    return () => {
      mounted = false;
      window.removeEventListener("session-ended", expired);
    };
  }, []);

  useEffect(() => {
    if (!customer) document.title = "Sign in | Fieldnotes";
    window.scrollTo(0, 0);
  }, [customer]);

  async function login(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const username = form.get("username").trim();
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/auth/login", { username, password: form.get("password") });
      sessionStorage.setItem("accessToken", response.accessToken);
      const profile = await apiRequest("/api/customers/me");
      if (form.has("remember")) localStorage.setItem("fieldnotes.username", username);
      else localStorage.removeItem("fieldnotes.username");
      if (profile.isAdmin && !location.search && !location.hash) history.replaceState(null, "", "/#admin");
      setCustomer(profile);
    } catch (cause) {
      sessionStorage.removeItem("accessToken");
      setError(cause instanceof TypeError ? "Could not reach the store. Please try again." : cause.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("accessToken");
    history.replaceState(null, "", "/");
    setError("");
    setCustomer(null);
  }

  if (checking) return <main className="session-check" role="status"><Brand />Checking your session…</main>;
  if (!customer) return <LoginPage busy={busy} error={error} onLogin={login} />;
  return children(customer, logout);
}
