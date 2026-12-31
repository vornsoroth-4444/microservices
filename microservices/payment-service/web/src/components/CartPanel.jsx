import ProductArt from "./ProductArt";
import StripePayment from "./StripePayment";

export default function CartPanel({
  busy,
  cartLines,
  cartCount,
  total,
  customer,
  method,
  onMethodChange,
  mode,
  onModeChange,
  payment,
  order,
  seconds,
  stripePromise,
  error,
  onCheckout,
  onNewOrder,
  onCheck,
  onRenewQr,
  onChangeMethod,
  onStripeDone,
  onAdd,
  onRemove,
}) {
  const paid = order?.status === "PAID";
  return (
    <aside
      id="bag"
      className={order && !paid ? "order-panels" : "bag-panel"}
    >
      <section className={order && !paid ? "bag-panel" : undefined}>
      <div className="bag-heading">
        <h2>{paid ? "Paid order" : order ? "Order summary" : "Your bag"}</h2>
        <span>{cartCount}</span>
      </div>
      {cartCount > 0 && (
        <div className="buyer">
          <strong>{customer.givenName || customer.username} {customer.familyName}</strong>
          <span>{customer.email}</span>
        </div>
      )}
      {error && !order && <p role="alert" className="my-3 text-red-700">{error}</p>}

      {paid ? (
        <div className="py-6 text-center">
          <span className="mx-auto grid size-[42px] place-items-center rounded-full bg-[#e4eadf] text-xl text-[#4f7048]">
            ✓
          </span>
          <h3 className="mt-3 font-display text-lg">Order confirmed</h3>
          <p className="text-xs text-muted">
            Paid &middot; ${total.toFixed(2)} USD
          </p>
          <ul className="my-4 grid gap-2 text-left text-xs">
            {cartLines.map(line => <li key={line.id} className="flex justify-between">
              <span>{line.quantity} &times; {line.name}</span>
              <strong>${(line.price * line.quantity).toFixed(2)}</strong>
            </li>)}
          </ul>
          {payment?.payment?.status === "paid" && payment.payment.id === order.payment_id && (
            <p className="text-muted">
              {payment.payment.method === "bakong" ? "Bakong KHQR" : "Stripe"}
              <span className="block">Reference {payment.payment.transaction_reference}</span>
            </p>
          )}
          <button
            type="button"
            className="mt-5 flex h-11 w-full items-center justify-between bg-olive px-4 text-xs font-semibold text-white hover:bg-olive-dark"
            onClick={onNewOrder}
          >
            Continue shopping <span aria-hidden="true">→</span>
          </button>
        </div>
      ) : (
        <>
          <div className="max-h-[250px] overflow-auto border-y border-[#efeee8] py-1 max-sm:max-h-[210px]">
            {order && !cartLines.length ? <p className="py-3">Order {order.id.slice(0, 8)}</p> : cartLines.length ? (
              cartLines.map((line) => (
                <div className="flex items-center gap-3 py-2.5" key={line.id}>
                  <div
                    className="cart-thumb grid size-[51px] shrink-0 place-items-center"
                  >
                    <ProductArt imageUrl={line.imageUrl} name={line.name} />
                  </div>
                  <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 text-[10px]">
                    <strong className="overflow-hidden text-ellipsis whitespace-nowrap">
                      {line.name}
                    </strong>
                    <span className="font-semibold">
                      ${line.price.toFixed(2)}
                    </span>
                    {order ? <span className="col-span-2 text-muted">
                      {line.quantity} &times; ${line.price.toFixed(2)} = ${(line.quantity * line.price).toFixed(2)}
                    </span> : <div className="col-span-2 flex items-center gap-2.5 text-muted">
                      <button
                        className="grid size-5 place-items-center border border-line disabled:opacity-40"
                        disabled={busy || !!order}
                        onClick={() => onRemove(line)}
                        aria-label={`Remove one ${line.name}`}
                      >
                        −
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        className="grid size-5 place-items-center border border-line disabled:opacity-40"
                        disabled={busy || !!order || line.quantity >= Math.min(99, line.stock)}
                        onClick={() => onAdd(line)}
                        aria-label={`Add one ${line.name}`}
                      >
                        +
                      </button>
                    </div>}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-bag">
                <svg viewBox="0 0 40 44" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 13h28l3 27H3zM13 18V10a7 7 0 1 1 14 0v8"/>
                </svg>
                <strong>Your bag is empty</strong>
                <p>Add an item to get started.</p>
              </div>
            )}
          </div>
          {cartCount > 0 && <div className="pt-2.5 text-[10px] text-muted">
            <div className="flex justify-between py-1">
              <span>Subtotal</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Shipping</span>
              <span className="text-[#677d5c]">On us</span>
            </div>
            <div className="mt-1.5 flex justify-between border-t border-[#efeee8] pt-3 text-xs text-ink">
              <strong>Total</strong>
              <strong className="text-sm">
                ${total.toFixed(2)}{" "}
                <small className="text-[8px] tracking-wider text-muted">
                  USD
                </small>
              </strong>
            </div>
          </div>}

          {customer && !order && cartCount > 0 && (
            <button className="mt-4 h-11 w-full bg-olive text-white disabled:opacity-50" disabled={busy} onClick={onCheckout}>
              Place order
            </button>
          )}
        </>
      )}
      </section>
      {order && !paid && (
        <section className="bag-panel payment-panel" aria-label="Payment">
          <h2>Payment</h2>
          {error && <p role="alert" className="my-3 text-red-700">{error}</p>}
          {order.status === "CANCELLED" && <>
            <p>This order was cancelled.</p>
            <button className="mt-3 underline" onClick={onNewOrder}>Continue shopping</button>
          </>}
          {payment?.payment?.status === "paid" && !paid && (
            <p role="status" className="my-4">Payment received. Waiting for the store to confirm your order&hellip;</p>
          )}
          {customer && order?.status === "PENDING" && !payment && (
            <fieldset disabled={busy} className="mt-3">
              <div className="mt-4 mb-2 flex items-center justify-between text-[9px] font-semibold">
                <span>Choose how to pay</span>
                <span className="text-[7px] tracking-widest text-[#a09f94]">
                  STEP 02 / 02
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <PaymentOption
                  selected={method === "bakong"}
                  icon="▦"
                  title="KHQR"
                  detail="Pay with your bank app"
                  onClick={() => onMethodChange("bakong")}
                />
                <PaymentOption
                  selected={method === "stripe"}
                  icon="▰"
                  title="Stripe"
                  detail="Cards and available payment methods"
                  brands="VISA · MC"
                  onClick={() => onMethodChange("stripe")}
                />
              </div>
              {method === "stripe" && (
                <label className="mt-2.5 block text-[8px] text-muted">
                  Checkout style
                  <select
                    className="mt-1 block h-[31px] w-full border border-[#deddd5] bg-paper px-2 text-[10px] text-ink"
                    value={mode}
                    onChange={(event) => onModeChange(event.target.value)}
                  >
                    <option value="elements">Custom payment page</option>
                    <option value="form">Checkout form</option>
                    <option value="embedded_page">Embedded Checkout</option>
                    <option value="hosted_page">Stripe hosted page</option>
                  </select>
                </label>
              )}
              <button
                className="mt-3 flex h-[43px] w-full items-center justify-between bg-olive px-3 text-[10px] font-semibold text-white transition hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onCheckout}
              >
                <span>Continue to payment</span>
                <span className="text-base font-normal">→</span>
              </button>
              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[8px] text-muted">
                <span className="text-[13px] text-[#697b62]">♧</span>Your
                payment details are encrypted and secure.
              </div>
            </fieldset>
          )}

          {payment?.payment?.method === "bakong" &&
            payment.payment.status === "pending" && (
              <BakongPayment
                payment={payment}
                seconds={seconds}
                onCheck={onCheck}
                busy={busy}
              />
            )}
          {payment?.payment?.status === "expired" && payment.payment.method === "bakong" && (
            <div className="mt-4 border-t border-line pt-5 text-center">
              <span className="mx-auto grid size-[38px] place-items-center rounded-full bg-[#f2f0e9] text-xl text-[#75836d]">
                ↻
              </span>
              <h3 className="mt-2 font-display text-lg">Your QR has expired</h3>
              <p className="text-xs leading-relaxed text-muted">
                No payment was recorded. Generate a new code to try again.
              </p>
              <button
                className="mt-3 flex h-11 w-full items-center justify-between bg-olive px-4 text-xs font-semibold text-white"
                disabled={busy} onClick={onRenewQr}
              >
                Create a new QR <span>→</span>
              </button>
            </div>
          )}
          {payment?.payment?.method === "stripe" &&
            payment.payment.status === "pending" && (
              <StripePayment
                key={payment.payment.id}
                payment={payment}
                mode={mode}
                stripePromise={stripePromise}
                total={total}
                onDone={onStripeDone}
                email={customer?.email}
              />
            )}
          {(payment?.payment?.status === "failed" || (payment?.payment?.status === "expired" && method === "stripe")) && (
            <div className="mt-4 border-t border-line pt-4 text-center">
              <p className="text-sm text-muted">
                Payment didn’t go through. Choose a method and try again.
              </p>
            </div>
          )}
          {customer && payment && payment.payment.status !== "paid" &&
            (payment.payment.method === "stripe" || payment.payment.status !== "pending") && (
              <button className="mt-4 w-full py-2 font-semibold text-olive underline" disabled={busy} onClick={onChangeMethod}>
                {payment.payment.status === "pending" ? "Cancel Stripe checkout" : "Choose payment method"}
              </button>
            )}
        </section>
      )}
    </aside>
  );
}

function PaymentOption({ selected, icon, title, detail, brands, onClick }) {
  return (
    <button
      aria-pressed={selected}
      className={`flex min-h-16 w-full items-center gap-3 rounded-lg border p-3 text-left transition ${selected ? "border-[#78866f] bg-[#f6f7f1]" : "border-[#e6e4dc] bg-paper"}`}
      onClick={onClick}
    >
      <span
        className={`relative size-3 shrink-0 rounded-full border ${selected ? "border-[#4d644c] after:absolute after:inset-[2px] after:rounded-full after:bg-[#4d644c]" : "border-[#c9c8bd]"}`}
      />
      <span
        className={`grid size-6 place-items-center rounded-sm text-[15px] ${title === "KHQR" ? "bg-[#edf0e9] text-[#50664d]" : "bg-[#f0ece4] text-[#796b52]"}`}
      >
        {icon}
      </span>
      <span className="flex-1 text-[9px] font-bold">
        {title}
        <small className="mt-0.5 block font-normal text-muted">
          {detail}
        </small>
      </span>
      {brands ? (
        <span className="text-[7px] tracking-wide text-[#797a75]">
          {brands}
        </span>
      ) : (
        <span className="text-xs text-[#8c8b80]">↗</span>
      )}
    </button>
  );
}

function BakongPayment({ payment, seconds, onCheck, busy }) {
  const currency = payment.payment.currency;
  const amount = Number(payment.payment.amount).toLocaleString("en-US", {
    minimumFractionDigits: currency === "KHR" ? 0 : 2,
    maximumFractionDigits: currency === "KHR" ? 0 : 2,
  });

  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex items-center justify-between text-[8px] font-bold tracking-[.14em] text-muted">

        <span>SCAN & PAY</span>
      </div>
      {seconds > 0 && payment.qr_image ? <>
      <div className="khqr-card" aria-label="KHQR payment card">
        <header className="khqr-card-header"><span>KHQR</span></header>
        <div className="khqr-card-body">
          <div className="khqr-payment-details">
            <span className="khqr-card-label">PAY TO</span>
            <p className="khqr-merchant-name">{payment.merchant_name || "Merchant"}</p>
            <div className="khqr-amount-line">
              <strong>{amount}</strong>
              <span>{currency}</span>
            </div>
          </div>
          <div className="khqr-divider" />
          <div className="khqr-code-area">
            <div className="khqr-code-shell">
              <img
                className="khqr-code-image"
                src={payment.qr_image}
                alt={`Scan KHQR to pay ${amount} ${currency} to ${payment.merchant_name || "merchant"}`}
              />
            </div>
            <span className="khqr-currency-mark" aria-hidden="true">
              {currency === "KHR" ? "៛" : "$"}
            </span>
          </div>
        </div>
      </div>
      <div className="khqr-countdown flex items-center gap-1.5 py-1 text-[9px] text-muted" role="timer" aria-live="off">
        <span className="text-base">◷</span>
        <span>QR valid for</span>
        <strong className="tabular-nums text-[#485744]">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </strong>
      </div>
      </> : <p className="my-4" role="status">This code has expired. We are checking for your payment before offering a new code. If you paid, do not pay again.</p>}
      <button disabled={busy}
        className="mt-2 flex h-[43px] w-full items-center justify-between bg-olive px-3 text-[10px] font-semibold text-white"
        onClick={onCheck}
      >
        <span>I’ve paid · Check payment</span>
        <span>↗</span>
      </button>

    </div>
  );
}
