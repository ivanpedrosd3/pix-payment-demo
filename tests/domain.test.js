import test from 'node:test';import assert from 'node:assert/strict';
import {checkout,centsToDecimal,decimalToCents,signMock,parseMockWebhook,validateSnapshot,mac} from '../src/domain/payment.js';
import {settings} from '../src/config/settings.js';
import {mockQr} from '../src/adapters/qr.js';
import {MockProvider} from '../src/adapters/mock-provider.js';
import {MercadoPagoContract,normalizeOrder,verifyMercadoPagoSignature} from '../src/adapters/mercadopago-contract.js';
import {workOnce} from '../src/application/process.js';
import {receiveMock} from '../src/http/app.js';
const secret='fixture-secret-not-real';
const id='mock-'+'a'.repeat(32);
const payment={id:'demo-pid',mode:'MOCK',providerKey:'fixture-key',providerId:id,amountCents:4990,currency:'BRL',status:'PENDING'};
const snapshot={providerId:id,reference:'demo-pid',amountCents:4990,paidCents:0,currency:'BRL',status:'PENDING',demoCode:'DEMO-PIX:'+id,expiresAt:new Date('2026-12-17T12:00:00Z')};
test('server-owned price, strict checkout input and canonical idempotency',()=>{
  assert.equal(checkout({sku:'demo-item',quantity:5},'key').amountCents,24950);
  assert.equal(checkout({sku:'demo-item',quantity:1},'key').hash,checkout({quantity:1,sku:'demo-item'},'key').hash);
  for(const input of [{sku:'demo-item',quantity:1,amountCents:1},{sku:'fake',quantity:1},{sku:'demo-item',quantity:0},{sku:'demo-item',quantity:1.5},{sku:'demo-item',quantity:6}])assert.throws(()=>checkout(input,'k'),{status:400});
  assert.throws(()=>checkout({sku:'demo-item',quantity:1},''),{status:400});
});
test('integer cents conversion is exact',()=>{
  assert.equal(centsToDecimal(4990),'49.90');assert.equal(decimalToCents('49.90'),4990);
  assert.equal(centsToDecimal(1),'0.01');assert.equal(decimalToCents('0.01'),1);
  for(const amount of [1.2,-1,NaN])assert.throws(()=>centsToDecimal(amount));
  for(const amount of ['49.9','1e2','-1.00',49.9])assert.throws(()=>decimalToCents(amount));
});
test('snapshot only approves exact independently confirmed matching payment',()=>{
  assert.equal(validateSnapshot(payment,{...snapshot,status:'APPROVED',paidCents:4990}).status,'APPROVED');
  for(const changed of [{currency:'USD'},{amountCents:1},{reference:'other'},{providerId:'mock-'+'b'.repeat(32)},{status:'APPROVED',paidCents:1},{status:'INVALID'},{demoCode:'real-code'}])assert.throws(()=>validateSnapshot(payment,{...snapshot,...changed}),{status:409});
  assert.throws(()=>validateSnapshot({...payment,status:'APPROVED'},snapshot),{status:409});
});
test('mock QR strictly rejects payable/arbitrary payload and returns SVG matrix',()=>{
  const qr=mockQr(snapshot.demoCode);assert.ok(qr.startsWith('data:image/svg+xml;base64,'));
  const svg=Buffer.from(qr.split(',')[1],'base64').toString();assert.match(svg,/viewBox="0 0 \d+ \d+"/);assert.match(svg,/<path/);
  assert.throws(()=>mockQr('000201010212'));assert.throws(()=>mockQr('<svg>'));
});
test('raw signed webhook rejects forgery, modified bytes and forged approval field',()=>{
  const raw=Buffer.from(JSON.stringify({eventId:'fixture-event',providerId:id,type:'payment.changed'}));
  assert.equal(parseMockWebhook(raw,signMock(raw,secret),secret).providerId,id);
  assert.throws(()=>parseMockWebhook(raw,'sha256='+'0'.repeat(64),secret),{status:403});
  assert.throws(()=>parseMockWebhook(Buffer.concat([raw,Buffer.from(' ')]),signMock(raw,secret),secret),{status:403});
  const fake=Buffer.from(JSON.stringify({eventId:'fixture-event',providerId:id,type:'payment.changed',status:'APPROVED'}));
  assert.throws(()=>parseMockWebhook(fake,signMock(fake,secret),secret),{status:400});
});
test('webhook persistence failure is propagated; no false acknowledgment',async()=>{
 const raw=Buffer.from(JSON.stringify({eventId:'fixture',providerId:id,type:'payment.changed'}));
 await assert.rejects(receiveMock({ingest:async()=>{throw Error('db unavailable');}},{webhookSecret:secret},raw,signMock(raw,secret)),/db unavailable/);
});
test('MOCK only config and no provider credentials needed',()=>{
 const env={DEMO_API_KEY:secret,MOCK_WEBHOOK_SECRET:secret,DB_PASSWORD:secret};
 assert.equal(settings(env).mode,'MOCK');assert.throws(()=>settings({...env,PROVIDER_MODE:'REAL'}));assert.throws(()=>settings({...env,PROVIDER_MODE:'SANDBOX'}));assert.throws(()=>settings({}));
});
test('worker uses authoritative snapshot and stable key to recover',async()=>{
 const results=[];const job={phase:'RECONCILE',payment:{...payment,providerId:null}};
 const repo={claim:async()=>job,finish:async(_job,result)=>results.push(result)};
 let calls=0;const provider={read:async()=>null,create:async(p)=>{calls++;assert.equal(p.providerKey,payment.providerKey);return snapshot;}};
 await workOnce(repo,provider);assert.equal(calls,1);assert.equal(results[0].snapshot.status,'PENDING');
});
test('worker classifies ambiguous failure without creating another payment',async()=>{
 const results=[];const repo={claim:async()=>({phase:'CREATE',payment}),finish:async(_job,result)=>results.push(result)};
 await workOnce(repo,{create:async()=>{throw Error('timeout');}});assert.equal(results[0].kind,'uncertain');
});
test('Mercado Pago contract uses fixed URL, decimal strings, stable idempotency key and injected fake transport',async()=>{
 const calls=[];const adapter=new MercadoPagoContract({fixtureToken:'fixture-not-real',transport:async(url,opts)=>{calls.push({url,opts});return {fixture:true};}});
 await adapter.create(payment);await adapter.retrieve('ORDABC12345');
 const [{url,opts}]=calls;assert.equal(url,'https://api.mercadopago.com/v1/orders');assert.equal(opts.headers['X-Idempotency-Key'],payment.providerKey);
 const data=JSON.parse(opts.body);assert.equal(data.total_amount,'49.90');assert.equal(data.transactions.payments[0].payment_method.id,'pix');assert.equal(opts.redirect,'error');
 assert.equal(calls[1].url,'https://api.mercadopago.com/v1/orders/ORDABC12345');
 await assert.rejects(adapter.retrieve('../wrong'));assert.throws(()=>new MercadoPagoContract({fixtureToken:'real-secret',transport:()=>{}}));
});
test('provider snapshot mapping refuses unconfirmed or wrong paid amount',()=>{
 const data={id:'ORDABC12345',external_reference:'demo-pid',currency_id:'BRL',total_amount:'49.90',status:'processed',status_detail:'accredited',total_paid_amount:'49.90',transactions:{payments:[{amount:'49.90',paid_amount:'49.90',status:'processed',status_detail:'accredited',payment_method:{id:'pix',type:'bank_transfer'}}]}};
 assert.equal(normalizeOrder(data).status,'APPROVED');assert.throws(()=>normalizeOrder({...data,total_paid_amount:'1.00'}));assert.throws(()=>normalizeOrder({...data,status:'unknown'}));
});
test('provider-specific signature contract accepts fixture, rejects stale or forged signature',()=>{
 const ts='1797510000000',now=Number(ts),dataId='ORDABC12345',requestId='fixture-request';
 const digest=mac('id:'+dataId.toLowerCase()+';request-id:'+requestId+';ts:'+ts+';',secret);
 const signature='ts='+ts+',v1='+digest;
 assert.equal(verifyMercadoPagoSignature({signature,requestId,dataId},secret,now),true);
 assert.equal(verifyMercadoPagoSignature({signature,requestId,dataId},secret,now+600000),false);
 assert.equal(verifyMercadoPagoSignature({signature,requestId:'different',dataId},secret,now),false);
});

test('new mock charges have a 24-hour accessible expiry window and expire at the authoritative deadline',async()=>{
  const now=new Date('2026-12-17T12:00:00Z');
  let row;
  const repo={
    pool:{execute:async (_sql,values)=>{row={id:values[0],provider_key:values[1],reference_id:values[2],amount_cents:values[3],currency:values[4],state:values[5],paid_cents:values[6],demo_code:values[7],expires_at:values[8]};}},
    tx:async fn=>fn({execute:async sql=>sql.startsWith('SELECT')?[[row]]:[{affectedRows:1}]})
  };
  const provider=new MockProvider(repo);
  const created=await provider.create(payment,now);
  const deadline=new Date(now.valueOf()+24*60*60*1000);
  assert.equal(created.expiresAt.valueOf(),deadline.valueOf());
  assert.equal((await provider.read(payment,new Date(deadline.valueOf()-1))).status,'PENDING');
  assert.equal((await provider.read(payment,deadline)).status,'EXPIRED');
});
