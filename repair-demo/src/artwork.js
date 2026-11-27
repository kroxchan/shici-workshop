(function () {
  'use strict';
  const M = window.RestorationModel;
  const P = { ink: '#293d35', muted: '#7d8477', green: '#42624e', cream: '#f5f1e6',
              gold: '#af8c48', line: '#d9d9cb', paper: '#ecece0' };
  const plates = [], dirt = new Map();
  let bench;
  function round(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function path(g, points) {
    g.beginPath(); g.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) g.lineTo(p.x, p.y);
    g.closePath();
  }
  function text(g, value, x, y, size = 14, color = P.ink, align = 'left', serif = false) {
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.font = `${serif ? '500' : '400'} ${size}px ${serif ? '"Songti SC","Noto Serif SC",serif' : '"PingFang SC","Microsoft YaHei",sans-serif'}`;
    g.fillText(String(value), x, y);
  }
  function noise(x, y, seed = 1) {
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 5.12) * 43758.5453;
    return n - Math.floor(n);
  }
  function blossom(g, x, y, r, color) {
    g.save(); g.translate(x, y); g.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i * Math.PI * 2 / 5);
      g.beginPath(); g.ellipse(0, -r * 0.57, r * 0.43, r * 0.62, 0, 0, Math.PI * 2);
      g.fill(); g.restore();
    }
    g.fillStyle = '#ded0a4'; g.beginPath(); g.arc(0, 0, r * 0.22, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function leaf(g, x, y, angle, r, color) {
    g.save(); g.translate(x, y); g.rotate(angle);
    g.fillStyle = color; g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(r * 0.3, -r * 0.5, r, 0);
    g.quadraticCurveTo(r * 0.3, r * 0.5, 0, 0); g.fill();
    g.strokeStyle = '#f0e8cb'; g.lineWidth = 0.55;
    g.beginPath(); g.moveTo(1, 0); g.lineTo(r * 0.8, 0); g.stroke(); g.restore();
  }
  function plate(kind) {
    if (plates[kind]) return plates[kind];
    const c = document.createElement('canvas'); c.width = 640; c.height = 640;
    const g = c.getContext('2d'); g.scale(2, 2); g.translate(160, 160);
    const ry = M.geometry(kind).ry;
    g.save();
    if (kind === 2) {
      g.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = i / 180 * Math.PI * 2, r = 132 * (1 + 0.018 * Math.cos(a * 12));
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (!i) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    } else { g.beginPath(); g.ellipse(0, 0, 132, ry, 0, 0, Math.PI * 2); }
    const glaze = g.createRadialGradient(-32, -47, 10, 0, 0, 142);
    glaze.addColorStop(0, '#fffdf4'); glaze.addColorStop(0.76, '#f0e8cf'); glaze.addColorStop(1, '#c5bda6');
    g.fillStyle = glaze; g.fill(); g.clip();
    for (let i = 0; i < 5500; i++) {
      const x = noise(i, 0, kind) * 280 - 140, y = noise(i, 1, kind) * 280 - 140;
      g.fillStyle = `rgba(118,107,83,${noise(i, 2) * 0.06})`;
      g.fillRect(x, y, 0.7, 0.7);
    }
    const blue = M.KINDS[kind].color;
    g.strokeStyle = blue;
    for (const [r, width] of [[125, 1.6], [121, 0.8], [103, 1.4], [99, 0.6]]) {
      g.lineWidth = width; g.beginPath(); g.ellipse(0, 0, r, r * ry / 132, 0, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      g.save(); g.translate(Math.cos(a) * 112, Math.sin(a) * 112 * ry / 132); g.rotate(a + Math.PI / 2);
      g.strokeStyle = blue; g.lineWidth = 0.9; g.beginPath();
      g.moveTo(-5, 0); g.quadraticCurveTo(0, -7, 5, 0); g.quadraticCurveTo(0, 6, -5, 0); g.stroke();
      g.restore();
    }
    if (kind === 0) {
      g.strokeStyle = blue; g.lineWidth = 2.3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-69, 57); g.bezierCurveTo(-34, 42, 7, 12, 42, -52); g.stroke();
      const branches = [[-45,40,-63,10],[-18,22,-25,-13],[11,-4,45,11],[23,-25,10,-52],[33,-42,61,-58]];
      for (const [x,y,ex,ey] of branches) {
        g.lineWidth = 1.2; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo((x+ex)/2,ey,ex,ey); g.stroke();
      }
      [[-60,9,13],[-25,-14,16],[45,11,15],[10,-52,11],[61,-58,10]].forEach(p => blossom(g,...p,blue));
      [[-37,33,-2,21],[-18,16,0.3,20],[4,6,2.2,18],[23,-25,-1,20],[-51,46,1.4,17]].forEach(p => leaf(g,...p,blue));
      for (let i=0;i<7;i++) blossom(g,-5+i*9,58+Math.sin(i)*4,3.6,blue);
    } else if (kind === 1) {
      g.strokeStyle = blue; g.lineWidth = 1.5;
      for (let side of [-1,1]) {
        g.beginPath(); g.moveTo(0,54); g.bezierCurveTo(side*75,43,side*70,-38,side*28,-48); g.stroke();
        for (let i=0;i<6;i++) leaf(g,side*(22+Math.sin(i/5*Math.PI)*38),39-i*15,side*-0.7,18,blue);
      }
      for(let i=-3;i<=3;i++) {
        g.save(); g.rotate(i*0.19); g.fillStyle = blue; g.globalAlpha=0.74+Math.abs(i)*0.04;
        g.beginPath(); g.moveTo(0,17); g.quadraticCurveTo(-27,-13,0,-65+Math.abs(i)*7);
        g.quadraticCurveTo(27,-13,0,17); g.fill(); g.restore();
      }
      g.fillStyle = '#e1d3ae'; g.beginPath(); g.ellipse(0,8,17,6,0,0,Math.PI*2); g.fill();
      blossom(g,0,48,10,blue);
    } else {
      for (let flip of [-1, 1]) {
        g.save(); g.rotate(flip > 0 ? -0.5 : Math.PI - 0.5); g.translate(0,-25);
        g.fillStyle=blue; g.beginPath(); g.ellipse(0,0,39,19,0,0,Math.PI*2); g.fill();
        g.beginPath(); g.moveTo(-34,0); g.lineTo(-58,-22); g.quadraticCurveTo(-43,0,-58,22); g.closePath(); g.fill();
        g.strokeStyle='#e3dcbd'; g.lineWidth=1;
        for(let x=-18;x<20;x+=8) for(let y=-10;y<=10;y+=10) {
          g.beginPath(); g.arc(x,y,6,-0.9,0.9); g.stroke();
        }
        g.fillStyle='#ede3c5'; g.beginPath(); g.arc(26,-5,3,0,Math.PI*2); g.fill();
        g.fillStyle=blue; g.beginPath(); g.arc(27,-5,1.3,0,Math.PI*2); g.fill(); g.restore();
      }
      g.strokeStyle=blue; g.lineWidth=0.9;
      for(let i=0;i<5;i++) { g.beginPath(); g.arc(0,0,69+i*4,0.15,1.2); g.stroke(); }
    }
    g.save(); g.translate(29,-81); g.strokeStyle=blue; g.lineWidth=0.8; g.strokeRect(-9,-7,18,15);
    text(g,kind===0?'青':kind===1?'莲':'水',0,0,10,blue,'center',true); g.restore();
    g.restore(); return plates[kind]=c;
  }
  function soil(kind, id, clean) {
    const count = clean.filter(Boolean).length;
    const key = `${kind}-${id}`;
    const old = dirt.get(key);
    if (old && old.mask === clean && old.count === count) return old.canvas;
    const c = document.createElement('canvas'); c.width=640; c.height=640;
    const g=c.getContext('2d'); g.scale(2,2); g.translate(160,160);
    const grad = g.createLinearGradient(-100,-100,100,110);
    grad.addColorStop(0,'#ada185'); grad.addColorStop(0.5,'#998a70'); grad.addColorStop(1,'#776d58');
    g.fillStyle=grad; g.fillRect(-150,-150,300,300);
    for(let i=0;i<1400;i++) {
      const x=noise(i,0,id)*300-150, y=noise(i,1,id)*300-150;
      g.fillStyle=i%2?'rgba(222,213,181,.12)':'rgba(72,60,40,.1)';
      g.beginPath(); g.arc(x,y,0.5+noise(i,3)*2.5,0,Math.PI*2); g.fill();
    }
    g.globalCompositeOperation='destination-out';
    M.geometry(kind).pieces[id].cells.forEach((p,i)=>{
      if (!clean[i]) return;
      const fade=g.createRadialGradient(p.x,p.y,9,p.x,p.y,17);
      fade.addColorStop(0,'rgba(0,0,0,1)'); fade.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=fade; g.beginPath(); g.arc(p.x,p.y,17,0,Math.PI*2); g.fill();
    });
    if(count===clean.length) g.clearRect(-160,-160,320,320);
    dirt.set(key,{canvas:c,count,mask:clean}); return c;
  }
  function shard(g, kind, id, position, scale=1, mask=null, selected=false) {
    const geo=M.geometry(kind).pieces[id];
    g.save(); g.translate(position.x,position.y); g.rotate(position.angle*Math.PI/180); g.scale(scale,scale);
    g.translate(-geo.centroid.x,-geo.centroid.y);
    path(g,geo.points);
    g.shadowColor='rgba(62,49,26,.2)'; g.shadowBlur=selected?14:7; g.shadowOffsetY=selected?6:3;
    g.fillStyle='#e9dec4'; g.fill(); g.shadowColor='transparent';
    g.strokeStyle=selected?'#b99756':'#bfb298'; g.lineWidth=selected?2.4:2; g.stroke();
    g.save(); g.clip(); g.drawImage(plate(kind),-160,-160,320,320);
    if(mask) g.drawImage(soil(kind,id,mask),-160,-160,320,320);
    g.restore(); g.restore();
  }
  function repaired(g,s,time,cursor) {
    const geo=M.geometry(s.artifact.kind);
    g.save(); g.translate(195,404);
    g.shadowColor='rgba(76,61,33,.21)'; g.shadowBlur=18; g.shadowOffsetY=10;
    g.drawImage(plate(s.artifact.kind),-160,-160,320,320); g.shadowColor='transparent';
    let index=0;
    for(const line of geo.boundaries) {
      for(let i=2;i<line.length;i++,index++) {
        g.lineCap='round';
        g.strokeStyle=s.artifact.fill[index]?'#e9dec3':'#75644c';
        g.lineWidth=s.artifact.fill[index]&&!s.artifact.scrape[index]?7.5:1.5;
        g.beginPath(); g.moveTo(line[i-1].x,line[i-1].y); g.lineTo(line[i].x,line[i].y); g.stroke();
      }
    }
    if(['fill','scrape','polish'].includes(s.stage)) {
      g.save();
      g.beginPath(); g.ellipse(0,0,125,geo.ry-7,0,0,Math.PI*2); g.clip();
      g.fillStyle='rgba(117,119,103,.05)'; g.fillRect(-140,-140,280,280);
      if(s.stage==='polish') {
        geo.surface.forEach((p,i)=>{
          if(!s.artifact.polish[i]) {
            g.fillStyle='rgba(111,114,99,.12)'; g.beginPath(); g.arc(p.x,p.y,9,0,Math.PI*2); g.fill();
          }
        });
      } else { g.fillStyle='rgba(121,115,95,.13)'; g.fillRect(-140,-140,280,280); }
      g.restore();
    }
    if(['finished','auction','sold','polish'].includes(s.stage)) {
      const offset=s.stage==='polish'&&cursor?cursor.x-195:Math.sin(time*0.45)*27;
      g.save(); g.beginPath(); g.ellipse(0,0,125,geo.ry-7,0,0,Math.PI*2); g.clip();
      const shine=g.createLinearGradient(offset-98,-110,offset+95,110);
      shine.addColorStop(0,'rgba(255,255,255,0)'); shine.addColorStop(0.45,'rgba(255,255,255,0)');
      shine.addColorStop(0.52,'rgba(255,255,255,.32)'); shine.addColorStop(0.59,'rgba(255,255,255,0)');
      shine.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=shine; g.fillRect(-150,-150,300,300); g.restore();
    }
    g.restore();
  }
  function tool(g,x,y,type,pressed) {
    g.save(); g.translate(x,y); g.rotate(type==='polish'?-0.35:-0.55);
    g.shadowColor='rgba(15,29,20,.25)';g.shadowBlur=pressed?9:4;g.shadowOffsetY=4;
    if(type==='polish') {
      g.fillStyle='rgba(53,68,54,.14)'; g.beginPath(); g.ellipse(0,4,27,15,0,0,Math.PI*2); g.fill();
      g.fillStyle='#e9dfc8'; round(g,-25,-15,50,31,10); g.fill();
      g.strokeStyle='#c8baa0'; g.lineWidth=1; g.stroke();
      g.strokeStyle='#f8f2e4'; for(let i=-16;i<18;i+=6) {g.beginPath();g.moveTo(i,-8);g.lineTo(i+7,10);g.stroke();}
    } else if(type==='fill') {
      g.fillStyle='#b99159'; round(g,-5,-46,10,37,4);g.fill();
      g.fillStyle='#c7bfac';g.beginPath();g.moveTo(-5,-9);g.lineTo(5,-9);g.lineTo(0,8);g.closePath();g.fill();
    } else if(type==='scrape') {
      g.fillStyle='#9c7548';round(g,-6,-40,12,29,4);g.fill();
      g.fillStyle='#bfc8c2';g.beginPath();g.moveTo(-6,-14);g.lineTo(6,-14);g.lineTo(20,7);g.lineTo(-20,7);g.closePath();g.fill();
    } else {
      g.fillStyle='#a8824f';round(g,-5,-45,10,36,4);g.fill();
      g.fillStyle='#e3cf9d';round(g,-19,-15,38,22,4);g.fill();
      g.strokeStyle='#b6a170';g.lineWidth=1;
      for(let i=-14;i<=14;i+=4) {g.beginPath();g.moveTo(i,-10);g.lineTo(i+(pressed?3:0),10);g.stroke();}
      g.fillStyle='#8eaa97';round(g,-19,-17,38,7,2);g.fill();
    }
    g.restore();
  }
  function background(g) {
    if(bench){g.drawImage(bench,0,0,390,844);return;}
    bench=document.createElement('canvas');bench.width=780;bench.height=1688;
    const b=bench.getContext('2d');b.scale(2,2);
    const paper=b.createLinearGradient(0,0,390,844);
    paper.addColorStop(0,'#faf4e8');paper.addColorStop(1,'#ece1cc');
    b.fillStyle=paper;b.fillRect(0,0,390,844);
    for(let i=0;i<2600;i++){
      b.fillStyle='rgba(121,100,66,.04)';b.fillRect(noise(i,0)*390,noise(i,1)*844,1,1);
    }
    b.shadowColor='rgba(62,45,26,.18)';b.shadowBlur=18;b.shadowOffsetY=8;
    b.fillStyle='#a08760';round(b,14,249,362,360,29);b.fill();b.shadowColor='transparent';
    const wood=b.createLinearGradient(14,249,376,609);
    wood.addColorStop(0,'#d7bd87');wood.addColorStop(.5,'#9b7a4e');wood.addColorStop(1,'#d1b478');
    b.strokeStyle=wood;b.lineWidth=7;round(b,18,253,354,352,25);b.stroke();
    const felt=b.createRadialGradient(149,348,10,195,426,245);
    felt.addColorStop(0,'#586e5a');felt.addColorStop(1,'#304a3c');
    b.fillStyle=felt;round(b,23,258,344,342,20);b.fill();
    b.save();round(b,23,258,344,342,20);b.clip();
    for(let i=0;i<16000;i++){
      b.fillStyle=i%2?'rgba(255,255,229,.025)':'rgba(8,29,19,.035)';
      b.fillRect(23+noise(i,2)*344,258+noise(i,3)*342,1,1.5);
    }
    b.strokeStyle='rgba(230,230,190,.17)';b.lineWidth=.7;b.setLineDash([2,4]);
    round(b,31,266,328,326,15);b.stroke();b.setLineDash([]);
    const light=b.createLinearGradient(10,260,280,430);
    light.addColorStop(0,'rgba(249,241,192,.12)');light.addColorStop(1,'rgba(249,241,192,0)');
    b.fillStyle=light;b.beginPath();b.moveTo(0,258);b.lineTo(173,258);b.lineTo(344,600);b.lineTo(145,600);b.closePath();b.fill();
    b.restore();
    g.drawImage(bench,0,0,390,844);
  }
  window.RestorationArt={P,round,path,text,plate,soil,shard,repaired,tool,background};
})();
