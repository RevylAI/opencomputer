// Project skills Calvin gives every session: markdown files under
// src/runner/skills/, written into the session directory's .claude/skills/
// before the harness starts (it loads project settings, so Claude Code lists
// them). Written on every start, so a Calvin update reaches running sessions
// at their next harness start; skills Calvin no longer ships are removed, by
// the manifest of what it wrote last time. A session directory is normally
// not a git repository, but a developer's WORKDIR can be one, so what is
// written is also excluded there (.git/info/exclude), never committed. A
// workspace fork also gets settings hiding bundled skills (skill-settings.ts),
// and links to its repositories' own skills (repo-skills.ts). A skill whose
// front matter has `requires-env: NAME` is written only while NAME is set in
// the session's environment (a secret such as REVYL_API_KEY), so an optional
// integration stays out of sessions that have no key for it; the line itself is
// not copied. The runner writes skills again when the session's secrets change.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { log } from '../log.js';
import { linkRepoSkills, REPO_MANIFEST } from './repo-skills.js';
import { hideBundledSkills } from './skill-settings.js';

const SOURCE = path.join(import.meta.dirname, 'skills');
/** Under `.claude/skills/`: the names Calvin wrote, so renamed or dropped ones are removed. */
const MANIFEST = '.calvin-skills';

/** `<cwd>/.claude/skills/<name>/SKILL.md` for every `skills/<name>.md`. Synchronous: the harness scans them as it starts. Never throws. */
export function ensureSkills(cwd: string, source = SOURCE, env: NodeJS.ProcessEnv = process.env): string[] {
  const written: string[] = [];
  try {
    const root = path.join(cwd, '.claude', 'skills');
    mkdirSync(root, { recursive: true });
    const skills = readdirSync(source)
      .filter((f) => f.endsWith('.md'))
      .map((f) => ({ name: f.slice(0, -3), text: readFileSync(path.join(source, f), 'utf8') }))
      .filter(({ text }) => {
        const need = requiredEnv(text);
        return !need || Boolean(env[need]);
      });
    const names = skills.map((k) => k.name);
    for (const stale of previous(root).filter((n) => !names.includes(n))) rmSync(path.join(root, stale), { recursive: true, force: true });
    for (const { name, text } of skills) {
      mkdirSync(path.join(root, name), { recursive: true });
      writeFileSync(path.join(root, name, 'SKILL.md'), text.replace(REQUIRES_ENV, ''));
      written.push(name);
    }
    writeFileSync(path.join(root, MANIFEST), written.map((n) => `${n}\n`).join(''));
    linkRepoSkills(cwd); // and the skills the session's repositories commit (repo-skills.ts)
    gitExclude(cwd, [...written.map((n) => `.claude/skills/${n}/`), `.claude/skills/${MANIFEST}`, '.claude/skills/*--*', `.claude/skills/${REPO_MANIFEST}`]);
  } catch (e) {
    log.warn(`skills: ${(e as Error).message}`);
  }
  hideBundledSkills(cwd); // a workspace fork's settings hide bundled skills of no use there (skill-settings.ts)
  return written;
}

/** `requires-env: NAME` in a skill's front matter. */
const REQUIRES_ENV = /^requires-env: *([A-Z][A-Z0-9_]*) *\n/m;

function requiredEnv(text: string): string | undefined {
  const front = text.startsWith('---\n') ? text.slice(0, text.indexOf('\n---', 4) + 1) : '';
  return REQUIRES_ENV.exec(front)?.[1];
}

function previous(root: string): string[] {
  try {
    return readFileSync(path.join(root, MANIFEST), 'utf8').split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

/** When `cwd` is a git repository, keep Calvin's files out of its commits without touching tracked files. */
function gitExclude(cwd: string, entries: string[]) {
  const git = path.join(cwd, '.git');
  if (!existsSync(git)) return;
  const file = path.join(git, 'info', 'exclude');
  const have = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const add = entries.filter((e) => !have.split('\n').includes(e));
  if (!add.length) return;
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, `${have && !have.endsWith('\n') ? '\n' : ''}${add.join('\n')}\n`);
}
