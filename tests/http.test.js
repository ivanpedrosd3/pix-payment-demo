import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import request from 'supertest';
import {app} from '../src/http/app.js';import {signMock,HttpError} from '../src/domain/payment.js';
const secret='fixture-http-not-real',id='00000000-0000-4000-8000-000000000001',providerId='mock-'+'a'.repeat(32);
const order={id,paymentId:id,mode:'MOCK',status:'PENDING',amountCents:4990,currency:'BRL',providerId,demoCode:'DEMO-PIX:'+providerId};
let received=0;let simulateCalls=0;let failure=false;
const keys=new Map();
const repo={ready:async()=>{},create:async input=>{if(keys.has(input.key)&&keys.get(input.key)!==input.hash)throw new HttpError(409,'CONFLICT','Conflict');keys.set(input.key,input.hash);return order;},get:async key=>key===id?order:null,getByPayment:async key=>key===id?order:null,history:async()=>[],requestReconcile:async()=>true,ingest:async()=>{if(failure)throw Error('db unavailable');received++;}};
const provider={simulate:async()=>{simulateCalls++;return {providerId};}};
const server=createServer(app(repo,provider,{mode:'MOCK',key:secret,webhookSecret:secret}));
before(async()=>{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});});
after(async()=>{if(server.listening)await new Promise(resolve=>server.close(resolve));});
const auth='Bearer '+secret;
test('HTTP checkout authorization, validation and projection',async()=>{
 await request(server).post('/api/v1/checkout').send({sku:'demo-item',quantity:1}).expect(401);
 await request(server).post('/api/v1/checkout').set('Authorization',auth).set('Idempotency-Key','fixture').send({sku:'demo-item',quantity:1,amountCents:1}).expect(400);
 const r=await request(server).post('/api/v1/checkout').set('Authorization',auth).set('Idempotency-Key','fixture').send({sku:'demo-item',quantity:1}).expect(202);assert.equal(r.body.amountCents,4990);
 await request(server).post('/api/v1/checkout').set('Authorization',auth).set('Idempotency-Key','fixture').send({sku:'demo-item',quantity:2}).expect(409);
 const q=await request(server).get('/api/v1/orders/'+id).set('Authorization',auth).expect(200);
 assert.ok(q.body.qrImage.startsWith('data:image/svg+xml;base64,'));
 await request(server).get('/api/v1/orders/not-found').set('Authorization',auth).expect(404);
});
test('HTTP signed notification and failure behavior; external route disabled',async()=>{
 const raw=JSON.stringify({eventId:'event-1',providerId,type:'payment.changed'});
 await request(server).post('/webhooks/mock').set('Content-Type','application/json').send(raw).expect(403);
 await request(server).post('/webhooks/mock').set('Content-Type','application/json').set('X-Mock-Signature',signMock(raw,secret)).send(raw).expect(200);
 assert.equal(received,1);failure=true;
 await request(server).post('/webhooks/mock').set('Content-Type','application/json').set('X-Mock-Signature',signMock(raw,secret)).send(raw).expect(503);
 failure=false;await request(server).post('/webhooks/mercadopago').send({}).expect(404);
});
test('authenticated simulation can deliberately withhold event',async()=>{
 await request(server).post('/api/v1/mock/payments/'+id+'/actions').send({action:'APPROVE',notify:false}).expect(401);
 const before=received;await request(server).post('/api/v1/mock/payments/'+id+'/actions').set('Authorization',auth).send({action:'APPROVE',notify:false}).expect(202);
 assert.equal(simulateCalls,1);assert.equal(received,before);
 await request(server).post('/api/v1/mock/payments/'+id+'/actions').set('Authorization',auth).send({action:'APPROVE',notify:true}).expect(202);
 assert.equal(received,before+1);
});
test('built UI is served with simulation label assets',async()=>{
 const r=await request(server).get('/').expect(200);assert.match(r.text,/Pix Demo/);
 const asset=r.text.match(/src="([^"]+\.js)"/)?.[1];assert.ok(asset);
 await request(server).get(asset).expect(200);
});
