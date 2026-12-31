import { createModuleConfig } from '@rific/core'
import type { ComponentType, ReactElement, ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

// Minimal local shape of @react-native-masked-view/masked-view's default export: the optional peer's
// real types are never imported, so a consumer that never installed it doesn't need them.
export type MaskedViewComponent = ComponentType<{ children?: ReactNode; maskElement: ReactElement; style?: StyleProp<ViewStyle> }>
// Any class is taken too: under React Native's strict types, masked-view 0.3.2's own declaration loses everything it
// inherits from Component (no props, no render), so its MaskedView matches no component type.
export type MaskedViewModule = MaskedViewComponent | (abstract new (...args: never[]) => object)

export type FadingScrollConfig = {
  /** Injects @react-native-masked-view/masked-view so `<FadingScrollView>` can fade its content on iOS. Pass `import MaskedView from '@react-native-masked-view/masked-view'`; omit to have it scroll without the fade there (Android and web never need it). */
  maskedView?: MaskedViewModule
}

// App-wide startup config, the same as ScrollViewConfig. It's a config of its own, not another field on
// that one, so this entry point loads nothing of the main one.
const fadingScrollConfig = createModuleConfig<FadingScrollConfig>()

export const configureFadingScroll = fadingScrollConfig.configure
export const getFadingScrollConfig = fadingScrollConfig.getConfig
export const FadingScrollConfigProvider = fadingScrollConfig.Provider

export type FadingScrollConfigProviderProps = FadingScrollConfig & { children: ReactNode }
