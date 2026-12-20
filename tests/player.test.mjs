import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,writeFileSync,renameSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {open,signIn,owner,operate,garage,digest} from '../backend/db.mjs'
import {login,verify} from '../backend/auth.mjs'
import {Tail,Hybrid} from '../backend/bridge.mjs'
test('reject unsigned identity and wrong callback state',async()=>{
 const a=login('http://127.0.0.1:17863')
 assert.equal(await verify(new URLSearchParams({state:a.state,'openid.identity':'untrusted'}),a),undefined)
 assert.equal(await verify(new URLSearchParams({state:'bad'}),a),undefined)
})
test('sessions expire, missing capabilities reject requests and stale data is dropped',async()=>{
 const db=open(':memory:')
 signIn(db,'A','key')
 assert.equal(owner(db,'key'),'A')
 db.exec('UPDATE sessions SET expires=0')
 assert.equal(owner(db,'key'),undefined)
 const b=new Hybrid(db)
 b.samples.set('A',{at:Date.now()-16000})
 assert.equal(b.current('A'),null)
 await assert.rejects(operate(db,'A','save','',randomUUID(),b),/UNSUPPORTED/)
 db.close()
})
test('snapshot preserved across restart, scoped, checksum checked and single use',async()=>{
 const path=join(mkdtempSync(join(tmpdir(),'yds-test-')),'db')
 let db=open(path)
 signIn(db,'A','a');signIn(db,'B','b')
 const bytes=Buffer.from('opaque test bytes'), checksum=digest(bytes)
 const bridge={build:'test',ready:()=>true,send:async req=>({...req,verified:true,confirmed:true,parked:true,restored:true,saved:Date.now(),species:'test',payload:bytes.toString('base64'),checksum})}
 const key=randomUUID()
 for(let i=0;i<2;i++)assert.equal(await operate(db,'A','save','',key,bridge),'CONFIRMED')
 db.close();db=open(path)
 assert.equal(garage(db,'A').length,1)
 assert.equal(garage(db,'B').length,0)
 const id=garage(db,'A')[0].id
 const load=(user='A')=>operate(db,user,'load',id,randomUUID(),bridge)
 await assert.rejects(load('B'),/INVALID_RECORD/)
 bridge.build='changed';await assert.rejects(load(),/INVALID_RECORD/);bridge.build='test'
 db.exec("UPDATE dinosaur_snapshots SET checksum='bad'")
 await assert.rejects(load(),/INVALID_RECORD/)
 db.prepare('UPDATE dinosaur_snapshots SET checksum=?').run(checksum)
 const first=load(),second=load()
 assert.equal(await first,'CONFIRMED')
 await assert.rejects(second)
 await assert.rejects(load(),/INVALID_RECORD/)
 db.close()
})
test('ambiguous operation prevents a second save',async()=>{
 const db=open(':memory:');signIn(db,'A','a')
 const save=()=>operate(db,'A','save','',randomUUID(),{build:'test',ready:()=>true,send:async()=>({})})
 assert.equal(await save(),'RECONCILIATION_REQUIRED')
 await assert.rejects(save())
 db.close()
})
test('log rotation and incomplete lines',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'yds-log-')),'log')
 const t=new Tail()
 writeFileSync(path,'a\nb')
 assert.deepEqual(t.read(path),['a'])
 assert.deepEqual(t.read(path),[])
 renameSync(path,path+'.old')
 writeFileSync(path,'new\n')
 assert.deepEqual(t.read(path),['new'])
})
