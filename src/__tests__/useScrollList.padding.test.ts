import { renderHook } from '@testing-library/react'
import React from 'react'

import { useScrollList, type UseScrollListOptions } from '../internal/useScrollList'
import { ScrollViewContext, type ScrollViewContextType } from '../ScrollViewContext'

// Android and the web, where the insets are written as the content's padding.
jest.mock('../internal/insetMode', () => ({ usesContentInset: false }))

const HEADER_HEIGHT = 80
const FOOTER_HEIGHT = 60

const context = {
  chromeHosted: false,
  chromeOverhang: 0,
  footerAboveKeyboard: false,
  footerFixed: true,
  footerHeight: FOOTER_HEIGHT,
  headerFixed: false,
  headerHeight: HEADER_HEIGHT,
  headerHeightShared: { value: HEADER_HEIGHT },
  headerOffset: { value: 0 },
  pullSearchHeightShared: { value: 0 },
  scrollPosition: { value: 0 },
  snapBackHeaderShared: { value: false },
  tabBarHeight: 0
} as unknown as ScrollViewContextType

const paddingFor = (contentContainerStyle?: UseScrollListOptions['contentContainerStyle'], isHorizontal?: boolean) => {
  const wrapper = ({ children }: { children: React.ReactNode }) => React.createElement(ScrollViewContext.Provider, { value: context }, children)
  return renderHook(() => useScrollList({ contentContainerStyle, isHorizontal }), { wrapper }).result.current.contentPadding
}

describe('useScrollList content padding', () => {
  it('is the header and footer alone when the screen sets none', () => {
    expect(paddingFor()).toEqual({ paddingBottom: FOOTER_HEIGHT, paddingTop: HEADER_HEIGHT })
  })

  it("adds the screen's own padding instead of replacing it", () => {
    expect(paddingFor({ paddingBottom: 8, paddingTop: 16 })).toEqual({ paddingBottom: FOOTER_HEIGHT + 8, paddingTop: HEADER_HEIGHT + 16 })
  })

  it('reads the shorthands, the closest one first', () => {
    expect(paddingFor({ padding: 4 })).toEqual({ paddingBottom: FOOTER_HEIGHT + 4, paddingTop: HEADER_HEIGHT + 4 })
    expect(paddingFor({ padding: 4, paddingTop: 16, paddingVertical: 12 })).toEqual({ paddingBottom: FOOTER_HEIGHT + 12, paddingTop: HEADER_HEIGHT + 16 })
  })

  it('reads a list of styles', () => {
    expect(paddingFor([{ paddingTop: 16 }, null, { paddingTop: 24 }])).toEqual({ paddingBottom: FOOTER_HEIGHT, paddingTop: HEADER_HEIGHT + 24 })
  })

  it('counts a percentage as none', () => {
    expect(paddingFor({ paddingTop: '10%' })).toEqual({ paddingBottom: FOOTER_HEIGHT, paddingTop: HEADER_HEIGHT })
  })

  it('leaves a horizontal list alone', () => {
    expect(paddingFor({ paddingTop: 16 }, true)).toBeNull()
  })
})
