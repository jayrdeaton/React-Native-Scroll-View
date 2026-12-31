import React from 'react'

const stub = ({ children }: { children?: React.ReactNode }) => children ?? null

export const KeyboardAwareScrollView = stub
export const KeyboardAwareFlatList = stub
export const useKeyboardHandler = jest.fn()
export const useReanimatedFocusedInput = jest.fn(() => ({ input: { value: null }, update: () => Promise.resolve() }))
export const useWindowDimensions = () => ({ height: 844, width: 390 })
export const useReanimatedKeyboardAnimation = () => ({
  height: { value: 0 },
  progress: { value: 0 }
})
