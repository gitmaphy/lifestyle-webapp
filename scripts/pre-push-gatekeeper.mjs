#!/usr/bin/env node
/**
 * Pre-push gatekeeper (CLAUDE.md §9). Runs every quality gate and prints a summary.
 * Every check is required. There are no skip switches: a check that cannot run (for example
 * pgTAP without the local Supabase stack) fails the run with a hint on how to fix it.
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'

const isWin = process.platform === 'win32'
const results = []

/** Runs an npm-installed tool. Windows needs a shell to resolve `npx`/`npm` (.cmd shims). */
function runTool(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin })
  return res.status === 0
}

/**
 * Runs a command and captures its output. Fixed, literal args only. `viaShell` is needed on
 * Windows for npm-installed CLIs such as `supabase` (a .cmd shim).
 */
function runCapture(cmd, args, viaShell = false) {
  const res = spawnSync(cmd, args, {
    stdio: 'pipe',
    maxBuffer: 64 * 1024 * 1024,
    shell: viaShell && isWin,
  })
  return {
    ok: !res.error && res.status === 0,
    error: res.error,
    stdout: res.stdout?.toString() ?? '',
  }
}

function has(cmd) {
  return runCapture(isWin ? 'where' : 'which', [cmd]).ok
}

function check(name, fn) {
  process.stdout.write(`\n▶ ${name}\n`)
  const started = Date.now()
  const ok = fn()
  results.push({
    name,
    status: ok ? 'PASS' : 'FAIL',
    secs: ((Date.now() - started) / 1000).toFixed(1),
  })
}

const SECRET_PATTERNS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\bsk_live_[0-9a-zA-Z]{16,}/,
  /\bsb_secret_[0-9a-zA-Z_-]{16,}/,
  /\bSERVICE_ROLE(_KEY)?\b\s*[:=]\s*['"]?\S{20,}/i,
  /\bAKIA[0-9A-Z]{16}\b/,
  // Any JWT (Supabase anon and service_role keys are JWTs). Keys belong in env files, never in git.
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
]

/** Fallback scan of tracked + untracked (non-ignored) files, read from disk. */
function regexSecretScan() {
  const listed = runCapture('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
  if (!listed.ok) {
    console.error('  could not list files with git')
    return false
  }
  const files = listed.stdout
    .split('\0')
    .filter((f) => f && !f.startsWith('node_modules/') && f !== 'package-lock.json')
  let problems = 0
  for (const file of files) {
    let text
    try {
      if (statSync(file).size > 5 * 1024 * 1024) continue // binaries/large assets
      text = readFileSync(file, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') continue // deleted in the working tree
      console.error(`  could not read ${file}`)
      problems++
      continue
    }
    for (const re of SECRET_PATTERNS) {
      if (re.test(text)) {
        console.error(`  possible secret in ${file} (pattern ${re.source.slice(0, 24)}…)`)
        problems++
      }
    }
  }
  return problems === 0
}

check('Format (prettier --check)', () => runTool('npx', ['prettier', '--check', '.']))
check('Type-check (tsc -b)', () => runTool('npx', ['tsc', '-b']))
check('Lint (eslint incl. security + jsx-a11y)', () =>
  runTool('npx', ['eslint', '.', '--max-warnings=0']),
)
check('Edge Functions (deno check + deno lint)', () => {
  if (!has('deno')) {
    console.error('  deno is not installed. Install it (https://deno.com) and re-run.')
    return false
  }
  const opts = { stdio: 'inherit', cwd: 'supabase/functions', shell: isWin }
  const entries = readdirSync('supabase/functions', { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .map((d) => `${d.name}/index.ts`)
  const checked = spawnSync('deno', ['check', '--frozen', ...entries], opts).status === 0
  const linted = spawnSync('deno', ['lint'], opts).status === 0
  return checked && linted
})
check('Unit + component tests (vitest)', () => runTool('npx', ['vitest', 'run']))
check('Production build (vite build)', () => runTool('npx', ['vite', 'build']))
check('Dependency audit (npm audit, high+)', () => runTool('npm', ['audit', '--audit-level=high']))

check('Secret scan (gitleaks history + working tree, plus pattern scan)', () => {
  let ok = regexSecretScan()
  if (has('gitleaks')) {
    ok = runTool('gitleaks', ['git', '--no-banner', '--redact', '.']) && ok
    ok = runTool('gitleaks', ['git', '--no-banner', '--redact', '--pre-commit', '.']) && ok
    ok =
      runTool('gitleaks', ['git', '--no-banner', '--redact', '--pre-commit', '--staged', '.']) && ok
  } else {
    console.log('  gitleaks not installed → pattern scan only (install gitleaks for history scans)')
  }
  return ok
})

check('Database tests (pgTAP via supabase test db)', () => {
  if (!has('supabase') || !runCapture('supabase', ['status'], true).ok) {
    console.error('  local Supabase stack is not running → run `npm run db:start`, then re-run')
    return false
  }
  return runTool('supabase', ['test', 'db'])
})

check('E2E smoke (playwright, fresh build)', () => runTool('npx', ['playwright', 'test']))

console.log('\n──────── Gatekeeper summary ────────')
for (const r of results) console.log(`${r.status.padEnd(5)} ${r.name} (${r.secs}s)`)
const failed = results.filter((r) => r.status === 'FAIL')
console.log(
  `\n${failed.length ? '✖ FAILED' : '✔ PASSED'} · ${results.length - failed.length} passed · ${failed.length} failed`,
)
process.exit(failed.length ? 1 : 0)
