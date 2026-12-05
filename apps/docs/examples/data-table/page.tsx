import { Suspense } from "react";
import { TasksTable } from "@/components/tasks-table";

// nuqs reads the URL on the client, so the table needs a Suspense boundary.
export default function TasksPage() {
  return (
    <main className="p-6">
      <Suspense fallback={<p>Loading tasks…</p>}>
        <TasksTable />
      </Suspense>
    </main>
  );
}
