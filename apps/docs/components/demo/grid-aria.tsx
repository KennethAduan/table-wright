"use client";

import { DataGrid } from "@/components/tablewright/data-grid/aria/data-grid";
import { GridBody } from "./grid-body";

export default function GridPanel() {
  return <GridBody Grid={DataGrid} />;
}
