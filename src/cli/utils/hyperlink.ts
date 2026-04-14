import chalk from 'chalk'
import supportsHyperlinksLib from 'supports-hyperlinks'

// Additional terminals that support OSC 8 hyperlinks but aren't detected by supports-hyperlinks.
const ADDITIONAL_HYPERLINK_TERMINALS = [
  'ghostty', 'Hyper', 'kitty', 'alacritty', 'iTerm.app', 'iTerm2',
]

let cachedSupport: boolean | undefined

export function supportsHyperlinks(): boolean {
  if (cachedSupport !== undefined) return cachedSupport

  if (supportsHyperlinksLib.stdout) {
    cachedSupport = true
    return true
  }

  const env = process.env

  const termProgram = env['TERM_PROGRAM']
  if (termProgram && ADDITIONAL_HYPERLINK_TERMINALS.includes(termProgram)) {
    cachedSupport = true
    return true
  }

  // LC_TERMINAL is preserved inside tmux where TERM_PROGRAM is overwritten
  const lcTerminal = env['LC_TERMINAL']
  if (lcTerminal && ADDITIONAL_HYPERLINK_TERMINALS.includes(lcTerminal)) {
    cachedSupport = true
    return true
  }

  const term = env['TERM']
  if (term?.includes('kitty')) {
    cachedSupport = true
    return true
  }

  cachedSupport = false
  return false
}

// OSC 8 hyperlink escape sequences (BEL terminator — more widely supported)
const OSC8_START = '\x1b]8;;'
const OSC8_END = '\x07'

/**
 * Create a clickable hyperlink using OSC 8 escape sequences.
 * Falls back to plain URL text if the terminal doesn't support hyperlinks.
 */
export function createHyperlink(url: string, content?: string): string {
  if (!supportsHyperlinks()) {
    return url
  }
  const displayText = content ?? url
  const coloredText = chalk.blue(displayText)
  return `${OSC8_START}${url}${OSC8_END}${coloredText}${OSC8_START}${OSC8_END}`
}
