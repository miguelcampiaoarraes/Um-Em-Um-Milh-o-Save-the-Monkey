const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../src/engine.js');
const { THEMES, getThemeById } = require('../src/data/themes-index.js');

describe('Themes Dataset Integrity (32 Themes)', () => {
  it('contains 32 themes with unique IDs and 3000+ total curated items', () => {
    assert.equal(THEMES.length, 32);
    const ids = new Set(THEMES.map((t) => t.id));
    assert.equal(ids.size, 32);

    let totalItems = 0;
    for (const theme of THEMES) {
      assert.ok(theme.items.length >= 80, `${theme.id} has only ${theme.items.length} items`);
      totalItems += theme.items.length;
    }
    assert.ok(totalItems >= 3000, `Expected 3000+ items, got ${totalItems}`);
  });

  it('covers all 12 depth zones (including Hadal, Crust, Crystal Caverns, Outer/Inner Core and Secret Monkey) in every single theme', () => {
    const all12 = [
      'surface',
      'coral',
      'twilight',
      'midnight',
      'abyss',
      'hadal',
      'crust',
      'upper-mantle',
      'mantle',
      'outer-core',
      'core',
      'monkey',
    ];
    for (const theme of THEMES) {
      const zoneCounts = {};
      for (const item of theme.items) {
        assert.ok(
          Number.isInteger(item.crowd) && item.crowd >= 1 && item.crowd <= 500000,
          `Invalid crowd ${item.crowd} on ${theme.id}/${item.name}`
        );
        const z = Engine.getZoneForCrowd(item.crowd).zone.id;
        zoneCounts[z] = (zoneCounts[z] || 0) + 1;
      }
      for (const expectedZone of all12) {
        assert.ok(
          (zoneCounts[expectedZone] || 0) >= 2,
          `${theme.id} needs >=2 items in zone "${expectedZone}", got ${zoneCounts[expectedZone] || 0}`
        );
      }
    }
  });

  it('has no conflicting duplicate canonical IDs in any theme', () => {
    for (const theme of THEMES) {
      const ids = new Set();
      for (const item of theme.items) {
        assert.ok(!ids.has(item.id), `Duplicate ID ${item.id} in ${theme.id}`);
        ids.add(item.id);
      }
    }
  });

  it('resolves iconic exact queries AND messy Portuguese typos across old and new themes', () => {
    const checks = [
      ['paises', 'eua', 'estados-unidos', 'surface'],
      ['paises', 'tuavlu', 'tuvalu', 'monkey'],
      ['frutas', 'abacachi', 'abacaxi', 'surface'],
      ['frutas', 'cambuci', 'cambuci', 'monkey'],
      ['animais', 'ipopotamo', 'hipopotamo', 'midnight'],
      ['animais', 'ornitorico', 'ornitorrinco', 'crust'],
      ['elementos', 'oganesono', 'oganessonio', 'monkey'],
      ['dinossauros', 'tiranosauro', 'tiranossauro', 'surface'],
      ['dinossauros', 'anomalokaris', 'anomalocaris', 'monkey'],
      ['legumes', 'beringela', 'berinjela', 'twilight'],
      ['bebidas', 'ximarao', 'chimarrao', 'midnight'],
      ['cachorros', 'shitzu', 'shih-tzu', 'coral'],
      ['cachorros', 'xoloitzcuitle', 'pelado-mexicano', 'outer-core'],
      ['videogames', 'mincraft', 'minecraft', 'surface'],
      ['videogames', 'katamari damaci', 'katamari-damacy', 'monkey'],
      ['mitologia', 'quetzalcoat', 'quetzalcoatl', 'outer-core'],
      ['espaco', 'betelgeuze', 'betelgeuse', 'hadal'],
      ['sentimentos', 'ekuanimidade', 'equanimidade', 'monkey'],
    ];

    for (const [themeId, input, expectedId, expectedZone] of checks) {
      const theme = getThemeById(themeId);
      const res = Engine.evaluateAnswer(input, theme, new Set(), 0);
      assert.equal(res.status, 'valid', `Expected "${input}" valid in ${themeId}, got ${res.status}`);
      assert.equal(res.item.id, expectedId, `Expected "${input}" -> "${expectedId}", got "${res.item.id}"`);
      assert.equal(res.zone.id, expectedZone);
    }
  });
});
