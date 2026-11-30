import { designBoundariesPlugin } from './scripts/check-design.mjs'

export default {
  extends: ['stylelint-config-standard'],
  ignoreFiles: ['legacy/**', 'dist/**', 'dist-standalone/**', 'node_modules/**'],
  plugins: [designBoundariesPlugin],
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  rules: {
    'design-system/boundaries': true,
    'custom-property-pattern': '^ds-',
    'no-descending-specificity': null,
    'selector-class-pattern': null,
  },
}
