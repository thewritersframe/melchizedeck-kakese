import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadMedia } from "@/lib/cms";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { sendNewsletterBatch, sendNewsletterTest } from "@/lib/newsletter.functions";
import { buildNewsletterHtml, EMPTY_ISSUE, insertNewsletterPhoto, type NewsletterIssue } from "@/lib/newsletter-template";

const DRAFT_KEY = "mk-newsletter-draft";

type Row = { section_key: string; content: NewsletterIssue & { sentAt?: string; sentTo?: number } };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function NewsletterComposer() {
  const qc = useQueryClient();
  const sendTest = useServerFn(sendNewsletterTest);
  const sendBatch = useServerFn(sendNewsletterBatch);
  const [issue, setIssue] = useState<NewsletterIssue>(EMPTY_ISSUE);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"" | "test" | "send" | "upload">("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const photoCursor = useRef<number | null>(null);
  const [photoDescription, setPhotoDescription] = useState("");

  const { data: count } = useQuery({
    queryKey: ["nl-sub-count"],
    queryFn: async () => (await supabase.from("subscribers").select("id", { count: "exact", head: true })).count ?? 0,
  });
  const { data: history } = useQuery({
    queryKey: ["nl-history"],
    queryFn: async () => {
      const { data } = await supabase.from("page_sections").select("section_key, content").eq("page", "newsletter").order("section_key", { ascending: false });
      return (data ?? []) as unknown as Row[];
    },
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setIssue({ ...EMPTY_ISSUE, ...JSON.parse(raw) });
    } catch { /* no saved draft */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(issue)); } catch { /* storage unavailable */ }
  }, [issue]);

  const set = (k: keyof NewsletterIssue) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setIssue((p) => ({ ...p, [k]: e.target.value }));
  const previewHtml = useMemo(() => buildNewsletterHtml(issue, "#", "subscriber@example.com"), [issue]);
  const ready = issue.subject.trim().length > 0 && (issue.body.trim().length > 0 || issue.headline.trim().length > 0);

  async function token() {
    const { data } = await supabase.auth.getSession();
    const t = data.session?.access_token;
    if (!t) throw new Error("Please sign in again.");
    return t;
  }

  async function upload(file: File | undefined, inMessage = false) {
    if (!file) return;
    const cursor = photoCursor.current ?? issue.body.length;
    const description = photoDescription;
    setBusy("upload");
    try {
      const url = await uploadMedia(file);
      if (inMessage) {
        setIssue((p) => ({ ...p, body: insertNewsletterPhoto(p.body, cursor, url, description).body }));
        photoCursor.current = null;
        setPhotoDescription("");
        toast.success("Photo inserted after your paragraph");
      } else {
        setIssue((p) => ({ ...p, imageUrl: url }));
        toast.success("Image added");
      }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(""); }
  }

  async function test() {
    setBusy("test");
    try {
      await sendTest({ data: { accessToken: await token(), issue } });
      toast.success("Test sent to your inbox. Check spam too.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not send the test"); }
    finally { setBusy(""); }
  }

  async function sendAll() {
    setConfirming(false);
    setBusy("send");
    let offset = 0, sent = 0;
    const failed: string[] = [];
    try {
      const t = await token();
      for (;;) {
        const r = await sendBatch({ data: { accessToken: t, issue, offset } });
        offset += r.processed;
        sent += r.sent;
        failed.push(...r.failed);
        setProgress({ done: offset, total: r.total });
        if (r.done || r.processed === 0) break;
      }
      const key = `issue_${Date.now()}`;
      await supabase.from("page_sections").upsert({ page: "newsletter", section_key: key, content: { ...issue, sentAt: new Date().toISOString(), sentTo: sent } as never }, { onConflict: "page,section_key" });
      qc.invalidateQueries({ queryKey: ["nl-history"] });
      if (failed.length) toast.error(`Sent to ${sent}. ${failed.length} failed: ${failed.slice(0, 3).join("; ")}`);
      else toast.success(`Newsletter sent to ${sent} subscribers.`);
    } catch (e) {
      toast.error(`Stopped after ${sent} sent: ${e instanceof Error ? e.message : "error"}. Do not resend to everyone; use a fresh issue for the rest.`);
    } finally { setBusy(""); setProgress(null); }
  }

  return (
    <div className="mt-4 rounded-lg border border-gold/40 bg-card/40 p-4">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen((o) => !o)}>
        <span className="font-serif text-lg text-gold">Write a newsletter</span>
        <span className="text-xs text-muted-foreground">{open ? "Close" : "Open"}</span>
      </button>
      {open && (
        <div className="mt-4 space-y-3">
          <Field label="Subject line"><Input value={issue.subject} onChange={set("subject")} placeholder="Shown in the inbox" /></Field>
          <Field label="Preview text (inbox snippet)"><Input value={issue.preheader} onChange={set("preheader")} /></Field>
          <Field label="Headline"><Input value={issue.headline} onChange={set("headline")} /></Field>
          <Field label="Greeting"><Input value={issue.greeting} onChange={set("greeting")} /></Field>
          <Field label="Message (blank line = new paragraph)">
            <Textarea ref={messageRef} rows={10} value={issue.body} onChange={set("body")} onSelect={() => { photoCursor.current = messageRef.current?.selectionStart ?? null; }} disabled={busy === "upload"} placeholder={"Write naturally.\n\nUse **bold** and [link text](https://example.com)."} />
          </Field>
          <p className="text-xs text-muted-foreground">Click in a paragraph, then insert a photo below it. Repeat for more photos. Photo markers can be moved or deleted like text.</p>
          <Field label="Inserted photo description (optional)"><Input value={photoDescription} onChange={(e) => setPhotoDescription(e.target.value)} /></Field>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gold">
            <Upload className="h-4 w-4" /> Insert photo after paragraph
            <input type="file" aria-label="Insert photo after paragraph" accept="image/*" className="hidden" disabled={busy !== ""} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void upload(file, true); }} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Image URL (optional)"><Input value={issue.imageUrl} onChange={set("imageUrl")} placeholder="https://…" /></Field>
            <Field label="Image description"><Input value={issue.imageAlt} onChange={set("imageAlt")} /></Field>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gold">
            {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload an image at the end
            <input type="file" accept="image/*" className="hidden" disabled={busy !== ""} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void upload(file); }} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Button text"><Input value={issue.buttonLabel} onChange={set("buttonLabel")} placeholder="Read the full story" /></Field>
            <Field label="Button link"><Input value={issue.buttonUrl} onChange={set("buttonUrl")} placeholder="https://…" /></Field>
          </div>
          <Field label="Closing line"><Textarea rows={2} value={issue.closing} onChange={set("closing")} /></Field>
          <Field label="Sign-off"><Textarea rows={2} value={issue.signoff} onChange={set("signoff")} /></Field>

          <p className="text-xs uppercase tracking-wider text-muted-foreground">Preview</p>
          <iframe title="Newsletter preview" srcDoc={previewHtml} sandbox="" className="h-[620px] w-full rounded-md border border-border/60 bg-white" />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" disabled={!ready || busy !== ""} onClick={test}>
              {busy === "test" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Send test to me
            </Button>
            {!confirming ? (
              <Button type="button" className="bg-gold text-primary-foreground hover:opacity-90" disabled={!ready || busy !== "" || !count} onClick={() => setConfirming(true)}>
                Send to all ({count ?? 0})
              </Button>
            ) : (
              <>
                <Button type="button" className="bg-gold text-primary-foreground hover:opacity-90" onClick={sendAll}>Yes, send to {count} people</Button>
                <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
              </>
            )}
            <Button type="button" variant="ghost" disabled={busy !== ""} onClick={() => { if (window.confirm("Clear this draft?")) setIssue(EMPTY_ISSUE); }}>Clear</Button>
          </div>
          {(count ?? 0) > 300 && <p className="text-xs text-destructive">You now have over 300 subscribers. Brevo's free plan sends 300 emails a day, so some may fail.</p>}
          {busy === "send" && <p className="text-sm text-gold">Sending… {progress ? `${progress.done} of ${progress.total}` : ""} Keep this page open.</p>}

          {history && history.length > 0 && (
            <div className="pt-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Sent before</p>
              <div className="mt-2 space-y-2">
                {history.map((h) => (
                  <div key={h.section_key} className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{h.content.subject} <span className="text-xs text-muted-foreground">· {h.content.sentAt ? new Date(h.content.sentAt).toLocaleDateString() : ""} · {h.content.sentTo ?? 0} sent</span></span>
                    <button type="button" className="shrink-0 pl-2 text-xs text-gold underline" onClick={() => { const { sentAt: _a, sentTo: _b, ...rest } = h.content; setIssue({ ...EMPTY_ISSUE, ...rest }); toast.success("Loaded as a new draft"); }}>Reuse</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
