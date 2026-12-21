import {UnreadCount,useUnreadReplies} from '@/components/recovery/unread-replies'
import {useEffect,useRef,useState} from 'react'
import {ChevronLeft, Bell, ScanFace, Fingerprint, LockKeyhole, BookOpenText, Inbox, House} from 'lucide-react'
import {useLanguage} from '@/components/recovery/language-provider'
import {back, home, navigate, notice, route, root, usePage} from './navigation'
import {packaged,native} from './session'

export default function LocalLink({prefetch,...props}){ return <a {...props}/> }
export function recordSiteAction(){}
export function MarketingAnalyticsNotice(){return null}
export function MarketingAnalyticsChoices(){return <p>Marketing analytics are off in this app.</p>}
export class BillingTimeoutError extends Error{}
export async function requestBilling(){throw Error('Checkout is unavailable in this test app.')}

// Phone-only wording. The website's own dictionaries cover everything else.
const words={
  back:{en:'Back',es:'Atrás',fa:'بازگشت',fr:'Retour','pt-BR':'Voltar',ar:'رجوع',de:'Zurück',hy:'Հետ',it:'Indietro',el:'Πίσω'},
  steps:{en:'Steps',es:'Pasos',fa:'قدم‌ها',fr:'Étapes','pt-BR':'Passos',ar:'الخطوات',de:'Schritte',hy:'Քայլեր',it:'Passi',el:'Βήματα'},
  face:{en:'Unlock with Face ID',es:'Desbloquear con Face ID',fa:'باز کردن قفل با Face ID',fr:'Déverrouiller avec Face ID','pt-BR':'Desbloquear com o Face ID',ar:'فتح القفل باستخدام Face ID',de:'Mit Face ID entsperren',hy:'Ապակողպել Face ID-ով',it:'Sblocca con Face ID',el:'Ξεκλείδωμα με Face ID'},
  touch:{en:'Unlock with Touch ID',es:'Desbloquear con Touch ID',fa:'باز کردن قفل با Touch ID',fr:'Déverrouiller avec Touch ID','pt-BR':'Desbloquear com o Touch ID',ar:'فتح القفل باستخدام Touch ID',de:'Mit Touch ID entsperren',hy:'Ապակողպել Touch ID-ով',it:'Sblocca con Touch ID',el:'Ξεκλείδωμα με Touch ID'},
  biometric:{en:'Unlock with fingerprint or face',es:'Desbloquear con huella o rostro',fa:'باز کردن قفل با اثر انگشت یا چهره',fr:'Déverrouiller avec l’empreinte ou le visage','pt-BR':'Desbloquear com digital ou rosto',ar:'فتح القفل بالبصمة أو الوجه',de:'Mit Fingerabdruck oder Gesicht entsperren',hy:'Ապակողպել մատնահետքով կամ դեմքով',it:'Sblocca con impronta o volto',el:'Ξεκλείδωμα με δακτυλικό αποτύπωμα ή πρόσωπο'},
  passcode:{en:'Unlock with your screen lock',es:'Desbloquear con el bloqueo de pantalla',fa:'باز کردن قفل با قفل صفحه',fr:'Déverrouiller avec le verrouillage de l’écran','pt-BR':'Desbloquear com o bloqueio de tela',ar:'فتح القفل باستخدام قفل الشاشة',de:'Mit der Displaysperre entsperren',hy:'Ապակողպել էկրանի կողպեքով',it:'Sblocca con il blocco schermo',el:'Ξεκλείδωμα με το κλείδωμα οθόνης'},
  hint:{en:'Asked each time you open the app.',es:'Se pide cada vez que abres la app.',fa:'هر بار که برنامه را باز می‌کنید پرسیده می‌شود.',fr:'Demandé à chaque ouverture de l’app.','pt-BR':'Pedido sempre que você abre o app.',ar:'يُطلب في كل مرة تفتح فيها التطبيق.',de:'Wird bei jedem Öffnen der App abgefragt.',hy:'Պահանջվում է ամեն անգամ, երբ բացում եք հավելվածը։',it:'Richiesto ogni volta che apri l’app.',el:'Ζητείται κάθε φορά που ανοίγετε την εφαρμογή.'},
  offer:{en:'Keep your journal private on this phone. You can change this anytime in Account.',es:'Mantén tu diario privado en este teléfono. Puedes cambiarlo cuando quieras en Cuenta.',fa:'دفتر خود را روی این گوشی خصوصی نگه دارید. هر زمان بخواهید می‌توانید این را در بخش حساب تغییر دهید.',fr:'Gardez votre journal privé sur ce téléphone. Vous pouvez modifier ce choix à tout moment dans Compte.','pt-BR':'Mantenha seu diário privado neste celular. Você pode mudar isso a qualquer momento em Conta.',ar:'حافظ على خصوصية يومياتك على هذا الهاتف. يمكنك تغيير ذلك في أي وقت من الحساب.',de:'Halte dein Tagebuch auf diesem Telefon privat. Du kannst das jederzeit unter Konto ändern.',hy:'Պահեք ձեր օրագիրը գաղտնի այս հեռախոսում։ Կարող եք ցանկացած ժամանակ փոխել սա «Հաշիվ» բաժնում։',it:'Mantieni privato il tuo diario su questo telefono. Puoi cambiarlo quando vuoi in Account.',el:'Κρατήστε το ημερολόγιό σας ιδιωτικό σε αυτό το τηλέφωνο. Μπορείτε να το αλλάξετε οποιαδήποτε στιγμή στον Λογαριασμό.'},
  turnOn:{en:'Turn on',es:'Activar',fa:'فعال‌سازی',fr:'Activer','pt-BR':'Ativar',ar:'تفعيل',de:'Aktivieren',hy:'Միացնել',it:'Attiva',el:'Ενεργοποίηση'},
  notNow:{en:'Not now',es:'Ahora no',fa:'الان نه',fr:'Plus tard','pt-BR':'Agora não',ar:'ليس الآن',de:'Jetzt nicht',hy:'Ոչ հիմա',it:'Non ora',el:'Όχι τώρα'},
  locked:{en:'Your journal is locked',es:'Tu diario está bloqueado',fa:'دفتر شما قفل است',fr:'Votre journal est verrouillé','pt-BR':'Seu diário está bloqueado',ar:'يومياتك مقفلة',de:'Dein Tagebuch ist gesperrt',hy:'Ձեր օրագիրը կողպված է',it:'Il tuo diario è bloccato',el:'Το ημερολόγιό σας είναι κλειδωμένο'},
  unlock:{en:'Unlock',es:'Desbloquear',fa:'باز کردن قفل',fr:'Déverrouiller','pt-BR':'Desbloquear',ar:'فتح القفل',de:'Entsperren',hy:'Ապակողպել',it:'Sblocca',el:'Ξεκλείδωμα'},
  password:{en:'Sign out and log in with password',es:'Cerrar sesión y entrar con contraseña',fa:'خروج و ورود با رمز عبور',fr:'Se déconnecter et se connecter avec un mot de passe','pt-BR':'Sair e entrar com senha',ar:'تسجيل الخروج والدخول بكلمة المرور',de:'Abmelden und mit Passwort anmelden',hy:'Դուրս գալ և մուտք գործել գաղտնաբառով',it:'Esci e accedi con la password',el:'Αποσύνδεση και σύνδεση με κωδικό'},
  noLock:{en:'Set up a screen lock in your phone settings first.',es:'Primero configura un bloqueo de pantalla en los ajustes del teléfono.',fa:'ابتدا در تنظیمات گوشی قفل صفحه را فعال کنید.',fr:'Configurez d’abord un verrouillage de l’écran dans les réglages du téléphone.','pt-BR':'Primeiro configure um bloqueio de tela nas configurações do celular.',ar:'أعدّ قفل الشاشة في إعدادات الهاتف أولاً.',de:'Richte zuerst in den Telefoneinstellungen eine Displaysperre ein.',hy:'Նախ միացրեք էկրանի կողպեքը հեռախոսի կարգավորումներում։',it:'Prima imposta un blocco schermo nelle impostazioni del telefono.',el:'Ρυθμίστε πρώτα κλείδωμα οθόνης στις ρυθμίσεις του τηλεφώνου.'},
  reason:{en:'Open your private journal',es:'Abre tu diario privado',fa:'دفتر خصوصی خود را باز کنید',fr:'Ouvrez votre journal privé','pt-BR':'Abra seu diário privado',ar:'افتح يومياتك الخاصة',de:'Öffne dein privates Tagebuch',hy:'Բացեք ձեր անձնական օրագիրը',it:'Apri il tuo diario privato',el:'Ανοίξτε το ιδιωτικό σας ημερολόγιο'},
}
export function word(key,language){return words[key][language]||words[key].en}

// Which unlock method this phone offers: face, touch, biometric (Android), passcode or none.
function method(){return window.riConfig?.biometry||'none'}
function unlockLabel(language){
  const kind=method()
  return word(kind==='face'?'face':kind==='touch'?'touch':kind==='biometric'?'biometric':'passcode',language)
}
function UnlockIcon(props){
  const kind=method()
  return kind==='face'?<ScanFace {...props}/>:kind==='touch'||kind==='biometric'?<Fingerprint {...props}/>:<LockKeyhole {...props}/>
}

export function MobileBack(){
  const {language}=useLanguage()
  // The first screen has nothing behind it. Members switch sections with the tab bar.
  if(route.path===root())return null
  return <button type="button" className="button button-outline button-small device-back" onClick={back} data-back>
    <ChevronLeft size={17} aria-hidden="true"/><span>{word('back',language)}</span></button>
}

// Home on every public page too: the welcome screen, or Step 10 for signed-in members.
export function MobileHome(){
  const {t}=useLanguage()
  return <button type="button" className="button button-outline button-small device-home" onClick={home} data-app-home>
    <House size={17} aria-hidden="true"/><span>{t('Home','خانه')}</span></button>
}

// Menu entries for sections that are not in the tab bar.
export function MemberShortcuts(){
  const {t}=useLanguage()
  const unread=useUnreadReplies()
  function close(event){
    const menu=event.currentTarget.closest('details')
    if(menu)menu.open=false
  }
  function learn(event){
    close(event)
    const tab=document.querySelector('.member-workspace-tabs [data-tool=learning]')
    if(tab)tab.click()
    else navigate('/app?tool=learning')
  }
  function inbox(event){
    close(event)
    navigate('/app/inbox')
  }
  return <>
    <button type="button" className="button button-small button-outline" data-menu-learn onClick={learn}><BookOpenText size={15} aria-hidden="true"/>{t('Learn','یادگیری')}</button>
    <button type="button" className="button button-small button-outline" data-menu-inbox onClick={inbox}><Inbox size={15} aria-hidden="true"/>{t('Member inbox','صندوق پیام اعضا')}<UnreadCount count={unread}/></button>
  </>
}

async function setLock(on){
  await native('lock',on?'on':'off')
  window.riConfig.lock=on
  window.dispatchEvent(new Event('ri-lock-changed'))
}

export function NativePreferences(){
  const {t,language}=useLanguage()
  const config=window.riConfig
  const [busy,setBusy]=useState(false)
  const [lock,setLockState]=useState(!!config.lock)
  const [alarm,setAlarm]=useState(config.alarm || '20:00')
  useEffect(()=>{
    const sync=()=>setLockState(!!window.riConfig.lock)
    window.addEventListener('ri-lock-changed',sync)
    return ()=>window.removeEventListener('ri-lock-changed',sync)
  },[])
  if(!packaged)return null
  const available=method()!=='none'
  async function toggleLock(on){
    setBusy(true)
    try{await setLock(on);setLockState(on);notice(t('Saved','ذخیره شد'))}
    catch{notice('Check the screen lock on your device.')}
    finally{setBusy(false)}
  }
  async function set(value){
    setBusy(true)
    try{
      await native('alarm',value)
      config.alarm=value
      notice(t('Saved','ذخیره شد'))
    }catch{notice('Allow notifications in your device settings.')}
    finally{setBusy(false)}
  }
  return <section className="dashboard-card form-stack device-options">
    <label className="device-switch">
      <UnlockIcon size={22} aria-hidden="true"/>
      <span><strong>{unlockLabel(language)}</strong><small>{word(available?'hint':'noLock',language)}</small></span>
      <input type="checkbox" role="switch" disabled={busy||!available} checked={lock} onChange={e=>toggleLock(e.target.checked)}/>
    </label>
    <label className="form-field"><span><Bell size={16}/> {t('Daily reminder','یادآوری روزانه')}</span>
      <input type="time" className="form-input" value={alarm} onChange={e=>setAlarm(e.target.value)}/></label>
    <div className="ri-reflection-actions">
      <button type="button" className="button button-outline button-small" disabled={busy||!alarm||alarm===config.alarm}
        onClick={()=>set(alarm)}>{config.alarm===alarm?t('On','روشن'):t('Save','ذخیره')}</button>
      {config.alarm&&<button type="button" className="button button-outline button-small" disabled={busy}
        onClick={()=>set('')}>{t('Turn off','خاموش کردن')}</button>}
    </div>
  </section>
}

// After someone logs in on this phone, offer face or fingerprint unlock once.
export function UnlockOffer(){
  const {language}=useLanguage()
  const page=usePage()
  const modal=useRef(null)
  const pending=useRef(false)
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    function offer(){
      const config=window.riConfig
      if(!packaged||config.lock||method()==='none'||window.riPrefs.getItem('ri-unlock-offered')==='1')return
      pending.current=true
    }
    window.addEventListener('ri-signed-in',offer)
    return ()=>window.removeEventListener('ri-signed-in',offer)
  },[])
  // Wait for the workspace. A new account first shows its recovery code.
  useEffect(()=>{
    const timer=setInterval(()=>{
      if(!pending.current||!window.riSignedIn||!route.path.startsWith('/app')||document.querySelector('dialog[open]'))return
      pending.current=false
      setOpen(true)
    },700)
    return ()=>clearInterval(timer)
  },[page])
  useEffect(()=>{
    const dialog=modal.current
    if(open&&dialog&&!dialog.open)dialog.showModal()
  },[open])
  function finish(){
    window.riPrefs.setItem('ri-unlock-offered','1')
    if(modal.current?.open)modal.current.close()
    setOpen(false)
  }
  async function accept(){
    setBusy(true)
    try{await setLock(true);finish()}
    catch{notice('Check the screen lock on your device.')}
    finally{setBusy(false)}
  }
  if(!open)return null
  return <dialog ref={modal} className="unlock-offer" onClose={finish} aria-labelledby="unlock-offer-title">
    <span className="unlock-offer-icon"><UnlockIcon size={30} aria-hidden="true"/></span>
    <h2 id="unlock-offer-title">{unlockLabel(language)}</h2>
    <p>{word('offer',language)}</p>
    <button type="button" className="button button-primary button-full" disabled={busy} onClick={accept}>{word('turnOn',language)}</button>
    <button type="button" className="button button-outline button-full" disabled={busy} onClick={finish}>{word('notNow',language)}</button>
  </dialog>
}
