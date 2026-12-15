import { test } from 'node:test'
import assert from 'node:assert/strict'
import { webkit, chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const file=pathToFileURL(resolve('build/www/index.html')).href

// Simulate only the native message boundary. These tests send no journal data to a server.
function device(){
  let user=false, secret='', saved={},workbooks=[],extra={}
  window.calls=[]
  window.offline=false
  window.trip=false
  window.trial=false
  window.RI={postMessage(raw){
    const {id,op,value,path,body}=JSON.parse(raw)
    const reply=r=>window.riReply(id,btoa(Array.from(new TextEncoder().encode(JSON.stringify(r)),v=>String.fromCharCode(v)).join('')))
    const done=result=>reply({result})
    if(op==='config')return done({prefs:'{}',lock:false,alarm:''})
    if(op==='read')return done(secret)
    if(op==='write'){window.deviceDraft=secret=value;return done(true)}
    if(op==='forget')user=false
    if(op==='share'||op==='print')window.report=value
    if(op!=='api')return done(true)
    window.calls.push(path)
    if(window.offline)return reply({error:true})
    const msg=JSON.parse(body||'{}')
    const ok=body=>done({status:200,body})
    if(path==='account/password/login'||path==='account/email/verify'||path==='account/recover'){user=true;return ok({ok:true})}
    if(path==='account/email/start')return ok({challengeId:'challenge'})
    if(!user)return done({status:401,body:{error:'Sign in'}})
    if(path.startsWith('account/me'))return ok({draftScope:'member-a',alias:'Demo member',membershipActive:!window.trial,
      trialZone:'UTC',freeEntriesLimit:30,freeEntriesUsed:0,freeWeekActive:window.trial,step10CanSave:true,trialToday:'2026-12-12',trialStart:'2026-12-12',trialLast:'2027-01-10',inventoryGuideAvailable:!window.trial})
    if(path.startsWith('inventories?'))return ok({inventories:Object.entries(saved).map(([date,payload])=>({date,payload:window.trip?{...payload,highlights:'Changed elsewhere'}:payload}))})
    if(path==='inventories'){saved[msg.date]=msg.payload;return ok({ok:true})}
    if(path==='inventory-guide'){window.sent=msg;return ok({reply:'Test reply'})}
    if(path.startsWith('reflections?'))return ok({entries:extra[path.split('=')[1]]||[]})
    if(path==='reflections'){extra[msg.kind]=[msg];return ok({entry:msg})}
    if(path==='step4-workbooks'){
      if(body){workbooks=[{id:'id',payload:msg.payload}];return ok({id:'id'})}
      return ok({workbooks})
    }
    if(path==='contact/inbox')return ok({items:[],nextCursor:null})
    if(path==='account/logout'){user=false;return ok({ok:true})}
    return done({status:400,body:{error:'Unexpected path'}})
  }}
}
const sizes=[[320,568],[360,800],[390,844],[412,915],[600,960],[744,1133],[768,1024],[820,1180],[1024,1366]]
const change=(p,n)=>p.locator('.member-workspace-tabs button').nth(n).click()
const visibleBack=p=>p.locator('[data-back]:visible').first().click()
const top=p=>p.locator('[data-home]:visible,.member-home:visible').first().click()
const where=(p,path)=>p.waitForFunction(path=>document.documentElement.dataset.page===path,path)
const go=(p,path)=>p.evaluate(path=>window.riGo(path),path)
async function check(p,label){
  const result=await p.evaluate(()=>{
    const rects=[...document.querySelectorAll('[data-back],[data-home],.member-home')].filter(el=>el.offsetWidth>0)
    const issue=rects.filter(el=>{
      const r=el.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return !el.contains(hit)||r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1
    })
    return {clipped:document.documentElement.scrollWidth-innerWidth,buttons:rects.length,bad:issue.map(e=>e.innerText),
      failure:document.body.innerText.includes('Could not open this page.')||document.body.innerText.includes('This page is unavailable')}
  })
  assert.ok(result.clipped<2&&!result.bad.length&&result.buttons===2&&!result.failure,label+' '+JSON.stringify(result))
}
async function rotate(p,label){
  for(const [a,b] of sizes){
    for(const [width,height] of [[a,b],[b,a]]){
      await p.setViewportSize({width,height})
      await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
      await p.waitForTimeout(50)
      await check(p,label+' '+width+'x'+height)
    }
  }
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>window.scrollTo(0,0))
}
for(const engine of [chromium,webkit]){
  test(engine.name()+' website pages, member tabs, drafts and navigation', {timeout:160000},async t=>{
    const b=await engine.launch(engine===chromium&&process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
    t.after(()=>b.close())
    const p=await b.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:390,height:844}})
    p.setDefaultTimeout(6200)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
    let approve=true
    p.on('dialog',d=>approve?d.accept():d.dismiss())
    await p.addInitScript(device)
    await p.goto(file)
    await p.locator('.ri-hero-actions a[href^="/demo"]').click()
    await p.locator('.state-picker .practiced').first().click()
    assert.equal(await p.locator('.principle-card').count(),39)
    await p.locator('.workspace-tabs button').nth(1).click()
    await p.locator('#step4-intention').waitFor()
    await visibleBack(p)
    await p.locator('[data-inventory=step10]').waitFor()
    await rotate(p,'demo')
    await top(p)
    await where(p,'/')
    for(const path of ['/recover','/join','/about','/contact','/privacy','/terms','/pricing','/account-deletion','/learn','/learn/step-4-personal-inventory','/learn/step-10-daily-inventory','/step-10-daily-inventory-app','/vs','/vs/pen-and-paper','/demo?step=analytics']){
      await go(p,path)
      await where(p,path.split('?')[0])
      await p.waitForTimeout(140)
      await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
      await check(p,path)
      await visibleBack(p)
      await where(p,'/')
    }
    await go(p,'/learn')
    await p.locator('.public-learning-languages a[hreflang=fa]').click()
    await p.waitForFunction(()=>document.documentElement.lang==='fa')
    await p.locator('.public-learning-languages a[hreflang=en]').click()
    await p.waitForFunction(()=>document.documentElement.lang==='en')
    await top(p)
    await p.locator('.header-login[href^="/recover"]').click()
    await p.locator('#login-username').fill('Sample')
    await p.locator('#login-password').fill('not-a-real-login')
    await p.locator('.recover-shell form [type=submit]').click()
    const note=p.locator('.ri-quick-check-in textarea').first()
    await note.fill('Test draft')
    await rotate(p,'Step 10')
    assert.equal(await note.inputValue(),'Test draft')
    await change(p,5)
    await p.locator('.account-panels').waitFor()
    await p.locator('.account-panels a[href*="account-deletion"]').first().click()
    await where(p,'/account-deletion')
    await visibleBack(p)
    await p.locator('.account-panels').waitFor()
    await rotate(p,'Account')
    await visibleBack(p)
    assert.equal(await note.inputValue(),'Test draft')
    await change(p,1)
    await p.locator('#step4-title').waitFor()
    assert.equal(await p.locator('.step4-type-tabs button').count(),6)
    await p.locator('#step4-intention').fill('Unfinished')
    approve=false
    await top(p)
    assert.equal(await p.locator('#step4-intention').inputValue(),'Unfinished')
    approve=true
    await change(p,5)
    await p.locator('.account-panels').waitFor()
    assert.ok(await p.evaluate(()=>window.riBack()))
    await p.locator('#step4-title').waitFor()
    await change(p,2)
    await p.locator('.ri-reflection-heading').waitFor()
    for(const i of [1,2]){
      await p.locator('.ri-reflection-navigation button').nth(i).click()
      await p.locator('.ri-reflection-heading').waitFor()
      await check(p,'other journal '+i)
    }
    await change(p,3)
    await p.locator('.analytics-header').waitFor()
    await change(p,4)
    await p.locator('.dashboard-workspace-learning').waitFor()
    await change(p,5)
    await p.locator('.account-panels').waitFor()
    await p.locator('a[href="/app/inbox"]').first().click()
    await where(p,'/app/inbox')
    await p.locator('.contact-conversation').waitFor()
    await check(p,'Inbox')
    await visibleBack(p)
    await p.locator('.account-panels').waitFor()
    await visibleBack(p)
    await p.locator('.dashboard-workspace-learning').waitFor()
    await change(p,5)
    await p.locator('.account-panels').waitFor()
    await top(p)
    await p.locator('.header-login[href^="/app"]').click()
    assert.equal(await note.inputValue(),'Test draft')
    const save=p.locator('.step10-floating-save')
    await save.click()
    await p.getByText('Inventory saved privately.',{exact:true}).waitFor()
    await note.fill('Retry this draft')
    await p.evaluate(()=>window.offline=true)
    await save.click()
    await p.getByText('Waiting to sync.',{exact:false}).waitFor()
    await p.evaluate(()=>{window.offline=false;window.dispatchEvent(new Event('online'))})
    await p.getByText('Your saved draft synced.',{exact:true}).waitFor()
    await p.waitForFunction(()=>JSON.parse(window.deviceDraft).drafts.length===0)
    await p.evaluate(()=>window.trip=true)
    await note.fill('Conflicting edit')
    const prior=await p.evaluate(()=>window.calls.filter(x=>x==='inventories').length)
    await save.click()
    await p.getByText('This entry changed on another device.',{exact:false}).first().waitFor()
    assert.equal(prior,await p.evaluate(()=>window.calls.filter(x=>x==='inventories').length))
    await change(p,5)
    for(const lang of ['fa','ar','de','fr','es','pt-BR','it','hy','el','en']){
      await p.locator('.member-settings summary').first().click()
      await p.locator('.member-header .language-toggle select').selectOption(lang)
      await p.waitForFunction(lang=>document.documentElement.lang===lang,lang)
      assert.equal(await p.locator('html').getAttribute('dir'),['fa','ar'].includes(lang)?'rtl':'ltr')
      await p.evaluate(()=>{document.querySelector('.member-settings').open=false})
      await check(p,'account '+lang)
    }
    await p.locator('.member-settings summary').first().click()
    await p.locator('.member-header .theme-picker-trigger').click()
    await p.locator('dialog[open]').waitFor()
    await p.evaluate(()=>window.riBack())
    await p.locator('dialog[open]').waitFor({state:'detached'})
    await p.evaluate(()=>{document.querySelector('.member-settings').open=false})
    await p.locator('.member-settings summary').first().click()
    await p.locator('.member-settings [data-open-serenity]').click()
    await p.locator('.serenity-panel:not([hidden])').waitFor()
    assert.equal(await p.evaluate(()=>!!window.sent),false)
    await p.evaluate(()=>window.riBack())
    await p.locator('.serenity-panel').waitFor({state:'hidden'})
    await p.locator('.member-brand a').click()
    await p.locator('.header-login[href^="/app"]').click()
    await p.locator('.member-workspace-tabs').waitFor()
    assert.deepEqual(errors,[])
    assert.ok(!(await p.evaluate(()=>window.calls)).some(x=>x.includes('billing')))
  })
}
