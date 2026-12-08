/* "3 of 7 steers already reserved" — one small steer per animal in
   the season, each filling up as its shares are spoken for. */

import { useId } from "react";
import { SEASONS, CURRENT_SEASON, NEXT_SEASON } from "../data/config";
import { useAvailability, seasonFull, steerCount } from "../lib/availability";
import SteerCount from "./SteerCount";

/* A steer in profile, drawn as one soft outline (Elizabeth's round 1
   design): straight back, head up with an ear, two legs at each end and
   a hanging tail. Facing right; drawn in a 100 × 60 box. */
const BODY = [
  "M 20 15.6",
  "C 34 14.6, 52 16, 68 15",                        // back
  "C 72 14.5, 76 12, 79 10",                        // withers up to the poll
  "C 80 8, 81.5 7, 83 8",                           // ear
  "C 84 9, 85 10, 86 10.5",
  "C 90 12, 94 17, 96.5 21.5",                      // face
  "C 97.5 23.5, 96.5 26, 94 26",                    // muzzle
  "C 91 26, 88 25.5, 85.5 24.5",                    // jaw
  "C 82 27, 78.5 31, 76 36",                        // throat and dewlap
  "L 74.5 57 L 70.5 57 L 70 47 L 68.5 47 L 68 57 L 64 57 L 64 41", // front legs
  "C 55 43, 45 43, 37 41",                          // belly
  "L 36 57 L 32 57 L 31.5 48 L 30 48 L 29.5 57 L 25.5 57", // hind legs
  "C 25 52, 23.5 47, 21.5 43",                      // hock
  "C 17.5 37, 14 27, 15 21",                        // thigh
  "C 15.6 18, 17.4 16.2, 20 15.6 Z",                // rounded rump
].join(" ");
const TAIL = "M 15.4 20 C 11.5 26, 11 35, 12.5 46";
const TUFT = "M 11 45 Q 12.6 52 14.2 45 Z";
const BOX = { x: 9, y: 5, w: 90, h: 54 };

function SteerIcon({ fill }: { fill: number }) {
  const clip = useId();
  return (
    <svg viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <path className="ts-tail" d={TAIL} />
      <path className="ts-tuft" d={TUFT} />
      <g className="ts-open">
        <path d={BODY} />
      </g>
      <rect className="ts-fill" clipPath={`url(#${clip})`} x={BOX.x} y={BOX.y} width={BOX.w * fill} height={BOX.h} />
    </svg>
  );
}

/* Rows of steers rather than one long line, so each one is big enough
   to read. The icons are wider than tall, so aim a bit wider than a
   square, and prefer a column count that leaves no ragged last row:
   20 → 4 rows of 5, 12 → 3 of 4, 16 → 4 of 4. */
function herdColumns(n: number): number {
  if (n <= 6) return n;
  const target = Math.sqrt(n * 1.6);
  const even = [3, 4, 5, 6, 7, 8].filter((c) => n % c === 0);
  return even.length
    ? even.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
    : Math.ceil(target);
}

/* `columns` lets a page lay the herd out in a different number of columns
   (the home page uses one long, small row); without it nothing changes. */
export default function SteerTracker({ compact = false, columns }: { compact?: boolean; columns?: number }) {
  const a = useAvailability();
  const season = SEASONS[CURRENT_SEASON];
  const next = SEASONS[NEXT_SEASON];
  const full = seasonFull(a);
  const capacity = Math.max(1, Math.round(a.capacity));
  const reserved = Math.min(a.reserved, capacity);
  const count = steerCount(reserved);

  const headline = !a.known
    ? <>{capacity} steers this {season.name}</>
    : full
      ? <>All {capacity} {season.name} steers are reserved</>
      : reserved === 0
        ? <>{capacity} steers this {season.name}. Claim yours.</>
        : <><b><SteerCount n={reserved} /></b> of {capacity} steers already reserved</>;

  return (
    <div className={"tracker" + (compact ? " compact" : "")}>
      <span className="tag">{season.label} harvest · pickup est. {season.pickupShort}</span>
      <div className="d tracker-count">{headline}</div>
      <div
        className="tracker-herd"
        role="img"
        aria-label={a.known ? `${count} of ${capacity} steers reserved` : `${capacity} steers this season`}
        style={{ gridTemplateColumns: `repeat(${columns ?? herdColumns(capacity)}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: capacity }, (_, i) => (
          <SteerIcon key={i} fill={a.known ? Math.max(0, Math.min(1, reserved - i)) : 0} />
        ))}
      </div>
      <p className="tracker-note">
        {full ? (
          <>
            New orders are reserved from our <b>{next.name} harvest</b> — pickup {next.pickupText}.
          </>
        ) : (
          <>
            <b>Get yours today.</b> Once all {capacity} are spoken for, new orders are reserved
            from our {next.name} harvest — pickup {next.pickupText}.
          </>
        )}
      </p>
    </div>
  );
}
