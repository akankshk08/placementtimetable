import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-glow" aria-hidden />
      <main className="auth-card">
        <Link to="/" className="brand brand-lg">
          <span className="brand-mark">M30</span>
          <span>
            MISSION 30
            <small>THE PLACEMENT COMEBACK</small>
          </span>
        </Link>
        <p className="tagline">30 Days. No Excuses. One Comeback.</p>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
      </main>
      <footer className="auth-footer">
        <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
      </footer>
    </div>
  );
}
