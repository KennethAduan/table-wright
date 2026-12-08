import { resolve } from "node:path";
import { parseArgs } from "node:util";
import pkg from "../package.json";
import { add, diff, init, list, update } from "./commands/commands";
import { DEFAULT_REGISTRY } from "./project/config";
import { CliError } from "./project/project";

const HELP = `tablewright ${pkg.version}

Usage: tablewright <command> [options]

Commands:
  init                 Detect your project, write tablewright.json and copy the core
  add <item...>        Copy items (for example data-table) and install what they need
  list                 Show the available items and the versions you have
  diff [item...]       Show what changed upstream since the versions you copied (exit 1: updates exist, 2: error)
  update [item...]     Apply upstream changes; a file you edited gets a .tablewright-merge file next to it

Options:
  --registry <url|dir> Registry to read (default: tablewright.json, ${DEFAULT_REGISTRY})
  --base <base>        init only: base | radix | aria instead of the one shadcn reports
  --force              init only: use --base even when shadcn reports another base
  --no-install         add, update: do not install npm packages or shadcn components, print them
  --dry-run            update only: show what would happen, write nothing
  --json               diff only: print the result as JSON
  --cwd <dir>          Run in another folder
  -v, --version        Print the version
  -h, --help           Print this help
`;

/** `diff` uses 1 for "updates exist", so an error is 2 there, for CI. */
let errorCode = 1;

const OPTIONS = {
  registry: { type: "string" },
  base: { type: "string" },
  cwd: { type: "string" },
  force: { type: "boolean" },
  "no-install": { type: "boolean" },
  "dry-run": { type: "boolean" },
  json: { type: "boolean" },
  version: { type: "boolean", short: "v" },
  help: { type: "boolean", short: "h" },
} as const;

/** The commands an option is for, as the help says. Any other command stops, so a flag is never silently ignored. */
const ONLY: Partial<Record<keyof typeof OPTIONS, string[]>> = {
  base: ["init"],
  force: ["init"],
  "no-install": ["add", "update"],
  "dry-run": ["update"],
  json: ["diff"],
};

async function main() {
  // A bad option is an argument error too: for `diff` it must be 2, so find the command before the strict parse.
  if (parseArgs({ allowPositionals: true, strict: false, options: OPTIONS }).positionals[0] === "diff") errorCode = 2;
  let parsed;
  try {
    parsed = parseArgs({ allowPositionals: true, options: OPTIONS });
  } catch (error) {
    throw new CliError(`${(error as Error).message}\nRun \`tablewright --help\`.`);
  }
  const { values, positionals } = parsed;
  const [command, ...items] = positionals;
  if (values.version) return console.log(pkg.version);
  if (values.help || !command) return console.log(HELP);
  for (const [option, commands] of Object.entries(ONLY)) {
    if (values[option as keyof typeof values] !== undefined && !commands.includes(command)) {
      throw new CliError(`--${option} is for ${commands.join(", ")} only, not \`${command}\`. Run \`tablewright --help\`.`);
    }
  }
  const context = { cwd: resolve(values.cwd ?? process.cwd()), registry: values.registry };
  if (command === "init") return init({ ...context, base: values.base, force: values.force });
  if (command === "add") return add({ ...context, items, install: !values["no-install"] });
  if (command === "list") return list(context);
  if (command === "update") return update({ ...context, items, dryRun: values["dry-run"], install: !values["no-install"] });
  if (command === "diff") {
    errorCode = 2;
    const { updates } = await diff({ ...context, items, json: values.json });
    process.exitCode = updates ? 1 : 0;
    return;
  }
  throw new CliError(`Unknown command "${command}". Run \`tablewright --help\`.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof CliError ? error.message : error);
  process.exit(errorCode);
});
