import { RANCH_CONTACT, PAYABLE_TO } from "../data/config";

/* What the site keeps about visitors. Google's Analytics terms ask that
   visitors be told it's in use; this is that note, in plain words. */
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
            It doesn't tell us who you are.
          </p>
          <p>
            When you order, your name, email, phone, address and cut sheet go to the ranch and to
            Colorado Custom Meat Co, who cuts your beef. Payments go through Stripe to {PAYABLE_TO};
            we never see your card number.
          </p>
          <p>We don't run ads, and we don't sell or share anyone's information.</p>
          <p>
            Questions, or want something removed? Email <a href={`mailto:${RANCH_CONTACT.email}`}>{RANCH_CONTACT.email}</a>.
          </p>
        </div>
      </section>
    </main>
  );
}
