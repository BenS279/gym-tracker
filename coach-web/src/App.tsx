import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { BillingRouteGuard } from "./components/BillingRouteGuard";
import { Layout } from "./Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ClientsPage } from "./pages/ClientsPage";
import { ClientDetailPage } from "./pages/ClientDetailPage";
import { CheckInsPage } from "./pages/CheckInsPage";
import { WeeklyCheckInsPage } from "./pages/WeeklyCheckInsPage";
import { ClientWorkoutPlanPage } from "./pages/ClientWorkoutPlanPage";
import {
  RedirectClientWorkoutPlanEdit,
  RedirectClientWorkoutPlanNew,
} from "./pages/RedirectClientWorkoutPlan";
import { MessagingPage } from "./pages/MessagingPage";
import { ClientAppPage } from "./pages/ClientAppPage";
import { FormsPage } from "./pages/FormsPage";
import { EmailsPage } from "./pages/EmailsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { TermsPage } from "./pages/TermsPage";
import { SignupPage } from "./pages/SignupPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { RecoverPasswordPage } from "./pages/RecoverPasswordPage";
import { ClientContentPage } from "./pages/ClientContentPage";
import { CookieConsentBanner } from "./components/legal/CookieConsentBanner";

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="login-page">
        <p className="login-subtitle">Loading…</p>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="login" replace />;
  }
  return (
    <Routes>
      <Route element={<BillingRouteGuard />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="clients/:id" element={<ClientDetailPage />} />
          <Route path="clients/:id/workout-plan" element={<ClientWorkoutPlanPage />} />
          <Route path="clients/:id/programs/new" element={<RedirectClientWorkoutPlanNew />} />
          <Route path="clients/:id/programs/:programId/edit" element={<RedirectClientWorkoutPlanEdit />} />
          <Route path="check-ins" element={<CheckInsPage />} />
          <Route path="weekly-check-ins" element={<WeeklyCheckInsPage />} />
          <Route path="content" element={<ClientContentPage />} />
          <Route path="messaging" element={<MessagingPage />} />
          <Route path="forms" element={<FormsPage />} />
          <Route path="emails" element={<EmailsPage />} />
          <Route path="app" element={<ClientAppPage />} />
          <Route path="app/forms" element={<Navigate to="/forms" replace />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CookieConsentBanner />
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="recover-password" element={<RecoverPasswordPage />} />
        <Route path="legal/privacy" element={<PrivacyPage />} />
        <Route path="legal/terms" element={<TermsPage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
