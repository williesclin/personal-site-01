import {useEffect,useState} from 'react';

const key='qpl-report-large-text';

// Keep existing report preferences when moving between articles and reports.
export function useReadingSize(){
 const [large,setLarge]=useState(false);
 useEffect(()=>{
  const read=()=>{try{setLarge(localStorage.getItem(key)==='1');}catch{/* Local storage is optional. */}};
  read();
  window.addEventListener('storage',read);
  return ()=>window.removeEventListener('storage',read);
 },[]);
 function toggleSize(){
  setLarge(!large);
  try{localStorage.setItem(key,large?'0':'1');}catch{/* Keep this page's setting. */}
 }
 return {large,toggleSize};
}

const labels:Record<string,string>={
 en:'Larger text','zh-hant':'放大文字',ja:'文字を拡大',ko:'글자 확대',es:'Letra grande',
};
export function ReadingSizeButton({locale,large,toggleSize}:{locale:string;large:boolean;toggleSize:()=>void}){
 return <button type="button" className="btn reading-size" aria-pressed={large} onClick={toggleSize}>
  {labels[locale]??labels.en}
 </button>;
}
