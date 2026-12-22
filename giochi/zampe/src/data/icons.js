// Icone dell'interfaccia: una per mossa e per ultimate, piu' le statistiche e i pulsanti.
// Il contorno scuro lo aggiunge textures.js.
export const ICON_PALETTE = {
  w: '#ffffff', g: '#c9cbe0', G: '#7d80a0', y: '#ffe066', Y: '#c4902a', o: '#ff9a3a', n: '#b87f4a', N: '#74482a',
  r: '#f0504a', R: '#9a2a22', b: '#8cc4ff', B: '#3f7fd6', v: '#c0a0ff', V: '#7a55d8', l: '#a6e85a', L: '#4a9a3a',
  k: '#ff8ac0', K: '#d04a8a', s: '#a9a9b8', S: '#6e6e80', p: '#2b2533',
};

export const MOVE_ICONS = {
  // guerriero
  colpo: ['.........gw', '........gwg', '.......gwg.', '......gwg..', '.....gwg...', 'Y...gwg....', '.Y.gwg.....', '..YYg......', '..nYY......', '.n...Y.....', 'N..........'],
  fendente: ['...yyww....', '.....yww...', '.......yww.', 'g.......yw.', 'wg......yww', '.wg......yw', '..wg.....yw', 'Y..wg...yww', '.Y..wg..yw.', '..YYw..yw..', '.nNY..y....'],
  provocazione: ['r....r....r', '.r..rrr..r.', '....rrr....', '....rrr....', 'rr..rrr..rr', '....rrr....', '.....r.....', '.r.......r.', 'r...rrr...r', '....rrr....', '...........'],
  caricaFuriosa: ['..w...w...w', '..w...w...w', '.yw..yw..yw', '.yw..yw..yw', '.oy..oy..oy', '.oy..oy..oy', 'oo..oo..oo.', 'or..or..or.', 'r...r...r..', 'r...r...r..', '...........'],
  // mago
  dardo: ['......vvv..', '.....vvwwv.', '....vvwwwwv', '....vwwwwwv', '...vvwwwwwv', '..V.vvwwwv.', '.V.V.vvvv..', 'V.V.V.v....', '.V.V.......', 'V.V........', '.V.........'],
  esplosione: ['y....o....y', '.o..oyo..o.', '..ooyyyoo..', '..oyywyyo..', '.oyywwwyyo.', 'oyywwwwwyyo', '.oyywwwyyo.', '..oyywyyo..', '..ooyyyoo..', '.o..oyo..o.', 'y....o....y'],
  barriera: ['...bbbbb...', '..bwwBBBb..', '.bwwBBBBBb.', 'bwwBBBBBBBb', 'bwBBBBBBBBb', 'bBBBBBBBBBb', 'bBBBBBBBBBb', 'bBBBBBBBBwb', '.bBBBBBBwb.', '..bBBBBwb..', '...bbbbb...'],
  tempestaArcana: ['...ggg.....', '..gwwwggg..', '.gwwwwwwwg.', 'gwwwwwwwwwg', 'gggggggggGg', '.GGyGGGyGG.', '..yy..yy...', '.yyyy.yyyy.', '...yy...yy.', '..yy...yy..', '..y....y...'],
  // arciere
  tiro: ['......wwwww', '.......wwww', '.......wwww', '......nw.ww', '.....n....w', '....n......', '.r.n.......', '.rn........', 'rrnr.......', '..rrr......', '...r.......'],
  frecciaAvvelenata: ['......lllll', '.......llll', '.......llll', '......nl.ll', '.....n....l', '.l..n......', '...n.....l.', '.Ln.....lll', 'LLnL....lwl', '..LLL...lll', '...L.......'],
  mira: ['....rrr....', '..rr.r.rr..', '.r...r...r.', '.r.......r.', 'r....w....r', 'rrr.www.rrr', 'r....w....r', '.r.......r.', '.r...r...r.', '..rr.r.rr..', '....rrr....'],
  pioggiaDiFrecce: ['r.r.....r.r', 'rnr.....rnr', '.n..r.r..n.', '.n..rnr..n.', '.n...n...n.', 'www..n..www', '.w...n...w.', '.....n.....', '....www....', '.....w.....', '...........'],
  // guaritore
  luce: ['.....y.....', '.y...y...y.', '..y.....y..', '....yyy....', '...ywwwy...', 'yy.ywwwy.yy', '...ywwwy...', '....yyy....', '..y.....y..', '.y...y...y.', '.....y.....'],
  cura: ['..rr...rr..', '.rrrr.rrrr.', 'rrrrrwrrrrr', 'rrrrrwrrrrr', 'rrrwwwwwrrr', 'rrrrrwrrrrr', '.rrrrwrrrr.', '..rrrrrrr..', '...rrrrr...', '....rrr....', '.....r.....'],
  purificazione: ['.....b.....', 'w...bbb...w', '....bwb....', '...bbwbb...', '...bwbbb...', '..bbwbbBb..', '..bwbbbBb..', '..bwbbBBb..', 'w..bbBBb..w', '....bbb....', '...........'],
  rinascita: ['...yyyyy...', '..y.....y..', '...yyyyy...', 'w..rr.rr..w', 'ww.rrrrr.ww', 'www.rrr.www', 'gww..r..wwg', '.gww...wwg.', '..gg...gg..', '...........', '...........'],
  // bardo
  nota: ['....kkkkkk.', '....kkkkkk.', '....k....k.', '....k....k.', '....k....k.', '....k....k.', '.kkkk.kkkk.', 'kwkkkkwkkk.', 'kkkkkkkkkk.', '.kkk..kkk..', '...........'],
  canto: ['..yyyy..l..', '..yyyy.lll.', '..y..ylllll', '..y.....l..', '..y.....l..', '..y.....l..', 'yyy.....l..', 'ywyy....l..', 'yyyy.......', '.yy........', '...........'],
  stonatura: ['..vvvv..r..', '..vvvv..r..', '..v..v..r..', '.v......r..', '..v.....r..', '.v....rrrrr', '..v....rrr.', 'vvv.....r..', 'vwvv.......', 'vvvv.......', '.vv........'],
  ballata: ['........NN.', '.......NyN.', '......n.N..', '.....wn....', '...nnwn....', '..nnwnnn...', '.nnwppnn...', 'nnnnppnnn..', 'nnnnnnnn...', '.nnnnnn....', '..nnnn.....'],
  // guardiano
  spallata: ['...........', '..BB...y..y', '.BbBB.y..y.', 'BbbBBB..y..', 'BbbBBB.....', 'BbbBBB.yyyy', 'BbbBBB.....', '.BbBB...y..', '..BB..y..y.', '.......y..y', '...........'],
  proteggi: ['BBBBBBBBBBB', 'BbbbbyBBBBB', 'BbwwbyBBBBB', 'BbwbbyBBBBB', 'ByyyyyyyyyB', 'BBBBByBBBBB', 'BBBBByBBBBB', '.BBBByBBBB.', '..BBByBBB..', '...BByBB...', '.....B.....'],
  pelleDiPietra: ['....ssss...', '..ssgggss..', '.sggggsssS.', '.sgggssssS.', 'sggggsSsssS', 'sggssssSssS', 'ssssSssssSS', 'ssSSsssSSSS', 'sSssssSSSSS', '.SSSSSSSSS.', '...........'],
  fortezza: ['gg..ggg..gs', 'gg..ggg..gs', 'gggggggggss', '.sggggggsS.', '.sggppggsS.', '.sggppggsS.', '.sgggggggS.', '.sggNNNgsS.', '.sggNNNgsS.', 'sgggNNNggsS', 'sssssssssSS'],
};
// simbolo di ogni classe
export const CLASS_ICON = { guerriero: 'colpo', mago: 'dardo', arciere: 'tiro', guaritore: 'cura', bardo: 'nota', guardiano: 'proteggi' };

export const UI_ICONS = {
  hp: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  att: ['.....gw', '....gwg', 'Y..gwg.', '.Ygwg..', '..Yg...', '.nYY...', 'n......'],
  mag: ['...v...', '...v...', '..vwv..', 'vvwwwvv', '..vwv..', '...v...', '...v...'],
  spd: ['.nnn...', '.nnn...', '.nnn...', '.nnnn..', '.nnnnnn', '.wwwwww'],
  book: ['.BBB.BBB.', 'BwwwBwwwB', 'BwgwBwgwB', 'BwwwBwwwB', 'BwgwBwgwB', 'BwwwBwwwB', 'BBBBBBBBB'],
  back: ['...w....', '..ww....', '.wwwwwww', 'wwwwwwww', '.wwwwwww', '..ww....', '...w....'],
  tree: ['...yyy...', '..yywyy..', '...yyy...', '.y..n..y.', 'yyy.n.yyy', '.y.nnn.y.', '..n.n.n..', '....n....', '...nnn...'],
};
