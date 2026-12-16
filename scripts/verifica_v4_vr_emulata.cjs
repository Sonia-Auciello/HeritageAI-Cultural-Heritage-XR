/* Collaudo opzionale VR emulata: servono Playwright e un bundle browser IWER esterni al progetto. */
const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const url=process.env.HERITAGE_URL||'http://127.0.0.1:8000/'
const iwer=process.env.IWER_BUNDLE
if(!iwer)throw Error('Imposta IWER_BUNDLE con il percorso al bundle browser di IWER.')
;(async()=>{
 const browser=await chromium.launch({
   ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
   args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl'],
 })
 try {
   const page=await browser.newPage({viewport:{width:1440,height:1000}})
   await page.addInitScript({path:path.resolve(iwer)})
   await page.goto(url)
   await page.getByRole('navigation',{name:'Navigazione principale'}).getByRole('button',{name:/AR · VR · MR/i}).click()
   await page.getByRole('button',{name:/Entra in galleria/}).click()
   const station=page.getByTestId('xr-gallery-current')
   const before=await station.textContent()
   await page.getByTestId('xr-gallery-enter').click()
   const exit=page.getByRole('button',{name:'Esci dalla VR'})
   await exit.waitFor({timeout:15000})
   assert.match(await page.getByTestId('xr-gallery-status').textContent(),/Sessione VR attiva/)
   await page.evaluate(()=>{
     const c=window.emulator.controllers.right
     c.position.set(0,1.3,0)
     const x=2.35,y=.72-1.3,z=-3.95,k=Math.hypot(x,y,z), w=1-z/k
     const nx=y/k,ny=-x/k,m=Math.hypot(nx,ny,w)
     c.quaternion.set(nx/m,ny/m,0,w/m)
   })
   await page.waitForTimeout(600)
   await page.evaluate(()=>window.emulator.controllers.right.updateButtonValue('trigger',1))
   await page.waitForTimeout(400)
   await page.evaluate(()=>window.emulator.controllers.right.updateButtonValue('trigger',0))
   await page.waitForFunction(before=>document.querySelector('[data-testid="xr-gallery-current"]').textContent!==before,before,{timeout:15000})
   if(process.env.XR_SCREENSHOT){
     await page.screenshot({path:process.env.XR_SCREENSHOT,timeout:8500})
   }
   await exit.evaluate(el=>el.click())
   await page.waitForFunction(()=>document.querySelector('[data-testid="xr-gallery-status"]').textContent.includes('terminata'))
   console.log('PASS: WebXR emulata avviata, grilletto sul pannello Avanti, cambio stazione e ritorno alla galleria.')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
