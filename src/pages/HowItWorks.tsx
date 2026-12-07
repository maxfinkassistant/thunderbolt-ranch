import { useState } from "react";
import { Link } from "react-router-dom";
import SteerMap from "../components/SteerMap";
import SplitSteerBand from "../components/SplitSteerBand";
import {
  SHARES, DEPOSIT,
  SEASONS, CURRENT_SEASON, NEXT_SEASON, STORAGE_NOTE,
  PROCESSOR, PAYABLE_TO, RANCH_CONTACT,
  PRIMALS, ASSET,
  savingsFor, money, type ShareId,
} from "../data/config";

/* How It Works is about the process. Prices, ordering with friends and the
   King Soopers comparison live on the Pricing page; the links below lead there. */

const SEASON = SEASONS[CURRENT_SEASON];
const NEXT = SEASONS[NEXT_SEASON];

const STEPS = [
  {
    when: "Today",
    t: "Reserve your share",
    b: `Pick a quarter, half, or whole. A ${money(DEPOSIT)} deposit holds it, whatever the size, and counts toward your total. Once this ${SEASON.name}'s steers are spoken for, new orders go to our ${NEXT.name} harvest (pickup ${NEXT.pickupText}).`,
  },
  {
    when: "Today",
    t: "Build your cut sheet",
    b: "A guided walk-through asks one question at a time, from steak thickness to ground beef packages, and explains every cut in plain English. We fill out the butcher's form from your answers. You can change it until you sign it.",
  },
  {
    when: `This ${SEASON.name}`,
    t: "Harvest",
    b: `Your animal is processed at ${PROCESSOR.name} in Kersey — a Colorado butcher, twenty minutes up the road from the ranch. Then we match your order to your animal's tag number.`,
  },
  {
    when: "14 days",
    t: "The 14-day hang",
    b: "Your beef dry-ages for two weeks — the old-fashioned tenderizing step most store beef never gets. Then it's weighed.",
  },
  {
    when: "After the hang",
    t: "Review, sign, and pay",
    b: "We email you your cut sheet to look over one last time, with your exact balance based on your beef's hanging weight. Make any last changes, sign it, and pay by bank (no fee) or card from the link. Once you sign, your cut sheet is locked and goes to the butcher.",
  },
  {
    when: "After you sign",
    t: "Cut and wrapped",
    b: `${PROCESSOR.name} cuts your beef to your signed sheet, then vacuum-seals and labels every package.`,
  },
  {
    when: SEASON.pickup,
    t: "Pick up in Kersey",
    b: `Collect your beef at Colorado Custom, frozen and boxed. ${STORAGE_NOTE}`,
  },
];

export default function HowItWorks() {
  const [active, setActive] = useState<string | null>("chuck");
  const [share, setShare] = useState<ShareId>("half");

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
            One Angus, raised in Colorado and cut exactly the way you ask.
            Here's the whole process, start to finish.
          </p>
          <Link className="why-head-link pricing-link" to="/pricing">See pricing →</Link>
        </div>
      </section>

      {/* wide photo: Elizabeth Santo Photography, 2V3A1118 */}
      <section className="photo-wide">
        <img
          src={ASSET("photos/riders-on-the-horizon.jpg")}
          alt="Two riders and a handful of black cattle on the open prairie, under a long band of evening light."
        />
      </section>

      {/* the steps, in Josh's order (Dec 2026): order and cut sheet, harvest and tag number,
          the hang and weigh, review / sign / pay (signing locks the sheet and sends it to the
          butcher), cut and wrap, pickup */}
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
            <Link to="/pricing" className="btn btn-ghost btn-big">See pricing</Link>
          </div>
        </div>
      </section>

      {/* ordering with friends, highlighted right after the steps: the same band as on
          the home page and Pricing, with the gold edge and an order button */}
      <section className="page friends-band">
        <div className="wide">
          <SplitSteerBand orderButton />
        </div>
      </section>

      {/* what's in the box */}
      <section className="page section section-tint">
        <div className="wide">
          <div className="section-head">
            <h2 className="d">What comes out of one animal</h2>
            <p>
              Tap a section of the steer to see what it turns into.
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

      {/* photo strip, between the cut map and the pricing band so the photos are spread
          down the page: Elizabeth Santo Photography, 2V3A1257 / 2V3A1046 / 2V3A1187 */}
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

      {/* pricing lives on its own page now: a short band with no numbers leads there */}
      <section className="page section">
        <div className="wide pricing-teaser">
          <div>
            <span className="script">Pricing</span>
            <h2 className="d">What it costs, and what you take home</h2>
            <p>
              What each size costs, how much beef you take home, and how friends lower the rate.
            </p>
          </div>
          <Link to="/pricing" className="btn btn-solid btn-big">See pricing</Link>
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
                and {money(savingsFor("whole").totals.saved)} on a whole, against the same cuts on
                the shelf. One price covers ribeyes and burger alike.
              </p>
              <Link className="why-head-link pricing-link" to="/pricing#cut-by-cut">See the cut-by-cut comparison →</Link>
            </div>
            <div className="three">
              <div className="num">02 · THE QUALITY</div>
              <h3 className="d">One animal, dry-aged 14 days</h3>
              <p>
                Angus, typically Choice or Prime. Store ground beef is a blend of dozens of
                animals; yours is one. And it hangs two full weeks before it's cut.
              </p>
            </div>
            <div className="three">
              <div className="num">03 · THE SOURCE</div>
              <h3 className="d">American beef, and you know the ranch</h3>
              <p>
                Born, raised, and processed in Colorado. We own every animal from conception to
                harvest: no sale barns, no middlemen.
              </p>
            </div>
          </div>
          <div className="hero-actions">
            <Link to="/order" className="btn btn-solid">Reserve a share</Link>
            <Link to="/track/TR-SAMPLE1" className="btn btn-ghost">See a finished cut sheet</Link>
          </div>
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
              Ranch, butcher, and your freezer, all on the Front Range. Pickup is in Kersey,
              about an hour north of Denver.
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
                Colorado Custom's number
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
