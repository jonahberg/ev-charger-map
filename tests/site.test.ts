import { describe, expect, it } from "vitest";
import { absoluteUrl, jsonLdHtml, SITE } from "@/lib/site";

describe("jsonLdHtml", () => {
  it("escapes < so a value cannot close the script tag", () => {
    const html = jsonLdHtml({ name: "Evil </script><script>alert(1)</script>" });
    expect(html).not.toContain("<");
    expect(html).toContain("\\u003c/script>");
    expect(JSON.parse(html).name).toBe("Evil </script><script>alert(1)</script>");
  });
});

describe("absoluteUrl", () => {
  it("puts a path on the site's own address", () => {
    expect(absoluteUrl("/hubs/x")).toBe(new URL("/hubs/x", SITE.url).toString());
  });
});
