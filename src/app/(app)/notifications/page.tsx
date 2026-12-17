import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { markAllRead, markNotificationRead } from "@/actions/account";
import { fmt, cn } from "@/lib/utils";
import { Panel, PageHeader, Button, Empty, ButtonLink } from "@/components/ui";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const user = await requireUser();
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.notifications)
    .where(filter === "unread" ? and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)) : eq(schema.notifications.userId, user.id))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(100);
  const unread = rows.filter((r) => !r.readAt).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        sub="Reminders, nudges from teammates, and updates on your hackathons."
        actions={
          <>
            <ButtonLink href="/settings#notifications" variant="ghost">Reminder settings</ButtonLink>
            {unread > 0 && (
              <form action={markAllRead}>
                <Button variant="secondary">Mark all as read</Button>
              </form>
            )}
          </>
        }
      />
      <div className="mb-3 flex gap-1 text-sm">
        <Link href="/notifications" aria-current={!filter ? "page" : undefined} className={cn("rounded-full px-3 py-1", !filter ? "bg-ink text-paper" : "text-muted hover:bg-sunken")}>All</Link>
        <Link href="/notifications?filter=unread" aria-current={filter === "unread" ? "page" : undefined} className={cn("rounded-full px-3 py-1", filter === "unread" ? "bg-ink text-paper" : "text-muted hover:bg-sunken")}>Unread</Link>
      </div>
      <Panel>
        {rows.length === 0 ? (
          <Empty title={filter === "unread" ? "No unread notifications" : "No notifications yet"}>Reminders appear here as deadlines approach.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((n) => (
              <li key={n.id} className={cn("flex items-start gap-3 px-4 py-3", !n.readAt && "bg-signal-soft/30")}>
                <span
                  role={n.readAt ? undefined : "img"}
                  className={cn("mt-2 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-signal")}
                  aria-label={n.readAt ? undefined : "Unread"}
                />
                <div className="min-w-0 flex-1">
                  {n.link ? (
                    <Link href={n.link} className="font-medium hover:underline">{n.title}</Link>
                  ) : (
                    <p className="font-medium">{n.title}</p>
                  )}
                  {n.body && <p className="text-sm text-ink-2">{n.body}</p>}
                  <p className="mt-0.5 text-[12px] text-muted">{fmt(n.createdAt, user.timezone, "EEE d MMM, HH:mm")}</p>
                </div>
                {!n.readAt && (
                  <form action={markNotificationRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <button className="text-[12.5px] text-muted hover:text-ink" aria-label={`Mark "${n.title}" as read`}>Mark read</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
