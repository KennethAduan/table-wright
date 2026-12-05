import { config } from "@repo/eslint-config/base";

// The CLI reads its own environment variables at run time; they are not Turborepo task inputs.
export default [...config, { rules: { "turbo/no-undeclared-env-vars": "off" } }];
