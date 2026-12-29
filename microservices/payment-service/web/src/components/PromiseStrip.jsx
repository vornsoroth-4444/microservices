const promises = [
  {
    icon: "✳",
    title: "Made to last",
    detail: "Quality over quantity, every time.",
  },
  {
    icon: "↗",
    title: "Free shipping",
    detail: "A little something from us to you.",
  },
  { icon: "♡", title: "Easy returns", detail: "30 days to make up your mind." },
];

export default function PromiseStrip() {
  return (
    <section className="promises my-12 grid grid-cols-3 border-y border-line py-5 max-sm:my-8 max-sm:py-3">
      {promises.map((promise) => (
        <div
          className="grid grid-cols-[31px_1fr] content-center gap-x-2 border-r border-line px-5 last:border-0 first:pl-1 max-sm:grid-cols-[22px_1fr] max-sm:gap-x-1 max-sm:px-2"
          key={promise.title}
        >
          <span className="row-span-2 text-lg text-[#69785f] max-sm:text-sm">
            {promise.icon}
          </span>
          <strong className="text-[9px] max-sm:text-[8px]">
            {promise.title}
          </strong>
          <small className="mt-1 text-[8px] text-[#85857b] max-sm:text-[7px]">
            {promise.detail}
          </small>
        </div>
      ))}
    </section>
  );
}
