import {execFileSync} from 'node:child_process'
import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
const key=execFileSync('powershell.exe',['-NoProfile','-Command',`Add-Type -AssemblyName System.Security
[Text.Encoding]::ASCII.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes((Join-Path $env:LOCALAPPDATA 'YoungDaSickPlayer/desktop.bin')),$null,'CurrentUser'))`],{encoding:'utf8'}).trim()
const url='http://127.0.0.1:17863'
assert.equal((await fetch(url+'/state')).status,401)
assert.equal((await fetch(url+'/callback?state=invalid')).status,403)
const headers={authorization:'Bearer '+key,origin:'http://tauri.localhost'}
const res=await fetch(url+'/state',{headers})
assert.equal(res.status,200)
const state=await res.json()
const ws=new WebSocket(url.replace('http','ws')+'/events',{origin:headers.origin})
let received=false
const timeout=setTimeout(()=>ws.terminate(),8000)
ws.on('open',()=>ws.send(key))
ws.once('message',raw=>{
 const data=JSON.parse(raw)
 assert.ok(data.seq>state.seq)
 assert.equal(data.profile?.owner,state.profile?.owner)
 console.log('REST + WebSocket authenticated snapshot OK',data.client?.build,data.server?.status)
 received=true;clearTimeout(timeout);ws.close()
})
ws.on('close',()=>{if(!received)process.exitCode=1})
