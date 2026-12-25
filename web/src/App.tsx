import { Navigate, Route, Routes } from "react-router";
import AppShell from "./components/AppShell";
import RequireAuth from "./components/RequireAuth";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Summary from "./pages/Summary";
import Medications from "./pages/Medications";
import Labs from "./pages/Labs";
import Allergies from "./pages/Allergies";
import Appointments from "./pages/Appointments";
import Audit from "./pages/Audit";
import Patients from "./pages/Patients";
import PatientDetail from "./pages/PatientDetail";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="summary" element={<Summary />} />
          <Route path="medications" element={<Medications />} />
          <Route path="labs" element={<Labs />} />
          <Route path="allergies" element={<Allergies />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="audit" element={<Audit />} />
          <Route path="patients" element={<Patients />} />
          <Route path="patients/:id" element={<PatientDetail />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}