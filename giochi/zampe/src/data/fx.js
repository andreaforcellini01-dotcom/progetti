// Piccoli disegni per gli effetti di battaglia. Quelli bianchi si colorano con setTint.
const K = '#2a1d2e';
const W = { w: '#ffffff', g: '#c8c8d8', k: K };
export const FX_SPRITES = {
  hit: { palette: { w: '#ffffff', y: '#ffe27a', o: '#ff9a4a' }, rows: ['.....y.....', '.y...y...y.', '..y.ywy.y..', '...ywwwy...', '..ywwwwwy..', 'yywwwwwwwyy', '..ywwwwwy..', '...ywwwy...', '..y.ywy.y..', '.y...y...y.', '.....y.....'] },
  star: { palette: W, rows: ['...w...', '..www..', 'wwwwwww', '.wwwww.', '.ww.ww.', '.w...w.'] },
  arrow: { palette: { k: K, b: '#b47a43', s: '#e4e9ef', r: '#e2443a' }, rows: ['rr...........k..', '.rrbbbbbbbbbkssk', 'rr...........k..'] },
  note: { palette: W, rows: ['...www', '...w.w', '...w.w', '...w..', '.www..', 'wwww..', '.ww...'] },
  note2: { palette: W, rows: ['..wwwwww', '..w....w', '..w....w', '..w....w', 'www..www', 'www..www'] },
  plus: { palette: W, rows: ['..ww..', '..ww..', 'wwwwww', 'wwwwww', '..ww..', '..ww..'] },
  up: { palette: W, rows: ['...w...', '..www..', '.wwwww.', 'wwwwwww', '..www..', '..www..'] },
  flame: { palette: { r: '#e2443a', o: '#ff8a2a', y: '#ffe27a' }, rows: ['...o...', '..oo...', '..ooo..', '.ooyoo.', '.oyyyo.', 'royyyor', '.ryyyr.', '..rrr..'] },
  ice: { palette: { w: '#ffffff', c: '#a8ecff', C: '#5ab8e0' }, rows: ['...w...', '..wcc..', '..wcC..', '.wccCC.', '.wccCC.', '..ccC..', '..cCC..', '...C...'] },
  bubble: { palette: { g: '#9be05a', G: '#5a9a2a', w: '#eaffd0' }, rows: ['.GGG.', 'GgwgG', 'GwggG', 'GgggG', '.GGG.'] },
  orb: { palette: W, rows: ['..gggg..', '.gwwwwg.', 'gwwwwwwg', 'gwwwwwwg', 'gwwwwwwg', 'gwwwwwwg', '.gwwwwg.', '..gggg..'] },
  dust: { palette: { w: '#efe6d8', g: '#c4b8a8' }, rows: ['..ww..', '.wwww.', 'wwwwwg', 'wwwwgg', '.gggg.'] },
  glint: { palette: { w: '#ffffff' }, rows: ['....w....', '....w....', '....w....', '...www...', 'wwwwwwwww', '...www...', '....w....', '....w....', '....w....'] },
  shield: { palette: { k: K, b: '#5a9ae8', w: '#cfe6ff' }, rows: ['kkkkkkk', 'kbwbbbk', 'kwbbbbk', 'kbbbbbk', '.kbbbk.', '..kbk..', '...k...'] },
  shout: { palette: { k: K, w: '#ffffff', r: '#e2342a' }, rows: ['.kkkkkkkkk.', 'kwwwwwwwwwk', 'kwwwrrrwwwk', 'kwwwrrrwwwk', 'kwwwrrrwwwk', 'kwwwwrwwwwk', 'kwwwwwwwwwk', 'kwwwwrwwwwk', 'kwwwwwwwwwk', '.kkkwwkkkk.', '...kwk.....', '...kk......'] },
  target: { palette: { k: K, r: '#e2342a', w: '#fff6e8' }, rows: ['...kkkkk...', '..krrrrrk..', '.krrwwwrrk.', 'krrwwwwwrrk', 'krwwrrrwwrk', 'krwwrrrwwrk', 'krwwrrrwwrk', 'krrwwwwwrrk', '.krrwwwrrk.', '..krrrrrk..', '...kkkkk...'] },
  crack: { palette: { k: '#2a1d2e', g: '#5a4638' }, rows: ['..............g.........kk..............', '....gk.......kk....g...kk......kg.......', '.....kkk...kkk....kk..kk....kkkk........', '.gkkk..kkkkkkkkkkkkkkkkkkkkkk...kkkkkg..', '...gkkkk..kkkkkkkkkkkkkkkkkkkkkkk...gkkg', '........kkkk...kk...kkk...kkkg..........', '....gkkk......kk......kk....gkkg........', '.............kg........kkg..............'] },
  shard: { palette: W, rows: ['...w', '..ww', '.wwg', 'wwg.', 'wg..'] },
};
