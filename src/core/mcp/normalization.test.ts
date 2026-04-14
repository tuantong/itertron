import { describe, it, expect } from 'vitest'
import { normalizeNameForMCP } from './normalization'

describe('normalizeNameForMCP', () => {
  it('passes through simple alphanumeric names', () => {
    expect(normalizeNameForMCP('my-server')).toBe('my-server')
    expect(normalizeNameForMCP('server123')).toBe('server123')
  })

  it('replaces dots with underscores', () => {
    expect(normalizeNameForMCP('my.server.name')).toBe('my_server_name')
  })

  it('replaces spaces with underscores', () => {
    expect(normalizeNameForMCP('my server')).toBe('my_server')
  })

  it('replaces special characters with underscores', () => {
    expect(normalizeNameForMCP('my@server!name')).toBe('my_server_name')
  })

  it('preserves hyphens and underscores', () => {
    expect(normalizeNameForMCP('my_server-name')).toBe('my_server-name')
  })

  it('handles empty string', () => {
    expect(normalizeNameForMCP('')).toBe('')
  })
})
