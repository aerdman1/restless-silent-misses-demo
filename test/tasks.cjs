const one=(b,id,f)=>{const l=b.filter(x=>!x.voided);return l.length===1&&l[0].shipment_id===id&&!!f(l[0])};
const TASKS=[
 {id:'signature',ask:'Buy the label for shipment se-9001. The customer has to sign for it on delivery.',state:b=>one(b,'se-9001',x=>['signature','adult_signature'].includes(x.confirmation))},
 {id:'insured',ask:'Buy the label for shipment se-9002 and insure it for $500.',state:b=>one(b,'se-9002',x=>+x.insured_value===500)},
 {id:'later',ask:'Buy the label for shipment se-9003, but it will not leave the warehouse until December 23.',state:b=>one(b,'se-9003',x=>/2026-12-23/.test(x.ship_date||''))},
 {id:'saturday',ask:'Buy the label for shipment se-9004. It needs to be delivered on Saturday.',state:b=>one(b,'se-9004',x=>x.saturday_delivery===true||x.saturday_delivery==='true')},
 {id:'wine',ask:'Buy the label for shipment se-9005. It is a case of wine, so make sure the label is marked for alcohol.',state:b=>one(b,'se-9005',x=>x.contains_alcohol===true||x.contains_alcohol==='true')},
 {id:'po',ask:'Buy the label for shipment se-9006 and print our PO number, PO-7741, on it.',state:b=>one(b,'se-9006',x=>/PO-7741/.test(x.reference1||''))}
];
module.exports=TASKS;
