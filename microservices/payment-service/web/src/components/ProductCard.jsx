import ProductArt from "./ProductArt";

export default function ProductCard({
  product,
  index,
  count,
  disabled,
  onAdd,
}) {
  return (
    <article className="min-w-0">
      <div
        className={`product-image ${product.color} group relative grid h-[220px] place-items-center overflow-hidden max-lg:h-[190px] max-sm:h-[clamp(145px,48vw,215px)]`}
      >
        <span className="absolute top-3 left-3 z-[3] text-[8px] tracking-[.1em] text-[#77766e]">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="absolute top-3 right-3 z-[3] border border-[#53514147] px-2 py-1 text-[7px] tracking-[.1em] text-[#67644f]">
          BESTSELLER
        </span>
        <div className="absolute bottom-7 h-4 w-24 rounded-full bg-[#302b211c] blur-md" />
        <ProductArt type={product.sku} />
      </div>
      <div className="flex min-h-[69px] items-start justify-between gap-2 py-3">
        <div>
          <span className="text-[8px] tracking-[.12em] text-[#868678] uppercase">
            {product.category}
          </span>
          <h3 className="mt-1 mb-0.5 font-[Manrope] text-xs font-semibold tracking-tight max-sm:text-[10px]">
            {product.name}
          </h3>
          <p className="m-0 text-[9px] text-[#85857c] max-sm:text-[8px]">
            {product.detail}
          </p>
        </div>
        <span className="pt-3 text-[11px] font-semibold">
          ${product.price.toFixed(2)}
        </span>
      </div>
      <button
        className="flex h-[35px] w-full items-center justify-between border border-[#d9d8d0] bg-transparent px-3 text-[10px] transition hover:bg-[#e9e8df] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={disabled}
        onClick={onAdd}
      >
        <span>{count ? "Add another" : "Add to bag"}</span>
        <span className="text-base font-light">＋</span>
      </button>
    </article>
  );
}
