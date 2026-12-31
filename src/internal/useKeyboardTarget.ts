import { callWorkletCallback, useWorkletCallback } from '@rific/core'
import { useContext, useLayoutEffect, useMemo, useState } from 'react'
import { Platform } from 'react-native'
import { useKeyboardHandler, useReanimatedFocusedInput, useWindowDimensions } from 'react-native-keyboard-controller'
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { ScrollViewContext } from '../ScrollViewContext'

export type FocusedField = {
  height: number
  // The native tag of the scroll view the field is in, or -1.
  list: number
  // Where the list was scrolled to when `y` was read, or null when its header hadn't been measured yet.
  position: number | null
  target: number
  // From the top of the window.
  y: number
}

export type KeyboardTarget = {
  field: FocusedField | null
  // The height the keyboard is on its way to: 0 as soon as it starts to close.
  height: number
  windowHeight: number
}

type Report = Omit<KeyboardTarget, 'windowHeight'>

const CLOSED: Report = { field: null, height: 0 }
const CLOSED_TARGET: KeyboardTarget = { ...CLOSED, windowHeight: 0 }

const sameField = (a: FocusedField | null, b: FocusedField | null) => a === b || (a !== null && b !== null && a.height === b.height && a.list === b.list && a.position === b.position && a.target === b.target && a.y === b.y)

const useKeyboardTargetNative = (): KeyboardTarget => {
  const { headerHeight, scrollPosition } = useContext(ScrollViewContext)
  const { input } = useReanimatedFocusedInput()
  // Not React Native's own: on Android that one can leave out the system bars, which `y` counts.
  const { height: windowHeight } = useWindowDimensions()
  const [report, setReport] = useState<Report>(CLOSED)
  // The same focus can be reported twice, by the keyboard and by the field. The first one stands, so the
  // list isn't told to scroll again halfway there.
  const reportKey = useWorkletCallback((next: Report) => setReport((previous) => (previous.height === next.height && sameField(previous.field, next.field) ? previous : next)))
  const field = useSharedValue<FocusedField | null>(null)
  const openHeight = useSharedValue(0)
  const measured = useSharedValue(headerHeight !== null)

  useLayoutEffect(() => {
    measured.value = headerHeight !== null
  }, [headerHeight, measured])

  // The field's place on screen is read when it's focused, not as the page scrolls, so it only means
  // something next to where the page was then. Whichever of the two callers below comes first keeps both.
  const readField = () => {
    'worklet'
    const next = input.value
    if (!next || next.target === -1) {
      field.value = null
      return
    }
    const { absoluteY: y, height } = next.layout
    const current = field.value
    if (current && current.height === height && current.list === next.parentScrollViewTarget && current.target === next.target && current.y === y) return
    field.value = { height, list: next.parentScrollViewTarget, position: measured.value ? scrollPosition.value : null, target: next.target, y }
  }

  useKeyboardHandler(
    {
      // The only event that knows the final height before the keyboard has moved. It also comes, with the
      // same height, when another field is focused with the keyboard already open.
      onStart: (e) => {
        'worklet'
        openHeight.value = e.height
        if (e.height > 0) readField()
        scheduleOnRN(callWorkletCallback, reportKey, { field: e.height > 0 ? field.value : null, height: e.height })
      }
    },
    []
  )

  useAnimatedReaction(
    () => input.value,
    (current, previous) => {
      readField()
      // A field that's only known once the keyboard is on its way.
      if (openHeight.value > 0 && field.value && current?.target !== previous?.target) scheduleOnRN(callWorkletCallback, reportKey, { field: field.value, height: openHeight.value })
    }
  )

  return useMemo(() => ({ ...report, windowHeight }), [report, windowHeight])
}

const useKeyboardTargetWeb = () => CLOSED_TARGET

// Same rule as useKeyboardInset: react-native-keyboard-controller's hooks must never be called on the web.
export const useKeyboardTarget = Platform.OS === 'web' ? useKeyboardTargetWeb : useKeyboardTargetNative
