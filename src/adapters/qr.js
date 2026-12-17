import QRCode from 'qrcode-terminal/vendor/QRCode/index.js';
import levels from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js';
export function mockQr(code){
  if(typeof code!=='string'||!/^DEMO-PIX:mock-[a-f0-9]{32}$/.test(code))throw Error('Not a simulated payment code');
  // Pin the encoder package; use its matrix with a four-module quiet zone.
  const qr=new QRCode(-1,levels.M);qr.addData(code);qr.make();
  const n=qr.getModuleCount(),side=n+8;let d='';
  for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))d+='M'+(col+4)+' '+(row+4)+'h1v1h-1z';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+side+' '+side+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="#101923" d="'+d+'"/></svg>';
  return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
}
