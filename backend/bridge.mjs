import {readFileSync,statSync,openSync,readSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {EventEmitter} from 'node:events'
export function manifest(file){
 try{
 const text=readFileSync(file,'utf8')
 return {id:/"appid"\s+"(\d+)"/i.exec(text)?.[1],build:/"buildid"\s+"(\d+)"/i.exec(text)?.[1],branch:/"BetaKey"\s+"([^"]+)"/i.exec(text)?.[1]}
 }catch{return null}
}
export function clientVersion(){
 try{
 const root=execFileSync('reg.exe',['query','HKCU\\Software\\Valve\\Steam','/v','SteamPath'],{windowsHide:true,encoding:'utf8'}).match(/REG_SZ\s+(.+)/)?.[1].trim()
 const libraries=readFileSync(join(root,'steamapps/libraryfolders.vdf'),'utf8')
 for(const [,folder] of libraries.matchAll(/"path"\s+"([^"]+)"/g)){
 const data=manifest(join(folder,'steamapps/appmanifest_376210.acf'))
 if(data?.id==='376210')return data
 }
 }catch{}
 return null
}
export async function sdvn(){
 const start=Date.now()
 const res=await fetch('https://1.sdvn.org/',{redirect:'error',signal:AbortSignal.timeout(9000)})
 if(!res.ok)throw Error('unavailable')
 const html=await res.text()
 const name=/<title>([^<]+SDVN-#1[^<]+) · IslePilot<\/title>/.exec(html)?.[1]
 const status=/>Server (online|offline)<\/span>/.exec(html)?.[1]
 if(!name||!status)throw Error('unsupported markup')
 return {name,status,latency:Date.now()-start,at:Date.now()}
}
export class Tail {
 offset=0; rest=Buffer.alloc(0)
 read(file){
 const s=statSync(file,{bigint:true}),identity=String(s.ino)+':'+s.birthtimeNs
 if(this.identity!==identity||s.size<this.offset){this.identity=identity;this.offset=0;this.rest=Buffer.alloc(0)}
 const fd=openSync(file,'r'), chunk=Buffer.alloc(65536)
 try{
 const n=readSync(fd,chunk,0,chunk.length,this.offset)
 this.offset+=n
 const buf=Buffer.concat([this.rest,chunk.subarray(0,n)])
 const end=buf.lastIndexOf(10)+1
 this.rest=buf.subarray(end)
 if(this.rest.length>1048576)this.rest=Buffer.alloc(0)
 return end?buf.subarray(0,end-1).toString().split(/\r?\n/):[]
 }finally{closeSync(fd)}
 }
}
// Add a build only after an operator verifies its adapter and field semantics.
export const registry=new Map()
export class Hybrid extends EventEmitter{
 samples=new Map(); adapters=[]; failures=0
 constructor(db){super();this.db=db}
 async refresh(){
 if(this.busy)return
 this.busy=true
 try{
 const build=process.env.YDS_SERVER_MANIFEST?manifest(process.env.YDS_SERVER_MANIFEST)?.build:null
 if(this.build!==build){
 for(const a of this.adapters)a.close?.()
 this.samples.clear();this.adapters=[];this.build=build
 if(build){
 const config=registry.get(build)
 this.adapters=[config?.rcon,config?.log,config?.plugin].filter(Boolean).map(factory=>factory())
 this.db.prepare('INSERT OR REPLACE INTO server_instances VALUES(?,?,?)').run('sdvn1',build,Date.now())
 }
 }
 for(const adapter of this.adapters){
 if(adapter.retry>Date.now())continue
 try{
 const result=await adapter.read(AbortSignal.timeout(5000))
 if(result.build!==build||!result.authenticated)throw Error()
 adapter.retry=0;adapter.failures=0
 for(const p of result.players){
 if(!/^7656119\d{10}$/.test(p.owner)||!Number.isSafeInteger(p.at)||p.at>Date.now())continue
 if(p.at>(this.samples.get(p.owner)?.at??0))this.samples.set(p.owner,p)
 }
 for(const e of result.events){
 if(!['kill','death','join','disconnect'].includes(e.kind)||!e.id||!Number.isSafeInteger(e.at))continue
 if(this.db.prepare('SELECT 1 FROM users WHERE id=?').get(e.owner)){
 this.db.prepare('INSERT OR IGNORE INTO player_events VALUES(?,?,?,?,?,?,?)').run(e.owner,e.id,e.at,e.kind,e.species??null,e.cause??null,e.session??null)
 if(['disconnect','death'].includes(e.kind)&&e.at>=(this.samples.get(e.owner)?.at??0))this.samples.delete(e.owner)
 }
 }
 }catch{adapter.retry=Date.now()+Math.min(60000,1000*2**(adapter.failures=(adapter.failures??0)+1));this.samples.clear()}
 }
 }finally{this.busy=false}
 }
 current(user){
 const sample=this.samples.get(user)
 return sample&&Date.now()-sample.at<15000?sample:null
 }
 ready(user,action){
 const sample=this.current(user)
 return sample?.online===true&&sample.allowed?.includes(action)&&this.adapters.some(a=>a.send&&!a.retry&&a.capabilities.includes(action))
 }
 async send(request){
 const a=this.adapters.find(a=>a.send&&!a.retry&&a.capabilities.includes(request.action))
 return a.send(request,AbortSignal.timeout(30000))
 }
}
