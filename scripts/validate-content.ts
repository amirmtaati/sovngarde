import { readTemplateFiles } from "./template-files";

readTemplateFiles().then(
  (templates) =>
    process.stdout.write(`Validated ${templates.length} built-in templates.\n`),
  (error: Error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  },
);
