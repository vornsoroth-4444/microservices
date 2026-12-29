export default function Hero() {
  return (
    <section
      id="story"
      className="relative mt-7 grid min-h-[342px] grid-cols-2 overflow-hidden rounded bg-[#e9e8dd] max-sm:mt-4 max-sm:min-h-[285px] max-sm:grid-cols-1"
    >
      <div className="relative z-10 flex flex-col items-start px-14 py-12 max-lg:pl-10 max-sm:min-h-[270px] max-sm:px-6 max-sm:py-7">
        <span className="flex items-center gap-2 text-[9px] font-bold tracking-[.16em] text-[#72776b]">
          <i className="size-[7px] rounded-full bg-[#8f997d]" />
          SMALL THINGS, GOOD DAYS
        </span>
        <h1 className="mt-6 mb-4 font-display text-[clamp(38px,4vw,55px)] leading-[1.04] tracking-[-.045em] text-ink max-sm:text-[43px]">
          Made for the
          <br />
          <em className="text-[#737b66]">way you wander.</em>
        </h1>
        <p className="max-w-[340px] text-xs leading-[1.8] text-[#696c61]">
          Everyday essentials with a lighter footprint. Designed to go out, come
          back, and go again.
        </p>
        <a
          className="mt-auto flex items-center gap-5 pt-5 text-[11px] font-bold text-olive no-underline hover:text-[#9b8050]"
          href="#shop"
        >
          Meet your new favorites{" "}
          <span className="text-base font-normal">↓</span>
        </a>
      </div>
      <div className="hero-scene relative min-h-[342px] overflow-hidden max-sm:absolute max-sm:right-0 max-sm:bottom-0 max-sm:h-[220px] max-sm:min-h-0 max-sm:w-[42%] max-sm:opacity-80">
        <div className="scene-sun absolute top-16 right-[28%] z-[1] size-[92px] rounded-full max-sm:size-[57px]" />
        <div className="scene-label absolute top-8 right-[10%] z-[3] text-right text-[9px] leading-relaxed tracking-[.12em] text-[#575d4f]">
          TAKE THE
          <br />
          LONG WAY
        </div>
        <div className="scene-hill-back absolute -bottom-[108px] -left-[30%] h-[230px] w-[125%] rotate-[-12deg] rounded-[50%]" />
        <div className="scene-hill-front absolute -right-[40%] -bottom-[150px] h-[230px] w-[125%] rotate-[13deg] rounded-[50%]" />
        <div className="scene-stem absolute bottom-[70px] left-[32%] z-[4] h-[120px] w-px rotate-[-11deg]" />
        <div className="scene-stem absolute bottom-[70px] left-[38%] z-[4] h-[95px] w-px rotate-[15deg]" />
        <div className="scene-caption absolute right-6 bottom-[18px] z-[5] text-[8px] tracking-[.15em] text-[#f1f0e7]">
          OBJECTS FOR THE OUTSIDE IN YOU · EST. 2024
        </div>
      </div>
    </section>
  );
}
