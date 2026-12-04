import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const MAX_BYTES = 50 * 1024 * 1024;

/** Uploads a book file (PDF or EPUB) into the private media bucket. Only the file's path is saved; buyers get a short-lived link. */
export function BookFileField({ label, value, onChange }: { label: string; value: string; onChange: (path: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!["pdf", "epub"].includes(ext)) { toast.error("Please choose a PDF or EPUB file."); return; }
    if (file.size > MAX_BYTES) { toast.error("File is over 50MB. Compress it and try again."); return; }
    setBusy(true);
    try {
      const path = `books/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("media").upload(path, file, { contentType: ext === "pdf" ? "application/pdf" : "application/epub+zip", upsert: false });
      if (error) throw error;
      onChange(path);
      toast.success("File uploaded. Press Save to keep it.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border/60 px-3 py-1.5 text-sm text-gold hover:border-gold/60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {value ? "Replace file" : "Upload PDF"}
          <input type="file" accept=".pdf,.epub,application/pdf" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {value ? (
          <>
            <span className="text-xs text-muted-foreground">File attached ✓</span>
            <button type="button" className="text-xs text-destructive underline" onClick={() => onChange("")}>Remove</button>
          </>
        ) : <span className="text-xs text-muted-foreground">No file yet</span>}
      </div>
    </div>
  );
}
