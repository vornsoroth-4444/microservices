export default function SiteFooter() {
  return (
    <footer
      id="footer"
      className="mx-auto flex min-h-[67px] max-w-[1240px] items-center gap-4 px-9 pb-5 text-[8px] text-[#84847a] max-sm:px-4"
    >
      <a
        className="flex items-center gap-2 font-[Manrope] text-[13px] font-bold tracking-tight text-ink no-underline max-sm:text-[11px]"
        href="#top"
      >
        <span className="grid size-[23px] place-items-center rounded-full bg-olive font-display text-sm italic text-[#f4f0e6]">
          f.
        </span>
        <span>
          fieldnotes<sup className="ml-0.5 text-[7px]">®</sup>
        </span>
      </a>
      <span className="max-sm:hidden">Less, but better. Always.</span>
      <span className="ml-auto">© 2025 Fieldnotes Supply Co.</span>
    </footer>
  );
}
