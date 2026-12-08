import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import { RANCH_CONTACT, PROCESSOR, PAYABLE_TO, ASSET, SEASONS, CURRENT_SEASON, NEXT_SEASON, PREVIEW_LABEL } from "../data/config";
import { useAvailability, seasonFull } from "../lib/availability";
import SteerCount from "./SteerCount";

export default function Layout() {
  const a = useAvailability();
  const season = SEASONS[CURRENT_SEASON];
  const next = SEASONS[NEXT_SEASON];
  /* customer pages get the charcoal storefront look; the Ranch Office keeps its own */
  const office = useLocation().pathname.startsWith("/customers");
  return (
    <div className={office ? undefined : "storefront"}>
      {PREVIEW_LABEL && <div className="preview-banner" role="status">{PREVIEW_LABEL}</div>}
      <div className="site-banner">
        {seasonFull(a) ? (
          <>{season.label.toUpperCase()} IS FULLY RESERVED · <b>NOW BOOKING {next.name.toUpperCase()}</b> — PICKUP {next.pickup.toUpperCase()}</>
        ) : (
          <>
            {season.label.toUpperCase()} HARVEST ·{" "}
            <b>{a.known && a.reserved > 0 ? <><SteerCount n={a.reserved} /> OF {a.capacity} STEERS RESERVED</> : `${a.capacity} STEERS`}</b>
            {" "}· PICKUP {season.pickup.toUpperCase()} AT COLORADO CUSTOM MEAT CO, KERSEY
          </>
        )}
      </div>
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Thunderbolt Ranch home" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img className="brand-logo" src={ASSET("thunderbolt-mark.png")} alt="" />
          <span>
            <span className="brand-name" style={{ display: "block" }}>Thunderbolt Ranch</span>
            <span className="brand-sub" style={{ display: "block" }}>RANCH TO TABLE · COLORADO</span>
          </span>
        </Link>
        <nav className="site-nav">
          <NavLink to="/how-it-works">How it works</NavLink>
          {/* customer pages only, so the Ranch Office header stays as it was */}
          {!office && <NavLink to="/pricing">Pricing</NavLink>}
          <NavLink to="/track">Track my order</NavLink>
          <Link to="/order" className="btn btn-cta nav-cta">Reserve your beef</Link>
        </nav>
      </header>

      <Outlet />

      <footer className="site-footer">
        <div>THUNDERBOLT RANCH · QUESTIONS: {RANCH_CONTACT.email.toUpperCase()}</div>
        <div>PICKUP: {PROCESSOR.name.toUpperCase()} · {PROCESSOR.address.toUpperCase()} · <a href={`tel:${PROCESSOR.phone}`}>{PROCESSOR.phone}</a></div>
        <div>BALANCE INVOICED ONCE WEIGHED · PAID ONLINE TO {PAYABLE_TO.toUpperCase()}</div>
        <div><Link to="/privacy">PRIVACY</Link> · <Link to="/customers">RANCH OFFICE</Link></div>
      </footer>
    </div>
  );
}
