import {useState} from 'react'
import { CalendarDays,ChevronRight,Check,CircleMinus,Heart,Sun,Share2,Save,Undo2 } from 'lucide-react'
import { step10Questions,step10QuestionSetVersion,principleCategories,questionPrincipleName,formatDisplayDate } from '@/lib/inventory'
import { localizedText } from '@/lib/localization'
import { formatStep10Inventory,step10ReflectionLabel } from '@/lib/step10-report'
import { reflectionText } from '@/lib/reflection-copy'
import { reflectionFields,calculateStep10Analytics } from '@/lib/step10-analytics'
import { languageLocale,dateTimeFormat } from '@/lib/languages'
import { useJournal,Export,Field,Back } from './common'
import { shift } from './session'

function niceDay(date,lang,options) {
  return dateTimeFormat(languageLocale(lang,true),options).format(new Date(date+'T12:00:00'))
}
export function DateRail(){
  const {date,t,language,days,currentDay,changeDay,go}=useJournal()
  const start=shift(date,-((new Date(date+'T12:00:00').getDay()+6)%7))
  const recent=Object.keys(days).filter(d=>days[d]&&d<=currentDay).sort().reverse().slice(0,6)
  return <aside>
    <div className="line">
      <h1>{date===currentDay?t('Today','امروز'):niceDay(date,language,{weekday:'long'})}</h1>
      <label className="date"><CalendarDays size={17}/>{niceDay(date,language,{month:'short',day:'numeric',year:'numeric'})}
        <input type="date" aria-label="Choose date" min="1900-01-01" max={currentDay} value={date} onChange={e=>changeDay(e.target.value)}/></label>
    </div>
    <div className="week">{Array.from({length:7},(_,i)=>{
      const d=shift(start,i)
      return <button key={d} className="day" disabled={d>currentDay} aria-pressed={d===date} onClick={()=>changeDay(d)} aria-label={formatDisplayDate(d,language)}>
        <span>{niceDay(d,language,{weekday:'short'})}</span><b>{niceDay(d,language,{day:'numeric'})}</b>
        <i className={days[d]?'recorded':''}/></button>
    })}</div>
    <div className="desktop stack">
      <div className="line"><h3>{t('Saved dates','تاریخ‌های ذخیره‌شده')}</h3><button className="text" onClick={()=>go('progress')}>{t('History')}</button></div>
      {recent.length===0?<p>Your saved days will appear here.</p>:recent.map(d=><button key={d} onClick={()=>changeDay(d)} className="listitem"><Check size={17}/>{formatDisplayDate(d,language)}<ChevronRight className="direction" size={17}/></button>)}
      <button className="outline" onClick={()=>go('journals','step11')}><Sun size={18}/>{reflectionText(language,'step11')}</button>
    </div>
  </aside>
}

function Questions() {
  const {language,t,data,update,writable}=useJournal()
  const [group,view]=useState(0)
  const set=principleCategories[group]
  function answer(id,value){
    const states={...data.states}
    if(states[id]===value)delete states[id]
    else states[id]=value
    const attentionNotes={...data.attentionNotes}
    if(states[id]!=='attention'&&attentionNotes[id]){
      if(!confirm('Changing this answer will remove its note. Continue?'))return
      delete attentionNotes[id]
    }
    update({states,attentionNotes,questionSetVersion:step10QuestionSetVersion})
  }
  function change(n){view(n);window.scrollTo(0,0)}
  return <>
    <div className="switch sectionTabs">{principleCategories.map((c,i)=><button key={c.id} aria-pressed={i===group} onClick={()=>change(i)}>{localizedText(c,language)}</button>)}</div>
    {step10Questions.map((q,i)=>q.category!==set.id?null:<article className="card question" key={q.id}>
      <div className="eyebrow">{String(i+1).padStart(2,'0')} · {questionPrincipleName(q.id,language)}</div>
      <h3>{localizedText(q,language)}</h3>
      <div className="answers">
        {[['practiced',Check,t('Practiced','تمرین کردم')],['attention',Heart,t('Needs attention','نیاز به توجه')],['na',CircleMinus,t('Didn’t come up today','امروز پیش نیامد')]].map(([key,Icon,text])=>
          <button key={key} data-pick={key} aria-pressed={data.states[q.id]===key} disabled={!writable} onClick={()=>answer(q.id,key)}><Icon size={17}/>{text}</button>)}
      </div>
      {data.states[q.id]==='attention'&&<Field readOnly={!writable} title={t('What happened today that needs attention?','امروز چه اتفاقی افتاد که نیاز به توجه دارد؟')} rows={2} value={data.attentionNotes[q.id]}
        update={v=>update({attentionNotes:{...data.attentionNotes,[q.id]:v}})}/>}
    </article>)}
    <div className="actions">
      {group>0&&<button className="outline" onClick={()=>change(group-1)}>{t('Previous')}</button>}
      {group<2&&<button className="outline" onClick={()=>change(group+1)}>{t('Next')}<ChevronRight size={17} className="direction"/></button>}
    </div>
  </>
}

function Review() {
  const {language,t,data,showMode}=useJournal()
  const [all,toggle]=useState(false)
  const states=Object.values(data.states)
  const text=all?formatStep10Inventory(data,language,t):[
    t('Step 10 Daily Inventory','ترازنامه روزانه گام دهم'),formatDisplayDate(data.date,language),
    t('Practiced','تمرین کردم')+' · '+states.filter(x=>x==='practiced').length,
    t('Needs attention','نیاز به توجه')+' · '+states.filter(x=>x==='attention').length,
    t('Didn’t come up today','امروز پیش نیامد')+' · '+states.filter(x=>x==='na').length,
  ].join('\n')
  return <section className="card stack"><Back onClick={()=>showMode('quick')}/><h2>{t('Sponsor summary','خلاصه برای راهنما')}</h2>
    <p>{!all&&t('Saved answers only. Written reflections and notes stay private.','فقط پاسخ‌ها. نوشته‌ها و یادداشت‌های شما خصوصی می‌ماند.')}</p>
    <label className="check"><input type="checkbox" checked={all} onChange={e=>toggle(e.target.checked)}/>{t('Full journal','دفتر کامل')} · {t('Daily reflection','بازتاب روزانه')} + {t('Notes','یادداشت‌ها')}</label>
    <Export text={text}/></section>
}

export function Daily(){
  const {language,t,data,mode,showMode,local,base,update,save,saving,writable,date,conflict,discard,waiting}=useJournal()
  const done=step10Questions.filter(q=>data.states[q.id]).length
  if(mode==='review')return <Review/>
  return <section className="stack">
    <div className="hero">
      <div><div className="eyebrow">{t('Step 10','گام دهم')}</div><h2>{t('Daily reflection','بازتاب روزانه')}</h2>
        <span>{local?.pending?'Waiting for sync':local?'Draft':base?t('Saved'):'One moment at a time'}</span>
      </div>
      <div className="ring" aria-label={done+' / '+step10Questions.length}>
        <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" opacity=".23" strokeWidth="5"/>
          <circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" pathLength="100" strokeDasharray={done/step10Questions.length*100+' 100'} transform="rotate(-90 40 40)" strokeWidth="5" strokeLinecap={done?'round':'butt'}/></svg>
        <b>{done}<small>/{step10Questions.length}</small></b></div>
    </div>
    {conflict&&<div className="error stack" role="alert">
      This date changed on another device. Your draft is still here. Review or export it before loading the other version.
      <button className="outline" onClick={()=>showMode('review')}>{t('Review')}</button>
      <button className="outline" onClick={discard}>Discard draft and reload</button></div>}
    {!writable&&<div className="alert">This date is read-only. You can still review and share saved entries.</div>}
    <div className="switch">
      <button aria-pressed={mode==='quick'} onClick={()=>showMode('quick')}>{reflectionText(language,'quick')}</button>
      <button data-full aria-pressed={mode==='full'} onClick={()=>showMode('full')}>{t('Full inventory')}</button>
    </div>
    <fieldset className="stack" disabled={saving||!!conflict||waiting}>
      {mode==='full'&&<Questions key={date}/>}
      <article className="card stack">
        {mode==='full'&&<h2>{t('Daily reflection','بازتاب روزانه')}</h2>}
        {(mode==='quick'?['highlights','attention','tomorrow']:reflectionFields).map((k,i)=>
          <Field key={k} title={mode==='quick'&&i<2?reflectionText(language,i?'needsAttention':'wentWell'):step10ReflectionLabel(k,t)}
            value={data[k]} readOnly={!writable} rows={mode==='quick'?2:3} update={v=>update({[k]:v})}/>)}
      </article>
    </fieldset>
    <div className="savebar">
      {local&&<button className="plain" aria-label="Discard draft" disabled={saving} onClick={discard}><Undo2 size={19}/></button>}
      <button className="outline" onClick={()=>showMode('review')} disabled={saving}><Share2 size={18}/>{t('Review')}</button>
      {writable&&<button className="primary" data-save disabled={!local||saving||waiting||!!conflict} onClick={save}><Save size={18}/>{saving?'…':t('Save inventory','ذخیره ترازنامه')}</button>}
    </div>
  </section>
}

export function Progress(){
  const {t,days,language,currentDay,changeDay,date}=useJournal()
  const [period,select]=useState(7)
  const [filter,search]=useState('')
  const rows=Object.entries(days).filter(([,d])=>d).map(([date,payload])=>({date,payload}))
  const end=date
  const stats=calculateStep10Analytics(rows,end,shift(end,1-period))
  const history=rows.filter(r=>r.date<=currentDay&&[r.date,...reflectionFields.map(k=>r.payload[k]),...Object.values(r.payload.attentionNotes||{})].join(' ').toLocaleLowerCase().includes(filter.toLocaleLowerCase())).sort((a,b)=>b.date.localeCompare(a.date))
  return <div className="spread">
    <section className="stack"><h1>{t('Progress')}</h1>
      <div className="switch">{[7,14,30].map(n=><button key={n} aria-pressed={period===n} onClick={()=>select(n)}>{t('{count} days','{count} روز').replace('{count}',n)}</button>)}</div>
      <small>{formatDisplayDate(shift(end,1-period),language)} – {formatDisplayDate(end,language)}</small>
      <article className="card stack">
        <div className="line"><h2>{stats.totalAnswered?stats.practiceRate+'%':'—'}</h2><b>{t('Practiced','تمرین کردم')}</b></div>
        <div className="bars" style={{height:period===30?120:105}}>
          {Array.from({length:period},(_,i)=>{
            const d=shift(end,i+1-period),st=Object.values(days[d]?.states||{})
            const n=st.filter(v=>v==='practiced').length,m=st.filter(v=>v==='attention').length
            return <div key={d} title={d} className="bar"><i style={{height:(n+m?100*n/(n+m):0)+'%'}}/></div>
          })}
        </div>
        {[[t('Saved dates','روزهای ذخیره شده'),stats.totalEntries],[t('Practiced','تمرین کردم'),stats.totalPracticed],[t('Needs attention','نیاز به توجه'),stats.totalAttention],[t('Didn’t come up today','امروز پیش نیامد'),stats.totalNA]].map(([s,n])=>
          <div className="line" key={s}><span>{s}</span><b>{n}</b></div>)}
      </article>
      {stats.topPracticed.length>0&&<div className="card stack"><h3>{t('Practiced','تمرین کردم')}</h3>
        {stats.topPracticed.slice(0,3).map(q=><div key={q.id} className="line"><span>{questionPrincipleName(q.id,language)}</span><b>{q.practiced}</b></div>)}</div>}
    </section>
    <section className="stack"><h2>{t('History')}</h2><input type="search" aria-label={t('History')} placeholder={t('Search reflections','جستجوی بازتاب‌ها')} value={filter} onChange={e=>search(e.target.value)}/>
    <input type="date" aria-label="Open a different year" max={currentDay} value={date} onChange={e=>changeDay(e.target.value)}/>
    {history.length===0?<p>No saved entries in this view.</p>:<div className="card">{history.map(({date})=>
      <button key={date} className="listitem" onClick={()=>changeDay(date)}><CalendarDays size={17}/>{formatDisplayDate(date,language)}<ChevronRight className="direction" size={18}/></button>)}</div>}
    </section>
  </div>
}
