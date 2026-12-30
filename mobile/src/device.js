import {todayIso} from '@/lib/inventory'
import {themePreferenceKey, supportedTheme, isDarkTheme} from '@/lib/journal-themes'
import {supportedLanguage} from '@/lib/languages'
import {packaged, native, pushDay, checkScope, equal} from './session'
import {allowExit, notice, reset, route} from './navigation'
import {word} from './adapters'

const cachedDays=new Map()
const drafts=new Map()
const prefs=new Map()
// What each account has visited and been dealt in Flip Side, kept on this device.
const visitedPrefix='ri-flip-side-'
let owner=null, writing=Promise.resolve(), syncing=false, readFailed=false, signingOut=false
function keyOf(date){return 'ri-step10-draft:'+owner.draftScope+':'+date}
function store(){
  if(!owner || readFailed || signingOut)return
  const value=JSON.stringify({me:owner,drafts:[...drafts.values()]})
  writing=writing.then(()=>native('write',value))
    .catch(()=>notice('Could not save the draft on this device. Save online before closing.'))
}
function addDraft(day,pending=false){
  const key=keyOf(day.date)
  const previous=drafts.get(key)
  if(previous && equal(previous.day,day) && (!pending || previous.pending))return previous
  const entry={day,base:previous?previous.base:cachedDays.get(day.date)??null,pending}
  drafts.set(key,entry)
  store()
  return entry
}
window.riDrafts={
  initialDay(scope){return scope===owner?.draftScope?[...drafts.values()].at(-1)?.day.date:null},
  getItem(key){return drafts.has(key)?JSON.stringify(drafts.get(key).day):null},
  setItem(key,value){
    const day=JSON.parse(value)
    if(owner && key===keyOf(day.date))addDraft(day)
  },
  removeItem(key){if(drafts.delete(key))store()}
}
window.riPrefs={
  getItem:key=>prefs.get(key)??null,
  setItem(key,value){
    prefs.set(key,value)
    if(!packaged)return
    const next={lang:prefs.get('ri-language'),skin:prefs.get(themePreferenceKey),trial:prefs.get('ri-trial-notice-hidden'),offer:prefs.get('ri-unlock-offered'),
      visited:Object.fromEntries([...prefs].filter(([name])=>name.startsWith(visitedPrefix)))}
    native('prefs',JSON.stringify(next)).catch(()=>notice('Could not remember preferences.'))
    if(key===themePreferenceKey||key==='ri-language')syncChrome()
  }
}

// Match the phone's status bar, navigation bar and lock screen to the chosen theme and language.
function hex(css){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=css
  ctx.fillRect(0,0,1,1)
  const [r,g,b]=ctx.getImageData(0,0,1,1).data
  return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('')
}
let chromeFrame=0
export function syncChrome(){
  if(!packaged)return
  cancelAnimationFrame(chromeFrame)
  // Wait one frame so the new theme's colors are applied before reading them.
  chromeFrame=requestAnimationFrame(()=>{
    const probe=document.createElement('span')
    probe.style.cssText='position:absolute;visibility:hidden;color:var(--text);background:var(--paper)'
    document.body.append(probe)
    const style=getComputedStyle(probe)
    const paper=hex(style.backgroundColor), ink=hex(style.color)
    probe.remove()
    const language=prefs.get('ri-language')||'en'
    const text=Object.fromEntries(['locked','unlock','password','reason'].map(key=>[key,word(key,language)]))
    native('chrome',JSON.stringify({paper,ink,dark:document.documentElement.hasAttribute('data-ri-dark'),rtl:['fa','ar'].includes(language),...text})).catch(()=>{})
  })
}

function response(status,body){
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}})
}
async function retry(){
  if(syncing||!owner||signingOut||!window.riSignedIn)return
  syncing=true
  try{
    for(const [key,entry] of drafts){
      if(!entry.pending)continue
      try{
        await pushDay(owner,entry.day,entry.base)
        if(signingOut)break
        cachedDays.set(entry.day.date,entry.day)
        if(drafts.get(key)===entry){
          drafts.delete(key)
          store()
          window.dispatchEvent(new CustomEvent('ri-synced',{detail:entry.day}))
          notice('Your saved draft synced.')
        }else if(drafts.has(key)){
          drafts.get(key).base=entry.day
          store()
        }
      }catch(e){
        if(e.status && drafts.get(key)===entry){
          entry.pending=false
          store()
          notice(e.message+' Your draft is still on this device.')
        }
      }
    }
  }finally{syncing=false}
}
async function save(body){
  const {payload,date}=JSON.parse(body)
  if(!owner || !date || payload?.date!==date || signingOut)return response(401,{error:'Please sign in again.'})
  if(syncing)return response(409,{error:'Another save is finishing. Please try again.'})
  const key=keyOf(date)
  const entry=addDraft(payload)
  syncing=true
  try{
    await pushDay(owner,payload,entry.base)
    cachedDays.set(date,payload)
    if(drafts.get(key)===entry)window.riDrafts.removeItem(key)
    return response(200,{ok:true})
  }catch(e){
    if(e.status){
      if(e.status===409)notice('This entry changed elsewhere. Your draft is still available. Open it again to review or discard.')
      return response(e.status,{error:e.message})
    }
    addDraft(payload,true)
    return response(503,{error:'Waiting to sync. Keep the draft on this device and reconnect.'})
  }finally{syncing=false}
}

// Website components use the existing native HTTPS client. Public views never need
// the member record. No tracking, web checkout or arbitrary origins go through it.
async function request(input,init={}){
  if(typeof input!=='string'||!input.startsWith('/api/') || !['GET','POST'].includes(init.method||'GET'))
    throw new Error('Unsupported request')
  const path=input.slice(5), resource=path.split('?')[0]
  if(init.signal?.aborted)throw new DOMException('Cancelled','AbortError')
  if(resource==='account/navigation')return response(200,{signedIn:!!window.riSignedIn,showSubscribe:false})
  if(!packaged || resource.startsWith('billing/'))return response(403,{error:'This action requires the installed app.'})
  if(resource==='account/me'&&!window.riSignedIn)return response(401,{})
  if(init.method==='POST' && resource==='inventories')return save(init.body)
  const args={path}
  if(init.method==='POST')args.body=init.body||'{}'
  let result
  try{
    result=await native('api','',args)
  }catch{
    if(owner && window.riSignedIn){
      if(resource==='account/me' && route.path==='/app'){
        notice('Offline. Only drafts stored on this device are available.')
        return response(200,{...owner,trialZone:owner.trialZone||'UTC',trialToday:owner.trialToday||todayIso()})
      }
      if(resource==='inventories'&&!init.body){
        if(path.includes('dates=1'))throw Error('Saved dates are unavailable offline.')
        const inventories=[...drafts.values()].filter(v=>v.base)
          .map(v=>({type:'step10',date:v.day.date,payload:v.base}))
        return response(200,{inventories})
      }
    }
    throw Error('Could not connect. Check your internet connection and try again.')
  }
  if(init.signal?.aborted)throw new DOMException('Cancelled','AbortError')
  if(signingOut)return response(401,{})
  const {body,status}=result
  if(status===401 && resource==='account/me')window.riSignedIn=false
  if(status>=200&&status<300){
    if(['account/create','account/recover','account/password/login','account/email/verify'].includes(resource)){
      window.riSignedIn=true
      window.dispatchEvent(new Event('ri-signed-in'))
    }
    if(resource==='account/me'){
      const next=checkScope(body)
      if(owner && owner.draftScope!==next.draftScope){
        if(drafts.size){
          window.riSignedIn=false
          await native('forget')
          notice('This device has an unsaved draft. Sign in to the original account.')
          return response(401,{})
        }
        cachedDays.clear()
      }
      owner=next
      if(!readFailed)store()
    }
    if(resource==='inventories' && body.inventories && !path.includes('dates=1')){
      for(const item of body.inventories)if(item.payload)cachedDays.set(item.date,item.payload)
    }
  }
  return response(status,body)
}
export async function logOut(){
  if(signingOut || !allowExit())return false
  if(syncing){notice('Finishing your save…');return false}
  if(drafts.size && !confirm('Discard unsaved Step 10 drafts on this device and sign out?'))return false
  signingOut=true
  try{
    await native('api','',{path:'account/logout',body:'{}'}).catch(()=>{})
    await writing
    await native('forget')
    await native('write','')
    drafts.clear()
    cachedDays.clear()
    owner=null
    window.riSignedIn=false
    if(window.riConfig.alarm){
      await native('alarm','').catch(()=>{})
      window.riConfig.alarm=''
    }
    reset('/recover')
    return true
  }catch{notice('Could not clear the session on this device. Try signing out again.');return false}
  finally{signingOut=false}
}

export async function setup(){
  const config=window.riConfig=packaged?await native('config'):{}
  let saved={}
  try{saved=JSON.parse(config.prefs||'{}')}catch{}
  const theme=supportedTheme(saved.skin)
  prefs.set(themePreferenceKey,theme)
  prefs.set('ri-language',supportedLanguage(saved.lang)||supportedLanguage(navigator.language)||supportedLanguage(navigator.language.split('-')[0])||'en')
  prefs.set('ri-trial-notice-hidden',saved.trial||'0')
  prefs.set('ri-unlock-offered',saved.offer||'0')
  for(const [name,value] of Object.entries(saved.visited||{}))if(name.startsWith(visitedPrefix)&&typeof value==='string')prefs.set(name,value)
  // Avenir Next and Georgia ship with iPhones but not Android. Use the bundled look-alikes there.
  const fonts=document.getElementById('android-fonts')
  if(fonts && /Android/i.test(navigator.userAgent)){
    const style=document.createElement('style')
    style.textContent=fonts.innerHTML
    document.head.append(style)
  }
  document.documentElement.dataset.riTheme=theme
  if(isDarkTheme(theme))document.documentElement.dataset.riDark=''
  window.riSignedIn=!!config.hasSession
  window.fetch=request
  if(!packaged)return
  if(config.hasSession){
    try{
      const saved=JSON.parse((await native('read'))||'null')
      readFailed=false
      if(saved?.me){
        owner=checkScope(saved.me)
        // Migrate version 1's single protected offline draft in place.
        for(const item of saved.drafts??(saved.local?[saved.local]:[]))drafts.set(keyOf(item.day.date),item)
      }
    }catch{readFailed=true;throw Error('Unable to read protected data. Please reopen the app.')}
  }
  // From the lock screen: sign out here so the member can log in with a password instead.
  window.riPasswordInstead=async()=>{
    if(await logOut())await native('signedOut').catch(()=>{})
  }
  window.riResume=()=>{
    window.dispatchEvent(new Event('ri-calendar-refresh'))
    return retry()
  }
  syncChrome()
  window.addEventListener('online',retry)
  window.setInterval(retry,60000)
  setTimeout(retry,3500)
  async function fileAction(file,op){
    try{
      const reader=new FileReader()
      const content=await new Promise((resolve,reject)=>{
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.onerror=reject
        reader.readAsDataURL(file)
      })
      await native(op,content,{mime:file.type})
    }catch{notice(op==='sharePDF'?'Could not open the share menu. Try Download PDF.':'Could not open the save dialog.')}
  }
  window.riDownload=file=>fileAction(file,'document')
  window.riShareReport=file=>fileAction(file,'sharePDF')
  window.riDownloadCode=code=>window.riDownload(new Blob([code],{type:'text/plain'}))
  window.print=()=>native('printPage').catch(()=>notice('Printing unavailable.')).finally(()=>window.dispatchEvent(new Event('afterprint')))
  try{
    Object.defineProperty(navigator,'share',{value:({text})=>native('share',text)})
    Object.defineProperty(navigator,'canShare',{value:data=>!!data.text&&!data.files})
    Object.defineProperty(navigator,'clipboard',{value:{writeText:text=>native('copy',text)}})
  }catch{/* Keep system share support where browser APIs are read-only. */}
}
