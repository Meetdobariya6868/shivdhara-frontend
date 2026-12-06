// Pure helpers for the deploy pipeline (.github/workflows/deploy.yml).
// The backend repo has the same rules in PHP (deploy/lib/functions.php).

const KEY_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm

/**
 * Find the deploy target whose `branch` matches.
 * @param {Record<string, {branch: string, mode: string, url: string, require_same_as: string|null}>} targets
 * @param {string} branch
 */
export function resolveTarget(targets, branch) {
  for (const [name, entry] of Object.entries(targets)) {
    if (entry.branch === branch) return { name, ...entry }
  }
  throw new Error(
    `No deploy target for branch '${branch}'. Only branches listed in deploy/targets.json deploy.`,
  )
}

/** Key names in .env-style text, first-seen order; comment lines ignored. */
export function envKeys(text) {
  return [...new Set([...text.matchAll(KEY_LINE)].map((match) => match[1]))]
}

/** Keys of the example text that the mode text lacks, in example order. */
export function missingEnvKeys(exampleText, modeText) {
  const present = new Set(envKeys(modeText))
  return envKeys(exampleText).filter((key) => !present.has(key))
}
