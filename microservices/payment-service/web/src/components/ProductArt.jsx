import { useState } from "react";
import { API } from "../lib/api";

export default function ProductArt({ imageUrl, name }) {
  const [failed, setFailed] = useState(null);
  if (imageUrl && imageUrl !== failed) {
    return <img className="product-photo" src={imageUrl.startsWith("/api/product-images/") ? API + imageUrl : imageUrl} alt={name} loading="lazy"
      referrerPolicy="no-referrer" onError={() => setFailed(imageUrl)} />;
  }
  return (
    <span className="missing-photo" aria-label="No photo available">
      <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M4 12 20 4l16 8v17l-16 8-16-8zM4 12l16 8 16-8M20 20v17M12 8l16 8v6"/>
      </svg>
      <span>No photo available</span>
    </span>
  );
}
