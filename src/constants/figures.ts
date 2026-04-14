const isDarwin = process.platform === 'darwin'

// Status circle — better vertical alignment on macOS
export const BLACK_CIRCLE = isDarwin ? '⏺' : '●'
export const BULLET_OPERATOR = '∙'

// Spinner glyph frames
export function getSpinnerFrames(): string[] {
  if (process.env.TERM === 'xterm-ghostty') {
    return ['·', '✢', '✳', '✶', '✻', '*']
  }
  return isDarwin
    ? ['·', '✢', '✳', '✶', '✻', '✽']
    : ['·', '✢', '*', '✶', '✻', '✽']
}

// Effort levels
export const EFFORT_LOW = '○'
export const EFFORT_MEDIUM = '◐'
export const EFFORT_HIGH = '●'
export const EFFORT_MAX = '◉'

// Media/trigger status
export const PLAY_ICON = '>'
export const PAUSE_ICON = '||'

// Review status
export const DIAMOND_OPEN = '◇'
export const DIAMOND_FILLED = '◆'

// Text formatting
export const BLOCKQUOTE_BAR = '|'
export const HEAVY_HORIZONTAL = '-'

// Arrows
export const UP_ARROW = '^'
export const DOWN_ARROW = 'v'
export const LIGHTNING_BOLT = '*'

// Streaming cursor
export const STREAMING_CURSOR = '|'

// Response connector (tool result)
export const RESPONSE_CONNECTOR = '└'

// Permission / mode indicators
export const CHEVRON_RIGHT = '>'
export const DOUBLE_CHEVRON = '>>'

// User prompt
export const USER_PROMPT = '>'

// Checkboxes
export const CHECKBOX_EMPTY = '☐'
export const CHECKBOX_CHECKED = '☑'

// Scroll indicator
export const SCROLL_UP = '^'
export const SCROLL_DOWN = 'v'
