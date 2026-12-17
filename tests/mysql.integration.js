import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {randomUUID} from 'node:crypto';
import {settings} from '../src/config/settings.js';import {openPool,Repository} from '../src/adapters/repository.js';import {MockProvider} from '../src/adapters/mock-provider.js';import {checkout,parseMockWebhook,signMock} from '../src/domain/payment.js';import {workOnce} from '../src/application/process.js';
const cfg=settings();if(!cfg.db.database.endsWith('_test')||cfg.mode!=='MOCK')throw Error('Disposable MOCK database required');
const pool=openPool(cfg.db),repo=new Repository(pool),provider=new MockProvider(repo);
test('MySQL concurrency, durable provider, signed dedup, reconciliation, expiry and uncertain recovery',async()=>{
 try{
  const sql=await readFile(new URL('../migrations/001_initial.sql',import.meta.url),'utf8');
  for(const statement of sql.split(';').map(x=>x.trim()).filter(Boolean))await pool.query(statement);
  const [rows]=await pool.query('SELECT COUNT(*) AS n FROM orders');assert.equal(Number(rows[0].n),0,'Use a fresh disposable database');
  const now=new Date(),input=checkout({sku:'demo-item',quantity:1},randomUUID());
  const results=await Promise.all(Array.from({length:4},()=>repo.create(input,now)));
  assert.equal(new Set(results.map(o=>o.id)).size,1);const order=results[0];
  await assert.rejects(repo.create(checkout({sku:'demo-item',quantity:2},input.key),now),{status:409});
  const jobs=await Promise.all([repo.claim(now),repo.claim(now)]);assert.equal(jobs.filter(Boolean).length,1);const job=jobs.find(Boolean);
  const snap=await provider.create(job.payment,now);assert.equal(snap.expiresAt.valueOf()-now.valueOf(),24*60*60*1000);assert.equal((await provider.create(job.payment,now)).providerId,snap.providerId);
  assert.equal(await repo.finish({...job,token:randomUUID()},{snapshot:snap},now),false);
  const raw=Buffer.from(JSON.stringify({eventId:'early-event',providerId:snap.providerId,type:'payment.changed'}));
  const event=parseMockWebhook(raw,signMock(raw,cfg.webhookSecret),cfg.webhookSecret);
  assert.equal(await repo.ingest(event,now),true);assert.equal(await repo.ingest(event,now),false);
  assert.equal(await repo.finish(job,{snapshot:snap},now),true);assert.equal((await repo.get(order.id)).status,'PENDING');
  // Independent mock changes, deliberately without a webhook. The worker polls it.
  await provider.simulate(snap.providerId,'APPROVE',now);
  const later=new Date(now.valueOf()+6000);
  await workOnce(repo,provider,{now:()=>later});assert.equal((await repo.get(order.id)).status,'APPROVED');
  await assert.rejects(provider.simulate(snap.providerId,'EXPIRE',later),{status:409});
  const history=await repo.history(order.id);assert.equal(history.filter(e=>e.type==='APPROVED').length,1);
  // Separate payment expires through its independent provider.
  const other=await repo.create(checkout({sku:'demo-item',quantity:2},randomUUID()),later);
  await workOnce(repo,provider,{now:()=>later});const pending=await repo.get(other.id);assert.equal(pending.status,'PENDING');
  await provider.simulate(pending.providerId,'EXPIRE',later);await repo.requestReconcile(other.id,later);
  await workOnce(repo,provider,{now:()=>later});assert.equal((await repo.get(other.id)).status,'EXPIRED');
  // Crash after provider creation but before local completion: recover same key.
  const third=await repo.create(checkout({sku:'demo-item',quantity:3},randomUUID()),later);
  const claim=await repo.claim(later);assert.equal(claim.payment.id,third.paymentId);
  const external=await provider.create(claim.payment,later);
  const recovery=new Date(later.valueOf()+31000);
  await workOnce(repo,provider,{now:()=>recovery});
  const recovered=await repo.get(third.id);assert.equal(recovered.status,'PENDING');assert.equal(recovered.providerId,external.providerId);
  // Tampered provider snapshot cannot become approved.
  const fourth=await repo.create(checkout({sku:'demo-item',quantity:1},randomUUID()),recovery);
  const fourthClaim=await repo.claim(recovery);assert.equal(fourthClaim.payment.id,fourth.paymentId);
  const fourthSnap=await provider.create(fourthClaim.payment,recovery);
  await repo.finish(fourthClaim,{snapshot:{...fourthSnap,status:'APPROVED',paidCents:1}},recovery);
  assert.equal((await repo.get(fourth.id)).status,'UNCERTAIN');
  const fail=await repo.create(checkout({sku:'demo-item',quantity:1},randomUUID()),recovery);
  await workOnce(repo,provider,{now:()=>recovery});
  const failPending=await repo.get(fail.id);await provider.simulate(failPending.providerId,'FAIL',recovery);
  await repo.requestReconcile(fail.id,recovery);await workOnce(repo,provider,{now:()=>recovery});
  assert.equal((await repo.get(fail.id)).status,'FAILED');
  const [counts]=await pool.execute('SELECT COUNT(*) AS n FROM mock_provider_payments WHERE reference_id=?',[third.paymentId]);assert.equal(Number(counts[0].n),1);
 }finally{await pool.end();}
});
