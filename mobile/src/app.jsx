import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { BookHeart,ChartNoAxesCombined,UserRound,CalendarDays,Sun,BookOpen,RefreshCw,CheckCircle2,CloudOff,ArrowRight,AlertCircle } from 'lucide-react'
import { loadTranslations } from '@/lib/localization'
import { supportedLanguage,isRtlLanguage } from '@/lib/languages'
import { journalThemes,supportedTheme } from '@/lib/journal-themes'
import { todayIso,formatDisplayDate } from '@/lib/inventory'
import { api,native,packaged,readDays,checkScope,sampleDays,blankDay,canWrite,pushDay,hasWriting,shift } from './session'
import { translator } from './strings'
import { Context,Mark,Language,Login } from './common'
import { Daily,DateRail,Progress } from './daily'
import { Journals,Account } from './journals'
import './style.css'

const today=()=>todayIso()
const demoAccount=()=>({alias:'Demo',membershipActive:true,draftScope:'demo',demo:true})
function App(){
  const [language,setLanguage]=useState('en'), [theme,setTheme]=useState('sage')
  const [config,setConfig]=useState({})
  const [loading,load]=useState(true), [me,login]=useState(null), [offline,setOffline]=useState(false)
  const [notice,note]=useState(''), [page,move]=useState('today')
  const [days,setDays]=useState({}), [local,edit]=useState(null), [date,setDate]=useState(today)
  const [mode,choose]=useState('quick'), [saving,saveBusy]=useState(false), [conflict,setConflict]=useState(null)
  const [waiting,wait]=useState(false), [open,setOpen]=useState(''), [unsaved,protect]=useState(false)
  const [deviceError,setDeviceError]=useState(false)
  const timer=useRef(), syncing=useRef(false), durable=useRef(null)
  const t=translator(language)
  const currentDay=me?.freeWeekActive? me.trialToday:today()
  const base=days[date]??null
  const data=local?.day??{...blankDay(date),...base,date}
  const demo=!!me?.demo
  const writable=!!me && canWrite(me,date)
  const notify=text=>{note(text);clearTimeout(timer.current);timer.current=setTimeout(()=>note(''),4300)}
  function prefs(lang,skin){
    if(packaged) native('prefs',JSON.stringify({lang,skin})).catch(()=>notify('Could not save settings.'))
  }
  async function changeLanguage(lang) {
    await loadTranslations(lang); setLanguage(lang);prefs(lang,theme)
  }
  function changeTheme(skin){setTheme(skin);prefs(language,skin)}
  useEffect(()=>{
    const skin=journalThemes.find(s=>s.id===theme)
    const root=document.documentElement
    for(const key of ['ink','paper','surface','tint','accent','muted','border','highlight']) root.style.setProperty('--'+key,skin[key])
    root.style.colorScheme=skin.mode
    root.dir=isRtlLanguage(language)?'rtl':'ltr'
    root.lang=language
  },[theme,language])

  function enter(account,records,draft=null){
    const activeDate=draft?.day.date??(account.freeWeekActive? account.trialToday:today())
    setDays(records);login(account);setDate(activeDate);edit(draft);choose('quick');move('today')
    setOpen('');protect(false);setConflict(null)
  }
  async function restore(launch=false) {
    if(!packaged) return
    let stored=null
    try {
      stored=JSON.parse((await native('read'))||'null')
      durable.current=stored
    } catch { throw new Error('Unable to read the protected draft.') }
    try {
      const account=checkScope(await api('account/me'))
      if(stored?.local && stored.me?.draftScope!==account.draftScope){
        await native('forget')
        notify('A draft is waiting. Sign in to the account that wrote it.');return
      }
      const draft=stored?.me?.draftScope===account.draftScope?stored.local:null
      const day=draft?.day.date??(account.freeWeekActive?account.trialToday:today())
      const year=day.slice(0,4)
      const records=await readDays(year)
      if(day.slice(5,7)==='01'){
        try {Object.assign(records,await readDays(String(Number(year)-1)))} catch { /* optional prior-year context */ }
      }
      setOffline(false);enter(account,records,draft)
      if (draft) notify(draft.pending?'Saved on this device. Checking for changes…':'Draft restored on this device.')
    } catch(e) {
      if (e.status===401) {
        if(!launch) throw e
        return
      }
      if(!e.status && launch && stored?.me){
        setOffline(true);enter(stored.me,{},stored.local)
      } else if(launch) setOffline(true)
      else throw e
    }
  }

  useEffect(()=>{
    ;(async()=>{
      if(packaged){
        const settings=await native('config')
        const {lang,skin}=JSON.parse(settings.prefs||'{}')
        const locale=supportedLanguage(lang) || supportedLanguage(navigator.language) || supportedLanguage(navigator.language.split('-')[0]) || 'en'
        await loadTranslations(locale);setLanguage(locale);setTheme(supportedTheme(skin));setConfig(settings)
        if(settings.hasSession !== false) await restore(true)
      }
    })().catch(()=>notify('Could not open local data. Reopen the app.')).finally(()=>load(false))
  },[])

  // Only one active draft is kept on the device. Never cache a full year of private entries.
  useEffect(()=>{
    if(!me||demo) return
    const snapshot={me,local}
    durable.current=snapshot
    native('write',JSON.stringify(snapshot)).then(()=>{
      if(durable.current===snapshot)setDeviceError(false)
    }).catch(()=>{if(durable.current===snapshot)setDeviceError(true)})
  },[local,me])

  async function sync(draft=local, quiet=false){
    if(!draft||!writable||syncing.current||conflict) return
    if(!hasWriting(draft.day)&&!draft.base) return notify(t('Add a reflection before saving.'))
    if(demo){
      setDays(old=>({...old,[date]:draft.day}));edit(null);notify('Saved for this demo only.');return
    }
    syncing.current=true;saveBusy(true)
    try {
      const records=await pushDay(me,draft.day,draft.base)
      setDays(old=>({...old,...records}));edit(null);setOffline(false);notify(t('Saved'))
    } catch(e) {
      if(e.status===409) setConflict({remote:e.remote})
      else if(!e.status){
        if(!draft.pending) edit({...draft,pending:true})
        setOffline(true)
        if(!quiet)notify('Waiting for a connection. Keep this draft until sync is confirmed.')
      } else {
        if (draft.pending) edit({...draft,pending:false})
        if(e.status===401) {login(null);notify('Sign in again to sync your draft.')}
        else notify(e.message)
      }
    } finally {saveBusy(false);syncing.current=false}
  }
  useEffect(()=>{
    if(!me||demo||!local?.pending||conflict||!writable) return
    const retry=()=>sync(local,true)
    const later=setTimeout(retry,2500)
    const id=setInterval(retry,60000)
    window.addEventListener('online',retry)
    window.riResume=retry
    return ()=>{clearInterval(id);clearTimeout(later);delete window.riResume;window.removeEventListener('online',retry)}
  },[me,local,conflict,writable])
  function update(patch) {
    if(!writable||syncing.current||conflict)return
    edit({day:{...data,...patch},base:local?local.base:base,pending:false})
  }
  function guard(){
    if(unsaved&&!window.confirm(t('You have unsaved journal changes. Continue without saving them?')))return false
    protect(false);return true
  }
  function go(next,detail=''){
    if(waiting||saving||!guard()) return
    move(next);setOpen(detail)
    window.scrollTo(0,0)
  }
  function showMode(m){
    choose(m);window.scrollTo(0,0)
  }
  useEffect(()=>{
    window.riBack=()=>{
      if(!me) return false
      if(page==='today'&&mode!=='quick'){showMode('quick');return true}
      if(page==='journals'&&open){go('journals');return true}
      if(page!=='today'){go('today');return true}
      return false
    }
    return ()=>{delete window.riBack}
  })
  async function changeDay(next){
    if(!next||next>currentDay||waiting||saving)return
    if(local&&next!==date){notify('Save or discard your current draft first.');return}
    if(!guard())return
    if(!demo&&next.slice(0,4)!==date.slice(0,4)){
      wait(true)
      try{
        const more=await readDays(next.slice(0,4))
        setDays(old=>({...old,...more}));setOffline(false)
      }catch{notify('Unable to load this year. Please reconnect.');return}
      finally {wait(false)}
    }
    move('today');showMode('quick');setDate(next)
  }
  async function refresh(){
    if(local||saving||waiting){notify('Save your draft before refreshing.');return}
    wait(true)
    try{await restore()}catch(e){if(e.status===401)login(null);notify('Could not refresh. Check your connection and sign-in.')}
    finally{wait(false)}
  }
  async function signOut(){
    if(saving||waiting || (local&&!demo&&!confirm('Discard the unsaved draft on this device and sign out?')))return
    wait(true)
    try{
      if(!demo) {
        try {await api('account/logout',{})}catch{/* local sign-out is still available */}
        await native('forget')
        await native('write','')
        durable.current=null
        if(config.alarm) {await native('alarm','');setConfig({...config,alarm:''})}
      }
      login(null);edit(null);setDays({});setOffline(false);note('');move('today')
    } catch { notify('Could not clear this device. Try signing out again.') }
    finally {wait(false)}
  }
  function discard(){
    if(saving||!confirm('Discard this draft and use the saved entry?'))return
    if(conflict)setDays(old=>({...old,[date]:conflict.remote}))
    setConflict(null);edit(null);notify(t('Saved dates'))
  }
  const shared={t,language,changeLanguage,theme,changeTheme,me,config,setConfig,notify,go,signOut,refresh,
    page,protect,demo,open,date,days,changeDay,currentDay,mode,showMode,data,writable,update,
    saving,waiting,save:()=>sync(),local,base,discard,conflict}
  const nav=[
    ['today',Sun,t('Today','امروز')],['journals',BookHeart,t('Journals')],
    ['progress',ChartNoAxesCombined,t('Progress')],['account',UserRound,t('Account','حساب')]
  ]
  return <Context.Provider value={shared}>
    {loading?<div className="loading"><Mark/></div>:!me?<Login startDemo={()=>enter(demoAccount(),sampleDays(today()))} signIn={()=>restore()} offline={offline}/>:
    <div className="shell">
      <header><Mark/>{demo?<button className="demo" onClick={signOut}>{t('Demo')} · {t('Close')}</button>:<Language/>}</header>
      <nav>{nav.map(([key,Icon,title])=><button key={key} data-nav={key} aria-current={page===key?'page':undefined}
        onClick={()=>key==='today'&&page==='today'?changeDay(currentDay):go(key)}><Icon size={23}/><span>{title}</span></button>)}</nav>
      <main>
        {demo&&<div className="tagline">{t('Demo')} · Sample entries stay in this session.</div>}
        {deviceError&&<div role="alert" className="error">Device save failed. Keep this app open and save online.</div>}
        {offline&&!demo&&<div className="alert"><CloudOff size={18}/>{local?.pending?'Waiting to sync':'Offline. Only your device draft is available.'}<button className="plain" disabled={saving||waiting} onClick={()=>local?sync():refresh()}><RefreshCw size={17}/> Retry</button></div>}
        {waiting&&<progress aria-label="Loading"/>}
        {page==='today'&&<div className="spread"><DateRail/><Daily/></div>}
        {page==='journals'&&<Journals key={open||'list'}/>}
        {page==='progress'&&<Progress/>}
        {page==='account'&&<Account/>}
      </main>
    </div>}
    {notice&&<div className="toast" role="status" onClick={()=>note('')}>{notice}</div>}
  </Context.Provider>
}
createRoot(document.getElementById('app')).render(<App/>)
