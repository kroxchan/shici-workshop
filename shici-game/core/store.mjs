import {ITEMS, ITEM_BY_ID, MARKETS, MARKET_BY_ID, REWARDS, MONEY_CAP, MAX_POINTS,
  PROFILE_ID, DEFAULT_SALES, VALUES, ONBOARDING} from './config.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
const money = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => money(value) && value > 0;
const check = (condition, message) => { if (!condition) throw new Error(message); };
const ok = (message, extra = {}) => ({ok:true,message,...extra});
const textId = value => typeof value === 'string' && value.length > 0;
const hasItemGrade = (id, grade) => ITEM_BY_ID[id]?.grades.includes(grade);

function jsonSafe(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || seen.has(value)) return false;
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return false;
  seen.add(value);
  const valid = Object.values(value).every(v => jsonSafe(v,seen));
  seen.delete(value);
  return valid;
}
function fresh() {
  return {version:1,profileId:PROFILE_ID,wallet:0,maxWallet:0,unlocked:['M1'],
    active:null,visit:null,stock:{},records:[],claimed:[],pending:[],points:0,
    sequence:0,lossStreak:0,repeatId:null,repeatCount:0,history:[],transactions:[]};
}
function derive(d) {
  d.points = d.records.reduce((n,r)=>n+ITEM_BY_ID[r.itemId].pointsByGrade['G'+r.bestGrade],0);
  d.maxWallet = Math.max(d.maxWallet,d.wallet);
  d.unlocked = MARKETS.filter(m=>d.maxWallet>=m.threshold || d.unlocked.includes(m.id)).map(m=>m.id);
}
function validate(d) {
  check(jsonSafe(d),'存档包含不可保存的数据');
  check(d.version===1 && d.profileId===PROFILE_ID,'存档版本或经济方案不匹配');
  check(money(d.wallet) && d.wallet<=MONEY_CAP && money(d.maxWallet) &&
    d.maxWallet>=d.wallet && d.maxWallet<=MONEY_CAP,'钱包数据无效');
  check(Array.isArray(d.unlocked) && d.unlocked.includes('M1') &&
    d.unlocked.every(id=>MARKET_BY_ID[id]) && new Set(d.unlocked).size===d.unlocked.length,'市场数据无效');
  check(money(d.sequence) && money(d.lossStreak) && money(d.repeatCount) &&
    (d.repeatId===null || ITEM_BY_ID[d.repeatId]),'批次计数无效');
  check(Array.isArray(d.records) && new Set(d.records.map(r=>r.itemId)).size===d.records.length,'图鉴重复或无效');
  for (const r of d.records) {
    check(r.id===r.itemId && hasItemGrade(r.itemId,r.bestGrade) && positive(r.total) &&
      money(r.held) && money(r.sold) && r.total===r.held+r.sold,'图鉴记录无效');
  }
  const points = d.records.reduce((n,r)=>n+ITEM_BY_ID[r.itemId].pointsByGrade['G'+r.bestGrade],0);
  check(d.points===points && d.points<=MAX_POINTS,'图鉴积分无效');
  check(Array.isArray(d.claimed) && new Set(d.claimed).size===d.claimed.length &&
    d.claimed.every(id=>REWARDS.some(r=>r.id===id)),'奖励记录无效');
  check(Array.isArray(d.pending) && d.pending.every(p=>textId(p.id) && positive(p.amount)), '待结算数据无效');
  check(Array.isArray(d.history) && Array.isArray(d.transactions),'历史记录无效');
  check(new Set(d.history.map(h=>h.batchId)).size===d.history.length &&
    new Set(d.transactions.map(t=>t.id)).size===d.transactions.length,'重复事件');
  for (const h of d.history) check(textId(h.batchId) && hasItemGrade(h.itemId,h.grade) &&
    typeof h.sold==='boolean' && money(h.price),'完成历史无效');
  if (d.visit) check(textId(d.visit.visitId) && MARKET_BY_ID[d.visit.marketId] &&
    Number.isInteger(d.visit.stallIndex) && d.visit.stallIndex>=0 && d.visit.stallIndex<4 &&
    d.visit.entryPaid===true && d.visit.entryCost===MARKET_BY_ID[d.visit.marketId].entryCost &&
    typeof d.visit.entryAssigned==='boolean','访问数据无效');
  check(d.stock && !Array.isArray(d.stock) && typeof d.stock==='object','库存数据无效');
  const lotIds = new Set();
  for (const [id,stalls] of Object.entries(d.stock)) {
    check(MARKET_BY_ID[id] && Array.isArray(stalls) && stalls.length===4,'货摊数据无效');
    for (const stall of stalls) {
      check(Array.isArray(stall) && stall.length===3,'每摊必须有三包');
      for (const l of stall) {
        check(textId(l.lotId) && !lotIds.has(l.lotId) && hasItemGrade(l.itemId,l.grade) &&
          ITEM_BY_ID[l.itemId].allowedMarkets.includes(id) && money(l.seed) &&
          l.price===MARKET_BY_ID[id].price && typeof l.sold==='boolean','货包数据无效');
        lotIds.add(l.lotId);
      }
    }
  }
  if (d.active) {
    const a = d.active;
    check(textId(a.batchId) && hasItemGrade(a.itemId,a.grade) && money(a.seed) &&
      money(a.purchaseCost) && money(a.entryCost) && typeof a.free==='boolean' &&
      typeof a.completed==='boolean' && (a.repair===null || typeof a.repair==='object'),'活动批次无效');
    check(!a.free || a.purchaseCost+a.entryCost===0,'免费批次不能收费');
    check(!a.completed || d.history.some(h=>h.batchId===a.batchId && !h.sold),'完成事件缺失');
  }
}
function rewardList(d) {
  const total = d.records.reduce((n,r)=>n+r.total,0);
  const grade = Math.max(0,...d.records.map(r=>r.bestGrade));
  const ids = new Set(d.records.map(r=>r.itemId));
  return REWARDS.map(r=>{
    let eligible;
    if (r.id.startsWith('PTS')) eligible=d.points>=r.threshold;
    else if (r.kind==='total') eligible=total>=r.target;
    else if (r.kind==='unique') eligible=ids.size>=r.target;
    else if (r.kind==='grade') eligible=grade>=r.target;
    else if (r.kind==='set') eligible=r.target.every(id=>ids.has(id));
    else eligible=ids.has('C001') && ids.has('C002') && (ids.has('C003') || ids.has('C004'));
    const claimed=d.claimed.includes(r.id);
    return {...r,eligible,ready:eligible,claimed,available:eligible && !claimed};
  });
}
function settle(d) {
  for (const p of d.pending) {
    const amount=Math.min(MONEY_CAP-d.wallet,p.amount);
    d.wallet+=amount;p.amount-=amount;
  }
  d.pending=d.pending.filter(p=>p.amount>0);
}
function credit(d,amount,id,source) {
  check(money(amount),'入账金额无效');
  const paid=Math.min(MONEY_CAP-d.wallet,amount);
  d.wallet+=paid;
  if (amount>paid) d.pending.push({id,source,amount:amount-paid});
}
function fullyRepaired(snapshot,item) {
  const all=a=>Array.isArray(a)&&a.length>0&&a.every(v=>v===1);
  const nested=a=>Array.isArray(a)&&a.length===item.pieces&&a.every(all);
  return snapshot?.version===1&&snapshot.step==='finished'&&snapshot.awaitRelease===false&&
    Array.isArray(snapshot.collected)&&snapshot.collected.length===item.pieces&&snapshot.collected.every(v=>v===true)&&
    Array.isArray(snapshot.groups)&&snapshot.groups.length===item.pieces&&new Set(snapshot.groups).size===1&&
    nested(snapshot.depths)&&nested(snapshot.polished)&&all(snapshot.filled)&&all(snapshot.scraped);
}

export class GameStore {
  constructor({storage,random=Math.random,now=Date.now}={}) {
    this.storage=storage || {read:()=>null,write:()=>{}};
    check(typeof this.storage.read==='function' && typeof this.storage.write==='function','需要同步存储接口');
    check(typeof random==='function' && typeof now==='function','随机与时钟接口无效');
    this.random=random;this.now=now;this.busy=false;
    let saved=this.storage.read();
    check(!saved?.then,'存储读取必须同步');
    if (typeof saved==='string') saved=JSON.parse(saved);
    if (saved!=null) validate(saved);
    this.data=saved==null?fresh():clone(saved);
    validate(this.data);
  }
  _transaction(fn) {
    if (this.busy) return {ok:false,message:'正在保存，请稍后重试'};
    this.busy=true;
    try {
      validate(this.data);
      const d=clone(this.data);
      const result=fn(d);
      derive(d);validate(d);
      const acknowledgement=this.storage.write(clone(d));
      check(acknowledgement!==false && acknowledgement?.ok!==false,'存档写入失败');
      check(!acknowledgement?.then,'存储写入必须同步');
      this.data=d;
      return clone(result);
    } catch (error) {
      return {ok:false,message:error instanceof Error?error.message:'操作失败'};
    } finally {this.busy=false;}
  }
  _id(d,prefix) {
    check(d.sequence<Number.MAX_SAFE_INTEGER,'批次编号已达上限');
    d.sequence++;
    return prefix+'-'+d.sequence;
  }
  _random() {
    const r=this.random();
    check(Number.isFinite(r) && r>=0 && r<1,'随机数必须在 [0,1) 内');
    return r;
  }
  _seed() { return Math.floor(this._random()*4294967296); }
  _stock(d,market) {
    const candidates=g=>ITEMS.filter(i=>i.allowedMarkets.includes(market.id) && i.grades.includes(g));
    // Protection uses the actual configured total cost, including this visit's ticket.
    const floor=d.lossStreak>=2?Math.max(market.lossProtectionFloor,
      DEFAULT_SALES.findIndex(s=>s>=market.totalCost)+1):1;
    const pool=market.probabilities.map((p,i)=>({grade:i+1,weight:p}))
      .filter(p=>p.weight>0 && p.grade>=floor && candidates(p.grade).length);
    check(pool.length>0,'市场没有合法候选');
    const weight=pool.reduce((n,p)=>n+p.weight,0);
    return Array.from({length:4},()=>Array.from({length:3},()=>{
      let draw=this._random()*weight;
      let grade=pool[pool.length-1].grade;
      for (const p of pool) {draw-=p.weight;if(draw<0){grade=p.grade;break;}}
      let items=candidates(grade);
      if (d.repeatCount>=3) {
        const unseen=items.filter(i=>!d.records.some(r=>r.itemId===i.id));
        if (unseen.length) items=unseen;
      }
      const item=items[Math.floor(this._random()*items.length)];
      return {lotId:this._id(d,'lot'),itemId:item.id,grade,seed:this._seed(),price:market.price,sold:false};
    }));
  }
  startFree() {
    return this._transaction(d=>{
      check(!d.active,'请先完成并拍卖当前器物');
      const onboarding=d.history.length===0;
      d.active={batchId:this._id(d,'free'),itemId:'C001',grade:1,seed:this._seed(),
        purchaseCost:0,entryCost:0,free:true,completed:false,repair:null,onboarding,
        suggestedReserve:onboarding?ONBOARDING.reserve:32};
      return ok('拾得一包免费碎片',{active:clone(d.active),batch:clone(d.active)});
    });
  }
  enterMarket(id) {
    return this._transaction(d=>{
      const market=MARKET_BY_ID[id];
      check(market,'未知市场');
      check(d.unlocked.includes(id),'尚未开放此市场');
      if (d.visit) {
        check(d.visit.marketId===id,'请先离开当前市场');
        return ok('继续本次访问，不重复收费',{visit:clone(d.visit),resumed:true});
      }
      check(d.wallet>=market.totalCost,'钱袋不足以支付门票和一包碎片');
      d.wallet-=market.entryCost;settle(d);
      d.visit={marketId:id,stallIndex:0,entryPaid:true,entryCost:market.entryCost,
        visitId:this._id(d,'visit'),entryAssigned:false};
      if (!d.stock[id]) d.stock[id]=this._stock(d,market);
      return ok('已进入市场',{visit:clone(d.visit),resumed:false});
    });
  }
  moveStall(index) {
    return this._transaction(d=>{
      check(d.visit,'尚未进入市场');
      check(Number.isInteger(index) && index>=0 && index<4,'摊位编号无效');
      d.visit.stallIndex=index;
      return ok('已换摊，不重复收费',{visit:clone(d.visit)});
    });
  }
  leaveMarket() {
    return this._transaction(d=>{
      check(d.visit,'尚未进入市场');
      delete d.stock[d.visit.marketId];
      d.visit=null;
      return ok('已回到工坊');
    });
  }
  buy(lotId) {
    return this._transaction(d=>{
      check(!d.active,'一次只能修复一件器物');
      check(d.visit,'请先进入市场');
      const lot=d.stock[d.visit.marketId][d.visit.stallIndex].find(l=>l.lotId===lotId);
      check(lot && !lot.sold,'货包不存在或已购买');
      check(d.wallet>=lot.price,'钱袋不足');
      d.wallet-=lot.price;settle(d);lot.sold=true;
      const entryCost=d.visit.entryAssigned?0:d.visit.entryCost;
      d.visit.entryAssigned=true;
      d.active={batchId:lot.lotId,lotId:lot.lotId,itemId:lot.itemId,grade:lot.grade,seed:lot.seed,
        purchaseCost:lot.price,entryCost,free:false,completed:false,repair:null,onboarding:false,
        marketId:d.visit.marketId,visitId:d.visit.visitId,
        suggestedReserve:Math.round(VALUES[lot.grade-1]*.8)};
      return ok('碎片已购入，清洗后揭晓',{active:clone(d.active),batch:clone(d.active)});
    });
  }
  saveRepair(snapshot) {
    return this._transaction(d=>{
      check(d.active && !d.active.completed,'没有待修复器物');
      check(snapshot && !Array.isArray(snapshot) && typeof snapshot==='object' && jsonSafe(snapshot),'修复快照无效');
      for (const key of ['batchId','itemId','grade','seed']) {
        check(snapshot[key]===undefined || snapshot[key]===d.active[key],'修复快照与批次不匹配');
      }
      d.active.repair=clone(snapshot);
      return ok('修复进度已保存');
    });
  }
  completeRepair() {
    return this._transaction(d=>{
      const a=d.active;
      check(a && !a.completed,'没有待完成器物，或已入档');
      check(fullyRepaired(a.repair,ITEM_BY_ID[a.itemId]),'实际修复还未完成');
      check(!d.history.some(h=>h.batchId===a.batchId),'该批次已记录');
      const before=d.points;
      let record=d.records.find(r=>r.itemId===a.itemId);
      if (!record) {
        record={id:a.itemId,itemId:a.itemId,bestGrade:a.grade,total:0,held:0,sold:0};
        d.records.push(record);
      }
      record.bestGrade=Math.max(record.bestGrade,a.grade);record.total++;record.held++;
      a.completed=true;
      const time=this.now();check(Number.isFinite(time),'时钟无效');
      d.history.push({batchId:a.batchId,itemId:a.itemId,grade:a.grade,seed:a.seed,
        free:a.free,purchaseCost:a.purchaseCost,entryCost:a.entryCost,completedAt:time,sold:false,price:0});
      d.repeatCount=d.repeatId===a.itemId?d.repeatCount+1:1;d.repeatId=a.itemId;
      derive(d);
      d.transactions.push({id:'complete:'+a.batchId,kind:'complete',amount:0});
      return ok('修复完成，已收入图鉴',{points:d.points,pointsAdded:d.points-before,record:clone(record)});
    });
  }
  rewards() {
    return rewardList(this.data);
  }
  claim(ids) {
    return this._transaction(d=>{
      check(Array.isArray(ids) && ids.length>0 && ids.every(textId),'请指定奖励 ID 数组');
      const requested=[...new Set(ids)],all=rewardList(d);
      const selected=requested.map(id=>all.find(r=>r.id===id));
      check(selected.every(r=>r && r.available),'奖励未知、未达标或已领取');
      let amount=0;
      for (const reward of selected) {
        d.claimed.push(reward.id);
        credit(d,reward.coins,'reward:'+reward.id,'reward');
        d.transactions.push({id:'reward:'+reward.id,kind:'reward',amount:reward.coins});
        amount+=reward.coins;
      }
      return ok('奖励已领取',{amount,coins:amount,claimed:requested,
        assets:selected.flatMap(r=>r.assets || [])});
    });
  }
  auction(reserve) {
    return this._transaction(d=>{
      check(positive(reserve)&&reserve<=MONEY_CAP,'底价必须是1至999999的整数');
      const a=d.active;
      check(a?.completed,'请先修复完成');
      const value=VALUES[a.grade-1],step=Math.round(value*.05);
      const budgets=[Math.round(value*.9),Math.round(value*1.1),value];
      const bids=[];
      let price=0,leader=-1,round=0,changed=true;
      while (changed) {
        changed=false;round++;
        for (let buyer=0;buyer<budgets.length;buyer++) {
          if (buyer===leader) continue;
          const next=leader<0?reserve:price+step;
          if (next<=budgets[buyer]) {
            price=next;leader=buyer;changed=true;
            bids.push({round,buyer,buyerId:'BUYER'+(buyer+1),amount:price,price});
          }
        }
      }
      if (leader<0) return ok('流拍，可免费调整底价重拍',{sold:false,price:0,amount:0,bids,rounds:bids});
      const id='sale:'+a.batchId;
      check(!d.transactions.some(t=>t.id===id),'此批次已经成交');
      credit(d,price,id,'auction');
      const record=d.records.find(r=>r.itemId===a.itemId);
      record.held--;record.sold++;
      const history=d.history.find(h=>h.batchId===a.batchId);
      history.sold=true;history.price=price;history.bids=clone(bids);
      if (!a.free) d.lossStreak=DEFAULT_SALES[a.grade-1]<a.purchaseCost+a.entryCost?d.lossStreak+1:0;
      d.transactions.push({id,kind:'auction',amount:price,batchId:a.batchId});
      d.active=null;
      // The approved loop replenishes after a sale. New IDs are new fixed
      // batches, not a silent reroll of anything the player already bought.
      if(!a.free&&d.visit)d.stock[d.visit.marketId]=this._stock(d,MARKET_BY_ID[d.visit.marketId]);
      return ok(d.visit&&!a.free?'拍卖成交，摊主已补入新一批货':'拍卖成交',
        {sold:true,price,amount:price,buyer:leader,bids,rounds:bids,batchId:a.batchId});
    });
  }
}
