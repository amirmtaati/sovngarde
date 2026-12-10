import { httpUrlSchema, type ResourceType } from "../schema/records";

export function detectResourceType(input: string): ResourceType {
  const parsed = httpUrlSchema.safeParse(input);
  if (!parsed.success) return "other";
  const { hostname, pathname } = new URL(parsed.data);
  const domain = hostname.replace(/^www\./, "");
  const on = (name: string) => domain === name || domain.endsWith(`.${name}`);

  if (on("youtube.com") || on("youtu.be") || on("vimeo.com")) return "video";
  if (on("arxiv.org") || on("doi.org") || on("openreview.net")) return "paper";
  if (on("github.com") || on("gitlab.com") || on("codeberg.org")) return "repo";
  if (
    domain.startsWith("docs.") ||
    /^\/(?:docs|documentation)(?:\/|$)/.test(pathname)
  )
    return "docs";
  if (on("coursera.org") || on("ocw.mit.edu") || on("edx.org")) return "course";
  return "other";
}
