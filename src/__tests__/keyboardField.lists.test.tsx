import { act, render } from '@testing-library/react'
import React from 'react'
import * as RN from 'react-native'
import { useKeyboardHandler, useReanimatedFocusedInput } from 'react-native-keyboard-controller'
import Animated from 'react-native-reanimated'

import { CustomList, FlatList, ScrollView, ScrollViewContext, ScrollViewProvider, SectionList } from '../index'

const HEADER_HEIGHT = 100
const KEYBOARD_HEIGHT = 300
const LIST = 7
const WINDOW_HEIGHT = 844
const FIELD = { layout: { absoluteX: 0, absoluteY: 700, height: 50, width: 300, x: 0, y: 0 }, parentScrollViewTarget: LIST, target: 1 }
// The field's bottom edge and the gap, less the keyboard's top, from a list resting under its header.
const REVEALED = -HEADER_HEIGHT + 700 + 50 + 16 - (WINDOW_HEIGHT - KEYBOARD_HEIGHT)

const Header = () => {
  const { setHeaderHeight } = React.useContext(ScrollViewContext)
  React.useLayoutEffect(() => setHeaderHeight(HEADER_HEIGHT), [setHeaderHeight])
  return null
}

const Custom = jest.fn((_props: { onLayout?: (e: unknown) => void }) => null)
const renderItem = () => null

type Props = { contentInset: { bottom: number }; onLayout?: (e: unknown) => void; ref: (el: unknown) => void }
type Case = { inner: () => unknown; list: (keyboardAware: boolean) => React.ReactElement; node: (tag: number, scroll: jest.Mock) => unknown }

const lists: [string, Case][] = [
  ['ScrollView', { inner: () => Animated.ScrollView, list: (keyboardAware) => <ScrollView keyboardAware={keyboardAware} />, node: (tag, scroll) => ({ getScrollableNode: () => tag, scrollTo: ({ animated, y }: { animated: boolean; y: number }) => scroll(y, animated) }) }],
  ['FlatList', { inner: () => RN.FlatList, list: (keyboardAware) => <FlatList data={[]} keyboardAware={keyboardAware} renderItem={renderItem} />, node: (tag, scroll) => ({ getScrollableNode: () => tag, scrollToOffset: ({ animated, offset }: { animated: boolean; offset: number }) => scroll(offset, animated) }) }],
  [
    'SectionList',
    {
      inner: () => RN.SectionList,
      list: (keyboardAware) => <SectionList keyboardAware={keyboardAware} renderItem={renderItem} sections={[]} />,
      node: (tag, scroll) => ({ getScrollResponder: () => ({ getScrollableNode: () => tag, scrollTo: ({ animated, y }: { animated: boolean; y: number }) => scroll(y, animated) }) })
    }
  ],
  ['CustomList', { inner: () => Custom, list: (keyboardAware) => <CustomList component={Custom} keyboardAware={keyboardAware} />, node: (tag, scroll) => ({ getScrollableNode: () => tag, scrollToOffset: ({ animated, offset }: { animated: boolean; offset: number }) => scroll(offset, animated) }) }]
]

const input: { value: typeof FIELD | null } = { value: null }

const props = (inner: () => unknown) => (inner() as jest.Mock).mock.lastCall?.[0] as Props

const start = (height: number) =>
  act(() => {
    input.value = height > 0 ? FIELD : null
    const handlers = jest.mocked(useKeyboardHandler).mock.calls.map(([handler]) => handler.onStart)
    handlers.findLast(Boolean)?.({ height } as never)
  })

beforeEach(() => {
  input.value = null
  jest.mocked(useReanimatedFocusedInput).mockReturnValue({ input, update: () => Promise.resolve() } as unknown as ReturnType<typeof useReanimatedFocusedInput>)
})

const mount = ({ inner, list, node }: Case, { keyboardAware = true, tag = LIST } = {}) => {
  const scroll = jest.fn()
  render(
    <ScrollViewProvider>
      <Header />
      {list(keyboardAware)}
    </ScrollViewProvider>
  )
  act(() => props(inner).ref(node(tag, scroll)))
  scroll.mockClear()
  return scroll
}

describe.each(lists)('%s and a field the keyboard covers', (_name, list) => {
  it('makes room for the keyboard and scrolls to the field', () => {
    const scroll = mount(list)
    start(KEYBOARD_HEIGHT)
    expect(props(list.inner).contentInset.bottom).toBe(KEYBOARD_HEIGHT)
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll).toHaveBeenCalledWith(REVEALED, true)
  })

  it("stays put when the field is in another screen's list", () => {
    const scroll = mount(list, { tag: LIST + 1 })
    start(KEYBOARD_HEIGHT)
    expect(scroll).not.toHaveBeenCalled()
  })

  it('stays put without keyboardAware', () => {
    const scroll = mount(list, { keyboardAware: false })
    start(KEYBOARD_HEIGHT)
    expect(scroll).not.toHaveBeenCalled()
  })
})

describe('CustomList around a component whose ref only has scrollToOffset', () => {
  it('knows its scroll view from the layout event, and still passes the event on', () => {
    const onLayout = jest.fn()
    const scroll = mount({ inner: () => Custom, list: () => <CustomList component={Custom} keyboardAware onLayout={onLayout} />, node: (_tag, mock) => ({ scrollToOffset: ({ animated, offset }: { animated: boolean; offset: number }) => mock(offset, animated) }) })
    const event = { nativeEvent: { layout: { height: 700, width: 390, x: 0, y: 0 }, target: LIST } }
    act(() => props(() => Custom).onLayout?.(event))
    expect(onLayout).toHaveBeenCalledWith(event)
    start(KEYBOARD_HEIGHT)
    expect(scroll).toHaveBeenCalledWith(REVEALED, true)
  })
})
