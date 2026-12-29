import { useEffect, useState } from "react";
import Brand from "./Brand";
import ProductArt from "./ProductArt";
import ProductEditor from "./ProductEditor";
import { apiRequest } from "../lib/api";
import "../admin.css";

const formats = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const tabs = ["All products", "In stock", "Out of stock", "Paused"];

function status(product) {
  if (!product.available) return "Paused";
  return product.quantity > 0 ? "In stock" : "Out of stock";
}

export default function AdminCatalog({ customer, onLogout }) {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(tabs[0]);
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const [products, groups] = await Promise.all([
        apiRequest("/api/admin/products"), apiRequest("/api/admin/categories"),
      ]);
      setItems(products);
      setCategories(groups);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    window.scrollTo(0, 0);
    load();
  }, []);

  function resetFilters() {
    setQuery("");
    setCategory("");
    setFilter(tabs[0]);
  }

  function saved(product) {
    setItems(current => [product, ...current.filter(p => p.id !== product.id)]);
    setMessage(product.name + (editing.id ? " updated." : " added to the catalog."));
    setEditing(null);
    resetFilters();
  }

  const groupNames = new Map(categories.map(group => [group.id, group.name]));
  const matches = items.filter(item =>
    (!category || String(item.categoryId) === category) &&
    [item.name, item.sku, groupNames.get(item.categoryId)]
      .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const visible = matches.filter(item => filter === tabs[0] || status(item) === filter);

  return (
    <div className="catalog-admin">
      <header className="store-header">
        <nav aria-label="Administration">
          <a href="#shop" aria-label="Fieldnotes shop"><Brand /></a>
          <a className="shop-link" href="#shop">View shop <span aria-hidden="true">↗</span></a>
          <button onClick={onLogout}><span className="max-sm:hidden">{customer.username} · </span>Sign out</button>
        </nav>
      </header>
      <main className="store">
        <div className="store-heading">
          <div>
            <span className="eyebrow">Store admin</span>
            <h1>Products<span>.</span></h1>
          </div>
          <button className="primary" disabled={loading || !!error} onClick={() => setEditing({})}>
            <span aria-hidden="true">+</span> Add product
          </button>
        </div>

        {message && <div role="status" className="catalog-notice">{message}</div>}
        {error && <div role="alert">{error} <button onClick={load}>Retry</button></div>}
        <section className="inventory" aria-label="Product inventory">
          <div className="catalog-tools">
            <div className="catalog-search">
              <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.75" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5" />
              </svg>
              <input type="search" aria-label="Search products" placeholder="Search by product or SKU"
                value={query} onChange={e => setQuery(e.target.value)} />
            </div>
            <select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
            </select>
            <button className="reload" onClick={load} disabled={loading} aria-label="Refresh catalog" title="Refresh catalog">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M20 10a8 8 0 1 0-.8 6M20 4v6h-6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
          <div className="inventory-filters" aria-label="Stock status">
            {tabs.map(tab => (
              <button key={tab} aria-pressed={tab === filter} onClick={() => setFilter(tab)}>
                {tab}<span>{tab === tabs[0] ? matches.length : matches.filter(p => status(p) === tab).length}</span>
              </button>
            ))}
          </div>
          {loading ? <p className="inventory-empty" role="status">Loading products…</p> :
            error ? <p className="inventory-empty">Catalog unavailable</p> :
            !visible.length ? (
              <div className="inventory-empty">
                {items.length ? <>No matching products. <button onClick={resetFilters}>Clear filters</button></> :
                  "Add your first product to get started."}
              </div>
            ) : (
              <table>
                <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {visible.map(item => (
                    <tr key={item.id}>
                      <td>
                        <div className="catalog-product">
                          <div className="cart-thumb"><ProductArt imageUrl={item.imageUrl} name={item.name || item.sku} /></div>
                          <div><strong>{item.name || "Unnamed product"}</strong><small>{item.sku}</small></div>
                        </div>
                      </td>
                      <td data-label="Category">{groupNames.get(item.categoryId) || "Uncategorized"}</td>
                      <td data-label="Price">{item.price ? formats.format(item.price) : "—"}</td>
                      <td data-label="Stock" className={item.quantity < 0 ? "negative-stock" : ""}>{item.quantity ?? "—"}</td>
                      <td><span className="inventory-status" data-status={status(item)}>{status(item)}</span></td>
                      <td>
                        <button className="edit-product" aria-label={"Edit " + (item.name || item.sku)} onClick={() => setEditing(item)}>
                          <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true">
                            <path strokeLinejoin="round" d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4" />
                          </svg>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </section>
      </main>
      {editing && <ProductEditor product={editing} categories={categories} onClose={() => setEditing(null)} onSave={saved} />}
    </div>
  );
}
