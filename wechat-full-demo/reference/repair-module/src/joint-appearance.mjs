export function jointAppearance({filled=false,scraped=false,distance=0,stage='fill'}={}) {
  if(!['fill','scrape'].includes(stage))return {color:[0,0,0],alpha:0,width:0};
  if(scraped)return {color:[83,112,104],alpha:distance<.012?230:0,width:2.5};
  if(filled)return {color:distance<.014?[255,220,140]:[222,117,38],alpha:distance<.055?255:0,width:11};
  return {color:[77,51,40],alpha:distance<.016?245:0,width:3};
}
