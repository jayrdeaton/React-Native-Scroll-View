import { render } from '@testing-library/react'
import React from 'react'
import * as RN from 'react-native'
import Animated from 'react-native-reanimated'

import { CustomList, FlatList, RefreshControl, ScrollView, ScrollViewProvider, SectionList } from '../index'

const Custom = jest.fn(() => null)
const wrapper = ({ children }: { children: React.ReactNode }) => <ScrollViewProvider>{children}</ScrollViewProvider>
const renderItem = () => null

const lists: [string, () => unknown, (onRefresh?: () => void) => React.ReactElement][] = [
  ['ScrollView', () => Animated.ScrollView, (onRefresh) => <ScrollView onRefresh={onRefresh} />],
  ['FlatList', () => RN.FlatList, (onRefresh) => <FlatList data={[]} onRefresh={onRefresh} renderItem={renderItem} />],
  ['SectionList', () => RN.SectionList, (onRefresh) => <SectionList onRefresh={onRefresh} renderItem={renderItem} sections={[]} />],
  ['CustomList', () => Custom, (onRefresh) => <CustomList component={Custom} onRefresh={onRefresh} />]
]

describe.each(lists)('%s refresh control', (_name, inner, list) => {
  const control = () => ((inner() as jest.Mock).mock.lastCall?.[0] as { refreshControl?: React.ReactElement }).refreshControl

  it('has none with nothing to refresh, as iOS would draw its spinner on any pull', () => {
    render(list(), { wrapper })
    expect(control()).toBeUndefined()
  })

  it('has one with an onRefresh', () => {
    const onRefresh = jest.fn()
    render(list(onRefresh), { wrapper })
    expect(control()?.type).toBe(RefreshControl)
    expect(control()?.props).toMatchObject({ onRefresh, refreshing: false })
  })
})
