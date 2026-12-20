<script lang="ts">
 import {onMount} from 'svelte'
 import {invoke} from '@tauri-apps/api/core'
 import {listen} from '@tauri-apps/api/event'
 import {getCurrentWindow} from '@tauri-apps/api/window'
 type Metric={value?:number,source:string,at:number,label?:string,status?:string,fracture?:boolean,bonus?:string}
 type State={seq:number,error:string,client?:{build:string},build?:string,profile?:{owner:string,name:string,avatar:string},server?:{name:string,status:string,latency:number,at:number},player?:{species:string,online:boolean,at:number,metrics:Record<string,Metric>},records:{id:string,species:string,status:string,saved:number,details:string,build:string}[],events:{kind:string,species:string,at:number,cause:string,session:string}[],canSave:boolean,canLoad:boolean}
 const win=getCurrentWindow(),base='http://127.0.0.1:17863'
 let en=$state(localStorage.lang==='en'), tab=$state(0),pass=$state(false),opacity=$state(Number(localStorage.opacity)||94)
 let keys=$state((localStorage.keys||'F8,F9,F10').split(',') as string[]),keyError=$state(''),auto=$state(false)
 let data=$state<State>(),message=$state(''),busy=$state(false),now=$state(Date.now())
 let token='',socket:WebSocket,delay=1000,last=0,stopped=false,timer:number
 const t=(vi:string,eng:string)=>en?eng:vi
 const date=(n:number)=>n?new Date(n).toLocaleString(en?'en-GB':'vi-VN'):'N/A'
 const tabs=$derived([t('Chỉ số','Status'),'Garage',t('Hồ sơ','Profile'),t('Cài đặt','Settings')])
 const live=$derived(data?.player?.online&&now-data.player.at<15000?data.player:null)
 const labels=$derived([t('Máu','Health'),t('Thức ăn','Hunger'),t('Nước','Thirst'),t('Tăng trưởng','Growth')])
 async function request(path:string,op?:string){
 const res=await fetch(base+path,{method:path==='/state'?'GET':'POST',headers:{Authorization:'Bearer '+token,...(op?{'Idempotency-Key':op}:{})},signal:AbortSignal.timeout(40000)})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
 }
 function retry(){
 data=undefined
 if(!stopped){timer=window.setTimeout(connect,delay);delay=Math.min(30000,delay*2)}
 }
 async function connect(){
 try{
 token=await invoke<string>('connection')
 socket=new WebSocket('ws://127.0.0.1:17863/events')
 last=Date.now()
 socket.onopen=()=>socket.send(token)
 socket.onmessage=e=>{
 const next=JSON.parse(e.data) as State
 last=Date.now();delay=1000
 if(!data||next.seq>data.seq)data=next
 }
 socket.onclose=retry
 }catch{retry()}
 }
 async function bind(){
 try{await invoke('bindings',{keys:[...keys]});localStorage.keys=keys.join(',');keyError=''}
 catch(e){keyError=String(e)}
 }
 async function action(path:string){
 busy=true;message=''
 const op=['/login','/logout','/state'].includes(path)?undefined:crypto.randomUUID()
 try{
 const r=await request(path,op)
 if(path==='/login')await invoke('browse',{url:r})
 else if(path==='/state')data=r
 else if(op)message=r.status+' · '+r.op
 }catch{message=op?'RECONCILIATION_REQUIRED · '+op:t('Không thể kết nối','Connection failed')}
 finally{busy=false}
 }
 onMount(()=>{
 connect();void bind()
 void invoke<boolean>('plugin:autostart|is_enabled').then(v=>auto=v)
 const listeners=[listen('garage',()=>tab=1),listen<boolean>('pass',e=>pass=e.payload)]
 const tick=setInterval(()=>{now=Date.now();if(socket&&now-last>16000){data=undefined;socket.close()}},1000)
 return ()=>{stopped=true;clearInterval(tick);clearTimeout(timer);socket?.close();listeners.forEach(p=>p.then(fn=>fn()))}
 })
</script>
<main style:opacity={opacity/100}>
 <header><button class="drag" onmousedown={()=>win.startDragging()}>◈　YOUNGDASICK　<span>EVRIMA</span></button>
 {#if pass}<small>{keys[1]} · {t('Xuyên chuột','Click-through')}</small>{/if}
 <button onclick={()=>win.hide()} aria-label="Hide">─</button></header>
 <nav>{#each tabs as name,i}<button class:active={tab===i} onclick={()=>tab=i}>{name}</button>{/each}</nav>
 <article>
 {#if !data}<p class="warn">Backend · Disconnected</p>{/if}
 {#if keyError}<p class="warn">{t('Kiểm tra phím tắt','Check shortcuts')} · {keyError}</p>{/if}
 {#if data?.error||message}<p class="warn">{data?.error||message}</p>{/if}
 {#if tab===0}
 <section class="hero"><small>SDVN #1　/　{live?'ONLINE':data?.player?.online===false?'OFFLINE':'N/A'}</small>
 <h2>{live?.species||t('Chưa có dữ liệu','No player data')}</h2>
 {#if !data?.profile}<button class="primary" disabled={!data||busy} onclick={()=>action('/login')}>{t('Đăng nhập Steam','Sign in with Steam')} ↗</button>{/if}
 </section>
 {#each [['health','hunger','thirst','growth'],['prime','elder','eligible','stage'],['bone1','bone2','bone3'],['diet1','diet2','diet3']] as group,g}
 {#if g>0}<h3>{['','Prime & Elder',t('Tình trạng xương','Bone condition'),t('Dinh dưỡng','Diet')][g]}</h3>{/if}
 <div class="grid" class:thirds={g>=2}>
 {#each group as k,i}
 {@const m=live?.metrics?.[k]}
 {@const fresh=m&&now-m.at<15000&&now>=m.at}
 {@const v=fresh&&typeof m?.value==='number'&&m.value>=0&&m.value<=100?m.value:null}
 <section class:low={v!==null&&g===0&&i<3&&v<25}>
 <small>{m?.label||(g===0?labels[i]:g===1?['Prime','Elder',t('Đủ điều kiện','Eligible'),t('Giai đoạn','Stage')][i]:'#'+(i+1))}</small>
 <strong>{v!==null?v.toFixed(1)+'%':fresh?m?.status??'N/A':m?'Stale':'N/A'}</strong>
 {#if v!==null}<progress max="100" value={v}></progress>{/if}
 {#if fresh&&m}<small>{m.source} · {date(m.at)} {m.bonus??''} {m.fracture===true?t('Gãy','Fractured'):''}</small>{/if}
 </section>
 {/each}</div>
 {/each}
 {:else if tab===1}
 <h2>Garage</h2>
 <button onclick={()=>invoke('browse',{url:'https://1.sdvn.org/garage'})}>SDVN #1 · Garage ↗</button>
 <button disabled={!data||busy} onclick={()=>action('/state')}>↻ {t('Làm mới','Refresh')}</button>
 {#if data?.canSave}<button class="primary" disabled={busy} onclick={()=>action('/save')}>Save</button>{:else}<p>Save / Load · Unsupported</p>{/if}
 {#each data?.records??[] as d}
 <section><strong>{d.species}</strong><p>{d.status} · {date(d.saved)} · {d.build}</p>
 {#each Object.entries(JSON.parse(d.details)) as [name,value]}<span>{name} {value??'N/A'}　</span>{/each}
 {#if data?.canLoad&&data.build===d.build}<button disabled={busy} onclick={()=>action('/load?id='+encodeURIComponent(d.id))}>Load</button>{/if}</section>
 {/each}
 {:else if tab===2}
 <h2>Steam</h2>
 {#if data?.profile}
 {#if data.profile.avatar}<img src={data.profile.avatar} alt="" width="48"/>{/if}
 <strong>{data.profile.name||'N/A'}</strong><p>{data.profile.owner}</p>
 <button onclick={()=>action('/logout')}>{t('Đăng xuất','Sign out')}</button>
 {:else}<button disabled={!data||busy} onclick={()=>action('/login')}>{t('Đăng nhập Steam','Sign in with Steam')}</button>{/if}
 <h3>Server</h3>
 <section><strong>{data?.server?.name??'SDVN #1'}</strong>
 <p>{data?.server?data.server.status+' · HTTP '+data.server.latency+' ms · '+date(data.server.at):'N/A'}</p>
 Client · {data?.client?.build??'N/A'}　Server · {data?.build??'N/A'}</section>
 <button onclick={()=>invoke('browse',{url:'https://1.sdvn.org/me'})}>SDVN #1 · {tabs[2]} ↗</button>
 <h3>{t('Lịch sử hạ gục','Kill history')}</h3>
 {#each data?.events??[] as e}<p>{date(e.at)} · {e.kind} · {e.species??'N/A'} · {e.cause??'N/A'} · {e.session??'N/A'}</p>{:else}N/A{/each}
 {:else}
 <h2>{tabs[3]}</h2>
 <button onclick={()=>{en=!en;localStorage.lang=en?'en':'vi'}}>{en?'Tiếng Việt':'English'}</button>
 <label>{t('Độ đậm','Opacity')} {opacity}%<input type="range" min="30" max="100" bind:value={opacity} onchange={()=>localStorage.opacity=opacity}/></label>
 <label>{t('Khởi động cùng Windows','Start with Windows')}<input type="checkbox" checked={auto} onchange={async()=>{await invoke('plugin:autostart|'+(auto?'disable':'enable'));auto=!auto}}/></label>
 {#each [t('Ẩn / hiện','Toggle overlay'),t('Tương tác','Interaction'),'Garage'] as label,i}
 <label>{label}<select bind:value={keys[i]}>{#each Array(12) as _,n}<option>{'F'+(n+1)}</option>{/each}</select></label>
 {/each}
 <button onclick={bind}>{t('Áp dụng phím','Apply shortcuts')}</button>
 {/if}
 </article>
 <footer>SDVN #1 · {data?.server?.status??'N/A'}　 /　Bridge · {live?'Online':'Disconnected'}<button aria-label="Resize" onmousedown={()=>win.startResizeDragging('SouthEast')}>◢</button></footer>
</main>
