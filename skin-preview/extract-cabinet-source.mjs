import {readFile,writeFile} from 'node:fs/promises';

// Derive game cabinet artwork directly from the user-approved, standalone
// preview. No browser DOM, preview controls or illustrated sample artifacts run.
export async function extractCabinetSource(){
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  const start=html.indexOf('    const THEMES = ['),end=html.indexOf('    function room(theme, prefix) {');
  if(start<0||end<start)throw new Error('Approved cabinet generator boundary missing');
  const source=html.slice(start,end)
    .replace('THEMES.indexOf(theme)', 'THEMES.findIndex(t=>t.key===theme.key)')
    .replace(/    const state = \{theme: 'pottery', compare: false, compareBuilt: false\};\n/,'')
    .replace(/    const \$ = id => document.getElementById\(id\);\n/,'');
  const generated=`// Generated from skin-preview/index.html by extract-cabinet-source.mjs.\n${source}
export {THEMES};
export function cabinetSVG(key,{label,prefix='cabinet',artifacts=false}={}){
  const original=THEMES.find(t=>t.key===key);
  if(!original)return null;
  const theme=label?{...original,name:label}:original;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" role="img" aria-label="'+esc(original.name+'藏品柜')+'"><style>.scene-text{font-family:Kaiti SC,STKaiti,KaiTi,serif}</style>'+defs(theme,prefix)+cabinet(theme,prefix,artifacts)+'</svg>';
}
export function cabinetDoorsSVG(key='legacy',prefix='doors'){
  const theme=THEMES.find(t=>t.key===key)||THEMES[5];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 340">'+defs(theme,prefix)+
    '<rect x="2" y="2" width="166" height="336" rx="7" fill="'+theme.frame+'" stroke="'+theme.edge+'" stroke-width="4"/>'+
    '<rect x="12" y="15" width="146" height="310" rx="4" fill="'+theme.back+'" stroke="'+theme.light+'" stroke-width="2"/>'+
    group(85,160,1.6,motif(theme))+
    band(theme,20,48,130,0)+band(theme,20,290,130,1)+
    '<circle cx="151" cy="185" r="6" fill="none" stroke="'+theme.light+'" stroke-width="3"/></svg>';
}
`;
  await writeFile(new URL('../collection-demo/src/cabinet-skins.mjs',import.meta.url),generated);
}
if(process.argv[1]===new URL(import.meta.url).pathname)await extractCabinetSource();
