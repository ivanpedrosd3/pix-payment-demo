import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const catalog = Object.freeze({ sku:'demo-item', name:'Demo desk accessory', unitPriceCents:4990, currency:'BRL' });
export const terminal = new Set(['APPROVED','EXPIRED','FAILED']);
export class HttpError extends Error {
  constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
const checkoutSchema=z.strictObject({sku:z.literal(catalog.sku),quantity:z.number().int().min(1).max(5)});
const idPattern=/^[A-Za-z0-9_-]{1,128}$/;
export const isId = value => typeof value==='string' && idPattern.test(value);
export const sha = value => createHash('sha256').update(value).digest('hex');
export function checkout(input,key){
  const parsed=checkoutSchema.safeParse(input);
  if(!parsed.success || typeof key!=='string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(key))throw new HttpError(400,'INVALID_CHECKOUT','Invalid checkout or idempotency key');
  const {sku,quantity}=parsed.data;
  return {key,hash:sha(JSON.stringify({sku,quantity})),sku,quantity,amountCents:catalog.unitPriceCents*quantity,currency:'BRL'};
}
export function centsToDecimal(cents){
  if(!Number.isSafeInteger(cents)||cents<0)throw Error('Invalid cents');
  return String(Math.floor(cents/100))+'.'+String(cents%100).padStart(2,'0');
}
export function decimalToCents(value){
  if(typeof value!=='string'||!/^\d{1,10}\.\d{2}$/.test(value))throw Error('Invalid decimal amount');
  const [whole,fraction]=value.split('.');const cents=Number(whole)*100+Number(fraction);
  if(!Number.isSafeInteger(cents))throw Error('Invalid amount');
  return cents;
}
export function safeEqual(a,b){
  return typeof a==='string'&&typeof b==='string'&&a.length>0&&b.length>0&&timingSafeEqual(Buffer.from(sha(a),'hex'),Buffer.from(sha(b),'hex'));
}
export function mac(bytes,secret){return createHmac('sha256',secret).update(bytes).digest('hex');}
export function signMock(bytes,secret){return 'sha256='+mac(bytes,secret);}
export function parseMockWebhook(raw,signature,secret){
  if(!Buffer.isBuffer(raw)||typeof signature!=='string'||!/^sha256=[a-f0-9]{64}$/.test(signature)||!safeEqual(signature,signMock(raw,secret)))throw new HttpError(403,'INVALID_SIGNATURE','Invalid signature');
  let body;try{body=JSON.parse(raw.toString('utf8'));}catch{throw new HttpError(400,'INVALID_EVENT','Invalid JSON');}
  // The body is only a signal; it contains no authoritative payment status.
  const schema=z.strictObject({eventId:z.string().regex(idPattern),providerId:z.string().regex(/^mock-[a-f0-9]{32}$/),type:z.literal('payment.changed')});
  const result=schema.safeParse(body);
  if(!result.success)throw new HttpError(400,'INVALID_EVENT','Invalid event');
  return {key:sha(result.data.eventId),providerId:result.data.providerId};
}
export function validateSnapshot(payment,snapshot){
  const allowed=['PENDING','APPROVED','EXPIRED','FAILED'];
  if(!snapshot||!isId(snapshot.providerId)||!allowed.includes(snapshot.status)||
      snapshot.reference!==payment.id||snapshot.currency!==payment.currency||
      snapshot.amountCents!==payment.amountCents||(payment.providerId&&snapshot.providerId!==payment.providerId)||
      (snapshot.status==='APPROVED'?snapshot.paidCents!==payment.amountCents:snapshot.paidCents!==0))
    throw new HttpError(409,'PROVIDER_DISCREPANCY','Provider identity, status or amount mismatch');
  if(terminal.has(payment.status)&&payment.status!==snapshot.status)
    throw new HttpError(409,'TERMINAL_CONFLICT','Conflicting terminal provider result');
  if(payment.mode==='MOCK'&&(!/^mock-[a-f0-9]{32}$/.test(snapshot.providerId)||snapshot.demoCode!=='DEMO-PIX:'+snapshot.providerId||!Number.isFinite(new Date(snapshot.expiresAt).valueOf())))
    throw new HttpError(409,'INVALID_MOCK_SNAPSHOT','Invalid simulated payment');
  return snapshot;
}
