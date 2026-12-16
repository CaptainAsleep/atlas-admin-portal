import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, AlertTriangle } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "./lib/firebase";
import { RowCard, CardList } from "./MobileCards.jsx";

// #events (2026-12-15): every event (field + Major) with its current
// status, so Michael can see at a glance what's a draft, live, past,
// waiting on a venue, canceled or deleted. Read-only. Majors whose
// organizer has no payouts get a flag: since 2026-12-14 they can't
// publish (publishMajorEvent), but events published before that stay live.

const toDate = (v) => {
  if (!v) return null;
  if (v.toDate) return v.toDate();
  const s = String(v);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T12:00:00") : new Date(s);
  return isNaN(d) ? null : d;
};
const fmt = (d) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");

// Order matters: the first match wins.
function statusOf(e) {
  if (e.deleted) return "deleted";
  if (e.canceled) return "canceled";
  const vr = e.venueRequest?.status;
  if (e.draft && vr === "pending") return "venue_pending";
  if (e.draft && vr === "countered") return "venue_countered";
  if (e.draft && vr === "declined") return "venue_declined";
  if (e.draft) return "draft";
  const end = toDate(e.endDate) || toDate(e.date);
  if (!end) return "live";
  const endOfDay = new Date(end); endOfDay.setHours(23, 59, 59, 999);
  return endOfDay < new Date() ? "past" : "live";
}

const STATUS = {
  live:            { label: "Live",             cls: "bg-[#E3F2E8] text-[#1E7A3C]" },
  draft:           { label: "Draft",            cls: "bg-[#ECEDEF] text-[#4A4F57]" },
  venue_pending:   { label: "Awaiting venue",   cls: "bg-[#FFF3DC] text-[#9A6400]" },
  venue_countered: { label: "Venue countered",  cls: "bg-[#FFF3DC] text-[#9A6400]" },
  venue_declined:  { label: "Venue declined",   cls: "bg-[#FBE5E3] text-[#B3261E]" },
  past:            { label: "Past",             cls: "bg-[#E6EEF8] text-[#1554B8]" },
  canceled:        { label: "Canceled",         cls: "bg-[#FBE5E3] text-[#B3261E]" },
  deleted:         { label: "Deleted",          cls: "bg-[#ECEDEF] text-[#868B93] line-through" },
};
const FILTERS = [
  ["all", "All"], ["live", "Live"], ["draft", "Draft"], ["venue", "Venue approval"],
  ["past", "Past"], ["canceled", "Canceled"], ["deleted", "Deleted"],
];
const inFilter = (s, f) => f === "all" ? s !== "deleted" : f === "venue" ? s.startsWith("venue_") : s === f;

export default function EventsPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("all");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("soonest");
  const [search, setSearch] = useState("");

  const load = () => {
    setLoading(true); setError("");
    Promise.all([getDocs(collection(db, "events")), getDocs(collection(db, "fields")), getDocs(collection(db, "owners"))])
      .then(([evSnap, fSnap, oSnap]) => {
        const fields = Object.fromEntries(fSnap.docs.map((d) => [d.id, d.data()]));
        const owners = Object.fromEntries(oSnap.docs.map((d) => [d.id, d.data()]));
        setRows(evSnap.docs.map((d) => {
          const e = d.data();
          const field = e.fieldId ? fields[e.fieldId] : null;
          const host = e.isMajor ? owners[e.hostOwnerId] : (field?.ownerId ? owners[field.ownerId] : null);
          const status = statusOf(e);
          return {
            id: d.id,
            title: e.title || "(untitled event)",
            isMajor: e.isMajor === true,
            status,
            start: toDate(e.date),
            end: toDate(e.endDate),
            created: toDate(e.createdAt),
            venue: e.fieldName || field?.name || e.venueName || e.venueRequest?.fieldName || "",
            place: [e.venueCity || field?.city, e.venueState || field?.state].filter(Boolean).join(", "),
            host: e.isMajor ? (e.hostName || host?.organizerName || host?.name || host?.email || "") : (field?.name || ""),
            test: e.testEvent === true || host?.testAccount === true,
            noPayouts: e.isMajor && !host?.payoutsEnabled && ["live", "draft", "venue_pending", "venue_countered"].includes(status),
          };
        }));
      })
      .catch((err) => { console.error("EventsPage load failed:", err); setError("Couldn't load events."); })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const typed = useMemo(() => (rows || []).filter((r) => type === "all" || (type === "major" ? r.isMajor : !r.isMajor)), [rows, type]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k]) => [k, typed.filter((r) => inFilter(r.status, k)).length])), [typed]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = typed.filter((r) => inFilter(r.status, filter) && (!q || [r.title, r.venue, r.host, r.place].join(" ").toLowerCase().includes(q)));
    const t = (d, fallback) => (d ? d.getTime() : fallback);
    if (sort === "soonest") list.sort((a, b) => t(a.start, Infinity) - t(b.start, Infinity));
    else if (sort === "latest") list.sort((a, b) => t(b.start, -Infinity) - t(a.start, -Infinity));
    else list.sort((a, b) => t(b.created, -Infinity) - t(a.created, -Infinity));
    return list;
  }, [typed, filter, search, sort]);

  return (
    <div className="font-body">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 flex justify-end">
        <button onClick={load} className="btn-depth" title="Refresh">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        <div className="flex flex-wrap gap-2 mb-4">
          {FILTERS.map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border ${filter === k ? "bg-navy text-white border-navy" : "bg-white text-navy border-cream-line"}`}>
              {label} <span className={filter === k ? "text-white/70" : "text-ink-soft"}>{counts[k] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          <label className="flex items-center gap-2 bg-white rounded-lg shadow-sm px-3 py-2 flex-1 min-w-[200px]">
            <Search size={14} className="text-ink-soft" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, venue, host"
              className="flex-1 text-sm outline-none bg-transparent" />
          </label>
          <select value={type} onChange={(e) => setType(e.target.value)} className="bg-white rounded-lg shadow-sm px-3 py-2 text-sm text-navy">
            <option value="all">Field + Major</option>
            <option value="field">Field events</option>
            <option value="major">Majors</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-white rounded-lg shadow-sm px-3 py-2 text-sm text-navy">
            <option value="soonest">Date: soonest first</option>
            <option value="latest">Date: latest first</option>
            <option value="created">Recently created</option>
          </select>
        </div>

        {error && <p className="text-negative text-sm mb-4">{error}</p>}
        {!error && rows === null && <p className="text-ink-soft text-sm">Loading…</p>}
        {rows && shown.length === 0 && <div className="bg-white rounded-2xl shadow-md p-6 text-ink">No events match.</div>}

        {shown.length > 0 && (
          <CardList items={shown} renderCard={(r) => (
            <RowCard key={r.id} title={r.title}
              meta={[r.isMajor ? "Major" : "Field", r.host].filter(Boolean).join(" · ")}
              badges={<>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                {r.test && <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#ECEDEF] text-[#4A4F57]">Test</span>}
                {r.noPayouts && <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#FBE5E3] text-[#B3261E] inline-flex items-center gap-1"><AlertTriangle size={11} /> No payouts</span>}
              </>}
              fields={[
                ["Date", `${fmt(r.start)}${r.end && r.start && r.end.toDateString() !== r.start.toDateString() ? ` – ${fmt(r.end)}` : ""}`],
                ["Created", fmt(r.created)],
                (r.venue || r.place) && ["Venue", [r.isMajor ? r.venue : "", r.place].filter(Boolean).join(" · ") || "—", true],
              ]}
            />
          )} />
        )}

        {shown.length > 0 && (
          <div className="hidden md:block bg-white rounded-2xl shadow-md overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="py-2.5 px-4 font-medium">Event</th>
                  <th className="py-2.5 pr-3 font-medium">Status</th>
                  <th className="py-2.5 pr-3 font-medium">Date</th>
                  <th className="py-2.5 pr-3 font-medium">Type</th>
                  <th className="py-2.5 pr-3 font-medium">Host / venue</th>
                  <th className="py-2.5 pr-4 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-t border-cream-dim align-top">
                    <td className="py-2.5 px-4">
                      <div className="text-navy font-medium">{r.title}</div>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {r.test && <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#ECEDEF] text-[#4A4F57]">Test</span>}
                        {r.noPayouts && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#FBE5E3] text-[#B3261E] inline-flex items-center gap-1"
                            title="This organizer hasn't set up payouts. New Majors can't publish without them.">
                            <AlertTriangle size={11} /> No payouts
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-ink">
                      {fmt(r.start)}{r.end && r.start && r.end.toDateString() !== r.start.toDateString() ? ` – ${fmt(r.end)}` : ""}
                    </td>
                    <td className="py-2.5 pr-3 text-ink">{r.isMajor ? "Major" : "Field"}</td>
                    <td className="py-2.5 pr-3 text-ink">
                      <div>{r.host || "—"}</div>
                      {r.isMajor && r.venue && <div className="text-ink-soft text-xs">{r.venue}{r.place ? ` · ${r.place}` : ""}</div>}
                      {!r.isMajor && r.place && <div className="text-ink-soft text-xs">{r.place}</div>}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-ink-soft">{fmt(r.created)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
