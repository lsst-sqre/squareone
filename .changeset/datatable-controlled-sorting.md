---
'@lsst-sqre/squared': minor
---

`DataTable` supports controlled sorting, for tables whose rows are sorted by the server alongside cursor pagination. Pass the new `sorting` and `onSortingChange` props together and the caller owns the sort state: the table renders the rows in the order of `data` without reordering them, the column headers show the given sort state (the sort indicator and `aria-sort`), and clicking a sortable header reports the requested sort through `onSortingChange` (a TanStack Table updater) instead of sorting the loaded rows. The caller then re-queries in that order and passes the new state back. Columns opt out of sorting with `enableSorting: false`. Without both props the table sorts its loaded rows client-side, starting from `initialSorting`, as before. The new `DataTableSortingState` type (TanStack Table's `SortingState`) types the sort state without a direct `@tanstack/react-table` dependency.
