const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../src/engine.js');

const sampleTheme = {
  id: 'misto',
  title: 'Teste Misto',
  items: [
    { id: 'banana', name: 'Banana', crowd: 420000, aliases: ['banana prata', 'banana nanica'] },
    { id: 'maca', name: 'Maçã', crowd: 310000, aliases: ['maca verde', 'maca gala'] },
    { id: 'morango', name: 'Morango', crowd: 95000, aliases: [] },
    { id: 'abacaxi', name: 'Abacaxi', crowd: 185000, aliases: [] },
    { id: 'tangerina', name: 'Tangerina', crowd: 52000, aliases: ['mexerica'] },
    { id: 'pitaya', name: 'Pitaya', crowd: 6500, aliases: ['pitaia', 'fruta do dragao'] },
    { id: 'cupuacu', name: 'Cupuaçu', crowd: 820, aliases: ['cupuassu'] },
    { id: 'hipopotamo', name: 'Hipopótamo', crowd: 8400, aliases: [] },
    { id: 'ornitorrinco', name: 'Ornitorrinco', crowd: 240, aliases: [] },
    { id: 'pao-de-queijo', name: 'Pão de queijo', crowd: 280000, aliases: [] },
    { id: 'mangostao', name: 'Mangostão', crowd: 45, aliases: ['mangostim'] },
    { id: 'cazaquistao', name: 'Cazaquistão', crowd: 640, aliases: [] },
    { id: 'bacuri', name: 'Bacuri', crowd: 4, aliases: [] },
    { id: 'tuvalu', name: 'Tuvalu', crowd: 1, aliases: [] },
    { id: 'cambuci', name: 'Cambuci', crowd: 1, aliases: ['cambucizeiro'] },
  ],
};

describe('Engine.normalizeText & ptPhonetic', () => {
  it('removes accents, punctuation, extra whitespace and leading PT articles', () => {
    assert.equal(Engine.normalizeText('  A Maçã!  '), 'maca');
    assert.equal(Engine.normalizeText('O Cupuaçu-doce'), 'cupuacu doce');
    assert.equal(Engine.normalizeText('Um Morango'), 'morango');
  });

  it('maps common Brazilian Portuguese phonetic equivalents identically', () => {
    assert.equal(Engine.ptPhonetic('abacaxi'), Engine.ptPhonetic('abacachi'));
    assert.equal(Engine.ptPhonetic('tangerina'), Engine.ptPhonetic('tanjerina'));
    assert.equal(Engine.ptPhonetic('hipopotamo'), Engine.ptPhonetic('ipopotamo'));
    assert.equal(Engine.ptPhonetic('cazaquistao'), Engine.ptPhonetic('casakistao'));
    assert.equal(Engine.ptPhonetic('ornitorrinco'), Engine.ptPhonetic('ornitorinko'));
  });
});

describe('Engine.getZoneForCrowd', () => {
  it('maps each rarity bracket across all 12 ocean-to-core-to-monkey depth zones', () => {
    assert.equal(Engine.DEPTH_ZONES.length, 12);
    assert.equal(Engine.getZoneForCrowd(420000).zone.id, 'surface');
    assert.equal(Engine.getZoneForCrowd(95000).zone.id, 'coral');
    assert.equal(Engine.getZoneForCrowd(25000).zone.id, 'twilight');
    assert.equal(Engine.getZoneForCrowd(8500).zone.id, 'midnight');
    assert.equal(Engine.getZoneForCrowd(2400).zone.id, 'abyss');
    assert.equal(Engine.getZoneForCrowd(600).zone.id, 'hadal');
    assert.equal(Engine.getZoneForCrowd(150).zone.id, 'crust');
    assert.equal(Engine.getZoneForCrowd(45).zone.id, 'upper-mantle');
    assert.equal(Engine.getZoneForCrowd(15).zone.id, 'mantle');
    assert.equal(Engine.getZoneForCrowd(6).zone.id, 'outer-core');
    assert.equal(Engine.getZoneForCrowd(2).zone.id, 'core');
    assert.equal(Engine.getZoneForCrowd(1).zone.id, 'monkey');
    assert.equal(Engine.getZoneForCrowd(1).depthLabel, '∞ km');
  });
});

describe('Engine.evaluateAnswer — forgiving PT-BR matching', () => {
  it('accepts exact, accentless, plural, alias, and connector-omitted answers', () => {
    assert.equal(Engine.evaluateAnswer('maca', sampleTheme, new Set(), 0).item.id, 'maca');
    assert.equal(Engine.evaluateAnswer('morangos', sampleTheme, new Set(), 0).item.id, 'morango');
    assert.equal(Engine.evaluateAnswer('Fruta do Dragão', sampleTheme, new Set(), 0).item.id, 'pitaya');
    assert.equal(Engine.evaluateAnswer('pao queijo', sampleTheme, new Set(), 0).item.id, 'pao-de-queijo');
    assert.equal(Engine.evaluateAnswer('paodequeijo', sampleTheme, new Set(), 0).item.id, 'pao-de-queijo');
  });

  it('understands phonetic spelling mistakes and fast typing typos', () => {
    const cases = [
      ['abacachi', 'abacaxi'],
      ['abacxai', 'abacaxi'],
      ['tanjerina', 'tangerina'],
      ['ipopotamo', 'hipopotamo'],
      ['ipopotmo', 'hipopotamo'],
      ['ornitorico', 'ornitorrinco'],
      ['ornitorinco', 'ornitorrinco'],
      ['casakistao', 'cazaquistao'],
      ['cazaqustao', 'cazaquistao'],
      ['mangostaoo', 'mangostao'],
      ['tuavlu', 'tuvalu'],
      ['kanbusi', 'cambuci'],
      ['bakuri', 'bacuri'],
    ];

    for (const [typed, expectedId] of cases) {
      const res = Engine.evaluateAnswer(typed, sampleTheme, new Set(), 0);
      assert.equal(res.status, 'valid', `Expected "${typed}" to match "${expectedId}", got ${res.status}`);
      assert.equal(res.item.id, expectedId, `Expected "${typed}" -> "${expectedId}", got "${res.item && res.item.id}"`);
      assert.equal(res.fuzzyCorrected, true, `Expected fuzzyCorrected=true for "${typed}"`);
    }
  });

  it('blocks canonical duplicates even across accents, typos, plurals, or aliases', () => {
    const used = new Set(['pitaya', 'maca', 'hipopotamo']);
    assert.equal(Engine.evaluateAnswer('pitaia', sampleTheme, used, 2).status, 'duplicate');
    assert.equal(Engine.evaluateAnswer('Maçãs', sampleTheme, used, 2).status, 'duplicate');
    assert.equal(Engine.evaluateAnswer('ipopotamo', sampleTheme, used, 2).status, 'duplicate');
  });

  it('still rejects empty, 1-char, gibberish, or unrelated words', () => {
    assert.equal(Engine.evaluateAnswer('   ', sampleTheme, new Set(), 0).status, 'empty');
    assert.equal(Engine.evaluateAnswer('a', sampleTheme, new Set(), 0).status, 'empty');
    assert.equal(Engine.evaluateAnswer('paralelepipedo', sampleTheme, new Set(), 0).status, 'invalid');
    assert.equal(Engine.evaluateAnswer('sapato', sampleTheme, new Set(), 0).status, 'invalid');
    assert.equal(Engine.evaluateAnswer('computador', sampleTheme, new Set(), 0).status, 'invalid');
    assert.equal(Engine.evaluateAnswer('xyzqwert', sampleTheme, new Set(), 0).status, 'invalid');
  });

  it('triggers secret monkey level and bonus on exact 1-in-1,000,000 answer', () => {
    const res = Engine.evaluateAnswer('cambuci', sampleTheme, new Set(), 2);
    assert.equal(res.status, 'valid');
    assert.equal(res.zone.id, 'monkey');
    assert.equal(res.secretUnlocked, true);
    assert.ok(res.score.totalPoints >= 2000);
    assert.equal(res.score.nextStreak, 3);
  });

  it('resets streak on obvious answers and increments streak on uncommon+ answers', () => {
    const good = Engine.evaluateAnswer('cupuacu', sampleTheme, new Set(), 2);
    assert.equal(good.score.nextStreak, 3);
    assert.ok(good.score.multiplier > 1);

    const obvious = Engine.evaluateAnswer('banana', sampleTheme, new Set(), 3);
    assert.equal(obvious.score.nextStreak, 0);
    assert.equal(obvious.score.multiplier, 1);
  });
});

describe('Engine.pickPearls', () => {
  it('returns rare unguessed items excluding already used answers', () => {
    const pearls = Engine.pickPearls(sampleTheme, new Set(['cambuci', 'tuvalu']), 2);
    assert.equal(pearls.length, 2);
    assert.ok(pearls.every((p) => p.id !== 'cambuci' && p.id !== 'tuvalu'));
    assert.equal(pearls[0].id, 'bacuri');
  });
});

describe('DiveRenderer.suspenseDecelEase', () => {
  it('strictly decelerates so the submarine moves much slower as it nears the destination', () => {
    const { suspenseDecelEase } = require('../src/dive.js');
    assert.equal(suspenseDecelEase(0), 0);
    assert.equal(suspenseDecelEase(1), 1);
    const firstThird = suspenseDecelEase(0.33) - suspenseDecelEase(0);
    const midThird = suspenseDecelEase(0.66) - suspenseDecelEase(0.33);
    const lastThird = suspenseDecelEase(1.0) - suspenseDecelEase(0.66);
    assert.ok(firstThird > midThird, `Expected firstThird (${firstThird}) > midThird (${midThird})`);
    assert.ok(midThird > lastThird, `Expected midThird (${midThird}) > lastThird (${lastThird})`);
  });
});
