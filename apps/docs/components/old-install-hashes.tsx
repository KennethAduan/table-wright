"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const MANUAL = "/docs/installation/manual";

/** Headings that used to live on /docs/installation, so an old link such as `#updating` still lands. */
const MOVED: Record<string, string> = {
  "which-base-do-you-have": "/docs/installation#check-your-base",
  "copy-the-files-yourself": MANUAL,
  "manual-copy": MANUAL,
  "install-the-dependencies": `${MANUAL}#install-the-dependencies`,
  "add-the-shadcn-components-your-base-needs": `${MANUAL}#add-the-shadcn-components-your-base-needs`,
  "copy-the-source": `${MANUAL}#copy-the-source`,
  "rewrite-the-imports": `${MANUAL}#rewrite-the-imports`,
  "the-cli": "/docs/installation/cli",
  "use-the-cli-from-a-clone": "/docs/installation/cli",
  updating: "/docs/installation/updating",
  "the-shadcn-registry": "/docs/installation/registry",
};

/** Renders nothing. A URL fragment never reaches the server, so the redirect has to run in the browser. */
export function OldInstallHashes() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const target = MOVED[decodeURIComponent(window.location.hash.slice(1))];
      if (target) router.replace(target);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [router]);
  return null;
}
