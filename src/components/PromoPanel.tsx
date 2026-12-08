/* The Ranch Office's charity promo codes: one per fundraiser, each with a
   use limit. A code covers an order's own $300 deposit and the $300 still
   comes off that order's bill. Codes are switched off, never deleted, so
   every order keeps the code it was placed with. */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DEPOSIT, money } from "../data/config";
import type { Promo } from "../lib/api";

type Draft = { code: string; charity: string; limit: string; active: boolean; notes: string };
const CODE_FORMAT = /^[A-Z0-9-]{3,24}$/;

function PromoRow({ promo, onSave }: {
  promo?: Promo;
  onSave?: (p: Pick<Promo, "code" | "charity" | "limit" | "active" | "notes">) => Promise<void>;
}) {
  const blank: Draft = { code: "", charity: "", limit: "1", active: true, notes: "" };
  const from = (p?: Promo): Draft => (p ? { code: p.code, charity: p.charity, limit: String(p.limit), active: p.active, notes: p.notes ?? "" } : blank);
  const [d, setD] = useState(() => from(promo));
  const [busy, setBusy] = useState(false);
  useEffect(() => { setD(from(promo)); }, [promo?.code, promo?.charity, promo?.limit, promo?.active, promo?.notes]);

  const code = d.code.trim().toUpperCase();
  const limit = Number(d.limit);
  const codeBad = code !== "" && !CODE_FORMAT.test(code);
  const limitBad = !(Number.isInteger(limit) && limit >= 1);
  const dirty = JSON.stringify(d) !== JSON.stringify(from(promo));
  const label = promo ? `code ${promo.code}` : "new code";
  const readOnly = !onSave;

  const save = async (next: Draft) => {
    if (!onSave) return;
    setBusy(true);
    try {
      await onSave({ code, charity: next.charity.trim(), limit: Number(next.limit), active: next.active, notes: next.notes.trim() });
      if (!promo) setD(blank);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td>
        {promo
          ? <span className="mono">{promo.code}</span>
          : <input className="admin-input mono" value={d.code} placeholder="e.g. WELD-FOOD-BANK" aria-label="Code for new code"
              onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase() })} />}
        {codeBad && <span className="admin-sub" style={{ color: "var(--rust)" }}>Letters, digits and dashes, 3–24</span>}
      </td>
      <td>
        <input className="admin-input" value={d.charity} placeholder="Charity" aria-label={`Charity for ${label}`} disabled={readOnly}
          onChange={(e) => setD({ ...d, charity: e.target.value })} />
      </td>
      <td>
        {promo && <span className="mono">{promo.used} / </span>}
        <input className="admin-input mono" type="number" min="1" step="1" inputMode="numeric" style={{ minWidth: 64, width: 72 }}
          value={d.limit} aria-label={`Use limit for ${label}`} disabled={readOnly}
          onChange={(e) => setD({ ...d, limit: e.target.value })} />
        {promo && promo.used >= promo.limit && <span className="admin-chip">used up</span>}
      </td>
      <td>
        {promo
          ? <button className={"admin-chip" + (d.active ? " done" : "")} disabled={readOnly || busy}
              aria-pressed={d.active} onClick={() => { const next = { ...d, active: !d.active }; setD(next); save(next); }}>
              {d.active ? "on" : "off"}
            </button>
          : <span className="admin-sub">on when saved</span>}
      </td>
      <td>
        <input className="admin-input" value={d.notes} placeholder="Event, date…" aria-label={`Notes for ${label}`} disabled={readOnly}
          onChange={(e) => setD({ ...d, notes: e.target.value })} />
      </td>
      <td>
        {promo?.orders.length
          ? promo.orders.map((c) => <div key={c}><Link className="small mono" to={`/customers/ticket/${c}`}>{c}</Link></div>)
          : <span className="admin-sub">none yet</span>}
      </td>
      <td>
        {!readOnly && (
          <button className="btn btn-ghost" disabled={busy || !dirty || !code || codeBad || !d.charity.trim() || limitBad} onClick={() => save(d)}>
            {busy ? "Saving…" : promo ? "Save" : "Add code"}
          </button>
        )}
      </td>
    </tr>
  );
}

export default function PromoPanel({ promos, ready, onSave }: {
  promos: Promo[];
  ready: boolean;          // the order script knows promo codes
  onSave?: (p: Pick<Promo, "code" | "charity" | "limit" | "active" | "notes">) => Promise<void>;
}) {
  return (
    <div>
      {!ready && (
        <div className="group-note">
          <span className="tag">Setup</span>
          <span>
            Promo codes need the updated order script. Paste the new
            <span className="mono"> apps-script/Code.gs</span> into the Apps Script project and
            deploy a new version — steps are in docs/SETUP-TODAY.md.
          </span>
        </div>
      )}
      <div className="admin-table-wrap">
        <table className="admin-table promos">
          <thead>
            <tr>
              <th>Code</th><th>Charity</th><th>Used / limit</th><th>Active</th><th>Notes</th><th>Orders</th><th></th>
            </tr>
          </thead>
          <tbody>
            {promos.map((p) => <PromoRow key={p.code} promo={p} onSave={onSave} />)}
            {promos.length === 0 && (
              <tr><td colSpan={7} className="mute" style={{ textAlign: "center", padding: "var(--space-xl)" }}>
                No promo codes yet. Add one below for the next fundraiser.
              </td></tr>
            )}
          </tbody>
          {ready && onSave && (
            <tfoot>
              <PromoRow onSave={onSave} />
            </tfoot>
          )}
        </table>
      </div>
      <p className="small mute" style={{ marginTop: "var(--space-sm)" }}>
        Each code covers one order's own {money(DEPOSIT)} deposit, and the {money(DEPOSIT)} comes off that order's bill.
        It doesn't cover a $600 group deposit. Set an auction prize to 1 use. Share
        <span className="mono"> thunderboltbeef.com/#/order?promo=CODE</span> and the code is filled in.
        A used-up code stops working; switch a code off to stop it early.
      </p>
    </div>
  );
}
