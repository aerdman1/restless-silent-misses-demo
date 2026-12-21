'use strict';
// A pretend shipping API with one setting: what happens when a request has a field it doesn't take.
//   today  ignores the field and answers 200, like many real APIs do
//   after  runs the call anyway, then adds a note saying what was ignored
//   first  checks the request against the spec, and runs nothing if something is wrong

const listing={page:'integer',page_size:'integer, default 25, max 100'};
const created={created_at_start:'date-time',created_at_end:'date-time',sort_dir:['asc','desc']};
const SPEC={
  'GET /v1/labels':{label_status:['completed','voided','error'],carrier_code:['ups','fedex','usps'],warehouse_id:'string',...created,...listing},
  'GET /v1/shipments':{shipment_status:['pending','label_purchased','cancelled'],...created,...listing},
  'GET /v1/manifests':{warehouse_id:'string',ship_date_start:'date-time',ship_date_end:'date-time',...listing},
  'GET /v1/warehouses':{},
  'GET /v1/shipments/{shipment_id}':{},
  'POST /v1/shipments/{shipment_id}/label':{service_code:'string',confirmation:['none','delivery','signature','adult_signature'],
    insured_value:'number, US dollars',ship_date:'date',saturday_delivery:'boolean',contains_alcohol:'boolean',
    reference1:'string, printed on the label',label_format:['pdf','png']},
  'PUT /v1/labels/{label_id}/void':{}
};

// ---- The check ----

function fits(type,value){
  if(Array.isArray(type))return type.includes(value);
  if(/^(number|integer)/.test(type))return typeof value!=='object'&&Number.isFinite(+value);
  if(type==='boolean')return ['true','false'].includes(String(value));
  if(/^date/.test(type))return !Number.isNaN(Date.parse(value));
  return typeof value!=='object';
}
function checkRequest(op,sent){
  const spec=SPEC[op],names=Object.keys(sent);
  const known=n=>Object.hasOwn(spec,n);
  return {unknown:names.filter(n=>!known(n)),misfit:names.filter(n=>known(n)&&!fits(spec[n],sent[n]))};
}
function explain(op,{unknown,misfit},ran){
  const accepted=Object.entries(SPEC[op]).map(([name,type])=>`${name} (${Array.isArray(type)?type.join(', '):type})`).join('; ')||'none';
  return [
    unknown.length&&`${unknown.map(n=>`"${n}"`).join(', ')} ${unknown.length>1?'are not fields':'is not a field'} of ${op}.`,
    ...misfit.map(n=>`"${n}" has a value this field does not take.`),
    ran?'It was ignored and the call ran without it.':'Nothing was run.',
    `Accepted: ${accepted}.`,
    !ran&&'Fix it and call again.'
  ].filter(Boolean).join(' ');
}

// ---- The API ----

function seeded(seed){
  return ()=>{
    seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
const WAREHOUSES=[{warehouse_id:'se-101',name:'Reno'},{warehouse_id:'se-102',name:'Tampa'},{warehouse_id:'se-103',name:'Boise'}];
function createData(){
  const rand=seeded(7),pick=list=>list[Math.floor(rand()*list.length)],id=(prefix,n)=>prefix+'-'+(28400000+n*37);
  const start=Date.UTC(2026,9,1),iso=ms=>new Date(ms).toISOString().replace('.000','');
  const labels=[],shipments=[],manifests=[];
  for(let i=0;i<340;i++){
    const at=start+Math.floor(rand()*81*864e5),carrier=pick(['ups','ups','fedex','usps']),roll=rand();
    labels.push({label_id:id('lb',i),label_status:roll<.09?'voided':roll<.11?'error':'completed',carrier_code:carrier,
      warehouse_id:pick(WAREHOUSES).warehouse_id,tracking_number:'1Z'+Math.floor(rand()*1e12).toString(36).toUpperCase(),
      shipment_cost:{currency:'usd',amount:Math.round(600+rand()*3400)/100},created_at:iso(at)});
  }
  for(let i=0;i<420;i++){
    const roll=rand();
    shipments.push({shipment_id:id('sh',i),shipment_status:roll<.12?'cancelled':roll<.3?'pending':'label_purchased',
      warehouse_id:pick(WAREHOUSES).warehouse_id,created_at:iso(start+Math.floor(rand()*81*864e5))});
  }
  for(let i=0;i<130;i++)manifests.push({manifest_id:id('mf',i),warehouse_id:pick(WAREHOUSES).warehouse_id,
    ship_date:iso(start+Math.floor(rand()*81)*864e5),shipments:3+Math.floor(rand()*40)});
  for(let n=9001;n<=9006;n++)shipments.push({shipment_id:'se-'+n,shipment_status:'pending',warehouse_id:'se-101',created_at:'2026-12-20T15:04:00Z'});
  return {labels,shipments,manifests,bought:[]};
}

function route(path){
  const voided=path.match(/^\/v1\/labels\/([^/]+)\/void$/),shipment=path.match(/^\/v1\/shipments\/([^/]+)(\/label)?$/);
  if(voided)return ['/v1/labels/{label_id}/void',voided[1]];
  if(shipment)return ['/v1/shipments/{shipment_id}'+(shipment[2]||''),shipment[1]];
  return [path];
}
function list(rows,key,date,query,fields,[from,to]){
  const time=v=>{const n=Date.parse(v);return Number.isNaN(n)?null:n};
  const found=rows.filter(row=>fields.every(f=>!query[f]||row[f]===query[f])
    &&(!query[from]||time(query[from])==null||time(row[date])>=time(query[from]))
    &&(!query[to]||time(query[to])==null||time(row[date])<=time(query[to])))
    .sort((a,b)=>(a[date]<b[date]?-1:1)*(query.sort_dir==='asc'?1:-1));
  const size=Math.min(100,Math.max(1,parseInt(query.page_size)||25)),page=Math.max(1,parseInt(query.page)||1);
  return {[key]:found.slice((page-1)*size,page*size),total:found.length,page,pages:Math.max(1,Math.ceil(found.length/size))};
}
function buyLabel(data,shipmentId,body){
  const signed=fits(SPEC['POST /v1/shipments/{shipment_id}/label'].confirmation,body.confirmation)&&body.confirmation!=='none';
  const n=data.bought.length,label={label_id:'lb-'+(29000000+n),label_status:'completed',shipment_id:shipmentId,carrier_code:'ups',
    service_code:body.service_code||'ups_ground',tracking_number:'1Z'+(7e11+n).toString(36).toUpperCase(),
    shipment_cost:{currency:'usd',amount:11.2+(signed?3.4:0)},
    insurance_cost:{currency:'usd',amount:Number.isFinite(+body.insured_value)?+(body.insured_value*.009).toFixed(2):0},
    ship_date:body.ship_date||'2026-12-21',label_format:body.label_format||'pdf',created_at:'2026-12-21T15:00:00Z'};
  data.bought.push({...body,shipment_id:shipmentId,label_id:label.label_id});
  return label;
}

function callApi(data,mode,method,url,json){
  const {pathname,searchParams}=new URL(url,'https://api.example.com'),[path,id]=route(pathname.replace(/\/$/,''));
  const op=method.toUpperCase()+' '+path,missing=what=>({status:404,response:{error:{code:what+'_not_found',message:`No ${what} with that id.`}}});
  if(!SPEC[op])return {op,bad:[],status:404,response:{error:{code:'not_found',message:'No such endpoint.'}}};
  const query=Object.fromEntries(searchParams),body=json&&typeof json==='object'?json:{};
  const check=checkRequest(op,{...query,...body}),bad=[...check.unknown,...check.misfit];
  if(bad.length&&mode==='first')return {op,bad,status:400,
    response:{error:{code:'unknown_field',message:'Unknown or invalid field.'},debug:{recovery:explain(op,check,false)}}};

  const handlers={
    'GET /v1/labels':()=>list(data.labels,'labels','created_at',query,['label_status','carrier_code','warehouse_id'],['created_at_start','created_at_end']),
    'GET /v1/shipments':()=>list(data.shipments,'shipments','created_at',query,['shipment_status'],['created_at_start','created_at_end']),
    'GET /v1/manifests':()=>list(data.manifests,'manifests','ship_date',query,['warehouse_id'],['ship_date_start','ship_date_end']),
    'GET /v1/warehouses':()=>({warehouses:WAREHOUSES}),
    'GET /v1/shipments/{shipment_id}':()=>data.shipments.find(s=>s.shipment_id===id),
    'POST /v1/shipments/{shipment_id}/label':()=>data.shipments.some(s=>s.shipment_id===id)&&buyLabel(data,id,body),
    'PUT /v1/labels/{label_id}/void':()=>{
      const label=data.bought.find(l=>l.label_id===id);
      if(label)label.voided=true;
      return label&&{label_id:id,label_status:'voided'};
    }
  };
  let response=handlers[op]();
  if(!response)return {op,bad,...missing(path.includes('/labels/')?'label':'shipment')};
  if(bad.length&&mode==='after')response={debug:{recovery:explain(op,check,true)},...response};
  return {op,bad,status:200,response};
}

if(typeof module!=='undefined')module.exports={SPEC,createData,callApi};
