import { useState, useEffect } from 'react'
import { BookOpen, Sun, Leaf, HeartHandshake, ChevronRight, MessageCircle, RefreshCw, LogOut, Plus, LockKeyhole, Bell, ShieldCheck, Trash2 } from 'lucide-react'
import { useJournal, Language, Back, Field, Export, Link, SunriseArt } from './common'
import { native, api, requireSame, equal, packaged } from './session'
import { step4Types, formatDisplayDate } from '@/lib/inventory'
import { journalThemes } from '@/lib/journal-themes'
import { localizedText } from '@/lib/localization'
import { reflectionText,reflectionChoiceText } from '@/lib/reflection-copy'
import { reflectionFields,reflectionChoices,morningPractices,parseReflection,reflectionFieldLimit } from '@/lib/reflection-journals'
import { inventoryGuideHistoryLimit,inventoryGuideNoteLimit,inventoryGuideStepNames } from '@/lib/inventory-guide'
import { workbookPrompts,workbookSummary } from './workbook'

function localID() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
}
function useRecords(kind) {
  const {demo,demoBooks,notify,protect,t,me}=useJournal()
  const [records,list]=useState(null),[error,fail]=useState(false),[busy,wait]=useState(false)
  const path=kind==='step4'?'step4-workbooks':'reflections'
  async function read(){
    if(demo)return demoBooks.current[kind]||[]
    if(kind==='step4')return (await api(path)).workbooks
    return (await api(path+'?kind='+kind)).entries
  }
  const load=()=>{fail(false);read().then(list).catch(()=>fail(true))}
  useEffect(()=>{load()},[])
  async function save(row,previous,done){
    if(busy)return
    wait(true)
    try {
      const field=kind==='step4'?'id':'date'
      let existing=records
      if(!demo){
        await requireSame(me)
        existing=await read()
        const current=existing.find(r=>row[field]&&r[field]===row[field])
        if(!equal(current?.payload,previous))throw Error('This journal changed on another device. Keep a copy of your writing before reopening it.')
        const response=await api(path,kind==='step4'?row:{...row,kind})
        if(kind==='step4') row.id=response.id
        else row=response.entry
      } else if(field==='id') row.id ||= localID()
      const next=[row,...existing.filter(r=>r[field]!==row[field])]
      if(demo)demoBooks.current[kind]=next
      list(next)
      protect(false);done(row);notify(demo?'Saved for this demo only.':t('Saved'))
    }catch(e){notify(e.status===401?'Sign in again to save.':e.message)}
    finally{wait(false)}
  }
  const placeholder=error?<button className="outline" onClick={load}>Could not load. Try again</button>:<progress aria-label="Loading"/>
  return {records,save,busy,placeholder}
}
function Workbook(){
  const {t,language,protect,currentDay,go}=useJournal()
  const {records,save,busy,placeholder}=useRecords('step4')
  const [book,select]=useState(null),[item,focus]=useState(null)
  const [report,preview]=useState(false)
  const [type,section]=useState('resentment')
  const p=book?.payload
  const texts=workbookSummary(t)
  function change(delta){select({...book,payload:{...p,...delta}});protect(true)}
  function add(){
    const entry={id:localID(),type}
    change({entries:[...p.entries,entry]});focus(entry.id)
  }
  const back=<Back onClick={()=>go('journals')}/>
  if(!records)return <div>{back}{placeholder}</div>
  if(!p)return <section className="narrow stack">{back}<h1>{t('Step 4','گام چهارم')}</h1>
    <button className="primary" onClick={()=>{
      select({payload:{version:2,status:'in_progress',startedDate:currentDay,title:t('My Step 4 inventory','ترازنامه گام چهارم من'),entries:[],intention:'',...Object.fromEntries(Object.keys(texts).map(k=>[k,'']))}})
      protect(true)
    }}><Plus/>{t('New workbook')}</button>
    {records.map(r=><button key={r.id} className="listitem card" onClick={()=>select({...r,payload:{...r.payload,entries:r.payload.entries??[]}})}>{r.payload.title||r.payload.startedDate}<ChevronRight className="direction"/></button>)}
  </section>
  if(report){
    const text=[p.title,p.startedDate,p.intention,...p.entries.flatMap(entry=>[
      localizedText(step4Types.find(s=>s.id===entry.type)??step4Types[0],language),
      ...Object.entries(workbookPrompts(entry.type,t)).filter(([k])=>entry[k]).map(([k,q])=>q+'\n'+entry[k])
    ]),...Object.keys(texts).filter(k=>p[k]).map(k=>texts[k]+'\n'+p[k])].join('\n\n')
    return <section className="stack narrow"><Back onClick={()=>preview(false)}/><h2>{t('Review')}</h2><Export text={text}/></section>
  }
  const selected=p.entries.find(e=>e.id===item)
  const updateEntry=(key,value)=>change({entries:p.entries.map(e=>e.id===item?{...e,[key]:value}:e)})
  return <fieldset disabled={busy} className="spread"><section className="stack">
    {back}<h2>{t('Step 4','گام چهارم')}</h2>
    <label>{t('Inventory name','نام ترازنامه')}<input value={p.title||''} onChange={e=>change({title:e.target.value})}/></label>
    <Field title={t('What is my purpose for completing this inventory?','هدف من از تکمیل این ترازنامه چیست؟')} rows={2} value={p.intention} update={v=>change({intention:v})}/>
    <label>{t('Inventory sections','بخش‌های ترازنامه')}<select value={type} onChange={e=>{section(e.target.value);focus(null)}}>
      {step4Types.map(s=><option key={s.id} value={s.id}>{localizedText(s,language)} ({p.entries.filter(e=>e.type===s.id).length})</option>)}
    </select></label>
    {p.entries.filter(e=>e.type===type).map((entry,i)=><button aria-pressed={entry.id===item} key={entry.id} className="listitem" onClick={()=>focus(entry.id)}>{entry.subject||'# '+(i+1)}<ChevronRight/></button>)}
    <button className="outline" onClick={add}><Plus size={18}/>{t('Add entry')}</button>
  </section>
  <section className="stack">
    {selected&&<article className="card stack">
      {Object.entries(workbookPrompts(selected.type,t)).map(([key,label])=><Field key={key} title={label} rows={2} value={selected[key]} update={v=>updateEntry(key,v)}/>)}
      <button className="plain" onClick={()=>{if(confirm('Remove this entry from this workbook?')){change({entries:p.entries.filter(e=>e.id!==item)});focus(null)}}}><Trash2 size={17}/>{t('Remove','حذف')}</button>
    </article>}
    <details className="card"><summary>{t('Bring the inventory together','جمع‌بندی ترازنامه')}</summary><div className="stack">
      {Object.entries(texts).map(([k,text])=><Field title={text} key={k} value={p[k]} update={v=>change({[k]:v})}/>)}
      <label className="check"><input type="checkbox" checked={p.status==='complete'} onChange={e=>change({status:e.target.checked?'complete':'in_progress'})}/>{t('Complete','کامل')}</label>
    </div></details>
    <div className="savebar"><button className="outline" onClick={()=>preview(true)}>{t('Review')}</button>
    <button className="primary" data-book disabled={!p.title?.trim()} onClick={()=>save({id:book.id,payload:p},records.find(r=>r.id===book.id)?.payload,select)}>{busy?'…':t('Save')}</button></div>
  </section></fieldset>
}

function Other({kind}) {
  const {t,language,go,date,currentDay,notify,protect}=useJournal()
  const {records,save,busy,placeholder}=useRecords(kind)
  const [when,setDate]=useState(date),[draft,set]=useState(null)
  const current=records?.find(r=>r.date===when)?.payload
  const data=draft??current??{}
  const tr=key=>reflectionText(language,key)
  function update(key,value){set({...data,[key]:value,...(key==='patternChoice'&&value?{pattern:''}:{})});protect(true)}
  function pick(d){
    if(!d||d>currentDay||draft&&!confirm(tr('unsaved')))return
    setDate(d);set(null);protect(false)
  }
  const extras=kind==='step67'?['patternChoice','readiness','support','principle']:kind==='step89'?['focus']:[]
  return <div className="spread"><section className="stack">
    <Back onClick={()=>go('journals')}/><h2>{tr(kind)}</h2><p>{tr(kind+'GuideText')}</p>
    <input type="date" aria-label="Date" max={currentDay} value={when} onChange={e=>pick(e.target.value)} disabled={busy}/>
    {records?.length>0&&<label>{tr('savedDates')}<select value={current?when:''} disabled={busy} onChange={e=>pick(e.target.value)}><option value="">—</option>{records.map(r=><option key={r.date} value={r.date}>{formatDisplayDate(r.date,language)}</option>)}</select></label>}
  </section>
  {!records?placeholder:<fieldset disabled={busy} className="card stack">
    {extras.map(k=><label key={k}>{tr(k==='patternChoice'?'pattern':k)}
      <select value={data[k]||''} onChange={e=>update(k,e.target.value)}><option value="">—</option>{reflectionChoices[k].map(v=><option key={v} value={v}>{reflectionChoiceText(language,k,v)}</option>)}</select></label>)}
    {reflectionFields[kind].filter(k=>k!=='pattern'||!data.patternChoice).map(k=>k==='practice'?
      <label key={k}>{tr(k)}<select value={data[k]||''} onChange={e=>update(k,e.target.value)}><option value="">—</option>{morningPractices.map(v=><option key={v} value={v}>{tr(v)}</option>)}</select></label>:
      <Field key={k} title={tr(k)} value={data[k]} max={reflectionFieldLimit(k)} update={v=>update(k,v)}/>)}
    <button className="primary" disabled={!draft} onClick={()=>{
      const payload=parseReflection(kind,data)
      if(!payload)return notify(tr('writeFirst'))
      save({date:when,payload},current,()=>set(null))
    }}>{busy?'…':t('Save')}</button>
  </fieldset>}</div>
}

function Serenity(){
  const {language,t,go}=useJournal()
  const [history,set]=useState([]),[message,write]=useState(''),[consent,allow]=useState(false)
  const [step,select]=useState('step10'),[busy,wait]=useState(false),[issue,fail]=useState('')
  async function send(){
    if(!consent||busy||!message.trim())return
    wait(true);fail('')
    try {
      const {reply}=await api('inventory-guide',{step,language,consent:true,message:message.trim(),history:history.slice(-inventoryGuideHistoryLimit)})
      if(!reply)throw Error()
      set([...history,{role:'member',text:message.trim()},{role:'guide',text:reply}]);write('')
    }catch(e){fail(e.status===429?t('The AI guide has reached a usage limit. You can keep writing and try the guide again later.'):t('The AI guide couldn’t reply. Try again in a moment.'))}
    finally{wait(false)}
  }
  return <div className="stack narrow"><Back onClick={()=>go('journals')}/><h1>{t('Chat with Serenity')}</h1>
    <div className="card stack"><p>{t("Your sponsor and fellowship remain your guides for step work. AI is a writing aid, not a sponsor or a group.", "راهنما و انجمن شما همچنان راهنمای کار کردن قدم‌ها هستند. هوش مصنوعی کمک‌نویس است، نه اسپانسر یا گروه.")}</p>
    <label className="check"><input type="checkbox" checked={consent} onChange={e=>allow(e.target.checked)}/>{t("When you select Send to AI, OpenAI receives your message, recent chat messages, and your language. Avoid names and identifying details.", "با انتخاب «ارسال به هوش مصنوعی»، پیام شما، پیام‌های اخیر گفت‌وگو و زبان شما به OpenAI فرستاده می‌شود. از نوشتن نام و اطلاعات هویتی خودداری کنید.")}</label>
    <select aria-label="Step" value={step} disabled={busy} onChange={e=>{select(e.target.value);set([])}}>
      {Object.entries(inventoryGuideStepNames).map(([k,label])=><option key={k} value={k}>{t(label)}</option>)}</select>
    </div>
    {history.map((item,i)=><article className={'card '+item.role} key={i}><b>{item.role==='member'?t('You'):'Serenity'}</b><p dir="auto">{item.text}</p></article>)}
    {issue&&<p role="alert">{issue}</p>}
    <Field title={t('Your message','پیام شما')} max={inventoryGuideNoteLimit} value={message} update={write} readOnly={busy}/>
    <button className="primary" disabled={!consent||busy||!message.trim()} onClick={send}>{busy?'…':t('Send to AI','ارسال به هوش مصنوعی')}</button>
  </div>
}
export function Journals(){
  const {me,t,language,open,go}=useJournal()
  if(open==='step4'&&me.membershipActive)return <Workbook/>
  if(open==='chat'&&me.inventoryGuideAvailable&&me.membershipActive)return <Serenity/>
  if(['step67','step89','step11'].includes(open)&&me.membershipActive)return <Other kind={open}/>
  const titles=[
    ['step10',BookOpen,t('Step 10','گام دهم'),t('Daily reflection','بازتاب روزانه')],
    ['step4',BookOpen,t('Step 4','گام چهارم'),t('Personal inventory','ترازنامه شخصی')],
    ...[['step11',Sun],['step67',Leaf],['step89',HeartHandshake]].map(([k,Icon])=>[k,Icon,reflectionText(language,k+'Label'),reflectionText(language,k)]),
    ...me.inventoryGuideAvailable&&me.membershipActive?[['chat',MessageCircle,'Serenity',t('Chat with Serenity')]]:[]
  ]
  return <section className="stack"><h1>{t('Journals')}</h1><div className="panorama"><SunriseArt/></div>
    {!me.membershipActive&&<p>{reflectionText(language,'membership')}</p>}
    <div className="tiles">{titles.map(([k,Icon,label,title])=>{
      const locked=!me.membershipActive&&k!=='step10'
      return <button data-journal={k} disabled={locked} key={k} className="tile card" onClick={()=>k==='step10'?go('today'):go('journals',k)}>
        <Icon className="tileIcon"/><span><small>{label}</small><b>{title}</b></span>{locked?<LockKeyhole size={18}/>:<ChevronRight className="direction" size={18}/>}</button>
    })}</div>
  </section>
}

export function Account() {
  const {me,t,language,theme,changeTheme,config,setConfig,signOut,notify,refresh,waiting,demo}=useJournal()
  const [alert,time]=useState(config.alarm||'20:00'),[busy,wait]=useState(false)
  async function setting(op,value){
    if(busy)return
    wait(true)
    try {
      await native(op,value)
      setConfig({...config,[op]:op==='lock'?value==='on':value})
      notify(t('Saved'))
    }catch{notify(op==='lock'?'Check the screen lock on this device.':'Allow notifications in your device settings.')}
    finally{wait(false)}
  }
  return <div className="spread"><section className="stack">
    <h1>{t('Account','حساب')}</h1>
    <article className="card stack"><h2 dir="auto">{me.alias}</h2>
      <div className="row"><ShieldCheck size={18}/>{demo?t('Demo'):me.membershipActive?t('Active membership','عضویت فعال'):me.freeWeekActive?'Step 10 · '+formatDisplayDate(me.trialLast,language):'Read-only'}</div>
      {!demo&&<button className="plain" disabled={waiting} onClick={refresh}><RefreshCw size={17}/> {t('Refresh','بارگذاری مجدد')}</button>}
      <div className="line"><Language/><button className="outline" onClick={signOut} disabled={waiting}><LogOut size={17}/>{demo?t('Close'):t('Sign out','خروج')}</button></div>
    </article>
    {!demo&&<article className="card stack">
      <label className="line"><span className="row"><LockKeyhole size={19}/>{t('App lock')}</span><input type="checkbox" checked={!!config.lock} disabled={busy} onChange={e=>setting('lock',e.target.checked?'on':'off')}/></label>
      <small>Use your device unlock when reopening the app.</small>
      <label><span className="row"><Bell size={19}/>{t('Daily reminder')}</span><input type="time" value={alert} onChange={e=>time(e.target.value)}/></label>
      <small>{config.alarm?'On · '+config.alarm:'Off'} · Your daily check-in is ready.</small>
      <div className="actions">{config.alarm&&<button className="outline" disabled={busy} onClick={()=>setting('alarm','')}>Turn off</button>}
        <button className="primary" disabled={!alert||busy||config.alarm===alert} onClick={()=>setting('alarm',alert)}>{t('Save')}</button></div>
    </article>}
    {packaged&&<div className="links"><Link href="/privacy">{t('Privacy Policy','حریم خصوصی')}</Link><Link href="/terms">{t('Terms of Use','شرایط استفاده')}</Link>
    {!demo&&<Link href="/account-deletion">{t('Request account deletion','درخواست حذف حساب')}</Link>}</div>}
  </section>
  <section className="stack"><h2>{t('Theme')}</h2><div className="themes">
    {journalThemes.map(s=><button key={s.id} aria-pressed={theme===s.id} className="swatch"
      style={{background:s.paper,color:s.ink}} onClick={()=>changeTheme(s.id)}>
      <i style={{background:s.ink,borderColor:s.tint}}/>{t(s.label,s.fa)}</button>)}
  </div></section></div>
}
