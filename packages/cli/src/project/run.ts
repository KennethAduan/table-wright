import { spawn } from "node:child_process";
import { CliError } from "./project";

/** Runs a command in `cwd`. Resolves with its stdout when `capture` is set; otherwise its output goes to the terminal. */
export type Run = (command: string[], options: { cwd: string; capture?: boolean }) => Promise<string>;

/**
 * What to hand to `spawn`. On Windows `npm`, `npx`, `pnpm` and `yarn` are `.cmd` files that `spawn` cannot start
 * (Node refuses with EINVAL), so cmd.exe runs the line. Every argument is quoted to keep its boundaries; characters
 * cmd.exe expands even inside quotes (`%`, `!`) or that cannot be quoted (`"`, line breaks) are refused.
 */
export function spawnArgs(command: string[], platform: NodeJS.Platform = process.platform) {
  const [file, ...args] = command as [string, ...string[]];
  if (platform !== "win32") return { file, args, options: {} };
  const quote = (arg: string) => {
    if (/["%!\r\n\0]/.test(arg)) throw new CliError(`Cannot run \`${command.join(" ")}\` on Windows: ${JSON.stringify(arg)} has a character cmd.exe cannot quote.`);
    return `"${arg.replace(/\\+$/, "$&$&")}"`;
  };
  return { file: "cmd.exe", args: ["/d", "/s", "/c", `"${command.map(quote).join(" ")}"`], options: { windowsVerbatimArguments: true } };
}

export const run: Run = (command, { cwd, capture }) =>
  new Promise((resolve, reject) => {
    const { file, args, options } = spawnArgs(command);
    const child = spawn(file, args, { ...options, cwd, stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit" });
    let stdout = "";
    child.stdout?.on("data", (chunk: Buffer) => (stdout += chunk));
    child.on("error", (error) => reject(new CliError(`Could not run \`${command.join(" ")}\`: ${error.message}`)));
    child.on("close", (code) =>
      code === 0 ? resolve(stdout) : reject(new CliError(`\`${command.join(" ")}\` failed with exit code ${code}.`)),
    );
  });
