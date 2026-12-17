import { settings } from './config/settings.js';
import { openPool,Repository } from './adapters/repository.js';
import { MockProvider } from './adapters/mock-provider.js';
import { app } from './http/app.js';
const cfg=settings(),pool=openPool(cfg.db),repo=new Repository(pool),provider=new MockProvider(repo);
const server=app(repo,provider,cfg).listen(cfg.port,cfg.host,()=>console.log(JSON.stringify({event:'api_started',mode:'MOCK',port:cfg.port})));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await pool.end();process.exit(0);}));
