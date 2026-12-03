import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EmptyState } from './states'

export type DataTableColumn<Row> = {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  /** Value used for sorting and filtering. Omit to make the column unsortable. */
  sortValue?: (row: Row) => string | number
  align?: 'left' | 'right'
}

type SortState = { columnId: string; direction: 'ascending' | 'descending' } | null

/**
 * Dense "Table Editor"-style table (CLAUDE.md §6.1): sticky header, sortable columns,
 * text filter, optional row actions. Sorting is announced through aria-sort.
 */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  filterLabel,
  rowActions,
  emptyTitle,
  emptyDescription,
}: {
  caption: string
  columns: DataTableColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string
  filterLabel?: string
  rowActions?: (row: Row) => ReactNode
  emptyTitle: string
  emptyDescription: string
}) {
  const [sort, setSort] = useState<SortState>(null)
  const [filter, setFilter] = useState('')
  const filterId = useId()

  const visible = useMemo(() => {
    const term = filter.trim().toLowerCase()
    const filtered = term
      ? rows.filter((row) =>
          columns.some((c) =>
            c.sortValue ? String(c.sortValue(row)).toLowerCase().includes(term) : false,
          ),
        )
      : rows
    const column = sort ? columns.find((c) => c.id === sort.columnId) : undefined
    if (!sort || !column?.sortValue) return filtered
    const value = column.sortValue
    const factor = sort.direction === 'ascending' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * factor
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * factor
    })
  }, [rows, columns, filter, sort])

  const toggleSort = (columnId: string) => {
    setSort((current) =>
      current?.columnId === columnId
        ? {
            columnId,
            direction: current.direction === 'ascending' ? 'descending' : 'ascending',
          }
        : { columnId, direction: 'ascending' },
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {filterLabel ? (
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <label htmlFor={filterId} className="text-sm font-medium">
            {filterLabel}
          </label>
          <input
            id={filterId}
            type="search"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
            }}
            className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
          />
        </div>
      ) : null}
      <div className="max-h-[70vh] overflow-auto rounded-panel border border-border">
        <table className="tabular w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10 bg-surface-muted">
            <tr>
              {columns.map((c) => {
                const active = sort?.columnId === c.id
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={active ? sort.direction : c.sortValue ? 'none' : undefined}
                    className={cn(
                      'px-3 py-2 text-xs font-medium text-muted-foreground uppercase',
                      c.align === 'right' ? 'text-right' : 'text-left',
                    )}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => {
                          toggleSort(c.id)
                        }}
                        className="inline-flex min-h-6 items-center gap-1 uppercase"
                      >
                        {c.header}
                        {active ? (
                          sort.direction === 'ascending' ? (
                            <ArrowUp aria-hidden="true" className="size-3.5" />
                          ) : (
                            <ArrowDown aria-hidden="true" className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown aria-hidden="true" className="size-3.5" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                )
              })}
              {rowActions ? (
                <th
                  scope="col"
                  className="px-3 py-2 text-right text-xs font-medium text-muted-foreground uppercase"
                >
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="bg-surface">
            {visible.map((row) => (
              <tr key={rowKey(row)} className="border-t border-border hover:bg-surface-muted">
                {columns.map((c) => (
                  <td
                    key={c.id}
                    className={cn('px-3 py-2', c.align === 'right' ? 'text-right' : 'text-left')}
                  >
                    {c.cell(row)}
                  </td>
                ))}
                {rowActions ? <td className="px-3 py-2 text-right">{rowActions(row)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : null}
      </div>
    </div>
  )
}
