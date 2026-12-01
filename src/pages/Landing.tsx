import { useState } from "react";
import { Link } from "react-router-dom";
import SteerMap from "../components/SteerMap";
import CutDialog from "../components/CutDialog";
import SteerTracker from "../components/SteerTracker";
import {
  SHARES, DEPOSIT, HANGING_RATE, TAKEHOME_RATE_EST, SHARE_RATES, GROUP_UNLOCK,
  USDA_CHOICE, SEASONS, CURRENT_SEASON,
  LIVE_TYP, STORY, QUALITY, ASSET, PRIMALS, balanceAtPickup,
  money, money2,
} from "../data/config";

const SAMPLE_CODE = "TR-SAMPLE1";

/* quarters it takes to reach each group tier, minus the organizer */
const friendsToHalf = Math.round(GROUP_UNLOCK.half / SHARES.quarter.frac) - 1;
const friendsToWhole = Math.round(GROUP_UNLOCK.whole / SHARES.quarter.frac) - 1;

export default function Landing() {
  const [active, setActive] = useState("chuck");
  const [openPrimal, setOpenPrimal] = useState<string | null>(null);
  const open = openPrimal ? PRIMALS.find((p) => p.id === openPrimal) ?? null : null;
  const season = SEASONS[CURRENT_SEASON];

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

      {/* the cut map: Elizabeth Santo Photography, 2V3A1222, then "It beats the grocery store"
          with a link to the cut-by-cut comparison, and the two why cards */}
      <section className="page cut-map-section">
        <div className="wide">
          <div className="diagram-card cut-map-card">
            <SteerMap active={active} onPick={(k) => { setActive(k); setOpenPrimal(k); }} />
            <p className="diagram-hint">Tap a section to see what it yields in a quarter, half, or whole.</p>
          </div>
          <div className="section-head why-head">
            <h2 className="d">It beats the grocery store</h2>
            <Link className="why-head-link" to="/how-it-works#cut-by-cut">See the cut-by-cut comparison →</Link>
          </div>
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

      {/* one price strip, on a full-width Antique cream band */}
      <section className="page price-band">
        <div className="wide dark-panel price-box">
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

      {/* family photo, edge to edge with no frame: Elizabeth Santo Photography, 2V3A1043 */}
      <section className="feature-photo-section">
        <figure className="feature-photo">
          <img
            src={ASSET("photos/boy-in-the-ranch-truck.jpg")}
            alt="A smiling young boy rides beside a rancher in a black hat, looking out over the prairie from the ranch truck."
            loading="lazy"
          />
        </figure>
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

      <CutDialog primal={open} onClose={() => setOpenPrimal(null)} />
    </main>
  );
}
