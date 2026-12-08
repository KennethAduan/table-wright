import type { FilterFn, Row } from "@tanstack/react-table";
import type { FilterModel } from "@tablewright/core";
import { filterByModel } from "./filter-rows";
import type { DataTableFeatures } from "./use-data-table";

interface Person {
  name: string;
}
const row = null as unknown as Row<DataTableFeatures, Person>;
const model: FilterModel = { join: "and", rules: [] };

describe("filterByModel", () => {
  it("keeps TanStack FilterFn's signature: generic row, optional fourth `addMeta`", () => {
    expectTypeOf(filterByModel<Person>).toBeCallableWith(row, "name", model);
    expectTypeOf(filterByModel<Person>).toBeCallableWith(row, "name", model, () => {});
    expectTypeOf(filterByModel<Person>).toExtend<FilterFn<DataTableFeatures, Person>>();
  });
});
