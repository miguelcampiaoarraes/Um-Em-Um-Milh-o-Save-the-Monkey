(function (root) {
  'use strict';

  const STORAGE_KEY = 'um_em_um_milhao_v1';

  function defaultState() {
    return {
      bestScores: {
        challenge: 0,
        survival: 0,
      },
      themeBest: {},
      gamesPlayed: 0,
      deepestLevel: 0,
      rarestCrowd: null,
      rarestAnswer: null,
      secretMonkeyUnlocked: false,
      monkeyFinds: 0,
      muted: false,
      zenMode: false,
    };
  }

  function createStorage(backend) {
    const store =
      backend !== undefined
        ? backend
        : typeof window !== 'undefined' && window.localStorage
          ? window.localStorage
          : null;

    function load() {
      const base = defaultState();
      if (!store) return base;
      try {
        const raw = store.getItem(STORAGE_KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        return {
          ...base,
          ...parsed,
          bestScores: {
            ...base.bestScores,
            ...(parsed.bestScores || {}),
          },
          themeBest: {
            ...(parsed.themeBest || {}),
          },
        };
      } catch (_err) {
        return base;
      }
    }

    function save(data) {
      if (!store) return;
      try {
        store.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (_err) {
        // Ignore quota / private browsing errors
      }
    }

    function recordAnswer(evalResult, themeTitle) {
      const data = load();
      if (evalResult.zone.level > data.deepestLevel) {
        data.deepestLevel = evalResult.zone.level;
      }
      if (data.rarestCrowd === null || evalResult.item.crowd < data.rarestCrowd) {
        data.rarestCrowd = evalResult.item.crowd;
        data.rarestAnswer = `${evalResult.item.name} (${themeTitle})`;
      }
      if (evalResult.secretUnlocked) {
        data.secretMonkeyUnlocked = true;
        data.monkeyFinds = (data.monkeyFinds || 0) + 1;
      }
      save(data);
      return data;
    }

    function recordGameEnd(mode, themeId, score) {
      const data = load();
      data.gamesPlayed = (data.gamesPlayed || 0) + 1;
      const isNewModeBest = score > (data.bestScores[mode] || 0);
      if (isNewModeBest) {
        data.bestScores[mode] = score;
      }
      const key = `${mode}:${themeId}`;
      if (score > (data.themeBest[key] || 0)) {
        data.themeBest[key] = score;
      }
      save(data);
      return { data, isNewModeBest };
    }

    function setPref(key, value) {
      const data = load();
      data[key] = value;
      save(data);
      return data;
    }

    return {
      load,
      save,
      recordAnswer,
      recordGameEnd,
      setPref,
    };
  }

  const Storage = createStorage();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createStorage, Storage };
  }
  root.UmEmUmMilhao = root.UmEmUmMilhao || {};
  root.UmEmUmMilhao.Storage = Storage;
})(typeof window !== 'undefined' ? window : globalThis);
