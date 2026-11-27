const DEMO_FRIENDS = Object.freeze([
  {id: 'demo-1', name: '青竹', amount: 1280, mark: '竹', tone: 'bamboo'},
  {id: 'demo-2', name: '听雨', amount: 980, mark: '雨', tone: 'blue'},
  {id: 'demo-3', name: '小满', amount: 620, mark: '满', tone: 'ochre'},
  {id: 'demo-4', name: '南枝', amount: 260, mark: '枝', tone: 'rose'},
  {id: 'demo-5', name: '云舟', amount: 80, mark: '舟', tone: 'blue'},
]);

export const FRIEND_BOOK = Object.freeze({x: 316, y: 407, w: 70, h: 50, rotation: 16});

export function demoRanking(records = []) {
  const seen = new Set();
  let amount = 0;
  for (const r of Array.isArray(records) ? records : []) {
    if (!r || r.sold !== true || typeof r.batchId !== 'string' || !r.batchId ||
      !Number.isSafeInteger(r.price) || r.price < 0 || r.price > 999999 || seen.has(r.batchId)) continue;
    seen.add(r.batchId);
    amount += r.price;
  }
  const entries = [...DEMO_FRIENDS.map(r => ({...r})), {id: 'self', name: '我', amount, mark: '我', tone: 'bamboo'}]
    .sort((a, b) => b.amount - a.amount);
  let previous = -1, rank = 0;
  entries.forEach((r, i) => {
    if (r.amount !== previous) rank = i + 1;
    r.rank = rank;
    previous = r.amount;
  });
  return {rows: entries.slice(0, 5), self: entries.find(r => r.id === 'self')};
}
