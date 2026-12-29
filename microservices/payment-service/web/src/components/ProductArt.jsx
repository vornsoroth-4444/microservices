export default function ProductArt({ type }) {
  if (type === "tote") {
    return (
      <svg
        viewBox="0 0 240 190"
        aria-hidden="true"
        className="product-art relative z-10 w-[88%] max-h-[88%] transition-transform duration-300 group-hover:-translate-y-1"
      >
        <path
          d="M83 76V57a37 37 0 0 1 74 0v19"
          fill="none"
          stroke="#5b5144"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path d="M63 76h114l12 88H51z" fill="#c8ad83" />
        <path d="M79 91h82v58H79z" fill="#d8c4a1" />
        <path
          d="M93 111h54"
          stroke="#ae9571"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="120" cy="128" r="4" fill="#ae9571" />
      </svg>
    );
  }
  if (type === "bottle") {
    return (
      <svg
        viewBox="0 0 240 190"
        aria-hidden="true"
        className="product-art relative z-10 w-[88%] max-h-[88%] transition-transform duration-300 group-hover:-translate-y-1"
      >
        <rect x="101" y="32" width="38" height="20" rx="7" fill="#455e50" />
        <path
          d="M97 48h46l9 17v91a15 15 0 0 1-15 15h-34a15 15 0 0 1-15-15V65z"
          fill="#a7b29a"
        />
        <path d="M94 82h52v57H94z" fill="#bcc5b1" />
        <path d="M102 109h36" stroke="#657a68" strokeWidth="3" />
        <circle cx="120" cy="124" r="4" fill="#657a68" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 240 190"
      aria-hidden="true"
      className="product-art relative z-10 w-[88%] max-h-[88%] transition-transform duration-300 group-hover:-translate-y-1"
    >
      <path
        d="M61 74q0-12 13-12h92q13 0 13 12v66q0 13-13 13H74q-13 0-13-13z"
        fill="#c78669"
      />
      <path d="M75 77h90v60H75z" fill="#d99a7d" />
      <path
        d="M75 82q45 18 90 0"
        fill="none"
        stroke="#b56f56"
        strokeWidth="3"
      />
      <path
        d="M101 70v12m38-12v12"
        stroke="#eee0d4"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="120" cy="111" r="5" fill="#efd8ca" />
    </svg>
  );
}
