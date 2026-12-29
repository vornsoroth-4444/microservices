import ProductArt from "./ProductArt";
import StripePayment from "./StripePayment";

export default function CartPanel({
  busy,
  cartLines,
  cartCount,
  total,
  customer,
  onLogin,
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
      className="sticky top-[95px] border border-line bg-paper px-6 pt-5 pb-4 shadow-[0_5px_22px_rgb(42_43_35/2.5%)] max-sm:static max-sm:px-5"
    >
      <div className="flex items-center gap-2 text-[8px] font-bold tracking-[.16em] text-muted">
        YOUR BAG
        <span className="grid min-w-[21px] place-items-center rounded-full bg-[#e8e6dd] px-1 py-1 text-[9px] tracking-normal">
          {cartCount}
        </span>
      </div>
      {!customer ? (
        <form className="mt-4 grid gap-2 border-t border-line pt-4" onSubmit={onLogin}>
          <h3 className="font-display text-lg">Sign in to check out</h3>
          <label htmlFor="username">Username or email</label>
          <input id="username" name="username" required autoComplete="username" className="border border-line px-3" />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="border border-line px-3" />
          <button className="mb-3 h-11 bg-olive text-white disabled:opacity-50" disabled={busy}>Sign in</button>
        </form>
      ) : (
        <div className="mt-4 border-t border-line py-3 text-xs text-muted">
          <strong className="block text-ink">{customer.givenName} {customer.familyName}</strong>
          {customer.email}
        </div>
      )}
      {error && <p role="alert" className="my-3 text-red-700">{error}</p>}
      <h2 className="mt-2 mb-4 font-display text-[23px] tracking-tight">
        {paid ? "All yours." : "The good stuff."}
      </h2>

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
          <small className="text-[8px] tracking-widest text-muted">
            ORDER · {order?.id?.slice(0, 8).toUpperCase()}
          </small>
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
                    className={`cart-thumb ${line.color} grid size-[51px] shrink-0 place-items-center`}
                  >
                    <ProductArt type={line.sku} />
                  </div>
                  <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 text-[10px]">
                    <strong className="overflow-hidden text-ellipsis whitespace-nowrap">
                      {line.name}
                    </strong>
                    <span className="font-semibold">
                      ${line.price.toFixed(2)}
                    </span>
                    <div className="col-span-2 flex items-center gap-2.5 text-muted">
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
                        disabled={busy || !!order}
                        onClick={() => onAdd(line)}
                        aria-label={`Add one ${line.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-3 px-1 py-6">
                <span className="grid size-[34px] place-items-center rounded-full border border-line text-muted">
                  ＋
                </span>
                <p className="m-0 font-display text-[13px] italic leading-relaxed text-muted">
                  Your next favorite thing
                  <br />
                  is waiting over there.
                </p>
              </div>
            )}
          </div>
          <div className="pt-2.5 text-[10px] text-muted">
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
          </div>

          {customer && !order && cartCount > 0 && (
            <button className="mt-4 h-11 w-full bg-olive text-white disabled:opacity-50" disabled={busy} onClick={onCheckout}>
              Place order
            </button>
          )}
          {order && <p className="mt-3 text-muted">Order {order.id.slice(0, 8).toUpperCase()} &middot; {order.status}</p>}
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
        </>
      )}
    </aside>
  );
}

function PaymentOption({ selected, icon, title, detail, brands, onClick }) {
  return (
    <button
      className={`flex h-[49px] w-full items-center gap-2 border px-2 text-left transition ${selected ? "border-[#78866f] bg-[#f6f7f1]" : "border-[#e6e4dc] bg-paper"}`}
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
        <small className="mt-0.5 block text-[8px] font-normal text-[#929187]">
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
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex items-center justify-between text-[8px] font-bold tracking-[.14em] text-muted">

        <span>SCAN & PAY</span>
      </div>
      {seconds > 0 && payment.qr_image ? <>
      <p className="my-3 text-[10px] leading-relaxed text-muted">
        Open your banking app and scan this code.
      </p>
      <div className="mx-auto mb-3 w-full max-w-[250px] aspect-square border border-line bg-white p-2">
        <img
          className="size-full object-contain"
          src={payment.qr_image}
          alt="Bakong payment QR code"
        />
      </div>
      <div className="flex items-center justify-between border-t border-[#efeee8] py-2.5">
        <span className="text-[7px] tracking-widest text-muted">
          AMOUNT DUE
        </span>
        <strong className="text-[13px]">
          {payment.payment.currency} {Number(payment.payment.amount).toFixed(2)}
        </strong>
      </div>
      <div className="flex items-center justify-center gap-1.5 py-1 text-[9px] text-muted">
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
