"use client";

import { useState } from "react";
import { Button } from "@repo/ui-aria/components/button";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@repo/ui-aria/components/context-menu";
import { ArrowDownToLine, ArrowUpToLine, ClipboardPaste, Copy, Eraser, Trash2 } from "lucide-react";
import type { DataGridContextMenuProps } from "../data-grid-view";

/**
 * Copy, paste, clear, insert and delete row. It opens on a `contextmenu` event from a cell (right click, Shift+F10).
 * React Aria's trigger needs a pressable element: an invisible button is the anchor, and the popover is placed at the
 * pointer through `getTargetRect` (viewport coordinates, so a transformed ancestor cannot shift it).
 */
export function DataGridContextMenu({ menu, children }: DataGridContextMenuProps) {
  const { mod } = menu;
  const deleteLabel = menu.rowCount > 1 ? `Delete ${menu.rowCount} rows` : "Delete row";
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <ContextMenuTrigger
        isOpen={at !== null}
        onOpenChange={(open) => {
          if (open) return;
          setAt(null);
          menu.focusActive();
        }}
      >
        {/* React Aria's Button drops `aria-hidden`, so the wrapper hides it from assistive tech (and from focus). */}
        <span aria-hidden inert className="contents">
          <Button
            excludeFromTabOrder
            style={{ position: "fixed", width: 0, height: 0, padding: 0, border: 0, opacity: 0, pointerEvents: "none" }}
          />
        </span>
        {/* `w-auto`: the popover is as wide as its zero-size anchor by default, and "Insert row above" wrapped. */}
        <ContextMenu
          aria-label="Cell actions"
          className="w-auto"
          getTargetRect={() => (at ? new DOMRect(at.x, at.y, 0, 0) : null)}
          restoreFocus={() => menu.focusActive() ?? null}
        >
          <ContextMenuItem textValue="Copy" onAction={menu.copy}>
            <Copy aria-hidden />
            Copy
            <ContextMenuShortcut>{mod}C</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem textValue="Paste" isDisabled={!menu.canPaste} onAction={menu.paste}>
            <ClipboardPaste aria-hidden />
            Paste
            <ContextMenuShortcut>{mod}V</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem textValue="Clear" isDisabled={!menu.canClear} onAction={menu.clear}>
            <Eraser aria-hidden />
            Clear
            <ContextMenuShortcut>Del</ContextMenuShortcut>
          </ContextMenuItem>
          {(menu.canInsert || menu.canDelete) && <ContextMenuSeparator />}
          {menu.canInsert && (
            <>
              <ContextMenuItem textValue="Insert row above" onAction={() => menu.insert(0)}>
                <ArrowUpToLine aria-hidden />
                Insert row above
              </ContextMenuItem>
              <ContextMenuItem textValue="Insert row below" onAction={() => menu.insert(1)}>
                <ArrowDownToLine aria-hidden />
                Insert row below
              </ContextMenuItem>
            </>
          )}
          {menu.canDelete && (
            <ContextMenuItem variant="destructive" textValue={deleteLabel} onAction={menu.deleteRows}>
              <Trash2 aria-hidden />
              {deleteLabel}
            </ContextMenuItem>
          )}
        </ContextMenu>
      </ContextMenuTrigger>
      {/* `contents`: no box of its own. */}
      <div
        className="contents"
        onContextMenu={(e) => {
          e.preventDefault();
          setAt({ x: e.clientX, y: e.clientY });
        }}
      >
        {children}
      </div>
    </>
  );
}
