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

export class CollectionDatabaseError extends Error {
 constructor(reason, operation, {status, kind, retryable = false} = {}) {
  super(reason);
  this.operation = operation;
  this.status = status;
  this.kind = kind;
  this.retryable = retryable;
 }
}

function transportKind(error) {
 if (error?.name==='TimeoutError'||error?.name==='AbortError') return 'timeout';
 const message=String(error?.message??'');
 if (/subrequests?|resource limit/i.test(message)) return 'request-limit';
 if (/illegal invocation|invalid.+(?:url|header|request)/i.test(message)) return 'invalid-request';
 if (/redirect/i.test(message)) return 'redirect';
 if (/tls|ssl|certificate/i.test(message)) return 'tls';
 if (/dns|resolve|hostname/i.test(message)) return 'dns';
 return 'network';
}

async function callCollectionDatabase(fetcher,url,headers,body,operation) {
 let response;
 try {
  response=await fetcher(url,{method:'POST',headers,body,signal:AbortSignal.timeout(25_000),redirect:'manual'});
 } catch (cause) {
  const kind=transportKind(cause);
  throw new CollectionDatabaseError('database-transport',operation,{kind,retryable:['timeout','network','dns','tls'].includes(kind)});
 }
 const {status}=response;
 if (status>=300 && status<400) throw new CollectionDatabaseError('database-redirect',operation,{status});
 if (status===401 || status===403) throw new CollectionDatabaseError('collector-authorization-failed',operation,{status});
 if (status===404 && (await response.json().catch(()=>null))?.code==='PGRST202') {
  throw new CollectionDatabaseError('database-rpc-unavailable',operation,{status});
 }
 if (!response.ok) {
  throw new CollectionDatabaseError('database-http',operation,{status,retryable:[429,502,503,504].includes(status)});
 }
 try {
  return await response.json();
 } catch {
  throw new CollectionDatabaseError('database-response',operation,{status,retryable:true});
 }
}

export function collectionDatabase(env,scope,fetcher=fetch) {
 const access = collectorAccess(env,scope);
 if (!access) return null;
 // The official collection's idempotent slot writes and reads share one extra request.
 let retryAvailable=scope==='official-news';
 return async (operation,args) => {
  if (!access.policy.operations.has(operation)) throw Error('database-rpc-unavailable');
  const {key,token} = access;
  const headers = {apikey:key,'Content-Type':'application/json'};
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) headers.Authorization='Bearer '+key;
  if (token) headers['X-QPL-Collection-Token']=token;
  const procedure=token?'qpl_collection_rpc':operation;
  const body=JSON.stringify(token?{p_operation:operation,p_arguments:args}:args);
  const url=`${env.SUPABASE_URL}/rest/v1/rpc/${procedure}`;
  try {
   return await callCollectionDatabase(fetcher,url,headers,body,operation);
  } catch (error) {
   if (!(error instanceof CollectionDatabaseError)||!error.retryable||!retryAvailable) throw error;
   retryAvailable=false;
   return callCollectionDatabase(fetcher,url,headers,body,operation);
  }
 };
}
