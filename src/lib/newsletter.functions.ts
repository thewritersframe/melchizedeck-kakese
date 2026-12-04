import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { OWNER_EMAIL } from "@/lib/form-submissions";
import { buildNewsletterHtml, buildNewsletterText } from "@/lib/newsletter-template";

const issueSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  preheader: z.string().max(200),
  greeting: z.string().max(200),
  headline: z.string().max(200),
  body: z.string().max(20000),
  imageUrl: z.string().max(1000),
  imageAlt: z.string().max(300),
  buttonLabel: z.string().max(80),
  buttonUrl: z.string().max(1000),
  closing: z.string().max(2000),
  signoff: z.string().max(300),
});

const BATCH = 15;

/** Sends one test copy to the site owner's own inbox. */
export const sendNewsletterTest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ accessToken: z.string().min(20), issue: issueSchema }).parse(input))
  .handler(async ({ data }) => {
    const { adminClient, unsubscribeLink, sendNewsletterEmail } = await import("@/lib/newsletter.server");
    await adminClient(data.accessToken);
    const unsub = await unsubscribeLink(OWNER_EMAIL);
    const result = await sendNewsletterEmail(OWNER_EMAIL, `[Test] ${data.issue.subject}`, buildNewsletterHtml(data.issue, unsub, OWNER_EMAIL), buildNewsletterText(data.issue, unsub), unsub);
    if (!result.ok) throw new Error(result.error || "Could not send the test email");
    return { sent: true };
  });

/** Sends the issue to one slice of subscribers (the admin page calls this repeatedly, so each call stays short). */
export const sendNewsletterBatch = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ accessToken: z.string().min(20), issue: issueSchema, offset: z.number().int().min(0) }).parse(input))
  .handler(async ({ data }) => {
    const { adminClient, unsubscribeLink, sendNewsletterEmail } = await import("@/lib/newsletter.server");
    const client = await adminClient(data.accessToken);
    const { count } = await client.from("subscribers").select("id", { count: "exact", head: true });
    const { data: rows, error } = await client.from("subscribers").select("email").order("created_at", { ascending: true }).order("id", { ascending: true }).range(data.offset, data.offset + BATCH - 1);
    if (error) throw new Error("Could not read the subscriber list");
    const emails = (rows ?? []).map((r: { email: string }) => r.email);
    let sent = 0;
    const failed: string[] = [];
    for (let i = 0; i < emails.length; i += 5) {
      const group = emails.slice(i, i + 5);
      const results = await Promise.all(group.map(async (email) => {
        const unsub = await unsubscribeLink(email);
        return { email, r: await sendNewsletterEmail(email, data.issue.subject, buildNewsletterHtml(data.issue, unsub, email), buildNewsletterText(data.issue, unsub), unsub) };
      }));
      for (const { email, r } of results) { if (r.ok) sent++; else failed.push(`${email}: ${r.error ?? "failed"}`); }
    }
    return { total: count ?? 0, processed: emails.length, sent, failed, done: emails.length < BATCH };
  });

/** Public: a subscriber confirms they want to leave the list (the link in each email carries a signed token). */
export const unsubscribeNewsletter = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ email: z.string().trim().email().max(255), token: z.string().min(10).max(200) }).parse(input))
  .handler(async ({ data }) => {
    const { verifyUnsubscribeToken, serviceClient, anonClient } = await import("@/lib/newsletter.server");
    if (!(await verifyUnsubscribeToken(data.email, data.token))) throw new Error("This unsubscribe link is not valid.");
    const service = await serviceClient();
    if (service) {
      const { error } = await service.from("subscribers").delete().ilike("email", data.email);
      if (error) throw new Error("Could not unsubscribe you right now. Please try again.");
      return { status: "removed" as const };
    }
    // No service key on this host: leave a request in the admin inbox so it is handled right away.
    const anon = await anonClient();
    const { error } = await anon.from("messages").insert({ name: "Unsubscribe request", email: data.email, subject: "Unsubscribe request", body: `Please remove ${data.email} from the newsletter list.`, kind: "unsubscribe" });
    if (error) throw new Error("Could not record your request. Please email " + OWNER_EMAIL);
    return { status: "requested" as const };
  });
