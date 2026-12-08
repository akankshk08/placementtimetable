import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { backendConfigured } from "./api/backend";
import { useProfile } from "./api/hooks";
import { useAuth } from "./auth/AuthProvider";
import { Layout } from "./components/Layout";
import { ErrorBox, Spinner } from "./components/ui";
import { ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from "./features/auth/AuthPages";
import { Dashboard } from "./features/dashboard/Dashboard";
import { NotFound } from "./features/legal/NotFound";
import { Onboarding } from "./features/onboarding/Onboarding";

const Timetable = lazy(() => import("./features/timetable/Timetable").then((m) => ({ default: m.Timetable })));
const Checklist = lazy(() => import("./features/checklist/Checklist").then((m) => ({ default: m.Checklist })));
const Placement = lazy(() => import("./features/placement/Placement").then((m) => ({ default: m.Placement })));
const FocusRoom = lazy(() => import("./features/focus/FocusRoom").then((m) => ({ default: m.FocusRoom })));
const Reports = lazy(() => import("./features/reports/Reports").then((m) => ({ default: m.Reports })));
const Weekly = lazy(() => import("./features/weekly/Weekly").then((m) => ({ default: m.Weekly })));
const Challenge = lazy(() => import("./features/challenge/Challenge").then((m) => ({ default: m.Challenge })));
const Settings = lazy(() => import("./features/settings/Settings").then((m) => ({ default: m.Settings })));
const Privacy = lazy(() => import("./features/legal/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./features/legal/Legal").then((m) => ({ default: m.Terms })));

/** Logged-in area. Route guards here are UX only — the database enforces access. */
function Protected({ children }: { children: ReactNode }) {
  const { user, loading, recovering } = useAuth();
  const loc = useLocation();
  const profile = useProfile();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (recovering) return <Navigate to="/reset-password" replace />;
  if (profile.isLoading) return <Spinner />;
  if (profile.error || !profile.data) return <div className="content"><ErrorBox error={profile.error} retry={() => profile.refetch()} /></div>;
  if (!profile.data.onboarded_at) return <Onboarding profile={profile.data} />;
  return <>{children}</>;
}

export default function App() {
  if (!backendConfigured)
    return (
      <div className="content">
        <ErrorBox error={new Error("MISSION 30 isn't connected to its database yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).")} />
      </div>
    );
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route index element={<Dashboard />} />
          <Route path="timetable" element={<Timetable />} />
          <Route path="checklist" element={<Checklist />} />
          <Route path="placement" element={<Placement />} />
          <Route path="focus" element={<FocusRoom />} />
          <Route path="reports" element={<Reports />} />
          <Route path="reports/:day" element={<Reports />} />
          <Route path="weekly" element={<Weekly />} />
          <Route path="challenge" element={<Challenge />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
