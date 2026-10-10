import { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";

const LINKS = [["/#theatres", "Theatres"], ["/seat-selection", "Seat selection"], ["/settings", "Settings"]];

export function Navigation() {
  const [open, setOpen] = useState(false);
  return (
    <header data-testid="main-navigation" className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 py-4 sm:px-10">
        <Logo />
        <nav className="hidden items-center gap-8 md:flex">
          {LINKS.map(([to, l]) => (
            to.startsWith("/#")
              ? <a key={to} href={to} data-testid={`nav-${l.toLowerCase().replace(/ /g, "-")}`} className="nav-link">{l}</a>
              : <NavLink key={to} to={to} data-testid={`nav-${l.toLowerCase().replace(/ /g, "-")}`} className={({ isActive }) => `nav-link ${isActive ? "text-gray-100" : ""}`}>{l}</NavLink>
          ))}
          <Link to="/cinema" data-testid="nav-enter-cinema" className="btn-primary !py-2 !text-xs">Enter cinema</Link>
        </nav>
        <button data-testid="nav-mobile-toggle" aria-label="Menu" onClick={() => setOpen((o) => !o)} className="ctrl-btn md:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </div>
      {open && (
        <div data-testid="nav-mobile-menu" className="glass-strong mx-4 rounded-2xl p-4 md:hidden">
          {LINKS.map(([to, l]) => <a key={to} href={to} onClick={() => setOpen(false)} className="block py-2.5 text-gray-200">{l}</a>)}
          <Link to="/cinema" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full justify-center">Enter cinema</Link>
        </div>
      )}
    </header>
  );
}
