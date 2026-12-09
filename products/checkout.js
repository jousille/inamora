(() => {
'use strict';
const form=document.getElementById('checkout-form');
form.addEventListener('submit',e=>e.preventDefault());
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
 status.textContent='Продажи пока не открыты.';
}catch(_){status.textContent='Не удалось загрузить предложение. Попробуйте позже.';}
finally{clearTimeout(timer);}
})();
})();
