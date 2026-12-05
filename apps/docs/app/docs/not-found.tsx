import { DocsBody, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import Link from "next/link";

export default function NotFound() {
  return (
    <DocsPage>
      <DocsTitle>Page not found</DocsTitle>
      <DocsBody>
        <p>
          This page does not exist or has moved. Go to the{" "}
          <Link href="/docs">docs index</Link>, pick a page in the sidebar, or press{" "}
          <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> on Mac) to search.
        </p>
        <p>
          Starting out? <Link href="/docs/installation">Install</Link>, then{" "}
          <Link href="/docs/data-table">render your first table</Link>.
        </p>
      </DocsBody>
    </DocsPage>
  );
}
