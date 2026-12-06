// Deploy pipeline CLI (see .github/workflows/deploy.yml).
//   node scripts/deploy/cli.mjs resolve <branch>   → key=value lines for $GITHUB_OUTPUT
//   node scripts/deploy/cli.mjs check-env <mode>   → fails if .env.<mode> lacks a key from .env.example
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { missingEnvKeys, resolveTarget } from './lib.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const read = (path) => readFileSync(root + path, 'utf8')

function fail(message) {
  console.error(`ERROR: ${message}`)
  process.exit(1)
}

const [command, arg = ''] = process.argv.slice(2)

try {
  if (command === 'resolve') {
    const target = resolveTarget(JSON.parse(read('deploy/targets.json')), arg)
    for (const key of ['name', 'mode', 'url', 'require_same_as']) {
      console.log(`${key}=${target[key] ?? ''}`)
    }
  } else if (command === 'check-env') {
    if (!/^[a-z0-9-]+$/.test(arg)) fail('usage: check-env <mode>')
    if (!existsSync(`${root}.env.${arg}`)) fail(`.env.${arg} not found`)
    const missing = missingEnvKeys(read('.env.example'), read(`.env.${arg}`))
    if (missing.length > 0)
      fail(`.env.${arg} is missing: ${missing.join(', ')}`)
    console.log(`.env.${arg} has every key from .env.example.`)
  } else {
    fail(
      'usage: node scripts/deploy/cli.mjs resolve <branch> | check-env <mode>',
    )
  }
} catch (error) {
  fail(error.message)
}
