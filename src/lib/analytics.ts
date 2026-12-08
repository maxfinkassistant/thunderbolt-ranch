/* Google Analytics (GA4), live site only. It never loads on the dev
   server, a preview link, the demo, or the Ranch Office, and not at all
   until the measurement ID below is filled in. The live site uses hash
   links (/#/pricing); GA is sent the route itself (/pricing), so each
   page shows up under its own name. The weekly email reads these
   numbers back (apps-script/Code.gs, weeklyReport_). */

/** From Google Analytics → Admin → Data streams → thunderboltbeef.com. */
export const GA_MEASUREMENT_ID = "";

const LIVE_HOSTS = ["thunderboltbeef.com", "www.thunderboltbeef.com"];

export function shouldTrack(host: string, pathname: string, id: string = GA_MEASUREMENT_ID): boolean {
  return !!id && LIVE_HOSTS.includes(host) && !pathname.startsWith("/customers");
}

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

let loaded = false;
function load(): Gtag {
  if (!loaded) {
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer!.push(arguments); };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(s);
    window.gtag("js", new Date());
    /* page views are sent by hand, one per route change */
    window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });
  }
  return window.gtag!;
}

/** One page view for the route now showing. The real query string rides
    along, so a tagged link (?utm_campaign=business-profile) is credited. */
export function trackPage(pathname: string, title: string): void {
  if (!shouldTrack(window.location.hostname, pathname)) return;
  load()("event", "page_view", {
    page_location: window.location.origin + pathname + window.location.search,
    page_path: pathname,
    page_title: title,
  });
}
