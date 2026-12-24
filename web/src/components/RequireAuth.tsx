import { Navigate, Outlet } from "react-router";
import { useMe } from "../hooks/useMe";

export default function RequireAuth() {
  const { isPending, isError } = useMe();
  if (isPending) return <p className="status" role="status">Loading…</p>;
  if (isError) return <Navigate to="/login" replace />;
  return <Outlet />;
}