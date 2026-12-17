import { readFile } from 'node:fs/promises';
import { settings } from '../src/config/settings.js';
import { openPool } from '../src/adapters/repository.js';
const pool=openPool(settings().db);
try{const sql=await readFile(new URL('../migrations/001_initial.sql',import.meta.url),'utf8');for(const statement of sql.split(';').map(x=>x.trim()).filter(Boolean))await pool.query(statement);console.log('Migration complete');}
finally{await pool.end();}
