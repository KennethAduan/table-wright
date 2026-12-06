"use client";

import { Input } from "@repo/ui-base/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui-base/components/select";
import type { CellEditorProps } from "../data-grid-view";

// The editor fills the cell: no border of its own, the cell's ring shows it is active.
const FILL = "h-full rounded-none border-0 bg-background px-2 text-sm shadow-none focus-visible:ring-0 dark:bg-background";
const INVALID = "aria-invalid:ring-2 aria-invalid:ring-inset aria-invalid:ring-destructive";

/** Text, number and date: an `Input`. Select: a `Select` that opens at once; closing it without a choice cancels. */
export function CellEditor({ editor, draft, options, label, invalid, onChange, onCommit, onCancel }: CellEditorProps) {
  if (editor === "select") {
    return (
      <Select
        defaultOpen
        value={draft || null}
        items={options}
        onValueChange={(value) => {
          onChange(value ?? "");
          onCommit();
        }}
        onOpenChange={(open) => !open && onCancel()}
      >
        <SelectTrigger aria-label={label} className={`${FILL} w-full data-[size=default]:h-full`}>
          <SelectValue />
        </SelectTrigger>
        {/* The grid puts focus back on the active cell, which is not always the one the list opened from (Tab). */}
        <SelectContent finalFocus={false}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return (
    <Input
      autoFocus
      aria-label={label}
      aria-invalid={invalid || undefined}
      type={editor === "date" ? "date" : "text"}
      inputMode={editor === "number" ? "decimal" : undefined}
      value={draft}
      onChange={(e) => onChange(e.target.value)}
      className={`${FILL} ${INVALID}`}
    />
  );
}
