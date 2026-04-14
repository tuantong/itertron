import React, { useState, useEffect, useMemo } from 'react'
import { Box, Text } from 'ink'
import { getSpinnerFrames } from '../../constants/figures.js'
import { getRandomSpinnerVerb } from '../../constants/spinnerVerbs.js'
import { theme } from '../../constants/theme.js'

const SPINNER_FRAMES = (() => {
  const chars = getSpinnerFrames()
  return [...chars, ...[...chars].reverse()]
})()

const FRAME_INTERVAL_MS = 80
const DOT_INTERVAL_MS = 400
const DOT_FRAMES = ['...', '..', '.', '']

interface SpinnerProps {
  /** Override the label text */
  label?: string
}

export function Spinner({ label }: SpinnerProps) {
  const [frame, setFrame] = useState(0)
  const [dotFrame, setDotFrame] = useState(0)
  const verb = useMemo(() => getRandomSpinnerVerb(), [])

  useEffect(() => {
    const id = setInterval(() => {
      setFrame((f) => (f + 1) % SPINNER_FRAMES.length)
    }, FRAME_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const id = setInterval(() => {
      setDotFrame((f) => (f + 1) % DOT_FRAMES.length)
    }, DOT_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  const glyph = SPINNER_FRAMES[frame % SPINNER_FRAMES.length]
  const dots = DOT_FRAMES[dotFrame % DOT_FRAMES.length]
  const displayLabel = label ?? `${verb}${dots}`

  return (
    <Box>
      <Text color={theme.accent}>{glyph} </Text>
      <Text color={theme.accent}>{displayLabel}</Text>
    </Box>
  )
}
