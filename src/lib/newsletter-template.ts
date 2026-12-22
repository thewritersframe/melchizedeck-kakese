/** Newsletter email template. Pure functions, so the admin preview and the real send use the same HTML. */
export const NEWSLETTER_SITE_URL = "https://melchizedeck-kakese.vercel.app";

export type NewsletterIssue = {
  subject: string;
  preheader: string;
  greeting: string;
  headline: string;
  body: string;
  imageUrl: string;
  imageAlt: string;
  buttonLabel: string;
  buttonUrl: string;
  closing: string;
  signoff: string;
};

export const EMPTY_ISSUE: NewsletterIssue = {
  subject: "",
  preheader: "",
  greeting: "Dear friend,",
  headline: "",
  body: "",
  imageUrl: "",
  imageAlt: "",
  buttonLabel: "",
  buttonUrl: "",
  closing: "Thank you for reading and for being part of this journey.",
  signoff: "Warm regards,\nMelchizedeck Kakese",
};

const SOCIALS: [string, string][] = [
  ["Instagram", "https://www.instagram.com/melchizedeckkakese"],
  ["Facebook", "https://www.facebook.com/meckie06"],
  ["LinkedIn", "https://www.linkedin.com/in/melchizedeck-kakese-89a8b42b3"],
  ["Threads", "https://www.threads.com/@melchizedeckkakese"],
  ["WhatsApp", "https://whatsapp.com/channel/0029VaTYeyJL2AU0K2Scpu1k"],
];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeUrl(u: string): string {
  const t = u.trim();
  return /^(https?:\/\/|mailto:)/i.test(t) ? t : "";
}

/** Escapes text, then turns **bold**, _italic_ and [label](https://link) into HTML. */
function inline(s: string): string {
  let out = esc(s);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const href = safeUrl(url.replace(/&amp;/g, "&"));
    return href ? `<a href="${esc(href)}" style="color:#a06800;text-decoration:underline;">${label}</a>` : label;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[\s(])_([^_]+)_(?=[\s).,!?]|$)/g, "$1<em>$2</em>");
  return out;
}

function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

const FONT = "Georgia,'Times New Roman',serif";

/** Insert a standalone photo after the paragraph containing the cursor. */
export function insertNewsletterPhoto(body: string, cursor: number, url: string, description: string) {
  const position = Math.max(0, Math.min(cursor, body.length));
  const remainder = body.slice(position);
  const boundary = /\n\s*\n/.exec(remainder);
  const end = boundary ? position + boundary.index : body.length;
  const before = body.slice(0, end).trimEnd();
  const after = body.slice(end).trimStart();
  const alt = description.replace(/[\[\]\r\n]/g, " ").trim();
  const marker = `![${alt}](${encodeURI(url).replace(/\(/g, "%28").replace(/\)/g, "%29")})`;
  const prefix = before ? `${before}\n\n` : "";
  return { body: `${prefix}${marker}\n\n${after}`, cursor: prefix.length + marker.length + 2 };
}

function newsletterImage(url: string, alt: string): string {
  const src = url.trim();
  if (!/^https?:\/\//i.test(src)) return "";
  return `<img src="${esc(src)}" alt="${esc(alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:6px;margin:0 0 26px;">`;
}

export function buildNewsletterHtml(issue: NewsletterIssue, unsubscribeUrl: string, recipient = "you"): string {
  const year = new Date().getFullYear();
  const img = safeUrl(issue.imageUrl);
  const btnUrl = safeUrl(issue.buttonUrl);
  const body = paragraphs(issue.body)
    .map((p) => {
      const photo = /^!\[([^\]]*)\]\(([^\s]+)\)$/.exec(p);
      if (photo) return newsletterImage(photo[2] ?? "", photo[1] ?? "");
      return `<p style="margin:0 0 18px;font:17px/1.65 ${FONT};color:#2b2118;">${inline(p).replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
  const closing = issue.closing.trim()
    ? `<p style="margin:0 0 18px;font:17px/1.65 ${FONT};color:#2b2118;">${inline(issue.closing)}</p>`
    : "";
  const sign = issue.signoff.trim()
    ? `<p style="margin:18px 0 0;font:italic 17px/1.6 ${FONT};color:#2b2118;">${esc(issue.signoff).replace(/\n/g, "<br>")}</p>`
    : "";
  const button = btnUrl && issue.buttonLabel.trim()
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 26px;"><tr><td style="background:#a06800;border-radius:6px;"><a href="${esc(btnUrl)}" style="display:inline-block;padding:14px 28px;font:bold 16px Arial,Helvetica,sans-serif;color:#ffffff;text-decoration:none;">${esc(issue.buttonLabel)}</a></td></tr></table>`
    : "";
  const image = newsletterImage(img, issue.imageAlt);
  const social = SOCIALS.map(([n, u]) => `<a href="${esc(u)}" style="color:#e8c46a;text-decoration:underline;">${n}</a>`).join(" &nbsp;·&nbsp; ");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(issue.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4efe6;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(issue.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fffdf8;border-radius:10px;overflow:hidden;">
<tr><td style="background:#ffffff;padding:18px 32px;border-bottom:3px solid #c9973a;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:12px;"><img src="${NEWSLETTER_SITE_URL}/newsletter-logo.png" alt="MK" width="64" height="auto" style="display:block;border:0;"></td>
<td style="font:bold 20px ${FONT};color:#1c140d;letter-spacing:.5px;">Melchizedeck <span style="color:#a06800;">Kakese</span></td>
</tr></table></td></tr>
<tr><td style="padding:32px 32px 8px;">
${issue.headline.trim() ? `<h1 style="margin:0 0 20px;font:bold 28px/1.2 ${FONT};color:#1c140d;">${esc(issue.headline)}</h1>` : ""}
${issue.greeting.trim() ? `<p style="margin:0 0 18px;font:bold 17px/1.6 ${FONT};color:#2b2118;">${esc(issue.greeting)}</p>` : ""}
${body}${image}${button}${closing}${sign}
</td></tr>
<tr><td style="background:#1c140d;padding:26px 32px;font:14px/1.6 Arial,Helvetica,sans-serif;color:#d9ccb4;">
<p style="margin:0 0 14px;">${social}</p>
<p style="margin:0 0 10px;">You received this email at ${esc(recipient)} because you subscribed to updates from Melchizedeck Kakese.</p>
<p style="margin:0 0 10px;">Melchizedeck Kakese · The Writer's Frame · Tanzania</p>
<p style="margin:0 0 10px;"><a href="${esc(unsubscribeUrl)}" style="color:#e8c46a;text-decoration:underline;">Unsubscribe</a></p>
<p style="margin:0;color:#a99b82;">© ${year} Melchizedeck Kakese</p>
</td></tr></table>
</td></tr></table></body></html>`;
}

export function buildNewsletterText(issue: NewsletterIssue, unsubscribeUrl: string): string {
  const plain = (s: string) => s.replace(/!\[([^\]]*)\]\(([^\s]+)\)/g, (_m, alt: string, url: string) => /^https?:\/\//i.test(url) ? `Photo${alt ? `: ${alt}` : ""} (${url})` : "").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)").replace(/\*\*([^*]+)\*\*/g, "$1");
  return [
    issue.headline.trim(),
    issue.greeting.trim(),
    plain(issue.body.trim()),
    issue.buttonUrl.trim() && issue.buttonLabel.trim() ? `${issue.buttonLabel.trim()}: ${issue.buttonUrl.trim()}` : "",
    plain(issue.closing.trim()),
    issue.signoff.trim(),
    `---\nYou received this email because you subscribed to updates from Melchizedeck Kakese.\nUnsubscribe: ${unsubscribeUrl}`,
  ].filter(Boolean).join("\n\n");
}
