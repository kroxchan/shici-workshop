// Difference images contain opaque modulo-256 RGB, so Canvas premultiplication
// cannot change their bytes. Base alpha is retained verbatim.
export function createImageLoader({readImage,createCanvas,aliases={},recipes={},maxEntries=32}){
  if(!Number.isInteger(maxEntries)||maxEntries<1)throw new RangeError('Image cache size must be a positive integer');
  const cache=new Map(),raw=new Map();
  const canonical=path=>aliases[path]||path;
  const releaseRaw=(path,pending)=>{
    path=canonical(path);
    if(pending&&raw.get(path)===pending)raw.delete(path);
  };
  const settled=new Set();
  function trim(){
    while(settled.size>maxEntries){
      const path=settled.values().next().value;
      releaseRaw(path,cache.get(path));settled.delete(path);cache.delete(path);
    }
  }
  const read=path=>{
    path=canonical(path);
    if(!raw.has(path)){
      const pending=Promise.resolve().then(()=>readImage(path)).then(image=>{
        if(recipes[path]?.colorTransform!=='subtract-green')return image;
        const canvas=createCanvas();canvas.width=image.width;canvas.height=image.height;
        const c=canvas.getContext('2d');c.drawImage(image,0,0);
        const result=c.getImageData(0,0,canvas.width,canvas.height);
        for(let i=0;i<result.data.length;i+=4){
          result.data[i]=(result.data[i]+result.data[i+1])&255;
          result.data[i+2]=(result.data[i+2]+result.data[i+1])&255;
        }
        c.putImageData(result,0,0);return canvas;
      });
      raw.set(path,pending);pending.catch(()=>releaseRaw(path,pending));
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
    let rgbaRaw,deltaRaw;
    const releaseRgbaRaw=()=>{
      if(rgbaRaw)for(const [index,dependency] of [recipe.delta,recipe.packedBase].entries()){
        if(dependency)releaseRaw(dependency,rgbaRaw[index]);
      }
    };
    const pending=recipe?.crop?load(recipe.base).then(base=>{
      const {x,y,width,height}=recipe.crop;
      if(x<0||y<0||x+width>base.width||y+height>base.height)throw new Error('Image crop outside base: '+path);
      const canvas=createCanvas();canvas.width=width;canvas.height=height;
      canvas.getContext('2d').drawImage(base,x,y,width,height,0,0,width,height);return canvas;
    }):recipe?.rgba?Promise.all(rgbaRaw=[read(recipe.delta),recipe.packedBase?read(recipe.packedBase):null]).then(([delta,base])=>{
      const {width,height}=recipe.rgba;
      if(delta.width!==width||delta.height!==height+Math.ceil(height/3))throw new Error('Packed RGBA dimensions mismatch: '+path);
      const canvas=createCanvas();canvas.width=width;canvas.height=delta.height;
      const c=canvas.getContext('2d');c.drawImage(delta,0,0);
      const packed=c.getImageData(0,0,width,delta.height).data;
      if(base){
        if(base.width!==delta.width||base.height!==delta.height)throw new Error('Packed RGBA base dimensions mismatch: '+path);
        c.clearRect(0,0,width,delta.height);c.drawImage(base,0,0);
        const pixels=c.getImageData(0,0,width,delta.height).data;
        for(let i=0;i<packed.length;i+=4)for(let n=0;n<3;n++)packed[i+n]=(packed[i+n]+pixels[i+n])&255;
      }
      const rgba=new Uint8ClampedArray(width*height*4);
      for(let i=0;i<width*height;i++){
        rgba[i*4]=packed[i*4];rgba[i*4+1]=packed[i*4+1];rgba[i*4+2]=packed[i*4+2];
        rgba[i*4+3]=packed[(width*height+Math.floor(i/3))*4+i%3];
      }
      canvas.height=height;
      const result=c.createImageData(width,height);result.data.set(rgba);c.putImageData(result,0,0);
      releaseRgbaRaw();return canvas;
    }):recipe?.base?Promise.all([load(recipe.base),deltaRaw=read(recipe.delta)]).then(([base,delta])=>{
      if(base.width!==delta.width||base.height!==delta.height)throw new Error('Image difference dimensions mismatch: '+path);
      const canvas=createCanvas();canvas.width=base.width;canvas.height=base.height;
      const c=canvas.getContext('2d');
      c.drawImage(base,0,0);
      const result=c.getImageData(0,0,canvas.width,canvas.height);
      c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(delta,0,0);
      const diff=c.getImageData(0,0,canvas.width,canvas.height);
      for(let i=0;i<result.data.length;i+=4)for(let n=0;n<3;n++)result.data[i+n]=(result.data[i+n]+diff.data[i+n])&255;
      c.putImageData(result,0,0);
      releaseRaw(recipe.delta,deltaRaw);
      return canvas;
    }):read(path);
    const outputRaw=raw.get(path);
    cache.set(path,pending);
    pending.then(()=>{settled.add(path);trim();},()=>{
      cache.delete(path);settled.delete(path);releaseRaw(path,outputRaw);
      releaseRgbaRaw();
    });
    return pending;
  }
  load.inspect=()=>({cached:cache.size,decodedRaw:raw.size,settled:settled.size,maxEntries});
  return load;
}
