import './edition-comparison.css';

const captions:Record<string,{table:string;label:string;value:string}> = {
 'zh-hant':{table:'查看數據表',label:'比較項目',value:'數值'},
 en:{table:'View data table',label:'Comparison',value:'Value'},
 ja:{table:'数値表を見る',label:'比較項目',value:'数値'},
 ko:{table:'데이터 표 보기',label:'비교 항목',value:'수치'},
 es:{table:'Ver tabla de datos',label:'Comparación',value:'Valor'},
};

export function EditionComparison({comparison,values,locale}:{
 comparison:unknown;values:unknown;locale:string;
}) {
 if(!comparison||typeof comparison!=='object'||!Array.isArray(values)||values.length<2||values.length>4||
  !values.every(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0)) return null;
 const {title,unit,caption,labels}=comparison as Record<string,unknown>;
 if(typeof title!=='string'||typeof unit!=='string'||typeof caption!=='string'||!Array.isArray(labels)||
  labels.length!==values.length||!labels.every(label=>typeof label==='string'&&label.trim()))return null;

 const language=Object.hasOwn(captions,locale)?locale:'en';
 const words=captions[language];
 const format=new Intl.NumberFormat(language,{maximumFractionDigits:6});
 const max=Math.max(1e-6,...values);
 const points=values.map((value,index)=>({label:labels[index],value}));
 return <figure className="edition-comparison">
  <figcaption><strong>{title}</strong><p>{caption}</p></figcaption>
  <ul className="edition-comparison-series" aria-hidden="true">
   {points.map(({label,value},index)=><li key={index}>
    <span>{label}</span><strong>{format.format(value)} {unit}</strong>
    <span className="edition-comparison-track"><span style={{width:(100*value/max)+'%'}}/></span>
   </li>)}
  </ul>
  <details>
   <summary>{words.table}</summary>
   <table>
    <thead><tr><th scope="col">{words.label}</th><th scope="col">{words.value} ({unit})</th></tr></thead>
    <tbody>{points.map(({label,value},index)=><tr key={index}>
     <th scope="row">{label}</th><td>{format.format(value)}</td>
    </tr>)}</tbody>
   </table>
  </details>
 </figure>;
}
