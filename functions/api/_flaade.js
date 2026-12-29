// Shared rules for pass-and-play and server-authoritative two-device games.
export function game() {
  return {ships:[null,null], shots:[[],[]], turn:0, winner:null}
}
const inside = x => Number.isInteger(x) && x >= 0 && x < 10
function fleet(ships) {
  if (!Array.isArray(ships) || ships.length !== 5) throw Error('Vælg fem skibe.')
  const cells = []
  for (const [i,s] of ships.entries()) {
    const length = [5,4,3,3,2][i]
    if (!s || s.length !== length || typeof s.horizontal !== 'boolean') throw Error('Ugyldigt skib.')
    const next = []
    for (let j=0;j<length;j++) {
      const r = s.y + (s.horizontal ? 0 : j), c = s.x + (s.horizontal ? j : 0)
      if (!inside(r) || !inside(c) || cells.some(([y,x])=>Math.abs(r-y)<=1 && Math.abs(c-x)<=1))
        throw Error('Hold mindst ét felt mellem skibene.')
      next.push([r,c])
    }
    cells.push(...next)
  }
  return cells
}
export function move(g,p,m) {
  if (g.winner !== null) throw Error('Spillet er slut.')
  if (m.action === 'place' && !g.ships[p]) {
    g.ships[p] = fleet(m.ships)
    return
  }
  const {row,col} = m
  if (m.action !== 'shoot' || !g.ships.every(Boolean) || g.turn !== p ||
      !inside(row) || !inside(col) || g.shots[p].some(([r,c])=>r===row && c===col))
    throw Error('Ugyldigt træk.')
  const hit = g.ships[1-p].some(([r,c])=>r===row && c===col)
  g.shots[p].push([row,col,+hit])
  if (g.shots[p].filter(s=>s[2]).length === 17) g.winner = p
  else g.turn = 1-p
}
export function view(g,p) {
  const end = g.winner !== null
  return {status:end?'ended':g.ships.every(Boolean)?'playing':'placing',
    yourRole:p?'joiner':'creator',creatorName:'Spiller 1',joinerName:'Spiller 2',
    yourShips:g.ships[p],opponentShips:end?g.ships[1-p]:null,
    yourShots:g.shots[p],opponentShots:g.shots[1-p],
    isYourTurn:!end && g.turn===p, youWon:end && g.winner===p}
}
