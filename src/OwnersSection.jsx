import { useMemo, useState } from "react";
import { Search, UserX, AlertCircle } from "lucide-react";
import { deactivateOwner, reactivateOwner, deleteOwner } from "./hooks/useAdminData";

// Owners section (2026-12-13): every owner and organizer account, with
// Deactivate / Reactivate / Delete. Privacy section 5 of the owner and
// organizer policies: deactivated accounts are kept 12 months, then deleted.
// Accounts deactivated that long are flagged "Due for deletion" here; nothing
// is deleted automatically.
const DAY_MS = 24 * 60 * 60 * 1000;
const PURGE_DAYS = 365;

function toDate(v) {
  if (!v) return null;
  if (v.toDate) return v.toDate();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function todayStr() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function fmtDate(d) {
  return d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

function errMessage(err) {
  return err?.message?.replace(/^.*?:\s*/, "") || "Something went wrong.";
}

export default function OwnersSection({ owners = [], fields = [], events = [], onChanged }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [step, setStep] = useState(null); // "deactivate" | "delete"
  const [typedEmail, setTypedEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { tone, text }

  const rows = useMemo(() => {
    const today = todayStr();
    const now = Date.now();
    return owners.map((o) => {
      const ownFields = fields.filter((f) => f.ownerId === o.id);
      const fieldIds = new Set(ownFields.map((f) => f.id));
      const upcoming = events.filter((e) =>
        (e.hostOwnerId === o.id || fieldIds.has(e.fieldId)) &&
        !e.draft && !e.deleted && !e.canceled && (e.endDate || e.date || "") >= today
      ).length;
      const deactivatedAt = toDate(o.deactivatedAt);
      const due = !!deactivatedAt && now - deactivatedAt.getTime() >= PURGE_DAYS * DAY_MS;
      const roles = [];
      if (o.accountRoles?.fieldOwner || ownFields.length > 0 || !o.accountRoles?.organizer) roles.push("Field owner");
      if (o.accountRoles?.organizer || events.some((e) => e.hostOwnerId === o.id)) roles.push("Organizer");
      return {
        id: o.id,
        name: o.organizerName || o.name || "(no name set)",
        email: o.email || "",
        roles: roles.join(", "),
        fieldCount: ownFields.length,
        upcoming,
        deactivatedAt,
        due,
      };
    }).sort((a, b) => (b.due - a.due) || (!!b.deactivatedAt - !!a.deactivatedAt) || a.name.localeCompare(b.name));
  }, [owners, fields, events]);

  const dueCount = rows.filter((r) => r.due).length;
  const shown = rows.filter((r) => {
    if (filter === "deactivated" && !r.deactivatedAt) return false;
    if (filter === "due" && !r.due) return false;
    return `${r.name} ${r.email}`.toLowerCase().includes(search.toLowerCase());
  });

  function open(id) {
    setOpenId(openId === id ? null : id);
    setStep(null);
    setTypedEmail("");
    setMessage(null);
  }

  async function run(fn, done) {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fn();
      setMessage({ tone: "positive", text: done(r) });
      setStep(null);
      setTypedEmail("");
      await onChanged?.();
    } catch (err) {
      console.error(err);
      setMessage({ tone: "negative", text: errMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  const btn = "text-sm font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50";

  return (
    <section id="owners" className="bg-white rounded-2xl shadow-md p-4 sm:p-5 scroll-mt-16">
      <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
        <h2 className="font-display font-bold text-navy flex items-center gap-2">
          <UserX size={16} /> Owner accounts ({shown.length}{shown.length !== rows.length ? ` of ${rows.length}` : ""})
        </h2>
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="py-1.5 px-2 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent">
            <option value="all">All</option>
            <option value="deactivated">Deactivated</option>
            <option value="due">Due for deletion</option>
          </select>
          <div className="relative flex-1 sm:flex-none">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-full sm:w-56"
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-ink-soft mb-3">
        Field owners and organizers. Deactivate when someone emails support asking for it; their sign-in is turned off. After 12 months deactivated, delete the account.
      </p>
      {dueCount > 0 && (
        <div className="mb-3 flex items-center gap-2 bg-negative/10 text-negative border border-negative/30 rounded-lg px-3 py-2 text-sm">
          <AlertCircle size={15} /> {dueCount} account{dueCount === 1 ? " has" : "s have"} been deactivated for 12 months and {dueCount === 1 ? "is" : "are"} due for deletion.
        </div>
      )}
      <div className="md:hidden flex flex-col gap-2.5">
        {shown.map((r) => (
          <OwnerRow
              card
              key={r.id}
              r={r}
              isOpen={openId === r.id}
              onToggle={() => open(r.id)}
              step={step}
              setStep={setStep}
              typedEmail={typedEmail}
              setTypedEmail={setTypedEmail}
              busy={busy}
              message={openId === r.id ? message : null}
              btn={btn}
              onDeactivate={() => run(() => deactivateOwner(r.id), () => `${r.name} is deactivated.`)}
              onReactivate={() => run(() => reactivateOwner(r.id), () => `${r.name} is active again.`)}
              onDelete={() => run(() => deleteOwner(r.id, typedEmail), (res) =>
                `${r.name}'s owner account is deleted. ${res?.fieldsReleased ? `${res.fieldsReleased} field${res.fieldsReleased === 1 ? " is" : "s are"} unclaimed again. ` : ""}${res?.signIn === "kept_for_player" ? "Their player account on the same email was kept and can sign in again." : res?.signIn === "failed" ? "Their sign-in couldn't be deleted; remove it in the Firebase console under Authentication." : ""}`
              )}
            />
        ))}
        {shown.length === 0 && <p className="py-4 text-center text-sm text-ink-soft">No matches.</p>}
      </div>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-soft border-b border-cream-line">
              <th className="py-2 pr-2 font-medium">Name</th>
              <th className="py-2 pr-2 font-medium">Email</th>
              <th className="py-2 pr-2 font-medium">Role</th>
              <th className="py-2 pr-2 font-medium text-right">Fields</th>
              <th className="py-2 pr-2 font-medium text-right">Upcoming events</th>
              <th className="py-2 pr-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <OwnerRow
                key={r.id}
                r={r}
                isOpen={openId === r.id}
                onToggle={() => open(r.id)}
                step={step}
                setStep={setStep}
                typedEmail={typedEmail}
                setTypedEmail={setTypedEmail}
                busy={busy}
                message={openId === r.id ? message : null}
                btn={btn}
                onDeactivate={() => run(() => deactivateOwner(r.id), () => `${r.name} is deactivated.`)}
                onReactivate={() => run(() => reactivateOwner(r.id), () => `${r.name} is active again.`)}
                onDelete={() => run(() => deleteOwner(r.id, typedEmail), (res) =>
                  `${r.name}'s owner account is deleted. ${res?.fieldsReleased ? `${res.fieldsReleased} field${res.fieldsReleased === 1 ? " is" : "s are"} unclaimed again. ` : ""}${res?.signIn === "kept_for_player" ? "Their player account on the same email was kept and can sign in again." : res?.signIn === "failed" ? "Their sign-in couldn't be deleted; remove it in the Firebase console under Authentication." : ""}`
                )}
              />
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={6} className="py-4 text-center text-ink-soft">No matches.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function OwnerRow({ card = false, r, isOpen, onToggle, step, setStep, typedEmail, setTypedEmail, busy, message, btn, onDeactivate, onReactivate, onDelete }) {
  const status = r.due
    ? <span className="text-negative font-semibold">Due for deletion</span>
    : r.deactivatedAt
      ? <span className="text-ink">Deactivated {fmtDate(r.deactivatedAt)}</span>
      : <span className="text-positive">Active</span>;
  const emailOk = typedEmail.trim().toLowerCase() === r.email.trim().toLowerCase() && !!r.email;
  const panel = (
    <>
            {r.upcoming > 0 && (
              <p className="text-xs text-ink mb-2">
                {r.upcoming} upcoming event{r.upcoming === 1 ? "" : "s"}. These need to be canceled first (that issues vouchers to anyone who paid), so Deactivate and Delete will be refused until then.
              </p>
            )}
            {!step && (
              <div className="flex gap-2 flex-wrap">
                {r.deactivatedAt
                  ? <button disabled={busy} onClick={onReactivate} className={`${btn} border border-accent text-accent hover:bg-accent/5`}>{busy ? "Saving…" : "Reactivate"}</button>
                  : <button disabled={busy} onClick={() => setStep("deactivate")} className={`${btn} border border-cream-line text-ink hover:bg-cream/60`}>Deactivate</button>}
                <button disabled={busy} onClick={() => setStep("delete")} className={`${btn} border border-negative/40 text-negative hover:bg-negative/5`}>Delete account</button>
              </div>
            )}
            {step === "deactivate" && (
              <div className="rounded-xl border border-cream-line bg-white p-3">
                <p className="text-sm text-ink mb-2">
                  Deactivate {r.name}? They won't be able to sign in to any Atlas app, including a player account on the same email. Reactivate any time.
                </p>
                <div className="flex gap-2">
                  <button disabled={busy} onClick={() => setStep(null)} className={`${btn} border border-cream-line text-ink`}>Cancel</button>
                  <button disabled={busy} onClick={onDeactivate} className={`${btn} bg-accent text-white`}>{busy ? "Saving…" : "Deactivate"}</button>
                </div>
              </div>
            )}
            {step === "delete" && (
              <div className="rounded-xl border border-negative/30 bg-white p-3">
                <p className="text-sm text-ink mb-2">
                  Permanently delete {r.name}'s owner account? Their {r.fieldCount === 1 ? "field goes" : "fields go"} back to unclaimed and their owner data is erased. Booking, payment and waiver records stay. If the same person has a player account, that's kept. This can't be undone.
                </p>
                {r.email ? (
                  <>
                    <label className="block text-xs text-ink-soft mb-1">Type {r.email} to confirm</label>
                    <input
                      type="text"
                      value={typedEmail}
                      onChange={(e) => setTypedEmail(e.target.value)}
                      className="w-full max-w-sm px-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-negative mb-2"
                    />
                  </>
                ) : (
                  <p className="text-xs text-negative mb-2">This account has no email on file. Delete it in the Firebase console instead.</p>
                )}
                <div className="flex gap-2">
                  <button disabled={busy} onClick={() => { setStep(null); setTypedEmail(""); }} className={`${btn} border border-cream-line text-ink`}>Cancel</button>
                  <button disabled={busy || !emailOk} onClick={onDelete} className={`${btn} bg-negative text-white`}>{busy ? "Deleting…" : "Delete permanently"}</button>
                </div>
              </div>
            )}
            {message && (
              <p className={`text-sm mt-2 ${message.tone === "negative" ? "text-negative" : "text-positive"}`}>{message.text}</p>
            )}
    </>
  );
  if (card) {
    return (
      <div className="row-card">
        <button type="button" onClick={onToggle} aria-expanded={isOpen} className="w-full text-left flex items-start gap-3 min-h-[44px]">
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-navy text-[15px] leading-snug break-words">{r.name}</div>
            <div className="text-xs text-ink-soft mt-0.5 break-words">{r.email || "No email"}</div>
          </div>
          <span className="text-xs font-semibold text-ink-soft mt-0.5">{isOpen ? "Close" : "Manage"}</span>
        </button>
        <div className="mt-2.5 text-sm">{status}</div>
        <dl className="grid grid-cols-3 gap-x-3 mt-3 pt-3 border-t border-cream-dim">
          <div className="min-w-0"><dt className="text-[11px] font-medium text-ink-soft">Role</dt><dd className="text-sm text-ink break-words">{r.roles}</dd></div>
          <div><dt className="text-[11px] font-medium text-ink-soft">Fields</dt><dd className="text-sm text-ink">{r.fieldCount}</dd></div>
          <div><dt className="text-[11px] font-medium text-ink-soft">Upcoming</dt><dd className="text-sm text-ink">{r.upcoming}</dd></div>
        </dl>
        {isOpen && <div className="mt-3 pt-3 border-t border-cream-dim">{panel}</div>}
      </div>
    );
  }
  return (
    <>
      <tr onClick={onToggle} className={`border-b border-cream-line cursor-pointer hover:bg-cream/40 ${isOpen ? "bg-cream/40" : ""}`}>
        <td className="py-2 pr-2 text-ink font-medium">{r.name}</td>
        <td className="py-2 pr-2 text-ink-soft">{r.email || "—"}</td>
        <td className="py-2 pr-2 text-ink-soft">{r.roles}</td>
        <td className="py-2 pr-2 text-ink text-right">{r.fieldCount}</td>
        <td className="py-2 pr-2 text-ink text-right">{r.upcoming}</td>
        <td className="py-2 pr-2">{status}</td>
      </tr>
      {isOpen && (
        <tr className="border-b border-cream-line bg-cream/20">
          <td colSpan={6} className="p-3">
            {panel}
          </td>
        </tr>
      )}
    </>
  );
}
