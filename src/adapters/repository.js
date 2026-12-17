import mysql from 'mysql2/promise';
import { randomUUID } from 'node:crypto';
import { HttpError,terminal,validateSnapshot } from '../domain/payment.js';

export const openPool = config => mysql.createPool(config);
const projection=row=>row?{id:row.order_id,paymentId:row.payment_id,sku:row.sku,quantity:row.quantity,amountCents:row.amount_cents,currency:row.currency,mode:row.mode,status:row.status,providerId:row.provider_id,demoCode:row.demo_code,expiresAt:row.expires_at,createdAt:row.created_at,updatedAt:row.updated_at}:null;
const jobPayment=row=>({id:row.payment_id,providerKey:row.provider_key,providerId:row.provider_id,status:row.status,mode:row.mode,amountCents:row.amount_cents,currency:row.currency});
const selectOrder='SELECT o.id AS order_id,o.sku,o.quantity,o.amount_cents,o.currency,o.created_at,p.id AS payment_id,p.mode,p.status,p.provider_id,p.demo_code,p.expires_at,p.updated_at FROM orders o JOIN payments p ON p.order_id=o.id';
export class Repository{
  constructor(pool){this.pool=pool;}
  async tx(fn){
    const c=await this.pool.getConnection();
    try{await c.beginTransaction();const result=await fn(c);await c.commit();return result;}
    catch(err){await c.rollback();throw err;}finally{c.release();}
  }
  async ready(){await this.pool.query('SELECT 1 FROM orders LIMIT 1');}
  async event(c,id,type,now,metadata=null){await c.execute('INSERT INTO payment_events(payment_id,type,recorded_at,metadata) VALUES (?,?,?,?)',[id,type,now,metadata?JSON.stringify(metadata):null]);}
  async get(id){const [rows]=await this.pool.execute(selectOrder+' WHERE o.id=?',[id]);return projection(rows[0]);}
  async getByPayment(id){const [rows]=await this.pool.execute(selectOrder+' WHERE p.id=?',[id]);return projection(rows[0]);}
  async history(orderId,limit=50,offset=0){
    const [rows]=await this.pool.execute('SELECT e.type,e.recorded_at AS recordedAt,e.metadata FROM payment_events e JOIN payments p ON p.id=e.payment_id WHERE p.order_id=? ORDER BY e.id LIMIT ? OFFSET ?',[orderId,limit,offset]);return rows;
  }
  async create(input,now=new Date()){
    const order=randomUUID(),payment=randomUUID(),key=randomUUID();
    try{
      await this.tx(async c=>{
        await c.execute('INSERT INTO orders VALUES(?,?,?,?,?,?)',[order,input.sku,input.quantity,input.amountCents,input.currency,now]);
        await c.execute('INSERT INTO checkout_keys VALUES(?,?,?)',[input.key,input.hash,order]);
        await c.execute('INSERT INTO payments(id,order_id,mode,provider_key,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)',[payment,order,'MOCK',key,'CREATED',now,now]);
        await c.execute('INSERT INTO payment_jobs(payment_id,phase,state,next_run) VALUES(?,?,?,?)',[payment,'CREATE','WAITING',now]);
        await this.event(c,payment,'CREATED',now);
      });return this.get(order);
    }catch(err){
      if(err.code!=='ER_DUP_ENTRY')throw err;
      const [rows]=await this.pool.execute('SELECT order_id,request_hash FROM checkout_keys WHERE request_key=?',[input.key]);
      if(!rows[0])throw err;
      if(rows[0].request_hash!==input.hash)throw new HttpError(409,'IDEMPOTENCY_CONFLICT','Key used for a different checkout');
      return this.get(rows[0].order_id);
    }
  }
  async claim(now=new Date()){
    return this.tx(async c=>{
      // Recover expired claims conservatively by switching to reconciliation.
      const [expired]=await c.execute("SELECT payment_id,phase FROM payment_jobs WHERE state='CLAIMED' AND lease_until<=? ORDER BY lease_until LIMIT 10 FOR UPDATE SKIP LOCKED",[now]);
      for(const job of expired){
        await c.execute("UPDATE payment_jobs SET phase='RECONCILE',state='WAITING',claim_token=NULL,lease_until=NULL,next_run=?,attempts=0 WHERE payment_id=?",[now,job.payment_id]);
        if(job.phase==='CREATE'){
          await c.execute("UPDATE payments SET status='UNCERTAIN',updated_at=? WHERE id=? AND status='CREATING'",[now,job.payment_id]);
          await this.event(c,job.payment_id,'UNCERTAIN',now,{code:'LEASE_EXPIRED'});
        }
      }
      const [jobs]=await c.execute("SELECT payment_id,phase,attempts FROM payment_jobs WHERE state='WAITING' AND next_run<=? ORDER BY next_run,payment_id LIMIT 1 FOR UPDATE SKIP LOCKED",[now]);
      if(!jobs.length)return null;
      const j=jobs[0],token=randomUUID(),attempt=j.attempts+1;
      await c.execute("UPDATE payment_jobs SET state='CLAIMED',claim_token=?,lease_until=?,attempts=? WHERE payment_id=?",[token,new Date(now.valueOf()+30000),attempt,j.payment_id]);
      if(j.phase==='CREATE'){
        await c.execute("UPDATE payments SET status='CREATING',updated_at=? WHERE id=?",[now,j.payment_id]);
        await this.event(c,j.payment_id,'CREATING',now,{attempt});
      }
      const [rows]=await c.execute('SELECT p.id AS payment_id,p.provider_key,p.provider_id,p.status,p.mode,o.amount_cents,o.currency FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.id=?',[j.payment_id]);
      return {token,phase:j.phase,attempt,payment:jobPayment(rows[0])};
    });
  }
  async finish(job,outcome,now=new Date()){
    return this.tx(async c=>{
      const id=job.payment.id;
      const [rows]=await c.execute("SELECT payment_id FROM payment_jobs WHERE payment_id=? AND state='CLAIMED' AND claim_token=? AND lease_until>? FOR UPDATE",[id,job.token,now]);
      if(!rows.length)return false;
      const [current]=await c.execute('SELECT p.id AS payment_id,p.provider_key,p.provider_id,p.status,p.mode,o.amount_cents,o.currency FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.id=? FOR UPDATE',[id]);
      const payment=jobPayment(current[0]);
      let status=payment.status,phase='RECONCILE',state='WAITING',attempts=0,code=outcome.code||null,snapshot=null;
      let delay=5000;
      if(outcome.snapshot){
        try{snapshot=validateSnapshot(payment,outcome.snapshot);status=snapshot.status;state=terminal.has(status)?'DONE':'WAITING';}
        catch{code='PROVIDER_DISCREPANCY';if(!terminal.has(status))status='UNCERTAIN';state='DONE';}
      }else if(outcome.kind==='retry'&&job.attempt<4){
        phase=job.phase;attempts=job.attempt;delay=Math.min(60000,1000*2**(job.attempt-1));
      }else if(outcome.kind==='permanent'&&job.phase==='CREATE'){
        status='FAILED';state='DONE';
      }else{
        if(!terminal.has(status))status='UNCERTAIN';
        // A known payment can be queried again; do not schedule an endless tight loop.
        state=job.phase==='CREATE'?'WAITING':'DONE';
      }
      await c.execute('UPDATE payments SET status=?,provider_id=COALESCE(?,provider_id),demo_code=COALESCE(?,demo_code),expires_at=COALESCE(?,expires_at),updated_at=? WHERE id=?',[status,snapshot?.providerId||null,snapshot?.demoCode||null,snapshot?.expiresAt?new Date(snapshot.expiresAt):null,now,id]);
      await c.execute('UPDATE payment_jobs SET phase=?,state=?,claim_token=NULL,lease_until=NULL,next_run=?,attempts=? WHERE payment_id=?',[phase,state,new Date(now.valueOf()+delay),attempts,id]);
      if(status!==payment.status||code)await this.event(c,id,status!==payment.status?status:'RECONCILIATION_NOTE',now,code?{code}:null);
      if(snapshot)await c.execute("UPDATE webhook_events SET state='LINKED' WHERE provider_id=? AND state='PENDING'",[snapshot.providerId]);
      return true;
    });
  }
  async ingest(event,now=new Date()){
    return this.tx(async c=>{
      try{await c.execute("INSERT INTO webhook_events(event_key,provider_id,state,received_at) VALUES(?,?,'PENDING',?)",[event.key,event.providerId,now]);}
      catch(err){if(err.code==='ER_DUP_ENTRY')return false;throw err;}
      const [matches]=await c.execute('SELECT id,status FROM payments WHERE mode=? AND provider_id=?',['MOCK',event.providerId]);
      if(matches.length){
        // Only wake a waiting reconcile job; do not interrupt an in-flight lease.
        await c.execute("UPDATE payment_jobs SET next_run=? WHERE payment_id=? AND state='WAITING' AND phase='RECONCILE'",[now,matches[0].id]);
        await c.execute("UPDATE webhook_events SET state='LINKED' WHERE event_key=?",[event.key]);
      }
      return true;
    });
  }
  async expireUnmatched(now=new Date()){
    // Keep unresolved signed notifications for review, but stop treating them as active.
    await this.pool.execute("UPDATE webhook_events SET state='UNMATCHED' WHERE state='PENDING' AND received_at<? LIMIT 100",[new Date(now.valueOf()-3600000)]);
  }
  async requestReconcile(orderId,now=new Date()){
    const order=await this.get(orderId);
    if(!order)throw new HttpError(404,'NOT_FOUND','Order not found');
    if(['CREATED','CREATING'].includes(order.status))return false;
    const [res]=await this.pool.execute("UPDATE payment_jobs SET phase='RECONCILE',state='WAITING',attempts=0,next_run=? WHERE payment_id=? AND state<>'CLAIMED'",[now,order.paymentId]);
    return res.affectedRows===1;
  }
}
