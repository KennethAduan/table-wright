"use client";

import { DataTableActionBar } from "@tablewright/react/data-table/aria/data-table-action-bar";
import { selectedPageRows } from "@tablewright/react/data-table/selection";
import type { DataTableInstance } from "@tablewright/react/data-table/use-data-table";
import { Button } from "@repo/ui-aria/components/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui-aria/components/dialog";
import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Task } from "../tasks";

interface TaskActionsProps {
  table: DataTableInstance<Task>;
  onMarkDone: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
}

/** Bulk actions for the demo. They act on the rows the bar counted: the selected rows on this page. */
export function TaskActions({ table, onMarkDone, onDelete }: TaskActionsProps) {
  // The ids the open Delete dialog was opened for; undefined while it is closed.
  const [pending, setPending] = useState<string[]>();
  const ids = selectedPageRows(table).map((row) => row.original.id);
  // If the selection on the page changes while the dialog is open (browser back), close it instead of deleting other rows.
  if (pending && pending.join() !== ids.join()) setPending(undefined);
  const target = pending ?? ids;
  return (
    <DataTableActionBar table={table}>
      <Button type="button" variant="outline" size="sm" onPress={() => onMarkDone(ids)}>
        <Check aria-hidden />
        Mark done
      </Button>
      <Button type="button" variant="outline" className="text-destructive" size="sm" onPress={() => setPending(ids)}>
        <Trash2 aria-hidden />
        Delete
      </Button>
      <Dialog isOpen={!!pending} onOpenChange={(open) => !open && setPending(undefined)} showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete {target.length} {target.length === 1 ? "task" : "tasks"}?</DialogTitle>
            <DialogDescription>
              This removes them from the demo list. Reload the page to get them back.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose>Cancel</DialogClose>
            <Button
              type="button"
              variant="outline" className="text-destructive"
              onPress={() => {
                setPending(undefined);
                onDelete(target);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
      </Dialog>
    </DataTableActionBar>
  );
}
