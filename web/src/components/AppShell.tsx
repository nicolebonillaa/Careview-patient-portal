import { Outlet } from "react-router";
import TopNav from "./TopNav";

export default function AppShell() {
  return (
    <>
      <TopNav />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}