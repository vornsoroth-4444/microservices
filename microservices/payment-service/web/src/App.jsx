import { useEffect, useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import CartPanel from "./components/CartPanel";
import Hero from "./components/Hero";
import ProductCard from "./components/ProductCard";
import PromiseStrip from "./components/PromiseStrip";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import { apiRequest } from "./lib/api";

export default function App() {
  const [products, setProducts] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [cart, setCart] = useState([]);
  const [method, setMethod] = useState("bakong");
  const [mode, setMode] = useState("elements");
  const [payment, setPayment] = useState(null);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(true);
  const active = payment?.payment;
  const cartLines = order
    ? order.items.map(item => ({ ...item, price: Number(item.price), color: products.find(p => p.id === item.id)?.color }))
    : products.map(p => ({ ...p, quantity: cart.filter(id => id === p.id).length })).filter(p => p.quantity);
  const total = order ? Number(order.total_amount)
    : cartLines.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
  const stripePromise = useMemo(() => payment?.publishable_key
    ? loadStripe(payment.publishable_key) : null, [payment?.publishable_key]);

  useEffect(() => {
    const signOut = () => {
      setCustomer(null);
      setOrder(null);
      setPayment(null);
      setCart([]);
    };
    window.addEventListener("session-ended", signOut);
    async function load() {
      const list = await apiRequest("/api/products");
      setProducts(list.map(p => ({ ...p, price: Number(p.price) })));
      if (sessionStorage.getItem("accessToken")) await restore();
    }
    load().catch(e => setError(e.message)).finally(() => setBusy(false));
    return () => window.removeEventListener("session-ended", signOut);
  }, []);

  async function restore() {
    const profile = await apiRequest("/api/customers/me");
    setCustomer(profile);
    const params = new URLSearchParams(location.search);
    const id = params.get("payment_id");
    const result = id ? await apiRequest("/api/payments/" + encodeURIComponent(id)) : null;
    const orderId = result?.order_id || params.get("order_id");
    if (!orderId) return;
    const saved = await apiRequest("/api/orders/" + encodeURIComponent(orderId));
    setOrder(saved);
    if (!result) return;
    setMethod(result.method);
    setPayment({ payment: result });
    if (result.method === "stripe" && params.has("cancelled") && result.status === "pending") {
      await changeMethod(result);
    } else if (result.method === "bakong" && result.status === "pending" && Date.parse(result.expires_at) > Date.now()) {
      const qr = await apiRequest("/api/payments/" + result.id + "/qr");
      setPayment({ payment: result, ...qr });
    }
  }

  async function login(event) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/auth/login", credentials);
      sessionStorage.setItem("accessToken", response.accessToken);
      await restore();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (order) document.getElementById("bag")?.scrollIntoView();
  }, [order?.id, active?.id, active?.status]);

  useEffect(() => {
    if (active?.status !== "paid" || order?.status === "PAID") return;
    let cancelled = false;
    let timer;
    async function confirm() {
      try {
        const latest = await apiRequest("/api/orders/" + active.order_id);
        if (cancelled) return;
        if (latest.status === "PAID") {
          setOrder(latest);
          setError("");
          return;
        }
      } catch (cause) {
        if (!cancelled) setError(cause.message);
      }
      if (!cancelled) timer = setTimeout(confirm, 3000);
    }
    confirm();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [active?.id, active?.status, order?.status]);

  useEffect(() => {
    if (active?.method !== "bakong" || active.status !== "pending") return;
    const update = () => setSeconds(Math.max(0, Math.ceil((Date.parse(active.expires_at) - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [active?.method, active?.status, active?.expires_at]);

  useEffect(() => {
    if (active?.status !== "pending") return;
    // Read the local database only. The server batches the actual Bakong calls.
    const timer = setInterval(() => refreshPayment(), active.method === "bakong" ? 5000 : 2500);
    return () => clearInterval(timer);
  }, [active?.id, active?.status, active?.method]);

  async function refreshPayment(manual = false) {
    if (manual) setBusy(true);
    try {
      const result = await apiRequest(
        `/api/payments/${active.id}${manual ? "/check" : ""}`,
        manual ? {} : undefined,
      );
      setPayment((current) =>
        current?.payment.id === result.id && current.payment.status === "pending"
          ? { ...current, payment: result } : current,
      );
      if (manual || result.status !== "pending") setError(result.status === "pending" ? "Still pending. This page updates automatically." : "");
    } catch (cause) {
      setError(cause.message);
    } finally {
      if (manual) setBusy(false);
    }
  }

  async function changeMethod(attempt = active) {
    setBusy(true);
    setError("");
    try {
      if (attempt.status === "pending") {
        if (attempt.method !== "stripe") return;
        const latest = await apiRequest("/api/payments/" + attempt.id + "/stripe/expire", {});
        if (latest.status !== "expired") {
          setPayment({ payment: latest });
          return;
        }
      }
      setPayment(null);
      history.replaceState(null, "", "/?order_id=" + attempt.order_id);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  function startNewOrder() {
    history.replaceState(null, "", "/#shop");
    setOrder(null);
    setPayment(null);
    setCart([]);
    setError("");
    document.getElementById("shop")?.scrollIntoView();
  }

  function addToCart(product) {
    if (order?.status === "PAID") startNewOrder();
    setCart(current => current.filter(id => id === product.id).length >= 99
      ? current : [...current, product.id]);
  }

  function removeFromCart(product) {
    setCart(current => current.filter((_, i) => i !== current.indexOf(product.id)));
  }

  async function checkout() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!order) {
        const items = cartLines.map(({ id, quantity }) => ({ id, quantity }));
        const created = await apiRequest("/api/orders", { items });
        setOrder(created);
        setCart([]);
        history.replaceState(null, "", "/?order_id=" + created.id);
        return;
      }
      const result = await apiRequest("/api/payments", { order_id: order.id, method, ui_mode: mode });
      setPayment(result);
      history.replaceState(null, "", "/?payment_id=" + result.payment.id);
      if (method === "stripe" && mode === "hosted_page") location.assign(result.checkout_url);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteHeader bagCount={cart.length} customer={customer} onLogout={() => { sessionStorage.removeItem("accessToken"); location.assign("/"); }} />
      <main
        id="top"
        className="mx-auto max-w-[1240px] px-9 max-lg:px-6 max-sm:px-4"
      >
        <Hero />
        <div
          id="shop"
          className="mt-12 mb-5 flex items-end justify-between max-sm:mt-9"
        >
          <div>
            <span className="mb-2 block text-[9px] font-bold tracking-[.16em] text-[#72776b]">
              THE EVERYDAY EDIT / 01
            </span>
            <h2 className="m-0 font-display text-[28px] max-sm:text-2xl">
              Good things, well made.
            </h2>
          </div>
          <span className="pb-1 text-[10px] text-[#88887e] max-sm:text-[8px]">
            {products.length} considered essentials
          </span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-[34px] max-lg:grid-cols-[minmax(0,1fr)_335px] max-lg:gap-[22px] max-[780px]:grid-cols-[minmax(0,1fr)_320px] max-sm:grid-cols-1 max-sm:gap-6">
          <section
            aria-label="Products"
            className="grid grid-cols-3 gap-[15px] max-lg:gap-2.5 max-[780px]:grid-cols-2 max-sm:grid-cols-2 max-sm:gap-x-2.5 max-sm:gap-y-4 max-sm:[&>article:last-child]:block"
          >
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                count={cart.filter((item) => item === product.id).length}
                disabled={busy || (!!order && order.status !== "PAID")}
                onAdd={() => addToCart(product)}
              />
            ))}
          </section>
          <CartPanel
            busy={busy}
            cartLines={cartLines}
            cartCount={cartLines.reduce((sum, item) => sum + item.quantity, 0)}
            total={total}
            customer={customer}
            onLogin={login}
            method={method}
            onMethodChange={(value) => {
              setMethod(value);
              setPayment(null);
            }}
            mode={mode}
            onModeChange={(value) => {
              setMode(value);
              setPayment(null);
            }}
            payment={payment}
            order={order}
            seconds={seconds}
            stripePromise={stripePromise}
            error={error}
            onCheckout={checkout}
            onNewOrder={startNewOrder}
            onCheck={() => refreshPayment(true)}
            onRenewQr={checkout}
            onChangeMethod={() => changeMethod()}
            onStripeDone={() => refreshPayment()}
            onAdd={addToCart}
            onRemove={removeFromCart}
          />
        </div>
        <PromiseStrip />
      </main>
      <SiteFooter />
    </div>
  );
}
