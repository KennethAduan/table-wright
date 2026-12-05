import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

export const { GET } = createFromSource(source, {
  search: {
    // Every word of the query must match (the default, 1, returns any page that has one of the words, so
    // "aria sort" listed everything about sorting). When no page has all the words, it still falls back to partial matches.
    threshold: 0,
  },
});
