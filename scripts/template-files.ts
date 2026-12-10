import { readdir, readFile } from "node:fs/promises";
import { templateBundleSchema } from "../src/lib/schema/bundles";
import { parseVersioned } from "../src/lib/schema/migrations";
import { listTemplateIds } from "../src/lib/templates/templates";

export async function readTemplateFiles() {
  const directory = new URL("../content/templates/", import.meta.url);
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const expected = listTemplateIds()
    .map((id) => `${id}.json`)
    .sort();
  if (names.join("\n") !== expected.join("\n")) {
    throw new Error(
      "Register every JSON template in the built-in template loader.",
    );
  }
  return Promise.all(
    names.map(async (name) => {
      try {
        const input: unknown = JSON.parse(
          await readFile(new URL(name, directory), "utf8"),
        );
        const template = parseVersioned(templateBundleSchema, input);
        if (name !== `${template.templateId}.json`)
          throw new Error("Template ID must match its filename.");
        return template;
      } catch (error) {
        throw new Error(
          `${name}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }),
  );
}
