import { randomUUID } from 'node:crypto';import { setTimeout as sleep } from 'node:timers/promises';
const base='http://127.0.0.1:'+(process.env.HOST_PORT||process.env.PORT||3000),headers={Authorization:'Bearer '+process.env.DEMO_API_KEY,'Content-Type':'application/json'};
async function api(path,options={}){const r=await fetch(base+path,{...options,headers:{...headers,...options.headers}});if(!r.ok)throw Error('Request failed '+r.status);return r.json();}
const initial=await api('/api/v1/checkout',{method:'POST',headers:{'Idempotency-Key':randomUUID()},body:JSON.stringify({sku:'demo-item',quantity:1})});
async function until(status){for(let i=0;i<40;i++){const o=await api('/api/v1/orders/'+initial.id);console.log(JSON.stringify({mode:o.mode,status:o.status,amountCents:o.amountCents}));if(o.status===status)return o;await sleep(500);}throw Error('Expected '+status);}
const pending=await until('PENDING');
if(!pending.demoCode.startsWith('DEMO-PIX:')||!pending.qrImage.startsWith('data:image/svg+xml;base64,'))throw Error('Missing demo QR');
await api('/api/v1/mock/payments/'+pending.paymentId+'/actions',{method:'POST',body:JSON.stringify({action:'APPROVE',notify:false})});
await until('APPROVED');console.log(JSON.stringify(await api('/api/v1/orders/'+initial.id+'/events'),null,2));
console.log('MOCK reconciliation demo passed; no money transferred.');
