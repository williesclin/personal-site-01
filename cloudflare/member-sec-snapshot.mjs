export const SEC_MEMBER_AGENT='QuantPath Labs official filings contact@quantpathlabs.com';
export const SEC_SNAPSHOT_PREFERRED=24*60*60*1000;
const maxAge=7*SEC_SNAPSHOT_PREFERRED;

export function secSnapshotAge(snapshot, now) {
 const retrieved=snapshot?.retrievedAt;
 if (snapshot?.schemaVersion!==1 || typeof retrieved!=='string') return null;
 const timestamp=Date.parse(retrieved);
 if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString()!==retrieved) return null;
 const age=now-timestamp;
 return age>=0&&age<=maxAge?age:null;
}
