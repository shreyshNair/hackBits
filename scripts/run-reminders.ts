/**
 * Triggers one reminder run against a running app (local or deployed).
 * Usage: APP_URL=https://… CRON_SECRET=… npm run reminders
 */
async function main() {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const res = await fetch(`${base}/api/cron/reminders`, {
    headers: process.env.CRON_SECRET ? { Authorization: `Bearer ${process.env.CRON_SECRET}` } : {},
  });
  console.log(res.status, JSON.stringify(await res.json(), null, 2));
  if (!res.ok) process.exit(1);
}
main();
