import { Link } from "react-router-dom";
import { SHARES, SHARE_RATES, GROUP_UNLOCK, money2 } from "../data/config";

/* quarters it takes to reach each group tier, minus the organizer */
const friendsToHalf = Math.round(GROUP_UNLOCK.half / SHARES.quarter.frac) - 1;
const friendsToWhole = Math.round(GROUP_UNLOCK.whole / SHARES.quarter.frac) - 1;

/* "Split a steer with friends": the group pricing, shown on How It Works and (with an
   order button, as a highlight) on the home page. Words only; the group logic lives in
   the order form. */
export default function SplitSteerBand({ orderButton = false }: { orderButton?: boolean }) {
  return (
    <div className="split-band">
      <div>
        <span className="script">Split a steer with friends</span>
        <h3 className="d" style={{ marginTop: "var(--space-xs)" }}>Bring {friendsToHalf} friend and you both pay the half rate. Bring {friendsToWhole} and it's the whole rate.</h3>
        <p className="small">
          Every order comes with a code. Friends who order with it join your group, and
          everyone gets the group rate.
        </p>
        {orderButton && (
          <Link to="/order" className="btn btn-solid split-band-btn">Start an order</Link>
        )}
      </div>
      <div className="split-steps">
        <div><b>Just you</b><span>{money2(SHARE_RATES.quarter)}/lb on a quarter</span></div>
        <div><b>+{friendsToHalf} friend</b><span>{money2(SHARE_RATES.half)}/lb for both</span></div>
        <div><b>+{friendsToWhole} friends</b><span>{money2(SHARE_RATES.whole)}/lb for all four</span></div>
      </div>
    </div>
  );
}
