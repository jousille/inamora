const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true});
try{
const page=await browser.newPage({viewport:{width:390,height:844}});
let enabled=false,fail=false,changed=false,legalChanged=false,legalFail=false,revision=1,requests=[];
await page.route('https://license.inamora.ru/api/**',async route=>{
if(route.request().url().endsWith('/catalog'))return route.fulfill({json:{checkout_enabled:enabled,legal_documents:['consent','offer','privacy','refunds'].map((document_type,i)=>({document_type,id:String(i+1+(revision-1)*4),version:revision+'.0',body_sha256:'a'.repeat(64)})),offers:[{slug:'test-offer',name:'Test product',currency:'RUB',price_minor:'99050',items:[{name:'Test product',duration_months:12}]}]}});
if(new URL(route.request().url()).pathname==='/api/legal'){
 const id=new URL(route.request().url()).searchParams.get('id');
 return route.fulfill({status:legalFail?503:200,json:{id,body:'Test legal document '+id,body_sha256:'a'.repeat(64)}});
}
requests.push(route.request().postDataJSON());
if(legalChanged)return route.fulfill({status:409,json:{error:'legal_documents_changed'}});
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
changed=false;await page.reload();await waitText('Проверьте данные');
const docs=page.locator('#legal-links details');
assert.equal(await docs.count(),4);
for(let i=0;i<4;i++){
 await docs.nth(i).locator('summary').click();
 await docs.nth(i).locator('p').filter({hasText:'Test legal document'}).waitFor();
}
console.log('PASS: all four legal documents can be opened');
await accept();await page.locator('#checkout-email').fill('legal@example.test');legalChanged=true;
await button.click();await waitText('Условия покупки изменились');
assert(await button.isDisabled());assert(!(await page.locator('#legal-offer').isChecked()));assert(!(await page.locator('#legal-consent').isChecked()));
console.log('PASS: changed legal documents reset both consents');
const oldRequest=requests.at(-1);
revision=2;legalChanged=false;await page.reload();await waitText('Проверьте данные');
assert(await button.isDisabled());assert.match(await docs.first().locator('summary').innerText(),/2\.0/);
await accept();await page.locator('#checkout-email').fill('legal@example.test');await button.click();await waitText('Заказ №');
assert.notEqual(requests.at(-1).request_key,oldRequest.request_key);
assert.notDeepEqual(requests.at(-1).legal.versions,oldRequest.legal.versions);
console.log('PASS: new legal version requires fresh consent and request key');
await page.reload();await waitText('Проверьте данные');await accept();legalFail=true;
await docs.first().locator('summary').click();await docs.first().locator('p').filter({hasText:'Не удалось загрузить документ'}).waitFor();assert(await button.isDisabled());
console.log('PASS: document loading failure blocks checkout');
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('PASS: mobile viewport no horizontal overflow');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
