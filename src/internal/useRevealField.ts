import { useContext, useLayoutEffect, useRef } from 'react'

import { ScrollViewContext } from '../ScrollViewContext'
import { usesContentInset } from './insetMode'
import type { FocusedField } from './useKeyboardTarget'

// Between the field and the keyboard, or the footer floating above it.
export const FIELD_GAP = 16

type UseRevealFieldOptions = {
  // Where the keyboard, or the footer floating above it, will start, from the top of the window.
  coveredFrom: number
  // Null unless the list is keyboardAware and the keyboard is open or opening.
  field: FocusedField | null
  getScrollNode: () => number | null | undefined
  pullSearchHeight?: number
  releaseScroll: () => void
  scrollTo: (offset: number, animated: boolean) => void
}

// Scrolls the focused field clear of the keyboard. Call it after useScrollInit: on a first mount both
// scroll in the same commit, and the last one has to be this.
//
// It runs in the commit that also gives the list its room for the keyboard (see useScrollList), because
// native stops a scroll at the end of the room there is, and iOS makes it with an inset that has to land
// first. It goes to a fixed offset worked out from where the field was when it was focused, so it doesn't
// matter whether the platform's own scroll to a focused field has already moved the page part of the way.
export function useRevealField({ coveredFrom, field, getScrollNode, pullSearchHeight, releaseScroll, scrollTo }: UseRevealFieldOptions) {
  const { headerHeight, scrollPosition } = useContext(ScrollViewContext)
  const revealed = useRef<FocusedField | null>(null)

  useLayoutEffect(() => {
    // Not marked as done until the header is measured, since the list is about to move under it.
    if (!field || headerHeight === null || revealed.current === field) return
    revealed.current = field
    // Every mounted screen's lists hear about the keyboard. Only the one holding the field moves.
    if (getScrollNode() !== field.list) return
    // A field focused before the header was measured was read with the list at rest. scrollPosition isn't
    // read here for it: useScrollInit may have written it in this very commit, which can't be read back yet.
    const rest = -headerHeight + (usesContentInset ? (pullSearchHeight ?? 0) : 0)
    const position = field.position === null ? rest : scrollPosition.value
    const top = field.y + (field.position ?? rest)
    if (top - position + field.height <= coveredFrom) return
    // A field too tall for the space left stops with its top under the header.
    const target = Math.min(top + field.height + FIELD_GAP - coveredFrom, top - headerHeight)
    if (target <= position) return
    releaseScroll()
    // Back to the raw offsets the list scrolls in: see insetMode.
    scrollTo(usesContentInset ? target : target + headerHeight, true)
  }, [coveredFrom, field, getScrollNode, headerHeight, pullSearchHeight, releaseScroll, scrollPosition, scrollTo])
}
