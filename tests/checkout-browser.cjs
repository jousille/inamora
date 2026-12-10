const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true});
try{
const page=await browser.newPage({viewport:{width:390,height:844}});
let enabled=false,fail=false,changed=false,requests=[];
await page.route('https://license.inamora.ru/api/**',async route=>{
if(route.request().url().endsWith('/catalog'))return route.fulfill({json:{checkout_enabled:enabled,legal_documents:['consent','offer','privacy','refunds'].map((document_type,i)=>({document_type,id:String(i+1),version:'1.0',body_sha256:'a'.repeat(64)})),offers:[{slug:'test-offer',name:'Test product',currency:'RUB',price_minor:'99050',items:[{name:'Test product',duration_months:12}]}]}});
requests.push(route.request().postDataJSON());
if(fail)return route.abort();
return route.fulfill({status:changed?409:201,json:changed?{error:'price_changed'}:{order_id:'a'.repeat(32),total_minor:'99050',currency:'RUB',status:'pending'}});
});
const url='http://127.0.0.1:8080/products/checkout.html?offer=test-offer';
const button=page.locator('#checkout-form button');
const status=page.locator('#checkout-status');
async function accept(){await page.locator('#legal-offer').check();await page.locator('#legal-consent').check();}
async function waitText(t){await status.filter({hasText:t}).waitFor();}
await page.goto(url);await waitText('Продажи пока не открыты');assert(await button.isDisabled());console.log('PASS: disabled checkout');
enabled=true;await page.reload();await waitText('Проверьте данные');assert(await button.isDisabled());await accept();assert(await button.isEnabled());assert.match(await page.locator('#checkout-total').innerText(),/990,50/);console.log('PASS: enabled checkout and price');
await accept();await page.locator('#checkout-email').fill('buyer@example.test');fail=true;await button.click();await waitText('Не удалось подтвердить');assert(await button.isEnabled());console.log('PASS: network failure allows retry');
await page.reload();await waitText('Проверьте данные');await accept();await page.locator('#checkout-email').fill('buyer@example.test');fail=false;await button.click();await waitText('Заказ №');assert.equal(requests[0].request_key,requests[1].request_key);assert.equal(requests[1].legal.offer_accepted,true);assert.equal(requests[1].legal.consent_given,true);assert.equal(Object.keys(requests[1].legal.versions).length,4);assert(await button.isDisabled());console.log('PASS: reload preserves attempt and success locks button');
await page.reload();await waitText('Проверьте данные');await accept();await page.locator('#checkout-email').fill('other@example.test');changed=true;await button.click();await waitText('Стоимость изменилась');assert(await button.isDisabled());assert.notEqual(requests[1].request_key,requests[2].request_key);console.log('PASS: changed price and changed payload');
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('PASS: mobile viewport no horizontal overflow');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
