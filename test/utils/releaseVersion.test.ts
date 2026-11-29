import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Release version configuration', () => {
  it('parses a real release version (not 1.0.0) from CHANGELOG.md', () => {
    const changelog = fs.readFileSync(path.resolve('CHANGELOG.md'), 'utf8')
    const match = changelog.match(/#+\s+\[?(\d+\.\d+\.\d+)\]?.*?\((\d{4}-\d{2}-\d{2})\)/)

    expect(match).not.toBeNull()
    expect(match?.[1]).not.toBe('1.0.0')
  })

  it('does not hardcode a 1.0.0 fallback for NUXT_PUBLIC_APP_VERSION in the deploy workflow', () => {
    const workflow = fs.readFileSync(path.resolve('.github/workflows/release-and-deploy.yml'), 'utf8')
    expect(workflow).not.toContain("needs.release.outputs.version || '1.0.0'")
  })
})
