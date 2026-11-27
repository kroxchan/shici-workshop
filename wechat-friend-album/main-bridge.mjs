import {ALBUM_KEY,validateSummary,cloudPairBytes} from './summary.mjs';

// Main-domain writes only. Friend data never crosses back from the open domain.
export function createAlbumBridge(wx,catalog,{timeoutMs=8000}={}){
  let queue=Promise.resolve();
  function post(message){
    try{wx?.getOpenDataContext?.().postMessage(message);return true;}catch{return false;}
  }
  function write(method,args){
    return new Promise(resolve=>{
      if(typeof wx?.[method]!=='function'){resolve({ok:false,reason:'unavailable'});return;}
      let done=false;
      const finish=result=>{if(done)return;done=true;clearTimeout(timer);resolve(result);};
      const timer=setTimeout(()=>finish({ok:false,reason:'timeout'}),timeoutMs);
      try{wx[method]({...args,success:()=>finish({ok:true}),fail:()=>finish({ok:false,reason:'privacy-or-network'})});}
      catch{finish({ok:false,reason:'unavailable'});}
    });
  }
  return {
    sync(summary){
      const safe=summary===null?null:validateSummary(summary,catalog);
      if(summary!==null&&!safe)return Promise.resolve({ok:false,reason:'invalid-summary'});
      const value=safe?JSON.stringify(safe):null;
      if(value!==null&&cloudPairBytes(ALBUM_KEY,value)>1024)return Promise.resolve({ok:false,reason:'too-large'});
      // A close queued during an upload must remove the field after that upload.
      const next=queue.then(async()=>{
        const result=value===null?await write('removeUserCloudStorage',{keyList:[ALBUM_KEY]}):
          await write('setUserCloudStorage',{KVDataList:[{key:ALBUM_KEY,value}]});
        post({type:result.ok?'album-refresh':'album-unavailable'});
        return result;
      });
      queue=next.catch(()=>({ok:false,reason:'unavailable'}));
      return next;
    },
    show(){return post({type:'album-list'});},
    hide(){return post({type:'album-hide'});},
    // Blit the sharedCanvas in the host's existing draw loop, not friend records.
    draw(ctx,{x=0,y=0,width,height}={}){
      try{
        const canvas=wx?.getOpenDataContext?.().canvas;
        if(!canvas)return false;
        ctx.drawImage(canvas,x,y,width||canvas.width,height||canvas.height);return true;
      }catch{return false;}
    }
  };
}
