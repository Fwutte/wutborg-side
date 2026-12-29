import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {onRequestPost} from '../../functions/api/slagskibe.js'
const sql=new DatabaseSync(':memory:')
const DB={prepare(q){const stmt=sql.prepare(q);let params=[]
  return {bind(...args){params=args;return this},first(){return stmt.get(...params)},run(){return {meta:stmt.run(...params)}}}
}}
async function post(m,status=200){
  const request=new Request('https://wutborg.dk/api/slagskibe',{method:'POST',headers:{Origin:'https://wutborg.dk','Content-Type':'application/json'},body:JSON.stringify(m)})
  const r=await onRequestPost({request,data:{auth:true},env:{DB}})
  assert.equal(r.status,status)
  return r.json()
}
const {id,token}=await post({action:'create'})
const p1={id,token},p2={id,token:(await post({action:'join',id})).token}
await post({action:'join',id},403)
await post({action:'state',id},403)
const ships=[5,4,3,3,2].map((length,i)=>({x:0,y:i*2,length,horizontal:true}))
await post({...p1,action:'place',ships:ships.map(s=>({...s,y:0}))},400)
await post({...p1,action:'place',ships})
const start=await post({...p2,action:'place',ships})
assert.equal(start.opponentShips,null)
assert.equal(start.status,'playing')
await post({...p2,action:'shoot',row:0,col:1},400)
for(const [i,[row,col]] of start.yourShips.entries()){
  const result=await post({...p1,action:'shoot',row,col})
  if(i===16){assert.equal(result.youWon,true);break}
  assert.equal(result.opponentShips,null)
  await post({...p2,action:'shoot',row:Math.floor(i/2),col:8+i%2})
  await post({...p1,action:'shoot',row,col},400)
}
assert.equal((await post({...p2,action:'state'})).youWon,false)
console.log('Fleet API passed')
