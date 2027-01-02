import {readResearchReportFilters,researchReportQuery} from './report-filters.js';

// The standalone valuation articles do not load the React app.
const query=researchReportQuery(readResearchReportFilters(location.search));
const back=document.querySelector('a.edition-back');
const extra=document.getElementById('report-supplement')?.content;
if(extra&&back){
 const article=back.closest('article');
 const all=extra.querySelector('.edition-back-all'),badge=extra.querySelector('.report-example');
 const panel=extra.querySelector('.case-panel'),heading=article?.querySelector('h1');
 if(all)back.after('　',all);
 if(badge)article?.querySelector('.edition-meta')?.prepend(badge);
 heading?.setAttribute('aria-current','page');
 if(panel)heading?.after(panel);
 for(const figure of article?.querySelectorAll('.edition-chart')??[]){
  const points=Array.from(figure.querySelectorAll('tbody tr'),row=>
   [row.querySelector('th[scope=row]'),row.querySelector('td')].map(cell=>cell?.textContent.trim()).join(' ').trim()).filter(Boolean);
  if(!points.length)continue;
  const text=document.createElement('span');
  text.className='qp-chart-text';
  text.textContent=points.join(' · ');
  figure.querySelector('figcaption')?.append(text);
 }
}
if(query&&back){
 const id=location.pathname.split('/').filter(Boolean).at(-1);
 back.search=query;
 for(const link of document.querySelectorAll('a[data-return]')){
  link.search=query;
  link.hash='report-'+id;
 }
 back.hash='report-'+id;
 for(const link of document.querySelectorAll('a[hreflang]')){
  if(link.origin===location.origin&&link.pathname.endsWith('/reports/'+id+'/'))link.search=query;
 }
}

const large=document.getElementById('larger');
if(large){
 try{large.checked=localStorage.getItem('qpl-report-large-text')==='1'}catch{}
 large.addEventListener('change',()=>{
  try{localStorage.setItem('qpl-report-large-text',large.checked?'1':'0')}catch{}
 });
}
const languages=document.querySelector('.public-language-menu');
languages?.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||!languages.open)return;
 event.preventDefault();
 languages.open=false;
 languages.querySelector('summary').focus();
});
document.addEventListener('pointerdown',event=>{
 if(languages?.open&&!languages.contains(event.target))languages.open=false;
});
