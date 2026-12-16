import { useEffect, useState } from "react";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { getAdminFeedback } from "./hooks/useAdminData";

// #feedback (2026-10-21): every post-event feedback response, with
// callsigns -- admin-only, unlike the owner app's Settings > Feedback,
// which shows owners their field ratings without names. Data comes from
// the getAdminFeedback callable (functions/feedback.js).
const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : "—");
const fmtDate = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

function Stars({ n }) {
  if (!n) return <span className="text-ink-soft">—</span>;
  return (
    <span className={n <= 2 ? "text-negative" : "text-accent"} title={`${n} of 5`}>
      {"★".repeat(n)}<span className="text-cream-line">{"★".repeat(5 - n)}</span>
    </span>
  );
}

export default function FeedbackPage({ onBack }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldFilter, setFieldFilter] = useState("all");

  const load = () => {
    setLoading(true);
    setError("");
    getAdminFeedback()
      .then((r) => setEvents(r.events || []))
      .catch((err) => { console.error("getAdminFeedback failed:", err); setError("Couldn't load feedback."); })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const fields = events ? [...new Set(events.map((e) => e.fieldName).filter(Boolean))].sort() : [];
  const shown = (events || []).filter((e) => fieldFilter === "all" || e.fieldName === fieldFilter);

  // Atlas Average Rating: every Atlas rating ever submitted (players AND
  // owners), across all events -- deliberately ignores the field filter.
  const allAtlas = (events || []).flatMap((e) => e.responses.filter((r) => r.atlasRating));
  const atlasPlayerCount = allAtlas.filter((r) => r.role === "player").length;
  const atlasOwnerCount = allAtlas.filter((r) => r.role === "owner").length;
  const atlasAvg = avg(allAtlas.map((r) => r.atlasRating));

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
        {events && (
          <div className="bg-white rounded-2xl shadow-md p-5 mb-6 flex items-center gap-5 flex-wrap">
            <div>
              <div className="text-sm text-ink-soft">Atlas Average Rating</div>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-bold text-navy text-4xl">{atlasAvg}</span>
                {allAtlas.length > 0 && <span className="text-ink-soft text-sm">/ 5</span>}
              </div>
            </div>
            {allAtlas.length > 0 && <Stars n={Math.round(Number(atlasAvg))} />}
            <div className="text-sm text-ink-soft sm:ml-auto">
              {allAtlas.length === 0
                ? "No Atlas ratings yet."
                : `From ${allAtlas.length} rating${allAtlas.length === 1 ? "" : "s"} · ${atlasPlayerCount} player${atlasPlayerCount === 1 ? "" : "s"}, ${atlasOwnerCount} owner${atlasOwnerCount === 1 ? "" : "s"} · all events`}
            </div>
          </div>
        )}

        <p className="text-sm text-ink mb-6 max-w-3xl">
          Requests go out automatically at 6pm Detroit time the day after an event ends, to every checked-in booking plus the host owner.
          Any 1–2 star answer also emails you right away. Owners see their field ratings and field comments in the owner app (Settings → Feedback), without names.
        </p>

        {fields.length > 1 && (
          <div className="mb-6">
            <select value={fieldFilter} onChange={(e) => setFieldFilter(e.target.value)} className="bg-white rounded-lg shadow-sm px-3 py-2 text-sm text-navy">
              <option value="all">All fields</option>
              {fields.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        )}

        {error && <p className="text-negative text-sm mb-4">{error}</p>}
        {!error && events === null && <p className="text-ink-soft text-sm">Loading…</p>}
        {events && shown.length === 0 && (
          <div className="bg-white rounded-2xl shadow-md p-6 text-ink">No feedback requests have gone out yet.</div>
        )}

        <div className="flex flex-col gap-6">
          {shown.map((e) => {
            const players = e.responses.filter((r) => r.role === "player");
            const owner = e.responses.find((r) => r.role === "owner");
            return (
              <section key={e.eventId} className="bg-white rounded-2xl shadow-md p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
                  <div>
                    <h2 className="font-display font-bold text-navy">{e.fieldName} — {e.eventTitle}</h2>
                    <p className="text-sm text-ink-soft">{fmtDate(e.eventDate)}</p>
                  </div>
                  <div className="grid grid-cols-2 sm:flex gap-x-6 gap-y-3 text-sm w-full sm:w-auto">
                    <div><div className="text-ink-soft">Responses</div><div className="font-display font-bold text-navy text-lg">{players.length} / {e.sent}</div></div>
                    <div><div className="text-ink-soft">Field avg</div><div className="font-display font-bold text-navy text-lg">{avg(players.map((r) => r.fieldRating).filter(Boolean))}</div></div>
                    <div><div className="text-ink-soft">Atlas avg</div><div className="font-display font-bold text-navy text-lg">{avg(players.map((r) => r.atlasRating).filter(Boolean))}</div></div>
                    <div><div className="text-ink-soft">Owner on Atlas</div><div className="font-display font-bold text-navy text-lg">{owner ? `${owner.atlasRating}/5` : "—"}</div></div>
                  </div>
                </div>
                {e.responses.length === 0 ? (
                  <p className="text-sm text-ink-soft">No responses yet.</p>
                ) : (
                  <>
                  <div className="md:hidden flex flex-col gap-2.5">
                    {e.responses.map((r, i) => (
                      <div key={i} className="row-card">
                        <div className="flex items-start justify-between gap-3">
                          <div className="font-semibold text-navy text-[15px]">{r.role === "owner" ? "Owner" : r.callsign || "Player"}</div>
                          {(r.quoteConsent || r.callOptIn) && (
                            <div className="flex flex-wrap justify-end gap-1">
                              {r.quoteConsent && <span className="pill pill-accent">OK to quote</span>}
                              {r.callOptIn && <span className="pill pill-accent">Open to a call</span>}
                            </div>
                          )}
                        </div>
                        {r.role !== "owner" && (
                          <div className="mt-3 pt-3 border-t border-cream-dim">
                            <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-ink-soft">Field</span><Stars n={r.fieldRating} /></div>
                            {r.fieldComment && <p className="text-sm text-ink whitespace-pre-wrap mt-1">{r.fieldComment}</p>}
                          </div>
                        )}
                        <div className="mt-3 pt-3 border-t border-cream-dim">
                          <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-ink-soft">Atlas</span><Stars n={r.atlasRating} /></div>
                          {r.atlasComment && <p className="text-sm text-ink whitespace-pre-wrap mt-1">{r.atlasComment}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm min-w-[760px]">
                      <thead>
                        <tr className="text-left text-ink-soft">
                          <th className="py-2 pr-3 font-medium">Who</th>
                          <th className="py-2 pr-3 font-medium">Field</th>
                          <th className="py-2 pr-3 font-medium">Field comment</th>
                          <th className="py-2 pr-3 font-medium">Atlas</th>
                          <th className="py-2 pr-3 font-medium">Atlas comment</th>
                          <th className="py-2 font-medium">Flags</th>
                        </tr>
                      </thead>
                      <tbody>
                        {e.responses.map((r, i) => (
                          <tr key={i} className="border-t border-cream-dim align-top">
                            <td className="py-2 pr-3 text-navy font-medium whitespace-nowrap">{r.role === "owner" ? "Owner" : r.callsign || "Player"}</td>
                            <td className="py-2 pr-3 whitespace-nowrap">{r.role === "owner" ? <span className="text-ink-soft">n/a</span> : <Stars n={r.fieldRating} />}</td>
                            <td className="py-2 pr-3 text-ink whitespace-pre-wrap">{r.fieldComment}</td>
                            <td className="py-2 pr-3 whitespace-nowrap"><Stars n={r.atlasRating} /></td>
                            <td className="py-2 pr-3 text-ink whitespace-pre-wrap">{r.atlasComment}</td>
                            <td className="py-2 text-ink-soft whitespace-nowrap">
                              {[r.quoteConsent && "OK to quote", r.callOptIn && "Open to a call"].filter(Boolean).join(" · ")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
