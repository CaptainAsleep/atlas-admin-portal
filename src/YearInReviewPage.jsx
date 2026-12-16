import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { Send, Eye, Mail, RefreshCw } from "lucide-react";
import { functions } from "./lib/firebase";

// #year-review (2026-12-16): sends each player their Year in Review email.
// Players only, and only those with a checked-in event this year. Always
// shows a preview count first; the real send asks for confirmation. A
// re-run only reaches players who haven't been emailed yet.
const call = (data) => httpsCallable(functions, "sendYearInReviewEmails", { timeout: 540000 })(data).then((r) => r.data);

const SKIP_LABELS = { unsubscribed: "Unsubscribed", alreadySent: "Already emailed", disabled: "Disabled or deleted", noEmail: "No email" };

export default function YearInReviewPage() {
  const year = new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear();
  const [busy, setBusy] = useState(null);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const run = async (mode) => {
    if (mode === "send") {
      const n = preview?.toSend ?? 0;
      if (!window.confirm(`Email ${n} player${n === 1 ? "" : "s"} their ${year} Year in Review now? This can't be undone.`)) return;
    }
    setBusy(mode); setError(""); setMessage("");
    try {
      const r = await call({ mode, year });
      if (mode === "preview") setPreview(r);
      if (mode === "test") setMessage(`Test email sent to ${r.sentTo}.`);
      if (mode === "send") {
        setMessage(`Sent ${r.sent} email${r.sent === 1 ? "" : "s"}${r.failed ? `, ${r.failed} failed (run Send again to retry them)` : ""}.`);
        setPreview(null);
      }
    } catch (err) {
      console.error("Year in Review email:", err);
      setError(err?.message || "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="font-body">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
        <section className="bg-white rounded-2xl shadow-md p-5">
          <h2 className="text-lg font-bold text-navy mb-1">{year} Year in Review email</h2>
          <p className="text-sm text-ink-soft mb-4">
            Goes to players with at least one checked-in event in {year}. Unsubscribed players are skipped, and each player is emailed once.
            Planned send date: Dec 26.
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => run("preview")} disabled={!!busy} className="btn-depth">
              {busy === "preview" ? <RefreshCw size={14} className="animate-spin" /> : <Eye size={14} />} Preview recipients
            </button>
            <button onClick={() => run("test")} disabled={!!busy} className="btn-depth">
              {busy === "test" ? <RefreshCw size={14} className="animate-spin" /> : <Mail size={14} />} Send me a test
            </button>
            <button onClick={() => run("send")} disabled={!!busy || !preview || preview.toSend === 0 || !!preview.unsubscribedError}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-navy text-white disabled:opacity-40">
              {busy === "send" ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
              {preview ? `Send to ${preview.toSend}` : "Send (preview first)"}
            </button>
          </div>
          {busy === "send" && <p className="text-sm text-ink-soft mt-3">Sending… keep this tab open, it can take a few minutes.</p>}
          {message && <p className="text-sm text-positive mt-3">{message}</p>}
          {error && <p className="text-sm text-negative mt-3">{error}</p>}
        </section>

        {preview && (
          <section className="bg-white rounded-2xl shadow-md p-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              <div><div className="text-2xl font-bold text-navy">{preview.eligible}</div><div className="text-xs text-ink-soft">Players with events</div></div>
              <div><div className="text-2xl font-bold text-navy">{preview.toSend}</div><div className="text-xs text-ink-soft">Will be emailed</div></div>
              {Object.entries(preview.skipped || {}).filter(([, n]) => n > 0).map(([k, n]) => (
                <div key={k}><div className="text-2xl font-bold text-ink-soft">{n}</div><div className="text-xs text-ink-soft">Skipped: {SKIP_LABELS[k] || k}</div></div>
              ))}
            </div>
            {preview.unsubscribedError && (
              <p className="text-sm text-negative mb-3">Couldn't read the unsubscribe list from Resend ({preview.unsubscribedError}), so sending is blocked.</p>
            )}
            {preview.sample?.length > 0 && (
              <>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft mb-2">First {preview.sample.length}</div>
                <ul className="text-sm divide-y divide-cream-line">
                  {preview.sample.map((s, i) => (
                    <li key={i} className="py-1.5 flex justify-between"><span>{s.callsign}</span><span className="text-ink-soft">{s.events} event{s.events === 1 ? "" : "s"}</span></li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
