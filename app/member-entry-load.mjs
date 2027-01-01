// A tab opened before a deployment can still point at a retired lazy chunk.
// Never persist the route, user identity or error details in the retry guard.
const key='qpl-member-entry-retry';
export async function loadMemberEntry(load,browser){
 try{
  const module=await load();
  try{browser.sessionStorage.removeItem(key)}catch{}
  return module;
 }catch(error){
  const unavailable=/dynamically imported module|loading chunk|module script|preload css|importing a module script/i.test(error?.message||'');
  if(unavailable&&browser.navigator.onLine){
   try{
    const storage=browser.sessionStorage;
    if(!storage.getItem(key)){
     storage.setItem(key,'1');
     if(storage.getItem(key)==='1')browser.location.reload();
    }
   }catch{}
  }
  return null;
 }
}
