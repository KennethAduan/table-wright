// app/api/tasks/route.ts
import { parse, toQuery } from "@/lib/tablewright";
import { queryTasks } from "@/lib/tasks";

export async function GET(request: Request) {
  // The client sends the same keys as the page URL, so the server parses them with the same core code.
  // A repeated key (?page=1&page=2) keeps its first value, like core `parse` and the page URL.
  const params: Record<string, string> = {};
  for (const [key, value] of new URL(request.url).searchParams) params[key] ??= value;
  const state = parse(params);
  const { rows, total } = await queryTasks(toQuery(state));
  return Response.json({
    rows,
    pageCount: Math.max(1, Math.ceil(total / state.perPage)),
  });
}
