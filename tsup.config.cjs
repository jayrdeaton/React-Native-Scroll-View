// Two entries: the full barrel, and ./fading by itself, so an app that only wants FadingScrollView loads none of the
// header system (nor react-native-keyboard-controller, which only the barrel needs). The barrel doesn't re-export it:
// the CommonJS build has no shared chunks, so it would hold a second copy with a maskedView config of its own.
module.exports = require('@infinitetoken/tsconfig/tsup/lib')(['src/index.ts', 'src/fading/index.ts'])
