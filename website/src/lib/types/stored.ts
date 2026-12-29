/**
 * A row as SQLite returns it. SQLite has no booleans, so a flag arrives as 0 or
 * 1 and the code that reads the row turns it into a boolean.
 */
export type Stored<Row> = {
  [Field in keyof Row]: NonNullable<Row[Field]> extends boolean
    ? number | Exclude<Row[Field], boolean>
    : Row[Field];
};
