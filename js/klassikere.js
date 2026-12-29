const board = document.querySelector('#play')
const statusLine = document.querySelector('output')
const undo = document.querySelector('#undo')
const past = []
function shuffle(items) {
  for (let i=items.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}
function button(label, action, style='') {
  const b=document.createElement('button')
  b.textContent=label
  b.className=style
  b.onclick=action
  return b
}
document.querySelector('#new').onclick=()=>{
  if(confirm('Vil du starte et nyt spil?')) location.reload()
}
if(document.body.dataset.game==='sudoku') sudoku()
else kabale()

function sudoku(){
  const digits=shuffle([1,2,3,4,5,6,7,8,9])
  const order=()=>shuffle([0,1,2]).flatMap(g=>shuffle([0,1,2]).map(i=>3*g+i))
  const rows=order(), cols=order()
  const solution=rows.flatMap(r=>cols.map(c=>digits[(3*r+Math.floor(r/3)+c)%9]))
  const cells=solution.slice()
  const peers=cells.map((_,i)=>cells.map((_,j)=>j).filter(j=>
    i%9===j%9 || Math.floor(i/9)===Math.floor(j/9) ||
    (Math.floor(i/27)===Math.floor(j/27) && Math.floor(i%9/3)===Math.floor(j%9/3))))
  // Remove only forced digits so that reversing the removals always solves the puzzle.
  for(const i of shuffle([...cells.keys()])){
    if(new Set(peers[i].filter(j=>j!==i && cells[j]).map(j=>cells[j])).size===8) cells[i]=0
  }
  const fixed=cells.slice()
  let selected=cells.indexOf(0)
  const grid=document.createElement('div')
  grid.className='grid'
  board.append(grid)
  const buttons=cells.map((_,i)=>{
    const b=button('',()=>{selected=i;render()})
    grid.append(b)
    return b
  })
  function render(){
    buttons.forEach((b,i)=>{
      b.textContent=cells[i]||''
      b.setAttribute('aria-label','Række '+(1+Math.floor(i/9))+', felt '+(1+i%9)+': '+(cells[i]||'tomt'))
      b.className=[fixed[i]?'':'editable',peers[selected].includes(i)?'peer':'',
        i===selected?'selected':'',cells[i]&&peers[i].some(j=>j!==i&&cells[j]===cells[i])?'error':''].join(' ')
    })
    undo.disabled=!past.length
    statusLine.textContent=cells.every((v,i)=>v===solution[i])?'Flot! Du løste opgaven.':'Vælg et felt og derefter et tal.'
  }
  function enter(n){
    if(fixed[selected]||cells[selected]===n)return
    past.push([selected,cells[selected]])
    cells[selected]=n
    render()
  }
  undo.onclick=()=>{const [i,v]=past.pop();selected=i;cells[i]=v;render()}
  for(let n=1;n<=9;n++)board.append(button(n,()=>enter(n),'digit'))
  board.append(button('Slet',()=>enter(0)))
  document.addEventListener('keydown',e=>{
    if(/^[0-9]$/.test(e.key))enter(+e.key)
    if(['Delete','Backspace'].includes(e.key))enter(0)
  })
  render()
}

function kabale(){
  const suits='♥♦♣♠'
  const deck=shuffle(Array.from({length:52},(_,i)=>({s:i%4,r:1+Math.floor(i/4)})))
  let piles=Array.from({length:7},(_,i)=>deck.splice(0,i+1))
  piles.forEach(p=>p.at(-1).up=true)
  piles.push(deck,[],[],[],[],[])
  let pick=null
  function save(){past.push(structuredClone(piles))}
  undo.onclick=()=>{piles=past.pop();pick=null;render()}
  function draw(){
    save()
    if(piles[7].length)piles[8].push({...piles[7].pop(),up:true})
    else piles[7]=piles[8].splice(0).reverse()
    pick=null
    render()
  }
  function click(i,k){
    const target=piles[i], top=target.at(-1)
    if(pick){
      const [from,start]=pick
      const card=piles[from][start]
      const legal=i>=9 ? card.s===i-9 && card.r===target.length+1 && start===piles[from].length-1 :
        i<7 && (top ? top.r===card.r+1 && (top.s<2)!==(card.s<2) : card.r===13)
      if(from!==i && legal){
        save()
        target.push(...piles[from].splice(start))
        if(piles[from].length)piles[from].at(-1).up=true
        pick=null
        render()
        return
      }
      if(from===i && start===k){pick=null;render();return}
    }
    pick=target[k]?.up?[i,k]:null
    render()
  }
  function render(){
    board.replaceChildren()
    undo.disabled=!past.length
    for(const i of [7,8,-1,9,10,11,12,0,1,2,3,4,5,6]){
      const col=document.createElement('div')
      board.append(col)
      if(i===-1)continue
      const pile=piles[i]
      const first=i<7?0:Math.max(0,pile.length-1)
      for(let k=first;k<Math.max(1,pile.length);k++){
        const c=pile[k]
        const label=i===7?(c?'▧':'↻'):!c?(suits[i-9]||'K'):!c.up?'':(' A23456789TJQK'[c.r].replace('T','10')+suits[c.s])
        const b=button(label,i===7?draw:()=>click(i,k),
          (!c?'empty':i===7||!c.up?'back':c.s<2?'red':'')+(pick?.[0]===i&&k>=pick[1]?' selected':''))
        if(i===7)b.setAttribute('aria-label','Træk kort')
        if(c&&!c.up&&i<7)b.disabled=true
        col.append(b)
      }
    }
    statusLine.textContent=piles.slice(9).every(p=>p.length===13)?'Tillykke! Kabalen gik op.':
      pick?'Vælg, hvor kortet skal ligge.':'Træk et kort, eller vælg et kort på bordet.'
  }
  render()
}
