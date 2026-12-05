import Link from "next/link";
import { githubUrl } from "@/lib/shared";

export function Footer() {
  return (
    <footer className="mt-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-semibold">Tablewright</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Pre-release: APIs can still change. Released under the MIT License.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/docs" className="py-2 underline-offset-4 hover:underline">
            Docs
          </Link>
          <Link href="/docs/installation" className="py-2 underline-offset-4 hover:underline">
            Installation
          </Link>
          <a
            href={githubUrl}
            className="py-2 underline-offset-4 hover:underline"
          >
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
