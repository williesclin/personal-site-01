import {TaskNav} from './task-nav';
import {workspaceHref} from './workspace-locale.mjs';
import {FollowedNewsList,useNewsFollows} from './public-engagement';
import {MemberNewsFeed} from './member-news-feed';
import {translate} from './world-listings.mjs';

export function VisitorFollows({locale}:{locale:string}){
 const t=(...labels:string[])=>translate(locale,...labels);
 const {mode,symbols}=useNewsFollows();
 return <div className="public-site">
  <header className="qp-follow-heading"><a href={'/'+locale+'/'}>QuantPath Labs</a></header>
  <TaskNav locale={locale} page="watchlist"/>
  <main className="qp-visitor">
   <h1>{t('Watchlist','我的自選','お気に入り','관심 종목','Seguimiento')}</h1>
   {mode==='account'?<button className="btn" onClick={()=>location.reload()}>{t('Open account','進入帳號','アカウントを開く','계정 열기','Abrir cuenta')}</button>:<>
    <h2>{locale==='zh-hant'?'追蹤動態':'Followed news'}</h2>
    <p>{locale==='zh-hant'?'本機追蹤只保存在此瀏覽器，取消只會移除本機追蹤。':'Follows on this browser only. Removing one affects only this browser.'}</p>
    <FollowedNewsList locale={locale}/>
    {mode==='device'&&!symbols.length&&<a className="btn" href={'/'+locale+'/research/#instrument-directory'}>{t('Find stocks and ETFs','尋找股票與 ETF','銘柄を探す','종목 검색','Buscar valores')}</a>}
    <aside><p>{t('Sign in to merge browser follows. The research watchlist requires Research or Pro.','登入後可選擇將追蹤合併至帳號，跨裝置查看。研究清單需有效 Research 或 Pro。持倉獨立管理。','ログイン後に統合できます。調査リストには Research または Pro が必要です。','로그인 후 병합 가능. 리서치 목록은 Research 또는 Pro가 필요합니다.','Inicia sesión para combinar los seguidos. La lista de análisis requiere Research o Pro.')}</p>
     <a href={workspaceHref(locale,'login',new URLSearchParams({workspace:'watchlist'}))}>{t('Sign in','登入帳號','ログイン','로그인','Acceder')} →</a></aside>
    {mode==='device'&&symbols.length>0&&<MemberNewsFeed locale={locale} scope="following"/>}
   </>}
  </main>
 </div>;
}
