import { describe, expect, it } from 'vitest';
import { envSecrets } from './one-machine-secrets.js';

describe('envSecrets', () => {
  it('takes REVYL_API_KEY as a secret and REVYL_MAC_ names as variables', () => {
    expect(envSecrets({ REVYL_API_KEY: 'rvl-key-123', REVYL_MAC_BUILD: 'id-1', REVYL_MAC_: 'x', PATH: '/bin' })).toEqual([
      { name: 'REVYL_API_KEY', value: 'rvl-key-123', scope: 'workspace' },
      { name: 'REVYL_MAC_BUILD', value: 'id-1', scope: 'workspace', variable: true },
    ]);
  });

  it('takes the secrets SECRETS names, skipping unset ones', () => {
    expect(envSecrets({ SECRETS: 'A_KEY, B_KEY', A_KEY: 'value-a' })).toEqual([{ name: 'A_KEY', value: 'value-a', scope: 'workspace' }]);
  });
});
