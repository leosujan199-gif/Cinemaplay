import { Link } from "react-router-dom";
import { BRAND } from "@/lib/brand";
import logoImg from "@/assets/logo2.png";

export function Logo({ className = "", showText = false }) {
  return (
    <Link
      to="/"
      data-testid="brand-logo"
      className={`group inline-flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.03] ${className}`}
      title={BRAND.name}
    >
      <img
        src={logoImg}
        alt={BRAND.name}
        className="h-9 sm:h-11 w-auto max-w-[160px] sm:max-w-[180px] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
      />
      {showText && (
        <span className="font-heading text-lg sm:text-xl font-semibold uppercase tracking-[0.15em] text-gray-100">
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}
