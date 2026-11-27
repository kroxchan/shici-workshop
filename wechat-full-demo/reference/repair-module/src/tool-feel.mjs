export const glaze={roughness:.78,clearcoat:.44,clearcoatRoughness:.4,envMapIntensity:.25};
export function toolFeel(kind,speed,work,dx=0,equipped=''){
  const power=Math.min(900,Math.max(0,Number.isFinite(speed)?speed:0))/900,moving=speed>8;
  const result={gain:0,frequency:450,pulse:0,interval:200,lean:22,press:1,power};
  if(!moving)return result;
  if(equipped==='watergun')return {...result,frequency:1700,gain:work?.022:0,pulse:work?4:0,interval:180,lean:8-Math.sign(dx)*power*4,press:1};
  if(equipped==='gluepen')return {...result,frequency:380+power*250,gain:work?.009:0,pulse:work?2:0,interval:300,lean:20-Math.sign(dx)*power*14,press:1-power*.12};
  if(equipped==='scraper')return {...result,frequency:650+power*900,gain:work?.025+power*.022:0,pulse:work?5:0,interval:115,lean:12-Math.sign(dx)*(8+power*12),press:1-power*.04};
  if(equipped==='polishcloth')return {...result,frequency:210+power*310,gain:work?.005+power*.01:0,pulse:work?2:0,interval:420,lean:-8+Math.sign(dx)*power*5,press:.95-power*.16};
  if(kind==='scrape'){
    return {...result,frequency:850+power*1400,gain:work ? .022+power*.04 : 0,pulse:work?7:0,interval:150,
      lean:18-Math.sign(dx)*power*10,press:1-power*.07};
  }
  if(kind==='polish'){
    return {...result,frequency:240+power*500,gain:(.008+power*.015)*(work?1:.5),pulse:work?3:0,interval:360,
      lean:-12+Math.sign(dx)*power*7,press:.98-power*.05};
  }
  return {...result,frequency:450+power*1700,gain:(.018+power*.055)*(work?1:.5),
    pulse:work?(speed>360?9:5):0,interval:Math.max(110,230-speed*.14),lean:22-Math.sign(dx)*power*9,press:1-power*.18};
}
