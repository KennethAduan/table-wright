import type { DataTableColumnDef } from "@/components/tablewright/data-table/use-data-table";
import { PRIORITIES, STATUSES, makeTasks, type Task } from "./tasks";

/** Seeded, so server and client render the same rows. */
export const tasks = makeTasks(50);

/** "in-progress" becomes "In progress": what the filters and the cells show instead of the stored value. */
const humanize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replace("-", " ");

const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: humanize(value) }));

/** The same columns for every base: only the select column and the sort header come from the base's own files. */
export function makeColumns(
  selectColumn: () => DataTableColumnDef<Task>,
  header: (title: string) => DataTableColumnDef<Task>["header"],
): DataTableColumnDef<Task>[] {
  return [
    selectColumn(),
    { accessorKey: "id", header: header("ID"), meta: { kind: "text", label: "ID" } },
    { accessorKey: "title", header: header("Title"), meta: { kind: "text", label: "Title" } },
    { accessorKey: "status", header: header("Status"), cell: ({ row }) => humanize(row.original.status), meta: { kind: "enum", label: "Status", options: options(STATUSES) } },
    { accessorKey: "priority", header: header("Priority"), cell: ({ row }) => humanize(row.original.priority), meta: { kind: "enum", label: "Priority", options: options(PRIORITIES) } },
    {
      accessorKey: "createdAt",
      header: header("Created"),
      cell: ({ row }) => row.original.createdAt.toISOString().slice(0, 10),
      meta: { kind: "date", label: "Created" },
    },
    {
      accessorKey: "estimatedHours",
      header: header("Hours"),
      cell: ({ row }) => `${row.original.estimatedHours} h`,
      meta: { kind: "number", label: "Hours", unit: "h" },
    },
  ];
}
