'use strict';
const packet = {"envelope":"PNGppsc7ywdTJLjhQy9J/l/XJd/uRlVPtbZhK6cv3HtN+AYiedbgrz5MgW6tenAX7do+s6bVWYWnFjC/","name":"post-ca4c8bb520.bin","sizes":[1323,596269,729332,515238,813347,884762,138681,530755,739334,751418,778508,761084,822044,793597,798825,788187,834769,671494,637075,669545,697792,658798,721553,648676]};
const $ = id=>document.getElementById(id);
const movie=$('film'), action=$('open'), player=$('cinema'), wait=$('wait'), progress=$('progress');
const title=$('call'), child=$('recipient'), info=$('notice');
let wanted=false, state='init', callName, name, playing=false;
const startLabel='Открываем письмо…';
const bytes=new TextEncoder();
const u8=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const format='video/mp4; codecs="avc1.64001f, mp4a.40.2"';
const frames=[], size=packet.sizes.reduce((a,b)=>a+b,0);
let key,ms,source,flushed=0,mode='file',fallbackURL,complete=false,sequence=0,loadingTask;
const canStream=()=>!apple&&window.MediaSource&&MediaSource.isTypeSupported(format);
function status(text,button){
  wait.hidden=false;
  $('loading').textContent=text;
  $('resume').hidden=!button;
  if(button)$('resume').textContent=button;
  progress.hidden=!!button;
}
function dismiss(end){
  wanted=false;playing=false;movie.pause();
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(end){
    info.textContent='От Деда Мороза';
    title.textContent='С Новым годом,';
    child.textContent=name+'!';
    action.querySelector('span').textContent='Посмотреть ещё раз';
  }
  player.hidden=true;$('card').inert=false;
  document.body.classList.remove('watching');
  document.body.style.overflow='';
  action.focus({preventScroll:true});
  if(state==='ready'||state==='stream')try{movie.currentTime=0}catch(e){}
  snowStart();
}
function requestPlay(){
  if(!wanted)return;
  const token=++sequence;
  movie.muted=false;movie.controls=state!=='file-wait';
  movie.play().catch(e=>{
    if(token!==sequence||!wanted||playing||e.name==='AbortError'||state==='file-wait')return;
    if(e.name==='NotAllowedError')return status('Письмо готово','Смотреть');
    if(mode==='stream')return toFile();
    fail();
  });
}
function openCard(){
  wanted=true;
  $('card').inert=true;player.hidden=false;
  document.body.classList.add('watching');
  status(startLabel);
  if(state==='error'){retry();return}
  if(mode==='file'&&state!=='ready'){
    state='file-wait';movie.loop=true;
    if(!movie.getAttribute('src')?.endsWith('ready.mp4'))movie.src='ready.mp4';
  }
  if(movie.ended)movie.currentTime=0;
  requestPlay();
}
function feed(){
  if(mode!=='stream'||!ms||ms.readyState!=='open'||!source||source.updating)return;
  try{
    if(flushed<frames.length)source.appendBuffer(frames[flushed++]);
    else if(complete)ms.endOfStream();
  }catch(error){toFile()}
}
function attachStream(){
  if(!canStream())return;
  mode='stream';state='stream';flushed=0;
  ms=new MediaSource();
  const current=ms;
  ms.addEventListener('sourceopen',()=>{
    if(ms!==current||mode!=='stream'||source)return;
    try{
      source=ms.addSourceBuffer(format);
      source.addEventListener('updateend',feed);
      source.addEventListener('error',()=>{if(current===ms)toFile()});
      feed();
    }catch(e){toFile()}
  },{once:true});
  movie.src=URL.createObjectURL(ms);
}
function toFile(){
  mode='file';ms=null;source=null;
  if(!complete){
    state='file-wait';
    if(wanted)status(startLabel);
    return;
  }
  if(!fallbackURL)fallbackURL=URL.createObjectURL(new Blob(frames,{type:'video/mp4'}));
  const position=playing?(movie.currentTime||0):0;
  state='ready';movie.loop=false;movie.src=fallbackURL;
  if(position>0)movie.addEventListener('loadedmetadata',()=>{movie.currentTime=position},{once:true});
  if(wanted)requestPlay();
}
function fail(){
  if(state==='error')return;
  state='error';playing=false;movie.pause();
  if(wanted)status('Письмо в пути. Проверьте соединение.','Попробовать ещё раз');
}
function retry(){
  if(loadingTask)loadingTask.abort();
  ms=null;source=null;complete=false;mode='file';frames.length=0;flushed=0;
  progress.value=0;state='init';movie.loop=false;movie.removeAttribute('src');
  status(startLabel);begin();openCard();
}
async function decrypt(chunk,label){
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:chunk.subarray(0,12),additionalData:bytes.encode(label)},key,chunk.subarray(12)));
}
async function fetchPost(controller){
  const res=await fetch(packet.name,{signal:controller.signal,cache:'default'});
  if(!res.ok)throw Error('load');
  const buf=new Uint8Array(size);
  const reader=res.body?.getReader();
  let total=0,start=0,index=0;
  while(total<size){
    const {value,done}=reader?await reader.read():{value:new Uint8Array(await res.arrayBuffer()),done:false};
    if(done||!value||!value.length||total+value.length>size)throw Error('size');
    buf.set(value,total);total+=value.length;
    progress.value=total/size;
    while(index<packet.sizes.length&&total>=start+packet.sizes[index]){
      const next=start+packet.sizes[index];
      const data=await decrypt(buf.subarray(start,next),'film-'+index);
      if(controller!==loadingTask)return;
      frames.push(data);start=next;index++;feed();
    }
  }
  if(controller!==loadingTask||index!==packet.sizes.length)return;
  complete=true;
  if(mode==='stream')feed();else toFile();
}
function begin(){
  loadingTask=new AbortController();
  try{attachStream()}catch(e){mode='file'}
  const controller=loadingTask;
  fetchPost(controller).catch(e=>{if(loadingTask===controller&&e.name!=='AbortError')fail()});
}
async function init(){
  try{
    const code=location.hash.slice(1);
    if(!/^snow-[a-f0-9]{32}$/.test(code)||!window.crypto?.subtle)throw Error('invite');
    const material=await crypto.subtle.digest('SHA-256',bytes.encode('WinterPost/v1/'+code));
    key=await crypto.subtle.importKey('raw',material,'AES-GCM',false,['decrypt']);
    [callName,name]=JSON.parse(new TextDecoder().decode(await decrypt(u8(packet.envelope),'envelope')));
    child.textContent=callName+'!';
    action.disabled=false;begin();
  }catch(error){
    info.textContent='Новогодняя почта';title.textContent='Письмо с печатью';
    action.hidden=true;$('problem').hidden=false;
    $('problem').textContent='Откройте полную ссылку из сообщения, чтобы получить письмо.';
  }
  document.documentElement.classList.remove('opening');
}
action.addEventListener('click',openCard);
$('close').addEventListener('click',()=>dismiss(false));
$('resume').addEventListener('click',()=>state==='error'?retry():openCard());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&wanted)dismiss(false)});
movie.addEventListener('playing',()=>{
  if(!wanted||state==='file-wait'||state==='error'||state==='init')return;
  wait.hidden=true;playing=true;movie.controls=true;
});
movie.addEventListener('error',()=>{
  if(mode==='stream')toFile();
  else if(state==='ready')fail();
});
movie.addEventListener('ended',()=>{if(wanted&&playing)dismiss(true)});
window.addEventListener('hashchange',()=>location.reload());
const canvas=$('snow'), ctx=canvas.getContext('2d');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let w,h,flakes=[],last=0,tick;
function resize(){
  let scale=Math.min(2,window.devicePixelRatio||1);
  w=innerWidth;h=innerHeight;canvas.width=w*scale;canvas.height=h*scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  flakes=Array.from({length:Math.min(186,Math.max(52,Math.round(w*h/8650)))},()=>{
    let z=Math.random()**2;
    return{x:Math.random()*w,y:Math.random()*h,z,r:.55+z*(w<650?1.4:2.1),a:Math.random()*6.28,vel:10+z*28};
  });
}
function draw(t){
  if(wanted||document.hidden){tick=0;return}
  let dt=Math.min(.09,(t-last)/1000);
  if(dt>=1/42||reduce.matches){
    last=t;ctx.clearRect(0,0,w,h);
    for(const f of flakes){
      f.y+=dt*f.vel;f.x+=dt*(2+Math.sin(f.a+.8*t/1000)*10);if(f.y>h+3){f.y=-3;f.x=Math.random()*w}
      if(f.x>w+3)f.x=-2;if(f.x< -3)f.x=w+2;
      const wind=.54+.25*Math.sin(f.a+t*.0013);
      ctx.globalAlpha=wind*(.89-f.z*.22)*(Math.abs(f.x/w-.5)<.225?.53:1);
      ctx.fillStyle=f.z>.86?'#fff5d9':'#f1f8ff';
      ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,6.2832);ctx.fill();
    }
  }
  tick=reduce.matches?0:requestAnimationFrame(draw);
}
function snowStart(){cancelAnimationFrame(tick);last=0;draw(performance.now())}
addEventListener('resize',()=>{resize();snowStart()});
document.addEventListener('visibilitychange',snowStart);
reduce.addEventListener?.('change',snowStart);
resize();snowStart();init();

