import { Badge } from "@repo/ui-base/components/badge";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleX,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { DataTableColumnDef } from "@/components/tablewright/data-table/use-data-table";
import { PRIORITIES, STATUSES, makeTasks, type Task } from "./tasks";

/** Seeded, so server and client render the same rows. */
export const tasks = makeTasks(50);

/** "in-progress" becomes "In progress": what the filters and the cells show instead of the stored value. */
const humanize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replace("-", " ");

/**
 * The names `meta.options[].icon` uses, and the icons they stand for. The toolbar gets this map as `optionIcons`
 * (filter options show the same icon as the cell), so the column meta stays plain data.
 */
export const OPTION_ICONS = {
  "circle-dashed": CircleDashed,
  circle: Circle,
  timer: Timer,
  "circle-check": CircleCheck,
  "circle-x": CircleX,
  "arrow-down": ArrowDown,
  "arrow-right": ArrowRight,
  "arrow-up": ArrowUp,
} satisfies Record<string, LucideIcon>;

type IconName = keyof typeof OPTION_ICONS;

// Meaning is in the icon shape and the label; the tint only helps. Shadcn tokens only, so a user's theme still applies.
// Quiet text is `text-foreground/70`, not `text-muted-foreground`: that one is under 4.5:1 on a selected row's tint.
const STATUS: Record<Task["status"], { icon: IconName; className?: string; variant: "outline" | "secondary" }> = {
  backlog: { icon: "circle-dashed", variant: "outline", className: "text-foreground/70" },
  todo: { icon: "circle", variant: "outline" },
  "in-progress": { icon: "timer", variant: "secondary" },
  done: { icon: "circle-check", variant: "secondary", className: "bg-primary/10 text-primary" },
  canceled: { icon: "circle-x", variant: "outline", className: "text-foreground/70" },
};
const PRIORITY: Record<Task["priority"], { icon: IconName; variant: "outline" | "secondary"; className?: string }> = {
  low: { icon: "arrow-down", variant: "outline", className: "text-foreground/70" },
  medium: { icon: "arrow-right", variant: "outline" },
  high: { icon: "arrow-up", variant: "secondary" },
};

// 14px like the cell text (the badge default is 12px), one text line high. `flex` (not inline-flex) so the baseline gap does not make the row 4px taller.
const BADGE = "flex h-5 py-0 text-sm [&>svg]:size-3.5!";

function LabelBadge({ value, look }: { value: string; look: { icon: IconName; variant: "outline" | "secondary"; className?: string } }) {
  const Icon = OPTION_ICONS[look.icon];
  return (
    // eslint-disable-next-line shadcn/require-static-classes -- `look.className` comes from the STATUS and PRIORITY tables above.
    <Badge variant={look.variant} className={`${BADGE} ${look.className ?? ""}`}>
      <Icon aria-hidden />
      {humanize(value)}
    </Badge>
  );
}

export const StatusBadge = ({ status }: { status: Task["status"] }) => <LabelBadge value={status} look={STATUS[status]} />;
export const PriorityBadge = ({ priority }: { priority: Task["priority"] }) => (
  <LabelBadge value={priority} look={PRIORITY[priority]} />
);

const options = (values: readonly string[], look: Record<string, { icon: IconName }>) =>
  values.map((value) => ({ value, label: humanize(value), icon: look[value]!.icon }));

// UTC, like the filters' day ranges, so server and client print the same day.
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/** The same columns for every base: only the select column and the sort header come from the base's own files. */
export function makeColumns(
  selectColumn: () => DataTableColumnDef<Task>,
  header: (title: string, align?: "end") => DataTableColumnDef<Task>["header"],
): DataTableColumnDef<Task>[] {
  return [
    selectColumn(),
    {
      accessorKey: "id",
      header: header("ID"),
      cell: ({ row }) => <span className="font-mono text-foreground/70">{row.original.id}</span>,
      meta: { kind: "text", label: "ID" },
    },
    {
      accessorKey: "title",
      header: header("Title"),
      cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
      meta: { kind: "text", label: "Title" },
    },
    {
      accessorKey: "status",
      header: header("Status"),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
      meta: { kind: "enum", label: "Status", options: options(STATUSES, STATUS) },
    },
    {
      accessorKey: "priority",
      header: header("Priority"),
      cell: ({ row }) => <PriorityBadge priority={row.original.priority} />,
      meta: { kind: "enum", label: "Priority", options: options(PRIORITIES, PRIORITY) },
    },
    {
      accessorKey: "createdAt",
      header: header("Created"),
      cell: ({ row }) => (
        <time dateTime={row.original.createdAt.toISOString()} className="text-foreground/70 tabular-nums">
          {day.format(row.original.createdAt)}
        </time>
      ),
      meta: { kind: "date", label: "Created" },
    },
    {
      accessorKey: "estimatedHours",
      header: header("Hours", "end"),
      cell: ({ row }) => <div className="text-right tabular-nums">{row.original.estimatedHours} h</div>,
      meta: { kind: "number", label: "Hours", unit: "h" },
    },
  ];
}
