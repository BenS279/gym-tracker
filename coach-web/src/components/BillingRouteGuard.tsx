import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { isCoachBillingLocked } from "../lib/billingAccess";

/** Keeps expired coaches on Settings (billing) only. */
export function BillingRouteGuard() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (isCoachBillingLocked(user) && !pathname.startsWith("/settings")) {
    return <Navigate to="/settings" replace />;
  }

  return <Outlet />;
}
