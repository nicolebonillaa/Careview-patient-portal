import { Navigate, Route, Routes } from "react-router";
import AppShell from "./components/AppShell";
import RequireAuth from "./components/RequireAuth";
import Login from "./pages/Login";
import PageStub from "./pages/PageStub";
import Summary from "./pages/Summary";
import Medications from "./pages/Medications";
import Labs from "./pages/Labs";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/summary" replace />} />
          <Route path="summary" element={<Summary />} />
          <Route path="medications" element={<Medications />} />
          <Route path="labs" element={<Labs />} />
          <Route path="allergies" element={<PageStub title="Allergies" />} />
          <Route path="appointments" element={<PageStub title="Appointments" />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}