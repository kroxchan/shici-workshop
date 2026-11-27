export function latestCompleted(records,catalog) {
  return records.filter(r=>Number.isFinite(Date.parse(r?.completedAt))&&
    catalog.items.some(i=>i.id===r.itemId&&i.grades.includes(r.grade)))
    .sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt))[0];
}
