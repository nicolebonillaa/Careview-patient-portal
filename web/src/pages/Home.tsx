import { Navigate } from "react-router";
import { useMe } from "../hooks/useMe";

export default function Home() {
  const { data } = useMe();
  if (data?.role === "admin") return <Navigate to="/audit" replace />;
  if (data?.role === "clinician") return <Navigate to="/patients" replace />;
  return <Navigate to="/summary" replace />;
}