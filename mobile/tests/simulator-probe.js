;(async function testNativeInterface(){
  const bridge = window.webkit?.messageHandlers?.RI ?? window.RI
  const record = value => bridge.postMessage(JSON.stringify({id:-1,op:'prefs',value}))
  const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
  async function find(selector) {
    for(let i=0;i<100;i++){
      const node=document.querySelector(selector)
      if(node)return node
      await sleep(100)
    }
    throw Error('Missing '+selector)
  }
  try{
    record('{}')
    await find('.entry [name=username]')
    record('login-loaded')
    // Exercise the native file/Keystore boundary using only an isolated simulator.
    const original=window.riReply
    async function call(op,value=''){
      return new Promise((resolve,reject)=>{
        window.riReply=(id,data)=>{
          if(id !== -2){ original(id,data); return }
          window.riReply=original
          const response=JSON.parse(atob(data))
          if(response.error)reject(Error('Local '+op))
          else resolve(response.result)
        }
        bridge.postMessage(JSON.stringify({id:-2,op,value}))
      })
    }
    await call('write','temporary sample')
    if(await call('read')!=='temporary sample')throw Error('Sample mismatch')
    await call('write','')
    if(await call('read')!=='')throw Error('Sample removal')
    ;(await find('button.wide')).click()
    ;(await find('[data-full]')).click()
    ;(await find('[data-pick=practiced]')).click()
    await find('[data-pick=practiced][aria-pressed=true]')
    ;(await find('[data-nav=journals]')).click()
    ;(await find('[data-journal=step4]')).click()
    ;(await find('.narrow .primary')).click()
    await find('[data-book]')
    await sleep(300)
    if(document.documentElement.scrollWidth>window.innerWidth+1)throw Error('content overflow')
    record('passed-'+window.innerWidth+'x'+window.innerHeight)
  }catch(e){record('failed-'+e.message.slice(0,80))}
})()
