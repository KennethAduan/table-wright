// Copied into each fixture as `src/demo.tsx` by install.ts. Imports the installed paths, as a user's page does.
import { useQueryState } from "nuqs";
import { DataGrid } from "@/components/tablewright/data-grid/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@/components/tablewright/data-grid/use-data-grid";
import { DataTable } from "@/components/tablewright/data-table/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/data-table-pagination";
import { useDataTable, type DataTableColumnDef } from "@/components/tablewright/data-table/use-data-table";

interface Task {
  id: string;
  title: string;
  status: string;
}

// Module scope: TanStack needs stable `data` and `columns`.
const tasks: Task[] = [
  { id: "1", title: "Fix login form", status: "todo" },
  { id: "2", title: "Write release notes", status: "done" },
  { id: "3", title: "Review the sort header", status: "in-progress" },
];

const columns: DataTableColumnDef<Task>[] = [
  { accessorKey: "title", header: ({ column }) => <DataTableColumnHeader column={column} title="Title" /> },
  { accessorKey: "status", header: ({ column }) => <DataTableColumnHeader column={column} title="Status" /> },
];

function TasksTable() {
  const { table } = useDataTable({ data: tasks, columns, mode: "client", getRowId: (task) => task.id });
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  );
}

interface Person {
  id: string;
  name: string;
}

const people: Person[] = Array.from({ length: 20 }, (_, i) => ({ id: String(i), name: `Person ${i}` }));
const peopleColumns: DataGridColumnDef<Person>[] = [{ accessorKey: "name", header: "Name", meta: { editor: "text" } }];

function People() {
  const grid = useDataGrid({ data: people, columns: peopleColumns, getRowId: (person) => person.id, onCellsEdit: () => {} });
  return <DataGrid grid={grid} label="People" />;
}

// A real history entry (nuqs replaces by default), for the back-button test.
function PushSort() {
  const [, setSort] = useQueryState("sort", { history: "push" });
  return (
    <button type="button" onClick={() => void setSort("title.desc")}>
      Push sort
    </button>
  );
}

export function Demo() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <PushSort />
      <TasksTable />
      <People />
    </main>
  );
}
