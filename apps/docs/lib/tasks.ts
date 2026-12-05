import { evaluate, sortRows, type TableQuery } from "@/lib/tablewright";
import { makeTasks, type Task } from "@/components/demo/tasks";

export type { Task };

const all = makeTasks(200);
const get = (task: Task, column: string) => task[column as keyof Task];

/** Stand-in for your database: applies a core `TableQuery` to in-memory rows. */
export async function queryTasks(
  query: TableQuery,
): Promise<{ rows: Task[]; total: number }> {
  const filtered = all.filter((task) => evaluate(task, query.where, get));
  const sorted = sortRows(
    filtered,
    query.orderBy.map((o) => ({ id: o.column, desc: o.direction === "desc" })),
    get,
  );
  return {
    rows: sorted.slice(query.offset, query.offset + query.limit),
    total: sorted.length,
  };
}
