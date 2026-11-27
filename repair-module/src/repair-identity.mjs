export function repairIdentity(step,item,grade){
  const revealed=['fill','scrape','polish','finished'].includes(step);
  const gradeRevealed=['assemble','fill','scrape','polish','finished'].includes(step);
  return {revealed,gradeRevealed,title:revealed?item?.name||'修复器物':'未知器物',
    quality:gradeRevealed?['普品','佳品','珍品','名品','传世品'][grade-1]||'品质待鉴定':'洗净后揭晓品级'};
}
