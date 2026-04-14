export type { ThemeColors } from './dark.js'
export { DARK_THEME } from './dark.js'
export { LIGHT_THEME } from './light.js'

import type { ThemeColors } from './dark.js'
import { DARK_THEME } from './dark.js'
import { LIGHT_THEME } from './light.js'

export type ThemeName = 'dark' | 'light'

export const THEMES: Record<ThemeName, ThemeColors> = {
  dark: DARK_THEME,
  light: LIGHT_THEME,
}

let activeTheme: ThemeColors = DARK_THEME

export function getTheme(): ThemeColors {
  return activeTheme
}

export function setTheme(name: ThemeName): void {
  activeTheme = THEMES[name]
}
