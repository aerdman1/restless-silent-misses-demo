'use strict';
// [start in seconds, caption]
const narration=[
 [0.2, "Agent Recovery helps when a call fails. Silent Misses are calls that say they worked, but didn't."],
 [6.95, "Here, an agent was asked for a label with a signature. It sent signature_required. But this API calls that field confirmation."],
 [16.23, "So the API ignored it, bought the label anyway, and said 200 OK. There's no signature."],
 [23.43, "With the check on, nothing runs. The agent gets the right field names, and fixes it on the next try."],
 [30.77, "Stripe has done this since 2011. But switching it on for everyone can break code that already works. Restless could do it just for agents."],
 [40.22, "We ran 72 tests with real Claude agents that had old docs, or none. 58 bought the wrong label. Then we turned the check on."],
 [50.02, "None did."],
 [52.22, "That's Silent Misses. Catch it before it counts."]
];
const tourLength=56.1;
let tour=null;
const voiceFile=fetch('voice.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
// [time, what to point at, 1 to click it]
const cues=[
 [3.2, ".position"],
 [7.2, "[data-do=open-signature]", 1],
 [10.4, ".off .sent mark"],
 [19.1, ".off .said .chip"],
 [21.2, ".off .verdict"],
 [23.8, ".on .said .chip"],
 [26.0, ".on .reply strong"],
 [28.0, ".on .again pre"],
 [29.3, ".on .verdict"],
 [30.9, ".backline [data-do=list]", 1],
 [32.1, ".why a"],
 [37.2, ".why strong"],
 [40.5, ".position"],
 [45.5, ".count b"],
 [47.4, ".toggle", 1],
 [50.2, ".count b"]
];
function tourScreen(){
 const player=document.createElement('div');player.id='walk';
 player.innerHTML=`<div id="guidepointer" class="resting" aria-hidden="true"><svg viewBox="0 0 32 36" width="29" height="32"><path d="M2 2v27l7-7 6 12 6-3-6-12h11Z" fill="#201aff" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg></div>
 <div id="controls"><progress id="elapsed" value="0" max="${tourLength}"></progress>
 <button id="freeze" aria-label="Pause demo">${icon('pause')}</button>
 <button id="sound" aria-label="Mute narration">${icon('volume')}</button>
 <div id="words" aria-live="polite">Preparing the walkthrough…</div>
 <button id="take">Take over</button><button id="leave" aria-label="End demo">${icon('x')}</button></div>`;
 document.body.append(player);
 document.body.classList.add('touring');
 $('page').setAttribute('aria-live','off');
 $('sound').onclick=()=>{
   if(!tour)return;
   tour.muted=!tour.muted;
   if(tour.gain)tour.gain.gain.value=tour.muted?0:1;
   $('sound').innerHTML=icon(tour.muted?'silent':'volume');
   $('sound').setAttribute('aria-label',tour.muted?'Unmute narration':'Mute narration');
 };
 $('freeze').onclick=toggleTour;
 $('take').onclick=()=>endTour('take');
 $('leave').onclick=()=>endTour('welcome');
}
function toggleTour(){
 if(!tour||!tour.ready)return;
 const run=tour;
 run.paused=!run.paused;
 if(run.paused){run.at=run.time;run.ctx?.suspend()}
 else{run.origin=performance.now()/1000-run.at;run.ctx?.resume()}
 $('freeze').innerHTML=icon(run.paused?'play':'pause');
 $('freeze').setAttribute('aria-label',run.paused?'Resume demo':'Pause demo');
 document.body.classList.toggle('paused',run.paused);
}
function endTour(next){
 const run=tour;if(!run)return;
 tour=null;cancelAnimationFrame(run.raf);
 run.ctx?.close();
 document.body.classList.remove('touring','paused');
 $('walk')?.remove();$('page').setAttribute('aria-live','polite');
 document.querySelectorAll('.pointerTarget').forEach(e=>e.classList.remove('pointerTarget'));
 if(next!=='take'){view=next;render()}
}
function focusStep(target,run,tap){
 if(!target)return;
 document.querySelectorAll('.pointerTarget').forEach(e=>e.classList.remove('pointerTarget'));
 const boundary=$('controls').getBoundingClientRect().top;
 const rect=target.getBoundingClientRect();
 if(rect.top<$('demobar').offsetHeight+8||rect.bottom>boundary-12){
   window.scrollBy(0,rect.top+rect.height/2-boundary*.46);
 }
 const r=target.getBoundingClientRect();
 const x=r.x+Math.min(r.width*.76,r.width-4);
 const y=r.y+Math.min(r.height*.77,r.height-2);
 const pointer=$('guidepointer');
 // Only show the pointer for clicks. Things to read just get an outline, so no words are covered.
 pointer.classList.toggle('resting',!tap);
 pointer.style.transform=`translate(${x}px,${y}px)`;
 target.classList.add('pointerTarget');
 run.target=target;
}
function tick(run){
 if(tour!==run)return;
 run.raf=requestAnimationFrame(()=>tick(run));
 if(run.paused)return;
 const t=run.time=run.ctx?run.ctx.currentTime-run.origin:performance.now()/1000-run.origin;
 if(t>=tourLength){endTour('end');return}
 if(run.pending&&t>=run.pending.due){
  const node=run.pending.node;run.pending=null;
  if(!node.isConnected)return;
  $('guidepointer').classList.remove('tap');
  void $('guidepointer').offsetWidth;
  $('guidepointer').classList.add('tap');
  node.click()
 }
 if(narration[run.n]?.[0]<=t){$('words').textContent=narration[run.n++][1]}
 $('elapsed').value=t;
 if(cues[run.c]?.[0]<=t&&!run.pending){
  const [start,selector,tap]=cues[run.c];
  const el=document.querySelector(selector);
  if(!el&&t<start+1.45)return;
  if(!el&&tap){endTour('take');return}
  run.c++;focusStep(el,run,tap);
  if(tap)run.pending={node:el,due:t+.69}
 }
}
async function beginTour(){
 if(tour)return;
 const run=tour={n:0,c:0,time:0};
 view='list';checking=false;render();window.scrollTo(0,0);tourScreen();
 try{
  const ctx=run.ctx=new AudioContext();
  await ctx.resume();
  const bytes=await voiceFile;
  const buffer=await ctx.decodeAudioData(bytes.slice(0));
  if(run!==tour)return;
  const source=ctx.createBufferSource();
  source.buffer=buffer;
  run.gain=ctx.createGain();run.gain.gain.value=run.muted?0:1;
  source.connect(run.gain).connect(ctx.destination);
  run.origin=ctx.currentTime;source.start(run.origin);
 }catch{
  if(run!==tour)return;
  run.ctx?.close();run.ctx=null;run.origin=performance.now()/1000;
  $('sound').disabled=true;$('sound').innerHTML=icon('silent');$('sound').title='Audio unavailable. Captions are on.'
 }
 run.ready=true;
 tick(run);
}
document.addEventListener('click',e=>{
 if(tour&&e.isTrusted&&!e.target.closest('#controls')){e.stopImmediatePropagation();e.preventDefault()}
},true);
document.addEventListener('keydown',e=>{
 if(!tour)return;
 if(e.key==='Escape'){endTour('take');return}
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggleTour()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&tour?.ready&&!tour.paused)toggleTour()});

