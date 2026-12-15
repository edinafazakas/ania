(function(){
// On refresh (F5 / reload): always start at the top of the page,
// instead of the browser jumping back to where you were (or to a #section in the address)
if('scrollRestoration' in history) history.scrollRestoration='manual';
const navType=(performance.getEntriesByType('navigation')[0]||{}).type;
if(navType==='reload'){
  if(location.hash) history.replaceState(null,'',location.pathname+location.search);   // drop #programare etc.
  const toTop=()=>scrollTo({top:0,behavior:'instant'});
  toTop(); addEventListener('load',toTop);
}
const g=document.querySelector('#colectie .grid');
if(g){
  const t=document.createElement('div');t.className='ctabs reveal';t.setAttribute('role','tablist');
  t.innerHTML='<button class="on" role="tab" aria-selected="true">ANIA Bridal ’27</button>';
  g.before(t);
  const o=new IntersectionObserver(e=>{if(e[0].isIntersecting){t.classList.add('in');o.disconnect()}},{threshold:.5});o.observe(t);
  const m=document.createElement('div');m.className='more-wrap';
  m.innerHTML='<a class="btn" href="/colectia-2027">Vezi toată colecția <span class="arr">→</span></a>';g.after(m);
  // silhouette cards on the home page open the filtered collection
  const keys={'Sirenă':'sirena','Coloană':'coloana','Ball gown':'ball'};
  g.querySelectorAll('.card').forEach(c=>{const h=c.querySelector('h3'),k=h&&keys[h.textContent.trim()];if(!k)return;
    h.innerHTML='<a class="card-link" href="/colectia-2027?f='+k+'">'+h.textContent+'</a>';
    const mt=c.querySelector('.meta');if(mt)mt.textContent='Vezi modelele →';});
}
// Colecția dropdown: only the 2027 collection
const st=document.createElement('style');
st.textContent='.card{position:relative}.card .card-link::after{content:"";position:absolute;inset:0;z-index:3}';
document.head.appendChild(st);
const menu=document.getElementById('ddMenu');
if(menu){
  const all=menu.querySelector('a[href="/colectia-2027"]');
  if(all){const s=all.querySelector('small');if(s)s.textContent='Toate modelele';}
  menu.querySelectorAll('a').forEach(a=>{if(/#colectie$/.test(a.getAttribute('href')))a.remove()});
}
// collection page: apply ?f= from the home cards
const fb=k=>document.querySelector('.filters button[data-f="'+k+'"]');
if(document.querySelector('.filters')){
  const pf=new URLSearchParams(location.search).get('f');if(pf&&fb(pf)&&!fb(pf).hidden)fb(pf).click();   // skip filters that have no dresses yet
}
// dropdown: hover on desktop, tap on touch/mobile
const dd=document.getElementById('dd');
if(dd){
  const b=dd.querySelector('.dd-btn');
  const set=v=>{dd.classList.toggle('open',v);b.setAttribute('aria-expanded',v)};
  b.addEventListener('click',e=>{e.stopPropagation();set(!dd.classList.contains('open'))});
  document.addEventListener('click',e=>{if(!dd.contains(e.target))set(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){set(false);b.focus()}});
  dd.querySelectorAll('.dd-menu a').forEach(a=>a.addEventListener('click',()=>{set(false);document.body.classList.remove('menu-open')}));
}
// mobile call / booking bar
const mb=document.getElementById('mbar');
if(mb){const f=()=>mb.classList.toggle('on',scrollY>innerHeight*.7);addEventListener('scroll',f,{passive:true});f();}
const y=document.getElementById('yr');if(y)y.textContent=new Date().getFullYear();
})();
