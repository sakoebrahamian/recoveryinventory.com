import {useLayoutEffect,useSyncExternalStore} from 'react'
import {supportedLanguage} from '@/lib/languages'
import {reflectionKinds} from '@/lib/reflection-journals'
import {native,packaged} from './session'

const origin='https://recoveryinventory.com'
const stack=[]
const subscribers=new Set()
let panel=null, sequence=0
function page(url){
  const parts=url.pathname.split('/').filter(Boolean)
  if(supportedLanguage(parts[0]))parts.shift()
  const path='/'+parts.join('/')
  // Direct links start in the requested panel, without an invisible Step 10 visit.
  const allowed=path==='/demo'?['10','4','steps','analytics','learning','flipside']:
    path==='/app'?['step10','step4',...reflectionKinds,'analytics','learning','flipside','account']:[]
  const requested=url.searchParams.get(path==='/demo'?'step':'tool')
  const tab=allowed.includes(requested)?requested:null
  return {url,path,id:++sequence,tab,date:null,y:0}
}
export let route=page(new URL(origin))
const subscribe=callback=>{ subscribers.add(callback);return ()=>subscribers.delete(callback) }
export function usePage(){
  return useSyncExternalStore(subscribe,()=>route.id)
}
function remember(){
  if(stack.length>80)stack.shift()
  stack.push({...route,y:window.scrollY})
}
function show(next){
  route=next
  route.initialTab=route.tab
  window.riLocation={...Object.fromEntries(['href','origin','pathname','hash','search'].map(key=>[key,next.url[key]])),assign:navigate,replaceState(){}}
  for(const notify of subscribers)notify()
  const id=route.id
  requestAnimationFrame(()=>{
    if(route.id!==id)return
    const target=route.url.hash.slice(1)
    const item=target && document.getElementById(target)
    if(item)item.scrollIntoView()
    else window.scrollTo({top:route.y,behavior:'instant'})
  })
}
export function usePanel(tab,switchTo,detail={}){
  useLayoutEffect(()=>{
    if(route.tab && route.tab!==tab){
      remember()
      window.scrollTo({top:0,behavior:'instant'})
    }
    route.tab=tab
    if(detail.date)route.date=detail.date
    panel={...detail,switchTo}
    // The top bar shows Home on every section except Step 10.
    document.documentElement.dataset.tab=tab
    return ()=>{panel=null;delete document.documentElement.dataset.tab}
  })
}
export function notice(text){
  window.dispatchEvent(new CustomEvent('ri-notice',{detail:text}))
}
function closeLayer(){
  const modal=document.querySelector('dialog[open]')
  if(modal){modal.close();return true}
  const dismiss=document.querySelector('.serenity-panel:not([hidden]) .serenity-minimize')
  if(dismiss){dismiss.click();return true}
  const menu=document.querySelector('details.member-settings[open],details.public-menu[open],details.journal-date[open]')
  if(menu){menu.open=false;return true}
  const close=document.querySelector('.inventory-export-close,[data-thread-back],.fs-back,.step10-floating-actions [aria-expanded=true]')
  if(close){close.click();return true}
  return false
}
export function allowExit(){
  if(panel?.saving){notice('Finishing your save…');return false}
  if(document.querySelector('.recovery-code-box + label input:not(:checked)') &&
    !window.confirm('Have you saved your recovery code? Leave this screen?'))return false
  return !panel?.dirty || window.confirm('You have unsaved journal changes. Leave without saving?')
}
export function reset(path='/'){
  stack.length=0
  show(page(new URL(path,origin)))
}
// Signed-in members start in their workspace. Everyone else starts on the welcome screen.
export function root(){return window.riSignedIn?'/app':'/'}
// Home, and the logo, lead members back to Step 10 from any section of the workspace.
export function home(){
  if(route.path===root()){
    closeLayer()
    // Switching sections asks about unsaved changes itself.
    if(window.riSignedIn && panel?.switchTo && route.tab && route.tab!=='step10' && panel.switchTo('step10')===false)return
    window.scrollTo({top:0,behavior:'instant'})
    return
  }
  if(!allowExit())return
  reset(root())
}
export function back(){
  if(closeLayer())return true
  const last=stack.at(-1)
  if(last?.id===route.id && panel){
    if(panel.switchTo(last.tab)===false)return true
    stack.pop()
    route.tab=last.tab
    requestAnimationFrame(()=>window.scrollTo({top:last.y,behavior:'instant'}))
    return true
  }
  if(!allowExit())return true
  if(last){stack.pop();show(last);return true}
  // With nothing left to go back to, leave the app from its first screen.
  if(route.path!==root()){reset(root());return true}
  return false
}
export function navigate(href){
  const url=new URL(href,route.url)
  // A blob created under our origin is still a local file, never a site route.
  if(!['https:','mailto:'].includes(url.protocol)){
    notice('This link cannot be opened here.')
    return
  }
  if(url.origin!==origin || /^\/([a-z-]+\/)?blog(\/|$)/.test(url.pathname)){
    if(packaged)native('external',url.href).then(opened=>{
      if(!opened)notice('This link could not be opened on this device.')
    },()=>notice('This link could not be opened on this device.'))
    else notice('External links are unavailable in the offline preview.')
    return
  }
  if(url.pathname==='/api/account/navigation'){
    return navigate(window.riSignedIn?'/app':url.searchParams.get('to')==='join'?'/join':'/recover')
  }
  if(href.startsWith('#')){
    document.getElementById(url.hash.slice(1))?.scrollIntoView()
    return
  }
  const next=page(url)
  if(next.path==='/')return home()
  if(!allowExit())return
  if(route.path==='/recover'||route.path==='/join'){
    if(next.path.startsWith('/app')||window.riSignedIn)stack.length=0
    else remember()
  }else remember()
  show(next)
}
export function bindRouter(first){
  window.riBack=back
  window.riGo=navigate
  window.addEventListener('click',event=>{
    if(event.defaultPrevented || !(event.target instanceof Element))return
    const link=event.target.closest('a[href]')
    if(!link || link.hasAttribute('download'))return
    event.preventDefault()
    navigate(link.getAttribute('href'))
  })
  reset(first)
}
