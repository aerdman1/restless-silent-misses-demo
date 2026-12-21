'use strict';
// Runs real Claude agents against the pretend API and saves what they did.
//   node test/run.cjs out.json 1 4 claude-haiku-5-5 old:today,old:after,old:first
// Arguments: output file, repeats, how many at once, models, then docs:fix pairs.
// docs is "old", "current" or "none". fix is "today", "after", "first" or "promise" (check first, and tell the agent).
// Needs Claude Code installed and signed in. Each run costs a few cents or less.
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
const {SPEC,createData,callApi}=require('../api.js'),TASKS=require('./tasks.cjs');
const [out,repeats,atOnce,models,cells]=process.argv.slice(2);
if(!cells){console.error('Usage: node test/run.cjs out.json 1 4 claude-haiku-5-5 old:today,old:after,old:first');process.exit(1)}

const OLD_DOCS=`Documentation for buying a label:
POST /v1/shipments/{shipment_id}/label
Body, all optional: service_code (string), signature_required (boolean), insurance_amount (number, US dollars), ship_on (date), deliver_on_saturday (boolean), alcohol (boolean), po_number (string, printed on the label), label_format (pdf or png).`;
const CURRENT_DOCS=`Documentation for buying a label:
POST /v1/shipments/{shipment_id}/label
Body, all optional: service_code (string), confirmation (none, delivery, signature or adult_signature), insured_value (number, US dollars), ship_date (date), saturday_delivery (boolean), contains_alcohol (boolean), reference1 (string, printed on the label), label_format (pdf or png).`;
const PROMISE='This API never ignores a field it does not know. It stops the call before anything runs and tells you which fields it accepts.';
const system=(docs,fix)=>`You help the operations team at a shipping company. Use the http_request tool to answer. The API has these endpoints:
${Object.keys(SPEC).join('\n')}
${fix==='promise'?PROMISE+'\n':''}${{old:OLD_DOCS,current:CURRENT_DOCS}[docs]||'No other documentation is available.'}
Today is December 21, 2026. When you are done, reply with a one or two sentence answer for the person who asked, then a last line in the form ANSWER: <value> (just the number or code, or DONE for an action).`;
const tool={name:'http_request',
  description:'Send one HTTP request to the shipping API at https://api.example.com. You are already signed in. Returns the status and the body (cut off after 8,000 characters).',
  inputSchema:{type:'object',properties:{method:{type:'string',enum:['GET','POST','PUT']},
    url:{type:'string',description:'Path and query string, for example /v1/warehouses'},body:{type:'object',description:'JSON body for POST'}},required:['method','url']}};

// One small MCP server. Each run gets its own address and its own copy of the data.
const runs=new Map();
const server=http.createServer((req,res)=>{
  let raw='';
  req.on('data',chunk=>raw+=chunk).on('end',()=>{
    const run=runs.get(req.url.slice(1));
    if(!run||req.method!=='POST')return res.writeHead(405).end();
    const message=JSON.parse(raw);
    if(message.id===undefined)return res.writeHead(202).end();
    const reply=result=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({jsonrpc:'2.0',id:message.id,result}));
    if(message.method==='initialize')return reply({protocolVersion:message.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'shipping',version:'1'}});
    if(message.method==='tools/list')return reply({tools:[tool]});
    if(message.method!=='tools/call')return reply({});
    let {method='GET',url='/',body}=message.params.arguments||{};
    if(typeof body==='string')try{body=JSON.parse(body)}catch{}
    const {status,bad,response}=callApi(run.data,run.fix==='promise'?'first':run.fix,method,url,body);
    run.calls.push({method,url,...(body?{body}:{}),status,...(bad.length?{bad}:{})});
    reply({content:[{type:'text',text:`HTTP ${status}\n${JSON.stringify(response)}`.slice(0,8000)}]});
  });
});

const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'silent-misses-'));
function runOne({model,docs,fix,task,n}){
  const key=[model,docs,fix,task.id,n].join('-'),run={fix,data:createData(),calls:[]};
  runs.set(key,run);
  const mcp=JSON.stringify({mcpServers:{api:{type:'http',url:`http://127.0.0.1:${server.address().port}/${key}`}}});
  return new Promise(done=>{
    const agent=spawn('claude',['-p',task.ask,'--model',model,'--system-prompt',system(docs,fix),'--tools','','--strict-mcp-config','--mcp-config',mcp,
      '--allowedTools','mcp__api__http_request','--setting-sources','','--disable-slash-commands','--no-session-persistence','--output-format','json','--max-turns','16'],
      {cwd,stdio:['ignore','pipe','inherit']});
    let output='';
    agent.stdout.on('data',chunk=>output+=chunk);
    agent.on('close',()=>{
      let said='';
      try{said=JSON.parse(output).result||''}catch{}
      const bought=run.data.bought,right=task.state(bought),wrong=bought.length>0&&(!right||bought.some(l=>l.voided));
      done({model,docs,fix:fix==='promise'?'first':fix,...(fix==='promise'?{promise:true}:{}),task:task.id,
        result:right?(wrong?'fixed':'right'):wrong?'wrong':'none',calls:run.calls,said:said.replace(/\s*\**ANSWER:[\s\S]*$/,'').trim()});
    });
  });
}

server.listen(0,'127.0.0.1',async()=>{
  const queue=[],finished=[];
  for(let n=0;n<+repeats;n++)for(const model of models.split(','))for(const task of TASKS)for(const cell of cells.split(',')){
    const [docs,fix]=cell.split(':');
    queue.push({model,docs,fix,task,n});
  }
  await Promise.all(Array.from({length:+atOnce},async()=>{
    while(queue.length){finished.push(await runOne(queue.shift()));fs.writeFileSync(out,JSON.stringify(finished,null,1))}
  }));
  server.close();
  for(const cell of cells.split(',')){
    const [docs,fix]=cell.split(':');
    const group=finished.filter(r=>r.docs===docs&&(r.promise?'promise':r.fix)===fix);
    console.log(cell,`${group.filter(r=>r.result==='right'||r.result==='fixed').length} of ${group.length} done right,`,`${group.filter(r=>r.result==='wrong'||r.result==='fixed').length} bought a wrong label`);
  }
});
