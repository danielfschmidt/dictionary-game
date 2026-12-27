const $ = id => document.getElementById(id)
const word = $('word'), dialog = $('modal')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const partNames = {n:'noun', a:'adjective', v:'verb'}
const read = key => {try {return JSON.parse(localStorage.getItem('dictionary.' + key))} catch {return null}}
function save(key,data) {try {localStorage.setItem('dictionary.' + key,JSON.stringify(data))} catch {}}
let seen = read('seen')
if(!Array.isArray(seen)) seen = []
let entry, sound = read('sound') !== false, audioCtx, reset, busy = false

function pick(){
  let remaining = entries.filter(([w])=> !seen.includes(w))
  if(!remaining.length){
    const last = seen.at(-1)
    seen = []
    remaining = entries.filter(([w]) => w!==last)
  }
  const chosen = remaining[Math.floor(Math.random()*remaining.length)]
  seen.push(chosen[0])
  save('seen',seen)
  return chosen
}

function soundState(){
  $('audio').setAttribute('aria-pressed', String(sound))
  $('audio').title = sound ? 'Mute sound' : 'Enable sound'
}
function clack(count,step){
  if(!sound || !window.AudioContext) return
  try{
    audioCtx ??= new AudioContext()
    if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})
    const ac = audioCtx, length = Math.floor(ac.sampleRate*.049)
    const buffer = ac.createBuffer(1,length,ac.sampleRate)
    const data = buffer.getChannelData(0)
    for(let j=0;j<length;j++){
      const t=j/ac.sampleRate
      data[j]=(Math.random()-.5)*Math.exp(-160*t)+.17*Math.cos(t*1610)*Math.exp(-102*t)
    }
    for(let j=0;j<count;j++){
      const hit=ac.createBufferSource(), filter=ac.createBiquadFilter(),gain=ac.createGain()
      filter.frequency.value=2400+Math.random()*900
      gain.gain.value=j===count-1 ? .48 : .28
      hit.buffer=buffer
      hit.playbackRate.value=j===count-1 ? .76 : 1+Math.random()*.4
      hit.connect(filter).connect(gain).connect(ac.destination)
      hit.start(ac.currentTime+.025+j*step/1000)
    }
  }catch{}
}
soundState()
$('audio').onclick=()=>{sound=!sound;save('sound',sound);soundState();if(sound)clack(1,0);else audioCtx?.suspend().catch(()=>{})}

// Find the top stroke of the initial, so that even a J or a W hangs by its ink.
function typesetInitial(){
  const letter=entry[0][0].toUpperCase(), initial=$('initial')
  initial.textContent=letter
  initial.setAttribute('y','216')
  initial.setAttribute('x','42')
  try {
  const canvas=document.createElement('canvas')
  canvas.width=500;canvas.height=400
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.font='400 326px Display,Georgia,serif'
  ctx.textAlign='center'
  ctx.fillText(letter,250,310)
  const box=ctx.measureText(letter), top=310-Math.round(box.actualBoundingBoxAscent)
  const row=ctx.getImageData(0,top+6,500,1).data
  const strokes=[]
  for(let x=0;x<500;x++)if(row[x*4+3]>110)strokes.push(x)
  const point=strokes[Math.floor(strokes.length*.24)]??250
  const scale=Math.min(1,290/box.width)
  initial.setAttribute('transform','scale('+scale+' 1)')
  initial.setAttribute('x',250-point)
  initial.setAttribute('y',310-top)
  } catch {}
}
function fit(el,maxWidth){
  el.style.fontSize=''
  const width=el.getBoundingClientRect().width
  if(width>maxWidth) el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*maxWidth/width+'px'
}
function sizeWord(){
  fit(word,word.parentElement.clientWidth*.97)
}
function clearAnimation(){
  clearTimeout(reset)
  word.style.color=''
  word.querySelector('.letters')?.remove()
  busy=false
}
function draw(first=false){
  if(busy || dialog.open) return
  clearAnimation()
  entry=pick()
  word.textContent=entry[0]
  sizeWord()
  typesetInitial()
  const step=Math.min(68,480/(entry[0].length-1))
  if(!first)clack(reduced.matches?1:entry[0].length,step)
  if(reduced.matches)return
  busy=true
  const overlay=document.createElement('span')
  overlay.className='letters'
  overlay.setAttribute('aria-hidden','true')
  const start=word.getBoundingClientRect().left
  const range=document.createRange()
  const textNode=word.firstChild
  Array.from(entry[0]).forEach((character,i)=>{
    range.setStart(textNode,i)
    range.setEnd(textNode,i+1)
    const span=document.createElement('span')
    span.textContent=character
    span.style.left=range.getBoundingClientRect().left-start+'px'
    span.style.setProperty('--delay',i*step+'ms')
    overlay.append(span)
  })
  overlay.style.color=getComputedStyle(word).color
  word.style.color='transparent'
  word.append(overlay)
  reset=setTimeout(clearAnimation,395+step*(entry[0].length-1))
  if(first)return
  $('swing').animate([{transform:'rotate(-27deg)',opacity:0},{transform:'rotate(15deg)',opacity:1,offset:.32},{transform:'rotate(-7deg)',offset:.65},{transform:'rotate(0deg)'}],{duration:580,easing:'ease-out'})
  $('draw').querySelector('svg').animate([{transform:'rotate(0)'},{transform:'rotate(180deg)'}],{duration:500,easing:'cubic-bezier(.21,.77,.29,1)'})
}
function openDialog(help){
  start()
  $('heading').textContent=help?'How to play':entry[0]
  $('instructions').hidden=!help
  $('answer').hidden=help
  if(!help){
    $('part').textContent=partNames[entry[1]]
    $('meaning').textContent=entry[2]
  }
  dialog.showModal()
  $('heading').style.width='max-content'
  $('heading').style.margin='auto'
  fit($('heading'),dialog.clientWidth-2*parseFloat(getComputedStyle(dialog).paddingLeft))
}
dialog.addEventListener('close',()=>{if(dialog.open)return;$('draw').focus({preventScroll:true});$('meaning').textContent='';$('part').textContent=''})
dialog.addEventListener('click',e=>{
  const r=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
})
$('show').onclick=()=>openDialog(false)
$('help').onclick=()=>openDialog(true)
$('draw').onclick=()=>draw()
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!dialog.open&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.target===document.body||e.target===$('draw'))){
    e.preventDefault()
    if(!e.repeat)draw()
  }
})
window.addEventListener('resize',()=>{if(entry){clearAnimation();sizeWord()}if(dialog.open)fit($('heading'),dialog.clientWidth-2*parseFloat(getComputedStyle(dialog).paddingLeft))})
function start(){if(!entry)draw(true)}
Promise.allSettled([document.fonts.load('530 100px BookText'),document.fonts.load('400 100px Display')]).then(()=>{
  if(!entry)start()
  else {clearAnimation();sizeWord();typesetInitial()}
})
setTimeout(start,350)
