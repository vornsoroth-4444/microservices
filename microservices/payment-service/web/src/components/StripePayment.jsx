import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import {
  CheckoutElementsProvider,
  CheckoutFormProvider,
  CheckoutForm,
  ContactDetailsElement,
  PaymentElement,
  useCheckoutElements,
  useCheckoutForm,
} from "@stripe/react-stripe-js/checkout";
import { useRef, useState } from "react";

function StripeCheckoutForm({ onDone }) {
  const result = useCheckoutForm();
  const confirming = useRef(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Stripe's built-in Pay button and express wallets both emit this event.
  async function confirm(formConfirmEvent) {
    if (result.type !== "success" || confirming.current) return;
    confirming.current = true;
    setError("");
    try {
      const confirmation = await result.checkout.confirm({ formConfirmEvent, redirect: "if_required" });
      if (confirmation.type === "error") {
        setError(confirmation.error.message || "Payment failed. Please try again.");
        confirming.current = false;
        return;
      }
    } catch (cause) {
      confirming.current = false;
      setError(cause.message || "Could not confirm payment. Please try again.");
      return;
    }
    setSubmitted(true);
    onDone();
  }

  if (result.type === "loading") return <p role="status">Preparing secure checkout…</p>;
  if (result.type === "error") return <p role="alert">{result.error.message}</p>;
  if (submitted) return <PendingStripePayment />;
  return (
    <div data-form-complete={complete}>
      <CheckoutForm
        onChange={event => setComplete(event.complete)}
        onConfirm={confirm}
        onLoadError={({ error }) => setError(error.message)}
      />
      {error && <p className="mt-3 text-red-700" role="alert">{error}</p>}
    </div>
  );
}

function ElementsForm({ onDone }) {
  const result = useCheckoutElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (result.type !== "success" || !result.checkout.canConfirm) return;
    setBusy(true);
    setError("");
    try {
      const confirmation = await result.checkout.confirm();
      if (confirmation.type === "error") setError(confirmation.error.message);
      else onDone();
    } catch (cause) {
      setError(cause.message || "Could not confirm payment.");
    } finally {
      setBusy(false);
    }
  }

  if (result.type === "loading")
    return (
      <p className="mt-4 text-sm text-muted">Preparing secure checkout…</p>
    );
  if (result.type === "error")
    return <p className="mt-4 text-sm text-red-700">{result.error.message}</p>;
  const { checkout } = result;
  return (
    <form className="mt-4" onSubmit={submit}>
      <ContactDetailsElement />
      <PaymentElement options={{ layout: "accordion" }} />
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <button
        className="mt-4 flex h-11 w-full items-center justify-between bg-olive px-4 text-sm font-semibold text-white transition hover:bg-olive-dark disabled:opacity-50"
        disabled={!checkout.canConfirm || busy}
      >
        {busy ? "Processing…" : "Pay securely"}
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}

export default function StripePayment({
  payment,
  mode,
  stripePromise,
  total,
  onDone,
  email,
}) {
  if (!payment?.client_secret) {
    return <PendingStripePayment />;
  }
  if (mode === "embedded_page") {
    return (
      <div className="mt-4 min-h-[360px]">
        <EmbeddedCheckoutProvider
          stripe={stripePromise}
          options={{ clientSecret: payment.client_secret, onComplete: onDone }}
        >
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    );
  }
  return (
    <div className="mt-4 border-t border-line pt-3">
      <div className="flex items-center justify-between text-xs text-muted">

        <span>PAY WITH STRIPE</span>
      </div>
      <div className="mt-4 flex justify-between text-xs text-muted">
        <span>Order total</span>
        <strong className="text-ink">${total.toFixed(2)} USD</strong>
      </div>
      {mode === "form" ? (
        <div className="mt-4">
          <CheckoutFormProvider
            stripe={stripePromise}
            options={{ clientSecret: payment.client_secret }}
          >
            <StripeCheckoutForm onDone={onDone} />
          </CheckoutFormProvider>
        </div>
      ) : (
        <CheckoutElementsProvider
          stripe={stripePromise}
          options={{
            clientSecret: payment.client_secret,
            defaultValues: email ? { email } : undefined,
            elementsOptions: {
              appearance: {
                theme: "stripe",
                variables: {
                  colorPrimary: "#354b3d",
                  borderRadius: "8px",
                  fontFamily: "DM Sans, sans-serif",
                },
              },
            },
          }}
        >
          <ElementsForm onDone={onDone} />
        </CheckoutElementsProvider>
      )}
    </div>
  );
}

function PendingStripePayment() {
  return (
    <div className="mt-4 border-t border-line pt-4 text-center">

      <p className="mt-3 text-sm text-muted">
        Waiting for Stripe to confirm this payment…
      </p>
    </div>
  );
}
