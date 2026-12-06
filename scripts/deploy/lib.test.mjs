// Tests for the deploy helper used by .github/workflows/deploy.yml.
// Run: npm run test:deploy
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { envKeys, missingEnvKeys, resolveTarget } from './lib.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const read = (path) => readFileSync(root + path, 'utf8')
const realTargets = () => JSON.parse(read('deploy/targets.json'))

const targets = {
  uat: { branch: 'uat', mode: 'uat', url: 'https://u', require_same_as: null },
  production: {
    branch: 'main',
    mode: 'production',
    url: 'https://p',
    require_same_as: 'uat',
  },
}

test('resolveTarget maps uat and main to their environments', () => {
  assert.deepEqual(
    {
      name: resolveTarget(targets, 'uat').name,
      mode: resolveTarget(targets, 'uat').mode,
    },
    { name: 'uat', mode: 'uat' },
  )
  const production = resolveTarget(targets, 'main')
  assert.equal(production.name, 'production')
  assert.equal(production.mode, 'production')
  assert.equal(production.require_same_as, 'uat')
})

test('resolveTarget throws for a branch that does not deploy', () => {
  assert.throws(
    () => resolveTarget(targets, 'feature/x'),
    /deploy\/targets\.json/,
  )
})

test('envKeys skips comments and blank lines', () => {
  assert.deepEqual(envKeys('A=1\n# B=2\n\n export C="x y"\nD=\nA=again'), [
    'A',
    'C',
    'D',
  ])
})

test('missingEnvKeys lists absent example keys in example order', () => {
  assert.deepEqual(missingEnvKeys('A=\nB=\nC=', 'C=1'), ['A', 'B'])
  assert.deepEqual(missingEnvKeys('A=\n# Z=\nB=', 'B=1\nA=2\nEXTRA=3'), [])
})

test('real targets hold only public keys (this repo is public)', () => {
  const allowed = ['branch', 'mode', 'url', 'require_same_as']
  for (const [name, entry] of Object.entries(realTargets())) {
    assert.deepEqual(
      Object.keys(entry).filter((key) => !allowed.includes(key)),
      [],
      `non-public key in target '${name}'`,
    )
  }
  assert.equal(resolveTarget(realTargets(), 'main').require_same_as, 'uat')
})

test('every mode file has every key from .env.example', () => {
  assert.deepEqual(missingEnvKeys(read('.env.example'), read('.env.uat')), [])
  assert.deepEqual(
    missingEnvKeys(read('.env.example'), read('.env.production')),
    [],
  )
})

test('mode files point at the right API', () => {
  assert.match(
    read('.env.uat'),
    /^VITE_API_URL=https:\/\/api\.uat\.shivdharamarbo\.com\/api$/m,
  )
  assert.match(
    read('.env.production'),
    /^VITE_API_URL=https:\/\/api\.shivdharamarbo\.com\/api$/m,
  )
})

test('the SPA rewrite ships inside every build', () => {
  assert.match(read('public/.htaccess'), /RewriteRule \. \/index\.html/)
})
