import { useQuery } from "@tanstack/react-query";
import { api } from "./api/client";

export default function App() {
  const { data, error, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: api.me,
    retry: false,
  });

  if (isLoading) return <p>Loading...</p>;
  if (error) return <a href="/auth/login">Log in with Epic</a>;
  return <p>Signed in as {data?.name}</p>;
}