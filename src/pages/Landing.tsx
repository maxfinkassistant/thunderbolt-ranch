import { useState } from "react";
import { Link } from "react-router-dom";
import SteerMap from "../components/SteerMap";
import CutDialog from "../components/CutDialog";
import SteerTracker from "../components/SteerTracker";
import {
  SHARES, DEPOSIT, HANGING_RATE, TAKEHOME_RATE_EST, SHARE_RATES, GROUP_UNLOCK, takehomeRate,
  USDA_CHOICE, GROCERY_SOURCE, SEASONS, CURRENT_SEASON, NEXT_SEASON, STORAGE_NOTE,
  PROCESSOR, PAYABLE_TO, RANCH_CONTACT,
  LIVE_TYP, STORY, QUALITY, ASSET, PRIMALS, balanceAtPickup,
  savingsFor, money, money2, moneySigned, type ShareId,
} from "../data/config";

const SAMPLE_CODE = "TR-SAMPLE1";

/* quarters it takes to reach each group tier, minus the organizer */
const friendsToHalf = Math.round(GROUP_UNLOCK.half / SHARES.quarter.frac) - 1;
const friendsToWhole = Math.round(GROUP_UNLOCK.whole / SHARES.quarter.frac) - 1;

export default function Landing() {
  const [active, setActive] = useState("chuck");
  const [openPrimal, setOpenPrimal] = useState<string | null>(null);
  const [savingsShare, setSavingsShare] = useState<ShareId>("half");
  const open = openPrimal ? PRIMALS.find((p) => p.id === openPrimal) ?? null : null;
  const sv = savingsFor(savingsShare);
  const season = SEASONS[CURRENT_SEASON];
  const nextSeason = SEASONS[NEXT_SEASON];

  return (
    <main>
      {/* header photo: Elizabeth Santo Photography, 2V3A1177 */}
      <section className="ranch-header">
        <img
          className="ranch-header-photo"
          src={ASSET("photos/riders-and-herd.jpg")}
          alt="Two riders on horseback move a herd of black cattle across open prairie under a stormy evening sky."
        />
        <div className="ranch-header-inner">
          <h1 className="d rise">Colorado cattle.<br />Colorado ranch.<br />Colorado butcher.</h1>
          <p className="ranch-header-sub script rise rise-1">Ranch to table.</p>
          <div className="hero-actions rise rise-2">
            <Link to="/order" className="btn btn-solid btn-big">Order beef</Link>
            <Link to="/how-it-works" className="btn btn-ghost btn-big">How it works</Link>
          </div>
        </div>
      </section>

      {/* intro, centred under the header photo, with a small steer counter */}
      <section className="page intro">
        <div className="intro-inner rise">
          <p className="lede">{STORY}</p>
          <div className="hero-fine">
            <span>FROM {money2(HANGING_RATE)}/LB HANGING WEIGHT</span>
            <span>FROM ≈ {money2(TAKEHOME_RATE_EST)}/LB TAKE-HOME</span>
            <span>{money(DEPOSIT)} DEPOSIT, ANY SIZE</span>
          </div>
        </div>
        <div className="intro-tracker rise rise-1">
          <SteerTracker compact columns={10} />
        </div>
      </section>

      {/* colorado photo band: Elizabeth Santo Photography, 2V3A1052 */}
      <section className="photo-band photo-band-left">
        <img
          src={ASSET("photos/walking-the-pasture.jpg")}
          alt="A rancher in a cowboy hat walks a dirt track across open pasture toward a stock gate, under a wide gray sky."
          loading="lazy"
        />
        <div className="photo-band-inner wide" style={{ paddingLeft: 0, paddingRight: 0 }}>
          <div style={{ padding: "0 var(--page-x)" }}>
            <span className="script">Grain finished · Pasture raised</span>
            <h2 className="d" style={{ marginTop: "var(--space-sm)" }}>
              All of it happens in Colorado.
            </h2>
            <p>
              Pasture-raised on our ranch, grain-finished on our own pens for rich marbling,
              and cut at Colorado Custom in Kersey. We own every animal from conception to
              harvest: no sale barns, no middlemen.
            </p>
          </div>
        </div>
      </section>

      {/* the cut map: Elizabeth Santo Photography, 2V3A1222 */}
      <section className="page cut-map-section">
        <div className="wide">
          <div className="diagram-card cut-map-card">
            <SteerMap active={active} onPick={(k) => { setActive(k); setOpenPrimal(k); }} />
            <p className="diagram-hint">Tap a section to see what it yields in a quarter, half, or whole.</p>
          </div>
        </div>
      </section>

      {/* what you take home, and what it costs */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">What you take home, and what it costs</h2>
            <p>
              Forget live weight and hanging weight. Two numbers matter: the total you pay,
              and the beef that goes in your freezer — cut, wrapped, and labeled.
            </p>
          </div>
          <div className="yield-chart">
            {Object.values(SHARES).map((s) => (
              <article className="yield-card" key={s.id}>
                <h3 className="script yield-name">{s.label}</h3>
                <div className="d yield-cost">{money(s.total)}<sup>*</sup></div>
                <p className="yield-caption">total cost, everything included</p>
                {/* the bar is the share's take-home weight against a whole animal's */}
                <div className="yield-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round((s.takehome / Math.max(...Object.values(SHARES).map((x) => x.takehome))) * 100)}%` }} />
                </div>
                <div className="d yield-lbs">≈ {s.takehome} lb<sup>*</sup></div>
                <p className="yield-caption">of finished beef in your freezer</p>
                <dl className="yield-facts">
                  <div><dt>Hanging</dt><dd>{money2(SHARE_RATES[s.id])}/lb</dd></div>
                  <div><dt>All in</dt><dd>≈ {money2(takehomeRate(s.id))}/lb</dd></div>
                  <div><dt>Freezer</dt><dd>{s.freezer}</dd></div>
                </dl>
              </article>
            ))}
          </div>
          <p className="small mute" style={{ marginTop: "var(--space-md)", maxWidth: "75ch" }}>
            <sup>*</sup>Close estimates from a typical {LIVE_TYP.toLocaleString()} lb animal — yours
            may run somewhat above or below. You pay your share's rate per pound on your animal's
            actual hanging weight, so the final number is real. {money(DEPOSIT)} of the total is
            your deposit; the rest is invoiced once your beef is weighed.
          </p>
        </div>
      </section>

      {/* family photo: Elizabeth Santo Photography, 2V3A1043 */}
      <section className="page feature-photo-section">
        <figure className="feature-photo">
          <img
            src={ASSET("photos/boy-in-the-ranch-truck.jpg")}
            alt="A smiling young boy rides beside a rancher in a black hat, looking out over the prairie from the ranch truck."
            loading="lazy"
          />
        </figure>
      </section>

      {/* one price strip */}
      <section className="page" style={{ paddingTop: "var(--space-2xl)", paddingBottom: "var(--space-2xl)" }}>
        <div className="wide dark-panel">
          <div>
            <span className="tag">Your price, everything included</span>
            <div className="d" style={{ fontSize: "clamp(2rem,3.5vw,2.8rem)", lineHeight: 1 }}>
              from ≈ {money2(TAKEHOME_RATE_EST)}/lb
            </div>
            <p className="dim">
              Take-home estimate on a whole, at {money2(HANGING_RATE)}/lb hanging weight — halves and
              quarters run a little more per pound, and groups unlock the lower rates. Cutting, wrapping
              and freezing are all included — no processing fees on top.
            </p>
          </div>
          <div>
            <span className="tag">The grocery store</span>
            <div className="d" style={{ fontSize: "clamp(2rem,3.5vw,2.8rem)", lineHeight: 1 }}>
              {money2(USDA_CHOICE)}/lb
            </div>
            <p className="dim">
              USDA-reported national retail average for Choice beef (April 2026) — a blend of
              cuts, and a blend of animals.
            </p>
          </div>
          <div className="panel-questions">
            <span className="tag">The quality</span>
            <div className="d" style={{ fontSize: "clamp(1.6rem,2.6vw,2rem)", lineHeight: 1.1 }}>
              Choice or Prime
            </div>
            <p className="dim">{QUALITY}</p>
          </div>
        </div>
      </section>

      {/* versus the grocery store */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Versus the grocery store</h2>
            <p>
              Your beef costs the same {money2(takehomeRate(savingsShare))}/lb whether it comes out as
              ribeyes or burger. The store charges you a different price for every cut — here's
              what that difference is worth.
            </p>
          </div>

          <div className="savings-switch" role="group" aria-label="Share size">
            {Object.values(SHARES).map((s) => (
              <button key={s.id} className={"chip" + (savingsShare === s.id ? " on" : "")}
                onClick={() => setSavingsShare(s.id)}>{s.label}</button>
            ))}
          </div>

          <div className="savings-headline">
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
            Pound estimates are for a typical animal. Store prices are {GROCERY_SOURCE.store}'s
            regular shelf prices in {GROCERY_SOURCE.where} on {GROCERY_SOURCE.date} — no sale or
            coupon pricing — for the closest comparable cut. They move with the market, so treat
            this as a guide, not a quote.
          </p>

          <div className="threes edge-grid">
            <div className="three">
              {/* Elizabeth Santo Photography, 2V3A1089 */}
              <img
                className="three-photo"
                src={ASSET("photos/working-the-herd.jpg")}
                alt="A rancher on a sorrel horse works through a herd of black cattle under a dark, stormy sky."
                loading="lazy"
              />
              <div className="script">Why it costs less</div>
              <h3 className="d">No middleman, no markup stack</h3>
              <p>
                Grocery beef passes through a packer, a distributor, a truck, and a store with
                rent, staff, and shrink — and every one of them takes a cut. Ours goes from our
                pasture to a butcher twenty minutes up the road to your freezer. We sell direct
                to our neighbors, so those savings stay here on the Front Range, with you.
              </p>
            </div>
            <div className="three">
              {/* Elizabeth Santo Photography, 2V3A1214 */}
              <img
                className="three-photo"
                src={ASSET("photos/angus-in-pasture.jpg")}
                alt="A black Angus with an ear tag stands in the pasture, looking straight at the camera."
                loading="lazy"
              />
              <div className="script">Why it's better</div>
              <h3 className="d">One Angus, not a blend</h3>
              <p>
                Store beef is a blend of animals from who-knows-where, cut for the shelf. Yours is
                one Angus steer, pasture-raised and grain-finished on our ranch, typically grading
                Choice or Prime, dry-aged 14 days, and cut exactly to your sheet. Better beef at a
                better price — and you know the ranch it came from.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* pricing */}
      <section className="page section">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Pricing &amp; deposits</h2>
            <p>
              {money2(SHARE_RATES.quarter)}/lb hanging for a quarter, {money2(SHARE_RATES.half)} for a half,
              {" "}{money2(SHARE_RATES.whole)} for a whole — and ordering with friends unlocks the lower
              rates for everyone. {money(DEPOSIT)} deposit
              holds your beef and applies to your total; the balance is invoiced once your beef is weighed, paid by bank or card from the link. Every
              figure marked <sup>*</sup> is an estimate for a typical animal.
            </p>
          </div>
          <div className="share-grid">
            {Object.values(SHARES).map((s) => (
              <div className="share-card" key={s.id} style={{ cursor: "default" }}>
                {s.id === "half" && <span className="share-badge">Most popular</span>}
                <div className="d">{s.label}</div>
                <div className="d" style={{ fontSize: "2.2rem", marginTop: 6, color: "var(--rust)" }}>{money(s.total)}<sup>*</sup></div>
                <div className="share-specs">
                  <span>{money2(SHARE_RATES[s.id])}/LB HANGING</span>
                  <span>≈ {s.takehome} LBS TAKE-HOME<sup>*</sup></span>
                  <span className="hot">FREEZER {s.freezer}</span>
                </div>
                <p className="share-feeds">Feeds {s.feeds}.</p>
                <Link className="share-sample" to={`/track/${SAMPLE_CODE}?share=${s.id}`}>
                  See the estimated cut sheet for a {s.label.toLowerCase()} →
                </Link>
                <div className="share-price">
                  <span className="mute small">{money(DEPOSIT)} deposit</span>
                  <strong>{money(balanceAtPickup(s))} balance<sup>*</sup></strong>
                </div>
              </div>
            ))}
          </div>
          <p className="small mute" style={{ marginTop: "var(--space-md)", maxWidth: "70ch" }}>
            <sup>*</sup>Prices and weights are estimates for a typical {LIVE_TYP.toLocaleString()} lb
            animal. You pay your share's rate on your animal's actual hanging weight, so your
            final total moves with the animal.
          </p>
          <div className="split-band">
            <div>
              <span className="script">Split a steer with friends</span>
              <h3 className="d" style={{ marginTop: "var(--space-xs)" }}>Bring {friendsToHalf} friend and you both pay the half rate. Bring {friendsToWhole} and it's the whole rate.</h3>
              <p className="small">
                Every order comes with a code. Friends enter it at checkout and join your group — four quarters
                ordered together pay {money2(SHARE_RATES.whole)}/lb, same as one family buying the whole animal.
                Everyone in the group gets the rate, not just whoever started it.
              </p>
            </div>
            <div className="split-steps">
              <div><b>Just you</b><span>{money2(SHARE_RATES.quarter)}/lb on a quarter</span></div>
              <div><b>+{friendsToHalf} friend</b><span>{money2(SHARE_RATES.half)}/lb for both</span></div>
              <div><b>+{friendsToWhole} friends</b><span>{money2(SHARE_RATES.whole)}/lb for all four</span></div>
            </div>
          </div>
          <div style={{ marginTop: "var(--space-lg)", display: "flex", gap: "var(--space-md)", alignItems: "center", flexWrap: "wrap" }}>
            <Link to="/order" className="btn btn-dark">Start an order</Link>
            <span className="small mute">{season.label} harvest · pickup {season.pickupText}.</span>
          </div>
        </div>
      </section>

      {/* photo strip: Elizabeth Santo Photography, 2V3A1094 / 2V3A1267 / 2V3A1203 */}
      <section className="photo-strip" aria-label="Photos from the ranch">
        <img
          src={ASSET("photos/herd-at-dusk.jpg")}
          alt="A herd of black cattle grazing on the prairie at dusk, under a low green-gray sky."
          loading="lazy"
        />
        <img
          src={ASSET("photos/bridling-the-gray.jpg")}
          alt="A rancher in a black hat slips a bridle onto a gray horse."
          loading="lazy"
        />
        <img
          src={ASSET("photos/two-riders.jpg")}
          alt="Two riders, on a chestnut horse and a gray, smile from the saddle on the open prairie."
          loading="lazy"
        />
      </section>

      {/* choosing your cuts */}
      <section className="page section">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Your beef, your way</h2>
            <p>
              A guided cut sheet walks you through every decision — steak thickness, roast
              sizes, ground beef ratio, and more — and we fill out the butcher's official
              form for you. Every question comes with a plain-English explanation.
            </p>
          </div>
          <div className="cut-strip">
            {PRIMALS.filter((p) => ["rib", "loin", "brisket", "plate", "chuck", "flank"].includes(p.id)).map((p) => (
              <figure className="cut-tile" key={p.id}>
                <img src={p.photo} alt={p.photoAlt} loading="lazy" />
                <figcaption>{p.name}</figcaption>
              </figure>
            ))}
          </div>

          <div className="sample-band">
            <div>
              <span className="script">See one before you build one</span>
              <h3 className="d" style={{ marginTop: "var(--space-xs)" }}>A finished cut sheet, start to finish</h3>
              <p className="small">
                This is a real sample order — the same page you'll get after you reserve. Every
                steak, roast, and pound of ground beef a half yields, laid out the way it lands
                in your freezer.
              </p>
            </div>
            <Link to={`/track/${SAMPLE_CODE}`} className="btn btn-on-dark btn-big">
              View the sample order
            </Link>
          </div>
        </div>
      </section>

      {/* timeline + pickup/payment */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Timeline &amp; pickup — {season.label}</h2>
            <p>
              We harvest by season, a set number of steers at a time. Once this {season.name}'s
              steers are all reserved, new orders are placed in our {nextSeason.name} harvest —
              pickup {nextSeason.pickupText}.
            </p>
          </div>
          <div className="cal-grid" style={{ marginBottom: "var(--space-xl)" }}>
            {[
              { d: `This ${season.name}`, t: "Your steer is harvested at Colorado Custom in Kersey" },
              { d: "14 days", t: "On the hook — dry aging & tenderizing" },
              { d: "Cut to order", t: "Processed & packaged into your custom cuts" },
              { d: season.pickup, t: "Ready for pickup in Kersey — we'll confirm your date" },
            ].map((x) => (
              <div className="cal-card" key={x.d} style={{ cursor: "default" }}>
                <div className="d" style={{ color: "var(--rust)" }}>{x.d}</div>
                <div className="small" style={{ marginTop: 6, color: "var(--ink-2)" }}>{x.t}</div>
              </div>
            ))}
          </div>

          <div className="dark-panel">
            <div>
              <span className="tag">Pickup</span>
              <p>{PROCESSOR.name}<br />{PROCESSOR.address}<br />{PROCESSOR.phone}</p>
              <p className="dim">{STORAGE_NOTE}</p>
            </div>
            <div>
              <span className="tag">Who you pay</span>
              <p>
                Colorado Custom processes your beef and is where you'll pick it up — but they
                are not who you pay. Your {money(DEPOSIT)} deposit and final balance are paid
                directly to {PAYABLE_TO}.
              </p>
              <p className="dim">Deposit and balance are both paid online — bank (no fee) or card.</p>
            </div>
            <div className="panel-questions">
              <span className="tag">Questions?</span>
              <p>Email us — <a href={`mailto:${RANCH_CONTACT.email}`}>{RANCH_CONTACT.email}</a>.</p>
              <p className="dim">Pickup only — everything comes frozen, vacuum-sealed, labeled and boxed. Just leave room in the vehicle.</p>
            </div>
          </div>
        </div>
      </section>

      <CutDialog primal={open} onClose={() => setOpenPrimal(null)} />
    </main>
  );
}
