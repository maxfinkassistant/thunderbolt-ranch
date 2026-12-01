import { useState } from "react";
import { Link } from "react-router-dom";
import SteerMap from "../components/SteerMap";
import {
  SHARES, DEPOSIT, HANGING_RATE, TAKEHOME_RATE_EST, SHARE_RATES, LIVE_TYP,
  SEASONS, CURRENT_SEASON, NEXT_SEASON, STORAGE_NOTE,
  PROCESSOR, PAYABLE_TO, RANCH_CONTACT,
  PRIMALS, ASSET, GROCERY_SOURCE, takehomeRate,
  savingsFor, money, money2, moneySigned, type ShareId,
} from "../data/config";

const SEASON = SEASONS[CURRENT_SEASON];
const NEXT = SEASONS[NEXT_SEASON];

const STEPS = [
  {
    when: "Today",
    t: "Reserve your share",
    b: `Pick a quarter, half, or whole. A ${money(DEPOSIT)} deposit holds your beef — same deposit for every size, and it applies to your total. We harvest a set number of steers each season; once this ${SEASON.name}'s are reserved, new orders are placed in our ${NEXT.name} harvest (pickup ${NEXT.pickupText}).`,
  },
  {
    when: "Before harvest",
    t: "Build your cut sheet",
    b: "A guided walk-through asks one question at a time — steak thickness, roast sizes, ground beef ratio — with plain-English explanations of every cut. We fill out the butcher's official cutting form from your answers. Your beef, your way.",
  },
  {
    when: `This ${SEASON.name}`,
    t: "Harvest",
    b: `Your animal is processed at ${PROCESSOR.name} in Kersey — a Colorado butcher, twenty minutes up the road from the ranch.`,
  },
  {
    when: "14 days",
    t: "The 14-day hang",
    b: "Your beef dry-ages for two weeks — the old-fashioned tenderizing step most store beef never gets. Then it's cut to your sheet, vacuum-sealed, and labeled.",
  },
  {
    when: "After the hang",
    t: "Your invoice",
    b: "Once your animal is weighed you get an email with your filled-out cut sheet and your exact balance. Review it, pay by bank (no fee) or card from the link, and sign off — that sends your cut sheet to the butcher.",
  },
  {
    when: SEASON.pickup,
    t: "Pick up in Kersey",
    b: `Collect your beef at Colorado Custom — frozen, vacuum-sealed, boxed and ready to load. Your balance was invoiced and paid before this, figured on your animal's actual hanging weight, so the number is real, not an estimate. ${STORAGE_NOTE}`,
  },
];

export default function HowItWorks() {
  const [active, setActive] = useState<string | null>("chuck");
  const [share, setShare] = useState<ShareId>("half");
  /* the store comparison's own size switch */
  const [savingsShare, setSavingsShare] = useState<ShareId>("half");
  const sv = savingsFor(savingsShare);

  /* tapping the steer lights the card up and, on a phone, brings it into view */
  const pick = (id: string) => {
    setActive(id);
    if (window.matchMedia("(max-width: 980px)").matches) {
      document.getElementById(`primal-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  return (
    <main>
      {/* intro */}
      <section className="page section" style={{ paddingBottom: "var(--space-xl)" }}>
        <div className="wide">
          <div className="script" style={{ marginBottom: "var(--space-sm)" }}>How it works</div>
          <h1 className="d" style={{ fontSize: "clamp(2.2rem,5vw,3.6rem)", maxWidth: "20ch" }}>
            Get to know your beef. From ranch to table.
          </h1>
          <p className="lede" style={{ marginTop: "var(--space-lg)" }}>
            One Angus animal, raised in Colorado and cut exactly the way you ask —
            from {money2(HANGING_RATE)}/lb hanging weight, about {money2(TAKEHOME_RATE_EST)}/lb
            in your freezer. Here's the whole process, start to finish.
          </p>
        </div>
      </section>

      {/* wide photo: Elizabeth Santo Photography, 2V3A1118 */}
      <section className="photo-wide">
        <img
          src={ASSET("photos/riders-on-the-horizon.jpg")}
          alt="Two riders and a handful of black cattle on the open prairie, under a long band of evening light."
        />
      </section>

      {/* the 5 steps */}
      <section className="page section section-tint">
        <div className="wide" style={{ maxWidth: 780 }}>
          <div style={{ display: "grid", gap: 0 }}>
            {STEPS.map((s, i) => (
              <div className="tl-step done" key={s.t} style={{ gridTemplateColumns: "28px 1fr" }}>
                <div className="tl-marker">
                  <div className="tl-dot" style={{ background: "var(--rust)", borderColor: "var(--rust)" }} />
                  {i < STEPS.length - 1 && <div className="tl-line" style={{ background: "var(--line-strong)" }} />}
                </div>
                <div className="tl-body" style={{ paddingBottom: "var(--space-xl)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-md)", alignItems: "baseline", flexWrap: "wrap" }}>
                    <h3 className="d" style={{ color: "var(--ink)" }}>{s.t}</h3>
                    <span className="tl-when">{s.when}</span>
                  </div>
                  <p style={{ maxWidth: "58ch", color: "var(--ink-2)" }}>{s.b}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <Link to="/order" className="btn btn-solid btn-big">Order beef</Link>
          </div>
        </div>
      </section>

      {/* why this beats the grocery store */}
      <section className="page section">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Why this beats the grocery store</h2>
          </div>
          <div className="threes threes-center">
            <div className="three">
              <div className="num">01 · THE MONEY</div>
              <h3 className="d">About {money(savingsFor("half").totals.saved)} back on a half</h3>
              <p>
                Roughly {money(savingsFor("quarter").totals.saved)} on a quarter
                and {money(savingsFor("whole").totals.saved)} on a whole, measured against what the
                same cuts cost on the shelf. One price per share — from {money2(TAKEHOME_RATE_EST)}/lb take-home —
                covers ribeyes and burger alike, with cutting and wrapping included rather than
                billed on at the end.
              </p>
            </div>
            <div className="three">
              <div className="num">02 · THE QUALITY</div>
              <h3 className="d">One animal, dry-aged 14 days</h3>
              <p>
                Angus genetics, pasture-raised and grain-finished for marbling, typically grading
                Choice or Prime. Store ground beef is a blend of dozens of animals; yours is one.
                And it hangs two full weeks before it's cut — the tenderizing step supermarket
                beef almost never gets.
              </p>
            </div>
            <div className="three">
              <div className="num">03 · THE SOURCE</div>
              <h3 className="d">American beef, and you know the ranch</h3>
              <p>
                Born, raised, and harvested in Colorado, processed by a Colorado butcher twenty
                minutes up the road. We keep ownership from conception to harvest — no sale
                barns, no middlemen, no imported trim blended in. You can call Josh and ask
                about your animal.
              </p>
            </div>
          </div>
          {/* the store comparison, cut by cut (moved from the home page);
              the home page's "See the cut-by-cut comparison" link lands here */}
          <div id="cut-by-cut" className="section-head" style={{ marginTop: "var(--space-2xl)" }}>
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
          <div className="hero-actions">
            <Link to="/order" className="btn btn-solid">Reserve a share</Link>
            <Link to="/track/TR-SAMPLE1" className="btn btn-ghost">See a finished cut sheet</Link>
          </div>
        </div>
      </section>

      {/* photo strip: Elizabeth Santo Photography, 2V3A1257 / 2V3A1046 / 2V3A1187 */}
      <section className="photo-strip" aria-label="Photos from the ranch">
        <img
          src={ASSET("photos/gray-horse.jpg")}
          alt="Close-up of a gray ranch horse in a leather bridle, with the prairie behind."
          loading="lazy"
        />
        <img
          src={ASSET("photos/rancher-at-the-gate.jpg")}
          alt="A rancher in a black hat and boots leans on a green pasture gate, looking out over the grass."
          loading="lazy"
        />
        <img
          src={ASSET("photos/riders-on-the-hill.jpg")}
          alt="Two riders, one on a gray horse, work a few cattle along a hilltop under a dark sky."
          loading="lazy"
        />
      </section>

      {/* what's in the box */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">What comes out of one animal</h2>
            <p>
              Tap the steer or a card to see what each one turns into, and switch the size
              to see your share.
            </p>
          </div>
          <div className="primal-grid">
            <div className="primal-map">
              <div className="diagram-card">
                <SteerMap active={active} onPick={pick} />
                <p className="diagram-hint">Tap a section of the steer.</p>
              </div>
            </div>
            <div>
              <div className="primal-head">
                <span className="tag">What's in a</span>
                <div className="chips" role="group" aria-label="Share size">
                  {Object.values(SHARES).map((s) => (
                    <button key={s.id} className={"chip" + (share === s.id ? " on" : "")} onClick={() => setShare(s.id)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="primal-list">
                {PRIMALS.map((p) => (
                  <button
                    key={p.id}
                    id={`primal-${p.id}`}
                    className={"primal-row" + (active === p.id ? " on" : "")}
                    onClick={() => setActive(p.id)}
                    onMouseEnter={() => setActive(p.id)}
                    aria-pressed={active === p.id}
                  >
                    <img src={p.photo} alt={p.photoAlt} loading="lazy" />
                    <div>
                      <div className="name">{p.name}</div>
                      <p className="where">{p.where}</p>
                      <div className="yield">{p.counts[share]}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* what you take home, and what it costs (moved from the home page) */}
      <section className="page section">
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

      {/* wide photo before "Where it all happens": Elizabeth Santo Photography, 2V3A1261 (cropped) */}
      <section className="photo-wide photo-wide-trailer">
        <img
          src={ASSET("photos/trailer-and-gray-horse.jpg")}
          alt="At dusk, a woman and a rancher in a black hat walk beside a lit livestock trailer, next to a saddled gray horse on the open prairie."
          loading="lazy"
        />
      </section>

      {/* where it all happens */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">Where it all happens</h2>
            <p>
              Ranch, butcher, and your freezer — all along the Front Range. Pickup is at
              Colorado Custom in Kersey, about an hour up the road from the Denver area.
            </p>
          </div>
          <ol className="co-legend">
            <li>
              <span className="co-legend-num">1</span>
              <div>
                <b>Ranch to butcher.</b> Your steer goes from our pens in northeast Colorado to
                {" "}{PROCESSOR.name} in Kersey, where it hangs 14 days and is cut to your sheet.
              </div>
            </li>
            <li>
              <span className="co-legend-num">2</span>
              <div>
                <b>You drive up.</b> When your beef is ready, head to {PROCESSOR.address}.
                Frozen, vacuum-sealed, labeled, and loaded. Colorado Custom's number
                is <a href={`tel:${PROCESSOR.phone}`}>{PROCESSOR.phone}</a>.
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* logistics */}
      <section className="page section">
        <div className="wide">
        <div className="section-head">
          <h2 className="d">Helpful info</h2>
        </div>
        <div className="dark-panel">
          <div>
            <span className="tag">Pickup &amp; payment</span>
            <p>{PROCESSOR.name}, {PROCESSOR.address}. Deposit and balance paid to {PAYABLE_TO}.</p>
            <p className="dim">Pickup only, {SEASON.pickupText}. {STORAGE_NOTE}</p>
          </div>
          <div>
            <span className="tag">Questions?</span>
            <p>Email us — <a href={`mailto:${RANCH_CONTACT.email}`}>{RANCH_CONTACT.email}</a>.</p>
            <p className="dim">Happy to talk cuts, freezer space, or which size fits your family.</p>
          </div>
        </div>
        </div>
      </section>

    </main>
  );
}
