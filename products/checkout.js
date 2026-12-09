(() => {
'use strict';
const form=document.getElementById('checkout-form');
const button=form.querySelector('button[type=submit]');
const email=document.getElementById('checkout-email');
let selected=null,busy=false,enabled=false;
const api='https://license.inamora.ru/api/';
const storageKey='inamora.checkout.'+new URLSearchParams(location.search).get('offer');
async function attemptKey(address,price){
 const bytes=new TextEncoder().encode(JSON.stringify([address.trim().toLowerCase(),price]));
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch(_){}
 if(saved&&saved.fingerprint===fingerprint&&/^[a-f0-9]{64}$/.test(saved.key))return saved.key;
 const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 sessionStorage.setItem(storageKey,JSON.stringify({fingerprint,key}));
 return key;
}
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(busy||!enabled||!selected||!form.reportValidity())return;
 busy=true;button.disabled=true;email.readOnly=true;
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const address=email.value.trim();
  const key=await attemptKey(address,selected.price_minor);
  const response=await fetch(api+'orders',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:address,offer:selected.slug,expected_price_minor:selected.price_minor,request_key:key}),signal:controller.signal});
  const data=await response.json();
  if(response.ok&&/^[a-f0-9]{32}$/.test(data.order_id)&&data.total_minor===selected.price_minor&&data.currency==='RUB'){
   status.textContent='Заказ № '+data.order_id+' создан. Оплата пока не подключена.';
   enabled=false;button.textContent='Заказ создан';return;
  }
  if(data.error==='price_changed'){status.textContent='Стоимость изменилась. Обновите страницу и проверьте цену.';enabled=false;}
  else if(data.error==='checkout_disabled'){status.textContent='Продажи пока не открыты.';enabled=false;}
  else if(data.error==='rate_limited')status.textContent='Слишком много запросов. Повторите позже.';
  else if(data.error==='request_conflict'){status.textContent='Данные попытки не совпадают. Обратитесь в поддержку.';enabled=false;}
  else status.textContent='Не удалось оформить заказ. Проверьте данные и повторите попытку.';
 }catch(_){status.textContent='Не удалось подтвердить создание заказа. Повторите попытку с той же почтой.';}
 finally{clearTimeout(timer);busy=false;button.disabled=!enabled;email.readOnly=!enabled;}
});
const status=document.getElementById('checkout-status');
const slug=new URLSearchParams(location.search).get('offer');
if(!slug||!/^[a-z0-9_-]{2,64}$/.test(slug)){status.textContent='Выберите предложение в каталоге.';return;}
const controller=new AbortController();
const timer=setTimeout(()=>controller.abort(),8000);
(async()=>{
try{
 const response=await fetch('https://license.inamora.ru/api/catalog',{credentials:'omit',cache:'no-store',signal:controller.signal});
 if(!response.ok)throw Error('catalog');
 const data=await response.json();
 if(!Array.isArray(data.offers))throw Error('catalog');
 const offer=data.offers.find(o=>o&&o.slug===slug);
 if(!offer){status.textContent='Предложение сейчас недоступно.';return;}
 if(offer.currency!=='RUB'||typeof offer.price_minor!=='string'||!/^[0-9]{1,10}$/.test(offer.price_minor)||Number(offer.price_minor)<=0||typeof offer.name!=='string'||!Array.isArray(offer.items)||!offer.items.length||!offer.items.every(i=>i&&typeof i.name==='string'&&Number.isInteger(i.duration_months)&&i.duration_months>0))throw Error('invalid offer');
 document.getElementById('checkout-name').textContent=offer.name;
 const list=document.getElementById('checkout-items');
 for(const item of offer.items){const li=document.createElement('li');li.textContent=item.name+' · '+item.duration_months+' мес.';list.append(li);}
 document.getElementById('checkout-total').textContent='Итого: '+new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(Number(offer.price_minor)/100);
 selected=offer;
 enabled=data.checkout_enabled===true;
 button.disabled=!enabled;
 button.textContent=enabled?'Оформить заказ':'Оплата пока недоступна';
 status.textContent=enabled?'Проверьте данные заказа.':'Продажи пока не открыты.';
}catch(_){status.textContent='Не удалось загрузить предложение. Попробуйте позже.';}
finally{clearTimeout(timer);}
})();
})();
