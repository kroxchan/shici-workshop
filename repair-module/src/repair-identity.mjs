export function repairIdentity(step,item,grade){
  const revealed=['fill','scrape','polish','finished'].includes(step);
  return {revealed,title:revealed?item?.name||'修复器物':'未知器物',
    quality:revealed?['普品','佳品','珍品','名品','传世品'][grade-1]||'品质待鉴定':'拼合后揭晓名称与品质'};
}
