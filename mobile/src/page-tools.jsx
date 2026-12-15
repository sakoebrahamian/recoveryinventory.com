import {useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowUpToLine,ArrowDownToLine,ZoomIn,ZoomOut,Maximize,X} from 'lucide-react'
import {useLanguage} from '@/components/recovery/language-provider'

const labels={
  en:['Jump to top','Jump to bottom','Zoom in','Zoom out','Fit to screen'],
  es:['Ir al inicio','Ir al final','Acercar','Alejar','Ajustar a la pantalla'],
  fa:['رفتن به بالای صفحه','رفتن به پایین صفحه','بزرگ‌نمایی','کوچک‌نمایی','اندازهٔ صفحه'],
  fr:['Haut de page','Bas de page','Agrandir','Réduire','Adapter à l’écran'],
  'pt-BR':['Ir para o início','Ir para o fim','Ampliar','Reduzir','Ajustar à tela'],
  ar:['الانتقال إلى الأعلى','الانتقال إلى الأسفل','تكبير','تصغير','ملاءمة الشاشة'],
  de:['Zum Seitenanfang','Zum Seitenende','Vergrößern','Verkleinern','An Bildschirm anpassen'],
  hy:['Անցնել էջի սկիզբ','Անցնել էջի վերջ','Մեծացնել','Փոքրացնել','Հարմարեցնել էկրանին'],
  it:['Vai in alto','Vai in fondo','Ingrandisci','Riduci','Adatta allo schermo'],
  el:['Στην αρχή','Στο τέλος','Μεγέθυνση','Σμίκρυνση','Προσαρμογή στην οθόνη']
}

export function PageJumps(){
  const {language}=useLanguage()
  const [up,down]=labels[language]||labels.en
  const bar=useRef(null)
  useLayoutEffect(()=>{
    const nav=bar.current
    const root=document.documentElement
    let frame=0
    function update(){
      frame=0
      const room=root.scrollHeight-innerHeight
      const top=scrollY>4, bottom=room-scrollY>4
      nav.hidden=room<Math.min(240,innerHeight*.4)||(!top&&!bottom)
      if(nav.hidden)return
      nav.firstElementChild.hidden=!top
      nav.lastElementChild.hidden=!bottom
      // Leave the website's Save bar and chat launcher fully usable on rotation.
      let gap=12
      for(const item of document.querySelectorAll('.step10-floating-actions,.serenity-launcher:not([hidden])')){
        const r=item.getBoundingClientRect()
        const position=getComputedStyle(item).position
        if(r.height && r.top<innerHeight && (position==='fixed'||(position==='sticky'&&r.bottom>innerHeight-110))){
          gap=Math.max(gap,Math.ceil(innerHeight-r.top)+10)
        }
      }
      nav.style.bottom=gap+'px'
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(update)}
    const size=new ResizeObserver(schedule)
    size.observe(document.getElementById('app'))
    const changes=new MutationObserver(schedule)
    changes.observe(document.getElementById('app'),{childList:true,subtree:true,attributes:true,attributeFilter:['open','class']})
    window.addEventListener('resize',schedule)
    window.addEventListener('scroll',schedule,{passive:true})
    update()
    return ()=>{
      size.disconnect()
      changes.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('resize',schedule)
      window.removeEventListener('scroll',schedule)
    }
  },[])
  function jump(end){
    // On Home, offscreen sections normally have an estimated height. Measure
    // their actual layout before jumping so WebKit lands on the last line.
    if(end)document.querySelector('.landing-v2')?.setAttribute('data-measured','')
    window.scrollTo({top:end?document.documentElement.scrollHeight:0,behavior:'instant'})
  }
  return <div className="page-jumps" ref={bar} hidden>
    <button type="button" data-jump="top" aria-label={up} title={up} onClick={()=>jump(false)}><ArrowUpToLine aria-hidden size={21}/></button>
    <button type="button" data-jump="bottom" aria-label={down} title={down} onClick={()=>jump(true)}><ArrowDownToLine aria-hidden size={21}/></button>
  </div>
}

// The original report component owns and revokes this local URL. Keep it mounted
// while the viewer is open so Close and system Back return to the same page.
export function ReportPreview({src,children,'aria-label':label}){
  const [open,setOpen]=useState(false)
  return <>
    <button className="report-thumbnail" type="button" aria-haspopup="dialog" aria-label={label}
      onClick={()=>setOpen(true)}>{children}</button>
    {open&&createPortal(<ImageViewer src={src} label={label} alt={children.props.alt} close={()=>setOpen(false)}/>,document.body)}
  </>
}

function ImageViewer({src,alt,label,close}){
  const {language,t}=useLanguage()
  const [,,larger,smaller,fit]=labels[language]||labels.en
  const modal=useRef(null), scroller=useRef(null), resize=useRef(null)
  const [zoom,setZoom]=useState(1)
  useLayoutEffect(()=>{
    const dialog=modal.current, box=scroller.current, image=box.querySelector('img')
    const root=document.documentElement
    const initial=window.scrollY
    const previous=document.activeElement
    dialog.showModal()
    root.classList.add('viewing-report')
    let scale=1, pinch=null
    // Resize the displayed pixels only. The PDF and the original PNG stay unchanged.
    function draw(factor,point){
      const w=box.clientWidth, h=box.clientHeight
      if(!w||!h||!image.naturalWidth)return
      const cx=point?.x??w/2, cy=point?.y??h/2
      const fx=(box.scrollLeft+cx-image.offsetLeft)/Math.max(1,image.offsetWidth)
      const fy=(box.scrollTop+cy-image.offsetTop)/Math.max(1,image.offsetHeight)
      scale=Math.min(10,Math.max(1,factor))
      const base=Math.min(w/image.naturalWidth,h/image.naturalHeight)
      image.style.width=Math.floor(image.naturalWidth*base*scale)+'px'
      box.scrollLeft=fx*image.offsetWidth+image.offsetLeft-cx
      box.scrollTop=fy*image.offsetHeight+image.offsetTop-cy
      setZoom(scale)
    }
    resize.current=draw
    function reset(){draw(1)}
    const size=new ResizeObserver(reset)
    size.observe(box)
    image.addEventListener('load',reset)
    reset()
    function gesture(e){
      if(e.touches.length!==2){pinch=null;return}
      if(e.cancelable)e.preventDefault()
      const [a,b]=e.touches
      const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
      if(!pinch)pinch={scale,distance:Math.max(1,distance)}
      const r=box.getBoundingClientRect()
      draw(pinch.scale*distance/pinch.distance,{x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top})
    }
    const events=['touchstart','touchmove','touchend','touchcancel']
    events.forEach(name=>box.addEventListener(name,gesture,{passive:false}))
    return ()=>{
      events.forEach(name=>box.removeEventListener(name,gesture))
      size.disconnect()
      image.removeEventListener('load',reset)
      if(dialog.open)dialog.close()
      root.classList.remove('viewing-report')
      if(previous?.isConnected)previous.focus({preventScroll:true})
      window.scrollTo({top:initial,behavior:'instant'})
    }
  },[src])
  return <dialog ref={modal} className="report-viewer" aria-label={label} onClose={close}>
    <div className="report-controls">
      <button className="button button-outline" type="button" onClick={()=>modal.current.close()}><X aria-hidden size={18}/>{t('Close','بستن')}</button>
      <button type="button" aria-label={smaller} title={smaller} disabled={zoom<=1} onClick={()=>resize.current(zoom/2)}><ZoomOut aria-hidden size={21}/></button>
      <button type="button" aria-label={fit} title={fit} onClick={()=>resize.current(1)}><Maximize aria-hidden size={20}/></button>
      <button type="button" aria-label={larger} title={larger} disabled={zoom>=10} onClick={()=>resize.current(zoom*2)}><ZoomIn aria-hidden size={21}/></button>
    </div>
    <div className="report-viewport" dir="ltr" ref={scroller} tabIndex={0}
      onDoubleClick={()=>resize.current(zoom>1?1:3)}><img src={src} alt={alt} draggable={false}/></div>
  </dialog>
}
