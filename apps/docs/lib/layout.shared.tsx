import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { Table2 } from "lucide-react";
import { appName, githubUrl } from "./shared";

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
          <Table2 className="size-5" aria-hidden />
          {appName}
        </span>
      ),
    },
    githubUrl,
  };
}
