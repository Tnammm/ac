import {createServer} from 'node:http'
import {mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {WebSocketServer} from 'ws'
import {open,owner,digest,signIn,garage,operate} from './db.mjs'
import {login,verify,secret} from './auth.mjs'
import {Hybrid,clientVersion,sdvn} from './bridge.mjs'

const dir=join(process.env.LOCALAPPDATA,'YoungDaSickPlayer')
mkdirSync(dir,{recursive:true})
const key=execFileSync(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'YoungDaSickPlayer\\desktop.bin'
if(!(Test-Path -LiteralPath $path)){
 $bytes=[Text.Encoding]::ASCII.GetBytes([Console]::ReadLine())
 $sealed=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,'CurrentUser')
 $file=[IO.File]::Open($path,'CreateNew')
 try{$file.Write($sealed,0,$sealed.Length)}finally{$file.Dispose()}
}
[Text.Encoding]::ASCII.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser'))
`],{input:secret()+'\n',encoding:'utf8',windowsHide:true}).trim()
if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid desktop key')
const db=open(join(dir,'player.sqlite'))
const bridge=new Hybrid(db)
const origin='http://127.0.0.1:17863'
const origins=['http://tauri.localhost','https://tauri.localhost']
const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
let serverInfo=null,client=clientVersion(),attempt,seq=0,error='',budget=120
function snapshot(){
 const user=owner(db,key)
 const profile=user?db.prepare('SELECT * FROM player_profiles WHERE owner=?').get(user):null
 const player=user?bridge.current(user):null
 return {seq,profile,error,client,server:serverInfo,build:bridge.build,player,
 canSave:!!user&&bridge.ready(user,'save'),canLoad:!!user&&bridge.ready(user,'load'),
 records:user?garage(db,user):[],events:user?db.prepare("SELECT at,kind,species,cause,session FROM player_events WHERE owner=? AND kind IN ('kill','death') ORDER BY at DESC LIMIT 100").all(user):[]}
}
function publish(){
 seq++
 for(const ws of wss.clients){
 if(!ws.authorized)continue
 if(ws.bufferedAmount>65536){ws.terminate();continue}
 ws.send(JSON.stringify(snapshot()))
 }
}
async function profile(id){
 if(!process.env.STEAM_WEB_API_KEY)return
 const url=new URL('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/')
 url.searchParams.set('key',process.env.STEAM_WEB_API_KEY)
 url.searchParams.set('steamids',id)
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000)})
 const p=(await r.json()).response.players[0]
 if(p.steamid!==id)return
 db.prepare('UPDATE player_profiles SET name=?,avatar=? WHERE owner=?').run(p.personaname,/^https:\/\/avatars\.steamstatic\.com\/[\w.]+$/.test(p.avatarfull)?p.avatarfull:null,id)
 publish()
}
async function route(req,res){
 const reply=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(obj))}
 if(req.headers.host!=='127.0.0.1:17863')return reply(403,{})
 const url=new URL(req.url,origin),path=url.pathname
 if(path==='/health'&&req.method==='GET')return reply(200,{service:'YoungDaSick',version:'1.6.0',db:db.prepare('PRAGMA user_version').get().user_version,bridge:!!bridge.adapters.length,site:serverInfo?.status??null})
 if(--budget<0)return reply(429,{})
 if(path==='/callback'&&req.method==='GET'){
 if(!attempt||attempt.state!==url.searchParams.get('state')||attempt.busy)return reply(403,{})
 const pending=attempt
 pending.busy=true
 const id=await verify(url.searchParams,pending).catch(()=>null)
 if(attempt!==pending||pending.expires<Date.now())return reply(403,{})
 attempt=null
 if(!id){error='STEAM_VERIFICATION_FAILED';publish();return reply(403,error)}
 signIn(db,id,key);error='';publish()
 profile(id).catch(()=>console.warn('Profile unavailable'))
 console.info(new Date().toISOString(),'Steam verified')
 return reply(200,'Steam verified. Return to YoungDaSick.')
 }
 if(req.headers.origin){
 if(!origins.includes(req.headers.origin))return reply(403,{})
 res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
 res.setHeader('Access-Control-Allow-Headers','Authorization,Idempotency-Key')
 res.setHeader('Access-Control-Allow-Methods','POST,GET,OPTIONS')
 if(req.method==='OPTIONS')return reply(204,{})
 }
 if(req.headers.authorization!=='Bearer '+key)return reply(401,{})
 if(path==='/state'&&req.method==='GET')return reply(200,snapshot())
 if(req.method!=='POST')return reply(405,{})
 if(path==='/login'){
 attempt=login(origin);error=''
 console.info(new Date().toISOString(),'Steam OpenID started')
 return reply(200,attempt.url)
 }
 if(path==='/logout'){
 attempt=null;error=''
 db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(key));publish();return reply(200,{})
 }
 const user=owner(db,key)
 if(!user)return reply(401,{})
 const op=req.headers['idempotency-key']
 if(!/^[a-f0-9-]{36}$/.test(op??''))return reply(400,{})
 const id=url.searchParams.get('id')??''
 const status=await operate(db,user,path.slice(1),id,op,bridge)
 publish()
 return reply(200,{op,status})
}
const server=createServer((req,res)=>route(req,res).catch(e=>{
 if(!res.headersSent)res.writeHead(409)
 res.end(JSON.stringify(e.message==='UNSUPPORTED'?'UNSUPPORTED':'REQUEST_FAILED'))
}))
server.on('upgrade',(req,socket,head)=>{
 if(req.url!=='/events'||req.headers.host!=='127.0.0.1:17863'||!origins.includes(req.headers.origin)||wss.clients.size>=6)return socket.destroy()
 wss.handleUpgrade(req,socket,head,ws=>{
 ws.alive=true
 ws.on('error',()=>ws.terminate())
 ws.on('pong',()=>ws.alive=true)
 ws.once('message',msg=>{
 if(msg.toString()!==key)return ws.terminate()
 ws.authorized=true;publish()
 })
 setTimeout(()=>{if(!ws.authorized)ws.terminate()},3000).unref()
 })
})
async function refresh(){
 try{serverInfo=await sdvn()}catch{serverInfo=null}
 publish()
}
server.listen(17863,'127.0.0.1',()=>{
 db.exec("UPDATE garage_operations SET status='RECONCILIATION_REQUIRED' WHERE status='PENDING'")
 console.info(new Date().toISOString(),'YoungDaSick 1.6.0 listening')
 refresh()
 setInterval(refresh,30000)
 setInterval(()=>{client=clientVersion();budget=120},60000)
 setInterval(async()=>{
 if(attempt&&attempt.expires<Date.now()){attempt=null;error='STEAM_TIMEOUT'}
 await bridge.refresh().catch(()=>console.warn('Bridge unavailable'))
 if(wss.clients.size)publish()
 },5000)
 setInterval(()=>{for(const ws of wss.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},15000)
})
