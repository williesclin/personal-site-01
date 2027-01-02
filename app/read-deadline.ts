// Apply only to reads. A failed write must never be replayed automatically.
export function readDeadline(parent?:AbortSignal){
 const timeout=AbortSignal.timeout(12000);
 return parent?AbortSignal.any([parent,timeout]):timeout;
}
