import { useState } from "react";
import { apiRequest } from "../lib/api";
import Brand from "./Brand";

export default function SiteHeader({ bagCount, customer, onLogout, order }) {
  return (
    <header className="store-header">
      <nav aria-label="Shop">
        <a href={order ? "/" : "#shop"} aria-label="Fieldnotes shop"><Brand /></a>
        {customer.isAdmin && <a className="admin-link" href="#admin">Manage products</a>}
        <RecentPayments />
        {order ? <a href="/">Shop</a> : <a href="#bag" className="bag-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h16l2 15H2zM8 10V6a4 4 0 0 1 8 0v4"/>
          </svg>
          Bag <span>{bagCount}</span>
        </a>}
        <button onClick={onLogout}>
          <span className="max-sm:hidden">{customer.givenName || customer.username} &middot; </span>Sign out
        </button>
      </nav>
    </header>
  );
}

function RecentPayments() {
  const [payments, setPayments] = useState(null);
  const [error, setError] = useState("");

  async function load(event) {
    if (!event.currentTarget.open) return;
    setError("");
    setPayments(null);
    try {
      setPayments(await apiRequest("/api/payments"));
    } catch (cause) {
      setError(cause.message);
    }
  }

  return (
    <details className="relative" onToggle={load}>
      <summary className="cursor-pointer list-none font-semibold">Payments</summary>
      <div className="absolute top-8 right-0 max-h-72 w-64 overflow-y-auto border border-line bg-paper p-4 shadow-md max-sm:fixed max-sm:top-24 max-sm:right-4">
        <strong>Recent payments</strong>
        {error ? <p role="alert">{error}</p> : !payments ? <p>Loading...</p> :
          !payments.length ? <p>No payments yet.</p> : payments.map(p => (
            <a key={p.id} href={"/?payment_id=" + p.id} className="mt-3 block border-t border-line pt-2 hover:underline">
              <span className="float-right font-semibold">{p.currency} {Number(p.amount).toFixed(2)}</span>
              Order {p.order_id.slice(0, 8).toUpperCase()}
              <span className="mt-1 block uppercase">{p.method} &middot; {p.status}</span>
            </a>
          ))}
      </div>
    </details>
  );
}
