// Existing /api middleware requires a signed-in Wutborg user.
import {game,move,view} from './_flaade.js'
const reply = (data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function onRequestPost({request,env,data}) {
  if (!data?.auth || request.headers.get('Origin')!==new URL(request.url).origin ||
      !request.headers.get('content-type')?.startsWith('application/json')) return reply({},403)
  const raw=await request.text()
  if(raw.length>1500) return reply({},413)
  const m=await Promise.resolve().then(()=>JSON.parse(raw)).catch(()=>null)
  if(!m || typeof m.action!=='string') return reply({},400)
  const db=env.DB, now=Date.now()
  if(m.action==='create'){
    await db.prepare('CREATE TABLE IF NOT EXISTS wutborg_fleet_v1 (id TEXT PRIMARY KEY, state TEXT NOT NULL, expires INTEGER NOT NULL, version INTEGER NOT NULL)').run()
    await db.prepare('DELETE FROM wutborg_fleet_v1 WHERE expires < ?').bind(now).run()
    const id=crypto.randomUUID().slice(0,8).toUpperCase(), token=crypto.randomUUID()
    await db.prepare('INSERT INTO wutborg_fleet_v1 VALUES (?,?,?,0)').bind(id,JSON.stringify({...game(),tokens:[token]}),now+86400000).run()
    return reply({id,token,status:'waiting'})
  }
  if(typeof m.id!=='string'||!/^[A-F0-9]{8}$/.test(m.id)) return reply({error:'Tjek spilkoden.'},400)
  const record=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='wutborg_fleet_v1'").first()
  const row=record && await db.prepare('SELECT state,version FROM wutborg_fleet_v1 WHERE id=? AND expires>?').bind(m.id,now).first()
  if(!row) return reply({error:'Ukendt eller udløbet spil.'},404)
  const g=JSON.parse(row.state)
  let p=g.tokens.indexOf(m.token),token
  if(m.action==='join' && g.tokens.length===1){
    token=crypto.randomUUID()
    g.tokens.push(token)
    p=1
  }else if(p<0) return reply({error:'Spillet er optaget eller lukket.'},403)
  else if(m.action==='state') return reply(g.tokens.length===1?{status:'waiting'}:view(g,p))
  else {
    if(g.tokens.length!==2) return reply({},409)
    try { move(g,p,m) } catch(e) {return reply({error:e.message},400)}
  }
  const saved=await db.prepare('UPDATE wutborg_fleet_v1 SET state=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(g),m.id,row.version).run()
  if(!saved.meta.changes) return reply({error:'Prøv igen.'},409)
  return reply({...view(g,p),token})
}
