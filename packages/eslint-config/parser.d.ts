/** Just what the registry test reads: the comment tokens of a parsed file. */
export const parser: {
  parseForESLint(
    code: string,
    options: { comment: boolean; filePath: string; ecmaFeatures: { jsx: boolean } },
  ): { ast: { comments?: { type: "Block" | "Line"; value: string }[] } };
};
