# merge

A three-way merge of text by lines, for `tablewright update` (`node-diff3`, pinned).

## Public API

- `merge3(yours, base, upstream)`: returns `{ text, conflicts }`. A change on one side is taken, the same change on both sides once, and different changes to the same lines become `<<<<<<< yours` / `=======` / `>>>>>>> upstream` blocks (`conflicts` counts them). Without a `base` (`undefined`) the whole file is one conflict. Inputs are LF text.

```ts
merge3("a\nmine\nc\n", "a\nb\nc\n", "a\ntheirs\nc\n");
// { text: "a\n<<<<<<< yours\nmine\n=======\ntheirs\n>>>>>>> upstream\nc\n", conflicts: 1 }
```
