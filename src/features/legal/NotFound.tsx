import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="auth-page">
      <div className="auth-glow" aria-hidden />
      <main className="auth-card center">
        <p className="countdown-num">404</p>
        <h1>Off mission.</h1>
        <p className="muted">This page doesn't exist. Let's get you back on track.</p>
        <Link to="/" className="btn btn-primary btn-block">Back to Command Center</Link>
      </main>
    </div>
  );
}
