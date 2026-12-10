import { httpUrlSchema } from "../src/lib/schema/records";
import { readTemplateFiles } from "./template-files";

async function checkLinks() {
  const templates = await readTemplateFiles();
  const links = new Set(
    templates.flatMap(({ structure }) =>
      structure.nodes.flatMap((node) =>
        [
          ...node.resources,
          ...node.parts.flatMap((part) => part.resources),
        ].map(({ url }) => url),
      ),
    ),
  );

  for (const link of links) {
    try {
      const url = httpUrlSchema.parse(link);
      const head = await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(10_000),
      });
      if (head.ok) continue;
      const response = await fetch(url, {
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      process.stderr.write(`${link}: ${String(error)}\n`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode)
    process.stdout.write(`Checked ${links.size} template links.\n`);
}

void checkLinks().catch((error: Error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
