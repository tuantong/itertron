import React from 'react'
import { Text } from 'ink'
import { theme } from '../../constants/theme.js'
import { BLACK_CIRCLE } from '../../constants/figures.js'
import { useBlink } from '../hooks/useBlink.js'

interface ToolUseLoaderProps {
  isError: boolean
  isUnresolved: boolean
  shouldAnimate: boolean
}

export function ToolUseLoader({ isError, isUnresolved, shouldAnimate }: ToolUseLoaderProps) {
  const isVisible = useBlink(shouldAnimate && isUnresolved)

  const color = isError
    ? theme.error
    : isUnresolved
      ? theme.inactive
      : theme.success

  return (
    <Text color={color}>
      {isVisible ? BLACK_CIRCLE : ' '}
    </Text>
  )
}
