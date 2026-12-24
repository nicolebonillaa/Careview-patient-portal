import { Navigate, useSearchParams } from "react-router";
import { useMe } from "../hooks/useMe";

export default function Login() {
  const [params] = useSearchParams();
  const { data } = useMe();
  if (data) return <Navigate to="/summary" replace />;
  return (
    <main className="login">
      <div className="card login__card">
        <h1>CareView</h1>
        <p className="muted">View your medications, labs, allergies and appointments in one place.</p>
        {params.get("expired") && (
          <p className="notice" role="alert">Your session has ended. Please log in again.</p>
        )}
        <a className="btn" href="/auth/login">Log in with Epic</a>
        <p className="muted">Demo using Epic sandbox test data.</p>
      </div>
    </main>
  );
}