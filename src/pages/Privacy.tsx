import { RANCH_CONTACT, PAYABLE_TO, PROCESSOR } from "../data/config";

/* What the site keeps about visitors and who else sees it. Google's
   Analytics terms ask that visitors be told it's in use; this is that
   note, in plain words. Keep it in step with src/lib/analytics.ts. */
export default function Privacy() {
  return (
    <main>
      <section className="page section">
        <div className="wide" style={{ maxWidth: 720 }}>
          <div className="script" style={{ marginBottom: "var(--space-sm)" }}>Privacy</div>
          <h1 className="d" style={{ marginBottom: "var(--space-md)" }}>What we keep, and why</h1>
          <p>
            We count visits with Google Analytics so we know which pages help people and how they
            found us: the pages viewed, the rough area a visit came from, the kind of device, and the
            site or link that sent it. Google Analytics sets a cookie to tell one visit from the next.
            We never send it your name, email or order code. The site's fonts also load from Google.
          </p>
          <p>
            When you order, your details go only where the order needs them: to the ranch, to {PROCESSOR.name} to
            cut and package your beef, and to Stripe to take payment for {PAYABLE_TO} (we never see your card
            number). If you ask us to invite friends to your group, we send those invites by email and by text
            through Twilio.
          </p>
          <p>We don't run ads, and we never sell anyone's information.</p>
          <p>
            Questions, or want something removed? Email <a href={`mailto:${RANCH_CONTACT.email}`}>{RANCH_CONTACT.email}</a>.
          </p>
        </div>
      </section>
    </main>
  );
}
