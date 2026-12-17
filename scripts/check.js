import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
let count=0;function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())walk(file);else if(file.endsWith('.js')){count++;const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}}}
for(const dir of ['src','scripts','tests'])walk(dir);console.log('Syntax checked '+count+' JavaScript files');
