import {ALBUM_KEY,parseCloudSummary} from '../summary.mjs';
import {createAlbumRenderer} from './renderer.mjs';

const text=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,32):'好友';
const avatar=value=>typeof value==='string'&&/^https:\/\//.test(value)&&value.length<=2048?value:'';
export function createOpenDataAlbum(wx,render,catalog,{timeoutMs=8000}={}){
  let friends=[],generation=0,selected=null,hidden=false;
  function unavailable(){
    friends=[];selected=null;render({status:'unavailable'});
  }
  async function reload(){
    const ticket=++generation;
    friends=[];selected=null;render({status:'loading'});
    const result=await new Promise(resolve=>{
      if(typeof wx?.getFriendCloudStorage!=='function'){resolve(null);return;}
      let done=false;
      const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};
      const timer=setTimeout(()=>finish(null),timeoutMs);
      try{wx.getFriendCloudStorage({keyList:[ALBUM_KEY],success:r=>finish(r),fail:()=>finish(null)});}
      catch{finish(null);}
    });
    if(ticket!==generation||hidden)return;
    if(!Array.isArray(result?.data)){unavailable();return;}
    friends=result.data.slice(0,128).filter(r=>r&&typeof r==='object').map(r=>{
      const fields=Array.isArray(r.KVDataList)?r.KVDataList.filter(p=>p?.key===ALBUM_KEY):[];
      return {name:text(r.nickname),avatar:avatar(r.avatarUrl),
        summary:fields.length===1?parseCloudSummary(fields[0].value,catalog):null};
    });
    // Frames contain only allowlisted public data; openid is discarded.
    render({status:'list',friends:friends.map(({name,avatar})=>({name,avatar}))});
  }
  function open(index){
    if(!Number.isInteger(index)||index<0||index>=friends.length){
      render({status:'unavailable'});return;
    }
    selected=index;
    const friend=friends[index];
    render(friend.summary?{status:'album',name:friend.name,avatar:friend.avatar,summary:friend.summary}:
      {status:'private',name:friend.name,avatar:friend.avatar});
  }
  return {
    async handle(message){
      switch(message?.type){
        case 'album-list':hidden=false;selected=null;return reload();
        case 'album-refresh':if(!hidden)return reload();break;
        case 'album-open':if(!hidden)open(message.index);break;
        case 'album-unavailable':generation++;unavailable();break;
        case 'album-hide':hidden=true;generation++;friends=[];selected=null;render({status:'hidden'});break;
      }
    }
  };
}
export function startOpenDataAlbum(wx,canvas,catalog,portraits={}){
  let app;
  const renderer=createAlbumRenderer(wx,canvas,catalog,portraits,message=>void app.handle(message));
  app=createOpenDataAlbum(wx,renderer.render,catalog);
  wx.onMessage(message=>{
    if(message?.type==='album-touch')renderer.touch(message);
    else void app.handle(message);
  });
  return app;
}
