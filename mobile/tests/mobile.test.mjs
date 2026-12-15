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
    if(op==='write'){secret=value;return done(true)}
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
    if(path==='account/me')return ok({draftScope:'member-a',alias:'Demo member',membershipActive:!window.trial,
      freeWeekActive:window.trial,step10CanSave:true,trialToday:'2026-12-12',trialStart:'2026-12-12',trialLast:'2027-01-10',inventoryGuideAvailable:!window.trial})
    if(path.startsWith('inventories?'))return ok({inventories:Object.entries(saved).map(([date,payload])=>({date,payload:window.trip?{...payload,highlights:'Changed elsewhere'}:payload}))})
    if(path==='inventories'){saved[msg.date]=msg.payload;return ok({ok:true})}
    if(path==='inventory-guide'){window.sent=msg;return ok({reply:'Test reply'})}
    if(path.startsWith('reflections?'))return ok({entries:extra[path.split('=')[1]]||[]})
    if(path==='reflections'){extra[msg.kind]=[msg];return ok({entry:msg})}
    if(path==='step4-workbooks'){
      if(body){workbooks=[{id:'id',payload:msg.payload}];return ok({id:'id'})}
      return ok({workbooks})
    }
    if(path==='account/logout'){user=false;return ok({ok:true})}
    return done({status:400,body:{error:'Unexpected path'}})
  }}
}
async function checkWidth(p,label) {
  const bad=await p.evaluate(()=>({
    screen:innerWidth, width:document.documentElement.scrollWidth,
    clipped:[...document.querySelectorAll('button,label,textarea')].filter(el=>{
      const r=el.getBoundingClientRect()
      return r.width>0&&(r.right>innerWidth+1||r.left< -1)
    }).map(x=>x.innerText.slice(0,20))
  }))
  assert.ok(bad.width<=bad.screen+1 && bad.clipped.length===0,label+' '+JSON.stringify(bad))
}
const snap=async(p,key)=>{if(process.env.SNAP)await p.screenshot({path:'build/'+key+'.png'})}
const nav=(p,k)=>p.locator('[data-nav='+k+']').click()
const book=(p,k)=>p.locator('[data-journal='+k+']').click()
for (const engine of [webkit,chromium]){
  const name=engine.name()
  test(name+' phone, tablet, rotation, multilingual controls and sync', {timeout:125000},async t=>{
    const b=await engine.launch(engine===chromium&&process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
    t.after(()=>b.close())
    const p=await b.newPage({isMobile:true,hasTouch:true,locale:'en-US'})
    p.setDefaultTimeout(5500)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('dialog',d=>d.accept())
    await p.addInitScript(device)
    await p.goto(file)
    const click=text=>p.getByRole('button',{name:text,exact:true}).first().click()
    const allSizes=[[320,568],[360,800],[390,844],[412,915],[600,960],[744,1133],[768,1024],[820,1180],[1024,1366]]
    await p.locator('[name=username]').waitFor()
    for(const dim of allSizes)for(const [width,height] of [dim,dim.slice().reverse()]){
      await p.setViewportSize({width,height})
      await checkWidth(p,'sign in')
      if(width===390||width===820)await snap(p,name+'-login-'+width)
    }
    await p.setViewportSize({width:390,height:844})
    await p.locator('[name=username]').fill('test')
    await p.locator('[name=password]').fill('fictitious')
    await click('Sign in')
    await p.locator('textarea').first().fill('My draft stays here.')
    for(const dim of allSizes)for(const [width,height] of [dim,dim.slice().reverse()]){
      await p.setViewportSize({width,height})
      await checkWidth(p,'journal')
      assert.equal(await p.locator('textarea').first().inputValue(),'My draft stays here.')
      if(width===820||width===390)await snap(p,name+'-note-'+width)
    }
    await p.locator('[data-full]').click()
    await p.locator('[data-pick=attention]').first().click()
    await p.locator('.question textarea').first().fill('private')
    let count=0
    for (const tab of await p.locator('.sectionTabs button').all()){
      await tab.click()
      count+=await p.locator('.question').count()
    }
    assert.equal(count,39)
    await p.locator('[data-save]').click()
    await p.getByText('Saved',{exact:true}).first().waitFor()
    await click('Review')
    assert.ok(!(await p.locator('pre').innerText()).includes('private'))
    await p.locator('input[type=checkbox]').first().check()
    await click('Share')
    assert.ok((await p.evaluate(()=>window.report)).includes('private'))
    await click('Back')
    await nav(p,'progress')
    await p.getByRole('searchbox').fill('private')
    assert.equal(await p.locator('main .listitem').count(),1)
    await nav(p,'journals')
    await book(p,'step4')
    await click('New workbook')
    assert.equal(await p.locator('main select').first().locator('option').count(),6)
    await click('Add entry')
    await p.locator('article textarea').first().fill('Test entry')
    await p.locator('[data-book]').click()
    await p.locator('[data-book]:enabled').waitFor()
    await nav(p,'journals')
    await book(p,'step4')
    await p.locator('.listitem').first().click()
    await p.getByText('Test entry',{exact:true}).waitFor()
    await nav(p,'journals')
    await book(p,'step11')
    await p.locator('textarea').first().fill('A small start')
    await click('Save')
    await p.locator('fieldset:enabled').first().waitFor()
    await nav(p,'journals'); await book(p,'chat')
    assert.equal(await p.getByRole('button',{name:'Send to AI',exact:true}).isDisabled(),true)
    await p.locator('input[type=checkbox]').check()
    await p.locator('textarea').fill('A question')
    await click('Send to AI')
    await p.getByText('Test reply').waitFor()
    assert.deepEqual(await p.evaluate(()=>window.sent),{step:'step10',language:'en',consent:true,message:'A question',history:[]})
    await nav(p,'today')
    await p.locator('textarea').first().fill('Offline test')
    await p.evaluate(()=>window.offline=true)
    await p.locator('[data-save]').click()
    await p.getByText('Waiting to sync',{exact:false}).first().waitFor()
    await p.evaluate(()=>{window.offline=false;window.dispatchEvent(new Event('online'))})
    await p.locator('.hero').getByText('Saved',{exact:true}).waitFor()
    await p.evaluate(()=>window.trip=true)
    await p.locator('textarea').first().fill('Conflicting edit')
    const prior=await p.evaluate(()=>window.calls.filter(x=>x==='inventories').length)
    await p.locator('[data-save]').click()
    await p.getByRole('alert').first().waitFor()
    assert.equal(prior,await p.evaluate(()=>window.calls.filter(x=>x==='inventories').length))
    await click('Discard draft and reload')
    assert.equal(await p.locator('textarea').first().inputValue(),'Changed elsewhere')
    await p.setViewportSize({width:360,height:800})
    for (const lang of ['fa','ar','hy','de','es','pt-BR','fr','it','el','en']){
      await p.locator('header select').selectOption(lang)
      await p.waitForFunction(lang=>document.documentElement.lang===lang,lang)
      assert.equal(await p.locator('html').getAttribute('dir'),['ar','fa'].includes(lang)?'rtl':'ltr')
      await checkWidth(p,lang)
      await p.locator('[data-full]').click()
      await checkWidth(p,lang+' questions')
      if(lang==='fa')await snap(p,name+'-fa')
      await nav(p,'journals');await checkWidth(p,lang+' journals')
      await nav(p,'account');await checkWidth(p,lang+' account')
      await nav(p,'today')
    }
    await nav(p,'account')
    await p.locator('.swatch').nth(8).click()
    await click('Sign out')
    await p.evaluate(()=>window.trial=true)
    await click('Email')
    await p.locator('[name=email]').fill('test@example.invalid')
    await click('Send code')
    await p.locator('[name=code]').fill('123456')
    await click('Sign in')
    await nav(p,'journals')
    assert.ok(await p.locator('[data-journal=step4]').isDisabled())
    assert.equal(await p.locator('[data-journal=chat]').count(),0)
    await nav(p,'today')
    await p.locator('.day:enabled').first().click()
    assert.ok(await p.locator('textarea').first().getAttribute('readonly')!==null)
    assert.deepEqual(errors,[])
    assert.ok(!(await p.evaluate(()=>window.calls)).some(x=>x.includes('billing')))
  })
}
