export async function workOnce(repo,provider,{now=()=>new Date()}={}){
  const job=await repo.claim(now());if(!job)return false;
  let result;
  try{
    let snapshot;
    if(job.phase==='CREATE')snapshot=await provider.create(job.payment,now());
    else{
      snapshot=await provider.read(job.payment,now());
      // The only enabled provider has a guaranteed stable, persistent idempotency key.
      // Recovery does not invent another key or charge.
      if(!snapshot&&job.payment.mode==='MOCK'&&!job.payment.providerId)snapshot=await provider.create(job.payment,now());
    }
    result=snapshot?{snapshot}:{kind:'retry',code:'PROVIDER_NOT_FOUND'};
  }catch(error){
    result={kind:error.kind==='permanent'?'permanent':error.kind==='retry'?'retry':'uncertain',code:'PROVIDER_ERROR'};
  }
  await repo.finish(job,result,now());return true;
}
