"use client";

import { useState } from "react";
import { Button } from "@repo/ui-aria/components/button";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@repo/ui-aria/components/context-menu";
import { Menu, Popover } from "react-aria-components";
import { ArrowDownToLine, ArrowUpToLine, ClipboardPaste, Copy, Eraser, Trash2 } from "lucide-react";
import type { DataGridContextMenuProps } from "../data-grid-view";

/**
 * Copy, paste, clear, insert and delete row. It opens on a `contextmenu` event from a cell (right click, Shift+F10).
 * React Aria's trigger needs a pressable element: an invisible button is the anchor, and the popover is placed at the
 * pointer through `getTargetRect` (viewport coordinates, so a transformed ancestor cannot shift it).
 * shadcn's `ContextMenu` does not expose `getTargetRect` or `restoreFocus`, so the popover is react-aria-components'
 * own, with shadcn's classes; the items, separator and shortcut are shadcn's.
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
          {/* MenuTrigger names the menu after its trigger (`aria-labelledby`), so the hidden trigger carries the name. */}
          <Button
            aria-label="Cell actions"
            excludeFromTabOrder
            // eslint-disable-next-line shadcn/no-inline-styles -- Inline style beats the Button's own size, padding and border classes, so the anchor stays zero-size.
            style={{ position: "fixed", width: 0, height: 0, padding: 0, border: 0, opacity: 0, pointerEvents: "none" }}
          />
        </span>
        {/* No `w-(--trigger-width)`: the popover would be as wide as its zero-size anchor, and "Insert row above" wrapped. */}
        <Popover
          data-slot="context-menu-content"
          placement="bottom start"
          offset={4}
          getTargetRect={() => (at ? new DOMRect(at.x, at.y, 0, 0) : null)}
          restoreFocus={() => menu.focusActive() ?? null}
          className="z-50 min-w-36 origin-(--trigger-anchor-point) overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:overflow-hidden data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2 **:data-[slot$=-item]:data-focused:bg-foreground/10"
        >
          <Menu aria-label="Cell actions" className="max-h-[inherit] overflow-x-hidden overflow-y-auto outline-hidden">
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
          </Menu>
        </Popover>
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
