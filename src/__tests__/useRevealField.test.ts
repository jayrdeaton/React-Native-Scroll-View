import { act, renderHook } from '@testing-library/react'
import React from 'react'

import type { FocusedField } from '../internal/useKeyboardTarget'
import { ScrollViewContext, type ScrollViewContextType } from '../ScrollViewContext'

const HEADER_HEIGHT = 80
const KEYBOARD_TOP = 500
const LIST = 7

const fieldAt = (y: number, overrides: Partial<FocusedField> = {}): FocusedField => ({ height: 50, list: LIST, position: -HEADER_HEIGHT, target: 1, y, ...overrides })

const load = (usesContentInset: boolean) => {
  jest.resetModules()
  jest.doMock('../internal/insetMode', () => ({ usesContentInset }))
  jest.doMock('react', () => React)
  jest.doMock('../ScrollViewContext', () => ({ ScrollViewContext }))
  return jest.requireActual<typeof import('../internal/useRevealField')>('../internal/useRevealField')
}

const renderReveal = (field: FocusedField | null, { headerHeight = HEADER_HEIGHT, inset = true, position = -HEADER_HEIGHT, pullSearchHeight }: { headerHeight?: number | null; inset?: boolean; position?: number; pullSearchHeight?: number } = {}) => {
  const { FIELD_GAP, useRevealField } = load(inset)
  const releaseScroll = jest.fn()
  const scrollTo = jest.fn()
  const scrollPosition = { value: position }
  const getScrollNode = () => LIST
  let header = headerHeight
  let current = field
  const wrapper = ({ children }: { children: React.ReactNode }) => React.createElement(ScrollViewContext.Provider, { value: { headerHeight: header, scrollPosition } as unknown as ScrollViewContextType }, children)
  const rendered = renderHook(() => useRevealField({ coveredFrom: KEYBOARD_TOP, field: current, getScrollNode, pullSearchHeight, releaseScroll, scrollTo }), { wrapper })
  const update = (next: { field?: FocusedField | null; headerHeight?: number }) =>
    act(() => {
      if (next.field !== undefined) current = next.field
      if (next.headerHeight !== undefined) header = next.headerHeight
      rendered.rerender()
    })
  return { FIELD_GAP, releaseScroll, scrollPosition, scrollTo, update }
}

describe('useRevealField', () => {
  it('scrolls a covered field to just above the keyboard, over anything else still scrolling', () => {
    const { FIELD_GAP, releaseScroll, scrollTo } = renderReveal(fieldAt(600))
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith(-HEADER_HEIGHT + 600 + 50 + FIELD_GAP - KEYBOARD_TOP, true)
    expect(releaseScroll).toHaveBeenCalledTimes(1)
  })

  it('counts a field that is only partly covered', () => {
    expect(renderReveal(fieldAt(KEYBOARD_TOP - 20)).scrollTo).toHaveBeenCalledTimes(1)
  })

  it('leaves the page alone for a field already in view, right up to the keyboard', () => {
    const { releaseScroll, scrollTo } = renderReveal(fieldAt(KEYBOARD_TOP - 50))
    expect(scrollTo).not.toHaveBeenCalled()
    expect(releaseScroll).not.toHaveBeenCalled()
  })

  it('scrolls in raw offsets where the header is padding (Android)', () => {
    const { FIELD_GAP, scrollTo } = renderReveal(fieldAt(600), { inset: false })
    expect(scrollTo).toHaveBeenCalledWith(600 + 50 + FIELD_GAP - KEYBOARD_TOP, true)
  })

  it('leaves it to the list the field is in', () => {
    expect(renderReveal(fieldAt(600, { list: LIST + 1 })).scrollTo).not.toHaveBeenCalled()
    // In no scroll view at all: a field in a dialog, say.
    expect(renderReveal(fieldAt(600, { list: -1 })).scrollTo).not.toHaveBeenCalled()
  })

  it('goes by where the field is now, not where it was when it was read', () => {
    // Scrolled 200 further since, which brought it from 600 to 400.
    expect(renderReveal(fieldAt(600), { position: -HEADER_HEIGHT + 200 }).scrollTo).not.toHaveBeenCalled()
    const { FIELD_GAP, scrollTo } = renderReveal(fieldAt(600), { position: -HEADER_HEIGHT + 60 })
    expect(scrollTo).toHaveBeenCalledWith(-HEADER_HEIGHT + 600 + 50 + FIELD_GAP - KEYBOARD_TOP, true)
  })

  it('stops with the top of a field too tall for the space under the header', () => {
    const { scrollTo } = renderReveal(fieldAt(200, { height: 700 }))
    expect(scrollTo).toHaveBeenCalledWith(200 - HEADER_HEIGHT * 2, true)
  })

  it("doesn't scroll back up to the top of one", () => {
    expect(renderReveal(fieldAt(20, { height: 700 })).scrollTo).not.toHaveBeenCalled()
  })

  it('scrolls once for each field, and again when the keyboard grows over it', () => {
    const first = fieldAt(600)
    const { scrollTo, update } = renderReveal(first)
    update({ field: first })
    expect(scrollTo).toHaveBeenCalledTimes(1)
    update({ field: fieldAt(700, { target: 2 }) })
    expect(scrollTo).toHaveBeenCalledTimes(2)
    update({ field: null })
    expect(scrollTo).toHaveBeenCalledTimes(2)
    // useKeyboardTarget hands over a new object for the same field when the height changes.
    update({ field: { ...first } })
    expect(scrollTo).toHaveBeenCalledTimes(3)
  })

  it('waits for the header, and counts a field read before it from the resting place', () => {
    const early = fieldAt(600, { position: null })
    const { FIELD_GAP, scrollTo, update } = renderReveal(early, { headerHeight: null, position: 0, pullSearchHeight: 40 })
    expect(scrollTo).not.toHaveBeenCalled()
    update({ headerHeight: HEADER_HEIGHT })
    expect(scrollTo).toHaveBeenCalledWith(-HEADER_HEIGHT + 40 + 600 + 50 + FIELD_GAP - KEYBOARD_TOP, true)
  })
})
