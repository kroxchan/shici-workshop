/* 本模块演示数据。具体费用均为提案，入场收费来自本轮需求。 */
export const MarketData = Object.freeze({
  markets: [
    {id:'M1', name:'巷口旧物摊', subtitle:'青石巷口，慢慢淘一淘', threshold:0, entry:5, price:55, range:'普品 · 佳品 · 珍品', odds:[70,25,5,0,0], color:'lane', categories:['CERAMIC','POTTERY','CERAMIC']},
    {id:'M2', name:'古玩街', subtitle:'沿街老铺，藏着新缘分', threshold:300, entry:15, price:150, range:'普品至名品', odds:[35,45,18,2,0], color:'street', categories:['CERAMIC','POTTERY','CERAMIC']},
    {id:'M3', name:'河畔雅集', subtitle:'水边雅摊，器形更丰富', threshold:1500, entry:40, price:500, range:'普品至传世品', odds:[10,30,45,14,1], color:'river', categories:['CERAMIC','JADE','BRONZE']},
    {id:'M4', name:'名家珍藏会', subtitle:'深院藏会，寻一份惊喜', threshold:6000, entry:100, price:1200, range:'佳品至传世品', odds:[0,10,35,45,10], color:'hall', categories:['BRONZE','JADE','CERAMIC']}
  ],
  categories: {
    CERAMIC:{name:'旧瓷碎片', hint:'瓷片表面覆着积土，名称与品质留待拼合完整后揭晓。', art:[0,2,3]},
    POTTERY:{name:'陶器碎片', hint:'几片弧壁沾着干泥，完整轮廓留待亲手拼起来。', art:[1,2]},
    JADE:{name:'玉石碎块', hint:'石质旧物还裹着尘土，玉色与细节尚未显露。', art:[4]},
    BRONZE:{name:'铜器残片', hint:'碎块上覆盖着附着污层，洗净后再看纹饰。', art:[5]}
  },
  stalls:[
    {name:'槐下旧摊', owner:'周伯', quote:'不急，看看再挑。喜欢的旧物，总会遇见。'},
    {name:'桥头小铺', owner:'林小哥', quote:'这摊刚摆好。挑一包，带回去慢慢洗。'},
    {name:'竹影杂货', owner:'许娘子', quote:'瓷的、陶的，各有各的好看。先瞧瞧？'},
    {name:'巷尾拾遗', owner:'沈姑娘', quote:'逛到这里啦？也可以回前几摊，再看一眼。'}
  ]
});
