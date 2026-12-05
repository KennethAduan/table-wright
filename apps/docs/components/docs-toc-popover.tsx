"use client";

import { useItems } from "fumadocs-ui/components/toc";
import { useTreePath } from "fumadocs-ui/contexts/tree";
import { TOCPopover } from "fumadocs-ui/layouts/docs/page/slots/toc";
import { isValidElement, type ComponentProps, type ReactNode } from "react";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/**
 * The mobile "On this page" bar. Fumadocs' button takes its name from its contents, so a screen reader heard the
 * progress circle's number ("0.1666 Overview"). This gives it one name that does not change while you scroll and
 * starts with the text shown on the bar (the section in view, else the page name): "Overview, on this page".
 */
export function DocsTocPopover(props: ComponentProps<typeof TOCPopover>) {
  const items = useItems();
  const section = textOf(items.find((item) => item.active)?.original.title).trim();
  const page = useTreePath().at(-1)?.name;
  const shown = [section, textOf(page).trim()].filter(Boolean).join(", ");
  return (
    <TOCPopover
      {...props}
      trigger={{ ...props.trigger, "aria-label": shown ? `${shown}, on this page` : "On this page" }}
    />
  );
}
