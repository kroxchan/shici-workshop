// A with tickets is named C_with_entry_fees in the source economics JSON.
export const PROFILE_ID = 'A_with_fees';
export const PROFILE_SOURCE = 'C_with_entry_fees';
export const MONEY_CAP = 999999;
export const MAX_POINTS = 1100;
export const GRADE_NAMES = Object.freeze(['普品', '佳品', '珍品', '名品', '传世品']);
export const GRADE_BONUS = Object.freeze([0, 10, 25, 50, 90]);
export const DEFAULT_SALES = Object.freeze([42, 147, 504, 1680, 5460]);
export const VALUES = Object.freeze([40, 140, 480, 1600, 5200]);
export const ONBOARDING = Object.freeze({
  itemId: 'C001', grade: 1, reserve: 32, sale: 42,
  achievementCoins: 100, scoreCoins: 40, finalWallet: 182
});

const rows = [
  ['C001','花卉青花盘','CERAMIC','盘',6,20,[1,2,3],[1,2,3],'青花缠枝花卉纹盘','中国国家博物馆'],
  ['C002','莲纹青花碗','CERAMIC','碗',6,25,[1,2,3],[1,2,3],'道光款青花缠枝莲纹碗','故宫博物院'],
  ['C003','缠莲梅瓶','CERAMIC','梅瓶',7,35,[1,2,3],[1,2,3],'青花缠枝莲纹梅瓶','故宫博物院'],
  ['C004','青花天球瓶','CERAMIC','天球瓶',8,40,[2,3,4],[2,3],'宣德款青花缠枝莲纹天球瓶','故宫博物院'],
  ['C005','莲纹盖罐','CERAMIC','盖罐',8,45,[2,3,4],[2,3],'青花缠枝莲纹盖罐','故宫博物院'],
  ['T001','舞蹈纹陶盆','PAINTED_POTTERY','陶盆',7,30,[2,3,4],[2,3],'舞蹈纹彩陶盆','中国国家博物馆'],
  ['T002','旋涡纹陶罐','PAINTED_POTTERY','陶罐',8,40,[2,3,4],[2,3],'涡纹四系彩陶罐','中国国家博物馆'],
  ['J001','分节玉琮','JADE','琮',7,45,[2,3,4],[3,4],'玉琮','中国国家博物馆'],
  ['J002','C形玉龙','JADE','龙形器',6,55,[3,4,5],[3,4],'玉龙／碧玉C形龙','中国国家博物馆'],
  ['B001','博局纹铜镜','BRONZE','镜',6,30,[2,3,4],[3,4],'“中国大宁”瑞兽博局纹鎏金铜镜','中国国家博物馆'],
  ['B002','兽面纹爵','BRONZE','爵',8,50,[2,3,4],[3,4],'兽面纹爵','旅顺博物馆'],
  ['B003','四羊方尊','BRONZE','方尊',10,80,[4,5],[4],'四羊青铜方尊','中国国家博物馆']
];
export const ITEMS = Object.freeze(rows.map(([id,name,category,shape,pieces,basePoints,grades,markets,reference,museum]) =>
  Object.freeze({id,itemId:id,name,category,shape,pieces,basePoints,reference,museum,
    grades:Object.freeze(grades),supportedGrades:Object.freeze([...grades]),
    allowedMarkets:Object.freeze(markets.map(n=>'M'+n)),
    pointsByGrade:Object.freeze(Object.fromEntries(grades.map(g=>['G'+g,basePoints+GRADE_BONUS[g-1]])))
  })));
export const ITEM_BY_ID = Object.freeze(Object.assign(Object.create(null),Object.fromEntries(ITEMS.map(i=>[i.id,i]))));
const marketRows = [
  ['M1','巷口旧物摊',0,5,55,[.7,.25,.05,0,0],2],
  ['M2','古玩街',300,15,150,[.35,.45,.18,.02,0],3],
  ['M3','河畔雅集',1500,40,500,[.1,.3,.45,.14,.01],4],
  ['M4','名家珍藏会',6000,100,1200,[0,.1,.35,.45,.1],4]
];
export const MARKETS = Object.freeze(marketRows.map(([id,name,threshold,entryCost,price,probabilities,lossProtectionFloor]) =>
  Object.freeze({id,name,threshold,entryCost,entryFee:entryCost,price,purchaseCost:price,
    totalCost:price+entryCost,probabilities:Object.freeze(probabilities),lossProtectionFloor,stalls:4,lotsPerStall:3})));
export const MARKET_BY_ID = Object.freeze(Object.assign(Object.create(null),Object.fromEntries(MARKETS.map(m=>[m.id,m]))));
export const MILESTONES = Object.freeze([
  [20,40,'拾瓷学徒'],[80,60,'初识器形'],[150,100,'修物有方'],[250,150,'纹样寻踪'],
  [400,250,'工坊熟手'],[550,350,'旧物知音'],[700,450,'藏品研习'],[850,650,'修复名匠'],
  [1000,900,'博物通识'],[1100,1200,'满卷珍藏']
].map(([threshold,coins,title],i)=>Object.freeze({id:'PTS'+String(i+1).padStart(3,'0'),threshold,coins,title,name:title})));
// Approved onboarding: 100 + PTS001's 40 + a default 42 sale = 182.
export const ACHIEVEMENTS = Object.freeze([
  ['ACH001','第一件修好了',100,'total',1,[]],
  ['ACH002','小有手艺',80,'total',3,[]],
  ['ACH003','初成图鉴',120,'unique',3,[]],
  ['ACH004','越修越广',400,'unique',6,[]],
  ['ACH005','旧物识多',1000,'unique',9,[]],
  ['ACH006','工坊见闻',1800,'unique',12,[]],
  ['ACH007','第一次见珍品',150,'grade',3,[]],
  ['ACH008','第一次见名品',600,'grade',4,[]],
  ['ACH009','传世之作',2000,'grade',5,['R010']],
  ['ACH010','器形初识',0,'shapes',0,['R001']],
  ['SET001','青花相映',0,'set',['C001','C002','C003','C004','C005'],['R002','R003']],
  ['SET002','远古彩绘',0,'set',['T001','T002'],['R004','R005']],
  ['SET003','玉色温润',0,'set',['J001','J002'],['R006','R007']],
  ['SET004','铜纹有声',0,'set',['B001','B002','B003'],['R008','R009']]
].map(([id,name,coins,kind,target,assets])=>Object.freeze({id,name,coins,kind,
  target:Array.isArray(target)?Object.freeze(target):target,assets:Object.freeze(assets)})));
export const REWARDS = Object.freeze([...MILESTONES,...ACHIEVEMENTS]);
