import { useEffect, useState } from "react";
import { RefreshCw, Search, UserCircle2 } from "lucide-react";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "./lib/firebase";
import { SKIN_NAMES } from "./SkinsPage.jsx";

// #mini-games (2026-12-30): the Call Your Hits leaderboard. Reads each
// player's personal best from users/{uid}.miniGames.callYourHits, which the
// player app writes as { best, ship } (src/MiniGames.jsx in
// atlas-players-app). Read-only, and no rules change: the admin can already
// read users docs. Scope: project doc claude/atlas-mini-game-scope.md.
//
// Scores come from the player's phone, so they can be faked. This page is
// for looking, not for handing out prizes or discounts.

// Ordering by the score returns only accounts that have one, so this doesn't
// read every user doc.
const BEST = "miniGames.callYourHits.best";
const shipName = (id) => (!id || id === "white" ? "Atlas White" : SKIN_NAMES[id] || id);
const fmt = (n) => Math.round(n).toLocaleString("en-US");

// Highest first; equal scores share a rank (1, 2, 2, 4).
export function rankScores(users) {
  const rows = users
    .map((u) => ({ uid: u.uid, email: u.email || null, best: u.miniGames?.callYourHits?.best, ship: u.miniGames?.callYourHits?.ship || null }))
    .filter((r) => Number.isFinite(r.best) && r.best > 0)
    .sort((a, b) => b.best - a.best);
  rows.forEach((r, i) => { r.rank = i > 0 && rows[i - 1].best === r.best ? rows[i - 1].rank : i + 1; });
  return rows;
}
export function medianScore(rows) {
  if (!rows.length) return null;
  const m = Math.floor(rows.length / 2);
  return rows.length % 2 ? rows[m].best : (rows[m - 1].best + rows[m].best) / 2;
}

function Stat({ label, value }) {
  return (
    <div className="bg-white rounded-2xl shadow-md p-4 sm:p-5">
      <div className="text-xs sm:text-sm text-ink-soft">{label}</div>
      <div className="font-display font-bold text-navy text-xl sm:text-2xl">{value}</div>
    </div>
  );
}

export default function MiniGamesPage() {
  const [rows, setRows] = useState(null);
  const [profiles, setProfiles] = useState({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const snap = await getDocs(query(collection(db, "users"), orderBy(BEST, "desc")));
      const ranked = rankScores(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
      // Callsign, photo and team. Best-effort: a row without one shows the email.
      const found = await Promise.all(ranked.map((r) => getDoc(doc(db, "publicProfiles", r.uid)).catch(() => null)));
      setProfiles(Object.fromEntries(found.filter((d) => d?.exists()).map((d) => [d.id, d.data()])));
      setRows(ranked);
    } catch (err) {
      console.error("MiniGamesPage load failed:", err);
      setError("Couldn't load the leaderboard. Try Refresh.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const q = search.trim().toLowerCase();
  const shown = (rows || []).filter((r) => {
    const p = profiles[r.uid];
    return !q || `${p?.callsign || ""} ${p?.teamName || ""} ${r.email || ""}`.toLowerCase().includes(q);
  });
  const median = rows ? medianScore(rows) : null;

  return (
    <div className="font-body">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 flex justify-end">
        <button onClick={load} disabled={loading} className="btn-depth" title="Refresh">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-5">
        {error && <p className="text-negative text-sm mb-4">{error}</p>}
        {!error && !rows && <p className="text-ink-soft text-sm">Loading…</p>}
        {rows && (
          <>
            <section className="grid grid-cols-3 gap-3 sm:gap-4 mb-6">
              <Stat label="Players ranked" value={fmt(rows.length)} />
              <Stat label="Top score" value={rows.length ? fmt(rows[0].best) : "—"} />
              <Stat label="Median score" value={median == null ? "—" : fmt(median)} />
            </section>
            <section className="bg-white rounded-2xl shadow-md p-5">
              <h2 className="font-display font-bold text-navy">Call Your Hits leaderboard</h2>
              <p className="text-xs text-ink-soft mt-1 mb-4">
                Each player's best score. Scores come from players' phones and can be faked, so don't use them for prizes.
              </p>
              {rows.length > 0 && (
                <div className="relative mb-2">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Search the leaderboard"
                    placeholder="Search callsign, team, or email…"
                    className="w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-cream-line bg-cream focus:outline-none focus:border-accent"
                  />
                </div>
              )}
              {shown.length === 0 ? (
                <p className="text-sm text-ink-soft py-4">{rows.length ? "No players match." : "No scores yet. A player shows up here after their first finished run."}</p>
              ) : (
                <ol>
                  {shown.map((r) => {
                    const p = profiles[r.uid];
                    const name = p?.callsign || r.email || "Player";
                    return (
                      <li key={r.uid} className="flex items-center gap-3 py-2.5 border-t border-cream-dim first:border-t-0">
                        <span className={`w-8 flex-shrink-0 text-right font-display font-bold tabular-nums ${r.rank <= 3 ? "text-navy text-lg" : "text-ink-soft text-sm"}`}>{r.rank}</span>
                        {p?.avatarUrl ? (
                          <img src={p.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <UserCircle2 size={34} strokeWidth={1.5} className="text-ink-soft flex-shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          {p ? (
                            <a href={`#players?player=${encodeURIComponent(r.uid)}`} className="font-medium text-navy hover:text-accent truncate block" title="Open this player's account">{name}</a>
                          ) : (
                            <span className="font-medium text-navy truncate block">{name}</span>
                          )}
                          <div className="text-xs text-ink-soft truncate">{[p?.teamName, `${shipName(r.ship)} ship`].filter(Boolean).join(" · ")}</div>
                        </div>
                        <span className={`flex-shrink-0 font-display font-bold tabular-nums text-navy ${r.rank <= 3 ? "text-lg" : "text-base"}`}>{fmt(r.best)}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
