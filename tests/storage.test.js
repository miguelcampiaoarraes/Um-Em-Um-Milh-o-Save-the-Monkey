const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createStorage } = require('../src/storage.js');

function memoryStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

describe('Storage', () => {
  it('tracks high scores, deepest level, and Secret Monkey unlock cleanly', () => {
    const storage = createStorage(memoryStore());
    const init = storage.load();
    assert.equal(init.secretMonkeyUnlocked, false);
    assert.equal(init.bestScores.challenge, 0);

    const afterRare = storage.recordAnswer(
      {
        item: { name: 'Tuvalu', crowd: 1 },
        zone: { id: 'monkey', level: 7 },
        secretUnlocked: true,
      },
      'Países do Mundo'
    );
    assert.equal(afterRare.secretMonkeyUnlocked, true);
    assert.equal(afterRare.monkeyFinds, 1);
    assert.equal(afterRare.deepestLevel, 7);
    assert.equal(afterRare.rarestCrowd, 1);

    const end1 = storage.recordGameEnd('challenge', 'paises', 4200);
    assert.equal(end1.isNewModeBest, true);
    assert.equal(end1.data.bestScores.challenge, 4200);

    const end2 = storage.recordGameEnd('challenge', 'paises', 2100);
    assert.equal(end2.isNewModeBest, false);
    assert.equal(end2.data.bestScores.challenge, 4200);
  });

  it('survives corrupted localStorage payloads gracefully', () => {
    const broken = {
      getItem: () => '{not-valid-json',
      setItem: () => {},
    };
    const storage = createStorage(broken);
    const data = storage.load();
    assert.equal(data.gamesPlayed, 0);
    assert.equal(data.secretMonkeyUnlocked, false);
  });
});
