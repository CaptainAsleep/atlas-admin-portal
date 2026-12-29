import { useEffect, useState } from "react";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { collection, collectionGroup, getDocs } from "firebase/firestore";
import { db } from "./lib/firebase";

// #skins (2026-11-09): paid-skin sales. Reads skinPurchases (one record per
// paid Stripe session that granted skins — written only by the webhook,
// readable only by the admin) and counts players with "Notify me" on.
// Scope: project doc claude/atlas-skins-scope.md.
//
// Revenue here is GROSS. Stripe fees are ESTIMATED with the standard
// formula — real fees live in Stripe, not Firestore:
//   single / bundle (its own payment): 2.9% + 30c
//   add-on (rides on a booking whose 30c is already paid): 2.9%

// Display names; keep in sync with functions/skins.js in atlas-players-app.
// Light and Dark are the free looks every player has.
const FREE_LOOKS = ["light", "dark"];
const SKIN_NAMES = {
  light: "Light",
  dark: "Dark",
  ridgeline: "Ridgeline",
  "ridgeline-black": "Ridgeline Black",
  m81: "M81 Woodland",
  gunmetal: "Gun Metal",
  neon: "Neon",
  "black-ice": "Black Ice",
  "midnight-camo": "Midnight Camo",
  "forest-bronze": "Forest & Bronze",
  "tokyo-night": "Tokyo Night",
  ucp: "Universal Camo Pattern",
  "black-mire": "Black Mire",
};
const SKIN_NOTE = { light: "Free", dark: "Free", "black-mire": "Black Mire ticket perk" };
const VIA = ["single", "bundle", "addon"];
const VIA_LABEL = { single: "Single", bundle: "Bundle", addon: "Booking add-on" };

export const estFeeCents = (p) => Math.round((p.amountCents || 0) * 0.029) + (p.via === "addon" ? 0 : 30);
const money = (c) => `$${(c / 100).toFixed(2)}`;
const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
const monthKey = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` : "unknown");
const monthLabel = (k) => (k === "unknown" ? "Unknown" : new Date(`${k}-15T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" }));

export function summarizeSkinPurchases(purchases) {
  const totals = { gross: 0, fees: 0, count: purchases.length, byVia: { single: 0, bundle: 0, addon: 0 } };
  const months = {};
  for (const p of purchases) {
    const via = VIA.includes(p.via) ? p.via : "single";
    const amt = p.amountCents || 0;
    const fee = estFeeCents({ ...p, via });
    totals.gross += amt;
    totals.fees += fee;
    totals.byVia[via] += amt;
    const k = monthKey(toDate(p.createdAt));
    months[k] = months[k] || { single: 0, bundle: 0, addon: 0, gross: 0, fees: 0, count: 0 };
    months[k][via] += amt;
    months[k].gross += amt;
    months[k].fees += fee;
    months[k].count += 1;
  }
  return { totals, months: Object.entries(months).sort((a, b) => (a[0] < b[0] ? 1 : -1)) };
}

// #skins usage (2026-12-29): who has which look on right now, and who owns
// each paid skin.
//   Using now = users/{uid}.appearance, the look saved on the account. An
//     account with no saved look shows Light, so it counts as Light (the
//     player app only stops at no saved look for Light; Dark and skins are
//     always copied up to the account).
//   Own it = users/{uid}/skins/{skinId} docs, read with a collectionGroup
//     query. Covers purchases, gifts and event perks alike. Needs the
//     {path=**}/skins admin-read rule in atlas-players-app's firestore.rules;
//     until that's deployed this column shows a dash.
export function summarizeSkinUsage(users, skinDocs) {
  const using = {};
  let noSavedLook = 0;
  for (const u of users) {
    let look = typeof u.appearance === "string" && u.appearance ? u.appearance : null;
    if (!look) { noSavedLook += 1; look = "light"; }
    using[look] = (using[look] || 0) + 1;
  }
  let owners = null;
  if (skinDocs) {
    const sets = {};
    for (const d of skinDocs) {
      if (!d.uid) continue;
      (sets[d.id] = sets[d.id] || new Set()).add(d.uid);
    }
    owners = Object.fromEntries(Object.entries(sets).map(([id, s]) => [id, s.size]));
  }
  const ids = [...new Set([...Object.keys(SKIN_NAMES), ...Object.keys(using), ...Object.keys(owners || {})])];
  return { using, owners, noSavedLook, players: users.length, ids };
}

function Stat({ label, value, sub }) {
  return (
    <div className="bg-white rounded-2xl shadow-md p-5">
      <div className="text-sm text-ink-soft">{label}</div>
      <div className="font-display font-bold text-navy text-2xl">{value}</div>
      {sub && <div className="text-xs text-ink-soft mt-1">{sub}</div>}
    </div>
  );
}

export default function SkinsPage({ onBack }) {
  const [purchases, setPurchases] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    setError("");
    Promise.all([
      getDocs(collection(db, "skinPurchases")),
      // Every account: the equipped look and the "Notify me" count both
      // come from users/{uid}, which the admin can read.
      getDocs(collection(db, "users")),
      // Ownership docs. Best-effort: a permission error here (rules not yet
      // deployed) only blanks the "Own it" column.
      getDocs(collectionGroup(db, "skins")).catch((err) => {
        console.error("skins collectionGroup load failed:", err);
        return null;
      }),
    ])
      .then(([p, u, s]) => {
        setPurchases(p.docs.map((d) => ({ id: d.id, ...d.data() })));
        const users = u.docs.map((d) => d.data());
        setAlerts(users.filter((x) => x.skinDropAlerts === true).length);
        const skinDocs = s ? s.docs.map((d) => ({ id: d.id, uid: d.ref.parent.parent?.id })) : null;
        setUsage(summarizeSkinUsage(users, skinDocs));
      })
      .catch((err) => { console.error("SkinsPage load failed:", err); setError("Couldn't load skin data."); })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const sum = purchases ? summarizeSkinPurchases(purchases) : null;

  return (
    <div className="font-body">
      {/* Title and navigation live in the app shell (AdminLayout) now;
          this page keeps only its own Refresh. */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 flex justify-end">
        <button onClick={load} className="btn-depth" title="Refresh">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        <p className="text-sm text-ink mb-6 max-w-3xl">
          Gross skin revenue from Atlas's own records. Stripe fees are estimates (2.9% + 30¢ for an Appearance-screen purchase,
          2.9% for a booking add-on, whose 30¢ the booking already paid) — exact fees are in Stripe.
        </p>
        {error && <p className="text-negative text-sm mb-4">{error}</p>}
        {!error && !sum && <p className="text-ink-soft text-sm">Loading…</p>}
        {sum && (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <Stat label="Gross revenue" value={money(sum.totals.gross)} sub={`${sum.totals.count} purchase${sum.totals.count === 1 ? "" : "s"}`} />
              <Stat label="Est. Stripe fees" value={money(sum.totals.fees)} sub="estimate" />
              <Stat label="Est. net" value={money(sum.totals.gross - sum.totals.fees)} />
              <Stat label={'"Notify me" on'} value={alerts ?? "—"} sub="players waiting on the next drop" />
            </section>

            <section className="bg-white rounded-2xl shadow-md p-5 mb-6">
              <h2 className="font-display font-bold text-navy mb-3">By channel</h2>
              <div className="flex gap-8 text-sm flex-wrap">
                {VIA.map((v) => (
                  <div key={v}><div className="text-ink-soft">{VIA_LABEL[v]}</div><div className="font-display font-bold text-navy text-lg">{money(sum.totals.byVia[v])}</div></div>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-2xl shadow-md p-5 mb-6 overflow-x-auto">
              <h2 className="font-display font-bold text-navy mb-3">By month</h2>
              {sum.months.length === 0 ? (
                <p className="text-sm text-ink-soft">No skin sales yet.</p>
              ) : (
                <>
                <div className="md:hidden flex flex-col gap-2.5">
                  {sum.months.map(([k, m]) => (
                    <div key={k} className="row-card">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="font-semibold text-navy text-[15px]">{monthLabel(k)}</div>
                        <div className="font-semibold text-navy">{money(m.gross)}</div>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 pt-3 border-t border-cream-dim">
                        {VIA.map((v) => (
                          <div key={v}><dt className="text-[11px] font-medium text-ink-soft">{VIA_LABEL[v]}</dt><dd className="text-sm text-ink">{money(m[v])}</dd></div>
                        ))}
                        <div><dt className="text-[11px] font-medium text-ink-soft">Est. fees</dt><dd className="text-sm text-ink-soft">{money(m.fees)}</dd></div>
                        <div><dt className="text-[11px] font-medium text-ink-soft">Est. net</dt><dd className="text-sm text-ink">{money(m.gross - m.fees)}</dd></div>
                      </dl>
                    </div>
                  ))}
                </div>
                <table className="hidden md:table w-full text-sm min-w-[640px]">
                  <thead>
                    <tr className="text-left text-ink-soft">
                      <th className="py-2 pr-3 font-medium">Month</th>
                      {VIA.map((v) => <th key={v} className="py-2 pr-3 font-medium text-right">{VIA_LABEL[v]}</th>)}
                      <th className="py-2 pr-3 font-medium text-right">Gross</th>
                      <th className="py-2 pr-3 font-medium text-right">Est. fees</th>
                      <th className="py-2 font-medium text-right">Est. net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sum.months.map(([k, m]) => (
                      <tr key={k} className="border-t border-cream-dim">
                        <td className="py-2 pr-3 text-navy font-medium">{monthLabel(k)}</td>
                        {VIA.map((v) => <td key={v} className="py-2 pr-3 text-right">{money(m[v])}</td>)}
                        <td className="py-2 pr-3 text-right font-medium text-navy">{money(m.gross)}</td>
                        <td className="py-2 pr-3 text-right text-ink-soft">{money(m.fees)}</td>
                        <td className="py-2 text-right">{money(m.gross - m.fees)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </>
              )}
            </section>

            {usage && (
              <section className="bg-white rounded-2xl shadow-md p-5">
                <h2 className="font-display font-bold text-navy mb-1">Skin usage</h2>
                <p className="text-xs text-ink-soft mb-3 max-w-3xl">
                  <span className="font-medium text-ink">Using now</span> is the look each player has on, out of {usage.players} account{usage.players === 1 ? "" : "s"}.
                  {usage.noSavedLook > 0 && ` Light includes ${usage.noSavedLook} account${usage.noSavedLook === 1 ? "" : "s"} with no saved look, which show Light.`}
                  {" "}<span className="font-medium text-ink">Own it</span> counts players who have the skin, however they got it (bought, gifted or a ticket perk). Light and Dark are free for everyone.
                </p>
                {!usage.owners && (
                  <p className="text-xs text-negative mb-3">Couldn't read skin ownership. The player app's Firestore rules need the skins admin-read rule deployed.</p>
                )}
                <table className="w-full text-sm max-w-xl">
                  <thead>
                    <tr className="text-left text-ink-soft">
                      <th className="py-2 pr-3 font-medium">Skin</th>
                      <th className="py-2 pr-3 font-medium text-right">Using now</th>
                      <th className="py-2 font-medium text-right">Own it</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.ids.map((id) => (
                      <tr key={id} className="border-t border-cream-dim">
                        <td className="py-2 pr-3 text-navy">
                          {SKIN_NAMES[id] || id}
                          {SKIN_NOTE[id] && <span className="ml-2 text-xs text-ink-soft">{SKIN_NOTE[id]}</span>}
                        </td>
                        <td className="py-2 pr-3 text-right font-medium">{usage.using[id] || 0}</td>
                        <td className="py-2 text-right font-medium">
                          {FREE_LOOKS.includes(id) ? <span className="text-ink-soft">Everyone</span> : usage.owners ? usage.owners[id] || 0 : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
