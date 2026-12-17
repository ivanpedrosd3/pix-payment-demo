import { setTimeout as sleep } from 'node:timers/promises';
import { settings } from './config/settings.js';
import { openPool,Repository } from './adapters/repository.js';
import { MockProvider } from './adapters/mock-provider.js';
import { workOnce } from './application/process.js';
const cfg=settings(),pool=openPool(cfg.db),repo=new Repository(pool),provider=new MockProvider(repo);
let active=true;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{active=false;});
console.log(JSON.stringify({event:'worker_started',mode:'MOCK'}));
let lastMaintenance=0;
while(active){try{if(Date.now()-lastMaintenance>=60000){await repo.expireUnmatched();lastMaintenance=Date.now();}if(!await workOnce(repo,provider))await sleep(500);}catch{console.error(JSON.stringify({event:'worker_iteration_failed'}));await sleep(2000);}}
await pool.end();
