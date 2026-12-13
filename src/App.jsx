import { useState, useEffect } from "react";
import {
  LayoutDashboard, LogOut, RefreshCw, ShieldAlert, MapPin, Users,
  CalendarDays, Ticket, DollarSign, AlertCircle, ExternalLink, Package, Search, Wallet, Check,
  UserCircle2, Shield, Award, Bookmark, X, Pencil, Trash2, Menu,
  ChevronUp, ChevronDown, ChevronsUpDown,
} from "lucide-react";
import { useAdminAuth } from "./hooks/useAdminAuth";
import EmailInsightsPage from "./EmailInsightsPage.jsx";
import FeedbackPage from "./FeedbackPage.jsx";
import PhotoReportsPage from "./PhotoReportsPage.jsx";
import TradingCardsPage from "./TradingCardsPage.jsx";
import SkinsPage from "./SkinsPage.jsx";
import CustomPatchesPage from "./CustomPatchesPage.jsx";
import BookingsPage from "./BookingsPage.jsx";
import OwnersSection from "./OwnersSection.jsx";
import { useAdminData, summarize, FEE_MODEL_LABELS, setWelcomePackageSent, approveFieldClaim, rejectFieldClaim, getFieldNotes, addFieldNote, updateFieldInfo, grantPatchToPlayer, removePatchFromPlayer, updateOwnerFeeModel, setOrganizerVerified } from "./hooks/useAdminData";

function money(cents) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// Display text for a field's status (see INACTIVE_FIELD_STATUSES in
// useAdminData.js) — hover the badge in the Fields table for Michael's
// own notes on why a given field landed in one of these.
const FIELD_STATUS_LABELS = { closed: "closed", "no-airsoft": "no airsoft", relocated: "relocated", delisted: "delisted" };

function LoginScreen({ onSignIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSignIn(email, password);
    } catch (err) {
      setError(err.message || "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy px-4">
      <div className="w-full max-w-sm bg-cream rounded-xl p-8 shadow-xl">
        <h1 className="font-display text-2xl font-bold text-navy mb-1">Atlas Admin</h1>
        <p className="text-sm text-ink-soft mb-6">Sign in with your Atlas owner account.</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-cream-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-cream-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
          />
          {error && <p className="text-sm text-negative">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-navy text-white font-medium py-2.5 text-sm shadow-lg shadow-navy/25 disabled:opacity-60 disabled:shadow-none"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

function NotAuthorized({ email, onSignOut }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-navy px-4">
      <div className="w-full max-w-sm bg-cream rounded-xl p-8 shadow-xl text-center">
        <ShieldAlert className="mx-auto mb-3 text-negative" size={32} />
        <h1 className="font-display text-lg font-bold text-navy mb-1">Not authorized</h1>
        <p className="text-sm text-ink-soft mb-6">
          {email} isn't the admin account for this portal.
        </p>
        <button onClick={onSignOut} className="text-sm text-accent underline">
          Sign in with a different account
        </button>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, tone = "navy", className = "" }) {
  const toneClasses = { navy: "text-navy", positive: "text-positive", accent: "text-accent" };
  const badgeClasses = { navy: "bg-cream text-navy", positive: "bg-positive/10 text-positive", accent: "bg-accent/10 text-accent" };
  return (
    <div className={`bg-white rounded-2xl shadow-md p-4 ${className}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center mb-2.5 ${badgeClasses[tone]}`}>
        <Icon size={14} />
      </div>
      <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-0.5">{label}</div>
      <div className={`font-display text-2xl font-bold ${toneClasses[tone]}`}>{value}</div>
      {sub && <div className="text-xs text-ink-soft mt-1">{sub}</div>}
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div>
      <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide">{label}</div>
      <div className="text-ink text-sm">{value}</div>
    </div>
  );
}

function EditField({ label, value, onChange }) {
  return (
    <div>
      <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-1">{label}</div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-cream-line bg-cream/50 px-2 py-1 text-sm outline-none focus:border-accent"
      />
    </div>
  );
}

// The subset of a field's public-listing info Michael can fill in or
// correct by hand from the modal — mirrors what the seed-data scrape
// populates on the raw fields/{id} doc (see useAdminData.js's fieldRows
// mapping) but deliberately excludes anything derived/computed (claim
// state, revenue, fee model, etc.) or owned by another flow (status is
// set via the seed script, welcome-package address has its own section).
const EDITABLE_FIELDS = [
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "indoorOutdoor", label: "Type (indoor/outdoor)" },
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "discord", label: "Discord" },
  { key: "youtube", label: "YouTube" },
  { key: "about", label: "About" },
];

function buildFieldForm(f) {
  const form = {};
  for (const { key } of EDITABLE_FIELDS) form[key] = f[key] || "";
  return form;
}

// Click a field's name in the Fields table to open this. Prefilled with
// whatever's already on hand from fieldRows (see useAdminData.js) — no
// extra Firestore reads for any of that. Notes are the one thing genuinely
// fetched here, on open, since they're the one part of this that can
// actually grow over time and isn't worth loading for every field on
// every dashboard refresh.
function FieldModal({ field: f, onClose, onSaved }) {
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [noteError, setNoteError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => buildFieldForm(f));
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoError, setInfoError] = useState("");
  const [feeModelSaving, setFeeModelSaving] = useState(false);
  const [feeModelError, setFeeModelError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setNotesLoading(true);
    getFieldNotes(f.id)
      .then((rows) => {
        if (!cancelled) setNotes(rows);
      })
      .catch((err) => {
        console.error("Couldn't load field notes:", err);
        if (!cancelled) setNoteError("Couldn't load notes.");
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [f.id]);

  async function handleAddNote() {
    const text = noteText.trim();
    if (!text) return;
    setSaving(true);
    setNoteError("");
    try {
      await addFieldNote(f.id, text);
      setNoteText("");
      setNotes(await getFieldNotes(f.id));
    } catch (err) {
      console.error("Couldn't save field note:", err);
      setNoteError("Couldn't save — try again.");
    } finally {
      setSaving(false);
    }
  }

  function startEditing() {
    setForm(buildFieldForm(f));
    setInfoError("");
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setInfoError("");
  }

  async function handleSaveInfo() {
    setSavingInfo(true);
    setInfoError("");
    try {
      const updates = {};
      for (const { key } of EDITABLE_FIELDS) {
        const v = form[key].trim();
        updates[key] = v === "" ? null : v;
      }
      await updateFieldInfo(f.id, updates);
      onSaved?.(updates);
      setEditing(false);
    } catch (err) {
      console.error("Couldn't save field details:", err);
      setInfoError("Couldn't save — try again.");
    } finally {
      setSavingInfo(false);
    }
  }

  // feeModel lives on the OWNER doc (owners/{ownerId}), not this field —
  // f.ownerId is what makes that write possible (added to fieldRows
  // alongside this feature). Saves immediately on selection, no separate
  // edit/save step — it's a single two-way choice, not a form.
  async function handleFeeModelChange(newValue) {
    if (!newValue || newValue === f.feeModel || !f.ownerId) return;
    setFeeModelSaving(true);
    setFeeModelError("");
    try {
      await updateOwnerFeeModel(f.ownerId, newValue);
      onSaved?.({ feeModel: newValue });
    } catch (err) {
      console.error("Couldn't update fee model:", err);
      setFeeModelError("Couldn't save — try again.");
    } finally {
      setFeeModelSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 bg-navy/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-cream-line px-6 py-4 flex items-center justify-between z-10 rounded-t-2xl">
          <h2 className="font-display font-bold text-navy text-lg">{f.name}</h2>
          <div className="flex items-center gap-3">
            {editing ? (
              <>
                <button
                  onClick={cancelEditing}
                  disabled={savingInfo}
                  className="text-xs font-medium text-ink-soft hover:text-navy disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveInfo}
                  disabled={savingInfo}
                  className="text-xs font-medium px-3 py-1.5 rounded-full bg-navy text-white disabled:opacity-50"
                >
                  {savingInfo ? "Saving…" : "Save"}
                </button>
              </>
            ) : (
              <button
                onClick={startEditing}
                className="text-xs font-medium text-accent hover:underline flex items-center gap-1"
              >
                <Pencil size={12} /> Edit details
              </button>
            )}
            <button onClick={onClose} className="text-ink-soft hover:text-navy" title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {infoError && (
            <div className="flex items-center gap-2 bg-negative/10 text-negative border border-negative/30 rounded-lg px-3 py-2 text-xs">
              <AlertCircle size={14} /> {infoError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {editing ? (
              <>
                <EditField label="Address" value={form.address} onChange={(v) => setForm((p) => ({ ...p, address: v }))} />
                <EditField label="City" value={form.city} onChange={(v) => setForm((p) => ({ ...p, city: v }))} />
                <EditField label="Phone" value={form.phone} onChange={(v) => setForm((p) => ({ ...p, phone: v }))} />
                <EditField label="Website" value={form.website} onChange={(v) => setForm((p) => ({ ...p, website: v }))} />
                <EditField
                  label="Type (indoor/outdoor)"
                  value={form.indoorOutdoor}
                  onChange={(v) => setForm((p) => ({ ...p, indoorOutdoor: v }))}
                />
              </>
            ) : (
              <>
                <InfoRow label="Address" value={[f.address, f.city].filter(Boolean).join(", ") || "—"} />
                <InfoRow label="Phone" value={f.phone || "—"} />
                <InfoRow
                  label="Website"
                  value={
                    f.website ? (
                      <a href={f.website} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline break-all">
                        {f.website}
                      </a>
                    ) : (
                      "—"
                    )
                  }
                />
                <InfoRow label="Type" value={f.indoorOutdoor || "—"} />
              </>
            )}
            <InfoRow
              label="Field status"
              value={
                <>
                  <span className={f.status === "active" ? "text-positive" : "text-ink-soft"}>
                    {FIELD_STATUS_LABELS[f.status] || f.status}
                  </span>
                  {f.statusNotes && <span className="block text-xs text-ink-soft mt-0.5">{f.statusNotes}</span>}
                </>
              }
            />
            <InfoRow
              label="Claim"
              value={f.claimPending ? "pending claim" : f.claimed ? "claimed" : "unclaimed"}
            />
            <InfoRow label="Owner" value={f.ownerName} />
            <InfoRow label="Owner email" value={f.ownerEmail || "—"} />
            <InfoRow
              label="Fee model"
              value={
                f.ownerId ? (
                  <>
                    <select
                      value={f.feeModel || ""}
                      onChange={(e) => handleFeeModelChange(e.target.value)}
                      disabled={feeModelSaving}
                      className="text-sm rounded-lg border border-cream-line bg-cream/50 px-2 py-1 outline-none focus:border-accent disabled:opacity-50"
                    >
                      <option value="" disabled>
                        Choose…
                      </option>
                      <option value="pass_to_player">{FEE_MODEL_LABELS.pass_to_player}</option>
                      <option value="absorb">{FEE_MODEL_LABELS.absorb}</option>
                    </select>
                    {feeModelSaving && <span className="ml-2 text-xs text-ink-soft">Saving…</span>}
                    {feeModelError && <div className="text-xs text-negative mt-1">{feeModelError}</div>}
                  </>
                ) : (
                  "not chosen yet"
                )
              }
            />
            <InfoRow label="Payouts enabled" value={f.payoutsEnabled ? "yes" : "no"} />
            <InfoRow label="Events" value={f.eventsCount} />
            <InfoRow label="Paid bookings" value={f.paidBookingsCount} />
            <InfoRow label="Revenue (Atlas fee)" value={money(f.revenueCents)} />
            <InfoRow
              label="Welcome package (cold mailer)"
              value={
                f.welcomePackageStatus?.sent
                  ? `sent${
                      f.welcomePackageStatus.sentAt?.toDate
                        ? ` ${f.welcomePackageStatus.sentAt.toDate().toLocaleDateString()}`
                        : ""
                    }`
                  : "not sent yet"
              }
            />
          </div>

          {editing ? (
            <div>
              <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-1.5">Social</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <EditField label="Facebook" value={form.facebook} onChange={(v) => setForm((p) => ({ ...p, facebook: v }))} />
                <EditField label="Instagram" value={form.instagram} onChange={(v) => setForm((p) => ({ ...p, instagram: v }))} />
                <EditField label="Discord" value={form.discord} onChange={(v) => setForm((p) => ({ ...p, discord: v }))} />
                <EditField label="YouTube" value={form.youtube} onChange={(v) => setForm((p) => ({ ...p, youtube: v }))} />
              </div>
            </div>
          ) : (
            (f.facebook || f.instagram || f.discord || f.youtube) && (
              <div>
                <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-1.5">Social</div>
                <div className="flex flex-wrap gap-3 text-sm">
                  {f.facebook && (
                    <a href={f.facebook} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                      Facebook
                    </a>
                  )}
                  {f.instagram && (
                    <a href={f.instagram} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                      Instagram
                    </a>
                  )}
                  {f.discord && (
                    <a href={f.discord} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                      Discord
                    </a>
                  )}
                  {f.youtube && (
                    <a href={f.youtube} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                      YouTube
                    </a>
                  )}
                </div>
              </div>
            )
          )}

          {editing ? (
            <div>
              <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-1.5">About</div>
              <textarea
                value={form.about}
                onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))}
                rows={3}
                className="w-full rounded-lg border border-cream-line bg-cream/50 px-3 py-2 text-sm outline-none focus:border-accent resize-none"
              />
            </div>
          ) : (
            f.about && (
              <div>
                <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-1.5">About</div>
                <p className="text-sm text-ink">{f.about}</p>
              </div>
            )
          )}

          <div className="border-t border-cream-line pt-4">
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">Notes</div>
            {notesLoading ? (
              <p className="text-sm text-ink-soft">Loading notes…</p>
            ) : notes.length === 0 ? (
              <p className="text-sm text-ink-soft italic mb-3">No notes yet.</p>
            ) : (
              <div className="space-y-3 mb-3 max-h-48 overflow-y-auto pr-1">
                {notes.map((n) => (
                  <div key={n.id} className="text-sm">
                    <div className="text-ink whitespace-pre-wrap">{n.text}</div>
                    <div className="text-[10px] text-ink-soft mt-0.5">
                      {n.createdAt?.toDate ? n.createdAt.toDate().toLocaleString() : "just now"}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {noteError && <p className="text-xs text-negative mb-2">{noteError}</p>}
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add a note…"
              rows={2}
              className="w-full rounded-lg border border-cream-line bg-cream/50 px-3 py-2 text-sm outline-none focus:border-accent resize-none"
            />
            <button
              onClick={handleAddNote}
              disabled={saving || !noteText.trim()}
              className="mt-2 text-xs font-medium px-3 py-1.5 rounded-full bg-navy text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : "Add note"}
            </button>
          </div>

          {(f.dataSource || f.lastScraped) && (
            <p className="text-[10px] text-ink-soft">
              Source: {f.dataSource || "—"}
              {f.lastScraped ? ` · last checked ${f.lastScraped}` : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// Click a player's callsign in the Players table to open this. The catalog
// (achievementCatalog) is passed down rather than fetched here — it's the
// same static list for every player, already loaded once at dashboard load
// (see useAdminData.js), no reason to refetch it per player. Granting is
// optimistic + backed by a background reload (onGranted, implemented in
// Dashboard) rather than a dedicated re-fetch-this-player call, since a
// full reload already re-derives patches for everyone in one pass.
function PlayerModal({ player: p, achievementCatalog, onClose, onGranted, onRemoved }) {
  const [grantingId, setGrantingId] = useState(null);
  const [grantError, setGrantError] = useState("");
  // Two-step remove (click Remove, then Confirm) instead of window.confirm,
  // so a stray click can't delete a patch.
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [removeError, setRemoveError] = useState("");

  // A patch comes back on the player's next app open if it's auto-earned:
  // its catalog entry has a trigger, or it isn't in the catalog at all
  // (an event's check-in reward). Matched by name, since self-earned patch
  // doc ids are a slug of the name and can differ from the catalog id.
  function mayReturn(patch) {
    const entry = achievementCatalog.find((c) => c.name === patch.name);
    return entry ? !!entry.trigger : true;
  }

  async function handleRemove(patch) {
    setRemovingId(patch.id);
    setRemoveError("");
    try {
      await removePatchFromPlayer(p.uid, patch.id);
      setConfirmRemoveId(null);
      onRemoved(patch);
    } catch (err) {
      console.error("Couldn't remove patch:", err);
      setRemoveError("Couldn't remove — try again.");
    } finally {
      setRemovingId(null);
    }
  }

  const ownedIds = new Set(p.patches.map((patch) => patch.id));

  async function handleGrant(patch) {
    setGrantingId(patch.id);
    setGrantError("");
    try {
      const result = await grantPatchToPlayer(p.uid, patch);
      onGranted(patch, result);
    } catch (err) {
      console.error("Couldn't grant patch:", err);
      setGrantError("Couldn't grant — try again.");
    } finally {
      setGrantingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-30 bg-navy/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-cream-line px-6 py-4 flex items-center justify-between z-10 rounded-t-2xl">
          <div className="flex items-center gap-3">
            {p.avatarUrl ? (
              <img src={p.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <UserCircle2 size={28} className="text-ink-soft" />
            )}
            <h2 className="font-display font-bold text-navy text-lg">{p.callsign}</h2>
          </div>
          <button onClick={onClose} className="text-ink-soft hover:text-navy" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <InfoRow label="Email" value={p.email || "—"} />
            <InfoRow label="Team" value={p.teamName || "—"} />
            <InfoRow
              label="Joined"
              value={p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString() : "—"}
            />
            <InfoRow label="Verified" value={p.verified ? "yes" : "no"} />
            <InfoRow label="Referrals" value={p.referralCount} />
            <InfoRow label="Patches" value={p.patchCount} />
          </div>

          <div>
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">
              Owned patches
            </div>
            {removeError && <p className="text-xs text-negative mb-2">{removeError}</p>}
            {p.patches.length === 0 ? (
              <p className="text-sm text-ink-soft italic">No patches yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {p.patches.map((patch) => {
                  const confirming = confirmRemoveId === patch.id;
                  const removing = removingId === patch.id;
                  return (
                    <div key={patch.id} className="flex items-center gap-2 text-sm">
                      {patch.imageUrl ? (
                        <img src={patch.imageUrl} alt="" className="w-8 h-8 rounded object-cover flex-shrink-0" />
                      ) : (
                        <Award size={20} className="text-ink-soft flex-shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-ink truncate" title={patch.name}>{patch.name}</div>
                        <div className="text-[10px] text-ink-soft">
                          {confirming && mayReturn(patch)
                            ? "Auto-earned. Comes back if they still qualify."
                            : patch.addedAt?.toDate ? patch.addedAt.toDate().toLocaleDateString() : ""}
                        </div>
                      </div>
                      {confirming ? (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => handleRemove(patch)}
                            disabled={removing}
                            className="text-xs font-medium px-2.5 py-1 rounded-full border bg-negative/10 text-negative border-negative/30 hover:bg-negative/20 disabled:opacity-50"
                          >
                            {removing ? "Removing…" : "Confirm"}
                          </button>
                          <button
                            onClick={() => setConfirmRemoveId(null)}
                            disabled={removing}
                            className="text-xs text-ink-soft hover:text-navy px-1 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setConfirmRemoveId(patch.id); setRemoveError(""); }}
                          className="flex-shrink-0 text-ink-soft hover:text-negative p-1"
                          title="Remove patch"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-cream-line pt-4">
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">
              Grant a patch
            </div>
            {grantError && <p className="text-xs text-negative mb-2">{grantError}</p>}
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {achievementCatalog.map((patch) => {
                const owned = ownedIds.has(patch.id);
                return (
                  <div
                    key={patch.id}
                    className="flex items-center justify-between gap-2 text-sm border border-cream-line rounded-lg px-2 py-1.5"
                  >
                    <span className="text-ink truncate" title={patch.details || patch.name}>
                      {patch.name}
                    </span>
                    <button
                      onClick={() => handleGrant(patch)}
                      disabled={owned || grantingId === patch.id}
                      className={`flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 ${
                        owned
                          ? "bg-positive/10 text-positive border-positive/30"
                          : "bg-cream text-ink-soft border-cream-line hover:border-accent hover:text-accent"
                      }`}
                    >
                      {owned ? "Owned" : grantingId === patch.id ? "Granting…" : "Grant"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Click a booking row to open this. Entirely read-only — no write path,
// same as everything else in this portal apart from the handful of
// documented exceptions (welcome package, field claim approval, field
// info edit, admin notes, patch granting, fee model).
const EMAIL_STATUS_LABELS = { sent: "Sent", failed: "Failed", not_tracked: "Not tracked" };
const EMAIL_STATUS_CLASSES = {
  sent: "bg-positive/10 text-positive border-positive/30",
  failed: "bg-negative/10 text-negative border-negative/30",
  not_tracked: "bg-cream text-ink-soft border-cream-line",
};

function BookingModal({ booking: b, onClose }) {
  return (
    <div className="fixed inset-0 z-30 bg-navy/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-cream-line px-6 py-4 flex items-center justify-between z-10 rounded-t-2xl">
          <div className="flex items-center gap-3">
            {b.avatarUrl ? (
              <img src={b.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <UserCircle2 size={28} className="text-ink-soft" />
            )}
            <div>
              <h2 className="font-display font-bold text-navy text-lg leading-tight">{b.callsign}</h2>
              <div className="text-xs text-ink-soft">{b.fieldName} &middot; {b.eventTitle}</div>
            </div>
          </div>
          <button onClick={onClose} className="text-ink-soft hover:text-navy" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <InfoRow label="Email" value={b.email || "—"} />
            <InfoRow
              label="Booked"
              value={b.bookedAt?.toDate ? b.bookedAt.toDate().toLocaleString() : "—"}
            />
            <InfoRow
              label="Event date"
              value={b.eventDate?.toDate ? b.eventDate.toDate().toLocaleDateString() : "—"}
            />
            <InfoRow label="Total" value={b.paid ? (b.freeEntry ? "Free entry (gift)" : b.paidByVoucher ? "Voucher" : money(b.amountPaidCents)) : "Free"} />
            <InfoRow label="Party" value={b.partyLabel} />
            {b.minorCallsigns.length > 0 && (
              <InfoRow label="Child profiles" value={b.minorCallsigns.join(", ")} />
            )}
            {b.selectedChoiceLabel && <InfoRow label="Price option" value={b.selectedChoiceLabel} />}
            {b.selectedRentals.length > 0 && (
              <InfoRow
                label="Rentals"
                value={b.selectedRentals.map((r) => `${r.qty > 1 ? `${r.qty}× ` : ""}${r.label || r.name || "Rental"}`).join(", ")}
              />
            )}
            <InfoRow
              label="Confirmation email"
              value={
                <span
                  className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full border ${EMAIL_STATUS_CLASSES[b.emailStatus]}`}
                  title={b.confirmationEmailError || ""}
                >
                  {EMAIL_STATUS_LABELS[b.emailStatus]}
                </span>
              }
            />
          </div>

          {b.confirmationEmailError && (
            <p className="text-xs text-negative">Last error: {b.confirmationEmailError}</p>
          )}

          <div className="border-t border-cream-line pt-4">
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">
              Reference (for Michael, not a stored field)
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <InfoRow label="Check-in code" value={b.atlasCode || "None yet"} />
              <InfoRow label="Checked in" value={b.checkedIn ? `Yes · ${CHECKIN_METHOD_LABELS[b.checkInMethod]}` : "No"} />
              <InfoRow label="Display ref" value={b.bookingRef} />
              {b.stripeCheckoutSessionId && (
                <InfoRow label="Stripe session" value={b.stripeCheckoutSessionId} />
              )}
              <InfoRow label="Event ID" value={b.eventId} />
              <InfoRow label="Player UID" value={b.uid} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Payouts/charges reuse the exact same Stripe Connect account fields a
// field owner's row already shows (owners/{uid}.payoutsEnabled/
// chargesEnabled) -- organizers and field owners share one account doc,
// so this is the same data, not a parallel Stripe integration.
const PAYOUT_STATUS_LABELS = { enabled: "Payouts enabled", pending: "Not set up" };
const PAYOUT_STATUS_CLASSES = {
  enabled: "bg-positive/10 text-positive border-positive/30",
  pending: "bg-negative/10 text-negative border-negative/30",
};
// FEE_MODEL_LABELS (absorb/pass_to_player) is already imported above from
// useAdminData.js for a field owner's account-level choice -- reused as-is
// here for an organizer event's per-event stamp, same vocabulary.

function OrganizerModal({ organizer: o, onClose, onVerifiedChange }) {
  const payoutStatus = o.payoutsEnabled ? "enabled" : "pending";
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const verifiedAt = o.organizerVerifiedAt?.toDate ? o.organizerVerifiedAt.toDate() : o.organizerVerifiedAt ? new Date(o.organizerVerifiedAt) : null;
  const changeVerified = async (next) => {
    setVerifyBusy(true);
    setVerifyError("");
    try {
      const r = await setOrganizerVerified(o.id, next);
      onVerifiedChange?.(o.id, { organizerVerified: r.verified, organizerVerifiedAt: r.at ? new Date(r.at) : null });
      setConfirmVerify(false);
    } catch (err) {
      console.error("setOrganizerVerified failed:", err);
      setVerifyError(err?.message || "Couldn't change verification.");
    } finally {
      setVerifyBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-30 bg-navy/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-cream-line px-6 py-4 flex items-center justify-between z-10 rounded-t-2xl">
          <div>
            <h2 className="font-display font-bold text-navy text-lg leading-tight">{o.organizerName}</h2>
            <div className="text-xs text-ink-soft flex items-center gap-2 flex-wrap">
              {o.email || "—"}
              {o.testAccount && (
                <span className="inline-block text-xs font-medium px-2 py-0.5 rounded-full border bg-cream text-ink-soft border-cream-line">
                  Test account
                </span>
              )}
              {o.isFieldOwnerToo && (
                <span className="inline-block text-xs font-medium px-2 py-0.5 rounded-full border bg-cream text-ink-soft border-cream-line">
                  Also a field owner
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="text-ink-soft hover:text-navy" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className={`rounded-xl border p-4 ${o.organizerVerified ? "border-positive/30 bg-positive/5" : "border-cream-line bg-cream/40"}`}>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-sm font-semibold text-navy flex items-center gap-1.5">
                  {o.organizerVerified ? <><Check size={15} className="text-positive" /> Verified organizer</> : "Not verified"}
                </div>
                <div className="text-xs text-ink-soft mt-0.5">
                  {o.organizerVerified
                    ? `Since ${verifiedAt ? verifiedAt.toLocaleDateString() : "—"}. They can move tickets on their own events.`
                    : "Verifying lets them move tickets on their own events. Later it also unlocks the badge, the Major label and guest checkout."}
                </div>
              </div>
              {!confirmVerify ? (
                <button
                  type="button"
                  onClick={() => setConfirmVerify(true)}
                  className={`text-sm font-semibold px-3 py-1.5 rounded-lg border ${o.organizerVerified ? "border-negative/40 text-negative hover:bg-negative/5" : "border-accent bg-accent text-white hover:opacity-90"}`}
                >
                  {o.organizerVerified ? "Remove verification" : "Verify"}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink">{o.organizerVerified ? `Remove verification from ${o.organizerName}?` : `Verify ${o.organizerName}?`}</span>
                  <button type="button" onClick={() => setConfirmVerify(false)} disabled={verifyBusy} className="text-sm px-3 py-1.5 rounded-lg border border-cream-line text-ink-soft">Cancel</button>
                  <button
                    type="button"
                    onClick={() => changeVerified(!o.organizerVerified)}
                    disabled={verifyBusy}
                    className={`text-sm font-semibold px-3 py-1.5 rounded-lg ${o.organizerVerified ? "bg-negative text-white" : "bg-accent text-white"} disabled:opacity-50`}
                  >
                    {verifyBusy ? "Saving…" : o.organizerVerified ? "Remove" : "Verify"}
                  </button>
                </div>
              )}
            </div>
            {verifyError && <p className="text-xs text-negative mt-2">{verifyError}</p>}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <InfoRow label="Account name" value={o.name || "—"} />
            <InfoRow
              label="Payouts"
              value={
                <span
                  className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full border ${PAYOUT_STATUS_CLASSES[payoutStatus]}`}
                >
                  {PAYOUT_STATUS_LABELS[payoutStatus]}
                </span>
              }
            />
            <InfoRow label="Charges enabled" value={o.chargesEnabled ? "yes" : "no"} />
            <InfoRow
              label="Organizer terms"
              value={
                o.acceptedOrganizerTermsVersion
                  ? `Accepted ${o.acceptedOrganizerTermsVersion}${
                      o.acceptedOrganizerTermsAt?.toDate
                        ? ` · ${o.acceptedOrganizerTermsAt.toDate().toLocaleDateString()}`
                        : ""
                    }`
                  : "Not yet accepted"
              }
            />
            <InfoRow label="Joined" value={o.createdAt?.toDate ? o.createdAt.toDate().toLocaleDateString() : "—"} />
            <InfoRow label="Events" value={`${o.eventsCount} (${o.upcomingEventsCount} upcoming)`} />
            <InfoRow
              label="Fee model"
              value={`${o.feeModelCounts.absorb} absorb, ${o.feeModelCounts.pass_to_player} pass to player`}
            />
            <InfoRow label="Paid bookings" value={o.paidBookingsCount} />
            <InfoRow label="Gross ticket sales" value={money(o.grossCents)} />
            <InfoRow label="Revenue (Atlas fee)" value={money(o.feeRevenueCents)} />
          </div>

          <div className="border-t border-cream-line pt-4">
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">
              Events hosted
            </div>
            <div className="overflow-auto max-h-56 border border-cream-dim rounded-lg">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="text-left text-ink-soft uppercase tracking-wide">
                    <th className="pb-2 pt-2 pl-2 font-medium">Event</th>
                    <th className="pb-2 pt-2 font-medium">Date</th>
                    <th className="pb-2 pt-2 font-medium">Fee model</th>
                    <th className="pb-2 pt-2 pr-2 font-medium text-right">Paid bookings</th>
                  </tr>
                </thead>
                <tbody>
                  {o.events.map((e) => (
                    <tr key={e.id} className="border-t border-cream-dim">
                      <td className="py-2 pl-2 text-ink">
                        {e.title}
                        {(e.testEvent || e.canceled || e.deleted) && (
                          <span className="text-ink-soft">
                            {" "}
                            ({[e.testEvent && "test", e.canceled && "canceled", e.deleted && "deleted"].filter(Boolean).join(", ")})
                          </span>
                        )}
                        <div className="text-ink-soft">
                          {[e.venueName, [e.venueCity, e.venueState].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="py-2 text-ink-soft">{e.date || "—"}</td>
                      <td className="py-2 text-ink">{FEE_MODEL_LABELS[e.feeModel]}</td>
                      <td className="py-2 pr-2 text-ink text-right">{e.paidBookingsCount}</td>
                    </tr>
                  ))}
                  {o.events.length === 0 && (
                    <tr><td colSpan={4} className="py-4 text-center text-ink-soft">No events yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-cream-line pt-4">
            <div className="text-ink-soft text-[10px] font-semibold uppercase tracking-wide mb-2">
              Reference (for Michael, not a stored field)
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <InfoRow label="Account UID" value={o.id} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CHECKIN_METHOD_LABELS = { qr: "QR", code: "Code", name: "Name", before: "Before tracking" };

// How check-ins happened (2026-10-22): QR scan, check-in code, or name
// search. Per event plus a total. Majors added 2026-12-12: filter by all,
// field events only, Majors only, one field, or one organizer.
function CheckInMethodsSection({ stats }) {
  const [hostFilter, setHostFilter] = useState("all");
  const optionsFor = (type) =>
    [...new Map(stats.filter((r) => r.hostType === type).map((r) => [r.hostKey, r.hostName])).entries()]
      .sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const fieldOptions = optionsFor("field");
  const majorOptions = optionsFor("major");
  const rows = hostFilter === "all"
    ? stats
    : hostFilter === "type:field"
    ? stats.filter((r) => r.hostType === "field")
    : hostFilter === "type:major"
    ? stats.filter((r) => r.hostType === "major")
    : stats.filter((r) => r.hostKey === hostFilter);
  const totalLabel = hostFilter === "all"
    ? "All events"
    : hostFilter === "type:field"
    ? "All field events"
    : hostFilter === "type:major"
    ? "All Majors"
    : hostFilter.startsWith("org:")
    ? "All events by this organizer"
    : "All events at this field";
  const total = rows.reduce((acc, r) => {
    ["qr", "code", "name", "before", "total"].forEach((k) => { acc[k] += r[k]; });
    return acc;
  }, { qr: 0, code: 0, name: 0, before: 0, total: 0 });
  const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : "—");
  const cell = (r, k) => (
    <td className="py-2 text-ink text-right">
      {r[k]} <span className="text-ink-soft text-xs">{pct(r[k], r.total)}</span>
    </td>
  );
  return (
    <section id="checkins" className="bg-white rounded-2xl shadow-md p-5 mt-8 scroll-mt-16">
      <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
        <h2 className="font-display font-bold text-navy flex items-center gap-2">
          <Ticket size={16} /> Check-in methods
        </h2>
        <select
          value={hostFilter}
          onChange={(e) => setHostFilter(e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent"
        >
          <option value="all">All events</option>
          <option value="type:field">Field events only</option>
          <option value="type:major">Majors only</option>
          {fieldOptions.length > 0 && (
            <optgroup label="Fields">
              {fieldOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </optgroup>
          )}
          {majorOptions.length > 0 && (
            <optgroup label="Majors (by organizer)">
              {majorOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </optgroup>
          )}
        </select>
      </div>
      <p className="text-xs text-ink-soft mb-3">
        How players were checked in at field events and Majors: QR scan, check-in code, or name search. "Before tracking" are
        check-ins from before this was recorded (2026-10-22). Test bookings are left out. Percentages are of that row's check-ins.
      </p>
      <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="sticky top-0 bg-white shadow-sm">
            <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
              <th className="pb-2 pt-2 pl-2 font-medium">Event</th>
              <th className="pb-2 pt-2 font-medium text-right">QR</th>
              <th className="pb-2 pt-2 font-medium text-right">Code</th>
              <th className="pb-2 pt-2 font-medium text-right">Name</th>
              <th className="pb-2 pt-2 font-medium text-right">Before tracking</th>
              <th className="pb-2 pt-2 pr-2 font-medium text-right">Check-ins</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-cream-dim bg-cream/40 font-medium">
              <td className="py-2 pl-2 text-navy">{totalLabel}</td>
              {cell(total, "qr")}
              {cell(total, "code")}
              {cell(total, "name")}
              {cell(total, "before")}
              <td className="py-2 pr-2 text-ink text-right">{total.total}</td>
            </tr>
            {rows.map((r) => (
              <tr key={r.eventId} className="border-t border-cream-dim">
                <td className="py-2 pl-2 text-ink">
                  {r.eventTitle}
                  {r.hostType === "major" && (
                    <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-navy text-white">Major</span>
                  )}
                  {r.testEvent && (
                    <span className="ml-1 align-middle text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-cream-dim text-ink-soft">Test</span>
                  )}
                  <div className="text-xs text-ink-soft">
                    {r.hostType === "major" ? `${r.hostName}${r.fieldName && r.fieldName !== "—" ? ` @ ${r.fieldName}` : ""}` : r.fieldName}
                    {r.eventDate ? ` · ${r.eventDate}` : ""}
                  </div>
                </td>
                {cell(r, "qr")}
                {cell(r, "code")}
                {cell(r, "name")}
                {cell(r, "before")}
                <td className="py-2 pr-2 text-ink text-right">{r.total}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="py-4 text-center text-ink-soft">No check-ins yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---- Click-to-sort table headers, shared by every listing table in the
// dashboard (Fields, Organizers, Welcome package targets, Players,
// Bookings) -- one sort behavior and one visual treatment instead of five
// hand-rolled copies.
//
// Each table keeps whatever default order summarize() already gives it
// (most fields: revenue desc; players/organizers: newest first; bookings:
// newest first) until a header is clicked -- useSort()'s initial
// { key: null } makes applySort a no-op, so nothing changes until the
// admin actually asks for a different order.
//
// For a status-like column (Claim, Payouts, Field status, Email, Check-
// in) the value-getter below returns a small rank rather than the raw
// label, chosen so the notable/positive state sorts to the top on the
// very first click -- claimed before pending before unclaimed, payouts
// enabled before not, sent before not-tracked before failed, and so on.
// That's the exact behavior asked for ("click Claim, see claimed fields
// at the top"), generalized to every other status column rather than
// special-cased to just that one.
function compareValues(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === "string" && typeof b === "string") {
    return a.localeCompare(b, undefined, { sensitivity: "base" });
  }
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function applySort(rows, sort, columns) {
  const getValue = columns[sort.key];
  if (!getValue) return rows;
  const sorted = [...rows].sort((a, b) => compareValues(getValue(a), getValue(b)));
  return sort.dir === "asc" ? sorted : sorted.reverse();
}

function useSort() {
  const [sort, setSort] = useState({ key: null, dir: "desc" });
  const onSort = (key) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
  return [sort, onSort];
}

function SortTh({ children, sortKey, sort, onSort, align, className = "" }) {
  const active = sort.key === sortKey;
  const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ChevronUp : ChevronDown;
  return (
    <th className={`pb-2 pt-2 font-medium ${align === "right" ? "text-right" : ""} ${className}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-navy ${active ? "text-navy" : ""} ${
          align === "right" ? "flex-row-reverse" : ""
        }`}
      >
        {children}
        <Icon size={12} className={active ? "text-navy" : "text-ink-soft/40"} />
      </button>
    </th>
  );
}

const FIELD_SORT_COLUMNS = {
  field: (f) => f.name,
  owner: (f) => f.ownerName,
  status: (f) => (f.status === "active" ? 1 : 0),
  claim: (f) => (f.claimed ? 2 : f.claimPending ? 1 : 0),
  events: (f) => f.eventsCount,
  paidBookings: (f) => f.paidBookingsCount,
  revenue: (f) => f.revenueCents,
};

const ORGANIZER_SORT_COLUMNS = {
  organizer: (o) => o.organizerName,
  verified: (o) => (o.organizerVerified ? 1 : 0),
  email: (o) => o.email,
  payouts: (o) => (o.payoutsEnabled ? 1 : 0),
  events: (o) => o.eventsCount,
  revenue: (o) => o.feeRevenueCents,
};

const ADDRESS_SORT_COLUMNS = {
  field: (f) => f.name,
  address: (f) => [f.address, f.city].filter(Boolean).join(", "),
  sent: (f) => (f.welcomePackageStatus?.sent ? 1 : 0),
};

function playerJoinedMillis(p) {
  if (p.createdAt?.toMillis) return p.createdAt.toMillis();
  if (p.createdAt) {
    const t = new Date(p.createdAt).getTime();
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

const PLAYER_SORT_COLUMNS = {
  callsign: (p) => p.callsign,
  email: (p) => p.email,
  team: (p) => p.teamName,
  patches: (p) => p.patchCount,
  joined: playerJoinedMillis,
};

function bookingBookedMillis(b) {
  if (b.bookedAt?.toMillis) return b.bookedAt.toMillis();
  if (b.bookedAt) {
    const t = new Date(b.bookedAt).getTime();
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

const BOOKING_SORT_COLUMNS = {
  player: (b) => b.callsign,
  field: (b) => b.fieldName,
  booked: bookingBookedMillis,
  total: (b) => (b.paid ? b.amountPaidCents ?? 0 : 0),
  party: (b) => b.partyLabel,
  email: (b) => (b.emailStatus === "sent" ? 2 : b.emailStatus === "not_tracked" ? 1 : 0),
  checkin: (b) => (b.checkedIn ? 1 : 0),
  code: (b) => b.atlasCode || b.bookingRef,
};

function Dashboard({ email, onSignOut, data, loading, error, reload }) {
  const s = summarize(data);
  // All the header's page-switch/external links live behind one hamburger
  // menu now instead of a row of inline nav items -- that row kept growing
  // every time a new admin page shipped (insights, feedback, patches...).
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  // Both lists are capped-height + searchable rather than growing the page
  // forever — Fields especially: fine today at one field, unusable as a
  // full-page scroll once Atlas is national. The sticky jump nav below
  // covers the "get me to Addresses without scrolling past all of Fields"
  // case regardless of how long either list gets.
  const [fieldSearch, setFieldSearch] = useState("");
  const [addressSearch, setAddressSearch] = useState("");
  const [selectedField, setSelectedField] = useState(null);
  const [playerSearch, setPlayerSearch] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const fieldRows = (s?.fieldRows || []).filter((f) =>
    `${f.name} ${f.ownerName} ${f.status}`.toLowerCase().includes(fieldSearch.toLowerCase())
  );
  const [fieldSort, onSortField] = useSort();

  const [organizerSearch, setOrganizerSearch] = useState("");
  const [selectedOrganizer, setSelectedOrganizer] = useState(null);
  // Verify/unverify changes made this session, so the list updates without
  // a full refresh (the data hook loads once).
  const [verifiedOverrides, setVerifiedOverrides] = useState({});
  const organizerRows = (s?.organizerRows || []).map((o) => (o.id in verifiedOverrides ? { ...o, ...verifiedOverrides[o.id] } : o)).filter((o) =>
    `${o.organizerName} ${o.email || ""}`.toLowerCase().includes(organizerSearch.toLowerCase())
  );
  const [organizerSort, onSortOrganizer] = useSort();
  // Welcome package targets — cold-mail candidates, not fulfillment.
  // Unclaimed (that's the whole point: get them to sign up) and excludes
  // closed/non-airsoft/relocated fields, same inactive-status list used
  // for the Fields table's status labels.
  const addressCandidates = (s?.fieldRows || []).filter(
    (f) => !f.claimed && !Object.keys(FIELD_STATUS_LABELS).includes(f.status)
  );
  const addressRows = addressCandidates.filter((f) =>
    `${f.name} ${f.city || ""} ${f.address || ""}`.toLowerCase().includes(addressSearch.toLowerCase())
  );
  const [addressSort, onSortAddress] = useSort();

  const playerRows = (s?.playerRows || []).filter((p) =>
    `${p.callsign} ${p.email || ""} ${p.teamName || ""}`.toLowerCase().includes(playerSearch.toLowerCase())
  );
  const [playerSort, onSortPlayer] = useSort();

  const [bookingSearch, setBookingSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const bookingRows = (s?.bookingRows || []).filter((b) =>
    `${b.callsign} ${b.email || ""} ${b.fieldName} ${b.eventTitle}`.toLowerCase().includes(bookingSearch.toLowerCase())
  );
  const [bookingSort, onSortBooking] = useSort();

  // Marking a welcome package "Sent" is the admin portal's one write path
  // (everything else here is read-only by design). No optimistic local
  // state — it writes, then reloads from Firestore, same as the header's
  // own Refresh button, so this stays the single source of truth rather
  // than risking the UI and the database disagreeing after a failed write.
  const [sendingIds, setSendingIds] = useState(new Set());
  const [sendError, setSendError] = useState("");
  async function handleToggleSent(fieldId, sent) {
    setSendError("");
    setSendingIds((prev) => new Set(prev).add(fieldId));
    try {
      await setWelcomePackageSent(fieldId, sent);
      await reload();
    } catch (err) {
      console.error("Couldn't update welcome package status:", err);
      setSendError("Couldn't save — try again.");
    } finally {
      setSendingIds((prev) => {
        const next = new Set(prev);
        next.delete(fieldId);
        return next;
      });
    }
  }

  const [claimActionIds, setClaimActionIds] = useState(new Set());
  const [claimActionError, setClaimActionError] = useState("");
  async function handleApproveClaim(fieldId, requestedByUid) {
    setClaimActionError("");
    setClaimActionIds((prev) => new Set(prev).add(fieldId));
    try {
      await approveFieldClaim(fieldId, requestedByUid);
      await reload();
    } catch (err) {
      console.error("Couldn't approve field claim:", err);
      setClaimActionError("Couldn't approve — try again.");
    } finally {
      setClaimActionIds((prev) => {
        const next = new Set(prev);
        next.delete(fieldId);
        return next;
      });
    }
  }
  async function handleRejectClaim(fieldId) {
    setClaimActionError("");
    setClaimActionIds((prev) => new Set(prev).add(fieldId));
    try {
      await rejectFieldClaim(fieldId);
      await reload();
    } catch (err) {
      console.error("Couldn't reject field claim:", err);
      setClaimActionError("Couldn't reject — try again.");
    } finally {
      setClaimActionIds((prev) => {
        const next = new Set(prev);
        next.delete(fieldId);
        return next;
      });
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-navy text-white px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-y-2">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <LayoutDashboard size={20} />
            <span className="font-display font-bold">Atlas Admin</span>
          </div>
          {/* All page-switch links (hash-based, internal -- see AdminShell
              below) and both sister-app links (real navigations, opened in
              a new tab rather than taking over this dashboard's own tab,
              same convention as every external redirect in Atlas -- see
              atlas-stack.md) live behind one menu button instead of a
              growing row of inline links. */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNavMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 text-sm opacity-90 hover:opacity-100"
              aria-expanded={navMenuOpen}
              aria-haspopup="true"
            >
              <Menu size={16} /> Menu
            </button>
            {navMenuOpen && (
              <>
                {/* Click-outside-to-close overlay, same convention as this
                    file's modals (e.g. PlayerModal/FieldModal). */}
                {/* z-40/z-50: the page's sticky jump-nav bar (just below
                    the header) is z-20, and with equal z-index ties break
                    by DOM order, so a lower value here loses to that later
                    sticky element and the menu rendered underneath it. */}
                <div className="fixed inset-0 z-40" onClick={() => setNavMenuOpen(false)} />
                <nav className="absolute left-0 top-full mt-2 z-50 w-56 bg-white text-navy rounded-lg shadow-xl border border-cream-line py-1 flex flex-col">
                  <a
                    href="https://playerapp.airsoftatlas.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setNavMenuOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm hover:bg-cream"
                  >
                    Player App <ExternalLink size={12} />
                  </a>
                  <a
                    href="https://ownerapp.airsoftatlas.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setNavMenuOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm hover:bg-cream"
                  >
                    Owner App <ExternalLink size={12} />
                  </a>
                  <div className="border-t border-cream-line my-1" />
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "insights"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Email &amp; signup insights
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "bookings"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Bookings (move a ticket)
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "feedback"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "cards"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Trading cards
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "photo-reports"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Photo reports
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "skins"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Skins
                  </button>
                  <button
                    type="button"
                    onClick={() => { window.location.hash = "patches"; setNavMenuOpen(false); }}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-left hover:bg-cream"
                  >
                    Owner &amp; team patches
                  </button>
                </nav>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm min-w-0">
          <button onClick={reload} className="flex items-center gap-1 opacity-90 hover:opacity-100" title="Refresh">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <span className="opacity-70 hidden sm:inline truncate max-w-[16rem]">{email}</span>
          <button onClick={onSignOut} className="flex items-center gap-1 opacity-90 hover:opacity-100">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      {/* Sticky so you can jump straight to a section from anywhere on the
          page — the real fix for "scroll forever to reach Addresses" as
          Fields grows, independent of section order or either list's
          length. */}
      {/* Mobile (2026-12-12): the links scroll sideways inside the bar
          (overflow-x-auto + nowrap) instead of widening the whole page,
          which broke horizontal scrolling on phones. */}
      <nav className="sticky top-0 z-20 bg-cream/95 backdrop-blur shadow-sm px-4 sm:px-6 py-2 flex items-center gap-4 text-sm overflow-x-auto whitespace-nowrap no-scrollbar">
        <a href="#fields" className="shrink-0 py-1 text-ink hover:text-accent">Fields</a>
        <a href="#organizers" className="shrink-0 py-1 text-ink hover:text-accent">Organizers</a>
        <a href="#owners" className="shrink-0 py-1 text-ink hover:text-accent">Owner accounts</a>
        <a href="#addresses" className="shrink-0 py-1 text-ink hover:text-accent">Welcome package targets</a>
        <a href="#players" className="shrink-0 py-1 text-ink hover:text-accent">Players</a>
        <a href="#bookings" className="shrink-0 py-1 text-ink hover:text-accent">Bookings</a>
        <a href="#checkins" className="shrink-0 py-1 pr-2 text-ink hover:text-accent">Check-ins</a>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {error && (
          <div className="mb-6 flex items-center gap-2 bg-negative/10 text-negative border border-negative/30 rounded-lg px-4 py-3 text-sm">
            <AlertCircle size={16} /> Couldn't load data: {error.message}
          </div>
        )}

        {loading && !data && <p className="text-ink-soft text-sm">Loading Atlas's current state…</p>}

        {s && (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {/* Row 1: the two headline revenue numbers, each spanning
                  half the grid so they read as a pair above the detail
                  cards rather than competing with them for attention. */}
              <StatCard
                icon={DollarSign}
                label="Total Atlas Revenue"
                value={money(s.totalAtlasRevenueCents)}
                sub="all-time platform fees"
                tone="positive"
                className="col-span-2"
              />
              <StatCard
                icon={Wallet}
                label="Total Payout Revenue"
                value={money(s.payoutRevenueCents)}
                sub={`sent to field owners — ${s.estimatedFeeCount ? `${s.estimatedFeeCount} bookings estimated (pre-tracking)` : "all-time, exact"}`}
                tone="accent"
                className="col-span-2"
              />
              <StatCard
                icon={MapPin}
                label="Fields claimed"
                value={`${s.fieldsClaimed} / ${s.fieldsTotal}`}
                sub={[
                  s.fieldsPending ? `${s.fieldsPending} pending claim` : "no pending claims",
                  s.fieldsInactive ? `${s.fieldsInactive} closed/no-airsoft excluded` : null,
                ].filter(Boolean).join(" · ")}
              />
              <StatCard
                icon={Ticket}
                label="Paid bookings (all-time)"
                value={s.paidBookingsTotal}
                sub={`${s.paidBookingsThisMonth} this month`}
              />
              <StatCard
                icon={Users}
                label="Field owners"
                value={s.ownersTotal}
                sub={`${s.payoutsEnabledCount} ready for payouts`}
              />
              <StatCard
                icon={CalendarDays}
                label="Events"
                value={s.eventsTotal}
                sub={`${s.upcomingEventsCount} upcoming`}
              />
              <StatCard
                icon={UserCircle2}
                label="Players"
                value={s.playersTotal ?? "—"}
                sub={s.playersTotal == null ? "couldn't load — check permissions" : "with a public profile"}
              />
              <StatCard
                icon={Shield}
                label="Teams"
                value={s.teamsTotal ?? "—"}
                sub={s.teamsTotal == null ? "couldn't load — check permissions" : undefined}
              />
              <StatCard
                icon={Award}
                label="Patches received"
                value={s.patchesTotal ?? "—"}
                sub={s.patchesTotal == null ? "couldn't load — check permissions" : "across all players"}
              />
              <StatCard
                icon={Bookmark}
                label="Saved events"
                value={s.savedEventsTotal}
                sub="currently favorited, not cumulative"
              />
            </section>

            <section className="grid md:grid-cols-2 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-md p-5">
                <h2 className="font-display font-bold text-navy mb-3">Owners by fee model</h2>
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(FEE_MODEL_LABELS).map(([key, label]) => (
                      <tr key={key} className="border-t border-cream-dim">
                        <td className="py-2 text-ink">{label}</td>
                        <td className="py-2 text-right font-medium text-navy">{s.ownersByFeeModel[key] || 0}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-cream-dim">
                      <td className="py-2 text-ink">Not chosen yet</td>
                      <td className="py-2 text-right font-medium text-navy">{s.ownersByFeeModel.unset || 0}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section id="fields" className="bg-white rounded-2xl shadow-md p-5 scroll-mt-16">
              <div className="flex items-center justify-between mb-3 gap-4 flex-wrap">
                <h2 className="font-display font-bold text-navy">Fields ({fieldRows.length}{fieldSearch ? ` of ${s.fieldRows.length}` : ""})</h2>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={fieldSearch}
                    onChange={(e) => setFieldSearch(e.target.value)}
                    placeholder="Search field or owner…"
                    className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-56"
                  />
                </div>
              </div>
              {claimActionError && (
                <div className="mb-3 flex items-center gap-2 bg-negative/10 text-negative border border-negative/30 rounded-lg px-3 py-2 text-xs">
                  <AlertCircle size={14} /> {claimActionError}
                </div>
              )}
              {/* Capped height + its own scroll, not the page's — this is
                  the part that actually keeps the table usable once it's
                  hundreds of rows long, not just findable via the search
                  box above. */}
              <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
                      <SortTh sortKey="field" sort={fieldSort} onSort={onSortField} className="pl-2">Field</SortTh>
                      <SortTh sortKey="owner" sort={fieldSort} onSort={onSortField}>Owner</SortTh>
                      <SortTh sortKey="status" sort={fieldSort} onSort={onSortField}>Field status</SortTh>
                      <SortTh sortKey="claim" sort={fieldSort} onSort={onSortField}>Claim</SortTh>
                      <SortTh sortKey="events" sort={fieldSort} onSort={onSortField} align="right">Events</SortTh>
                      <SortTh sortKey="paidBookings" sort={fieldSort} onSort={onSortField} align="right">Paid bookings</SortTh>
                      <SortTh sortKey="revenue" sort={fieldSort} onSort={onSortField} align="right" className="pr-2">Revenue</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {applySort(fieldRows, fieldSort, FIELD_SORT_COLUMNS).map((f) => (
                      <tr key={f.id} className="border-t border-cream-dim">
                        <td className="py-2 pl-2">
                          <button
                            type="button"
                            onClick={() => setSelectedField(f)}
                            className="text-navy font-medium hover:underline text-left"
                          >
                            {f.name}
                          </button>
                        </td>
                        <td className="py-2 text-ink">{f.ownerName}</td>
                        <td className="py-2 text-ink" title={f.statusNotes || undefined}>
                          {f.status === "active" ? (
                            <span className="text-positive">active</span>
                          ) : (
                            <span className="text-ink-soft underline decoration-dotted">
                              {FIELD_STATUS_LABELS[f.status] || f.status}
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-ink">
                          {f.claimPending ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-accent">pending claim</span>
                              <button
                                onClick={() => handleApproveClaim(f.id, f.claimRequestedBy)}
                                disabled={claimActionIds.has(f.id) || !f.claimRequestedBy}
                                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 bg-positive/10 text-positive border-positive/30 hover:bg-positive/20"
                                title={f.claimRequestedByEmail ? `Approve claim from ${f.claimRequestedByEmail}` : "Approve"}
                              >
                                <Check size={12} /> Approve
                              </button>
                              <button
                                onClick={() => handleRejectClaim(f.id)}
                                disabled={claimActionIds.has(f.id)}
                                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 bg-cream text-ink-soft border-cream-line hover:border-accent hover:text-accent"
                                title="Reject"
                              >
                                <X size={12} /> Reject
                              </button>
                            </div>
                          ) : f.claimed ? (
                            <span className="text-positive">claimed</span>
                          ) : (
                            <span className="text-ink-soft">unclaimed</span>
                          )}
                        </td>
                        <td className="py-2 text-right">{f.eventsCount}</td>
                        <td className="py-2 text-right">{f.paidBookingsCount}</td>
                        <td className="py-2 pr-2 text-right font-medium">{money(f.revenueCents)}</td>
                      </tr>
                    ))}
                    {fieldRows.length === 0 && (
                      <tr><td colSpan={7} className="py-4 text-center text-ink-soft">No fields match "{fieldSearch}".</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="organizers" className="bg-white rounded-2xl shadow-md p-5 mt-8 scroll-mt-16">
              <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
                <h2 className="font-display font-bold text-navy flex items-center gap-2">
                  <Users size={16} /> Organizers ({organizerRows.length}{organizerSearch ? ` of ${s.organizerRows.length}` : ""})
                </h2>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={organizerSearch}
                    onChange={(e) => setOrganizerSearch(e.target.value)}
                    placeholder="Search name or email…"
                    className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-56"
                  />
                </div>
              </div>
              <p className="text-xs text-ink-soft mb-3">
                Atlas Major event organizers — accounts that host their own events rather than (or in addition
                to) owning a field. Click a row for payout status, terms acceptance, and every event they've
                created.
              </p>
              <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
                      <SortTh sortKey="organizer" sort={organizerSort} onSort={onSortOrganizer} className="pl-2">Organizer</SortTh>
                      <SortTh sortKey="email" sort={organizerSort} onSort={onSortOrganizer}>Email</SortTh>
                      <SortTh sortKey="verified" sort={organizerSort} onSort={onSortOrganizer}>Verified</SortTh>
                      <SortTh sortKey="payouts" sort={organizerSort} onSort={onSortOrganizer}>Payouts</SortTh>
                      <SortTh sortKey="events" sort={organizerSort} onSort={onSortOrganizer} align="right">Events</SortTh>
                      <SortTh sortKey="revenue" sort={organizerSort} onSort={onSortOrganizer} align="right" className="pr-2">Revenue</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {applySort(organizerRows, organizerSort, ORGANIZER_SORT_COLUMNS).map((o) => {
                      const payoutStatus = o.payoutsEnabled ? "enabled" : "pending";
                      return (
                        <tr key={o.id} className="border-t border-cream-dim">
                          <td className="py-2 pl-2">
                            <button
                              type="button"
                              onClick={() => setSelectedOrganizer(o)}
                              className="text-navy font-medium hover:underline text-left"
                            >
                              {o.organizerName}
                            </button>
                            {o.testAccount && <span className="text-xs text-ink-soft"> · test</span>}
                          </td>
                          <td className="py-2 text-ink">{o.email || "—"}</td>
                          <td className="py-2">
                            {o.organizerVerified ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border bg-positive/10 text-positive border-positive/30">
                                <Check size={12} /> Verified
                              </span>
                            ) : (
                              <span className="text-xs text-ink-soft">—</span>
                            )}
                          </td>
                          <td className="py-2">
                            <span
                              className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full border ${PAYOUT_STATUS_CLASSES[payoutStatus]}`}
                            >
                              {PAYOUT_STATUS_LABELS[payoutStatus]}
                            </span>
                          </td>
                          <td className="py-2 text-ink text-right">{o.eventsCount}</td>
                          <td className="py-2 pr-2 text-ink text-right">{money(o.feeRevenueCents)}</td>
                        </tr>
                      );
                    })}
                    {organizerRows.length === 0 && (
                      <tr><td colSpan={6} className="py-4 text-center text-ink-soft">No matches.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <OwnersSection owners={data.owners} fields={data.fields} events={data.events} onChanged={reload} />

            <section id="addresses" className="bg-white rounded-2xl shadow-md p-5 mt-8 scroll-mt-16">
              <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
                <h2 className="font-display font-bold text-navy flex items-center gap-2">
                  <Package size={16} /> Welcome package targets ({addressRows.length}{addressSearch ? ` of ${addressCandidates.length}` : ""})
                </h2>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={addressSearch}
                    onChange={(e) => setAddressSearch(e.target.value)}
                    placeholder="Search field or city…"
                    className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-56"
                  />
                </div>
              </div>
              <p className="text-xs text-ink-soft mb-3">
                Cold-mail candidates — fields that haven't signed up yet. Address is the
                field's own public listing address (add or fix it from the field's detail modal above if
                it's missing). Already-claimed fields and closed/non-airsoft ones are excluded automatically.
              </p>
              {sendError && (
                <div className="mb-3 flex items-center gap-2 bg-negative/10 text-negative border border-negative/30 rounded-lg px-3 py-2 text-xs">
                  <AlertCircle size={14} /> {sendError}
                </div>
              )}
              <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
                <table className="w-full text-sm min-w-[480px]">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
                      <SortTh sortKey="field" sort={addressSort} onSort={onSortAddress} className="pl-2">Field</SortTh>
                      <SortTh sortKey="address" sort={addressSort} onSort={onSortAddress}>Address</SortTh>
                      <SortTh sortKey="sent" sort={addressSort} onSort={onSortAddress} align="right" className="pr-2">Sent</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {applySort(addressRows, addressSort, ADDRESS_SORT_COLUMNS).map((f) => {
                      const wp = f.welcomePackageStatus;
                      const mailingAddress = [f.address, f.city].filter(Boolean).join(", ");
                      return (
                        <tr key={f.id} className="border-t border-cream-dim align-top">
                          <td className="py-2 pl-2 text-navy font-medium">{f.name}</td>
                          <td className="py-2 text-ink">
                            {mailingAddress || (
                              <span className="text-ink-soft italic">
                                no address on file — add one from the field's detail modal
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-2 text-right">
                            <button
                              onClick={() => handleToggleSent(f.id, !wp?.sent)}
                              disabled={sendingIds.has(f.id)}
                              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 ${
                                wp?.sent
                                  ? "bg-positive/10 text-positive border-positive/30 hover:bg-positive/20"
                                  : "bg-cream text-ink-soft border-cream-line hover:border-accent hover:text-accent"
                              }`}
                              title={wp?.sent ? "Click to unmark" : "Mark this field's welcome package as sent"}
                            >
                              {wp?.sent ? (
                                <>
                                  <Check size={12} /> Sent
                                </>
                              ) : (
                                "Mark sent"
                              )}
                            </button>
                            {wp?.sent && wp?.sentAt?.toDate && (
                              <div className="text-[10px] text-ink-soft mt-1">
                                {wp.sentAt.toDate().toLocaleDateString()}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {addressRows.length === 0 && (
                      <tr><td colSpan={3} className="py-4 text-center text-ink-soft">No matches.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="players" className="bg-white rounded-2xl shadow-md p-5 mt-8 scroll-mt-16">
              <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
                <h2 className="font-display font-bold text-navy flex items-center gap-2">
                  <Users size={16} /> Players ({playerRows.length}{playerSearch ? ` of ${s.playerRows.length}` : ""})
                </h2>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder="Search callsign, email, or team…"
                    className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-56"
                  />
                </div>
              </div>
              <p className="text-xs text-ink-soft mb-3">
                Click a callsign for full account details and to grant a catalog patch by hand — the ones
                the app can't auto-grant yet (Bug Hunter, Ambassador, Secret Agent, etc.).
              </p>
              <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
                      <SortTh sortKey="callsign" sort={playerSort} onSort={onSortPlayer} className="pl-2">Callsign</SortTh>
                      <SortTh sortKey="email" sort={playerSort} onSort={onSortPlayer}>Email</SortTh>
                      <SortTh sortKey="team" sort={playerSort} onSort={onSortPlayer}>Team</SortTh>
                      <SortTh sortKey="patches" sort={playerSort} onSort={onSortPlayer} align="right">Patches</SortTh>
                      <SortTh sortKey="joined" sort={playerSort} onSort={onSortPlayer} align="right" className="pr-2">Joined</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {applySort(playerRows, playerSort, PLAYER_SORT_COLUMNS).map((p) => (
                      <tr key={p.uid} className="border-t border-cream-dim">
                        <td className="py-2 pl-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPlayer(p)}
                            className="text-navy font-medium hover:underline text-left"
                          >
                            {p.callsign}
                          </button>
                        </td>
                        <td className="py-2 text-ink">{p.email || "—"}</td>
                        <td className="py-2 text-ink">{p.teamName || "—"}</td>
                        <td className="py-2 text-ink text-right">{p.patchCount}</td>
                        <td className="py-2 pr-2 text-ink-soft text-right">
                          {p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    ))}
                    {playerRows.length === 0 && (
                      <tr><td colSpan={5} className="py-4 text-center text-ink-soft">No matches.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="bookings" className="bg-white rounded-2xl shadow-md p-5 mt-8 scroll-mt-16">
              <div className="flex items-center justify-between mb-1 gap-4 flex-wrap">
                <h2 className="font-display font-bold text-navy flex items-center gap-2">
                  <Ticket size={16} /> Bookings ({bookingRows.length}{bookingSearch ? ` of ${s.bookingRows.length}` : ""})
                </h2>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search callsign, email, field, or event…"
                    className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-cream-line bg-cream/50 outline-none focus:border-accent w-56"
                  />
                </div>
              </div>
              <p className="text-xs text-ink-soft mb-3">
                Every booking across every event, newest first. Click a row for the full detail, including
                confirmation-email status and a Stripe-traceable reference for paid bookings.
              </p>
              <div className="overflow-auto max-h-[28rem] border border-cream-dim rounded-lg">
                <table className="w-full text-sm min-w-[760px]">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-left text-ink-soft text-xs uppercase tracking-wide">
                      <SortTh sortKey="player" sort={bookingSort} onSort={onSortBooking} className="pl-2">Player</SortTh>
                      <SortTh sortKey="field" sort={bookingSort} onSort={onSortBooking}>Field / Event</SortTh>
                      <SortTh sortKey="booked" sort={bookingSort} onSort={onSortBooking}>Booked</SortTh>
                      <SortTh sortKey="total" sort={bookingSort} onSort={onSortBooking} align="right">Total</SortTh>
                      <SortTh sortKey="party" sort={bookingSort} onSort={onSortBooking}>Party</SortTh>
                      <SortTh sortKey="email" sort={bookingSort} onSort={onSortBooking}>Email</SortTh>
                      <SortTh sortKey="checkin" sort={bookingSort} onSort={onSortBooking}>Check-in</SortTh>
                      <SortTh sortKey="code" sort={bookingSort} onSort={onSortBooking} align="right" className="pr-2">Code</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {applySort(bookingRows, bookingSort, BOOKING_SORT_COLUMNS).map((b) => (
                      <tr key={b.id} className="border-t border-cream-dim">
                        <td className="py-2 pl-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className="text-navy font-medium hover:underline text-left"
                          >
                            {b.callsign}
                          </button>
                        </td>
                        <td className="py-2 text-ink">
                          {b.fieldName}
                          <div className="text-xs text-ink-soft">{b.eventTitle}</div>
                        </td>
                        <td className="py-2 text-ink-soft">
                          {b.bookedAt?.toDate ? b.bookedAt.toDate().toLocaleDateString() : "—"}
                        </td>
                        <td className="py-2 text-ink text-right">{b.paid ? (b.freeEntry ? "Free entry" : b.paidByVoucher ? "Voucher" : money(b.amountPaidCents)) : "Free"}</td>
                        <td className="py-2 text-ink">{b.partyLabel}</td>
                        <td className="py-2">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full border ${EMAIL_STATUS_CLASSES[b.emailStatus]}`}
                          >
                            {EMAIL_STATUS_LABELS[b.emailStatus]}
                          </span>
                        </td>
                        <td className="py-2 text-ink-soft text-xs">{b.checkedIn ? CHECKIN_METHOD_LABELS[b.checkInMethod] : "—"}</td>
                        <td className="py-2 pr-2 text-ink text-right font-mono text-xs" title={`Ref ${b.bookingRef}`}>{b.atlasCode || <span className="text-ink-soft">{b.bookingRef}</span>}</td>
                      </tr>
                    ))}
                    {bookingRows.length === 0 && (
                      <tr><td colSpan={8} className="py-4 text-center text-ink-soft">No matches.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <CheckInMethodsSection stats={s.checkInMethodStats || []} />

            <p className="text-xs text-ink-soft mt-6">
              Last loaded {data.fetchedAt.toLocaleTimeString()}. "Total Atlas Revenue" is Atlas's own cut
              (Atlas Standard's platform fee — 3.5% + $1.30, capped at $5.00), not the full amount players
              paid — most of that goes straight to field owners as "Total Payout Revenue." Figures reflect
              Firestore, not Stripe directly, so refunds aren't backed out yet.
            </p>
          </>
        )}
      </main>
      {selectedField && (
        <FieldModal
          key={selectedField.id}
          field={selectedField}
          onClose={() => setSelectedField(null)}
          onSaved={(updates) => {
            setSelectedField((prev) => (prev ? { ...prev, ...updates } : prev));
            reload();
          }}
        />
      )}
      {selectedPlayer && (
        <PlayerModal
          key={selectedPlayer.uid}
          player={selectedPlayer}
          achievementCatalog={data.achievementCatalog || []}
          onClose={() => setSelectedPlayer(null)}
          onGranted={(patch, result) => {
            if (result.alreadyOwned) return;
            setSelectedPlayer((prev) =>
              prev
                ? {
                    ...prev,
                    patches: [
                      { id: patch.id, name: patch.name, imageUrl: patch.imageUrl, details: patch.details || null, addedAt: null },
                      ...prev.patches,
                    ],
                    patchCount: prev.patchCount + 1,
                  }
                : prev
            );
            reload();
          }}
          onRemoved={(patch) => {
            setSelectedPlayer((prev) =>
              prev
                ? {
                    ...prev,
                    patches: prev.patches.filter((x) => x.id !== patch.id),
                    patchCount: Math.max(0, prev.patchCount - 1),
                  }
                : prev
            );
            reload();
          }}
        />
      )}
      {selectedBooking && (
        <BookingModal
          key={selectedBooking.id}
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
      {selectedOrganizer && (
        <OrganizerModal
          key={selectedOrganizer.id}
          organizer={selectedOrganizer.id in verifiedOverrides ? { ...selectedOrganizer, ...verifiedOverrides[selectedOrganizer.id] } : selectedOrganizer}
          onClose={() => setSelectedOrganizer(null)}
          onVerifiedChange={(uid, v) => setVerifiedOverrides((m) => ({ ...m, [uid]: v }))}
        />
      )}
    </div>
  );
}

// Owns the one useAdminData() call so Dashboard and EmailInsightsPage
// share the same already-loaded data rather than each fetching their own
// copy -- only mounted once isAdmin is confirmed (App below), so this
// hook never fires for a signed-out visitor or a non-admin account.
// No router installed (none can be installed from the device bridge this
// repo is edited through -- no npm registry access there), so this is a
// plain hash check instead: works on GitHub Pages with zero server
// config, unlike a path-based route would.
function AdminShell({ email, onSignOut }) {
  const { data, loading, error, reload } = useAdminData();
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  if (hash === "#patches") {
    return <CustomPatchesPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#skins") {
    return <SkinsPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#bookings") {
    return <BookingsPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#feedback") {
    return <FeedbackPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#cards") {
    return <TradingCardsPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#photo-reports") {
    return <PhotoReportsPage onBack={() => { window.location.hash = ""; }} />;
  }
  if (hash === "#insights") {
    return (
      <EmailInsightsPage
        data={data}
        s={summarize(data)}
        onBack={() => { window.location.hash = ""; }}
      />
    );
  }
  return <Dashboard email={email} onSignOut={onSignOut} data={data} loading={loading} error={error} reload={reload} />;
}

export default function App() {
  const { user, authLoading, isAdmin, signIn, signOut } = useAdminAuth();

  if (authLoading) {
    return <div className="min-h-screen bg-navy" />;
  }
  if (!user) {
    return <LoginScreen onSignIn={signIn} />;
  }
  if (!isAdmin) {
    return <NotAuthorized email={user.email} onSignOut={signOut} />;
  }
  return <AdminShell email={user.email} onSignOut={signOut} />;
}
