import {useState} from 'react'
import {ChevronLeft, Bell, LockKeyhole} from 'lucide-react'
import {useLanguage} from '@/components/recovery/language-provider'
import {back, notice} from './navigation'
import {packaged,native} from './session'

export default function LocalLink({prefetch,...props}){ return <a {...props}/> }
export function recordSiteAction(){}
export function MarketingAnalyticsNotice(){return null}
export function MarketingAnalyticsChoices(){return <p id="analytics-choices">Marketing analytics are off in this app.</p>}
export class BillingTimeoutError extends Error{}
export async function requestBilling(){throw Error('Checkout is unavailable in this test app.')}

const label={en:'Back',es:'Atrás',fa:'بازگشت',fr:'Retour','pt-BR':'Voltar',ar:'رجوع',de:'Zurück',hy:'Հետ',it:'Indietro',el:'Πίσω'}
export function MobileBack(){
  const {language}=useLanguage()
  return <button type="button" className="button button-outline button-small device-back" onClick={back} data-back>
    <ChevronLeft size={17} aria-hidden="true"/><span>{label[language]}</span></button>
}

export function NativePreferences(){
  const {t}=useLanguage()
  const config=window.riConfig
  const [busy,setBusy]=useState(false)
  const [alarm,setAlarm]=useState(config.alarm || '20:00')
  if(!packaged)return null
  async function set(op,value){
    setBusy(true)
    try{
      await native(op,value)
      config[op]=op==='lock'?value==='on':value
      notice(t('Saved','ذخیره شد'))
    }catch{notice(op==='lock'?'Check the screen lock on your device.':'Allow notifications in your device settings.')}
    finally{setBusy(false)}
  }
  return <section className="dashboard-card form-stack device-options">
    <h3>{t('On this device','روی این دستگاه')}</h3>
    <label className="confirmation-check"><input type="checkbox" disabled={busy} checked={!!config.lock}
      onChange={e=>set('lock',e.target.checked?'on':'off')}/><LockKeyhole size={17}/>{t('App lock','قفل برنامه')}</label>
    <label className="form-field"><span><Bell size={16}/> {t('Daily reminder','یادآوری روزانه')}</span>
      <input type="time" className="form-input" value={alarm} onChange={e=>setAlarm(e.target.value)}/></label>
    <div className="ri-reflection-actions">
      <button type="button" className="button button-outline button-small" disabled={busy||!alarm||alarm===config.alarm}
        onClick={()=>set('alarm',alarm)}>{config.alarm===alarm?t('On','روشن'):t('Save','ذخیره')}</button>
      {config.alarm&&<button type="button" className="button button-outline button-small" disabled={busy}
        onClick={()=>set('alarm','')}>{t('Turn off','خاموش')}</button>}
    </div>
  </section>
}
