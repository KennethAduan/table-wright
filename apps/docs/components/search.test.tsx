import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FrameworkProvider } from "fumadocs-core/framework";
import {
  SearchDialog,
  SearchDialogContent,
} from "fumadocs-ui/components/dialog/search";
import { SearchBody } from "./search";

function renderDialog(search: string, items: unknown[]) {
  render(
    <FrameworkProvider
      usePathname={() => "/"}
      useParams={() => ({})}
      useRouter={() => ({ push() {}, refresh() {} })}
    >
      <SearchDialog
        open
        dialogHandle={undefined as never} // optional at runtime, required by the type
        onOpenChange={() => {}}
        search={search}
        onSearchChange={() => {}}
        data={{ items, query: search } as never}
      >
        <SearchDialogContent>
          <SearchBody />
        </SearchDialogContent>
      </SearchDialog>
    </FrameworkProvider>,
  );
}

describe("search empty state", () => {
  it("keeps the recovery links activatable with Enter (the results list is not mounted)", () => {
    renderDialog("zzz", []);
    const link = screen.getByRole("link", { name: "Installation" });
    // fireEvent returns false when a handler called preventDefault(): the browser would not follow the link.
    expect(fireEvent.keyDown(link, { key: "Enter" })).toBe(true);
    expect(document.getElementById("fd-search-list")).toBeNull();
  });

  it("shows the suggestions as a list when nothing is typed", () => {
    renderDialog("", []);
    expect(document.getElementById("fd-search-list")).not.toBeNull();
  });
});
