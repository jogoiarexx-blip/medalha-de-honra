'use strict';
const {chromium}=require('playwright');
const {startServer,CHROME_ARGS}=require('./lib/harness.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const {srv,url}=await startServer();
  let browser;
  try{
    browser=await chromium.launch({args:CHROME_ARGS});
    for(const mode of ['off','default','webgl1']){
      const page=await browser.newPage({viewport:{width:640,height:360}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
      await page.addInitScript(mode=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,opts){
          if(this.id==='view'&&type.includes('webgl')){
            if(mode==='off'||(mode==='default'&&opts?.powerPreference==='high-performance')||
              (mode==='webgl1'&&type==='webgl2')) return null;
          }
          return original.apply(this,arguments);
        };
      },mode);
      await page.goto(url);
      if(mode==='off'){
        await page.getByRole('button',{name:'Tentar novamente'}).waitFor();
        assert.match(await page.locator('#boot').innerText(),/WebGL/);
        await page.setViewportSize({width:360,height:640});
        assert.ok(await page.getByRole('alert').isVisible());
      }else{
        await page.waitForFunction(()=>!!window.__SDP);
        const state=await page.evaluate(()=>({menu:APP.state,webgl2:renderer.capabilities.isWebGL2}));
        assert.equal(state.menu,'MENU');
        if(mode==='webgl1') assert.equal(state.webgl2,false);
      }
      assert.deepEqual(errors,[]); await page.close();console.log('ok',mode);
    }
    console.log('PASSOU: inicialização WebGL, seleção padrão de GPU e aviso sem suporte.');
  }finally{if(browser)await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
