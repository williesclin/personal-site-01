const scopes = {
 'official-news': {
  token: 'QPL_OFFICIAL_NEWS_COLLECTOR_TOKEN',
  legacy: ['OFFICIAL_NEWS_COLLECTION_DB_KEY','PORTFOLIO_COLLECTION_DB_KEY'],
  operations: new Set([
   'collect_official_company_news_shard','collect_twse_etf_announcements',
   'read_official_news_daily_checks','read_official_news_collection_receipt',
   'official_company_news_admin_metrics',
  ]),
 },
 'shared-valuation': {
  token: 'QPL_SHARED_VALUATION_COLLECTOR_TOKEN',
  legacy: ['PORTFOLIO_COLLECTION_DB_KEY'],
  operations: new Set(['portfolio_valuation_scope','portfolio_valuation_collect','portfolio_valuation_readback']),
 },
};

function collectorAccess(env,scope) {
 const policy = Object.hasOwn(scopes,scope) ? scopes[scope] : null;
 if (!policy || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL??'')) return null;
 const token = env[policy.token];
 if (token !== undefined) {
  return /^[a-f0-9]{64}$/.test(token) && env.SUPABASE_ANON_KEY
   ? {policy,key:env.SUPABASE_ANON_KEY,token} : null;
 }
 const key = policy.legacy.map(name=>env[name]).find(Boolean);
 return key ? {policy,key,token:null} : null;
}

export function hasCollectorAccess(env,scope) {
 return Boolean(collectorAccess(env,scope));
}

export function collectionDatabase(env,scope,fetcher=fetch) {
 const access = collectorAccess(env,scope);
 if (!access) return null;
 return async (operation,args) => {
  if (!access.policy.operations.has(operation)) throw Error('database-rpc-unavailable');
  const {key,token} = access;
  const headers = {apikey:key,'Content-Type':'application/json'};
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) headers.Authorization='Bearer '+key;
  if (token) headers['X-QPL-Collection-Token']=token;
  const procedure=token?'qpl_collection_rpc':operation;
  const payload=token?{p_operation:operation,p_arguments:args}:args;
  const response=await fetcher(`${env.SUPABASE_URL}/rest/v1/rpc/${procedure}`,{
   method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(25_000),redirect:'error',
  });
  if (response.status===401 || response.status===403) throw Error('collector-authorization-failed');
  if (response.status===404 && (await response.json().catch(()=>null))?.code==='PGRST202') throw Error('database-rpc-unavailable');
  if (!response.ok) throw Error('database-http');
  return response.json();
 };
}
