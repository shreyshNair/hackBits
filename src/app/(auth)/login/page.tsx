import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, FieldError, SubmitButton } from "@/components/client";
import { Input } from "@/components/ui";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(next?.startsWith("/") ? next : "/dashboard");
  return (
    <>
      <h1 className="t-display">Log in to hackBits</h1>
      <p className="mt-1 mb-7 text-ink-2">Pick up where your team left off.</p>
      <ActionForm action={login} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[13px] font-medium text-ink-2">
            Email
          </label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
          <FieldError name="email" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-[13px] font-medium text-ink-2">
            Password
          </label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
          <FieldError name="password" />
        </div>
        <SubmitButton size="lg" pendingText="Logging in…" className="mt-2">
          Log in
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-sm text-ink-2">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-semibold text-signal hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
