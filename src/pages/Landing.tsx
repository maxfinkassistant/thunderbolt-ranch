import { Link } from "react-router-dom";
import SteerTracker from "../components/SteerTracker";
import SplitSteerBand from "../components/SplitSteerBand";
import {
  TAKEHOME_RATE_EST, USDA_CHOICE,
  STORY_STATEMENT, STORY_STATEMENT_TURN, STORY, QUALITY, ASSET,
  money2,
} from "../data/config";

export default function Landing() {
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

      {/* intro, centred under the header photo: a serif statement, a short gold rule, the
          story in smaller type, then the steer counter */}
      <section className="page intro">
        <div className="intro-inner rise">
          <p className="d intro-statement">
            {STORY_STATEMENT} <span className="intro-turn">{STORY_STATEMENT_TURN}</span>
          </p>
          <span className="intro-rule" aria-hidden="true" />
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
              Pasture-raised on our ranch, grain-finished in our own pens, and cut at
              Colorado Custom in Kersey. We own every animal from conception to
              harvest: no sale barns, no middlemen.
            </p>
            {/* a way into How It Works every screen or so down the page */}
            <div className="photo-band-actions">
              <Link to="/how-it-works" className="btn btn-ghost btn-big">How it works</Link>
            </div>
          </div>
        </div>
      </section>

      {/* "It beats the grocery store", with a link to the cut-by-cut comparison, and the two
          why cards. The cut map over the cow photo (2V3A1222) that sat above them is now only
          on How It Works ("What comes out of one animal") and the order form. */}
      <section className="page cut-map-section">
        <div className="wide">
          <div className="section-head why-head">
            <h2 className="d">It beats the grocery store</h2>
            <Link className="why-head-link" to="/pricing#cut-by-cut">See the cut-by-cut comparison →</Link>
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
                Grocery beef passes through a packer, a distributor, a truck, and a store, and
                each one takes a cut. Ours goes from our pasture to a butcher twenty minutes up
                the road, then to your freezer. The savings stay with you.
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
                one Angus, typically Choice or Prime, dry-aged 14 days, and cut to your sheet. And
                you know the ranch it came from.
              </p>
            </div>
          </div>
          <div className="home-actions">
            <Link to="/how-it-works" className="btn btn-ghost btn-big">How it works</Link>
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
              Estimated take-home price on a whole. Halves and quarters run a little more. Cutting,
              wrapping, and freezing included.
            </p>
          </div>
          <div>
            <span className="tag">The grocery store</span>
            <div className="d" style={{ fontSize: "clamp(2rem,3.5vw,2.8rem)", lineHeight: 1 }}>
              {money2(USDA_CHOICE)}/lb
            </div>
            <p className="dim">
              USDA national retail average for Choice beef, April 2026.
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
        {/* the ways into Pricing and How It Works from home (phones have no header links) */}
        <div className="wide price-band-actions home-actions">
          <Link to="/pricing" className="btn btn-ghost btn-big">See pricing</Link>
          <Link to="/how-it-works" className="btn btn-ghost btn-big">How it works</Link>
        </div>
      </section>

      {/* ordering with friends, highlighted right under the prices: the same band as on
          How It Works, with the gold edge and an order button */}
      <section className="page friends-band">
        <div className="wide">
          <SplitSteerBand orderButton />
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
    </main>
  );
}
