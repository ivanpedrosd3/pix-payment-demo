import React,{useState,useEffect,useCallback,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const format=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
const finalStates=new Set(['APPROVED','EXPIRED','FAILED']);
const statusText={CREATED:'Queued',CREATING:'Creating payment',PENDING:'Waiting for payment',APPROVED:'Simulated approval',EXPIRED:'Expired',FAILED:'Failed',UNCERTAIN:'Needs reconciliation'};
function App(){
  const [access,setAccess]=useState(''),[draft,setDraft]=useState(''),[catalog,setCatalog]=useState(null),[quantity,setQuantity]=useState(1);
  const [order,setOrder]=useState(null),[events,setEvents]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [poll,setPoll]=useState(0),[notify,setNotify]=useState(true),[attemptKey,setAttemptKey]=useState(''),[autoUpdates,setAutoUpdates]=useState(true);
  const keyInput=useRef(null),orderHeading=useRef(null),paymentStatus=useRef(null),createButton=useRef(null);
  const focusAfter=useRef('');
  const api=useCallback(async(path,options={},token=access)=>{
    const response=await fetch(path,{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...options.headers}});
    const data=await response.json();
    if(!response.ok)throw Error(data.error?.message||'Request failed');
    return data;
  },[access]);
  async function connect(e){
    e.preventDefault();setBusy(true);setError('');
    try{const data=await api('/api/v1/catalog',{},draft);focusAfter.current='connect';setAccess(draft);setCatalog(data.item);setDraft('');}
    catch(err){setError(err.message==='Unauthorized'?'The access key is incorrect. Copy the local DEMO_API_KEY from .env and try again.':err.message);keyInput.current?.focus();}finally{setBusy(false);}
  }
  const refresh=useCallback(async(id)=>{
    const data=await api('/api/v1/orders/'+id);const history=await api('/api/v1/orders/'+id+'/events');
    setOrder(current=>current?.id===id?data:current);setEvents(history.items);
    return data;
  },[api]);
  const orderId=order?.id,orderStatus=order?.status;
  useEffect(()=>{
    const next=focusAfter.current;
    if(next==='connect'&&access){orderHeading.current?.focus();focusAfter.current='';}
    else if(next==='disconnect'&&!access){keyInput.current?.focus();focusAfter.current='';}
    else if(next==='create'&&orderId){paymentStatus.current?.focus();focusAfter.current='';}
    else if(next==='reset'&&!orderId&&access){createButton.current?.focus();focusAfter.current='';}
  },[access,orderId,busy]);
  useEffect(()=>{
    if(finalStates.has(orderStatus)&&(document.activeElement===document.body||document.activeElement?.disabled)){
      paymentStatus.current?.focus();
    }
  },[orderStatus]);
  useEffect(()=>{
    if(!orderId||finalStates.has(orderStatus)||!autoUpdates)return;
    let stopped=false,count=0,timer;
    const tick=async()=>{
      if(stopped)return;
      try{const next=await refresh(orderId);if(!stopped&&!finalStates.has(next.status)){if(++count<90)timer=setTimeout(tick,1000);else{setAutoUpdates(false);setNotice('Automatic updates paused. Resume updates or request reconciliation to check the status.');}}}
      catch(err){if(!stopped)setError(err.message);}
    };
    timer=setTimeout(tick,700);
    return()=>{stopped=true;clearTimeout(timer);};
  },[orderId,orderStatus,poll,refresh,autoUpdates]);
  async function create(){
    setBusy(true);setError('');setNotice('');
    const key=attemptKey||crypto.randomUUID();setAttemptKey(key);
    try{const data=await api('/api/v1/checkout',{method:'POST',headers:{'Idempotency-Key':key},body:JSON.stringify({sku:catalog.sku,quantity})});focusAfter.current='create';setOrder(data);setEvents([]);setAttemptKey('');setPoll(x=>x+1);}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function simulate(action){
    setBusy(true);setError('');setNotice('');
    try{await api('/api/v1/mock/payments/'+order.paymentId+'/actions',{method:'POST',body:JSON.stringify({action,notify})});
      setNotice(notify?'Signed notification queued.':'Notification withheld; reconciliation will detect the change.');setPoll(x=>x+1);}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function reconcile(){
    setBusy(true);setError('');
    try{await api('/api/v1/orders/'+order.id+'/reconcile',{method:'POST'});setNotice('Reconciliation requested.');await refresh(order.id);setPoll(x=>x+1);}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function copy(){try{await navigator.clipboard.writeText(order.demoCode);setNotice('Demo code copied. It cannot be used for a real Pix payment.');}catch{setNotice('Clipboard unavailable; select the demo code manually.');}}
  function reset(){focusAfter.current='reset';setAutoUpdates(true);setOrder(null);setEvents([]);setNotice('');setError('');setAttemptKey('');}
  function disconnect(){reset();focusAfter.current='disconnect';setAccess('');setCatalog(null);setQuantity(1);}
  return <main className="shell">
    <header className="topbar"><div className="brand"><span className="mark" aria-hidden="true">P</span><div><strong>Pix payment lab</strong><small>Payment integration demo</small></div></div><div className="top-actions"><span className="mode"><i aria-hidden="true"/> MOCK MODE</span>{access&&<button type="button" className="link" onClick={disconnect}>Disconnect</button>}</div></header>
    <div className="intro"><div><span className="eyebrow">LOCAL CHECKOUT</span><h1>Checkout, without real money.</h1><p>Explore payment creation, signed events and reconciliation in a safe simulated environment.</p></div><div className="warning"><strong>Simulation only</strong><span>No money is transferred. QR codes are not valid Pix payment codes.</span></div></div>
    {!access?<section className="card login"><div className="card-title"><h2>Connect to the demo</h2><p id="key-help">Enter the local API key generated when setting up the project. Pasting is supported.</p></div><form onSubmit={connect}><label htmlFor="key">Local demo access key</label><input ref={keyInput} id="key" type="password" value={draft} onChange={e=>{setDraft(e.target.value);setError('');}} autoComplete="off" aria-describedby={error?'key-help error-message':'key-help'} aria-invalid={Boolean(error)} required/><button className="primary" disabled={busy||!draft}> {busy?'Connecting…':'Connect'} </button></form></section>:
    <div className="layout"><section className="card"><div className="card-title"><h2 ref={orderHeading} tabIndex={-1}>Order summary</h2><p>Fictional catalog · BRL</p></div><div className="product"><div className="product-icon" aria-hidden="true">◈</div><div><strong>{catalog.name}</strong><small>Demo item · no physical delivery</small></div><strong>{format(catalog.unitPriceCents)}</strong></div><label htmlFor="quantity">Quantity</label><select id="quantity" value={quantity} disabled={!!order||!!attemptKey||busy} onChange={e=>setQuantity(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select>
    <div className="total"><span>Total</span><strong>{format(order?.amountCents??catalog.unitPriceCents*quantity)}</strong></div>
    {!order&&<p className="expiry-hint">New simulated payments have a 24-hour expiry window. No real payment is required.</p>}
    {!order?<button ref={createButton} className="primary" disabled={busy} onClick={create}>{busy?'Creating…':'Create simulated payment'}</button>:<button className="secondary" disabled={busy} onClick={reset}>Start a new checkout</button>}
    {order&&<div className="meta"><span>Order reference</span><code>{order.id}</code></div>}</section>
    <section className="card payment"><div className="card-title"><h2>Payment details</h2><p>Provider status and event history</p></div>
    {!order?<div className="empty"><span className="empty-icon" aria-hidden="true">◇</span><h3>No payment yet</h3><p>Create a simulated payment to view the QR and track its status.</p></div>:<>
      <div ref={paymentStatus} tabIndex={-1} className={'status '+order.status.toLowerCase()}><i aria-hidden="true"/>{statusText[order.status]||order.status}</div>
      {order.status==='PENDING'&&order.qrImage?<div className="qr-panel"><img alt="Non-payable demonstration QR code" src={order.qrImage}/><div><strong>Demo QR code</strong><p>Not a valid payment code.</p><code className="code">{order.demoCode}</code><button className="secondary small" onClick={copy}>Copy demo code</button></div></div>:<div className="state-message">{order.status==='APPROVED'?'The mock provider confirmed the simulated amount.':finalStates.has(order.status)?'This simulated payment is closed.':'The worker is checking the independent mock provider.'}</div>}
      {order.status==='PENDING'&&order.expiresAt&&<p className="expiry-hint">Simulated expiry: <time dateTime={order.expiresAt}>{new Date(order.expiresAt).toLocaleString('en-GB')}</time>.</p>}
      <div className="control"><h3>Simulation controls</h3><label className="toggle"><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)}/> Emit signed notification</label>
      <div className="buttons"><button className="primary small" disabled={busy||order.status!=='PENDING'} onClick={()=>simulate('APPROVE')}>Approve</button><button className="secondary small" disabled={busy||order.status!=='PENDING'} onClick={()=>simulate('EXPIRE')}>Expire</button><button className="secondary small" disabled={busy||order.status!=='PENDING'} onClick={()=>simulate('FAIL')}>Fail</button></div><button className="link" disabled={busy} onClick={reconcile}>Request reconciliation</button>
      {!finalStates.has(order.status)&&<button className="link" onClick={()=>setAutoUpdates(value=>!value)}>{autoUpdates?'Pause automatic updates':'Resume automatic updates'}</button>}</div>
      <h3 className="history-title">Event history</h3>{events.length?<ol className="timeline">{events.map((event,i)=><li className="event" key={i}><i aria-hidden="true"/><span>{event.type.replaceAll('_',' ')}</span><time dateTime={event.recordedAt}>{new Date(event.recordedAt).toLocaleTimeString()}</time></li>)}</ol>:<p>Waiting for events…</p>}
    </>}</section></div>}
    <div className="sr-only" role="status" aria-atomic="true">{order?'Payment status: '+(statusText[order.status]||order.status):''}</div>
    <div id="error-message" role="alert" className="feedback error">{error}</div><div role="status" aria-atomic="true" className="feedback">{notice}</div>
    <footer>Independent portfolio demonstration · Not affiliated with a payment institution</footer>
  </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
