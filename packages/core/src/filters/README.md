# filters

Filter model and client-side evaluation. In server mode the model is sent to the backend as-is (see `url/toQuery`).

## Public API

- `FilterOperator`, `FILTER_OPERATORS`, `FilterRule`, `FilterModel` (`types.ts`)
- `operatorsFor(kind)`: operators a column kind supports (`operators.ts`)
- `evaluate(row, model, getValue)`: does the row match? (`evaluate.ts`)
- Internal, not exported from the package: `isValidOperand(operator, value)` checks the value has the shape the operator needs. `url/parse` uses it too (`operand.ts`)

Rules:

- No rules matches every row. `join` is `"and"` (every rule) or `"or"` (any rule).
- Value shapes: `contains` / `notContains` a string; `in` / `notIn` an array; `between` a 2-item array `[low, high]`, inclusive; `isEmpty` / `isNotEmpty` ignore `value`; the rest a string, number or boolean (or `Date`). A rule with the wrong shape never matches (`evaluate` returns false instead of throwing) and `url/parse` drops it.
- Empty means `null`, `undefined`, `""` or `[]`.
- `NaN`, `Infinity` and invalid `Date` operands are rejected, inside arrays too (holes count as invalid). `contains` only matches string and number cells. `NaN` and invalid `Date` row values act like missing values: they fail `eq`, `lt`, `between` and `in`, so they pass `neq` and `notIn`.
- Comparisons (`lt`..`between`) never match null, NaN or values of different types.
- Date columns: `getValue` must return a `Date`. When the row value is a `Date`, every operand is converted with `new Date(x)` and compared by `getTime()`, so ISO strings and `Date`s both work as operands. An invalid date operand makes the rule return false. A string row value is compared as a plain string, not as a date.
- `contains` ignores case.
- Rule values must be JSON-safe if they go in the URL: use ISO strings for dates.

## Example

```ts
import { evaluate } from "./filters/evaluate";
import type { FilterModel } from "./filters/types";

const model: FilterModel = {
  join: "and",
  rules: [{ id: "1", column: "age", operator: "between", value: [18, 65] }],
};
const rows = people.filter((p) => evaluate(p, model, (row, col) => row[col]));
```
