"use client";

import { Input } from "@repo/ui-aria/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui-aria/components/select";
import type { CellEditorProps } from "../data-grid-view";

// The editor fills the cell: no border of its own, the cell's ring shows it is active.
const FILL = "h-full rounded-none border-0 bg-background px-2 text-sm shadow-none focus-visible:ring-0 dark:bg-background";
const INVALID = "aria-invalid:ring-2 aria-invalid:ring-inset aria-invalid:ring-destructive";

/** Text, number and date: an `Input`. Select: a `Select` that opens at once; closing it without a choice cancels. */
export function CellEditor({ editor, draft, options, label, invalid, onChange, onCommit, onCancel }: CellEditorProps) {
  if (editor === "select") {
    return (
      <Select
        aria-label={label}
        defaultOpen
        value={draft || null}
        className="h-full w-full"
        onChange={(value) => {
          onChange(value == null ? "" : String(value));
          onCommit();
        }}
        onOpenChange={(open) => !open && onCancel()}
      >
        <SelectTrigger className={`${FILL} data-[size=default]:h-full`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} id={option.value} textValue={option.label}>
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
