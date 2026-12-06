"use client";

import { useRef, useState } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@repo/ui-radix/components/context-menu";
import { ArrowDownToLine, ArrowUpToLine, ClipboardPaste, Copy, Eraser, Trash2 } from "lucide-react";
import type { DataGridContextMenuProps } from "../data-grid-view";

/** Copy, paste, clear, insert and delete row. It opens on a `contextmenu` event from a cell (right click, Shift+F10). */
export function DataGridContextMenu({ menu, children }: DataGridContextMenuProps) {
  const { mod } = menu;
  const [open, setOpen] = useState(false);
  // Radix opens on a long press (touch or pen) from its own pointer handlers, past the grid's right-click handler.
  // Remember where the press started: opening selects that cell, and does not happen on anything that is no cell.
  // A `contextmenu` event (right click, keyboard) opens on its own target, so it clears the press.
  const pressed = useRef<EventTarget | null>(null);
  return (
    <ContextMenu
      open={open}
      onOpenChange={(next) => {
        const target = pressed.current;
        pressed.current = null;
        setOpen(next && (!target || menu.target(target)));
      }}
    >
      {/* `contents`: no box of its own. */}
      <ContextMenuTrigger
        className="contents"
        onContextMenu={() => void (pressed.current = null)}
        onPointerDown={(e) => void (pressed.current = e.pointerType === "mouse" ? null : e.target)}
        onPointerUp={() => void (pressed.current = null)}
        onPointerCancel={() => void (pressed.current = null)}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        aria-label="Cell actions"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          menu.focusActive();
        }}
      >
        <ContextMenuItem onSelect={menu.copy}>
          <Copy aria-hidden />
          Copy
          <ContextMenuShortcut>{mod}C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!menu.canPaste} onSelect={menu.paste}>
          <ClipboardPaste aria-hidden />
          Paste
          <ContextMenuShortcut>{mod}V</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!menu.canClear} onSelect={menu.clear}>
          <Eraser aria-hidden />
          Clear
          <ContextMenuShortcut>Del</ContextMenuShortcut>
        </ContextMenuItem>
        {(menu.canInsert || menu.canDelete) && <ContextMenuSeparator />}
        {menu.canInsert && (
          <>
            <ContextMenuItem onSelect={() => menu.insert(0)}>
              <ArrowUpToLine aria-hidden />
              Insert row above
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => menu.insert(1)}>
              <ArrowDownToLine aria-hidden />
              Insert row below
            </ContextMenuItem>
          </>
        )}
        {/* Classes, not `variant`: a legacy shadcn context menu (new-york, default) has no `variant` prop. */}
        {menu.canDelete && (
          <ContextMenuItem
            className="text-destructive focus:bg-destructive/10 focus:text-destructive dark:focus:bg-destructive/20 *:[svg]:text-destructive"
            onSelect={menu.deleteRows}
          >
            <Trash2 aria-hidden />
            {menu.rowCount > 1 ? `Delete ${menu.rowCount} rows` : "Delete row"}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
