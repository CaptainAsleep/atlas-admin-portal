import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, RefreshCw, ArrowRight } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./lib/firebase";

// #bookings (2026-12-07): find an event's bookings and move one to another
// account by email (adminMoveBooking, functions/moveBooking.js). For typo'd
// emails, shared family emails, and grandfathered buyers who use a
// different email in Atlas. Two steps: Preview (no changes), then Move.
const moveBooking = (data) => httpsCallable(functions, "adminMoveBooking")(data).then((r) => r.data);

const fmtDate = (d) => (d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const usd = (cents) => (typeof cents === "number" ? `$${(cents / 100).toFixed(2)}` : "");
const teamRoleOf = (b) => (b.selections || []).map((s) => s.choiceLabel).filter(Boolean).join(" / ") || b.selectedChoiceLabel || "";
const hasKids = (b) => b.guardianPlaying === false || (Number(b.attendeeCount) || 1) > 1;

function MovePanel({ eventId, booking, onDone, onCancel }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const runPreview = async () => {
    setBusy(true); setError(""); setPreview(null);
    try {
      const r = await moveBooking({ eventId, fromUid: booking.id, toEmail: email, confirm: false });
      setPreview(r.preview);
    } catch (err) {
      setError(err?.message || "Couldn't preview that move.");
    } finally { setBusy(false); }
  };
  const runMove = async () => {
    setBusy(true); setError("");
    try {
      const r = await moveBooking({ eventId, fromUid: booking.id, toEmail: email, name, reason, confirm: true });
      setResult(r);
    } catch (err) {
      setError(err?.message || "The move didn't go through.");
    } finally { setBusy(false); }
  };

  if (result) {
    return (
      <div className="bg-white border border-cream-line rounded-lg p-4 mt-2 text-sm">
        <p className="font-semibold text-positive mb-1">Moved.</p>
        <p className="text-ink">
          The booking is now on {email}{result.createdAccount ? " (new account, set-password link sent)" : ""}.
          New owner email: {result.emails?.to}. Previous holder email: {result.emails?.from}.
        </p>
        <button onClick={onDone} className="mt-3 px-3 py-1.5 rounded-md bg-navy text-white text-sm">Done</button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-cream-line rounded-lg p-4 mt-2 text-sm">
      <p className="font-semibold text-navy mb-3">Move {booking.callsign || "this booking"}&rsquo;s ticket to another account</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-ink-soft text-xs">New owner&rsquo;s email</span>
          <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setPreview(null); }}
            className="mt-1 w-full border border-cream-line rounded-md px-2 py-1.5" placeholder="name@example.com" />
        </label>
        <label className="block">
          <span className="text-ink-soft text-xs">Name (only used for a new account)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
            className="mt-1 w-full border border-cream-line rounded-md px-2 py-1.5" placeholder="TJ Timmons" />
        </label>
        <label className="block">
          <span className="text-ink-soft text-xs">Reason (for the log)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
            className="mt-1 w-full border border-cream-line rounded-md px-2 py-1.5" placeholder="Shared email with parent" />
        </label>
      </div>

      {preview && (
        <div className="mt-4 border-t border-cream-line pt-3">
          <div className="flex flex-wrap items-center gap-2 text-ink">
            <span><strong>{preview.from.callsign || "?"}</strong> {preview.from.email ? `(${preview.from.email})` : ""}</span>
            <ArrowRight size={14} />
            <span>
              {preview.to.exists
                ? <><strong>{preview.to.callsign || "Existing account"}</strong> ({preview.to.email})</>
                : <><strong>New account</strong> ({preview.to.email})</>}
            </span>
          </div>
          {preview.booking?.teamRole && <p className="text-ink-soft mt-1">{preview.booking.teamRole}</p>}
          {preview.blockers.length > 0 && (
            <ul className="mt-2 space-y-1">
              {preview.blockers.map((b) => <li key={b} className="text-negative">&#10007; {b}</li>)}
            </ul>
          )}
          {preview.warnings.length > 0 && (
            <ul className="mt-2 space-y-1">
              {preview.warnings.map((w) => <li key={w} className="text-ink-soft">&bull; {w}</li>)}
            </ul>
          )}
        </div>
      )}

      {error && <p className="text-negative mt-3">{error}</p>}

      <div className="flex gap-2 mt-4">
        <button onClick={runPreview} disabled={busy || !email}
          className="px-3 py-1.5 rounded-md border border-navy text-navy disabled:opacity-40">Preview</button>
        <button onClick={runMove} disabled={busy || !preview || preview.blockers.length > 0}
          className="px-3 py-1.5 rounded-md bg-navy text-white disabled:opacity-40">Move booking</button>
        <button onClick={onCancel} disabled={busy} className="px-3 py-1.5 rounded-md text-ink-soft">Cancel</button>
      </div>
    </div>
  );
}

export default function BookingsPage({ onBack }) {
  const [events, setEvents] = useState(null);
  const [search, setSearch] = useState("");
  const [eventId, setEventId] = useState("");
  const [bookings, setBookings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [moving, setMoving] = useState(null);

  useEffect(() => {
    getDocs(collection(db, "events"))
      .then((snap) => setEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => { console.error("events load failed:", err); setError("Couldn't load events."); });
  }, []);

  const loadBookings = (id = eventId) => {
    if (!id) return;
    setLoading(true); setError(""); setMoving(null);
    getDocs(collection(db, "events", id, "bookings"))
      .then((snap) => setBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(a.callsign || "").localeCompare(String(b.callsign || "")))))
      .catch((err) => { console.error("bookings load failed:", err); setError("Couldn't load bookings."); })
      .finally(() => setLoading(false));
  };

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);
    return (events || [])
      .filter((e) => !q || String(e.title || "").toLowerCase().includes(q) || String(e.fieldName || e.hostName || "").toLowerCase().includes(q))
      .sort((a, b) => {
        const au = String(a.endDate || a.date || "") >= today, bu = String(b.endDate || b.date || "") >= today;
        if (au !== bu) return au ? -1 : 1;
        return au ? String(a.date).localeCompare(String(b.date)) : String(b.date).localeCompare(String(a.date));
      })
      .slice(0, 40);
  }, [events, search]);

  const event = (events || []).find((e) => e.id === eventId);

  return (
    <div className="min-h-screen bg-cream font-body">
      <header className="bg-navy text-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <button onClick={onBack} className="flex items-center gap-1 opacity-90 hover:opacity-100 text-sm">
            <ChevronLeft size={16} /> Dashboard
          </button>
          <h1 className="font-display font-bold text-lg">Bookings</h1>
          <button onClick={() => loadBookings()} disabled={!eventId} className="flex items-center gap-1 opacity-90 hover:opacity-100 text-sm disabled:opacity-40" title="Refresh">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <p className="text-sm text-ink mb-6 max-w-3xl">
          Move a ticket to another Atlas account by email: typo&rsquo;d emails, shared family emails, or a buyer who signs in with a different email.
          Payment, team and role stay the same. Bookings with children, and checked-in bookings, can&rsquo;t be moved.
        </p>

        <div className="bg-white border border-cream-line rounded-lg p-4 mb-6">
          <label className="block text-sm">
            <span className="text-ink-soft text-xs">Event</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              className="mt-1 w-full border border-cream-line rounded-md px-2 py-1.5" placeholder="Search by event or field name" />
          </label>
          <select value={eventId} onChange={(e) => { setEventId(e.target.value); setBookings(null); loadBookings(e.target.value); }}
            className="mt-2 w-full border border-cream-line rounded-md px-2 py-1.5 text-sm" size={Math.min(8, Math.max(2, matches.length))}>
            {matches.map((e) => (
              <option key={e.id} value={e.id}>
                {fmtDate(e.date)} · {e.title || e.id} · {e.hostName || e.fieldName || ""}{e.draft ? " (unpublished)" : ""}
              </option>
            ))}
          </select>
          {events === null && <p className="text-ink-soft text-sm mt-2">Loading events…</p>}
        </div>

        {error && <p className="text-negative mb-4">{error}</p>}

        {event && bookings && (
          <div className="bg-white border border-cream-line rounded-lg">
            <div className="px-4 py-3 border-b border-cream-line flex items-center justify-between">
              <p className="font-semibold text-navy">{event.title} <span className="text-ink-soft font-normal">· {fmtDate(event.date)}</span></p>
              <p className="text-sm text-ink-soft">{bookings.length} booking{bookings.length === 1 ? "" : "s"}</p>
            </div>
            {bookings.length === 0 && <p className="px-4 py-6 text-ink-soft text-sm">No bookings on this event yet.</p>}
            <ul>
              {bookings.map((b) => (
                <li key={b.id} className="px-4 py-3 border-b border-cream-line last:border-b-0">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="font-semibold text-navy min-w-[8rem]">{b.callsign || "Player"}</span>
                    <span className="text-ink">{teamRoleOf(b)}</span>
                    <span className="text-ink-soft">
                      {b.paidExternally ? "Paid outside Atlas" : b.paid ? `Paid ${usd(b.amountPaidCents)}` : "Free"}
                      {b.isTest ? " · test" : ""}
                      {b.checkedIn ? " · checked in" : ""}
                      {hasKids(b) ? ` · ${b.attendeeCount || ""} with kids` : ""}
                      {b.movedFrom ? " · moved" : ""}
                    </span>
                    <span className="ml-auto">
                      <button onClick={() => setMoving(moving === b.id ? null : b.id)}
                        className="px-3 py-1 rounded-md border border-cream-line text-navy hover:bg-cream text-sm">
                        Move
                      </button>
                    </span>
                  </div>
                  {moving === b.id && (
                    <MovePanel eventId={eventId} booking={b} onCancel={() => setMoving(null)} onDone={() => loadBookings()} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
