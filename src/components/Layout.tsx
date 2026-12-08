import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { backend } from "../api/backend";
import { useAuth } from "../auth/AuthProvider";
import { useMission } from "../lib/mission";
import { useMissedSessionWatch, useReportEngine } from "../lib/useReportEngine";
import { ErrorBoundary } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: "🛰️" },
  { to: "/timetable", label: "My Timetable", icon: "🗓️" },
  { to: "/checklist", label: "Daily Checklist", icon: "✅" },
  { to: "/placement", label: "Placement Prep", icon: "🎯" },
  { to: "/focus", label: "Focus Room", icon: "⏱️" },
  { to: "/reports", label: "Daily Reports", icon: "📊" },
  { to: "/weekly", label: "Weekly Analytics", icon: "📈" },
  { to: "/challenge", label: "30-Day Challenge", icon: "🏆" },
  { to: "/settings", label: "Settings", icon: "⚙️" },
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
              <span aria-hidden>{n.icon}</span> {n.label}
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
          <button className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
          <span className="brand-mini">MISSION 30</span>
          {m.streak && <span className="streak-chip" title="Current streak">🔥 {m.streak.current}</span>}
        </header>
        <main id="main" className="content" key={loc.pathname}>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
