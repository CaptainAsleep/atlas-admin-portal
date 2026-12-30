import { useEffect, useState } from "react";
import { ChevronRight, RefreshCw, Search, UserCircle2, X } from "lucide-react";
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
export const SKIN_NAMES = {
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
//
// Each user here is { uid, appearance }; each skin doc is { id, uid, via,
// acquiredAt }. Besides the counts, usingList/ownerList keep who's behind
// each number, for the per-skin player list (click a skin).
export function summarizeSkinUsage(users, skinDocs) {
  const using = {};
  const usingList = {};
  let noSavedLook = 0;
  for (const u of users) {
    let look = typeof u.appearance === "string" && u.appearance ? u.appearance : null;
    const saved = !!look;
    if (!look) { noSavedLook += 1; look = "light"; }
    using[look] = (using[look] || 0) + 1;
    (usingList[look] = usingList[look] || []).push({ uid: u.uid, noSavedLook: !saved });
  }
  let owners = null;
  let ownerList = null;
  if (skinDocs) {
    const byId = {};
    for (const d of skinDocs) {
      if (!d.uid) continue;
      const m = (byId[d.id] = byId[d.id] || new Map());
      if (!m.has(d.uid)) m.set(d.uid, { uid: d.uid, via: d.via || null, acquiredAt: d.acquiredAt || null });
    }
    owners = Object.fromEntries(Object.entries(byId).map(([id, m]) => [id, m.size]));
    ownerList = Object.fromEntries(Object.entries(byId).map(([id, m]) => [id, [...m.values()]]));
  }
  const ids = [...new Set([...Object.keys(SKIN_NAMES), ...Object.keys(using), ...Object.keys(owners || {})])];
  return { using, owners, usingList, ownerList, noSavedLook, players: users.length, ids };
}

// How a player got a skin, from the ownership doc's `via` (functions/skins.js
// and scripts/grant-skin.mjs in atlas-players-app).
const GOT_IT_VIA = { single: "Bought", bundle: "Bought (bundle)", addon: "Booking add-on", event: "Event perk", gift: "Gift" };

// The open skin lives in the hash (#skins?skin=m81), so Back from a
// player's account lands on the same list again.
function skinFromHash() {
  const q = (window.location.hash.split("?")[1] || "");
  return new URLSearchParams(q).get("skin");
}
// Opening adds a history entry (so Back closes it); closing replaces it.
function setSkinHash(id) {
  const next = id ? `#skins?skin=${encodeURIComponent(id)}` : "#skins";
  if (window.location.hash === next) return;
  if (id) window.history.pushState(null, "", next);
  else window.history.replaceState(null, "", next);
}

function PlayerLine({ uid, profiles, emails, tags }) {
  const p = profiles?.[uid];
  const name = p?.callsign || emails?.[uid] || "Player";
  return (
    <li className="flex items-center gap-3 py-2 border-t border-cream-dim first:border-t-0">
      {p?.avatarUrl ? (
        <img src={p.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
      ) : (
        <UserCircle2 size={26} className="text-ink-soft flex-shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        {p ? (
          <a href={`#players?player=${encodeURIComponent(uid)}`} className="font-medium text-navy hover:text-accent truncate block" title="Open this player's account">
            {name}
          </a>
        ) : (
          <span className="font-medium text-navy truncate block" title="No public profile, so no account page to open">{name}</span>
        )}
        <div className="text-[11px] text-ink-soft truncate">
          {[p?.teamName, emails?.[uid]].filter(Boolean).join(" · ") || "—"}
        </div>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap justify-end gap-1 flex-shrink-0 max-w-[45%]">
          {tags.map((t) => (
            <span key={t.text} className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${t.warn ? "text-negative border-negative/30 bg-negative/5" : "text-ink-soft border-cream-line bg-cream"}`}>
              {t.text}
            </span>
          ))}
        </div>
      )}
    </li>
  );
}

// Click a skin in the Skin usage table to open this: who has it on now and
// who owns it. Light and Dark belong to every account, so their Own it tab
// is a note rather than a list of every player.
function SkinPlayersModal({ skinId, usage, profiles, emails, onClose }) {
  const free = FREE_LOOKS.includes(skinId);
  const usingRows = usage.usingList[skinId] || [];
  const ownerRows = usage.ownerList ? usage.ownerList[skinId] || [] : null;
  const [tab, setTab] = useState("using");
  const [search, setSearch] = useState("");
  const usingSet = new Set(usingRows.map((r) => r.uid));
  const ownerSet = ownerRows ? new Set(ownerRows.map((r) => r.uid)) : null;
  const nameOf = (uid) => (profiles?.[uid]?.callsign || emails?.[uid] || "Player");
  const matches = (uid) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const p = profiles?.[uid];
    return `${p?.callsign || ""} ${p?.teamName || ""} ${emails?.[uid] || ""}`.toLowerCase().includes(q);
  };
  const byName = (a, b) => nameOf(a.uid).localeCompare(nameOf(b.uid), undefined, { sensitivity: "base" });
  const date = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

  const rows = tab === "using" ? usingRows : ownerRows || [];
  const shown = rows.filter((r) => matches(r.uid)).sort(byName);

  const tagsFor = (r) => {
    const t = [];
    if (tab === "using") {
      if (r.noSavedLook) t.push({ text: "No look saved" });
      // Wearing a paid skin with no ownership doc shouldn't happen; flag it.
      if (!free && ownerSet && !ownerSet.has(r.uid)) t.push({ text: "Doesn't own it", warn: true });
    } else {
      const via = GOT_IT_VIA[r.via] || (r.via ? r.via : null);
      const d = date(r.acquiredAt);
      if (via || d) t.push({ text: [via, d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null].filter(Boolean).join(" · ") });
      if (usingSet.has(r.uid)) t.push({ text: "Using now" });
    }
    return t;
  };

  const TabBtn = ({ k, label, n }) => (
    <button
      onClick={() => setTab(k)}
      className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${tab === k ? "bg-navy text-white border-navy" : "bg-cream text-ink-soft border-cream-line hover:text-navy"}`}
    >
      {label} <span className={tab === k ? "text-white/80" : "text-ink-soft"}>({n})</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-30 bg-navy/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-cream-line px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-navy text-lg">{SKIN_NAMES[skinId] || skinId}</h2>
            {SKIN_NOTE[skinId] && <div className="text-xs text-ink-soft">{SKIN_NOTE[skinId]}</div>}
          </div>
          <button onClick={onClose} className="text-ink-soft hover:text-navy" title="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pt-4 flex flex-wrap items-center gap-2">
          <TabBtn k="using" label="Using now" n={usingRows.length} />
          <TabBtn k="owners" label="Own it" n={free ? "everyone" : ownerRows ? ownerRows.length : "—"} />
        </div>
        {!(tab === "owners" && (free || !ownerRows)) && (
          <div className="px-6 pt-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search callsign, team, or email…"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-cream-line bg-cream focus:outline-none focus:border-accent"
              />
            </div>
          </div>
        )}
        <div className="px-6 py-3 overflow-y-auto">
          {tab === "using" && skinId === "light" && usage.noSavedLook > 0 && (
            <p className="text-xs text-ink-soft mb-2">Includes {usage.noSavedLook} account{usage.noSavedLook === 1 ? "" : "s"} that never saved a look, which show Light.</p>
          )}
          {tab === "owners" && free ? (
            <p className="text-sm text-ink-soft py-4">{SKIN_NAMES[skinId]} is free, so every account has it. Using now shows who has it on.</p>
          ) : tab === "owners" && !ownerRows ? (
            <p className="text-sm text-negative py-4">Couldn't read skin ownership. The player app's Firestore rules need the skins admin-read rule deployed.</p>
          ) : shown.length === 0 ? (
            <p className="text-sm text-ink-soft py-4">{search ? "No players match." : tab === "using" ? "Nobody has this on right now." : "Nobody owns this yet."}</p>
          ) : (
            <ul>
              {shown.map((r) => (
                <PlayerLine key={r.uid} uid={r.uid} profiles={profiles} emails={emails} tags={tagsFor(r)} />
              ))}
            </ul>
          )}
        </div>
        <div className="px-6 py-3 border-t border-cream-line text-[11px] text-ink-soft">
          Click a callsign to open that player's account.
        </div>
      </div>
    </div>
  );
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
  // uid -> { callsign, avatarUrl, teamName } (publicProfiles) and uid -> email
  // (users), to show who's behind each skin.
  const [profiles, setProfiles] = useState(null);
  const [emails, setEmails] = useState({});
  const [openSkin, setOpenSkin] = useState(skinFromHash);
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
      // Callsign, avatar and team for the per-skin player list (public-read).
      // Best-effort: without it the list falls back to email.
      getDocs(collection(db, "publicProfiles")).catch((err) => {
        console.error("publicProfiles load failed:", err);
        return null;
      }),
    ])
      .then(([p, u, s, pp]) => {
        setPurchases(p.docs.map((d) => ({ id: d.id, ...d.data() })));
        const users = u.docs.map((d) => ({ uid: d.id, ...d.data() }));
        setAlerts(users.filter((x) => x.skinDropAlerts === true).length);
        setEmails(Object.fromEntries(users.map((x) => [x.uid, x.email || null])));
        setProfiles(pp ? Object.fromEntries(pp.docs.map((d) => {
          const x = d.data();
          return [d.id, { callsign: x.callsign || "Player", avatarUrl: x.avatarUrl || null, teamName: x.teamName || null }];
        })) : null);
        const skinDocs = s ? s.docs.map((d) => {
          const x = d.data();
          return { id: d.id, uid: d.ref.parent.parent?.id, via: x.via || null, acquiredAt: x.acquiredAt || null };
        }) : null;
        setUsage(summarizeSkinUsage(users.map((x) => ({ uid: x.uid, appearance: x.appearance })), skinDocs));
      })
      .catch((err) => { console.error("SkinsPage load failed:", err); setError("Couldn't load skin data."); })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  // Back/forward between #skins and #skins?skin=… opens/closes the list.
  useEffect(() => {
    const onHash = () => setOpenSkin(skinFromHash());
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => { window.removeEventListener("hashchange", onHash); window.removeEventListener("popstate", onHash); };
  }, []);
  const openList = (id) => { setSkinHash(id); setOpenSkin(id); };
  const closeList = () => { setSkinHash(null); setOpenSkin(null); };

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
                  {" "}Click a skin to see the players.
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
                      <tr
                        key={id}
                        onClick={() => openList(id)}
                        className="border-t border-cream-dim cursor-pointer hover:bg-cream"
                        title="See who's using and who owns this skin"
                      >
                        <td className="py-2 pr-3 text-navy">
                          <button onClick={(e) => { e.stopPropagation(); openList(id); }} className="inline-flex items-center gap-1 font-medium text-navy hover:text-accent text-left">
                            {SKIN_NAMES[id] || id}
                            <ChevronRight size={14} className="text-ink-soft" />
                          </button>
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
      {usage && openSkin && (
        <SkinPlayersModal key={openSkin} skinId={openSkin} usage={usage} profiles={profiles} emails={emails} onClose={closeList} />
      )}
    </div>
  );
}
