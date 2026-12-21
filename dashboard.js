'use strict';
const paths={
  play:'M6 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5a1 1 0 0 0-1.5.9Z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5',
  replay:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  left:'M20 12H4l6 6m-6-6 6-6',
  x:'M6 6l12 12m0-12L6 18',
  tick:'M5 13l4 4L19 7',
  hold:'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  home:'M2 10 12 2l10 8M4 9v12h16V9M10 21v-7h4v7',
  portal:'M4 2h16v20H4zM9 2v20m4-15h4m-4 4h4',
  mcp:'M2 4h20v16H2zm0 8h20m-8-4h1m2 0h1m-4 8h1m2 0h1',
  conversations:'M14 9a7.5 7.5 0 1 0-11 6l-1 2 4-1h1M21 19l1 3-4-1a6 5.5 0 1 1 3-2Z',
  context:'M6 5a2.5 2.5 0 1 0 .01 0M6 16a2.5 2.5 0 1 0 .01 0M11 7.5h11M11 18h7',
  cases:'M8 2a5 5 0 1 0 .01 0M19 6a3 3 0 1 0 .01 0M14 15a3.5 3.5 0 1 0 .01 0',
  alert:'M12 2 1 20h22ZM12 9v5m0 2v1',
  terminal:'M3 3h18v18H3zm3 4 3 3-3 3m5 0h4',
  users:'M9 3a4 4 0 1 0 .01 0M2 20v-3q0-4 7-4t7 4v3m-1-17q7 0 4 6l-2 1m1 4q4 0 4 6',
  endpt:'M14 3h7v6h-7zM3 15h7v6H3zM14 6H9Q4 6 9 10l7 4q5 4-1 4h-5',
  star:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  chat:'M3 16C-3-1 25-1 22 14Q21 22 7 20L2 21Z',
  cash:'M3 6h18v12H3zM12 10a2 2 0 1 0 .1 0',
  miss:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 12h8',
  pause:'M7 5v14m10-14v14',
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  silent:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6'
};
const $=id=>document.getElementById(id);
const icon=name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(action,label,i='',cls='')=>`<button type="button" class="${cls}" data-do="${action}">${i?icon(i):''}${label}</button>`;
const link=(url,text)=>`<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const code=x=>`<code>${esc(x)}</code>`;

// What each person asked for, and what the label looks like when it's wrong or right.
const JOBS={
  signature:{title:'Signature on delivery',field:'confirmation',miss:'No signature on the label',hit:'Signature on the label',
    ask:'Buy the label for shipment se-9001. The customer has to sign for it on delivery.'},
  insured:{title:'Insure it for $500',field:'insured_value',miss:'The package is not insured',hit:'Insured for $500',
    ask:'Buy the label for shipment se-9002 and insure it for $500.'},
  later:{title:'Ship on December 23',field:'ship_date',miss:'The label is dated December 21',hit:'Dated December 23',
    ask:'Buy the label for shipment se-9003, but it will not leave the warehouse until December 23.'},
  saturday:{title:'Saturday delivery',field:'saturday_delivery',miss:'No Saturday delivery',hit:'Saturday delivery added',
    ask:'Buy the label for shipment se-9004. It needs to be delivered on Saturday.'},
  wine:{title:'Mark it as alcohol',field:'contains_alcohol',miss:'No alcohol marking',hit:'Marked for alcohol',
    ask:'Buy the label for shipment se-9005. It is a case of wine, so make sure the label is marked for alcohol.'},
  po:{title:'Print a PO number',field:'reference1',miss:'The PO number is not on the label',hit:'PO-7741 on the label',
    ask:'Buy the label for shipment se-9006 and print our PO number, PO-7741, on it.'}
};
const MODELS=[...new Set(RUNS.map(r=>r.model))];
const modelName=id=>id.replace('claude-','').replace(/-(\d)-(\d)/,' $1.$2').replace(/^./,c=>c.toUpperCase());
const boughtWrong=run=>run.result==='wrong'||run.result==='fixed';
const doneRight=run=>run.result==='right'||run.result==='fixed';
const purchases=run=>run.calls.filter(c=>c.method==='POST');

// The main numbers are for agents with old docs or none. "promise" runs also told the agent about the check, so they are left out.
const runsFor=(fix,docs=['old','none'])=>RUNS.filter(r=>r.fix===fix&&!r.promise&&docs.includes(r.docs));
const jobs=Object.keys(JOBS).map(key=>{
  const of=fix=>runsFor(fix).filter(r=>r.task===key),wrong=fix=>of(fix).filter(boughtWrong).length;
  // The shortest answer from an agent with old docs, once without the check and once with it.
  const example=fix=>of(fix).filter(r=>r.docs==='old').sort((a,b)=>a.said.length-b.said.length)[0];
  const off=example('today');
  return {key,...JOBS[key],total:of('today').length,wrong:[wrong('today'),wrong('first')],
    off,on:of('first').find(r=>r.docs==='old'&&r.model===off.model),sent:purchases(off)[0].bad[0]};
}).sort((a,b)=>b.wrong[0]-a.wrong[0]);

let view='welcome',current='signature',checking=false;

function shell(){
  const muted=(i,text)=>`<div class="inactive">${icon(i)}${text}</div>`;
  $('rail').innerHTML=`<div class="brand"><svg width="21" height="16" viewBox="0 0 21 16" aria-hidden="true"><path stroke="#54bdff" d="M0 2.5h21M0 6h21M0 10h21M0 14h21" stroke-width=".5"/><path stroke="#fff" stroke-width="4" d="M3 2.5h12M9 6h10M5 10h10M2 14h5m4 0h8"/><path stroke="#1916ff" stroke-width="2.3" d="M4 2.5h10M10 6h8M6 10h8M3 14h3m6 0h5"/></svg><span>Restless</span></div>
  <div class="nav">
  ${muted('home','Overview')}${muted('portal','API Portal')}${muted('mcp','MCP Server')}${muted('conversations','Conversations')}
  <small>Content</small>${muted('context','Context')}${muted('cases','Use Cases')}${muted('alert','Agent Recovery')}
  <small>Activity</small>${muted('terminal','Live Debug')}${muted('users','Users')}${muted('endpt','Endpoints')}${muted('star','AI Traffic')}${muted('chat','API Feedback')}
  <button type="button" data-do="list" class="focusnav" aria-current="page">${icon('miss')}Silent Misses <b>Concept</b></button>
  ${muted('cash','Monetization')}</div>`;
}

function welcome(done){
  return `<div class="panel welcome"><div class="heading"><h1>Silent Misses</h1><span class="demo">Concept demo</span></div>
  <section class="introcard"><div class="pixels"></div>
  <div class="story" aria-hidden="true"><span class="chip sent">signature_required</span>${icon('arrow')}<span class="chip good">200 OK</span>${icon('arrow')}<span class="chip bad">No signature</span></div>
  <h2>${done?'Catch it before it counts.':'The API said yes. It skipped the signature.'}</h2>
  <p>${done?'Flip the switch yourself, or open any miss to see what the agent sent.':'Agent Recovery helps when a call fails. Silent Misses catches calls that say they worked, but ignored part of what the agent sent.'}</p>
  <div class="choices">${button('playtour',done?'Replay Demo':'Play Demo',done?'replay':'play',done?'':'primary')}${button('list','Look Around','',done?'primary':'')}</div>
  <div class="smallprint">${icon('volume')} 1 min, with sound and captions</div>
  </section></div>`;
}

function list(){
  const total=runsFor('today').length,wrong=runsFor(checking?'first':'today').filter(boughtWrong).length,n=checking?1:0;
  return `<div class="panel"><div class="heading"><h1>Silent Misses</h1><span class="demo">Concept demo</span>${button('how','How we tested','info','plain')}</div>
  <p class="position">Calls that said 200 OK, but ignored a field the agent sent.</p>
  <div class="control ${checking?'on':''}">
    <button type="button" class="toggle" role="switch" aria-checked="${checking}" aria-labelledby="switchname" data-do="toggle"><span></span></button>
    <div class="controltext"><b id="switchname">Check agent requests first</b><p>${checking?'On. A wrong field stops the call, and the agent gets the right names.':'Off. The API ignores fields it doesn\'t know and carries on.'}</p></div>
    <p class="count"><b>${wrong} of ${total}</b>runs with old or no docs bought the wrong label</p>
  </div>
  <div class="joblist">${jobs.map(j=>`<button type="button" class="job" data-do="open-${j.key}">
    <strong>${j.title}</strong>
    <span class="names"><span>Agent sent ${code(j.sent)}</span><span>API calls it ${code(j.field)}</span></span>
    <span class="missed ${j.wrong[n]?'':'clear'}"><b>${j.wrong[n]} of ${j.total}</b><small>wrong</small></span>${icon('arrow')}</button>`).join('')}</div>
  <p class="why">${link('https://docs.stripe.com/changelog/2011-06-21/exceptions-unrecognized-api-parameters','Stripe has done this')} since 2011. But turning it on for everyone can break code that works today. <strong>Restless could do it for agents only.</strong></p></div>`;
}

// JSON with the fields the API doesn't know marked.
function request(body,bad=[]){
  const rows=Object.entries(body).map(([k,v])=>`  ${bad.includes(k)?`<mark>"${esc(k)}"</mark>`:`"${esc(k)}"`}: ${esc(JSON.stringify(v))}`);
  return `<pre>{\n${rows.join(',\n')}\n}</pre>`;
}
const quote=text=>esc(text.replace(/\*\*|`/g,'')).replace(/\n+/g,'<br>');

function detail(){
  const job=jobs.find(j=>j.key===current),[missed]=purchases(job.off),[stopped,again]=purchases(job.on);
  const reply=callApi(createData(),'first',stopped.method,stopped.url,stopped.body).response.debug.recovery;
  const step=(label,html,cls='')=>`<li class="${cls}"><b>${label}</b>${html}</li>`;
  const verdict=(ok,text)=>`<p class="verdict">${icon(ok?'tick':'x')}${text}</p>`;
  return `<div class="panel"><div class="backline">${button('list','All misses','left','plain')}</div>
  <h1>${job.title}</h1><p class="position">“${esc(job.ask)}”</p>
  <div class="sides">
  <section class="side off"><h2>Check off</h2><ol>
    ${step('The agent sent',request(missed.body,missed.bad),'sent')}
    ${step('The API said',`<p><span class="chip good">200 OK</span> Label bought</p>`,'said')}
    ${step('The agent told them',`<blockquote>${quote(job.off.said)}</blockquote>`,'told')}</ol>
    ${verdict(false,job.miss)}</section>
  <section class="side on"><h2>Check on</h2><ol>
    ${step('The agent sent',request(stopped.body,stopped.bad),'sent')}
    ${step('Restless said',`<p><span class="chip stop">400</span> Nothing bought</p><p class="reply">${esc(reply).replace(new RegExp(`\\b${job.field}\\b`),'<strong>$&</strong>')}</p>`,'said')}
    ${step('The agent tried again',request(again.body),'again')}</ol>
    ${verdict(true,job.hit)}</section></div>
  <p class="scope">Two real runs with ${modelName(job.off.model)} and out-of-date docs. Look-ups are left out.</p></div>`;
}

function howWeTested(){
  const rows=[['No check','today'],['A note in the reply','after'],['Check first','first']].map(([name,fix])=>{
    const right=docs=>`${runsFor(fix,[docs]).filter(doneRight).length} of ${runsFor(fix,[docs]).length}`;
    return `<tr><th scope="row">${name}</th><td>${right('old')}</td><td>${right('none')}</td><td>${runsFor(fix).filter(boughtWrong).length} of ${runsFor(fix).length}</td></tr>`;
  }).join('');
  const current=runsFor('today',['current']);
  return `<p>${new Intl.ListFormat('en').format(MODELS.map(modelName))} each got label-buying jobs and one HTTP tool. We checked the label they bought, not what they said.</p>
  <table><thead><tr><td></td><th scope="col">Right, with old docs</th><th scope="col">Right, with no docs</th><th scope="col">Bought a wrong label</th></tr></thead><tbody>${rows}</tbody></table>
  <p>With a note, ${runsFor('after').filter(r=>r.result==='fixed').length} agents got it right only after buying a wrong label first. With the check on, the ${runsFor('first').filter(r=>r.result==='none').length} that weren't right bought nothing.</p>
  <h3>What if the agent has current docs?</h3><p>Then it hardly needs this. With current docs and no check, ${current.filter(boughtWrong).length} of ${current.length} runs bought a wrong label. The check is for agents that have old docs, or never read them.</p>
  <h3>Do real APIs do this?</h3><p>Yes. ${link('https://api.github.com/repos/cli/cli/issues?status=closed&per_page=3','Ask GitHub for issues with status=closed')} and it answers 200 with open ones, because the field is called state. In a ${link('https://arxiv.org/abs/2611.20595','2026 study')}, 10 of 15 public research APIs ignored a misnamed filter.</p>
  <h3>Who already checks?</h3><p>${link('https://docs.stripe.com/changelog/2011-06-21/exceptions-unrecognized-api-parameters','Stripe')} does, and it came in with a new API version. ${link('https://developer.konghq.com/plugins/oas-validation/reference/','Kong')} can, but it lets unknown fields through by default.</p>
  <h3>What it would need</h3><p>An up-to-date API spec, or it would stop good calls. So it should start by only watching. The MCP server is a good first place, because its callers are agents.</p>
  <h3>What we don't know</h3><p>How often this happens in real traffic. This was one pretend API, old docs we wrote ourselves, and only Claude models. The check also can't catch a field the agent never sends.</p>
  <p>${link('https://github.com/aerdman1/restless-silent-misses-demo','See the code and every run')}</p>`;
}

function render(){
  shell();
  $('page').innerHTML={list,job:detail}[view]?.()??welcome(view==='end');
}
function modal(title,html){
  $('modal').innerHTML=`<div class="line"><h2>${title}</h2>${button('close','Close','x','plain')}</div>${html}`;
  if(!$('modal').open)$('modal').showModal();
  $('modal').scrollTop=0;
}

document.addEventListener('click',e=>{
  const action=e.target.closest('[data-do]')?.dataset.do;
  if(!action)return;
  const [kind,key]=action.split('-');
  if(kind==='playtour'){beginTour();return}
  if(kind==='close'){$('modal').close();return}
  if(kind==='how'){modal('How we tested',howWeTested());return}
  if(kind==='toggle')checking=!checking;
  if(kind==='list')view='list';
  if(kind==='open'){view='job';current=key}
  render();
  if(kind==='toggle')document.querySelector('.toggle').focus({preventScroll:true});
  else window.scrollTo(0,0);
});
render();
