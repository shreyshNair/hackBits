import Link from "next/link";
import { redirect } from "next/navigation";
import { signup } from "@/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, FieldError, SubmitButton, TimezoneInput } from "@/components/client";
import { Input } from "@/components/ui";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(next?.startsWith("/") ? next : "/dashboard");
  return (
    <>
      <h1 className="t-display">Create your account</h1>
      <p className="mt-1 mb-7 text-ink-2">Then start a team or join one with an invite code.</p>
      <ActionForm action={signup} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <TimezoneInput />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="name" className="text-[13px] font-medium text-ink-2">
            Your name
          </label>
          <Input id="name" name="name" autoComplete="name" required />
          <FieldError name="name" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[13px] font-medium text-ink-2">
            Email
          </label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
          <p className="text-[12.5px] text-muted">Reminders are sent here.</p>
          <FieldError name="email" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-[13px] font-medium text-ink-2">
            Password
          </label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <FieldError name="password" />
        </div>
        <SubmitButton size="lg" pendingText="Creating account…" className="mt-2">
          Create account
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-sm text-ink-2">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-signal hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
