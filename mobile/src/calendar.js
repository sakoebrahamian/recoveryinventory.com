import {useEffect,useState} from 'react'

// Only ask for date keys when opening or resuming the member calendar. The
// displayed month can straddle two storage years in the Persian calendar.
export function useCalendarDates(active, days) {
  const [dates,setDates]=useState(()=>new Set())
  const first=days[0].slice(0,4), last=days.at(-1).slice(0,4)
  useEffect(()=>{
    if(!active)return
    let pending
    function refresh(){
      pending?.abort()
      pending=new AbortController()
      const {signal}=pending
      for(const year of new Set([first,last])){
        fetch('/api/inventories?type=step10&dates=1&year='+year,{signal,cache:'no-store'})
          .then(response=>response.ok?response.json():null)
          .then(result=>{
            if(signal.aborted || !Array.isArray(result?.dates))return
            const valid=result.dates.filter(d=>typeof d==='string' && d.startsWith(year+'-'))
            setDates(previous=>new Set([...previous].filter(d=>!d.startsWith(year+'-')).concat(valid)))
          })
          .catch(()=>{ /* Keep known markers during a connection interruption. */ })
      }
    }
    refresh()
    window.addEventListener('ri-calendar-refresh',refresh)
    window.addEventListener('online',refresh)
    return ()=>{
      pending?.abort()
      window.removeEventListener('ri-calendar-refresh',refresh)
      window.removeEventListener('online',refresh)
    }
  },[active,first,last])
  return dates
}

// The queued-save path bypasses the dashboard's normal save handler. Reflect
// its confirmed record without reloading the form or replacing an active draft.
export function useConfirmedDays(year,setRecords,setAnalyticsVersion){
  useEffect(()=>{
    function synced({detail:payload}){
      const date=payload.date
      if(!date.startsWith(year+'-'))return
      setRecords(records=>{
        const old=records.find(r=>r.type==='step10' && r.date===date)
        const saved={id:old?.id??'saved-step10-'+date,type:'step10',date,payload,updatedAt:Math.floor(Date.now()/1000)}
        return [...records.filter(r=>r!==old),saved].sort((a,b)=>a.date.localeCompare(b.date))
      })
      setAnalyticsVersion(n=>n+1)
    }
    window.addEventListener('ri-synced',synced)
    return ()=>window.removeEventListener('ri-synced',synced)
  },[year,setRecords,setAnalyticsVersion])
}
