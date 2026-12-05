import { join } from "node:path";
import { buildRegistry } from "./build";

const root = join(import.meta.dirname, "../../..");
const built = await buildRegistry({ root, outDir: join(root, "apps/docs/public/r") });
for (const [base, items] of Object.entries(built)) console.log(`registry: ${base}: ${items.map((item) => item.name).join(", ")}`);
