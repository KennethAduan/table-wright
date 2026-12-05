"use client";

/*
 * Adapted from the search dialog of Fumadocs (https://github.com/fuma-nama/fumadocs), MIT License.
 * Copyright (c) 2023 Fuma. The full permission notice is in THIRD_PARTY_LICENSES.md at the repository root.
 */

import Link from "next/link";
import { useDocsSearch } from "fumadocs-core/search/client";
import { fetchClient } from "fumadocs-core/search/client/fetch";
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  useSearch,
} from "fumadocs-ui/components/dialog/search";
import type { SharedProps } from "fumadocs-ui/contexts/search";

const suggestions: [string, string][] = [
  ["Installation", "/docs/installation"],
  ["Data Table", "/docs/data-table"],
  ["Data fetching", "/docs/data-fetching"],
  ["Core", "/docs/core"],
];

/**
 * Fumadocs' default dialog, with a "no results" state that points somewhere.
 *
 * The state is NOT the list's `Empty` slot: while `SearchDialogList` is mounted its Enter handler calls
 * `preventDefault()`, which cancels Enter on any link inside it. So with no results the list is unmounted
 * and the links live here, where Tab + Enter works.
 */
function NoResults() {
  const { onOpenChange } = useSearch();
  return (
    <div role="status" className="px-4 py-8 text-center text-sm text-fd-muted-foreground">
      <p>No page has all of those words. Try fewer words, such as “sort”, “filter” or “url”, or open a page:</p>
      <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1">
        {suggestions.map(([name, href]) => (
          <Link
            key={href}
            href={href}
            onClick={() => onOpenChange(false)}
            className="font-medium text-fd-foreground underline underline-offset-4"
          >
            {name}
          </Link>
        ))}
      </p>
    </div>
  );
}

export function SearchBody() {
  const { search, data } = useSearch();
  if (search.trim() && data?.items.length === 0) return <NoResults />;
  return (
    <SearchDialogList
      defaultItems={suggestions.map(([name, url]) => ({
        type: "page",
        id: url,
        content: name,
        url,
      }))}
    />
  );
}

export default function TablewrightSearchDialog(props: SharedProps) {
  const search = useDocsSearch({ client: fetchClient({}) });
  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchBody />
      </SearchDialogContent>
    </SearchDialog>
  );
}
