// Tests for the server-side pieces of the deploy: the target-folder guard, the rsync
// excludes and the Apache config shipped in every build.
// Run: npm run test:deploy
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const read = (path) => readFileSync(root + path, 'utf8')
const guard = join(root, 'deploy/server/check-target.sh')
const MARKER = 'shivdhara-frontend:uat'

// Runs the guard exactly like the workflow does: script on stdin, args after `bash -s --`.
const runGuard = (...args) =>
  spawnSync('bash', ['-s', '--', ...args], {
    input: readFileSync(guard),
    encoding: 'utf8',
  })

const webRoot = ({ marker = MARKER, files = ['index.html'] } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'webroot-'))
  if (marker !== null) writeFileSync(join(dir, '.deploy-target'), `${marker}\n`)
  for (const name of files) {
    if (name.endsWith('/')) mkdirSync(join(dir, name), { recursive: true })
    else writeFileSync(join(dir, name), 'x')
  }
  return dir.replaceAll('\\', '/')
}

test('guard accepts the web folder that carries this environment marker', () => {
  const result = runGuard(webRoot(), MARKER)
  assert.equal(result.status, 0, result.stderr)
})

test('guard refuses a folder that does not exist', () => {
  assert.equal(runGuard(webRoot() + '/missing', MARKER).status, 1)
})

test('guard refuses a folder without a marker', () => {
  const result = runGuard(webRoot({ marker: null }), MARKER)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /\.deploy-target/)
})

test('guard refuses a folder marked for another environment', () => {
  assert.equal(
    runGuard(webRoot({ marker: 'shivdhara-frontend:production' }), MARKER)
      .status,
    1,
  )
})

for (const foreign of [
  'artisan',
  '.env',
  'storage/',
  'vendor/',
  'wp-config.php',
]) {
  test(`guard refuses a marked folder that also holds ${foreign} (another app)`, () => {
    assert.equal(
      runGuard(webRoot({ files: ['index.html', foreign] }), MARKER).status,
      1,
    )
  })
}

test('guard refuses when arguments are missing', () => {
  assert.equal(runGuard(webRoot()).status, 1)
  assert.equal(runGuard().status, 1)
})

test('rsync excludes protect the marker and use no trailing slashes', () => {
  const lines = read('deploy/rsync-excludes.txt')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  assert.ok(lines.includes('/.deploy-target'))
  assert.ok(lines.includes('/.well-known'))
  // "/x/" only matches a directory; a symlink of that name would be deleted by --delete.
  for (const line of lines)
    assert.ok(!line.endsWith('/'), `exclude '${line}' ends with '/'`)
})

test('.htaccess forces HTTPS, falls back to index.html and never caches index.html', () => {
  const htaccess = read('public/.htaccess')
  assert.match(htaccess, /RewriteCond %\{HTTPS\} off/)
  assert.match(htaccess, /RewriteRule \. \/index\.html \[L\]/)
  assert.match(htaccess, /no-cache, no-store, must-revalidate/)
  assert.match(htaccess, /max-age=31536000, immutable/)
})
