# docs

The Tablewright docs site and landing page: Next.js App Router with [Fumadocs](https://fumadocs.dev) (`fumadocs-core` / `fumadocs-mdx` 16 / 15, Base UI variant of `fumadocs-ui`).

- `app/(home)`: landing page at `/` (sections in `components/landing/`).
- `app/docs`: docs at `/docs`, from `content/docs/**/*.mdx`. Search is the built-in Orama route at `/api/search`.
- `components/demo/`: live Data Table demos built from the real `@tablewright/react` components, one file per primitive base.
- `examples/` and `lib/tasks.ts`: the recipe code shown in the data-fetching pages. They are real TSX, type-checked by `check-types`, and pulled into MDX with `<include>`.
- Styling: the shadcn CSS variables from `@repo/ui-base` (`app/global.css`), mapped to Fumadocs with `fumadocs-ui/css/shadcn.css`.
- `@/components/tablewright/*` and `@/lib/tablewright` are `tsconfig` paths to `packages/react/src` and `packages/core/src`, so samples use the default import paths a user gets after copying the files.

```bash
bun run dev     # http://localhost:3001
bun run build && bun run start
```
