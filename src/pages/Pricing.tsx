import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import SplitSteerBand from "../components/SplitSteerBand";
import {
  SHARES, DEPOSIT, TAKEHOME_RATE_EST, SHARE_RATES, LIVE_TYP,
  SEASONS, CURRENT_SEASON, GROCERY_SOURCE, ASSET, takehomeRate, balanceAtPickup,
  savingsFor, money, money2, moneySigned, type ShareId,
} from "../data/config";

const SEASON = SEASONS[CURRENT_SEASON];
const SAMPLE_CODE = "TR-SAMPLE1";

/* Pricing: what each share costs and takes home, ordering with friends, and the
   King Soopers comparison. All of it moved here from How It Works, which is now
   about the process and links here. */
export default function Pricing() {
  /* the store comparison's own size switch */
  const [savingsShare, setSavingsShare] = useState<ShareId>("half");
  const sv = savingsFor(savingsShare);
  /* the cut-by-cut table is folded away, but already open when you arrive from the
     home page's "See the cut-by-cut comparison" link */
  const { hash } = useLocation();
  const [compareOpen, setCompareOpen] = useState(hash === "#cut-by-cut");

  return (
    <main>
      {/* intro */}
      <section className="page section" style={{ paddingBottom: "var(--space-xl)" }}>
        <div className="wide">
          <div className="script" style={{ marginBottom: "var(--space-sm)" }}>Pricing</div>
          <h1 className="d" style={{ fontSize: "clamp(2.2rem,5vw,3.6rem)", maxWidth: "20ch" }}>
            Pricing &amp; deposits
          </h1>
          <p className="lede pricing-lede" style={{ marginTop: "var(--space-lg)" }}>
            One price per pound, ribeyes and burger alike. Cutting, wrapping, and freezing
            included.
          </p>
        </div>
      </section>

      {/* wide photo under the intro, as on How It Works: Elizabeth Santo Photography, 2V3A1094
          (the same web file as the home page's photo strip) */}
      <section className="photo-wide">
        <img
          src={ASSET("photos/herd-at-dusk.jpg")}
          alt="A herd of black cattle grazing on the prairie at dusk, under a low green-gray sky."
        />
      </section>

      {/* what you take home, what it costs, and the deposit: one card per share,
          then ordering with friends */}
      <section className="page section">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">What you take home, and what it costs</h2>
          </div>
          <div className="yield-chart">
            {Object.values(SHARES).map((s) => (
              <article className="yield-card" key={s.id}>
                {s.id === "half" && <span className="share-badge">Most popular</span>}
                <h3 className="script yield-name">{s.label}</h3>
                <div className="d yield-cost">{money(s.total)}<sup>*</sup></div>
                <p className="yield-caption">total cost, everything included</p>
                {/* the bar is the share's take-home weight against a whole animal's */}
                <div className="yield-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round((s.takehome / Math.max(...Object.values(SHARES).map((x) => x.takehome))) * 100)}%` }} />
                </div>
                <div className="d yield-lbs">≈ {s.takehome} lb<sup>*</sup></div>
                <p className="yield-caption">of finished beef in your freezer</p>
                <p className="share-feeds">Feeds {s.feeds}.</p>
                <dl className="yield-facts">
                  <div><dt>Hanging</dt><dd>{money2(SHARE_RATES[s.id])}/lb</dd></div>
                  <div><dt>All in</dt><dd>≈ {money2(takehomeRate(s.id))}/lb</dd></div>
                  <div><dt>Freezer</dt><dd>{s.freezer}</dd></div>
                </dl>
                <dl className="yield-facts yield-pay">
                  <div><dt>Deposit</dt><dd>{money(DEPOSIT)}</dd></div>
                  <div><dt>Balance</dt><dd>{money(balanceAtPickup(s))}<sup>*</sup></dd></div>
                </dl>
                <Link
                  className="share-sample"
                  to={`/track/${SAMPLE_CODE}?share=${s.id}`}
                  aria-label={`See a sample cut sheet for a ${s.label.toLowerCase()}`}
                >
                  See a sample cut sheet →
                </Link>
              </article>
            ))}
          </div>
          <p className="small mute" style={{ marginTop: "var(--space-md)", maxWidth: "75ch" }}>
            <sup>*</sup>Estimates for a typical {LIVE_TYP.toLocaleString()} lb animal; yours may run
            a little above or below. Your bill uses your animal's actual hanging weight.
          </p>
          <SplitSteerBand />
          <div style={{ marginTop: "var(--space-lg)", display: "flex", gap: "var(--space-md)", alignItems: "center", flexWrap: "wrap" }}>
            <Link to="/order" className="btn btn-dark">Start an order</Link>
            <span className="small mute">{SEASON.label} harvest · pickup {SEASON.pickupText}.</span>
          </div>
        </div>
      </section>

      {/* versus the grocery store: the three totals stay in view, the cut-by-cut table
          opens on request (the home page's "See the cut-by-cut comparison" link lands here) */}
      <section className="page section section-tint">
        <div className="wide">
          <div id="cut-by-cut" className="section-head">
            <h2 className="d">Versus the grocery store</h2>
            <p>
              Yours is {money2(takehomeRate(savingsShare))}/lb for every cut. The store charges a
              different price for each. Here's the difference.
            </p>
          </div>

          <div className="savings-switch" role="group" aria-label="Share size">
            {Object.values(SHARES).map((s) => (
              <button key={s.id} className={"chip" + (savingsShare === s.id ? " on" : "")}
                onClick={() => setSavingsShare(s.id)}>{s.label}</button>
            ))}
          </div>

          <div className="savings-headline savings-compact">
            <div>
              <span className="tag">Same beef at {GROCERY_SOURCE.store}</span>
              <div className="d savings-big savings-store">{money(sv.totals.store)}</div>
              <p className="small mute">
                blended shelf price ≈ {money2(sv.totals.storePerLb)}/lb across roughly {sv.totals.lbs} lb.
              </p>
            </div>
            <div>
              <span className="tag">From Thunderbolt Ranch</span>
              <div className="d savings-big">{money(sv.totals.yours)}</div>
              <p className="small mute">
                the same {sv.totals.lbs} lb at {money2(takehomeRate(savingsShare))}/lb, every cut.
              </p>
            </div>
            <div>
              <span className="tag">You save</span>
              <div className="d savings-big">{money(sv.totals.saved)}</div>
              <p className="small mute">
                on a {SHARES[savingsShare].label.toLowerCase()} — about {money2(sv.totals.store / sv.totals.lbs - TAKEHOME_RATE_EST)}/lb.
              </p>
            </div>
          </div>

          <details
            className="cut-compare"
            open={compareOpen}
            onToggle={(e) => setCompareOpen(e.currentTarget.open)}
          >
          <summary>See the cut-by-cut comparison</summary>
          <div className="savings-table-wrap">
            <table className="savings-table">
              <thead>
                <tr>
                  <th>Cut</th>
                  <th className="n">Lbs</th>
                  <th className="n">Your $/lb</th>
                  <th className="n">{GROCERY_SOURCE.store} $/lb</th>
                  <th className="n">You save</th>
                </tr>
              </thead>
              <tbody>
                {sv.rows.map((r) => (
                  <tr key={r.cut.id}>
                    <td>
                      <span className="cut-name">{r.cut.name}</span>
                      <span className="cut-store">vs. {r.cut.store}</span>
                    </td>
                    <td className="n mono">{r.lbs}</td>
                    <td className="n mono">{money2(takehomeRate(savingsShare))}</td>
                    <td className="n mono">{money2(r.cut.retail)}</td>
                    <td className={"n mono" + (r.saved >= 10 ? " save" : " even")}>{moneySigned(r.saved)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total, {SHARES[savingsShare].label.toLowerCase()} beef</td>
                  <td className="n mono">{sv.totals.lbs}</td>
                  <td className="n mono">{money(sv.totals.yours)}</td>
                  <td className="n mono">{money(sv.totals.store)}</td>
                  <td className="n mono save">{money(sv.totals.saved)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="small mute" style={{ marginTop: "var(--space-md)", maxWidth: "70ch" }}>
            Pounds are for a typical animal. Store prices are regular shelf prices at{" "}
            {GROCERY_SOURCE.store} in {GROCERY_SOURCE.where} on {GROCERY_SOURCE.date}, for the
            closest comparable cut, with no sales or coupons. Treat this as a guide, not a quote.
          </p>
          </details>
          <div className="hero-actions">
            <Link to="/order" className="btn btn-solid">Reserve a share</Link>
            <Link to={`/track/${SAMPLE_CODE}`} className="btn btn-ghost">See a finished cut sheet</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
