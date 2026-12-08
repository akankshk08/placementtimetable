import type { ReactNode } from "react";
import { Link } from "react-router-dom";

// TEMPLATES — review before launch (ideally with a lawyer). Replace the
// [bracketed] placeholders with your real details.
const UPDATED = "7 December 2026";
const CONTACT = "[your contact email]";

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="legal">
      <Link to="/" className="brand"><span className="brand-mark">M30</span><span>MISSION 30</span></Link>
      <article className="card stack">
        <h1>{title}</h1>
        <p className="muted small">Last updated: {UPDATED}</p>
        {children}
      </article>
    </div>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>MISSION 30 ("we") is operated by [your name or organisation]. Contact: {CONTACT}.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account data:</strong> your email address and a securely hashed password (we never see or store your password in plain text).</li>
        <li><strong>Your study data:</strong> tasks, timetable sessions, focus-timer sessions, placement topics, notes, daily reports and settings that you enter.</li>
        <li><strong>Technical data:</strong> standard server logs (IP address, browser type) kept by our hosting providers for security.</li>
        <li><strong>On your device:</strong> your login session and the running focus timer are stored in your browser's local storage so you stay logged in and the timer survives a refresh. We use no advertising or tracking cookies.</li>
      </ul>
      <h2>Why</h2>
      <p>Only to provide the service: save your plan, calculate your reports and streaks, and send account emails (verification, password reset).</p>
      <h2>Who processes it</h2>
      <ul>
        <li><strong>Supabase</strong> — database, authentication and account emails.</li>
        <li><strong>[Your hosting provider, e.g. Vercel or Netlify]</strong> — serves the website.</li>
        <li><strong>Plausible Analytics</strong> (only if enabled) — cookie-free, anonymous page-view statistics. No personal data or study content is sent.</li>
      </ul>
      <p>We do not sell your data or use it for advertising. Data is stored in the region of the Supabase project: [region].</p>
      <h2>How long we keep it</h2>
      <p>Until you delete your account. Deleting your account (Settings → Delete account) permanently removes your login and all your study data immediately. Provider backups are overwritten within [backup retention, e.g. 7 days].</p>
      <h2>Your rights</h2>
      <p>You can view and edit all your data in the app, download it (Settings → Export my data) and delete it at any time. For any other request, contact {CONTACT}.</p>
      <h2>Children</h2>
      <p>MISSION 30 is intended for college students and is not directed at children under 16.</p>
      <h2>Changes</h2>
      <p>We will update this page and the date above if this policy changes.</p>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>By creating an account you agree to these terms. Contact: {CONTACT}.</p>
      <h2>The service</h2>
      <p>MISSION 30 is a personal study planner and productivity tracker. Scores, reports and suggestions are calculated from the data you enter and are motivational tools — not guarantees of placement or academic results.</p>
      <h2>Your account</h2>
      <p>Keep your password safe; you are responsible for activity on your account. One account per person. Don't attempt to access other users' data, overload the service, or use it for anything unlawful.</p>
      <h2>Your content</h2>
      <p>You own everything you enter. You give us permission to store and process it only to run the service for you.</p>
      <h2>Price</h2>
      <p>The service is currently free. We'll tell you before introducing any paid features.</p>
      <h2>Ending</h2>
      <p>You can delete your account at any time. We may suspend accounts that break these terms.</p>
      <h2>Disclaimer</h2>
      <p>The service is provided "as is", without warranties. To the maximum extent permitted by law we are not liable for indirect losses or lost data — please export your data if it is important to you.</p>
      <h2>Law</h2>
      <p>These terms are governed by the laws of [your country/state].</p>
    </LegalPage>
  );
}
