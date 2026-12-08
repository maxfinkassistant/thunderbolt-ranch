/* Google Analytics (GA4), live site only. It never loads on the dev
   server, a preview link, the demo, or the Ranch Office, and not at all
   until the measurement ID below is filled in. The live site uses hash
   links (/#/pricing); GA is sent the route itself (/pricing), so each
   page shows up under its own name. The weekly email reads these
   numbers back (apps-script/Code.gs, weeklyReport_). */

/** From Google Analytics → Admin → Data streams → thunderboltbeef.com. */
export const GA_MEASUREMENT_ID = "G-2VZQ442NB6";

const LIVE_HOSTS = ["thunderboltbeef.com", "www.thunderboltbeef.com"];

export function shouldTrack(host: string, pathname: string, id: string = GA_MEASUREMENT_ID): boolean {
  return !!id && LIVE_HOSTS.includes(host) && !pathname.startsWith("/customers");
}

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag; [optOut: `ga-disable-${string}`]: boolean } }

/** The route, with any order code dropped: a code opens that customer's
    pages, so it never goes to Google. */
export function pagePath(pathname: string): string {
  return pathname.replace(/^\/(order\/confirmed|track|confirm)\/[^/]+$/, "/$1");
}

function load(id: string): Gtag {
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer!.push(arguments); };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.appendChild(s);
    window.gtag("js", new Date());
    /* page views are sent by hand, one per route change */
    window.gtag("config", id, { send_page_view: false });
  }
  return window.gtag;
}

/** One page view for the route now showing. The real query string rides
    along, so a tagged link (?utm_campaign=business-profile) is credited.
    In the Ranch Office, GA's own opt-out switch silences a tag that's
    already loaded (someone clicked in from the storefront). */
export function trackPage(pathname: string, title: string, id: string = GA_MEASUREMENT_ID): void {
  if (!id) return;
  window[`ga-disable-${id}`] = pathname.startsWith("/customers");
  if (!shouldTrack(window.location.hostname, pathname, id)) return;
  const path = pagePath(pathname);
  load(id)("event", "page_view", {
    page_location: window.location.origin + path + window.location.search,
    page_title: title,
  });
}
