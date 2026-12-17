import { sha, HttpError,terminal } from '../domain/payment.js';
export const MOCK_PAYMENT_TTL_MS=24*60*60*1000;
const snapshot=row=>row?{providerId:row.id,reference:row.reference_id,amountCents:row.amount_cents,currency:row.currency,status:row.state,paidCents:row.paid_cents,demoCode:row.demo_code,expiresAt:row.expires_at}:null;
export class MockProvider{
  constructor(repo){this.repo=repo;}
  async create(payment,now=new Date()){
    // Stable external identity from the payment's idempotency key.
    const id='mock-'+sha(payment.providerKey).slice(0,32);
    await this.repo.pool.execute('INSERT INTO mock_provider_payments(id,provider_key,reference_id,amount_cents,currency,state,paid_cents,demo_code,expires_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id',
      [id,payment.providerKey,payment.id,payment.amountCents,payment.currency,'PENDING',0,'DEMO-PIX:'+id,new Date(now.valueOf()+MOCK_PAYMENT_TTL_MS),now]);
    return this.read(payment,now);
  }
  async read(payment,now=new Date()){
    return this.repo.tx(async c=>{
      const [rows]=await c.execute('SELECT * FROM mock_provider_payments WHERE provider_key=? FOR UPDATE',[payment.providerKey]);
      if(!rows.length)return null;
      const row=rows[0];
      if(row.state==='PENDING'&&row.expires_at<=now){await c.execute("UPDATE mock_provider_payments SET state='EXPIRED',updated_at=? WHERE id=?",[now,row.id]);row.state='EXPIRED';}
      return snapshot(row);
    });
  }
  async simulate(providerId,action,now=new Date()){
    const map={APPROVE:'APPROVED',EXPIRE:'EXPIRED',FAIL:'FAILED'};
    if(!Object.hasOwn(map,action))throw new HttpError(400,'INVALID_ACTION','Invalid action');
    return this.repo.tx(async c=>{
      const [rows]=await c.execute('SELECT * FROM mock_provider_payments WHERE id=? FOR UPDATE',[providerId]);
      if(!rows.length)throw new HttpError(404,'NOT_FOUND','Mock payment not found');
      const row=rows[0],desired=map[action];
      if(terminal.has(row.state)&&row.state!==desired)throw new HttpError(409,'TERMINAL_CONFLICT','Mock payment is terminal');
      if(row.state==='PENDING'){
        const status=row.expires_at<=now?'EXPIRED':desired;
        const amount=status==='APPROVED'?row.amount_cents:0;
        await c.execute('UPDATE mock_provider_payments SET state=?,paid_cents=?,updated_at=? WHERE id=?',[status,amount,now,providerId]);
        row.state=status;row.paid_cents=amount;
      }
      return snapshot(row);
    });
  }
}
