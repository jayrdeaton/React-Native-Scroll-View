import { useContext, useEffect, useMemo, useState } from 'react'
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native'
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ScrollViewContext } from '../ScrollViewContext'
import { useKeyboardInset } from '../useKeyboardInset'
import { usesContentInset } from './insetMode'
import { useKeyboardTarget } from './useKeyboardTarget'

const ZERO_INSET = { bottom: 0, top: 0 }
const ZERO_OFFSET = { x: 0, y: 0 }

const CHIP_SLIDE = 48

// The screen's own padding on one edge. The insets are written as paddingTop and paddingBottom, which
// would otherwise replace it. A percentage can't be added to a number, so it counts as none.
const ownPadding = (style: StyleProp<ViewStyle>, edge: 'paddingBottom' | 'paddingTop') => {
  const { padding, paddingVertical, [edge]: own } = StyleSheet.flatten(style) ?? {}
  const value = own ?? paddingVertical ?? padding
  return typeof value === 'number' ? value : 0
}

export type UseScrollListOptions = {
  contentContainerStyle?: StyleProp<ViewStyle>
  footerFixed?: boolean
  headerFixed?: boolean
  hideUntilMeasured?: boolean
  isHorizontal?: boolean
  keyboardAware?: boolean
  pullSearchHeight?: number
  style?: StyleProp<ViewStyle>
}

export function useScrollList({ contentContainerStyle, footerFixed: footerFixedProp, headerFixed: headerFixedProp, hideUntilMeasured, isHorizontal, keyboardAware, pullSearchHeight, style }: UseScrollListOptions = {}) {
  const insets = useSafeAreaInsets()
  const keyboardHeight = useKeyboardInset()
  const keyboard = useKeyboardTarget()
  const { chromeHosted, chromeOverhang, footerAboveKeyboard, footerHeight, footerFixed: contextFooterFixed, headerHeight, headerHeightShared, headerFixed: contextHeaderFixed, headerOffset, pullSearchHeightShared, scrollPosition, snapBackHeaderShared, tabBarHeight } = useContext(ScrollViewContext)

  const headerFixed = isHorizontal ? true : (headerFixedProp ?? contextHeaderFixed)
  // Hosted, the footer and the bar share ONE offset that the provider's registrar reveals when Footer
  // Lock turns on - and the registrar only sees the provider-level flag. A per-list override that
  // turned the handlers off on its own would leave the stack stuck wherever it was hidden.
  const footerFixed = isHorizontal ? true : chromeHosted ? contextFooterFixed : (footerFixedProp ?? contextFooterFixed)

  useEffect(() => {
    pullSearchHeightShared.value = usesContentInset ? (pullSearchHeight ?? 0) : 0
  }, [pullSearchHeight, pullSearchHeightShared])

  // First render (headerHeight===null): flex:1, sitting naturally below the in-flow header -
  // same visual position content ends up in after the swap below (absoluteFill + paddingTop
  // matching the now-measured headerHeight), so no hiding is needed for this transition on its
  // own. hideUntilMeasured is only for SectionList: its key={headerHeight>0?1:0} forces a real
  // remount of the underlying native list on this exact transition, and that remount is what
  // needs hiding, not this container swap itself - ScrollView/FlatList/CustomList never remount
  // here, so unconditionally hiding this container regressed a real "flash of blank" on every
  // fresh mount for them (2026-08-03).
  const containerStyle = useMemo(() => (headerHeight === null ? [{ flex: 1, opacity: hideUntilMeasured ? 0 : 1 }, style] : [StyleSheet.absoluteFill, style]), [headerHeight, hideUntilMeasured, style])

  // tabBarHeight reserves space for a consuming app's own persistent tab bar - a fixture outside
  // this package's header/footer concepts entirely, so it's added on top of whichever base the
  // footerFixed branch below resolves to (footerHeight already bakes in insets.bottom itself; see
  // ScrollViewFooter's own paddingBottom).
  //
  // When footerAboveKeyboard opts the (fixed) footer into floating above the keyboard instead of
  // sitting behind it, footerHeight ALREADY includes the current keyboardHeight - ScrollViewFooter
  // grows its own container by keyboardHeight to float (see its containerPaddingBottom), rather
  // than translating a fixed-height bar, so onLayout reports the combined height. Adding
  // keyboardHeight again here would double-count it. Otherwise (not floating) ScrollViewFooter pins
  // itself with plain `position: 'absolute', bottom: 0` with no keyboard-awareness of its own, so
  // an open keyboard simply covers it rather than stacking above it - reserving
  // footerReserve + keyboardHeight in that case would leave a gap the size of the now-hidden footer
  // between the focused input and the keyboard, so max() reserves only whichever bottom obstruction
  // is actually taller right now.
  //
  // Hosted, tabBarHeight is the bar's footprint and it already contains the safe-area inset, so the
  // base reserve is only what pokes above the bar (chromeOverhang) - not insets.bottom a second
  // time. Hosted also reserves the screen footer's own height whether or not it is fixed: unlike an
  // unhosted footer (whose position is a function of scroll, so scrolling to the end always hides
  // it), a hosted stack settles wherever the last gesture left it, so a revealed footer at the end
  // of a list would otherwise cover the last rows with no way to scroll them clear. This reserve
  // stays constant even while the stack is hidden: contentInset can't animate, so the space stays
  // reserved at the end of the list rather than the list growing as the bar slides away.
  //
  // A hosted, keyboard-floating footer pins itself at max(footprint - keyboardHeight, 0) instead of
  // the full footprint (see ScrollViewFooter), so the bar reserve shrinks the same way.
  //
  // keyboardTarget is the height the keyboard is opening to, known before it moves. The whole room for it
  // is made at once, so a focused field near the end can be scrolled to while the keyboard is still
  // rising (see useRevealField). On the way down it's 0, and the room follows keyboardHeight as it closes.
  // A floating footer's height for it is worked out from its height at rest, growing the same way
  // ScrollViewFooter does: by the keyboard, less the bottom padding it drops.
  const baseReserve = chromeHosted ? chromeOverhang : insets.bottom
  const footerFloats = footerFixed && footerAboveKeyboard && !!footerHeight
  const keyboardTarget = keyboardAware ? keyboard.height : 0
  const [restingFooterHeight, setRestingFooterHeight] = useState(footerHeight)
  if (keyboardHeight === 0 && keyboard.height === 0 && restingFooterHeight !== footerHeight) setRestingFooterHeight(footerHeight)
  const floatedFooterHeight = footerFloats && keyboardTarget > 0 ? (restingFooterHeight ?? 0) + Math.max(keyboardTarget - baseReserve, 0) : 0
  const footerReserve = chromeHosted ? Math.max(footerHeight ?? 0, baseReserve) : footerFixed ? footerHeight || baseReserve : baseReserve
  const insetGeometry = useMemo(() => {
    const barReserve = chromeHosted && footerFloats ? Math.max(tabBarHeight - Math.max(keyboardHeight, keyboardTarget), 0) : tabBarHeight
    const bottom = (footerFloats ? Math.max(footerReserve, floatedFooterHeight) : keyboardAware ? Math.max(footerReserve, keyboardHeight, keyboardTarget) : footerReserve) + barReserve
    return { bottom, top: headerHeight ?? 0 }
  }, [chromeHosted, floatedFooterHeight, footerFloats, footerReserve, headerHeight, keyboardAware, keyboardHeight, keyboardTarget, tabBarHeight])
  // What will really be in the way once the keyboard is open. Not the reserve above, which adds a tab bar
  // to a keyboard that covers it.
  const covered = footerFloats ? floatedFooterHeight + (chromeHosted ? Math.max(tabBarHeight - keyboardTarget, 0) : tabBarHeight) : Math.max(keyboardTarget, footerReserve + tabBarHeight)
  const focusedField = keyboardAware && !isHorizontal ? keyboard.field : null
  const coveredFrom = keyboard.windowHeight - covered
  // Outside inset mode the same geometry is applied as content padding instead; contentInset is
  // zeroed (not omitted) so consumers' offset math - scroll-to-top targets, minHeight - stays
  // correct in the raw 0-based coordinate space those platforms actually scroll in. The screen's own
  // padding is added to it, as iOS adds an inset to it.
  const contentInset = usesContentInset ? insetGeometry : ZERO_INSET
  const contentPadding = useMemo(() => (usesContentInset || isHorizontal ? null : { paddingBottom: insetGeometry.bottom + ownPadding(contentContainerStyle, 'paddingBottom'), paddingTop: insetGeometry.top + ownPadding(contentContainerStyle, 'paddingTop') }), [contentContainerStyle, insetGeometry, isHorizontal])

  // Use hideY offset only when this component mounted with headerHeight already known (mode switch).
  // On initial load, headerHeight is null at mount so we start at showY and let useScrollInit
  // call scrollTo after the phase transition. On mode switch, headerHeight is already set so we
  // can position the FlatList at hideY atomically via contentOffset - no scrollTo needed.
  const [startedWithHeader] = useState(headerHeight !== null)
  // It's only where the list starts, so it keeps the header's first measured height. A new value is an
  // order to iOS to go there: following the header's later heights (a caption coming or going, an
  // action of another size) sent a scrolled list back to the top with its pull search open.
  // useScrollInit moves a list that's resting at the top along with the header instead. A horizontal
  // list never scrolls that way, so its offset is still what follows.
  const [firstHeaderHeight, setFirstHeaderHeight] = useState(headerHeight)
  if (firstHeaderHeight === null && headerHeight !== null) setFirstHeaderHeight(headerHeight)
  const startHeaderHeight = isHorizontal ? headerHeight : firstHeaderHeight
  const insetContentOffset = useMemo(() => ({ x: 0, y: startHeaderHeight !== null ? -startHeaderHeight + (startedWithHeader && !isHorizontal && pullSearchHeight ? pullSearchHeight : 0) : 0 }), [isHorizontal, pullSearchHeight, startHeaderHeight, startedWithHeader])
  const contentOffset = usesContentInset ? insetContentOffset : ZERO_OFFSET

  const chipHidden = useSharedValue(1)
  // chipHidden/snapBackHeaderShared/headerOffset/scrollPosition/pullSearchHeightShared/
  // headerHeightShared all need to be listed here too, not just read - see ScrollViewHeader's
  // translateStyle for why (web-only reanimated reactivity gap: a SharedValue's mutations don't
  // retrigger useAnimatedStyle unless the value itself is in this array). headerHeightShared is
  // used here rather than the plain `headerHeight` context value specifically because the latter
  // changes identity (null -> a real number) shortly after mount, which forces Reanimated to
  // recreate this worklet - a crash on react-native-worklets 0.10.1, not just a perf concern. See
  // ScrollViewHeader's translateStyle/blurStyle/progressStyle for the full explanation.
  const chipStyle = useAnimatedStyle(() => {
    const pointerEvents = chipHidden.value ? ('none' as const) : ('box-none' as const)
    if (isHorizontal) {
      return {
        opacity: chipHidden.value ? withTiming(0) : withTiming(1),
        pointerEvents,
        top: Math.max(headerHeightShared.value, insets.top) + 4,
        transform: [{ translateX: chipHidden.value ? withTiming(-CHIP_SLIDE) : withTiming(0) }]
      }
    }
    const h = headerHeightShared.value
    const slide = headerFixed ? 0 : snapBackHeaderShared.value ? -headerOffset.value : Math.max(0, scrollPosition.value + h - pullSearchHeightShared.value)
    const top = Math.max(h - slide, insets.top) + 4
    return {
      opacity: chipHidden.value ? withTiming(0) : withTiming(1),
      pointerEvents,
      top,
      transform: [{ translateY: chipHidden.value ? withTiming(-CHIP_SLIDE) : withTiming(0) }]
    }
  }, [isHorizontal, headerFixed, headerHeightShared, insets.top, chipHidden, snapBackHeaderShared, headerOffset, scrollPosition, pullSearchHeightShared])

  return { chipHidden, chipStyle, containerStyle, contentInset, contentOffset, contentPadding, coveredFrom, focusedField, footerFixed, headerFixed, headerHeight, insets, isHorizontal: isHorizontal ?? false }
}
