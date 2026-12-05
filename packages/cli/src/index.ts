import { resolve } from "node:path";
import { parseArgs } from "node:util";
import pkg from "../package.json";
import { add, init, list } from "./commands/commands";
import { CliError } from "./project/project";

const HELP = `tablewright ${pkg.version}

Usage: tablewright <command> [options]

Commands:
  init                 Detect your project, write tablewright.json and copy the core
  add <item...>        Copy items (for example data-table) and install what they need
  list                 Show the available items and the versions you have

Options:
  --registry <url|dir> Registry to read (default: tablewright.json, https://tablewright.dev/r)
  --base <base>        init only: base | radix | aria instead of the one shadcn reports
  --force              init only: use --base even when shadcn reports another base
  --no-install         add only: do not install npm packages or shadcn components, print them
  --cwd <dir>          Run in another folder
  -v, --version        Print the version
  -h, --help           Print this help
`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      registry: { type: "string" },
      base: { type: "string" },
      cwd: { type: "string" },
      force: { type: "boolean" },
      "no-install": { type: "boolean" },
      version: { type: "boolean", short: "v" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, ...items] = positionals;
  if (values.version) return console.log(pkg.version);
  if (values.help || !command) return console.log(HELP);
  const context = { cwd: resolve(values.cwd ?? process.cwd()), registry: values.registry };
  if (command === "init") return init({ ...context, base: values.base, force: values.force });
  if (command === "add") return add({ ...context, items, install: !values["no-install"] });
  if (command === "list") return list(context);
  throw new CliError(`Unknown command "${command}". Run \`tablewright --help\`.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof CliError ? error.message : error);
  process.exit(1);
});
