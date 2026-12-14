import "server-only";
import { getDb, schema } from "@/db";

/* ───── files ───── */

const MAX_FILE = 5 * 1024 * 1024;
const ALLOWED = /^(image\/(png|jpe?g|webp|gif)|application\/pdf|text\/plain|text\/markdown)$/;

export async function storeAttachment(file: File, teamId: string, userId: string, entityType: string, entityId: string): Promise<{ id: string } | { error: string }> {
  if (file.size > MAX_FILE) return { error: "Files must be 5 MB or smaller." };
  if (!ALLOWED.test(file.type)) return { error: "Upload a PNG, JPG, WEBP, GIF, PDF or text file." };
  const buf = Buffer.from(await file.arrayBuffer());
  // magic-byte check so a renamed executable can't pose as an image/PDF
  const sig = buf.subarray(0, 8).toString("hex");
  const okSig =
    file.type.startsWith("text/") ||
    (file.type === "application/pdf" && sig.startsWith("25504446")) ||
    (file.type === "image/png" && sig.startsWith("89504e47")) ||
    (/jpe?g/.test(file.type) && sig.startsWith("ffd8ff")) ||
    (file.type === "image/gif" && sig.startsWith("47494638")) ||
    (file.type === "image/webp" && buf.subarray(8, 12).toString() === "WEBP");
  if (!okSig) return { error: "That file's contents don't match its type." };
  const db = await getDb();
  const [a] = await db
    .insert(schema.attachments)
    .values({
      teamId,
      uploadedBy: userId,
      filename: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file",
      mimeType: file.type,
      size: file.size,
      data: buf,
      entityType,
      entityId,
    })
    .returning({ id: schema.attachments.id });
  return { id: a.id };
}
