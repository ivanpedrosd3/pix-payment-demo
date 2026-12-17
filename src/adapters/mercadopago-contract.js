import { centsToDecimal,decimalToCents,mac,safeEqual,isId } from '../domain/payment.js';

// Contract-only: construction requires an injected transport; runtime never imports this adapter.
export class MercadoPagoContract{
  constructor({transport,fixtureToken}){
    if(typeof transport!=='function'||typeof fixtureToken!=='string'||!fixtureToken.startsWith('fixture-'))throw Error('Contract fixtures only');
    this.transport=transport;this.token=fixtureToken;
  }
  async create(payment){
    const amount=centsToDecimal(payment.amountCents);
    return this.transport('https://api.mercadopago.com/v1/orders',{
      method:'POST',redirect:'error',headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json','X-Idempotency-Key':payment.providerKey},
      body:JSON.stringify({type:'online',processing_mode:'automatic',external_reference:payment.id,total_amount:amount,
        payer:{email:'test_payer@example.invalid',first_name:'APRO'},
        transactions:{payments:[{amount,payment_method:{id:'pix',type:'bank_transfer'}}]}})
    });
  }
  async retrieve(providerId){
    if(!/^ORD[A-Z0-9]{5,80}$/.test(providerId))throw Error('Invalid order ID');
    return this.transport('https://api.mercadopago.com/v1/orders/'+providerId,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+this.token}});
  }
}
export function normalizeOrder(data){
  if(!data||!isId(data.id)||!isId(data.external_reference)||data.currency_id!=='BRL'||
    data.transactions?.payments?.length!==1)throw Error('Invalid provider snapshot');
  const pay=data.transactions.payments[0],amount=decimalToCents(data.total_amount);
  if(decimalToCents(pay.amount)!==amount||pay.payment_method?.id!=='pix'||pay.payment_method?.type!=='bank_transfer')throw Error('Invalid payment snapshot');
  let status,paid=0;
  if(data.status==='action_required'&&data.status_detail==='waiting_transfer'&&pay.status==='action_required'&&pay.status_detail==='waiting_transfer')status='PENDING';
  else if(data.status==='processed'&&data.status_detail==='accredited'&&pay.status==='processed'&&pay.status_detail==='accredited'){
    status='APPROVED';paid=decimalToCents(pay.paid_amount);
    if(decimalToCents(data.total_paid_amount)!==paid||paid!==amount)throw Error('Paid amount mismatch');
  }else throw Error('Unmapped provider status');
  return {providerId:data.id,reference:data.external_reference,currency:'BRL',amountCents:amount,paidCents:paid,status};
}
export function verifyMercadoPagoSignature({signature,requestId,dataId},secret,now=Date.now()){
  if(typeof signature!=='string'||!isId(requestId)||!/^ORD[A-Z0-9]{5,80}$/i.test(dataId||''))return false;
  const fields=signature.split(',').map(x=>x.trim());
  if(fields.length!==2)return false;
  const ts=fields.find(x=>/^ts=\d{10,13}$/.test(x))?.slice(3);
  const v1=fields.find(x=>/^v1=[a-f0-9]{64}$/.test(x))?.slice(3);
  if(!ts||!v1||![10,13].includes(ts.length))return false;
  const ms=Number(ts)*(ts.length===10?1000:1);
  if(Math.abs(now-ms)>300000)return false;
  const manifest='id:'+dataId.toLowerCase()+';request-id:'+requestId+';ts:'+ts+';';
  return safeEqual(v1,mac(manifest,secret));
}
