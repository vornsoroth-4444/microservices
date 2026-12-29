import { useEffect, useRef, useState } from "react";
import ProductArt from "./ProductArt";
import { apiRequest } from "../lib/api";

export default function ProductEditor({ product, categories, onClose, onSave }) {
  const dialog = useRef(null);
  const chooser = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function choosePhoto(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    setError("");
    setRemove(false);
    setPhoto(file);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const data = {
      name: fields.get("name").trim(),
      categoryId: fields.get("category") ? Number(fields.get("category")) : null,
      detail: fields.get("detail").trim(),
      price: fields.get("price"),
      quantity: Number(fields.get("quantity")),
      available: fields.has("available"),
      revision: product.revision,
      removeImage: remove,
    };
    if (!data.name) {
      setError("Enter a product name.");
      return;
    }
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    if (photo) form.append("photo", photo);
    setError("");
    setBusy(true);
    try {
      const endpoint = "/api/admin/products" + (product.id ? "/" + product.id : "");
      const result = await apiRequest(endpoint, form, product.id ? "PUT" : "POST");
      onSave(result);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  const image = photo ? preview : remove ? null : product.imageUrl;
  return (
    <dialog ref={dialog} className="product-editor" aria-labelledby="editor-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
      <form onSubmit={submit}>
        <header>
          <h2 id="editor-title">{product.id ? "Edit product" : "Add product"}</h2>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close editor">×</button>
        </header>
        <fieldset disabled={busy}>
          <div className="photo-control">
            <div className="cart-thumb"><ProductArt imageUrl={image} name="Product preview" /></div>
            <div>
              <input type="file" hidden ref={chooser} accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
              <button type="button" onClick={() => chooser.current.click()}>{image ? "Replace photo" : "Upload photo"}</button>
              {image && <button type="button" onClick={() => { setPhoto(null); setRemove(true); }}>Remove</button>}
              {remove && product.imageUrl && <button type="button" onClick={() => setRemove(false)}>Undo</button>}
              <p>JPEG, PNG or WebP up to 5 MB</p>
            </div>
          </div>
          <label>Product name
            <input name="name" required maxLength={255} defaultValue={product.name || ""} />
          </label>
          <label>Category
            <select name="category" defaultValue={product.categoryId ?? ""}>
              <option value="">Uncategorized</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <div className="editor-numbers">
            <label>Price (USD)
              <input name="price" type="number" required min="0.01" max="9999999999.99" step="0.01" inputMode="decimal"
                placeholder="0.00" defaultValue={product.price ?? ""} />
            </label>
            <label>Stock quantity
              <input name="quantity" type="number" min="0" max="2147483647" required step="1" inputMode="numeric"
                defaultValue={product.quantity ?? 0} />
            </label>
          </div>
          {product.quantity < 0 && <p className="negative-stock">Recorded stock is {product.quantity}. Enter the actual count before saving.</p>}
          <label>Description
            <textarea name="detail" rows={3} maxLength={255} defaultValue={product.detail || ""} />
          </label>
          <label className="availability">
            <input name="available" type="checkbox" defaultChecked={product.available ?? true} />
            Allow purchases when in stock
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : product.id ? "Save changes" : "Create product"}</button>
        </footer>
      </form>
    </dialog>
  );
}
