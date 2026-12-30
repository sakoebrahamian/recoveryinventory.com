import {Component,useState,useEffect,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LanguageProvider,useLanguage} from '@/components/recovery/language-provider'
import {ThemeProvider} from '@/components/recovery/theme-provider'
import {SerenityProvider} from '@/components/recovery/serenity'
import {journalThemeStyles} from '@/lib/journal-themes'
import {HomePage} from '@/components/recovery/home-page'
import {MemberDashboard} from '@/components/recovery/member-dashboard'
import {MemberContactInbox,VisitorContactUpdates} from '@/components/recovery/contact-messages'
import {SiteAnalyticsReport} from '@/components/recovery/site-analytics-report'
import {SubscriptionManagement} from '@/components/recovery/subscription-management'
import {AccountDeletion} from '@/components/recovery/account-deletion'
import {AboutPage} from '@/components/recovery/about-page'
import {ContactPage} from '@/components/recovery/contact-page'
import {OrganizationsPage} from '@/components/recovery/organizations-page'
import {SiteMapPage} from '@/components/recovery/site-map-page'
import {PublicLearningHub,PublicLearningArticlePage} from '@/components/recovery/public-learning-pages'
import {ComparisonHub,ProductComparisonPage} from '@/components/recovery/product-comparison-pages'
import {Step10AppPage} from '@/components/recovery/step10-app-page'
import {findLearningTopic} from '@/lib/public-learning'
import {findProductComparison} from '@/lib/product-comparisons'
import ContactReplyPage from '@/app/contact/reply/page'
import Recover from '@/app/recover/page'
import Demo from '@/app/demo/page'
import FlipSideSample from '@/app/flip-side/page'
import Join from '@/app/join/page'
import Pricing from '@/app/pricing/page'
import Terms from '@/app/terms/page'
import Privacy from '@/app/privacy/page'
import {MobileBack,UnlockOffer} from './adapters'
import {packaged} from './session'
import {setup} from './device'
import {bindRouter,usePage,route,home,root as firstScreen} from './navigation'
import './style.css'

function Screen(){
  const {language,t}=useLanguage()
  const path=route.path
  if(!packaged && ['/recover','/join','/contact','/account-deletion'].includes(path)){
    return <main className="auth-shell"><section className="dashboard-card form-stack">
      <h1>{t('Interactive preview','پیش‌نمایش تعاملی')}</h1>
      <p>This sample runs offline. Open the installed app to use your account.</p>
      <a href="/demo" className="button button-primary">{t('Explore the free demo','مشاهده نسخه نمایشی رایگان')}</a>
    </section></main>
  }
  switch(path){
    case '/':return <HomePage/>
    case '/recover':return <Recover/>
    case '/join':return <Join/>
    case '/demo':return <Demo/>
    case '/flip-side':return <FlipSideSample/>
    case '/organizations':return <OrganizationsPage language={language}/>
    case '/site-map':return <SiteMapPage language={language}/>
    case '/app':return <MemberDashboard/>
    case '/app/inbox':return <MemberContactInbox/>
    case '/app/site-analytics':return <SiteAnalyticsReport/>
    case '/app/subscription':return <SubscriptionManagement signedIn={window.riSignedIn} hasBillingProfile={false}/>
    case '/account-deletion':return <AccountDeletion/>
    case '/learn':return <PublicLearningHub language={language}/>
    case '/about':return <AboutPage language={language}/>
    case '/contact':return <ContactPage language={language}/>
    case '/contact/updates':return <VisitorContactUpdates/>
    case '/contact/reply':return <ContactReplyPage/>
    case '/pricing':case '/subscribe':return <Pricing/>
    case '/privacy':return <Privacy/>
    case '/terms':return <Terms/>
    case '/vs':return <ComparisonHub language={language}/>
    case '/step-10-daily-inventory-app':return <Step10AppPage language={language}/>
  }
  const slug=path.split('/').at(-1)
  if(path.startsWith('/learn/')){
    const topic=findLearningTopic(slug)
    if(topic)return <PublicLearningArticlePage language={language} topic={topic}/>
  }
  if(path.startsWith('/vs/')){
    const comparison=findProductComparison(slug)
    if(comparison)return <ProductComparisonPage language={language} comparison={comparison}/>
  }
  return <main className="inner-page"><section className="dashboard-card"><p>This page is unavailable in the app.</p>
    <a href="/">{t('Home','خانه')}</a></section></main>
}

class RecoverablePage extends Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    return this.state.failed ? <main className="auth-shell"><div role="alert" className="dashboard-card">
      <p>Could not open this page.</p><button className="button button-outline" onClick={home}>Home</button>
    </div></main>:this.props.children
  }
}
function Application(){
  const id=usePage()
  const {t,setLanguage}=useLanguage()
  useEffect(()=>{
    function choose(e){
      // A source citation can also describe the destination's language. Only
      // the site's language pickers set both the label and destination locale.
      const link=e.target?.closest?.('a[lang][hreflang]')
      if(!link||e.defaultPrevented||link.lang!==link.hreflang||!link.getAttribute('href')?.startsWith('/'))return
      e.preventDefault()
      const locale=link.getAttribute('hreflang')
      setLanguage(locale).catch(()=>setMessage('Could not switch language.'))
    }
    document.addEventListener('click',choose)
    return ()=>document.removeEventListener('click',choose)
  },[setLanguage])
  useEffect(()=>{
    // The on-screen keyboard shrinks the visible area. Note when it is open, so the
    // tab bar can step aside. Pinch zoom also shrinks it, so only count unzoomed changes.
    const view=window.visualViewport
    if(!view)return
    let base={width:0,height:0}
    function update(){
      if(Math.abs(view.scale-1)>.01)return
      const width=Math.round(innerWidth)
      if(width!==base.width)base={width,height:view.height}
      base.height=Math.max(base.height,view.height)
      document.documentElement.classList.toggle('keyboard-open',base.height-view.height>120)
    }
    view.addEventListener('resize',update)
    update()
    return ()=>view.removeEventListener('resize',update)
  },[])
  const [message,setMessage]=useState('')
  useEffect(()=>{
    let timer
    const show=e=>{setMessage(e.detail);clearTimeout(timer);timer=setTimeout(()=>setMessage(''),5250)}
    window.addEventListener('ri-notice',show)
    return ()=>{clearTimeout(timer);window.removeEventListener('ri-notice',show)}
  },[])
  useLayoutEffect(()=>{
    const root=document.documentElement
    root.dataset.page=route.path
    let bar
    // One top bar per screen: the website's own header carries the Back button.
    // The plain device bar is only a fallback for screens without that header.
    function reserveSpace(){
      if(bar)root.style.setProperty('--app-bar-height',bar.getBoundingClientRect().height+'px')
      else root.style.removeProperty('--app-bar-height')
    }
    const size=new ResizeObserver(reserveSpace)
    function header(){
      // Use the site's member header when available, even on loading and error screens.
      const member=document.querySelector('.member-page .member-header')
      const site=!member&&document.querySelector('#app .site-header')
      const next=member||site||document.querySelector('.device-nav')
      if(next===bar)return
      root.classList.toggle('native-member',!!member)
      root.classList.toggle('native-site',!!site)
      bar?.classList.remove('app-top-bar')
      next?.classList.add('app-top-bar')
      size.disconnect()
      bar=next
      reserveSpace()
      if(bar)size.observe(bar)
    }
    const observer=new MutationObserver(header)
    observer.observe(document.getElementById('app'),{childList:true,subtree:true})
    header()
    return ()=>{observer.disconnect();size.disconnect()}
  },[id])
  return <>
    {route.path!==firstScreen() && <nav className="device-nav"><MobileBack/></nav>}
    <RecoverablePage key={id}>
      <SerenityProvider><Screen/></SerenityProvider>
    </RecoverablePage>
    <UnlockOffer/>
    {message && <div className="device-notice" role="status" onClick={()=>setMessage('')}>{message}</div>}
  </>
}
const root=createRoot(document.getElementById('app'))
const palette=document.createElement('style')
palette.textContent=journalThemeStyles
document.head.append(palette)
const start=()=>setup().then(()=>{
  bindRouter(window.riSignedIn?'/app':'/')
  root.render(<LanguageProvider><ThemeProvider><Application/></ThemeProvider></LanguageProvider>)
}).catch(()=>root.render(<main className="auth-shell"><div role="alert" className="dashboard-card">
  <p>Unable to read protected data. Reopen the app to try again.</p>
  <button className="button button-outline" onClick={start}>Retry</button>
</div></main>))

start()
