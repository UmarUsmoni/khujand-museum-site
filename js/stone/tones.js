// the quarry: every tone a stone may have. The index is what the picture files store.
export const TONES = {
  iv1: '#f3ecde', iv2: '#e8dfcc', iv3: '#d6cab2', wh1: '#e2e4e0', wh2: '#bfc5c2', gr1: '#8d9593', gr2: '#5c6463',
  se1: '#bccaa8', se2: '#86a282', se3: '#4f7a60', se4: '#2f5644', se5: '#1c3a2f',
  ro1: '#dfae98', ro2: '#c0705a', ro3: '#a03a2b', ro4: '#7e2a22', ro5: '#4d1916',
  ho1: '#f7e0ae', ho2: '#eabb62', ho3: '#d79b3c', ho4: '#a96e25', ho5: '#69411b',
  la1: '#a3b9e0', la2: '#5277c0', la3: '#27418a', la4: '#18295c',
  ba1: '#3b3a38', ba2: '#1b1a18', tq1: '#6fbdb8', tq2: '#2c8087', cl1: '#c98d5e', cl2: '#8e5636'
};
export const NAMES = Object.keys(TONES), IDX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const RGB = NAMES.map((n) => [1, 3, 5].map((k) => parseInt(TONES[n].slice(k, k + 2), 16)));
// the mortar every picture lies in
export const MORTAR = { hero_ru: [18, 62, 68], jar: [20, 27, 56], horse: [126, 116, 98], timur: [96, 64, 30], coin: [26, 38, 33], helmet: [46, 18, 16], suzani: [44, 43, 40], empty: [18, 62, 68] };
MORTAR.hero_tj = MORTAR.hero_en = MORTAR.hero_ru; for (const n of ['jar', 'horse', 'timur', 'coin', 'helmet', 'suzani']) MORTAR[n + '_x'] = MORTAR[n];
