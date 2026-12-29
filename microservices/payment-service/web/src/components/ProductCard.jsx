import ProductArt from "./ProductArt";

export default function ProductCard({ product, count, disabled, onAdd }) {
  const soldOut = product.quantity <= 0;
  return (
    <article className="product-card">
      <div className="product-image"><ProductArt imageUrl={product.imageUrl} name={product.name} /></div>
      <small>{product.category}</small>
      <div className="product-name">
        <h2>{product.name}</h2>
        <strong>${product.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
      </div>
      <p>{product.detail}</p>
      {product.quantity > 0 && <span className="stock">{product.quantity} in stock</span>}
      <button disabled={disabled || soldOut || count >= Math.min(product.quantity, 99)} onClick={onAdd}>
        {soldOut ? "Out of stock" : count ? "Add another" : "Add to bag"}
        {!soldOut && <span aria-hidden="true">+</span>}
      </button>
    </article>
  );
}
