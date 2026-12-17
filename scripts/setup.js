import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const token=()=>randomBytes(24).toString('hex');
const text=['PROVIDER_MODE=MOCK','DEMO_API_KEY='+token(),'MOCK_WEBHOOK_SECRET='+token(),'DB_PASSWORD='+token(),'MYSQL_ROOT_PASSWORD='+token(),'DB_USER=demo','DB_NAME=pix_demo','DB_HOST=127.0.0.1','PORT=3000','HOST_PORT=3001'].join('\n')+'\n';
writeFileSync('.env',text,{flag:'wx',mode:0o600});console.log('Generated private .env');
