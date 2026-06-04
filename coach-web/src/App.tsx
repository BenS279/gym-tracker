import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { Layout } from "./Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ClientsPage } from "./pages/ClientsPage";
import { ClientDetailPage } from "./pages/ClientDetailPage";
import { CheckInsPage } from "./pages/CheckInsPage";
import { ProgramsPage } from "./pages/ProgramsPage";
import { ClientWorkoutPlanPage } from "./pages/ClientWorkoutPlanPage";
import {
  RedirectClientWorkoutPlanEdit,
  RedirectClientWorkoutPlanNew,
} from "./pages/RedirectClientWorkoutPlan";
import { NutritionPage } from "./pages/NutritionPage";
import { MessagingPage } from "./pages/MessagingPage";
import { FormsPage } from "./pages/FormsPage";
import { SettingsPage } from "./pages/SettingsPage";

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="login-page">
        <p className="muted">Loading…</p>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="login" replace />;
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="clients/:id" element={<ClientDetailPage />} />
        <Route path="clients/:id/workout-plan" element={<ClientWorkoutPlanPage />} />
        <Route path="clients/:id/programs/new" element={<RedirectClientWorkoutPlanNew />} />
        <Route path="clients/:id/programs/:programId/edit" element={<RedirectClientWorkoutPlanEdit />} />
        <Route path="check-ins" element={<CheckInsPage />} />
        <Route path="programs" element={<ProgramsPage />} />
        <Route path="nutrition" element={<NutritionPage />} />
        <Route path="messaging" element={<MessagingPage />} />
        <Route path="forms" element={<FormsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
