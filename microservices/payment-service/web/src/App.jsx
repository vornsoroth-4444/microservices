import { useEffect, useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import AdminCatalog from "./components/AdminCatalog";
import CartPanel from "./components/CartPanel";
import Session from "./components/Session";
import ProductCard from "./components/ProductCard";
import PromiseStrip from "./components/PromiseStrip";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import { apiRequest } from "./lib/api";

export default function App() {
  return (
    <Session>
      {(customer, logout) => <Shop customer={customer} onLogout={logout} />}
    </Session>
  );
}

function Shop({ customer, onLogout }) {
  const [adminOpen, setAdminOpen] = useState(() => customer.isAdmin && location.hash === "#admin");
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState("");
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
    ? order.items.map(item => ({ ...item, price: Number(item.price), imageUrl: products.find(p => p.id === item.id)?.imageUrl }))
    : products.map(p => ({ ...p, stock: p.quantity, quantity: cart.filter(id => id === p.id).length })).filter(p => p.quantity);
  const total = order ? Number(order.total_amount)
    : cartLines.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
  const stripePromise = useMemo(() => payment?.publishable_key
    ? loadStripe(payment.publishable_key) : null, [payment?.publishable_key]);

  useEffect(() => {
    function navigate() {
      setAdminOpen(customer.isAdmin && location.hash === "#admin");
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [customer.isAdmin]);

  useEffect(() => {
    document.title = (adminOpen ? "Manage products" : "Shop") + " | Fieldnotes";
    if (adminOpen) return;
    let cancelled = false;
    setLoadingProducts(true);
    setCatalogError("");
    setProducts([]);
    apiRequest("/api/products").then(list => {
      if (cancelled) return;
      setProducts(list.map(p => ({ ...p, price: Number(p.price) })));
      // Stock may have changed in the editor. Placed orders keep their snapshots.
      setCart(current => {
        const remaining = new Map(list.map(p => [p.id, p.quantity]));
        return current.filter(id => {
          if (!remaining.get(id)) return false;
          remaining.set(id, remaining.get(id) - 1);
          return true;
        });
      });
    }).catch(cause => { if (!cancelled) setCatalogError(cause.message); })
      .finally(() => { if (!cancelled) setLoadingProducts(false); });
    return () => { cancelled = true; };
  }, [adminOpen]);

  useEffect(() => {
    restore().catch(cause => setError(cause.message)).finally(() => setBusy(false));
  }, []);

  async function restore() {
    const params = new URLSearchParams(location.search);
    const id = params.get("payment_id");
    let result = id ? await apiRequest("/api/payments/" + encodeURIComponent(id)) : null;
    const orderId = result?.order_id || params.get("order_id");
    if (!orderId) return;
    const saved = await apiRequest("/api/orders/" + encodeURIComponent(orderId));
    // A stale bookmark may point to an expired attempt on this same order.
    const currentId = saved.payment_id || saved.active_payment_id;
    if (currentId && currentId !== id) {
      result = await apiRequest("/api/payments/" + currentId);
      history.replaceState(null, "", "/?payment_id=" + currentId);
    }
    setOrder(saved);
    if (!result) return;
    setMethod(result.method);
    setPayment({ payment: result });
    if (result.id === id && result.method === "stripe" && params.has("cancelled") && result.status === "pending") {
      await changeMethod(result);
    } else if (result.method === "bakong" && result.status === "pending" && Date.parse(result.expires_at) > Date.now()) {
      const qr = await apiRequest("/api/payments/" + result.id + "/qr");
      setPayment({ payment: result, ...qr });
    }
  }

  useEffect(() => {
    if (order) document.getElementById("shop")?.scrollIntoView();
  }, [order?.id, order?.status]);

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
    window.scrollTo(0, 0);
  }

  function addToCart(product) {
    if (order?.status === "PAID") startNewOrder();
    const stock = products.find(p => p.id === product.id)?.quantity ?? 0;
    setCart(current => current.filter(id => id === product.id).length >= Math.min(stock, 99)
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

  if (adminOpen) return <AdminCatalog customer={customer} onLogout={onLogout} />;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteHeader bagCount={cart.length} customer={customer} onLogout={onLogout} order={order} />
      <main id="top" className={order ? "store checkout" : "store"}>
        <div id="shop" className="store-heading">
          <div>
            <span className="eyebrow">{order ? "Order " + order.id.slice(0, 8).toUpperCase() : "Fieldnotes supply co."}</span>
            <h1>{order ? (order.status === "PAID" ? "Your receipt" : "Checkout") : <>Shop <em>products.</em></>}</h1>
          </div>
          {!order && <p>{products.length} {products.length === 1 ? "item" : "items"}</p>}
        </div>
        <div className={order ? "checkout-layout" : "shop-layout"}>
          {!order && <section aria-label="Products" className="collection">
            {loadingProducts && <p role="status">Loading collection...</p>}
            {!loadingProducts && !products.length && <p role={catalogError ? "alert" : undefined}>
              {catalogError || "No products available."} <button className="underline" onClick={() => location.reload()}>Reload</button>
            </p>}
            {products.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                count={cart.filter((item) => item === product.id).length}
                disabled={busy}
                onAdd={() => addToCart(product)}
              />
            ))}
          </section>}
          <CartPanel
            busy={busy}
            cartLines={cartLines}
            cartCount={cartLines.reduce((sum, item) => sum + item.quantity, 0)}
            total={total}
            customer={customer}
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
