import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OldInstallHashes } from "./old-install-hashes";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

afterEach(() => {
  replace.mockClear();
  window.location.hash = "";
});

describe("OldInstallHashes", () => {
  it.each([
    ["updating", "/docs/installation/updating"],
    ["use-the-cli-from-a-clone", "/docs/installation/cli"],
    ["the-shadcn-registry", "/docs/installation/registry"],
    ["manual-copy", "/docs/installation/manual"],
    ["copy-the-source", "/docs/installation/manual#copy-the-source"],
    ["which-base-do-you-have", "/docs/installation#check-your-base"],
  ])("sends the old #%s link to %s", (hash, target) => {
    window.location.hash = hash;
    render(<OldInstallHashes />);
    expect(replace).toHaveBeenCalledWith(target);
  });

  it("leaves a current anchor alone", () => {
    window.location.hash = "check-aliaseslib";
    render(<OldInstallHashes />);
    expect(replace).not.toHaveBeenCalled();
  });
});
