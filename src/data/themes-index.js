(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Engine = isNode ? require('../engine.js') : root.UmEmUmMilhao.Engine;
  const part1 = isNode ? require('./themes-part1.js') : root.UmEmUmMilhao.THEMES_PART1;
  const part2 = isNode ? require('./themes-part2.js') : root.UmEmUmMilhao.THEMES_PART2;
  const part3 = isNode ? require('./themes-part3.js') : root.UmEmUmMilhao.THEMES_PART3;
  const part4 = isNode ? require('./themes-part4.js') : root.UmEmUmMilhao.THEMES_PART4;

  function hydrateTheme(raw) {
    const seen = new Set();
    const items = [];
    for (const entry of raw.rawItems) {
      const [name, crowd, aliases] = entry;
      const id = Engine.normalizeText(name).replace(/\s+/g, '-');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      items.push({
        id,
        name,
        crowd,
        aliases: aliases || [],
      });
    }
    return {
      id: raw.id,
      title: raw.title,
      prompt: raw.prompt,
      emoji: raw.emoji,
      items,
    };
  }

  const THEMES = [...part1, ...part2, ...part3, ...part4].map(hydrateTheme);

  function getThemeById(id) {
    return THEMES.find((t) => t.id === id) || THEMES[0];
  }

  function getRandomTheme(excludeId) {
    const pool = excludeId ? THEMES.filter((t) => t.id !== excludeId) : THEMES;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const ThemesData = {
    THEMES,
    getThemeById,
    getRandomTheme,
  };

  if (isNode) {
    module.exports = ThemesData;
  }
  root.UmEmUmMilhao = root.UmEmUmMilhao || {};
  root.UmEmUmMilhao.Themes = ThemesData;
})(typeof window !== 'undefined' ? window : globalThis);
