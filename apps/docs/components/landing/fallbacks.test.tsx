import { render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { expect, it, vi } from "vitest";
import { InstallCommand, InstallCommandView } from "./install-command";
import { NativeTile, NativeTileView } from "./native-tile";
import { OwnTile, OwnTileView } from "./own-tile";
import { UrlTile, UrlTileView } from "./url-tile";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));

const html = (ui: React.ReactNode) => render(<NuqsTestingAdapter>{ui}</NuqsTestingAdapter>).container.innerHTML;
const trees = { base: ["lib/a.ts", "components/b.tsx"], radix: [], aria: [] };

// The server sends each Suspense fallback; it must be the loaded block in its default state, or the page jumps when the URL is read.
it("each Suspense fallback is the loaded block in its default state", () => {
  expect(html(<InstallCommandView base="base" />)).toBe(html(<InstallCommand />));
  expect(html(<UrlTileView values={{}} />)).toBe(html(<UrlTile />));
  expect(html(<NativeTileView reading={null} />)).toBe(html(<NativeTile />));
  expect(html(<OwnTileView base="base" trees={trees} stamped="x" />)).toBe(html(<OwnTile trees={trees} stamped="x" />));
});
