import express from 'express';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { catalog,checkout,HttpError,parseMockWebhook,safeEqual,signMock } from '../domain/payment.js';
import { mockQr } from '../adapters/qr.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function receiveMock(repo,settings,raw,signature){
  const event=parseMockWebhook(raw,signature,settings.webhookSecret);
  return repo.ingest(event);
}
export function app(repo,provider,settings,{webRoot=resolve('dist')}={}){
  const api=express();api.disable('x-powered-by');
  api.use((req,res,next)=>{res.set('X-Request-Id',randomUUID());res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','no-referrer');res.set('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");if(req.path.startsWith('/api')||req.path.startsWith('/webhooks'))res.set('Cache-Control','no-store');next();});
  const rate=new Map();
  api.use((req,_res,next)=>{
    const now=Date.now(),id=req.ip||'local';
    for(const [key,b] of rate)if(b.until<=now)rate.delete(key);
    if(rate.size>=1024&&!rate.has(id))return next(new HttpError(429,'RATE_LIMIT','Too many requests'));
    const b=rate.get(id)||{until:now+60000,count:0};rate.set(id,b);
    if(++b.count>240)return next(new HttpError(429,'RATE_LIMIT','Too many requests'));next();
  });
  api.get('/health/live',(_req,res)=>res.json({status:'ok'}));
  api.get('/health/ready',async(_req,res)=>{await repo.ready();res.json({status:'ready',mode:'MOCK'});});
  api.post('/webhooks/mock',express.raw({type:'application/json',limit:'64kb',inflate:false}),async(req,res)=>{
    await receiveMock(repo,settings,req.body,req.get('X-Mock-Signature'));res.sendStatus(200);
  });
  api.post('/webhooks/mercadopago',(_req,res)=>res.sendStatus(404));
  api.use('/api/v1',(req,_res,next)=>{
    if(!safeEqual(req.get('Authorization'),'Bearer '+settings.key))return next(new HttpError(401,'UNAUTHORIZED','Unauthorized'));next();
  },express.json({limit:'16kb',strict:true}));
  api.get('/api/v1/catalog',(_req,res)=>res.json({mode:'MOCK',item:catalog}));
  api.post('/api/v1/checkout',async(req,res)=>res.status(202).json(await repo.create(checkout(req.body,req.get('Idempotency-Key')))));
  async function getOrder(id){
    if(!uuid.test(id))throw new HttpError(404,'NOT_FOUND','Order not found');
    const order=await repo.get(id);if(!order)throw new HttpError(404,'NOT_FOUND','Order not found');
    return order;
  }
  api.get('/api/v1/orders/:id',async(req,res)=>{
    const order=await getOrder(req.params.id);
    res.json({...order,qrImage:order.demoCode&&order.status==='PENDING'?mockQr(order.demoCode):null});
  });
  api.get('/api/v1/orders/:id/events',async(req,res)=>{
    await getOrder(req.params.id);
    const limit=Number(req.query.limit??50),offset=Number(req.query.offset??0);
    if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw new HttpError(400,'INVALID_PAGINATION','Invalid pagination');
    res.json({items:await repo.history(req.params.id,limit,offset),limit,offset});
  });
  api.post('/api/v1/orders/:id/reconcile',async(req,res)=>{await getOrder(req.params.id);res.status(202).json({scheduled:await repo.requestReconcile(req.params.id)});});
  api.post('/api/v1/mock/payments/:id/actions',async(req,res)=>{
    if(settings.mode!=='MOCK'||!uuid.test(req.params.id))throw new HttpError(404,'NOT_FOUND','Mock payment not found');
    const input=req.body;
    if(!input||!['APPROVE','EXPIRE','FAIL'].includes(input.action)||typeof input.notify!=='boolean'||Object.keys(input).some(k=>!['action','notify'].includes(k)))throw new HttpError(400,'INVALID_ACTION','Invalid simulation action');
    const order=await repo.getByPayment(req.params.id);
    if(!order?.providerId)throw new HttpError(409,'NOT_READY','Mock provider not ready');
    const snapshot=await provider.simulate(order.providerId,input.action);
    if(input.notify){
      const bytes=Buffer.from(JSON.stringify({eventId:randomUUID(),providerId:snapshot.providerId,type:'payment.changed'}));
      await receiveMock(repo,settings,bytes,signMock(bytes,settings.webhookSecret));
    }
    res.status(202).json({mode:'MOCK',notificationSent:input.notify});
  });
  if(existsSync(webRoot)){api.use(express.static(webRoot,{index:'index.html',fallthrough:true}));}
  api.use((_req,_res,next)=>next(new HttpError(404,'NOT_FOUND','Route not found')));
  api.use((err,_req,res,_next)=>{
    const known=err instanceof HttpError;const status=known?err.status:err.type==='entity.too.large'?413:err.type==='entity.parse.failed'?400:err.status===415?415:503;
    res.status(status).json({error:{code:known?err.code:'REQUEST_FAILED',message:known?err.message:'Request could not be processed'}});
  });
  return api;
}
