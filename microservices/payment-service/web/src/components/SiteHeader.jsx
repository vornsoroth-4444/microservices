import { useState } from "react";
import { apiRequest } from "../lib/api";

export default function SiteHeader({ bagCount, customer, onLogout }) {
  return (
    <>
      <div className="flex h-[34px] items-center justify-center gap-5 bg-olive px-3 text-[10px] tracking-wide text-[#f8f7f2] max-sm:gap-2 max-sm:text-[8px]">
        <span>Thoughtful goods for everyday adventures</span>
        <a className="text-[#d8c7a3] no-underline" href="#shop">
          Explore the collection ↗
        </a>
      </div>
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-line bg-canvas/95 px-[max(calc((100vw-1240px)/2),5.2vw)] backdrop-blur max-sm:h-[62px] max-sm:px-4">
        <a
          className="flex items-center gap-2 font-[Manrope] text-[19px] font-bold tracking-[-.065em] text-ink no-underline"
          href="#top"
          aria-label="Fieldnotes home"
        >
          <span className="grid size-[30px] place-items-center rounded-full bg-olive font-display text-lg italic text-[#f4f0e6]">
            f.
          </span>
          <span>
            fieldnotes
            <span className="ml-0.5 align-top font-sans text-[8px] font-medium tracking-normal">
              ®
            </span>
          </span>
        </a>
        <nav className="flex gap-8 text-[11px] text-[#66685f] max-sm:hidden">
          <a className="hover:text-olive" href="#shop">
            Shop
          </a>
          <a className="hover:text-olive" href="#story">
            Our approach
          </a>
          <a className="hover:text-olive" href="#footer">
            Journal
          </a>
        </nav>
        <div className="flex items-center gap-5 text-[11px]">
          {customer && <RecentPayments />}
          {customer ? (
            <button onClick={onLogout} className="text-olive hover:underline">
              <span className="max-sm:hidden">{customer.username} &middot; </span>Sign out
            </button>
          ) : <a className="font-semibold" href="#bag">Sign in</a>}
          <a
            href="#bag"
            className="flex items-center gap-2 text-ink no-underline"
          >
            Bag{" "}
            <span className="grid min-w-[21px] place-items-center rounded-full bg-[#e8e6dd] px-1 py-1 text-[10px] text-[#55584f]">
              {bagCount}
            </span>
          </a>
        </div>
      </header>
    </>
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
