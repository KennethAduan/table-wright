import { Suspense } from "react";
import { TasksTable } from "./tasks-table";

export default function Page() {
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="mb-4 text-xl font-semibold">Tasks (radix)</h1>
      {/* nuqs reads the URL on the client, so it needs a Suspense boundary. */}
      <Suspense>
        <TasksTable />
      </Suspense>
    </main>
  );
}
