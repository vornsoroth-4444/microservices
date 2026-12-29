import { useState } from "react";
import Brand from "./Brand";

export default function LoginPage({ busy, error, onLogin }) {
  const [show, setShow] = useState(false);
  const [savedName] = useState(() => localStorage.getItem("fieldnotes.username") || "");

  return (
    <main className="entry">
      <div className="entry-photo">
        <div>
          <span className="eyebrow">The everyday collection</span>
          <p>Made for the<br /><em>way you wander.</em></p>
        </div>
      </div>
      <section className="entry-body" aria-labelledby="welcome">
        <div className="entry-content">
          <Brand />
          <h1 id="welcome">Welcome back<span>.</span></h1>
          <p>Sign in to shop and view your orders.</p>
          <form onSubmit={onLogin} aria-busy={busy}>
            <label htmlFor="username">Username or email</label>
            <div className="credential">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7.5" r="4" /><path d="M4.5 21v-1a7.5 6 0 0 1 15 0v1" />
              </svg>
              <input id="username" name="username" required autoComplete="username" autoCapitalize="none"
                defaultValue={savedName} placeholder="Enter your username or email" readOnly={busy} />
            </div>
            <label htmlFor="password">Password</label>
            <div className="credential">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4.5" y="10" width="15" height="11" rx="2" />
                <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14.5v2" />
              </svg>
              <input id="password" name="password" type={show ? "text" : "password"} required
                autoComplete="current-password" placeholder="Enter your password" readOnly={busy} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {show && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
            <label className="remember">
              <input type="checkbox" name="remember" defaultChecked={!!savedName} disabled={busy} />
              Remember my username
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="enter-shop" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>
            </button>
          </form>
        </div>
        <small>© {new Date().getFullYear()} Fieldnotes Supply Co.</small>
      </section>
    </main>
  );
}
