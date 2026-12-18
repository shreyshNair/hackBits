import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Landing } from "@/components/landing";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return <Landing />;
}
