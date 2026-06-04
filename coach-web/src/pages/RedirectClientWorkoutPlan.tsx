import { Navigate, useParams } from "react-router-dom";

export function RedirectClientWorkoutPlanNew() {
  const { id } = useParams();
  return <Navigate to={`/clients/${id}/workout-plan?edit=new`} replace />;
}

export function RedirectClientWorkoutPlanEdit() {
  const { id, programId } = useParams();
  const q = programId ? `?programId=${programId}` : "";
  return <Navigate to={`/clients/${id}/workout-plan${q}`} replace />;
}
