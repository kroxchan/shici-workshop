import json,math,sys
from pathlib import Path
import numpy as np

ITEMS=["C001","C002","C003","C004","C005","T001","T002","J001","J002","B001","B002","B003"]
BASE=np.array([20,25,35,40,45,30,40,45,55,30,50,80])
BONUS=np.array([0,0,10,25,50,90])
GRADES=[[1,2,3]]*3+[[2,3,4]]*5+[[3,4,5]]+[[2,3,4]]*2+[[4,5]]
MARKETS=[[0,1,2]]*3+[[1,2]]*4+[[2,3]]*4+[[3]]
PROBS=np.array([[.70,.25,.05,0,0],[.35,.45,.18,.02,0],[.10,.30,.45,.14,.01],[0,.10,.35,.45,.10]])
SALE=np.array([0,42,147,504,1680,5460])
THRESHOLDS=np.array([0,300,1500,6000])
DEFAULT_PRICES=np.array([55,150,500,1200])
SCORE_THRESH=np.array([20,80,150,250,400,550,700,850,1000,1100])
SCORE_COINS=np.array([40,60,100,150,250,350,450,650,900,1200])
ACH_COINS=np.array([100,80,120,400,1000,1800,150,600,2000])
POOLS={(m,g):np.array([i for i in range(12) if m in MARKETS[i] and g in GRADES[i]]) for m in range(4) for g in range(1,6)}
assert all(len(POOLS[m,g]) for m in range(4) for g in range(1,6) if PROBS[m,g-1]>0)
assert int(sum(BASE[i]+BONUS[max(GRADES[i])] for i in range(12)))==1100

def wilson(k,n):
    p=k/n;z=1.959963984540054
    d=1+z*z/n;mid=(p+z*z/(2*n))/d
    half=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
    return [max(0,100*(mid-half)),min(100,100*(mid+half))]

def run(n=100000,horizon=30,seed=20261126,points=True,prices=None,claim=True,protect=True,duplicate=True,reserve=0,score_scale=1,loss_reference_prices=None):
    rng=np.random.default_rng(seed)
    prices=DEFAULT_PRICES.copy() if prices is None else np.array(prices,dtype=int)
    assert prices.shape==(4,) and np.all(prices>0) and np.all(np.diff(prices)>0)
    loss_prices=prices if loss_reference_prices is None else np.array(loss_reference_prices,dtype=int)
    floor=np.array([next(g for g in range(1,6) if SALE[g]>=p and np.any(PROBS[m,g-1:] >0)) for m,p in enumerate(loss_prices)])
    # Exact default-price protection floors are G2/G3/G3/G4.
    balance=np.full(n,142,dtype=np.int64)
    best=np.zeros((n,12),dtype=np.int8);best[:,0]=1
    score=np.full(n,20,dtype=np.int64)
    ach=np.zeros((n,9),dtype=bool);ach[:,0]=True
    score_claimed=np.zeros((n,10),dtype=bool)
    if points:
        score_claimed[:,0]=True;balance+=round(SCORE_COINS[0]*score_scale)
    maximum=balance.copy()
    loss=np.zeros(n,dtype=np.int8);dupes=np.zeros(n,dtype=np.int8)
    ever_broke=np.zeros(n,dtype=bool);ever_short_top=np.zeros(n,dtype=bool)
    rescue=np.zeros(n,dtype=np.int16);first_broke=np.full(n,-1,dtype=np.int16)
    repair_count=np.ones(n,dtype=np.int16)
    protected_count=np.zeros(n,dtype=np.int16)
    market_counts=np.zeros((n,4),dtype=np.int16)
    snapshots={}
    earned_score_cash=np.zeros(n,dtype=np.int64)
    if points:earned_score_cash+=round(SCORE_COINS[0]*score_scale)
    for t in range(1,horizon+1):
        # Existing free batches remain available; do not consume protection.
        need=balance<prices[0]
        if np.any(need):
            rounds=np.ceil((prices[0]-balance[need])/42).astype(int)
            balance[need]+=42*rounds;rescue[need]+=rounds;repair_count[need]+=rounds
            if claim:
                newly=need&(repair_count>=3)&~ach[:,1]
                balance[newly]+=80;ach[newly,1]=True
            maximum=np.maximum(maximum,balance)
        opened=np.sum(maximum[:,None]>=THRESHOLDS,axis=1)-1
        allowed=(np.arange(4)[None,:]<=opened[:,None])&(balance[:,None]>=np.ceil(prices*(1+reserve))[None,:])
        market=np.max(np.where(allowed,np.arange(4),-1),axis=1)
        # Safety policy uses the least expensive affordable market when reserve cannot be kept.
        market=np.where(market<0,0,market)
        assert np.all(balance>=prices[market])
        balance-=prices[market]
        market_counts[np.arange(n),market]+=1
        active=(loss>=2)&protect
        protected_count+=active
        grade=np.zeros(n,dtype=np.int8)
        for m in range(4):
            for a in [False,True]:
                ix=np.flatnonzero((market==m)&(active==a))
                if not len(ix):continue
                p=PROBS[m].copy()
                if a:p[:floor[m]-1]=0;p/=p.sum()
                grade[ix]=rng.choice(np.arange(1,6),size=len(ix),p=p)
        item=np.zeros(n,dtype=np.int8)
        for m in range(4):
            for g in range(1,6):
                ix=np.flatnonzero((market==m)&(grade==g))
                if not len(ix):continue
                pool=POOLS[m,g]
                item[ix]=pool[rng.integers(0,len(pool),size=len(ix))]
                if duplicate:
                    protected=ix[dupes[ix]>=3]
                    if len(protected):
                        candidates=best[protected[:,None],pool[None,:]]==0
                        available=candidates.any(axis=1)
                        if np.any(available):
                            ranks=np.where(candidates,rng.random(candidates.shape),-1)
                            item[protected[available]]=pool[ranks[available].argmax(axis=1)]
        previous=best[np.arange(n),item]
        new=previous==0
        dupes=np.where(new,0,np.minimum(dupes+1,3))
        delta=np.where(grade>previous,BASE[item]+BONUS[grade]-np.where(previous>0,BASE[item]+BONUS[previous],0),0)
        score+=delta
        best[np.arange(n),item]=np.maximum(previous,grade)
        repair_count+=1
        distinct=np.count_nonzero(best,axis=1);top=best.max(axis=1)
        achieved=np.column_stack([repair_count>=1,repair_count>=3,distinct>=3,distinct>=6,distinct>=9,distinct>=12,top>=3,top>=4,top>=5])
        if claim:
            balance+=np.sum((achieved&~ach)*ACH_COINS[None,:],axis=1)
            ach|=achieved
            if points:
                earned=score[:,None]>=SCORE_THRESH
                cash=np.sum((earned&~score_claimed)*np.rint(SCORE_COINS*score_scale).astype(int)[None,:],axis=1)
                balance+=cash;earned_score_cash+=cash;score_claimed|=earned
        # Loss streak is determined by default benchmark price; free batches do not reset it.
        loss=np.where(SALE[grade]<loss_prices[market],np.minimum(loss+1,2),0)
        balance+=SALE[grade]
        maximum=np.maximum(maximum,balance)
        bankrupt=balance<prices[0]
        first_broke=np.where(bankrupt&~ever_broke,t,first_broke)
        ever_broke|=bankrupt
        new_opened=np.sum(maximum[:,None]>=THRESHOLDS,axis=1)-1
        ever_short_top|=balance<prices[new_opened]
        if t in [10,30,60,100] or t==horizon:
            k=int(ever_broke.sum())
            snapshots[t]=dict(paidPurchases=t,everBankruptPct=100*k/n,ci95=wilson(k,n),endBankruptPct=100*float(bankrupt.mean()),everTopMarketShortPct=100*float(ever_short_top.mean()),balanceQuantiles=np.quantile(balance,[.1,.5,.9]).tolist(),avgScore=float(score.mean()),avgScoreCash=float(earned_score_cash.mean()),avgFreeRescues=float(rescue.mean()),marketUnlockedPct=[100*float((maximum>=x).mean()) for x in THRESHOLDS],avgProtected=float(protected_count.mean()))
    return dict(n=n,seed=seed,prices=prices.tolist(),lossReferencePrices=loss_prices.tolist(),points=points,autoClaim=claim,protection=protect,duplicateProtection=duplicate,reserve=reserve,scoreScale=score_scale,protectionFloor=(floor).tolist(),snapshots=snapshots,marketMixPct=(market_counts.sum(axis=0)/(n*horizon)*100).tolist())

if __name__=="__main__":
    mode=sys.argv[1] if len(sys.argv)>1 else "baseline"
    result=[]
    if mode=="baseline":
        for points in [False,True]:
            result.append(run(n=150000,horizon=100,points=points))
        result.append(run(n=150000,horizon=100,points=True,reserve=1))
        result.append(run(n=150000,horizon=100,points=True,claim=False))
    elif mode=="sweep":
        for p in range(55,131,5):
            prices=[p,150,500,1200]
            result.append(run(n=40000,horizon=30,prices=prices,points=True))
            print(p,result[-1]["snapshots"][30]["everBankruptPct"],flush=True)
    elif mode=="validate":
        prices=list(map(int,sys.argv[2:6]))
        for seed in [20261126,20261203,20261210]:
            result.append(run(n=200000,horizon=100,prices=prices,points=True,seed=seed))
        result.append(run(n=200000,horizon=100,prices=prices,points=True,reserve=1))
        result.append(run(n=200000,horizon=100,prices=prices,points=True,claim=False))
    elif mode=="refine":
        for p in [111,112,113,114]:
            result.append(run(n=150000,horizon=30,prices=[p,150,500,1200],points=True))
            print(p,result[-1]["snapshots"][30]["everBankruptPct"],flush=True)
    elif mode=="sweep_m2":
        for p in range(150,261,5):
            result.append(run(n=40000,horizon=30,prices=[110,p,500,1200],points=True))
            print(p,result[-1]["snapshots"][30]["everBankruptPct"],flush=True)
    elif mode=="entry_fees":
        # One successful purchase per paid visit; no paid visits abandoned without buying.
        for inclusive in [False,True]:
            for reserve,claim in [(0,True),(1,True),(0,False)]:
                result.append(run(n=150000,horizon=100,prices=[60,165,540,1300],points=True,
                                  reserve=reserve,claim=claim,
                                  loss_reference_prices=None if inclusive else [55,150,500,1200]))
    out=Path("/tmp/shici-economy")/(mode+".json")
    out.write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(out,flush=True)
