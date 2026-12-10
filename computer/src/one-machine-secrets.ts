// One machine (`npm start`) has no gateway to keep secrets, so a session's
// secrets and variables come from this process's environment: the names in
// SECRETS (comma-separated, REVYL_API_KEY by default) are secrets, redacted
// from everything posted, and every REVYL_MAC_<NAME> is a variable, as
// `!var` would set it on a team's computer.

import type { SessionSecret } from './protocol.js';

export function envSecrets(env: Record<string, string | undefined>): SessionSecret[] {
  const names = (env.SECRETS ?? 'REVYL_API_KEY').split(',').map((n) => n.trim()).filter(Boolean);
  const secrets = names.flatMap((name) => (env[name] ? [{ name, value: env[name], scope: 'workspace' as const }] : []));
  const variables = Object.entries(env)
    .filter(([name, value]) => /^REVYL_MAC_[A-Z0-9_]+$/.test(name) && value)
    .map(([name, value]) => ({ name, value: value!, scope: 'workspace' as const, variable: true }));
  return [...secrets, ...variables];
}
