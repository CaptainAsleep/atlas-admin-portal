import { useEffect, useState } from "react";
import { ChevronRight, ArrowDownUp } from "lucide-react";

// Phone layout for the admin's lists (2026-12-15): below the md breakpoint
// every table row is shown as its own card instead. Tables stay as-is on
// tablet/desktop (each table wrapper gets `hidden md:block`, each card list
// is `md:hidden`), so both read from the same filtered + sorted rows.

// One record. The header (title, meta line, chevron) is one big tap target
// when `onOpen` is given; `fields` is a list of [label, value] pairs shown as
// a two-column grid; `footer` holds actions (buttons) below a divider.
export function RowCard({ title, meta, onOpen, badges, fields, footer, media, children }) {
  const head = (
    <>
      {media}
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-navy text-[15px] leading-snug break-words">{title}</div>
        {meta && <div className="text-xs text-ink-soft mt-0.5 break-words">{meta}</div>}
      </div>
      {onOpen && <ChevronRight size={18} className="text-ink-soft shrink-0 mt-0.5" aria-hidden="true" />}
    </>
  );
  const shownFields = (fields || []).filter(Boolean);
  return (
    <div className="row-card">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="w-full text-left flex items-start gap-3 min-h-[44px]">
          {head}
        </button>
      ) : (
        <div className="flex items-start gap-3">{head}</div>
      )}
      {badges && <div className="flex flex-wrap items-center gap-1.5 mt-2.5">{badges}</div>}
      {shownFields.length > 0 && (
        <dl className={`grid ${shownFields.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-x-3 gap-y-2.5 mt-3 pt-3 border-t border-cream-dim`}>
          {shownFields.map(([label, value, wide]) => (
            <div key={label} className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
              <dt className="text-[11px] font-medium text-ink-soft">{label}</dt>
              <dd className="text-sm text-ink break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      {footer && <div className="mt-3 pt-3 border-t border-cream-dim flex flex-wrap items-center gap-2 text-sm">{footer}</div>}
    </div>
  );
}

// The card list itself. Long lists (Fields runs to hundreds) render in
// pages of `step`, with a "Show more" button, instead of all at once.
export function CardList({ items, renderCard, emptyText = "No matches.", step = 40, className = "" }) {
  const [shown, setShown] = useState(step);
  useEffect(() => { setShown(step); }, [items.length, step]);
  return (
    <div className={`md:hidden flex flex-col gap-2.5 ${className}`}>
      {items.slice(0, shown).map(renderCard)}
      {items.length === 0 && <p className="py-4 text-center text-sm text-ink-soft">{emptyText}</p>}
      {items.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + step)} className="btn-depth justify-center h-11">
          Show more ({items.length - shown} left)
        </button>
      )}
    </div>
  );
}

// Phone stand-in for the tables' click-to-sort headers: pick a column, then
// flip the direction. Drives the same useSort() state as the table headers.
export function MobileSort({ options, sort, onSort }) {
  return (
    <div className="md:hidden flex items-center gap-2 mb-3">
      <label className="flex-1 flex items-center gap-2 text-sm text-ink-soft">
        <span className="shrink-0">Sort by</span>
        <select
          value={sort.key || ""}
          onChange={(e) => e.target.value && e.target.value !== sort.key && onSort(e.target.value)}
          className="flex-1 min-w-0 h-10 px-2 text-sm rounded-lg border border-cream-line bg-white text-ink outline-none focus:border-accent"
        >
          <option value="">Default order</option>
          {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <button
        type="button"
        onClick={() => sort.key && onSort(sort.key)}
        disabled={!sort.key}
        className="btn-depth h-10 disabled:opacity-40"
        aria-label={sort.dir === "asc" ? "Ascending, tap for descending" : "Descending, tap for ascending"}
      >
        <ArrowDownUp size={15} /> {sort.dir === "asc" ? "Asc" : "Desc"}
      </button>
    </div>
  );
}
