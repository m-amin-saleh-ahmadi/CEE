const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const paths=(process.env.PAGE_PATHS||'advanced-engineering-lab.html').split(',').filter(Boolean);
 try{
  for(const path of paths){
   const page=await browser.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const response=await page.goto('http://127.0.0.1:4173/'+path,{waitUntil:'domcontentloaded'});
   assert.ok(response&&response.ok(),'Page did not load: '+path);
   if(path.includes('advanced-systems-lab')){
    await page.locator('#loop').click();
    assert.match(await page.locator('#loopOut').innerText(),/signed loop gain|Balancing polarity|Reinforcing polarity/i);
    await page.locator('#stockBtn').click();
    assert.match(await page.locator('#stockOut').innerText(),/125/);
    await page.locator('#edges').fill('<img src=x onerror=alert(1)>-B;B-C');
     await page.locator('#graphBtn').click();
     assert.equal(await page.locator('#graphOut img').count(),0,'Network node labels must render as text');
    assert.equal(await page.locator('#graphOut table tr').count(),6);
   }else{
    await page.waitForSelector('#calcSelect');
    await page.locator('#runCalc').click();
     // Currency label XSS regression: only AAL and NPV consume the custom label.
     const calcOptions=await page.locator('#calcSelect option').evaluateAll(os=>os.map(o=>o.value));
     const currencyCalc=calcOptions.includes('aal')?'aal':(calcOptions.includes('npv')?'npv':null);
     if(currencyCalc){
       await page.locator('#calcSelect').selectOption(currencyCalc);
       await page.locator('#currency').fill('<img src=x onerror=alert(1)>');
       await page.locator('#runCalc').click();
       assert.equal(await page.locator('#calcResult img').count(),0,'User currency label must render as text');
     }
    const calcText=await page.locator('#calcResult').innerText();
    assert.ok(!calcText.includes('Input error'),'Calculator rejected valid demonstration inputs: '+calcText);
    await page.locator('#runTopsis').click();
    await page.locator('#runAHP').click();
    assert.match(await page.locator('#ahpResult').innerText(),/CR/);
    await page.locator('#runEntropy').click();
    assert.match(await page.locator('#entropyResult').innerText(),/Normalized weights/);
    await page.locator('#runPareto').click();
    assert.match(await page.locator('#paretoResult').innerText(),/non-dominated/);
    await page.locator('#runVikor').click();
    assert.equal(await page.locator('#vikorResult tbody tr').count(),3);
    assert.equal(await page.locator('#topsisResult tbody tr').count(),3);
    assert.ok(await page.locator('#mapView').count());
    if(await page.evaluate(()=>!!window.L)){
      const sample={type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Point',coordinates:[13.4,52.5]},properties:{name:'Smoke test',tag:'safe text'}}]};
      await page.locator('#spatialFile').setInputFiles({name:'sample.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(sample))});
      await page.waitForFunction(()=>document.querySelector('#mapStatus')?.textContent.includes('Loaded 1 features'),null,{timeout:10000});
      if(await page.locator('#loadUSGS').count()){
        const usgs={type:'FeatureCollection',metadata:{generated:1700000000000},features:[{type:'Feature',geometry:{type:'Point',coordinates:[-122.5,37.7,8]},properties:{mag:4.2,place:'Smoke test earthquake',time:1700000000000}}]};
        await page.route('https://earthquake.usgs.gov/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(usgs)}));
        await page.locator('#loadUSGS').click();
        await page.waitForFunction(()=>document.querySelector('#mapStatus')?.textContent.includes('USGS earthquake feed'));
        const eonet={events:[{id:'EONET-TEST',title:'Smoke test event',categories:[{title:'Wildfires'}],sources:[{id:'TEST'}],link:'https://eonet.gsfc.nasa.gov/',geometry:[{date:'2026-01-01',type:'Point',coordinates:[12,50]}]}]};
        await page.route('https://eonet.gsfc.nasa.gov/api/v3/events**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(eonet)}));
        await page.locator('#loadEONET').click();
        await page.waitForFunction(()=>document.querySelector('#mapStatus')?.textContent.includes('NASA EONET v3'));
      }
    }
   }
   assert.deepEqual(errors,[],'Uncaught browser errors on '+path);
   await page.close();
   process.stdout.write('PASS '+path+'\n');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
