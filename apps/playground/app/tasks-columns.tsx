import type { DataTableColumnDef } from "@tablewright/react/data-table/use-data-table";
import { PRIORITIES, STATUSES, makeTasks, type Task } from "./tasks";

export const tasks = makeTasks(200);

const options = (values: readonly string[]) =>
  values.map((value) => ({
    value,
    label: value.charAt(0).toUpperCase() + value.slice(1).replace("-", " "),
  }));

/** The same columns for every base: only the select column and the sort header come from the base's own files. */
export function makeColumns(
  selectColumn: () => DataTableColumnDef<Task>,
  header: (title: string) => DataTableColumnDef<Task>["header"],
): DataTableColumnDef<Task>[] {
  return [
    selectColumn(),
    { accessorKey: "id", header: header("ID"), meta: { kind: "text", label: "ID" } },
    { accessorKey: "title", header: header("Title"), meta: { kind: "text", label: "Title" } },
    { accessorKey: "status", header: header("Status"), meta: { kind: "enum", label: "Status", options: options(STATUSES) } },
    { accessorKey: "priority", header: header("Priority"), meta: { kind: "enum", label: "Priority", options: options(PRIORITIES) } },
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
