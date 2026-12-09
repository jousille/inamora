const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync('products/catalog.js','utf8');
async function run(offers,fail=false){
 const nodes=['planner-energy','bureau','beauty'].map(p=>({dataset:{commerceProduct:p},textContent:''}));
 vm.runInNewContext(code,{document:{querySelectorAll:()=>nodes},fetch:async()=>{if(fail)throw Error('offline');return {ok:true,json:async()=>({offers})}},Intl,AbortController,setTimeout,clearTimeout});
 await new Promise(resolve=>setImmediate(resolve));
 return nodes.map(n=>n.textContent);
}
const offer=(product,price)=>({currency:'RUB',price_minor:price,items:[{product}]});
test('exact price and unpublished products',async()=>{const a=await run([offer('planner-energy','99050')]);assert.match(a[0],/990,50/);assert.equal(a[1],'Готовится к запуску');assert.equal(a[2],a[1]);});
test('multiple prices use minimum',async()=>{const a=await run([offer('bureau','100000'),offer('bureau','50000')]);assert.match(a[1],/^От 500/);});
test('bundle and malformed price ignored',async()=>{const a=await run([{...offer('beauty','100'),items:[{product:'beauty'},{product:'bureau'}]},offer('beauty','bad')]);assert.equal(a[2],'Готовится к запуску');});
test('network failure safe state',async()=>{assert.deepEqual(await run([],true),Array(3).fill('Стоимость временно недоступна'));});
test('malformed response safe state',async()=>{assert.deepEqual(await run(null),Array(3).fill('Стоимость временно недоступна'));});
