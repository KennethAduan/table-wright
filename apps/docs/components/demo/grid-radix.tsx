"use client";

import { DataGrid } from "@/components/tablewright/data-grid/radix/data-grid";
import { GridBody } from "./grid-body";

export default function GridPanel() {
  return <GridBody Grid={DataGrid} />;
}
