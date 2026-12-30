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
  window.unread=0
  window.RI={postMessage(raw){
    const {id,op,value,path,body}=JSON.parse(raw)
    const reply=r=>window.riReply(id,btoa(Array.from(new TextEncoder().encode(JSON.stringify(r)),v=>String.fromCharCode(v)).join('')))
    const done=result=>reply({result})
    if(op==='config')return done({prefs:window.savedPrefs||'{}',lock:!!window.lockOn,alarm:'',biometry:'face'})
    if(op==='prefs')window.savedPrefs=value
    if(op==='lock'){window.lockOn=value==='on';return done(true)}
    if(op==='chrome')window.chrome=JSON.parse(value)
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
    if(path==='contact/inbox?unread=1')return ok({unread:window.unread||0})
    if(path.startsWith('contact/inbox?thread=')){window.unread=0;return ok({topic:'support',subject:'Question',message:'Hello',replies:['Answer']})}
    if(path==='contact/inbox')return ok({items:window.unread?[{id:'t'.repeat(43),subject:'Question',createdAt:Date.now(),replied:true,unread:true}]:[],nextCursor:null})
    if(path==='account/logout'){user=false;return ok({ok:true})}
    return done({status:400,body:{error:'Unexpected path'}})
  }}
}
const sizes=[[320,568],[360,800],[390,844],[412,915],[600,960],[744,1133],[768,1024],[820,1180],[1024,1366]]
// Members switch sections with the bottom tab bar. Learn is in the menu.
const change=async(p,tool)=>{
  if(tool==='learning'){
    await p.locator('.member-settings summary').first().click()
    return p.locator('.member-settings [data-menu-learn]').click()
  }
  // Step 4 is in the Steps tab, fourth in the row of steps.
  if(tool==='step4'){
    await p.locator('.member-workspace-tabs [data-tool=steps]').click()
    return p.locator('.ri-step-navigation button').nth(3).click()
  }
  return p.locator('.member-workspace-tabs [data-tool='+tool+']').click()
}
const visibleBack=p=>p.locator('[data-back]:visible').first().click()
const top=p=>p.locator('a[aria-label="Recovery Inventory home"]:visible').first().click()
const where=(p,path)=>p.waitForFunction(path=>document.documentElement.dataset.page===path,path)
const go=(p,path)=>p.evaluate(path=>window.riGo(path),path)
// One top bar per screen. Back appears everywhere except the first screen, and the
// member tab bar shows all five sections. Every control must be fully tappable.
async function check(p,label){
  const result=await p.evaluate(()=>{
    const first=document.documentElement.dataset.page===(window.riSignedIn?'/app':'/')
    const visible=el=>el.offsetWidth>0&&getComputedStyle(el).visibility!=='hidden'
    const backs=[...document.querySelectorAll('[data-back]')].filter(visible)
    const tabs=[...document.querySelectorAll('.member-workspace-tabs .workspace-tab')].filter(visible)
    // Every screen has exactly one Home button in its top bar.
    const appHomes=[...document.querySelectorAll('.member-header .member-home,.site-header .header-home,.site-header .nav-home')].filter(visible)
    const issue=[...backs,...tabs,...appHomes].filter(el=>{
      const r=el.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return !el.contains(hit)||r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1||r.height<40
    })
    const bars=[...document.querySelectorAll('.app-top-bar')].filter(visible).length
    const tabBar=document.querySelector('.member-workspace-tabs')
    const gap=document.documentElement.dataset.page==='/app'&&tabBar&&visible(tabBar)?Math.round(innerHeight-tabBar.getBoundingClientRect().bottom):0
    return {clipped:document.documentElement.scrollWidth-innerWidth,backs:backs.length,first,bars,gap,
      tabs:document.documentElement.dataset.page==='/app'?tabs.length:5,bad:issue.map(e=>e.innerText),
      homes:[...document.querySelectorAll('[data-home],.page-jumps')].filter(visible).length,appHomes:appHomes.length,
      failure:document.body.innerText.includes('Could not open this page.')||document.body.innerText.includes('This page is unavailable')}
  })
  assert.ok(result.clipped<2&&!result.gap&&!result.bad.length&&result.backs===(result.first?0:1)&&result.bars===1&&result.tabs===5&&!result.homes&&result.appHomes===1&&!result.failure,label+' '+JSON.stringify(result))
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
    for(const path of ['/recover','/join','/about','/contact','/privacy','/terms','/pricing','/account-deletion','/learn','/learn/step-4-personal-inventory','/learn/step-10-daily-inventory','/step-10-daily-inventory-app','/vs','/vs/pen-and-paper','/flip-side','/organizations','/site-map','/demo?step=steps','/demo?step=flipside','/demo?step=analytics']){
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
    // Logging in offers face or fingerprint unlock once.
    await p.locator('dialog.unlock-offer[open]').waitFor()
    await p.locator('dialog.unlock-offer button').first().click()
    await p.locator('dialog.unlock-offer').waitFor({state:'detached'})
    assert.equal(await p.evaluate(()=>window.lockOn),true)
    assert.equal(JSON.parse(await p.evaluate(()=>window.savedPrefs)).offer,'1')
    assert.match(await p.evaluate(()=>window.chrome.paper),/^#[0-9a-f]{6}$/)
    const note=p.locator('.ri-quick-check-in textarea').first()
    await note.fill('Test draft')
    // The tab bar steps aside while the keyboard is open, and returns afterwards.
    await p.setViewportSize({width:390,height:480})
    await p.locator('.member-workspace-tabs').waitFor({state:'hidden'})
    await p.setViewportSize({width:390,height:844})
    await p.locator('.member-workspace-tabs').waitFor()
    await rotate(p,'Step 10')
    assert.equal(await note.inputValue(),'Test draft')
    await change(p,'account')
    await p.locator('.account-panels').waitFor()
    assert.equal(await p.locator('.account-panels > .device-options').first().evaluate(el=>el===el.parentElement.firstElementChild),true)
    assert.equal(await p.locator('.device-switch input[role=switch]').isChecked(),true)
    assert.match(await p.locator('.device-switch strong').innerText(),/Face ID/)
    assert.equal(await p.getByText('billing portal',{exact:false}).count(),0)
    // Nothing on the page, the website footer included, may cover the tab bar while scrolling.
    const covered=await p.evaluate(async()=>{
      const bar=document.querySelector('.member-workspace-tabs'), out=[]
      const end=document.documentElement.scrollHeight-innerHeight
      for(let step=0;step<=20;step++){
        window.scrollTo(0,end*step/20)
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        const r=bar.getBoundingClientRect()
        for(const x of [.15,.5,.85]){
          const hit=document.elementFromPoint(innerWidth*x,r.top+r.height/2)
          if(!bar.contains(hit))out.push(step+':'+(hit?.className?.toString().slice(0,30)||hit?.tagName))
        }
      }
      window.scrollTo(0,0)
      return out
    })
    assert.deepEqual(covered,[])
    await p.locator('.account-panels a[href*="account-deletion"]').first().click()
    await where(p,'/account-deletion')
    await visibleBack(p)
    await p.locator('.account-panels').waitFor()
    await rotate(p,'Account')
    // Android's back gesture returns to the previous section.
    assert.ok(await p.evaluate(()=>window.riBack()))
    assert.equal(await note.inputValue(),'Test draft')
    await change(p,'step4')
    await p.locator('#step4-title').waitFor()
    assert.equal(await p.locator('.step4-type-tabs button').count(),7)
    await p.locator('#step4-intention').fill('Unfinished')
    approve=false
    await p.locator('.member-brand a').click()
    assert.equal(await p.locator('#step4-intention').inputValue(),'Unfinished')
    approve=true
    await change(p,'account')
    await p.locator('.account-panels').waitFor()
    assert.ok(await p.evaluate(()=>window.riBack()))
    await p.locator('#step4-title').waitFor()
    // The same row of steps opens every journal.
    await p.locator('.ri-step-navigation button').nth(0).click()
    await p.locator('.ri-reflection-heading').waitFor()
    for(const i of [1,2]){
      await p.locator('.ri-step-navigation button').nth(i).click()
      await p.locator('.ri-reflection-heading').waitFor()
      await check(p,'other journal '+i)
    }
    // Home returns to Step 10. On Step 10 it stays there and goes back to the top.
    await p.locator('.member-header .member-home:visible').click()
    await p.locator('.member-workspace-tabs [data-tool=step10].is-active').waitFor()
    await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
    await p.locator('.member-header .member-home:visible').click()
    await p.locator('.member-workspace-tabs [data-tool=step10].is-active').waitFor()
    await where(p,'/app')
    assert.equal(await p.evaluate(()=>Math.round(scrollY)),0)
    await change(p,'analytics')
    await p.locator('.analytics-header').waitFor()
    await change(p,'learning')
    await p.locator('.dashboard-workspace-learning').waitFor()
    await change(p,'account')
    await p.locator('.account-panels').waitFor()
    await p.locator('a[href="/app/inbox"]').first().click()
    await where(p,'/app/inbox')
    await p.locator('.contact-conversation').waitFor()
    await check(p,'Inbox')
    await visibleBack(p)
    await p.locator('.account-panels').waitFor()
    assert.ok(await p.evaluate(()=>window.riBack()))
    await p.locator('.dashboard-workspace-learning').waitFor()
    await p.locator('.member-settings summary').first().click()
    await p.locator('.member-settings [data-menu-inbox]').click()
    await where(p,'/app/inbox')
    await visibleBack(p)
    await where(p,'/app')
    await change(p,'step10')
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
    await change(p,'account')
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
    await where(p,'/app')
    await p.locator('.member-workspace-tabs').waitFor()
    // With no history left, Back leaves the app instead of opening the website's home page.
    while(await p.evaluate(()=>window.riBack()));
    await where(p,'/app')
    assert.deepEqual(errors,[])
    assert.ok(!(await p.evaluate(()=>window.calls)).some(x=>x.includes('billing')))
  })
}

// A support reply waiting in the inbox shows in the top bar without crowding it.
test('chromium reply notice in the top bar and inbox', {timeout:90000},async t=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
  t.after(()=>b.close())
  const p=await b.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:390,height:844}})
  p.setDefaultTimeout(6200)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
  await p.addInitScript(device)
  await p.addInitScript(()=>{window.unread=1})
  await p.goto(file)
  await p.locator('.header-login[href^="/recover"]').first().click()
  await p.locator('#login-username').fill('Sample')
  await p.locator('#login-password').fill('not-a-real-login')
  await p.locator('.recover-shell form [type=submit]').click()
  await p.locator('dialog.unlock-offer button').last().click()
  const alert=p.locator('.member-header .inbox-alert')
  await alert.waitFor()
  assert.equal(await alert.locator('.unread-count').innerText(),'1')
  for(const [width,height] of [[320,568],[360,800],[390,844],[1024,768]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(60)
    const box=await alert.boundingBox()
    const ok=await alert.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el.contains(hit)&&r.right<=innerWidth+1&&r.height>=38})
    assert.ok(ok&&box,'reply notice tappable at '+width)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<2),'no sideways scroll at '+width)
    await check(p,'reply notice '+width+'x'+height)
  }
  await p.setViewportSize({width:390,height:844})
  await p.locator('.member-settings summary').first().click()
  assert.equal(await p.locator('.member-settings [data-menu-inbox] .unread-count').innerText(),'1')
  await p.evaluate(()=>{document.querySelector('.member-settings').open=false})
  await alert.click()
  await where(p,'/app/inbox')
  await p.locator('.contact-inbox-list li.unread').waitFor()
  assert.equal(await p.locator('.member-header .inbox-alert').count(),0)
  await p.locator('.contact-inbox-list li.unread button').click()
  await p.getByText('Answer',{exact:true}).waitFor()
  // Back first closes the message, then leaves the inbox.
  await visibleBack(p)
  await p.locator('.contact-inbox-list li button').waitFor()
  assert.equal(await p.locator('.contact-inbox-list li.unread').count(),0)
  await visibleBack(p)
  await where(p,'/app')
  await p.waitForTimeout(150)
  assert.equal(await p.locator('.member-header .inbox-alert').count(),0)
  assert.deepEqual(errors,[])
})

// Every picture is inside the app, so the game must open with nothing fetched from the website.
const loaded=p=>p.waitForFunction(()=>{
  const pictures=[...document.querySelectorAll('.fs-root img:not([loading=lazy])')]
  return pictures.length>0&&pictures.every(img=>img.src.startsWith('data:image/webp')&&img.complete&&img.naturalWidth>0)
})
for(const engine of [chromium,webkit]){
  test(engine.name()+' Flip Side for members and free accounts',{timeout:120000},async t=>{
    const b=await engine.launch(engine===chromium&&process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
    t.after(()=>b.close())
    for(const trial of [false,true]){
      const p=await b.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:390,height:844}})
      p.setDefaultTimeout(6200)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
      p.on('dialog',d=>d.accept())
      await p.addInitScript(device)
      await p.addInitScript(trial=>{window.trial=trial},trial)
      await p.goto(file)
      await p.locator('.header-login[href^="/recover"]').first().click()
      await p.locator('#login-username').fill('Sample')
      await p.locator('#login-password').fill('not-a-real-login')
      await p.locator('.recover-shell form [type=submit]').click()
      await p.locator('dialog.unlock-offer button').last().click()
      await change(p,'flipside')
      await p.locator('.fs-stops').waitFor()
      assert.match(await p.locator('.member-workspace-tabs [data-tool=flipside]').innerText(),/Play Flip Side/)
      await loaded(p)
      await rotate(p,'Flip Side')
      assert.equal(await p.locator('.fs-step:not([disabled])').count(),trial?1:12)
      if(!trial){
        await p.locator('.fs-step').nth(6).click()
        await p.getByText('Step 7 of 12').waitFor()
        await loaded(p)
      }
      for(let stop=0;stop<6;stop++){
        await p.locator('.fs-stop').nth(stop).click()
        await p.locator('.fs-back').waitFor()
        if(await p.locator('.fs-root img').count())await loaded(p)
        await check(p,'Flip Side stop '+stop)
        // The phone's Back gesture leaves the stop, not the game.
        assert.ok(await p.evaluate(()=>window.riBack()))
        await p.locator('.fs-stops').waitFor()
      }
      // Finish the cards. Members can open the Step's own journal from there.
      await p.locator('.fs-stop').first().click()
      while(await p.locator('.fs-flip').count()){
        await p.locator('.fs-option').first().click()
        await p.locator('.fs-actions .button-primary').click()
      }
      await p.locator('.fs-close').waitFor()
      await p.locator('.fs-close button').filter({hasText:'Copy the prompt'}).click()
      await p.getByText('Copied',{exact:true}).waitFor()
      if(!trial){
        const visited=JSON.parse(await p.evaluate(()=>window.savedPrefs)).visited
        assert.equal(visited['ri-flip-side-visited:member-a'],'{"7":["cards"]}')
        // The app remembers which scenarios it has dealt, so they do not come up again.
        const seen=JSON.parse(visited['ri-flip-side-seen:member-a'])
        assert.deepEqual([seen['7:cards'].length,seen['7:scenes'].length,seen['7:story'].length,seen['7:spot'].length,seen['7:words'].length],[6,3,1,1,8])
        await p.locator('.fs-close .button-primary').click()
        await p.locator('.ri-reflection-heading').waitFor()
        assert.ok(await p.evaluate(()=>window.riBack()))
      }
      await p.locator('.fs-root').waitFor()
      await p.locator('.member-header .member-home:visible').click()
      await p.locator('.member-workspace-tabs [data-tool=step10].is-active').waitFor()
      assert.ok(!(await p.evaluate(()=>window.calls)).some(path=>/flip/.test(path)))
      assert.deepEqual(errors,[])
      await p.close()
    }
  })
}
// "Visited" marks return when the app is opened again.
test('chromium remembers visited Flip Side stops',{timeout:60000},async t=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
  t.after(()=>b.close())
  const p=await b.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:390,height:844}})
  p.setDefaultTimeout(6200)
  await p.addInitScript(device)
  await p.addInitScript(()=>{window.savedPrefs=JSON.stringify({offer:'1',visited:{'ri-flip-side-visited:member-a':'{"1":["words"]}','ri-flip-side-seen:member-a':'{"1:story":[0,1,2,3,4,5,6,8,9]}',other:'x'}})})
  await p.goto(file)
  await p.locator('.header-login[href^="/recover"]').first().click()
  await p.locator('#login-username').fill('Sample')
  await p.locator('#login-password').fill('not-a-real-login')
  await p.locator('.recover-shell form [type=submit]').click()
  await change(p,'flipside')
  await p.locator('.fs-stop.is-visited').waitFor()
  assert.equal(await p.locator('.fs-stop.is-visited').count(),1)
  assert.equal(await p.evaluate(()=>window.riPrefs.getItem('other')),null)
  // Nine of the ten stories were seen before the app closed, so the tenth comes next.
  await p.locator('.fs-stop').nth(1).click()
  await p.locator('.fs-prose').waitFor()
  assert.equal(await p.locator('.fs-title').innerText(),'The Last Word')
})
