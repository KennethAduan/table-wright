// app/tasks/page.tsx
import { redirect } from "next/navigation";
import { parse, serialize, toQuery } from "@/lib/tablewright";
import { queryTasks } from "@/lib/tasks";
import { TasksTable } from "./tasks-table";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // `parse` never throws: bad values fall back to defaults, bad rules are dropped.
  const state = parse(await searchParams);
  const { rows, total } = await queryTasks(toQuery(state));
  const pageCount = Math.max(1, Math.ceil(total / state.perPage));

  // In server mode the hook trusts the URL, so the server clamps the page.
  if (state.page > pageCount) {
    redirect(`/tasks?${new URLSearchParams(serialize({ ...state, page: pageCount }))}`);
  }
  return <TasksTable data={rows} pageCount={pageCount} />;
}
