import assert from 'node:assert/strict';

// Shared test flow; callers provide an isolated browser and loopback mock service.
export async function runAccessibility({chromium,axeSource,origin,key,launchOptions={}}){
  assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(key);
  let browser;
  let stage = 'launch isolated browser';
  async function noOverflow(page, width) {
    await page.evaluate(() => document.fonts.ready);
    const measured = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
    assert.ok(measured.scroll <= measured.viewport + 1, 'Horizontal overflow at ' + width);
  }
  async function tabTo(page, locator) {
    for (let i = 0; i < 24; i++) {
      if (await locator.evaluate(el => el === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw Error('Control unreachable using Tab');
  }
  let violations=0, unreviewed=0;
  const incomplete=new Set();
  async function scan(page,state) {
    stage='Axe: '+state;
    await page.evaluate(axeSource);
    const result=await page.evaluate(async()=>{
      const r=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22a','wcag22aa']},rules:{'target-size':{enabled:true}},resultTypes:['violations','incomplete','passes','inapplicable']});
      return {version:r.testEngine.version, violations:r.violations.map(v=>({id:v.id,count:v.nodes.length,targets:v.nodes.map(n=>n.target)})),incomplete:r.incomplete.map(v=>v.id),incompleteDetails:r.incomplete.flatMap(v=>v.nodes.map(n=>{
        const selector=typeof n.target[0]==='string'?n.target[0]:null;
        let el=null;try{if(selector)el=document.querySelector(selector);}catch{/* selector unavailable */}
        const styles=[];
        for(let node=el;node&&styles.length<8;node=node.parentElement){
          const css=getComputedStyle(node);
          styles.push({tag:node.tagName,color:css.color,background:css.backgroundColor,opacity:css.opacity});
        }
        return {rule:v.id,target:n.target,disabled:el?.matches(':disabled')??null,ariaHidden:el?.getAttribute('aria-hidden')??null,reviewedDecoration:v.id==='color-contrast'&&el?.getAttribute('aria-hidden')==='true'&&el.children.length===0&&((selector==='.product-icon'&&el.textContent==='◈')||(selector==='.empty-icon'&&el.textContent==='◇')),checks:n.any.concat(n.all,n.none).map(c=>({id:c.id,fg:c.data?.fgColor,bg:c.data?.bgColor,ratio:c.data?.contrastRatio})),styles};
      })),passes:r.passes.length, inapplicable:r.inapplicable.length};
    });
    for(const rule of result.incomplete)incomplete.add(rule);
    unreviewed+=result.incompleteDetails.filter(n=>!n.reviewedDecoration).length;
    violations+=result.violations.reduce((sum,v)=>sum+v.count,0);
    console.log('AXE '+state+' '+JSON.stringify(result));
  }
  async function activate(page,name) {
    const button=page.getByRole('button',{name,exact:true});
    await tabTo(page,button);
    await page.keyboard.press('Enter');
  }
  try {
    browser=await chromium.launch({headless:true,...launchOptions});
    // Only the disposable test context bypasses CSP, to inject locally installed axe and text spacing CSS.
    const context=await browser.newContext({viewport:{width:390,height:844},bypassCSP:true});
    await context.route('**/*',route=>{
      const url=route.request().url();
      return url.startsWith(origin+'/')||url.startsWith('data:')?route.continue():route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    stage='login';
    await page.goto(origin+'/');
    await page.getByRole('heading',{name:'Connect to the demo'}).waitFor();
    await scan(page,'login');
    const input=page.getByLabel('Local demo access key');
    await tabTo(page,input);
    await page.keyboard.insertText('invalid-test-fixture');
    await activate(page,'Connect');
    await page.getByText('The access key is incorrect.',{exact:false}).waitFor();
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    await scan(page,'login-error');
    await input.fill(key);
    await activate(page,'Connect');
    await page.getByRole('heading',{name:'Order summary'}).waitFor();
    await page.waitForFunction(()=>document.activeElement?.textContent==='Order summary');
    await scan(page,'empty-checkout');
    async function createPayment(){
      stage='Create payment';
      await activate(page,'Create simulated payment');
      await page.getByAltText('Non-payable demonstration QR code').waitFor();
    }
    await createPayment();
    await scan(page,'pending');
    stage='24-hour expiry notice';
    await page.getByText('Simulated expiry:',{exact:false}).waitFor();
    stage='responsive widths';
    for(const width of [320,390,768,1160]){
      await page.setViewportSize({width,height:844});
      await noOverflow(page,width);
      console.log('PASS: reflow '+width+' px');
    }
    stage='200 percent text resize';
    await page.setViewportSize({width:1280,height:900});
    const resize=await page.addStyleTag({content:'html{font-size:200%!important}'});
    await noOverflow(page,1280);
    console.log('PASS: 200% root text resize, no horizontal overflow');
    await resize.evaluate(el=>el.remove());
    stage='text spacing';
    await page.setViewportSize({width:390,height:844});
    const spacing=await page.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
    await noOverflow(page,390);
    assert.ok(await page.getByRole('button',{name:'Approve',exact:true}).isVisible());
    console.log('PASS: WCAG text spacing override, no horizontal overflow');
    await spacing.evaluate(el=>el.remove());
    stage='pause/resume updates';
    await activate(page,'Pause automatic updates');
    await page.getByRole('button',{name:'Resume automatic updates'}).waitFor();
    await activate(page,'Resume automatic updates');
    await page.getByRole('button',{name:'Pause automatic updates'}).waitFor();
    console.log('PASS: pause/resume');
    stage='approval without notification';
    const notify=page.getByLabel('Emit signed notification');
    await tabTo(page,notify);
    await page.keyboard.press('Space');
    assert.equal(await notify.isChecked(),false);
    await activate(page,'Approve');
    await page.getByText('Simulated approval',{exact:true}).waitFor({timeout:30000});
    await page.getByText('APPROVED',{exact:true}).waitFor();
    await scan(page,'approved');
    for(const [action,label,event] of [['Expire','Expired','EXPIRED'],['Fail','Failed','FAILED']]){
      await activate(page,'Start a new checkout');
      await createPayment();
      stage=action+' payment';
      await activate(page,action);
      await page.getByText(label,{exact:true}).waitFor({timeout:30000});
      await page.getByText(event,{exact:true}).waitFor();
      await scan(page,event.toLowerCase());
    }
    console.log('AXE SUMMARY: '+violations+' violation nodes; '+unreviewed+' unreviewed incomplete nodes; manual review rule IDs: '+([...incomplete].join(',')||'none'));
    stage='Axe overall violations';
    assert.equal(violations,0,'Axe violations remain');
    assert.equal(unreviewed,0,'New inconclusive result needs manual review');
    await context.close();
    return true;
   } catch {
    console.error('FAIL: '+stage+'. No access key or browser traces printed.');
    return false;
  } finally {
    await browser?.close();
  }
}
