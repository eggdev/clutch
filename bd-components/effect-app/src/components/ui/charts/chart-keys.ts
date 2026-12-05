/**
 * Children as one flat list: the builders take arrays, not arrays of arrays,
 * and drop `null` / `undefined` / `false`.
 */
export const flat = (value: unknown): any[] =>
  Array.isArray(value) ? value.flatMap(flat) : value === null || value === undefined || value === false ? [] : [value]

/**
 * Keys the elements of one named slot of a list whose entries come and go
 * (React gets this from the component tree; here siblings of one tag with no
 * key are matched by position, so an entry that appears in the middle would
 * take over a neighbour's element, and its mount). `slot` must be unique
 * among the siblings, e.g. `line-revenue-highlight`.
 */
export const keyed = (slot: string, value: unknown): any[] =>
  flat(value).map((item, i) => {
    const builder = item as { key?: (key: string) => unknown }
    return typeof builder.key === "function" ? builder.key(`${slot}:${i}`) : item
  })
