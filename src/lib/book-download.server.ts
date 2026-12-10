/** Checks access and creates a short-lived download link for a book's softcopy, using the full-access server key. */
export async function prepareBookDownload(itemId: string, emailInput?: string): Promise<{ url: string }> {
  const { getAdminDb } = await import("@/lib/admin-db.server");
  const db = await getAdminDb();
  const { data: item, error: itemError } = await db.from("content_items").select("id, title, meta, published").eq("id", itemId).maybeSingle();
  if (itemError) {
    console.error("[download] lookup failed:", itemError.message);
    throw new KeyRejectedError();
  }
  if (!item) throw new Error("This book was not found.");
  if (!item.published) throw new Error("This book is not published.");
  const meta = (item.meta ?? {}) as { pdf_path?: string; locked?: boolean | string };
  const path = typeof meta.pdf_path === "string" ? meta.pdf_path : "";
  if (!path || !path.startsWith("books/") || path.includes("..")) throw new Error("No download is available for this book yet.");

  if (meta.locked === true || meta.locked === "true") {
    const email = (emailInput ?? "").trim().toLowerCase();
    if (!email.includes("@")) throw new Error("Enter the email you used to unlock this book.");
    const { data: rows } = await db.from("unlocks").select("expires_at").eq("email", email).eq("item_id", item.id);
    const ok = (rows ?? []).some((r) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now());
    if (!ok) throw new Error("Unlock this book first to download it.");
  }

  const ext = (path.split(".").pop() || "pdf").toLowerCase();
  const filename = `${item.title.trim().replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-").slice(0, 80) || "book"}.${ext}`;
  const { data: signed, error } = await db.storage.from("media").createSignedUrl(path, 300, { download: filename });
  if (error || !signed?.signedUrl) {
    console.error("[download] signed url failed:", error?.message);
    throw new Error("Could not prepare the download. Please try again.");
  }
  return { url: signed.signedUrl };
}

export class KeyRejectedError extends Error {
  constructor() { super("SERVER_KEY_REJECTED"); }
}

/** Origin of the Lovable-hosted copy of the site, which always has a valid server key. External hosts ask it to prepare downloads. */
export const DOWNLOAD_ORIGIN = (process.env.BOOK_DOWNLOAD_ORIGIN || "https://melchizedeck-kakese.lovable.app").replace(/\/$/, "");
