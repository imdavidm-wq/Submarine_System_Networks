// Self-check gate. Claude Code runs this when it finishes a turn (Stop hook in .claude/settings.json).
// It runs `npm run check:fast`. If that fails, it exits with code 2 and prints the failure,
// which sends Claude back to fix it before handing over. It only does this once per turn
// (stop_hook_active) so a problem Claude cannot fix is reported to you instead of looping.
// Run it yourself any time: `node scripts/claude-gate.mjs`.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* run by hand: no stdin */ }
if (input.stop_hook_active) process.exit(0);

const pkg = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : {};
if (!pkg.scripts?.['check:fast']) process.exit(0);

// Skip when nothing has changed since the last commit: no point checking a read-only turn.
const diff = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (diff.status === 0 && diff.stdout.trim() === '') process.exit(0);

const run = spawnSync('npm', ['run', '--silent', 'check:fast'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (run.status === 0) process.exit(0);

const tail = s => (s || '').split('\n').slice(-40).join('\n');
process.stderr.write(
  'GATE FAILED: `npm run check:fast` did not pass. Fix the cause (not the test) and re-run it, ' +
  'or explain to David why it cannot pass.\n\n' + tail(run.stdout) + '\n' + tail(run.stderr) + '\n'
);
process.exit(2);
