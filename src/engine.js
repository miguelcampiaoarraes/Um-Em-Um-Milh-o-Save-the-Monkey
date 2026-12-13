(function (root) {
  'use strict';

  const DEPTH_ZONES = [
    {
      id: 'surface',
      level: 1,
      name: 'Superfície',
      shortName: 'Superfície',
      badge: 'Óbvio',
      flavor: 'Todo mundo pensou nisso logo de cara.',
      minCrowd: 150000,
      maxCrowd: 1000000,
      depthMin: 0,
      depthMax: 50,
      unit: 'm',
      bonus: 0,
      keepsCombo: false,
      secret: false,
      accent: '#38BDF8',
    },
    {
      id: 'coral',
      level: 2,
      name: 'Zona dos Corais',
      shortName: 'Corais',
      badge: 'Muito Comum',
      flavor: 'Águas rasas — resposta segura e bem conhecida.',
      minCrowd: 45000,
      maxCrowd: 149999,
      depthMin: 50,
      depthMax: 200,
      unit: 'm',
      bonus: 0,
      keepsCombo: false,
      secret: false,
      accent: '#2DD4BF',
    },
    {
      id: 'twilight',
      level: 3,
      name: 'Zona Crepuscular',
      shortName: 'Crepuscular',
      badge: 'Comum',
      flavor: 'A luz do sol começa a desaparecer por aqui.',
      minCrowd: 15000,
      maxCrowd: 44999,
      depthMin: 200,
      depthMax: 1000,
      unit: 'm',
      bonus: 0,
      keepsCombo: false,
      secret: false,
      accent: '#60A5FA',
    },
    {
      id: 'midnight',
      level: 4,
      name: 'Zona da Meia-Noite',
      shortName: 'Meia-Noite',
      badge: 'Incomum',
      flavor: 'Escuridão total — já fugiu do senso comum!',
      minCrowd: 5000,
      maxCrowd: 14999,
      depthMin: 1000,
      depthMax: 4000,
      unit: 'm',
      bonus: 50,
      keepsCombo: true,
      secret: false,
      accent: '#818CF8',
    },
    {
      id: 'abyss',
      level: 5,
      name: 'Fossa Abissal',
      shortName: 'Abismo',
      badge: 'Raro',
      flavor: 'Pressão esmagadora! Criaturas bioluminescentes por perto.',
      minCrowd: 1200,
      maxCrowd: 4999,
      depthMin: 4000,
      depthMax: 6000,
      unit: 'm',
      bonus: 100,
      keepsCombo: true,
      secret: false,
      accent: '#A78BFA',
    },
    {
      id: 'hadal',
      level: 6,
      name: 'Zona Hadal',
      shortName: 'Hadal',
      badge: 'Muito Raro',
      flavor: 'Fossa das Marianas! Quase ninguém chega tão fundo no oceano.',
      minCrowd: 300,
      maxCrowd: 1199,
      depthMin: 6000,
      depthMax: 11000,
      unit: 'm',
      bonus: 175,
      keepsCombo: true,
      secret: false,
      accent: '#C084FC',
    },
    {
      id: 'crust',
      level: 7,
      name: 'Crosta Terrestre',
      shortName: 'Crosta',
      badge: 'Super Raro',
      flavor: 'Você atravessou o fundo do oceano e entrou na rocha sólida!',
      minCrowd: 80,
      maxCrowd: 299,
      depthMin: 11,
      depthMax: 70,
      unit: 'km',
      bonus: 250,
      keepsCombo: true,
      secret: false,
      accent: '#D97706',
    },
    {
      id: 'upper-mantle',
      level: 8,
      name: 'Cavernas de Cristal',
      shortName: 'Cristais',
      badge: 'Épico',
      flavor: 'Manto superior! Cristais gigantes brilham sob a crosta.',
      minCrowd: 25,
      maxCrowd: 79,
      depthMin: 70,
      depthMax: 670,
      unit: 'km',
      bonus: 350,
      keepsCombo: true,
      secret: false,
      accent: '#E879F9',
    },
    {
      id: 'mantle',
      level: 9,
      name: 'Manto de Magma',
      shortName: 'Magma',
      badge: 'Ultra Épico',
      flavor: 'Rios de lava incandescente — resposta de mestre!',
      minCrowd: 10,
      maxCrowd: 24,
      depthMin: 670,
      depthMax: 2900,
      unit: 'km',
      bonus: 450,
      keepsCombo: true,
      secret: false,
      accent: '#FB923C',
    },
    {
      id: 'outer-core',
      level: 10,
      name: 'Núcleo Externo',
      shortName: 'Núcleo Ext.',
      badge: 'Mítico',
      flavor: 'Mar de ferro líquido e tempestades magnéticas!',
      minCrowd: 4,
      maxCrowd: 9,
      depthMin: 2900,
      depthMax: 5150,
      unit: 'km',
      bonus: 600,
      keepsCombo: true,
      secret: false,
      accent: '#FBBF24',
    },
    {
      id: 'core',
      level: 11,
      name: 'Núcleo da Terra',
      shortName: 'Núcleo',
      badge: 'Lendário',
      flavor: 'Você chegou ao coração sólido da Terra! Quase ninguém no mundo lembra disso!',
      minCrowd: 2,
      maxCrowd: 3,
      depthMin: 5150,
      depthMax: 6371,
      unit: 'km',
      bonus: 800,
      keepsCombo: true,
      secret: false,
      accent: '#F5B700',
    },
    {
      id: 'monkey',
      level: 12,
      name: 'Câmara do Macaco',
      shortName: 'Macaco Secreto',
      badge: '1 em 1 Milhão',
      flavor: 'VOCÊ ATRAVESSOU OS 11 NÍVEIS, ROMPEU O NÚCLEO E ENCONTROU O MACACO SECRETO!',
      minCrowd: 1,
      maxCrowd: 1,
      depthMin: 6371,
      depthMax: 9999,
      unit: 'km',
      bonus: 1200,
      keepsCombo: true,
      secret: true,
      accent: '#FFD166',
    },
  ];

  const CONNECTORS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'com', 'no', 'na', 'nos', 'nas', 'em']);

  function normalizeText(input) {
    if (typeof input !== 'string') return '';
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/['’`]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(o|a|os|as|um|uma|uns|umas)\s+/i, '')
      .trim();
  }

  function stripConnectors(normalized) {
    const tokens = normalized.split(' ').filter((w) => w && !CONNECTORS.has(w));
    return tokens.length > 0 ? tokens.join('') : normalized.replace(/\s+/g, '');
  }

  function ptPhonetic(input) {
    let s = normalizeText(input);
    if (!s) return '';
    // Keep meaningful tokens joined
    s = stripConnectors(s);
    // Portuguese phonetic folding
    s = s
      .replace(/ph/g, 'f')
      .replace(/lh/g, 'l')
      .replace(/nh/g, 'n')
      .replace(/ch/g, 'x')
      .replace(/sh/g, 'x')
      .replace(/qu([ei])/g, 'k$1')
      .replace(/gu([ei])/g, 'g$1')
      .replace(/qu/g, 'k')
      .replace(/c([ei])/g, 's$1')
      .replace(/sc([ei])/g, 's$1')
      .replace(/xc([ei])/g, 's$1')
      .replace(/g([ei])/g, 'j$1')
      .replace(/c/g, 'k')
      .replace(/y/g, 'i')
      .replace(/w/g, 'v')
      .replace(/z/g, 's')
      .replace(/h/g, '')
      .replace(/m(?=[bcdfgjklmnpqrstvxz]|$)/g, 'n')
      .replace(/(.)\1+/g, '$1');
    return s;
  }

  function singularizeWord(word) {
    const forms = [word];
    if (word.length <= 3) return forms;
    if (word.endsWith('oes') && word.length > 4) {
      forms.push(word.slice(0, -3) + 'ao');
    } else if (word.endsWith('aes') && word.length > 4) {
      forms.push(word.slice(0, -3) + 'ao');
    } else if (word.endsWith('is') && word.length > 4) {
      forms.push(word.slice(0, -2) + 'l');
    } else if (word.endsWith('ns') && word.length > 4) {
      forms.push(word.slice(0, -2) + 'm');
    } else if (word.endsWith('res') || word.endsWith('zes') || word.endsWith('ses')) {
      forms.push(word.slice(0, -2));
    }
    if (word.endsWith('s') && !word.endsWith('ss')) {
      forms.push(word.slice(0, -1));
    }
    return forms;
  }

  function getCandidateForms(normalized) {
    const set = new Set([normalized]);
    const parts = normalized.split(' ');
    if (parts.length === 1) {
      for (const f of singularizeWord(parts[0])) set.add(f);
    } else {
      const singularLast = singularizeWord(parts[parts.length - 1]);
      for (const last of singularLast) {
        set.add([...parts.slice(0, -1), last].join(' '));
      }
      const allSingular = parts.map((p) => {
        const sf = singularizeWord(p);
        return sf[sf.length - 1];
      });
      set.add(allSingular.join(' '));
    }
    return Array.from(set);
  }

  // Optimal String Alignment (Damerau-Levenshtein: adjacent transpositions cost 1)
  function levenshtein(a, b) {
    if (a === b) return 0;
    const al = a.length;
    const bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;

    const d = Array.from({ length: al + 1 }, () => new Array(bl + 1).fill(0));
    for (let i = 0; i <= al; i++) d[i][0] = i;
    for (let j = 0; j <= bl; j++) d[0][j] = j;

    for (let i = 1; i <= al; i++) {
      for (let j = 1; j <= bl; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let val = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          val = Math.min(val, d[i - 2][j - 2] + 1);
        }
        d[i][j] = val;
      }
    }
    return d[al][bl];
  }

  function formatPtNumber(num) {
    return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function getZoneForCrowd(crowdCount) {
    const c = Math.max(1, Math.min(1000000, Math.round(crowdCount)));
    let zone = DEPTH_ZONES[0];
    for (const z of DEPTH_ZONES) {
      if (c >= z.minCrowd && c <= z.maxCrowd) {
        zone = z;
        break;
      }
    }

    if (zone.id === 'monkey') {
      return {
        zone,
        depthValue: Infinity,
        depthLabel: '∞ km',
        depthProgress: 1,
      };
    }

    const logMax = Math.log10(Math.max(zone.maxCrowd, 2));
    const logMin = Math.log10(Math.max(zone.minCrowd, 1));
    const logC = Math.log10(Math.max(c, 1));
    const t = logMax === logMin ? 1 : Math.max(0, Math.min(1, (logMax - logC) / (logMax - logMin)));
    const depthValue = Math.round(zone.depthMin + t * (zone.depthMax - zone.depthMin));
    const depthLabel = `${formatPtNumber(depthValue)} ${zone.unit}`;

    const maxBandIdx = DEPTH_ZONES.length - 1;
    const bandIndex = zone.level - 1;
    const depthProgress = Math.min(0.96, (bandIndex + t * 0.72) / maxBandIdx);

    return {
      zone,
      depthValue,
      depthLabel,
      depthProgress,
    };
  }

  function calculateScore(crowdCount, currentStreak) {
    const c = Math.max(1, Math.min(1000000, crowdCount));
    const { zone } = getZoneForCrowd(c);
    const basePoints = Math.max(40, Math.round(1000 * (1 - Math.log10(c) / 6)));
    const nextStreak = zone.keepsCombo ? currentStreak + 1 : 0;
    const multiplier = zone.keepsCombo ? Math.min(3, 1 + Math.max(0, nextStreak - 1) * 0.5) : 1;
    const totalPoints = Math.round(basePoints * multiplier) + zone.bonus;

    return {
      basePoints,
      zoneBonus: zone.bonus,
      multiplier,
      totalPoints,
      nextStreak,
      zone,
    };
  }

  function buildThemeIndex(theme) {
    if (theme._index) return theme._index;
    const exactMap = new Map();
    const compactMap = new Map();
    const phoneticMap = new Map();
    const allTerms = [];

    for (const item of theme.items) {
      const names = [item.name, ...(item.aliases || [])];
      for (const raw of names) {
        const norm = normalizeText(raw);
        if (!norm) continue;
        const compact = stripConnectors(norm);
        const phon = ptPhonetic(norm);

        for (const form of getCandidateForms(norm)) {
          if (!exactMap.has(form)) exactMap.set(form, item);
          const cf = stripConnectors(form);
          if (cf.length >= 3 && !compactMap.has(cf)) compactMap.set(cf, item);
          const pf = ptPhonetic(form);
          if (pf.length >= 4 && !phoneticMap.has(pf)) phoneticMap.set(pf, item);
        }

        allTerms.push({ norm, compact, phon, item });
      }
    }

    theme._index = { exactMap, compactMap, phoneticMap, allTerms };
    return theme._index;
  }

  function evaluateAnswer(rawInput, theme, usedIds, currentStreak) {
    const normalized = normalizeText(rawInput);
    if (normalized.length < 2) {
      return { status: 'empty', normalized };
    }

    const { exactMap, compactMap, phoneticMap, allTerms } = buildThemeIndex(theme);
    const candidates = getCandidateForms(normalized);

    let matchedItem = null;
    let fuzzyCorrected = false;

    // Pass 1: Exact normalized or singularized match
    for (const form of candidates) {
      if (exactMap.has(form)) {
        matchedItem = exactMap.get(form);
        break;
      }
    }

    // Pass 2: Connector-stripped / space-stripped match ("pao queijo" -> "Pão de queijo")
    if (!matchedItem) {
      for (const form of candidates) {
        const cf = stripConnectors(form);
        if (cf.length >= 3 && compactMap.has(cf)) {
          matchedItem = compactMap.get(cf);
          break;
        }
      }
    }

    // Pass 3: Exact Brazilian Portuguese phonetic match ("abacachi" -> "Abacaxi", "ipopotamo" -> "Hipopótamo")
    if (!matchedItem) {
      for (const form of candidates) {
        const pf = ptPhonetic(form);
        if (pf.length >= 4 && phoneticMap.has(pf)) {
          matchedItem = phoneticMap.get(pf);
          fuzzyCorrected = true;
          break;
        }
      }
    }

    // Pass 4 & 5: Damerau-Levenshtein fuzzy match on both compact text and phonetic text
    if (!matchedItem && normalized.length >= 4) {
      const inputCompact = stripConnectors(normalized);
      const inputPhon = ptPhonetic(normalized);
      let bestScore = Infinity; // Lower normalized error is better
      let bestItem = null;

      for (const entry of allTerms) {
        // 4a. Compact raw text distance
        const tc = entry.compact;
        const maxLen = Math.max(inputCompact.length, tc.length);
        const maxDist = maxLen >= 9 ? 3 : maxLen >= 5 ? 2 : 1;

        if (Math.abs(tc.length - inputCompact.length) <= maxDist && tc.length >= 4) {
          const d = levenshtein(inputCompact, tc);
          const ratio = 1 - d / maxLen;
          const minRatio = maxLen <= 4 ? 0.74 : maxLen <= 6 ? 0.66 : 0.7;
          if (d <= maxDist && ratio >= minRatio) {
            const errScore = d / maxLen;
            if (errScore < bestScore) {
              bestScore = errScore;
              bestItem = entry.item;
            }
          }
        }

        // 4b. Phonetic text distance (handles combined phonetic + typo like "ipopotmo" -> "Hipopótamo")
        const tp = entry.phon;
        if (inputPhon.length >= 5 && tp.length >= 5) {
          const pMaxLen = Math.max(inputPhon.length, tp.length);
          const pMaxDist = pMaxLen >= 8 ? 2 : 1;
          if (Math.abs(tp.length - inputPhon.length) <= pMaxDist) {
            const pd = levenshtein(inputPhon, tp);
            const pRatio = 1 - pd / pMaxLen;
            if (pd <= pMaxDist && pRatio >= 0.75) {
              // Slight preference for raw match over phonetic match on ties
              const errScore = pd / pMaxLen + 0.02;
              if (errScore < bestScore) {
                bestScore = errScore;
                bestItem = entry.item;
              }
            }
          }
        }
      }

      if (bestItem) {
        matchedItem = bestItem;
        fuzzyCorrected = true;
      }
    }

    if (!matchedItem) {
      return { status: 'invalid', normalized };
    }

    const used = usedIds instanceof Set ? usedIds : new Set(usedIds || []);
    if (used.has(matchedItem.id)) {
      return {
        status: 'duplicate',
        item: matchedItem,
        matchedAs: matchedItem.name,
      };
    }

    const depthInfo = getZoneForCrowd(matchedItem.crowd);
    const score = calculateScore(matchedItem.crowd, currentStreak || 0);

    return {
      status: 'valid',
      item: matchedItem,
      zone: depthInfo.zone,
      depthValue: depthInfo.depthValue,
      depthLabel: depthInfo.depthLabel,
      depthProgress: depthInfo.depthProgress,
      score,
      fuzzyCorrected,
      secretUnlocked: depthInfo.zone.id === 'monkey',
    };
  }

  function pickPearls(theme, usedIds, count) {
    const limit = typeof count === 'number' ? count : 3;
    const used = usedIds instanceof Set ? usedIds : new Set(usedIds || []);
    const candidates = theme.items
      .filter((item) => !used.has(item.id))
      .sort((a, b) => a.crowd - b.crowd);

    return candidates.slice(0, limit);
  }

  const Engine = {
    DEPTH_ZONES,
    normalizeText,
    stripConnectors,
    ptPhonetic,
    getCandidateForms,
    levenshtein,
    formatPtNumber,
    getZoneForCrowd,
    calculateScore,
    evaluateAnswer,
    pickPearls,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  }
  root.UmEmUmMilhao = root.UmEmUmMilhao || {};
  root.UmEmUmMilhao.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
