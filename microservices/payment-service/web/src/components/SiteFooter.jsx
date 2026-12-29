import Brand from "./Brand";

export default function SiteFooter() {
  return (
    <footer className="store-footer">
      <a href="#shop"><Brand /></a>
      <span>&copy; {new Date().getFullYear()} Fieldnotes Supply Co.</span>
    </footer>
  );
}
