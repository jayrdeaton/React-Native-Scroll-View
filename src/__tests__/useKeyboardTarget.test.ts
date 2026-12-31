import { act, renderHook } from '@testing-library/react'
import React from 'react'
import { useKeyboardHandler, useReanimatedFocusedInput } from 'react-native-keyboard-controller'

import { useKeyboardTarget } from '../internal/useKeyboardTarget'
import { ScrollViewContext, type ScrollViewContextType } from '../ScrollViewContext'

const KEYBOARD_HEIGHT = 300
const LIST = 7

const inputFor = (target: number, absoluteY: number) => ({ layout: { absoluteX: 0, absoluteY, height: 50, width: 300, x: 0, y: 0 }, parentScrollViewTarget: LIST, target })

const renderTarget = (headerHeight: number | null = 80) => {
  const input: { value: ReturnType<typeof inputFor> | null } = { value: null }
  jest.mocked(useReanimatedFocusedInput).mockReturnValue({ input, update: () => Promise.resolve() } as unknown as ReturnType<typeof useReanimatedFocusedInput>)
  const scrollPosition = { value: 0 }
  let height = headerHeight
  const wrapper = ({ children }: { children: React.ReactNode }) => React.createElement(ScrollViewContext.Provider, { value: { headerHeight: height, scrollPosition } as unknown as ScrollViewContextType }, children)
  const rendered = renderHook(() => useKeyboardTarget(), { wrapper })
  // Reanimated runs the reaction when the field changes; the mock runs it on a render.
  const focus = (next: ReturnType<typeof inputFor> | null) => {
    input.value = next
    act(() => rendered.rerender())
  }
  const start = (keyboardHeight: number) => act(() => jest.mocked(useKeyboardHandler).mock.lastCall?.[0].onStart?.({ height: keyboardHeight } as never))
  const setHeader = (next: number) => {
    height = next
    act(() => rendered.rerender())
  }
  return { focus, input, result: rendered.result, scrollPosition, setHeader, start }
}

describe('useKeyboardTarget', () => {
  it('knows the field and the height as soon as the keyboard starts to open', () => {
    const { focus, result, scrollPosition, start } = renderTarget()
    scrollPosition.value = 120
    focus(inputFor(1, 600))
    expect(result.current).toMatchObject({ field: null, height: 0 })
    start(KEYBOARD_HEIGHT)
    expect(result.current).toEqual({ field: { height: 50, list: LIST, position: 120, target: 1, y: 600 }, height: KEYBOARD_HEIGHT, windowHeight: 844 })
  })

  it('forgets both as soon as it starts to close', () => {
    const { focus, result, start } = renderTarget()
    focus(inputFor(1, 600))
    start(KEYBOARD_HEIGHT)
    start(0)
    expect(result.current).toMatchObject({ field: null, height: 0 })
  })

  // Android's back button closes the keyboard and leaves the field focused.
  it('keeps the place the page was in when the field was read, however far it scrolls after', () => {
    const { focus, result, scrollPosition, start } = renderTarget()
    scrollPosition.value = 120
    focus(inputFor(1, 600))
    scrollPosition.value = 400
    start(KEYBOARD_HEIGHT)
    expect(result.current.field).toMatchObject({ position: 120, y: 600 })
  })

  it('has no place for a field read before the header was measured', () => {
    const { focus, result, setHeader, start } = renderTarget(null)
    focus(inputFor(1, 600))
    start(KEYBOARD_HEIGHT)
    expect(result.current.field?.position).toBeNull()
    setHeader(80)
    focus(inputFor(2, 700))
    expect(result.current.field?.position).toBe(0)
  })

  it('moves on to another field with the keyboard open, and hears of each one once', () => {
    const { focus, result, start } = renderTarget()
    focus(inputFor(1, 200))
    start(KEYBOARD_HEIGHT)
    focus(inputFor(2, 300))
    const second = result.current.field
    expect(second?.target).toBe(2)
    start(KEYBOARD_HEIGHT)
    expect(result.current.field).toBe(second)
  })

  it('takes a field that is only known once the keyboard is on its way', () => {
    const { focus, result, start } = renderTarget()
    start(KEYBOARD_HEIGHT)
    expect(result.current).toMatchObject({ field: null, height: KEYBOARD_HEIGHT })
    focus(inputFor(1, 600))
    expect(result.current.field?.target).toBe(1)
  })
})
