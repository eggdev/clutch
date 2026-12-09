import { expect, test } from 'bun:test';

import { apiKeyCopyView } from '@repo/design-system/ui/block-api-keys-copy';

const at = (state: 'idle' | 'copied' | 'failed') => ({ state, generation: 1 });

test('the copy button says Copy, Copied and Copy failed by default, and names the secret', () => {
  expect(apiKeyCopyView(at('idle'), 'Copy secret')).toEqual({
    copied: false,
    failed: false,
    word: 'Copy',
    name: 'Copy secret',
    status: '',
  });
  expect(apiKeyCopyView(at('copied'), 'Copy secret')).toMatchObject({
    word: 'Copied',
    name: 'Copied: Copy secret',
    status: 'Copied',
  });
  expect(apiKeyCopyView(at('failed'), 'Copy secret')).toMatchObject({
    word: 'Copy failed',
    name: 'Copy failed: Copy secret',
    status: 'Copy failed',
  });
});

test('a block passes its own words for each state', () => {
  const labels = { copy: 'Copier', copied: 'Copié', failed: 'Échec de la copie' };
  expect(apiKeyCopyView(at('idle'), 'Copier la clé', labels).word).toBe('Copier');
  expect(apiKeyCopyView(at('copied'), 'Copier la clé', labels)).toMatchObject({
    word: 'Copié',
    name: 'Copié: Copier la clé',
    status: 'Copié',
  });
  expect(apiKeyCopyView(at('failed'), 'Copier la clé', labels).word).toBe('Échec de la copie');
});
