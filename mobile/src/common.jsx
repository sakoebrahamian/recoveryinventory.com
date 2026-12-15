import { useContext, createContext, useState } from 'react'
import { languages,languageNames } from '@/lib/languages'
import { signupTermsVersion } from '@/lib/signup-terms'
import { reflectionText } from '@/lib/reflection-copy'
import { Globe2,Check,ArrowRight,ArrowLeft,Eye,EyeOff,BookOpen,Sunrise,ShieldCheck } from 'lucide-react'
import { api,native,packaged } from './session'

export const Context = createContext({})
export const useJournal = ()=>useContext(Context)

export function Mark() {
  return <div className="mark"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 160 160">
    <rect width="160" height="160" rx="38" fill="#071c2b"/>
    <path d="M31 117 V46 H72 Q94 46 94 66 Q94 85 71 86 H31 M65 86 L97 117" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M119 47 V118" stroke="#21bda8" strokeWidth="12" strokeLinecap="round"/>
    <circle cx="119" cy="31" r="6" fill="#21bda8"/>
  </svg><span>Recovery Inventory</span></div>
}

export function SunriseArt(){
  return <svg className="dawn" aria-hidden="true" viewBox="0 0 420 200" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="horizon" x2="0" y2="1"><stop stopColor="#b5ccbe"/><stop offset=".6" stopColor="#f2d9af"/><stop offset="1" stopColor="#fff1ce"/></linearGradient>
      <linearGradient id="mist" x2="0" y2="1"><stop stopColor="#5d9785"/><stop offset="1" stopColor="#b6c8ab"/></linearGradient>
    </defs>
    <rect width="420" height="200" fill="url(#horizon)"/>
    <circle cx="280" cy="80" r="47" fill="#ffecbc" opacity=".35"/><circle cx="280" cy="80" r="31" fill="#fff4ce"/>
    <path fill="#aab6a1" d="M0 98Q35 58 90 76T198 101Q237 78 270 108Q331 94 348 76T420 56V200H0"/>
    <path fill="url(#mist)" d="M0 72Q65 67 110 103T241 125Q289 105 332 115L420 70V200H0"/>
    <path fill="#427468" d="M0 106Q59 88 114 128Q172 155 230 133Q305 114 326 116T420 87V200H0"/>
    <path fill="#a9bfb2" d="M0 139H420V200H0"/>
    <path fill="#f8e4b8" d="M242 139H314L297 142H273L268 144H224L264 141ZM253 148H293L284 151H231ZM265 155H284L281 157H247Z"/>
    <path fill="#285852" d="M420 106Q380 119 351 137L292 150Q374 153 420 152ZM0 102Q69 112 100 137T208 157H0"/>
    <path fill="#123e39" d="M0 130Q49 131 108 165T234 195Q277 184 349 172Q389 155 420 148V200H0"/>
    {[0,1,2,3,4,5,6].map((i)=><path key={i} transform={'translate('+[18,35,61,80,372,400,414][i]+' '+[145,150,156,162,171,174,169][i]+') scale('+[.85,1.25,.72,.59,.83,1.3,.6][i]+')'} fill="#123e39" d="M-1 0V-10H-14L-7-24H-12L-5-39H-8L0-66L8-39H5L12-24H7L14-10H1V0Z"/>)}
    <path stroke="#335048" fill="none" strokeLinecap="round" strokeWidth="1.6" d="M154 60q8-1 11 5q4-7 12-7M183 48q5 0 8 4q3-5 8-5M136 43q5-1 7 3q3-4 6-4"/>
  </svg>
}

export function Language() {
  const {language,changeLanguage,t} = useJournal()
  return <label className="language"><Globe2 size={17}/>{languageNames[language]}
    <select aria-label={t('Language')} value={language} onChange={e=>changeLanguage(e.target.value)}>
      {languages.map(k=><option key={k} value={k}>{languageNames[k]}</option>)}
    </select>
  </label>
}
export function Back({onClick}) {
  const {t}=useJournal()
  return <button type="button" className="plain" onClick={onClick}><ArrowLeft className="direction" size={18}/>{t('Back')}</button>
}
export function Field({title,value,update,rows=3,max=3000,readOnly=false}) {
  return <label className="field">{title}<textarea value={value||''} maxLength={max} dir="auto"
    rows={rows} readOnly={readOnly} onChange={e=>update(e.target.value)} /></label>
}
export function Export({text}) {
  const {t,notify}=useJournal()
  async function doShare(op){
    try {
      if (packaged) await native(op,text)
      else if(op==='print') window.print()
      else if(navigator.share) await navigator.share({text})
      else await navigator.clipboard.writeText(text).then(()=>notify('Copied'))
    } catch { notify('Could not open sharing. Try again.') }
  }
  return <><pre className="report" dir="auto">{text}</pre><div className="actions">
    <button className="primary" onClick={()=>doShare('share')}>{t('Share','اشتراک')}</button>
    <button className="outline" onClick={()=>doShare('print')}>{t('Print','چاپ')} / PDF</button></div></>
}
export function Link({href,children}) {
  const {notify}=useJournal()
  return <button className="text" type="button" onClick={()=>native('link',href).catch(()=>notify('Please open recoveryinventory.com'+href))}>{children}</button>
}
export function Login({startDemo,signIn,offline}) {
  const {language,t,notify}=useJournal()
  const [mode,set]=useState('password')
  const [code,setCode]=useState('')
  const [challenge,setChallenge]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [show,toggle]=useState(false)
  const signup=mode==='signup'
  function swap(next){set(next);setError('');setChallenge('');toggle(false)}
  async function submit(e){
    e.preventDefault()
    if (busy) return
    const data=Object.fromEntries(new FormData(e.target))
    setBusy(true);setError('')
    try {
      if (mode==='email' && !challenge) {
        const r=await api('account/email/start',{purpose:'login',language,email:data.email})
        setChallenge(r.challengeId)
      } else if (signup) {
        const response=await api('account/create',{alias:data.alias,username:data.username,password:data.password,language,
          acceptedTermsVersion:signupTermsVersion,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,ageConfirmed:data.adult==='on'})
        setCode(response.recoveryCode)
      } else {
        if(mode==='email') await api('account/email/verify',{challengeId:challenge,code:data.code})
        else await api(mode==='password'?'account/password/login':'account/recover',data)
        await signIn()
      }
    } catch (e) {setError(e.status?t(e.message):'Check your connection and try again.')}
    finally {setBusy(false)}
  }
  return <main className="welcome">
    <header><Mark/><Language/></header>
    <div className="welcomeBody">
      <div className="picture"><SunriseArt/><div className="pictureText"><Sunrise size={26}/><h1>{t('Your journal')}</h1>
        <p>{reflectionText(language,'independent')}</p></div>
      </div>
      <div className="entry">
        {!packaged?<><h2>Explore Recovery Inventory</h2><p>This offline preview uses sample entries. Changes last until you close it.</p></>:code?
          <div className="stack"><ShieldCheck/><h2>{t('Private recovery code','کد بازیابی خصوصی')}</h2>
            <p>{t("Your username and password are your everyday login. This recovery code is your independent backup key, so copy or download it before continuing.", "نام کاربری و رمز عبور برای ورود روزانه هستند. این کد بازیابی کلید پشتیبان مستقل شماست، پس پیش از ادامه آن را کپی یا دانلود کنید.")}</p>
            <code dir="ltr">{code}</code><button className="primary" onClick={()=>signIn().catch(()=>notify('Check your connection.'))}><Check/>{t('Continue')}</button></div>:
          <form key={mode+challenge} className="stack" onSubmit={submit}>
            <h1>{signup?t('Create account'):t('Sign in')}</h1>
            {offline && <p role="alert">Could not connect. Check your connection or try the demo.</p>}
            {!signup && <div className="switch">
              {['password','email','recover'].map((m,i)=><button type="button" key={m} aria-pressed={mode===m} disabled={busy} onClick={()=>swap(m)}>
                {[t('Password','رمز عبور'),t('Email','ایمیل'),t('Recovery code','کد بازیابی')][i]}</button>)}
            </div>}
            {signup&&<><p>{reflectionText(language,'trial')}</p><label>{t('Alias','نام مستعار')}<input name="alias" minLength={2} maxLength={40} required/></label></>}
            {(signup||mode==='password')&&<>
              <label>{t('Username','نام کاربری')}<input name="username" autoCapitalize="none" autoComplete="username" spellCheck={false} required/></label>
              <label>{t('Password','رمز عبور')}<span className="password">
                <input autoComplete={signup?'new-password':'current-password'} name="password" minLength={signup?10:1} type={show?'text':'password'} required/>
                <button type="button" className="plain" aria-label={show?'Hide password':'Show password'} onClick={()=>toggle(!show)}>{show?<EyeOff/>:<Eye/>}</button>
              </span></label></>}
            {signup&&<><small>{t('Use at least 10 characters for your password.')}</small>
              <div className="row"><Link href="/terms">{t('Terms of Use','شرایط استفاده')}</Link><Link href="/privacy">{t('Privacy Policy','حریم خصوصی')}</Link></div>
              <label className="check"><input required type="checkbox" name="adult"/>{t("I am 18 or older.", "۱۸ سال یا بیشتر دارم.")}</label>
              <label className="check"><input required type="checkbox" name="accept"/>{t("I agree to the Terms of Use.", "شرایط استفاده را می‌پذیرم.")}</label></>}
            {mode==='email'&&(challenge?<><label>{t('Six-digit sign-in code','کد ورود شش‌رقمی')}<input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"/></label>
            <button className="text" type="button" onClick={()=>setChallenge('')}>Use another email</button></>:<label>{t('Email address','آدرس ایمیل')}<input type="email" name="email" autoComplete="email" required/></label>)}
            {mode==='recover'&&<label>{t('Private recovery code','کد بازیابی خصوصی')}<input name="recoveryCode" type="password" required/></label>}
            {error&&<p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={busy}>{busy?'…':signup?t('Create account'):mode==='email'&&!challenge?t('Send code','ارسال کد'):t('Sign in')}<ArrowRight className="direction" size={19}/></button>
            <button type="button" className="text" disabled={busy} onClick={()=>swap(signup?'password':'signup')}>{signup?t('Sign in'):t('Create account')}</button>
          </form>}
        {!code&&!signup&&<button className="outline wide" disabled={busy} onClick={startDemo}><BookOpen size={19}/>{t('Try the demo','آزمایش نسخه نمایشی')}</button>}
      </div>
    </div>
  </main>
}
