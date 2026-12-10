import { z } from "zod";
import { schemaVersion } from "./records";

export class UpdateRequiredError extends Error {
  constructor(public readonly version: number) {
    super(`Schema version ${version} requires a newer version of Sovngarde.`);
    this.name = "UpdateRequiredError";
  }
}

const header = z.object({ schemaVersion: z.int().nonnegative() });
const migrations: ReadonlyMap<number, (record: unknown) => unknown> = new Map();

export function parseVersioned<T>(schema: z.ZodType<T>, input: unknown): T {
  let value = input;
  let version = header.parse(value).schemaVersion;
  if (version > schemaVersion) throw new UpdateRequiredError(version);
  while (version < schemaVersion) {
    const migrate = migrations.get(version);
    if (!migrate)
      throw new RangeError(`Unsupported schema version ${version}.`);
    value = migrate(value);
    const nextVersion = header.parse(value).schemaVersion;
    if (nextVersion !== version + 1)
      throw new Error("Migration must advance one schema version.");
    version = nextVersion;
  }
  return schema.parse(value);
}
