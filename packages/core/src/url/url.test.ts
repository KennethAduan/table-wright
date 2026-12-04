import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FILTER_OPERATORS, type FilterOperator } from "../filters/types";
import { parse } from "./parse";
import { serialize } from "./serialize";
import { MAX_PER_PAGE, type TableUrlState } from "./table-url-state";
import { toQuery } from "./to-query";

const DEFAULTS: TableUrlState = {
  page: 1, perPage: 10, sort: [], filters: { join: "and", rules: [] },
};

describe("serialize", () => {
  it("throws on a comma in a sort id", () => {
    expect(() => serialize({ sort: [{ id: "last,first", desc: false }] })).toThrow(
      "Sort id cannot contain a comma: last,first",
    );
  });

  it("omits defaults", () => {
    expect(serialize(DEFAULTS)).toEqual({});
    expect(serialize({})).toEqual({});
  });

  it("writes page, perPage, sort and join", () => {
    expect(
      serialize({
        page: 2, perPage: 20,
        sort: [{ id: "createdAt", desc: true }, { id: "title", desc: false }],
        filters: { join: "or", rules: [] },
      }),
    ).toEqual({ page: "2", perPage: "20", sort: "createdAt.desc,title.asc", join: "or" });
  });

  it("writes filters as readable JSON", () => {
    const rules = [{ id: "r1", column: "title", operator: "contains", value: "x" } as const];
    const out = serialize({ filters: { join: "and", rules: [...rules] } });
    expect(out.filters).toBe('[{"id":"r1","column":"title","operator":"contains","value":"x"}]');
  });
});

describe("parse", () => {
  it("returns defaults for empty params", () => {
    expect(parse({})).toEqual(DEFAULTS);
  });

  it("falls back to defaults on bad input and never throws", () => {
    const bad = {
      page: "-3", perPage: "abc", sort: ",,.asc,x.up,nodir,a.desc,a.asc",
      filters: "{not json", join: "xor",
    };
    expect(parse(bad)).toEqual({ ...DEFAULTS, sort: [{ id: "a", desc: true }] });
    for (const filters of ["null", "42", '"s"', "[1,null,{}]", '[{"id":1,"column":"a","operator":"eq"}]',
      '[{"id":"a","column":"a","operator":"nope"}]']) {
      expect(parse({ filters }).filters.rules).toEqual([]);
    }
    expect(parse({ page: "0", perPage: "1.5" })).toEqual(DEFAULTS);
    expect(parse({ page: "99999999999999999999" }).page).toBe(1);
  });

  it("keeps valid rules and drops invalid ones", () => {
    const filters = JSON.stringify([
      { id: "a", column: "c", operator: "eq", value: 1 },
      { id: "b", operator: "eq" },
    ]);
    expect(parse({ filters }).filters.rules).toEqual([
      { id: "a", column: "c", operator: "eq", value: 1 },
    ]);
  });

  it("drops rules whose value does not fit the operator", () => {
    const rules: unknown[] = [
      { id: "1", column: "c", operator: "contains", value: { toString: 5 } },
      { id: "2", column: "c", operator: "notIn", value: "open" },
      { id: "3", column: "c", operator: "between", value: [1] },
      { id: "4", column: "c", operator: "eq", value: { a: 1 } },
      { id: "5", column: "c", operator: "isEmpty", value: { any: "thing" } },
      { id: "6", column: "c", operator: "between", value: [1, 2] },
    ];
    expect(parse({ filters: JSON.stringify(rules) }).filters.rules.map((r) => r.id)).toEqual(["5", "6"]);
  });

  it("clamps perPage and keeps the offset a safe integer", () => {
    expect(parse({ perPage: "9007199254740991" }).perPage).toBe(MAX_PER_PAGE);
    expect(parse({ perPage: "99999999999999999999" }).perPage).toBe(MAX_PER_PAGE);
    expect(parse({ perPage: "100" }).perPage).toBe(100);
    expect(parse({ page: "9007199254740991", perPage: "100" }).page).toBe(1);
    expect(parse({ page: "90071992547409", perPage: "100" }).page).toBe(90071992547409);
  });

  it("takes the first item of an array param and ignores non-strings", () => {
    expect(parse({ sort: ["a.asc", "b.desc"] }).sort).toEqual([{ id: "a", desc: false }]);
    expect(parse({ sort: [], page: [] }).sort).toEqual([]);
    const odd = { sort: 5, page: { x: 1 }, join: [null] } as unknown as Record<string, string>;
    expect(parse(odd)).toEqual(DEFAULTS);
  });

  it("matches the documented URL format", () => {
    const filters = '[{"id":"1","column":"title","operator":"contains","value":"a"}]';
    const query =
      `page=2&perPage=20&sort=createdAt.desc,title.asc&filters=${encodeURIComponent(filters)}&join=or`;
    const params = Object.fromEntries(
      query.split("&").map((kv) => [kv.slice(0, kv.indexOf("=")), decodeURIComponent(kv.slice(kv.indexOf("=") + 1))]),
    );
    const state: TableUrlState = {
      page: 2, perPage: 20,
      sort: [{ id: "createdAt", desc: true }, { id: "title", desc: false }],
      filters: { join: "or", rules: [{ id: "1", column: "title", operator: "contains", value: "a" }] },
    };
    expect(parse(params)).toEqual(state);
    expect(serialize(state)).toEqual(params);
  });

  it("keeps dotted column ids in sort", () => {
    expect(parse({ sort: "user.name.desc" }).sort).toEqual([{ id: "user.name", desc: true }]);
  });
});

describe("round trip", () => {
  const id = fc.stringMatching(/^[A-Za-z_][A-Za-z0-9_]{0,8}$/);
  const scalar = fc.oneof(fc.string(), fc.integer(), fc.boolean());
  const valueFor = (op: FilterOperator): fc.Arbitrary<unknown> => {
    switch (op) {
      case "contains":
      case "notContains": return fc.string();
      case "in":
      case "notIn": return fc.array(scalar, { maxLength: 4 });
      case "between": return fc.tuple(scalar, scalar);
      case "isEmpty":
      case "isNotEmpty": return fc.constant(undefined);
      default: return scalar;
    }
  };
  const rule = fc.constantFrom(...FILTER_OPERATORS).chain((operator) =>
    fc.record({ id: fc.string(), column: fc.string(), operator: fc.constant(operator), value: valueFor(operator) }),
  );
  const state: fc.Arbitrary<TableUrlState> = fc.record({
    page: fc.integer({ min: 1, max: 1_000_000 }),
    perPage: fc.integer({ min: 1, max: MAX_PER_PAGE }),
    sort: fc.uniqueArray(fc.record({ id, desc: fc.boolean() }), {
      selector: (s) => s.id, maxLength: 4,
    }),
    filters: fc.record({ join: fc.constantFrom("and", "or"), rules: fc.array(rule, { maxLength: 4 }) }),
  });

  it("parse(serialize(x)) deep-equals x", () => {
    fc.assert(fc.property(state, (s) => {
      expect(parse(serialize(s))).toEqual(s);
    }));
  });
});

describe("toQuery", () => {
  it("maps page and sort to offset, limit and orderBy", () => {
    const state = { ...DEFAULTS, page: 3, perPage: 20, sort: [{ id: "a", desc: true }] };
    expect(toQuery(state)).toEqual({
      offset: 40, limit: 20,
      orderBy: [{ column: "a", direction: "desc" }],
      where: DEFAULTS.filters,
    });
    expect(toQuery(DEFAULTS).offset).toBe(0);
  });
});

describe("review boundaries", () => {
  it("clamps perPage 0 to 1 and rejects an unsafe page", () => {
    expect(parse({ perPage: "0" }).perPage).toBe(1);
    expect(parse({ page: "9007199254740992", perPage: "1" }).page).toBe(1);
  });

  it("drops a between rule with a bad bound", () => {
    const filters = JSON.stringify([{ id: "1", column: "d", operator: "between", value: [0, { toString: 5 }] }]);
    expect(parse({ filters }).filters.rules).toEqual([]);
  });

  it("serialize throws on an empty sort id", () => {
    expect(() => serialize({ sort: [{ id: "", desc: false }] })).toThrow("Sort id cannot be empty");
  });
});

describe("codex round 3", () => {
  it("drops a non-finite rule value from JSON", () => {
    const filters = '[{"id":"1","column":"n","operator":"lt","value":1e309}]';
    expect(parse({ filters }).filters.rules).toEqual([]);
  });

  it("serialize throws on a duplicate sort id", () => {
    expect(() => serialize({ sort: [{ id: "x", desc: false }, { id: "x", desc: true }] })).toThrow("Duplicate sort id: x");
  });
});
