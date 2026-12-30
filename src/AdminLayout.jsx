import { useEffect, useState } from "react";
import {
  LayoutDashboard, MapPin, Flag, Briefcase, Package, Users, Layers, ImageOff, Shield,
  Ticket, QrCode, Star, CalendarDays, DollarSign, Palette, BarChart3, Sparkles, MoreHorizontal, ExternalLink,
  LogOut, RefreshCw, X, Gamepad2,
} from "lucide-react";

// App shell (2026-12-15): graphite left rail on desktop, bottom tab bar +
// "More" sheet on phones. Replaces the old single long dashboard + hamburger
// menu. Every screen is a hash route (#fields, #players, ...) -- see
// AdminShell in App.jsx. `badge` names a key in the `badges` prop.
export const NAV_GROUPS = [
  { label: null, items: [{ key: "overview", label: "Overview", icon: LayoutDashboard }] },
  {
    label: "Network",
    items: [
      { key: "fields", label: "Fields", icon: MapPin, badge: "fields" },
      { key: "organizers", label: "Organizers", icon: Flag },
      { key: "owners", label: "Owner accounts", icon: Briefcase },
      { key: "welcome", label: "Welcome packages", icon: Package },
    ],
  },
  {
    label: "Players",
    items: [
      { key: "players", label: "Players", icon: Users },
      { key: "cards", label: "Trading cards", icon: Layers },
      { key: "photo-reports", label: "Photo reports", icon: ImageOff, badge: "photoReports" },
      { key: "patches", label: "Patches", icon: Shield },
      { key: "mini-games", label: "Mini Games", icon: Gamepad2 },
    ],
  },
  {
    label: "Operations",
    items: [
      { key: "events", label: "Events", icon: CalendarDays },
      { key: "bookings", label: "Bookings", icon: Ticket },
      { key: "checkins", label: "Check-ins", icon: QrCode },
      { key: "feedback", label: "Feedback", icon: Star },
    ],
  },
  {
    label: "Growth",
    items: [
      { key: "revenue", label: "Revenue", icon: DollarSign },
      { key: "skins", label: "Skins", icon: Palette },
      { key: "insights", label: "Email insights", icon: BarChart3 },
      { key: "year-review", label: "Year in Review", icon: Sparkles },
    ],
  },
];
export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const MOBILE_TABS = ["overview", "fields", "players", "bookings"];

// Sister apps open in a new tab, never this tab (standing Atlas rule).
const APP_LINKS = [
  { label: "Player App", href: "https://playerapp.airsoftatlas.app" },
  { label: "Owner App", href: "https://ownerapp.airsoftatlas.app" },
];

function Count({ n, dark = false, className = "" }) {
  if (!n) return null;
  return <span className={`${dark ? "badge-dark" : "badge-light"} ${className}`}>{n > 99 ? "99+" : n}</span>;
}

function Sidebar({ route, badges, email, onSignOut }) {
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 z-30 flex-col sidebar-surface px-3.5 pt-5 pb-4">
      <div className="flex items-center gap-3 px-2 pb-4">
        <div className="brand-chip">A</div>
        <div className="min-w-0">
          <div className="text-[15px] font-bold text-white">Atlas Admin</div>
          <div className="text-xs text-[#8D929A] truncate">admin.airsoftatlas.app</div>
        </div>
      </div>

      <nav aria-label="Admin sections" className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-2">
        {NAV_GROUPS.map((g, gi) => (
          <div key={gi} className="flex flex-col gap-0.5">
            {g.label && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[.09em] text-[#868B93]">{g.label}</div>
            )}
            {g.items.map(({ key, label, icon: Icon, badge }) => {
              const active = route === key;
              return (
                <a
                  key={key}
                  href={`#${key}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 px-2 py-[2px] rounded-xl ${active ? "nav-row-active" : "hover:bg-white/5"}`}
                >
                  <span className={`nav-chip ${active ? "nav-chip-active" : ""}`}><Icon size={16} strokeWidth={1.9} /></span>
                  <span className={`flex-1 text-sm ${active ? "text-white font-semibold" : "text-[#C9CCD1] font-medium"}`}>{label}</span>
                  {!active && <Count n={badge ? badges[badge] : 0} />}
                </a>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[.07] pt-3 flex flex-col gap-0.5">
        {APP_LINKS.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-[#A9ADB4] hover:text-white hover:bg-white/5">
            {l.label} <ExternalLink size={13} />
          </a>
        ))}
        <div className="mt-2 flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[.04] shadow-[inset_0_1px_0_rgba(255,255,255,.05)]">
          <div className="avatar-chip">{(email || "?").charAt(0).toUpperCase()}</div>
          <div className="flex-1 min-w-0 text-xs text-[#C9CCD1] truncate">{email}</div>
          <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out" className="p-1 text-[#8D929A] hover:text-white">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function BottomNav({ route, badges, moreOpen, onMore }) {
  const moreKeys = NAV_ITEMS.filter((i) => !MOBILE_TABS.includes(i.key));
  const moreActive = moreKeys.some((i) => i.key === route);
  const moreCount = moreKeys.reduce((n, i) => n + (i.badge ? badges[i.badge] || 0 : 0), 0);
  const tabs = MOBILE_TABS.map((k) => NAV_ITEMS.find((i) => i.key === k));
  return (
    <nav aria-label="Admin sections" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bottomnav grid grid-cols-5 px-2.5 pt-2"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)" }}>
      {tabs.map(({ key, label, icon: Icon, badge }) => {
        const active = route === key && !moreOpen;
        return (
          <a key={key} href={`#${key}`} aria-current={active ? "page" : undefined}
            className="relative flex flex-col items-center gap-1 py-1 min-h-[52px]">
            <span className={`tab-chip ${active ? "tab-chip-active" : ""}`}><Icon size={18} strokeWidth={1.9} /></span>
            <span className={`text-[11px] ${active ? "text-white font-semibold" : "text-[#9EA3AA] font-medium"}`}>{label}</span>
            <Count n={badge ? badges[badge] : 0} className="absolute top-0 left-[calc(50%+10px)]" />
          </a>
        );
      })}
      <button type="button" onClick={onMore} aria-expanded={moreOpen}
        className="relative flex flex-col items-center gap-1 py-1 min-h-[52px]">
        <span className={`tab-chip ${moreActive || moreOpen ? "tab-chip-active" : ""}`}><MoreHorizontal size={18} strokeWidth={1.9} /></span>
        <span className={`text-[11px] ${moreActive || moreOpen ? "text-white font-semibold" : "text-[#9EA3AA] font-medium"}`}>More</span>
        <Count n={moreCount} className="absolute top-0 left-[calc(50%+10px)]" />
      </button>
    </nav>
  );
}

function MoreSheet({ route, badges, onClose, onSignOut }) {
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !MOBILE_TABS.includes(i.key)) })).filter((g) => g.items.length);
  return (
    <div className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="More sections">
      <div className="absolute inset-0 bg-[#101215]/50" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto sheet-surface rounded-t-[22px] px-4 pt-2"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}>
        <div className="w-10 h-[5px] rounded-full bg-[#CFCFC9] mx-auto" />
        <div className="flex items-center justify-between py-1">
          <h2 className="text-xl font-bold text-[#1E2125]">More</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 flex items-center justify-center rounded-xl text-[#3B4048]">
            <X size={18} />
          </button>
        </div>
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <div key={g.label} className="flex flex-col gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-[.09em] text-[#5E636B]">{g.label}</div>
              <div className="grid grid-cols-3 gap-2.5">
                {g.items.map(({ key, label, icon: Icon, badge }) => (
                  <a key={key} href={`#${key}`} onClick={onClose}
                    className={`more-tile ${route === key ? "more-tile-active" : ""}`}>
                    <span className="chip-dark"><Icon size={17} strokeWidth={1.9} /></span>
                    <span className="text-xs font-semibold text-center leading-tight">{label}</span>
                    <Count n={badge ? badges[badge] : 0} dark className="absolute top-2 right-2" />
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-5">
          {APP_LINKS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="btn-depth justify-center h-11 whitespace-nowrap">
              {l.label} <ExternalLink size={13} />
            </a>
          ))}
          <button type="button" onClick={onSignOut} className="btn-dark col-span-2 justify-center h-11">Sign out</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout({ route, title, badges = {}, email, onSignOut, onRefresh, refreshing, children }) {
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => { setMoreOpen(false); }, [route]);
  return (
    <div className="min-h-screen bg-cream">
      <Sidebar route={route} badges={badges} email={email} onSignOut={onSignOut} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 topbar flex items-center gap-3 px-4 sm:px-6 lg:px-9 h-16 lg:h-[72px]">
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-ink-soft">Atlas Admin</div>
            <h1 className="text-xl lg:text-[22px] font-bold tracking-tight text-[#1E2125] truncate">{title}</h1>
          </div>
          {onRefresh && (
            <button type="button" onClick={onRefresh} className="btn-dark h-10" title="Refresh" aria-label="Refresh">
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
        </header>
        <div className="pb-28 lg:pb-10">{children}</div>
      </div>
      <BottomNav route={route} badges={badges} moreOpen={moreOpen} onMore={() => setMoreOpen((v) => !v)} />
      {moreOpen && <MoreSheet route={route} badges={badges} onClose={() => setMoreOpen(false)} onSignOut={onSignOut} />}
    </div>
  );
}
