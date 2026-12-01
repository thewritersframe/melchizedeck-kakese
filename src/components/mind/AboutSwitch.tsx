import { Link } from "@tanstack/react-router";

export function AboutSwitch({ current }: { current: "classic" | "mind" }) {
  const base = "rounded-full px-4 py-1.5 text-sm transition-colors";
  return (
    <nav aria-label="About view" className="inline-flex rounded-full border border-gold/40 bg-background/60 p-1">
      <Link to="/about" aria-current={current === "classic" ? "page" : undefined} className={`${base} ${current === "classic" ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:text-gold"}`}>Classic About</Link>
      <Link to="/about-mind" aria-current={current === "mind" ? "page" : undefined} className={`${base} ${current === "mind" ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:text-gold"}`}>Mind Journey</Link>
    </nav>
  );
}

