import {randomBytes} from 'node:crypto'
export const secret=()=>randomBytes(32).toString('hex')
export const endpoint='https://steamcommunity.com/openid/login'
const ns='http://specs.openid.net/auth/2.0'
export function login(origin){
 const state=secret(), callback=origin+'/callback?state='+state
 const query=new URLSearchParams({'openid.ns':ns,'openid.mode':'checkid_setup','openid.return_to':callback,'openid.realm':origin+'/', 'openid.identity':ns+'/identifier_select','openid.claimed_id':ns+'/identifier_select'})
 return {state,callback,url:endpoint+'?'+query,expires:Date.now()+300000}
}
export async function verify(query,attempt){
 if(!attempt||Date.now()>attempt.expires||query.get('state')!==attempt.state) return
 const form=new URLSearchParams()
 for(const [k,v] of query){
   if(query.getAll(k).length!==1)return
   if(k.startsWith('openid.'))form.set(k,v)
 }
 const field=k=>form.get('openid.'+k)
 const signed=field('signed')?.split(',')??[]
 if(!['op_endpoint','return_to','response_nonce','assoc_handle','identity','claimed_id'].every(k=>signed.includes(k)&&field(k)))return
 if(field('ns')!==ns||field('mode')!=='id_res'||field('op_endpoint')!==endpoint||field('return_to')!==attempt.callback||field('identity')!==field('claimed_id'))return
 const id=/^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/.exec(field('identity'))?.[1]
 const time=Date.parse(field('response_nonce').slice(0,20))
 if(!id||!Number.isFinite(time)||Math.abs(Date.now()-time)>300000)return
 form.set('openid.mode','check_authentication')
 const response=await fetch(endpoint,{method:'POST',body:form,redirect:'error',signal:AbortSignal.timeout(10000)})
 if(response.ok&&/^is_valid:true\r?$/m.test(await response.text()))return id
}
