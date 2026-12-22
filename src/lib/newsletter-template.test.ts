import { describe, expect, it } from "vitest";
import { buildNewsletterHtml, buildNewsletterText, EMPTY_ISSUE, insertNewsletterPhoto } from "./newsletter-template";

describe("newsletter paragraph photos", () => {
  it("places a photo after the chosen paragraph, not in its middle", () => {
    const result = insertNewsletterPhoto("First paragraph.\n\nSecond paragraph.", 4, "https://example.com/one.jpg", "First photo");
    expect(result.body).toBe("First paragraph.\n\n![First photo](https://example.com/one.jpg)\n\nSecond paragraph.");
  });
  it("keeps multiple photos separated by their paragraphs in HTML and plain text", () => {
    const first = insertNewsletterPhoto("First paragraph.\n\nSecond paragraph.", 4, "https://example.com/one.jpg", "First photo");
    const second = insertNewsletterPhoto(first.body, first.body.length, "https://example.com/two.jpg", "Second photo");
    const issue = { ...EMPTY_ISSUE, body: second.body };
    const html = buildNewsletterHtml(issue, "https://example.com/unsubscribe");
    expect(html.indexOf("First paragraph.")).toBeLessThan(html.indexOf('alt="First photo"'));
    expect(html.indexOf('alt="First photo"')).toBeLessThan(html.indexOf("Second paragraph."));
    expect(html.indexOf("Second paragraph.")).toBeLessThan(html.indexOf('alt="Second photo"'));
    expect(html).not.toContain("![");
    expect(buildNewsletterText(issue, "#")).toContain("Photo: Second photo (https://example.com/two.jpg)");
  });
  it("rejects unsafe photo URLs and escapes descriptions", () => {
    const html = buildNewsletterHtml({ ...EMPTY_ISSUE, body: '![bad](javascript:alert(1))\n\n![<evil>](https://example.com/safe.jpg)' }, "#");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('alt="&lt;evil&gt;"');
  });
  it("preserves the legacy end image", () => {
    expect(buildNewsletterHtml({ ...EMPTY_ISSUE, imageUrl: "https://example.com/end.jpg", imageAlt: "End photo" }, "#")).toContain('alt="End photo"');
  });
});