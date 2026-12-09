import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { backend } from "../api/backend";
import { useAuth } from "../auth/AuthProvider";
import { useMission } from "../lib/mission";
import { useMissedSessionWatch, useReportEngine } from "../lib/useReportEngine";
import { ErrorBoundary } from "./ui";
import { Icon, type IconName } from "./Icon";

const NAV: { to: string; label: string; short: string; icon: IconName; primary?: boolean }[] = [
  { to: "/", label: "Dashboard", short: "Today", primary: true, icon: "dashboard" },
  { to: "/timetable", label: "My Timetable", short: "Timetable", primary: true, icon: "calendar" },
  { to: "/checklist", label: "Daily Checklist", short: "Checklist", primary: true, icon: "checklist" },
  { to: "/placement", label: "Placement Prep", short: "Placement", icon: "target" },
  { to: "/focus", label: "Focus Room", short: "Focus", primary: true, icon: "timer" },
  { to: "/reports", label: "Daily Reports", short: "Reports", icon: "report" },
  { to: "/weekly", label: "Weekly Analytics", short: "Weekly", icon: "trend" },
  { to: "/challenge", label: "30-Day Challenge", short: "Challenge", icon: "trophy" },
  { to: "/settings", label: "Settings", short: "Settings", icon: "settings" },
];

export function Layout() {
  const { user } = useAuth();
  const m = useMission();
  useReportEngine(m);
  useMissedSessionWatch(m);
  const [open, setOpen] = useState(false);
  const loc = useLocation();

  return (
    <div className="app">
      <a href="#main" className="skip-link">Skip to content</a>
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <span className="brand-mark">M30</span>
          <span>
            MISSION 30
            <small>THE PLACEMENT COMEBACK</small>
          </span>
        </div>
        {m.dayN !== undefined && m.profile?.challenge_start && (
          <div className="side-day">
            <span>Day</span>
            <strong>{Math.min(30, Math.max(1, m.dayN))}</strong>
            <span>/ 30</span>
          </div>
        )}
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} onClick={() => setOpen(false)}>
              <Icon name={n.icon} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <p className="small muted truncate" title={user?.email}>{user?.email}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => backend.auth.signOut()}>Log out</button>
          <p className="tiny muted">
            <NavLink to="/privacy">Privacy</NavLink> · <NavLink to="/terms">Terms</NavLink>
          </p>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden />}
      <div className="main-col">
        <header className="topbar">
          <button className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <span className="brand-mini">Mission 30</span>
          {m.dayN !== undefined && m.profile?.challenge_start && <span className="top-day">Day {Math.min(30, Math.max(1, m.dayN))}<span> / 30</span></span>}
          {m.streak && <span className="streak-chip" title="Current streak"><Icon name="flame" size={15} /> {m.streak.current}</span>}
        </header>
        <main id="main" className="content" key={loc.pathname}>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      {/* Phones: the four everyday pages, plus "More" which opens the full menu above. */}
      <nav className="bottom-nav" aria-label="Quick navigation">
        {NAV.filter((n) => n.primary).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/"}>
            <Icon name={n.icon} size={20} />
            <span>{n.short}</span>
          </NavLink>
        ))}
        <button type="button" className={NAV.some((n) => !n.primary && loc.pathname.startsWith(n.to)) ? "active" : ""} aria-expanded={open} onClick={() => setOpen(true)}>
          <Icon name="menu" size={20} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
