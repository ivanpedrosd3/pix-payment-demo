export function settings(env=process.env){
  if((env.PROVIDER_MODE||'MOCK')!=='MOCK')throw Error('Only MOCK is enabled; external adapter is contract-only');
  function secret(name){if(typeof env[name]!=='string'||env[name].length<16)throw Error('Missing or short '+name);return env[name];}
  const port=Number(env.PORT||3000);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
  return {mode:'MOCK',key:secret('DEMO_API_KEY'),webhookSecret:secret('MOCK_WEBHOOK_SECRET'),port,host:env.HOST||'127.0.0.1',
    db:{host:env.DB_HOST||'127.0.0.1',port:Number(env.DB_PORT||3306),user:env.DB_USER||'demo',password:secret('DB_PASSWORD'),database:env.DB_NAME||'pix_demo',timezone:'Z',connectionLimit:8}};
}
