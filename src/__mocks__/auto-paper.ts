import React from 'react'

const stub = ({ children }: { children?: React.ReactNode }) => children ?? null

export const BlurView = jest.fn(stub)
export const Chip = jest.fn(stub)
export const FAB = jest.fn(stub)
export const IconButton = jest.fn(() => null)
export const usePaperDefaults = () => ({ FAB: {} })
export const useBlur = (blur?: boolean) => blur ?? false
