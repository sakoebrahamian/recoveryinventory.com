import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {chromium,webkit} from 'playwright'

// Run the packaged web interface at its real base URL. No server or member is involved.
async function fixture(browser){
  const p=await browser.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:390,height:844}})
  p.setDefaultTimeout(15000)
  await p.addInitScript(()=>{
    window.sent=[]
    window.RI={postMessage(raw){
      const {id,op,mime,value}=JSON.parse(raw)
      if(['document','sharePDF','printPage','external'].includes(op)){
        window.sent.push({op,mime,signature:value.slice(0,10),href:op==='external'?value:null})
      }
      const result=op==='config'?{prefs:'{}',hasSession:false}:op==='api'?{status:401,body:{}}:true
      window.riReply(id,btoa(JSON.stringify({result})))
    }}
  })
  await p.route(/^https?:/,r=>r.request().isNavigationRequest()
    ?r.fulfill({contentType:'text/html',path:resolve('build/www/index.html')}):r.abort())
  await p.goto('https://recoveryinventory.com/')
  await p.locator('.ri-hero').waitFor()
  return p
}

async function checkMap(p){
  const map=p.locator('.pattern-map-scroll').first()
  await map.evaluate(d=>d.scrollIntoView({block:'center'}))
  const result=await map.evaluate(async d=>{
    const snap=()=>[...d.querySelectorAll('.pattern-group-row th span,th[scope=row]')].map(el=>el.getBoundingClientRect().left)
    const original=snap()
    const date=d.querySelector('thead th:nth-child(2)')
    const start=date.getBoundingClientRect().left
    let drift=0
    for(const part of [.5,1,0]){
      d.scrollLeft=(document.dir==='rtl'?-1:1)*part*(d.scrollWidth-d.clientWidth)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      drift=Math.max(drift,...snap().map((x,i)=>Math.abs(original[i]-x)))
      if(part===1&&Math.abs(start-date.getBoundingClientRect().left)<10)return {stuck:true}
    }
    return {rows:original.length,drift}
  })
  assert.ok(!result.stuck&&result.rows>24&&result.drift<1,JSON.stringify(result))
}

for(const engine of [chromium,webkit]){
  test(engine.name()+' welcome screen, frozen pattern labels, full-size reports and file actions',{timeout:120000},async t=>{
    const browser=await engine.launch(engine===chromium&&process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
    t.after(()=>browser.close())
    const p=await fixture(browser)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.setViewportSize({width:820,height:1180})
    await p.reload()
    // The app opens on a short welcome screen, not the website's long home page.
    for(const [width,height] of [[820,1180],[390,844],[320,568]]){
      await p.setViewportSize({width,height})
      const screen=await p.evaluate(()=>({tall:document.documentElement.scrollHeight/innerHeight,wide:document.documentElement.scrollWidth-innerWidth,
        buttons:[...document.querySelectorAll('.ri-hero-actions a')].map(a=>a.getAttribute('href').split('?')[0])}))
      assert.ok(screen.tall<1.6&&screen.wide<2,JSON.stringify(screen))
      assert.deepEqual(screen.buttons.slice(1),['/recover','/demo'])
      assert.equal(await p.locator('.page-jumps').count(),0)
    }
    await p.setViewportSize({width:390,height:844})
    await p.locator('.ri-hero a[href*="step=analytics"]').first().tap()
    await p.locator('.pattern-group-row').first().waitFor()
    for(const [width,height] of [[390,844],[820,1180],[320,640],[1032,1324]]){
      await p.setViewportSize({width,height})
      await checkMap(p)
    }
    await p.setViewportSize({width:390,height:844})
    await p.locator('button.pattern-square').first().tap()
    await p.locator('.pattern-map-detail').first().waitFor()
    await p.locator('.pattern-view-tabs button').first().click()
    await p.locator('.pattern-principle-bars').first().waitFor()
    await p.locator('.pattern-view-tabs button').last().click()
    for(const section of [p.locator('.pattern-summary-export').last(),p.locator('.pattern-summary-export').first()]){
      await section.locator(':scope>button').tap()
      const thumb=section.locator('img.pattern-summary-sheet')
      await thumb.tap()
      const viewer=p.locator('dialog.report-viewer[open]')
      const image=viewer.locator('img')
      await image.waitFor()
      await p.waitForFunction(()=>document.querySelector('dialog[open] img')?.naturalWidth===3200)
      assert.equal(await image.getAttribute('src'),await thumb.getAttribute('src'))
      const initial=(await image.boundingBox()).width
      await viewer.getByRole('button',{name:'Zoom in'}).tap()
      assert.ok((await image.boundingBox()).width>initial)
      await viewer.getByRole('button',{name:'Fit to screen'}).tap()
      assert.equal((await image.boundingBox()).width,initial)
      await viewer.getByRole('button',{name:'Close'}).tap()
      await viewer.waitFor({state:'detached'})
      await thumb.tap()
      await viewer.waitFor()
      await p.evaluate(()=>window.riBack())
      await viewer.waitFor({state:'detached'})
      await thumb.waitFor()
      assert.equal(await p.locator('html').getAttribute('data-page'),'/demo')
      const bar=section.locator('.export-action-bar')
      for(const name of ['Download PDF','Share','Print','Download image (PNG)']){
        await bar.getByRole('button',{name,exact:true}).tap()
        await p.waitForFunction(()=>window.sent.length>0)
        const call=await p.evaluate(()=>window.sent.shift())
        if(name==='Print')assert.equal(call.op,'printPage')
        else{
          assert.equal(call.op,name==='Share'?'sharePDF':'document')
          const png=name.includes('PNG')
          assert.equal(call.mime,png?'image/png':'application/pdf')
          assert.ok(call.signature.startsWith(png?'iVBOR':'JVBER'))
        }
      }
    }
    for(const slug of ['12steps-online','innerascent']){
      await p.evaluate(slug=>window.riGo('/vs/'+slug),slug)
      await p.locator('.about-story-languages [hreflang=es]').tap()
      await p.waitForFunction(()=>document.documentElement.lang==='es')
      const sources=p.locator('a[hreflang=en][href^="https:"]')
      assert.equal(await sources.count(),2)
      for(const item of await sources.all()){
        const url=await item.getAttribute('href')
        await item.tap()
        const command=await p.evaluate(()=>window.sent.shift())
        assert.equal(command.op,'external')
        assert.equal(command.href,url)
        assert.equal(await p.locator('html').getAttribute('lang'),'es')
      }
    }
    assert.deepEqual(errors,[])
  })
}
