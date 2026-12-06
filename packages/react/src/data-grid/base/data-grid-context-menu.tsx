"use client";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@repo/ui-base/components/context-menu";
import { ArrowDownToLine, ArrowUpToLine, ClipboardPaste, Copy, Eraser, Trash2 } from "lucide-react";
import type { DataGridContextMenuProps } from "../data-grid-view";

/** Copy, paste, clear, insert and delete row. It opens on a `contextmenu` event from a cell (right click, Shift+F10). */
export function DataGridContextMenu({ menu, children }: DataGridContextMenuProps) {
  const { mod } = menu;
  return (
    // A long press opens the menu from Base UI's touch handlers, past the grid's right-click handler:
    // select the pressed cell here, and do not open on anything that is no cell.
    <ContextMenu onOpenChange={(open, details) => open && !menu.target(details.event.target) && details.cancel()}>
      {/* `contents`: no box of its own. */}
      <ContextMenuTrigger className="contents">{children}</ContextMenuTrigger>
      <ContextMenuContent
        aria-label="Cell actions"
        finalFocus={() => menu.focusActive()}
      >
        <ContextMenuItem onClick={menu.copy}>
          <Copy aria-hidden />
          Copy
          <ContextMenuShortcut>{mod}C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!menu.canPaste} onClick={menu.paste}>
          <ClipboardPaste aria-hidden />
          Paste
          <ContextMenuShortcut>{mod}V</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!menu.canClear} onClick={menu.clear}>
          <Eraser aria-hidden />
          Clear
          <ContextMenuShortcut>Del</ContextMenuShortcut>
        </ContextMenuItem>
        {(menu.canInsert || menu.canDelete) && <ContextMenuSeparator />}
        {menu.canInsert && (
          <>
            <ContextMenuItem onClick={() => menu.insert(0)}>
              <ArrowUpToLine aria-hidden />
              Insert row above
            </ContextMenuItem>
            <ContextMenuItem onClick={() => menu.insert(1)}>
              <ArrowDownToLine aria-hidden />
              Insert row below
            </ContextMenuItem>
          </>
        )}
        {menu.canDelete && (
          <ContextMenuItem variant="destructive" onClick={menu.deleteRows}>
            <Trash2 aria-hidden />
            {menu.rowCount > 1 ? `Delete ${menu.rowCount} rows` : "Delete row"}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
