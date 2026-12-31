import { IconButton } from '@rific/auto-paper'
import { callWorkletCallback, useWorkletCallback } from '@rific/core'
import { type ComponentRef, forwardRef, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { type LayoutChangeEvent, StyleSheet, type TextInput, View } from 'react-native'
import { Searchbar, useTheme } from 'react-native-paper'
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { ScrollViewContext } from './ScrollViewContext'

export type PullSearchHandle = {
  blur: () => void
  focus: () => void
}

export type PullSearchProps = {
  debounce?: boolean
  onChangeText: (text: string) => void
  onHeightChange: (height: number) => void
  placeholder?: string
  value?: string
}

export const PullSearch = forwardRef<PullSearchHandle, PullSearchProps>(function PullSearch({ debounce, onChangeText, onHeightChange, placeholder, value: propValue }, ref) {
  const { headerHeight, scrollPosition } = useContext(ScrollViewContext)
  const theme = useTheme()
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [barHeight, setBarHeight] = useState(0)
  const [value, setValue] = useState(propValue ?? '')
  const prevPropValueRef = useRef<string | undefined>(propValue)

  useEffect(() => {
    if (prevPropValueRef.current === propValue) return
    prevPropValueRef.current = propValue
    setValue(propValue ?? '')
  }, [propValue])

  useImperativeHandle(ref, () => ({
    blur: () => inputRef.current?.blur(),
    focus: () => inputRef.current?.focus()
  }))

  const blurInput = useCallback(() => inputRef.current?.blur(), [])
  const blurKey = useWorkletCallback(blurInput)

  useAnimatedReaction(
    () => {
      if (barHeight === 0) return false
      return scrollPosition.value >= -(headerHeight ?? 0) + barHeight
    },
    (isHidden, wasHidden) => {
      if (isHidden && !wasHidden) scheduleOnRN(callWorkletCallback, blurKey)
    },
    // scrollPosition has to be listed too, not just read - see useStickyHeaders' useAnimatedReaction
    // for why: on web, without reanimated's Babel plugin active, an unlisted SharedValue mutation
    // never re-triggers this reaction (confirmed empirically elsewhere in this package).
    [barHeight, headerHeight, blurInput, scrollPosition]
  )

  const handleClear = useCallback(() => {
    setValue('')
    onChangeText('')
  }, [onChangeText])

  const handleLayout = useCallback(
    ({
      nativeEvent: {
        layout: { height }
      }
    }: LayoutChangeEvent) => {
      setBarHeight(height)
      onHeightChange(height)
    },
    [onHeightChange]
  )

  useEffect(() => {
    const normalizedValue = value.trim()
    if (debounce) {
      const timeout = setTimeout(() => onChangeText(normalizedValue), 500)
      return () => clearTimeout(timeout)
    }
    onChangeText(normalizedValue)
    return undefined
  }, [debounce, onChangeText, value])

  // Fade out as the bar scrolls up into the header blur region.
  // showY = -headerHeight: natural rest, bar fully visible just below header.
  // hideY = -headerHeight + barHeight: bar scrolled behind header, opacity 0.
  const animatedStyle = useAnimatedStyle(() => {
    if (barHeight === 0) return { opacity: 0 }
    const h = headerHeight ?? 0
    const showY = -h
    const hideY = -h + barHeight
    return { opacity: interpolate(scrollPosition.value, [showY, hideY], [1, 0], Extrapolation.CLAMP) }
  }, [barHeight, headerHeight, scrollPosition])

  // Drawn in place of the X Searchbar draws itself, which is always Paper's own button: auto-paper's gives the app's press sound and
  // haptic where the app has them. Kept in place while there's nothing to clear, as Paper keeps its own, so the field doesn't change width.
  const empty = !value
  const renderClear = () => (
    <View accessibilityElementsHidden={empty} aria-hidden={empty} importantForAccessibility={empty ? 'no-hide-descendants' : 'auto'} pointerEvents={empty ? 'none' : 'auto'} style={empty && styles.clearEmpty}>
      <IconButton accessibilityLabel='Clear Search' disabled={empty} icon='close' iconColor={theme.colors.onSurfaceVariant} onPress={handleClear} />
    </View>
  )

  return (
    <Animated.View onLayout={handleLayout} style={[styles.container, animatedStyle]}>
      <Searchbar autoCorrect={false} onChangeText={(text) => setValue((text || '').trimStart())} placeholder={placeholder} placeholderTextColor={theme.colors.onSurfaceVariant} ref={inputRef} right={renderClear} spellCheck={false} style={styles.input} value={value} />
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  clearEmpty: { opacity: 0 },
  container: { paddingVertical: 8 },
  input: { margin: 0 }
})
