// Difference images contain opaque modulo-256 RGB, so Canvas premultiplication
// cannot change their bytes. Base alpha is retained verbatim.
export function createImageLoader({readImage,createCanvas,aliases={},recipes={},maxEntries=32}){
  if(!Number.isInteger(maxEntries)||maxEntries<1)throw new RangeError('Image cache size must be a positive integer');
  const cache=new Map(),raw=new Map();
  const canonical=path=>aliases[path]||path;
  const settled=new Set();
  function trim(){
    while(settled.size>maxEntries){
      const path=settled.values().next().value;settled.delete(path);cache.delete(path);raw.delete(path);
    }
  }
  const read=path=>{
    path=canonical(path);
    if(!raw.has(path)){
      const pending=Promise.resolve().then(()=>readImage(path));
      raw.set(path,pending);pending.catch(()=>raw.delete(path));
    }
    return raw.get(path);
  };
  function load(path){
    path=canonical(path);
    if(cache.has(path)){
      if(settled.delete(path))settled.add(path);
      return cache.get(path);
    }
    const recipe=recipes[path];
    const pending=recipe?Promise.all([load(recipe.base),read(recipe.delta)]).then(([base,delta])=>{
      if(base.width!==delta.width||base.height!==delta.height)throw new Error('Image difference dimensions mismatch: '+path);
      const canvas=createCanvas();canvas.width=base.width;canvas.height=base.height;
      const c=canvas.getContext('2d');
      c.drawImage(base,0,0);
      const result=c.getImageData(0,0,canvas.width,canvas.height);
      c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(delta,0,0);
      const diff=c.getImageData(0,0,canvas.width,canvas.height);
      for(let i=0;i<result.data.length;i+=4)for(let n=0;n<3;n++)result.data[i+n]=(result.data[i+n]+diff.data[i+n])&255;
      c.putImageData(result,0,0);
      raw.delete(canonical(recipe.delta));
      return canvas;
    }):read(path);
    cache.set(path,pending);
    pending.then(()=>{settled.add(path);trim();},()=>{cache.delete(path);settled.delete(path);raw.delete(path);});
    return pending;
  }
  load.inspect=()=>({cached:cache.size,decodedRaw:raw.size,settled:settled.size,maxEntries});
  return load;
}
