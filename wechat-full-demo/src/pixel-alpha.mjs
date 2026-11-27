const linear=Float64Array.from({length:256},(_,i)=>{
  const s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
// The sRGB render target stores associated linear light after coverage/blending.
// ImageData expects straight sRGB; undo coverage before Canvas applies alpha.
export function unassociateSRGBA(bytes){
  for(let i=0;i<bytes.length;i+=4){
    const alpha=bytes[i+3];if(!alpha||alpha===255)continue;
    for(let channel=0;channel<3;channel++){
      const value=Math.min(1,linear[bytes[i+channel]]*255/alpha);
      bytes[i+channel]=Math.round(255*(value<=.0031308?12.92*value:1.055*value**(1/2.4)-.055));
    }
  }
  return bytes;
}
