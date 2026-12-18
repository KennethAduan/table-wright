/** The non-Next.js fixtures in `tests/frameworks`, each served by its own `preview` script on a fixed port (next to 3100 and 3101). */
export const FRAMEWORKS = [
  { name: "vite", port: 4101, ssr: false },
  { name: "tanstack-router", port: 4102, ssr: false },
  { name: "tanstack-start", port: 4103, ssr: true },
  { name: "react-router", port: 4104, ssr: true },
] as const;
