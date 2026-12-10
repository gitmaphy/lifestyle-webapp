import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import type { DaySlot } from './api'
import { slotKey } from './grid'

/** A slot the member picked, with the club date and court-type label it was picked under. */
export type SelectedSlot = DaySlot & { date: string; typeLabel: string }

type State = { orgId: string; items: ReadonlyMap<string, SelectedSlot> }

// Kept for the browser tab only (sessionStorage), so Review survives a reload. Courts and
// times only: no names or contact details.
const STORAGE_KEY = 'lifestyle.booking-selection'

const storedSchema = z.object({
  orgId: z.string(),
  items: z.array(
    z.object({
      resourceId: z.string(),
      resourceName: z.string(),
      facilityId: z.string(),
      facilityName: z.string(),
      start: z.iso.datetime({ offset: true }),
      end: z.iso.datetime({ offset: true }),
      price: z.number().nullable(),
      date: z.string(),
      typeLabel: z.string(),
    }),
  ),
})

const EMPTY: ReadonlyMap<string, SelectedSlot> = new Map()

function load(): State {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return { orgId: '', items: EMPTY }
    const parsed = storedSchema.parse(JSON.parse(raw))
    const items = new Map<string, SelectedSlot>()
    for (const i of parsed.items) {
      const slot: SelectedSlot = {
        ...i,
        start: new Date(i.start),
        end: new Date(i.end),
        state: 'available',
      }
      items.set(slotKey(slot), slot)
    }
    return { orgId: parsed.orgId, items }
  } catch {
    return { orgId: '', items: EMPTY }
  }
}

let state: State = load()
const listeners = new Set<() => void>()

function save(next: State) {
  try {
    if (next.items.size === 0) sessionStorage.removeItem(STORAGE_KEY)
    else
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          orgId: next.orgId,
          items: [...next.items.values()].map((i) => ({
            resourceId: i.resourceId,
            resourceName: i.resourceName,
            facilityId: i.facilityId,
            facilityName: i.facilityName,
            start: i.start.toISOString(),
            end: i.end.toISOString(),
            price: i.price,
            date: i.date,
            typeLabel: i.typeLabel,
          })),
        }),
      )
  } catch {
    // Storage full or blocked: the selection still works for this page.
  }
}

function set(next: State) {
  state = next
  save(next)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function itemsFor(orgId: string): ReadonlyMap<string, SelectedSlot> {
  return state.orgId === orgId ? state.items : EMPTY
}

/**
 * The member's selection across dates and court types, shared by Book and Review
 * (CLAUDE.md §3: global client state only where needed). One club at a time.
 */
export function useSelection(orgId: string) {
  const items = useSyncExternalStore(
    subscribe,
    () => itemsFor(orgId),
    () => EMPTY,
  )
  const update = (fn: (draft: Map<string, SelectedSlot>) => void) => {
    const draft = new Map(itemsFor(orgId))
    fn(draft)
    set({ orgId, items: draft })
  }
  return {
    items,
    /** Sorted by time, then court. */
    list: [...items.values()].sort(
      (a, b) =>
        a.start.getTime() - b.start.getTime() || a.resourceName.localeCompare(b.resourceName),
    ),
    has: (slot: Pick<DaySlot, 'resourceId' | 'start'>) => items.has(slotKey(slot)),
    update,
    remove: (keys: readonly string[]) => {
      update((draft) => {
        for (const k of keys) draft.delete(k)
      })
    },
    clear: () => {
      set({ orgId, items: EMPTY })
    },
  }
}

/** Tests only: start every test with nothing selected. */
export function resetSelection() {
  set({ orgId: '', items: EMPTY })
}
