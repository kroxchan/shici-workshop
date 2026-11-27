// Generated from skin-preview/index.html by extract-cabinet-source.mjs.
    const THEMES = [
      {
        key: 'pottery', name: '远古彩绘', short: '黑彩 · 暖陶', kicker: '泥土为底，黑彩成韵',
        note: '以暖陶色木框和米黄泥灰背板托住器物。旋涡连成顶带，鱼纹游过抽屉，舞人沿背板相牵；刀刻细线与不齐的笔触留下手作感，不用艳红堆出“远古”。',
        frame: '#b48960', edge: '#684b32', light: '#ead2a3', back: '#ddc79d',
        drawer: '#c7a675', plaque: '#ead8b1', ink: '#3f3025', accent: '#3f3025',
        materials: [['暖陶木框', '#b48960'], ['泥灰背板', '#ddc79d'], ['黑褐彩绘', '#3f3025']],
        details: [['黑彩纹带', '旋涡、鱼纹与牵手舞人'], ['泥灰肌理', '细砂点、刀刻与留白'], ['彩陶抽屉', '鱼纹前板与木钉榫接']]
      },
      {
        key: 'ceramic', name: '青花', short: '白釉 · 蓝花', kicker: '青花落在木间，花枝绕着旧物',
        note: '浅木榫架嵌入白釉边条，钴蓝缠枝沿柜框游走。六块背板各有淡青花团，抽屉铺开折枝花叶，云肩瓷牌收住上沿；釉光只留在边缘，器物仍是主角。',
        frame: '#c4ae89', edge: '#796749', light: '#f7edd7', back: '#edf1e8',
        drawer: '#e5ebdf', plaque: '#f7f7e9', ink: '#315b7b', accent: '#315b7b',
        materials: [['浅木榫架', '#c4ae89'], ['温白釉面', '#edf1e8'], ['钴蓝花枝', '#315b7b']],
        details: [['青花缠枝', '花心、卷叶与细线双圈'], ['白釉木嵌', '温白釉光与浅木纹'], ['折枝抽屉', '花叶瓷面与瓷珠拉手']]
      },
      {
        key: 'jade', name: '玉器', short: '青玉 · 竹影', kicker: '竹影入青玉，云气过石纹',
        note: '竹节立柱包住淡青玉石背板，云纹浮在石中，竹叶疏落在两侧。柔和透光、浅浅石筋和磨圆的玉扣让材质更温润；不是把整柜涂成绿色，而是木、竹与玉相接。',
        frame: '#6d8269', edge: '#415a48', light: '#dce6cc', back: '#b8cbbb',
        drawer: '#a9bfaa', plaque: '#dce6cc', ink: '#365441', accent: '#587d65',
        materials: [['竹节木框', '#6d8269'], ['淡青玉板', '#b8cbbb'], ['温润石光', '#dce6cc']],
        details: [['竹云浅雕', '竹叶疏密与回环云气'], ['青玉石筋', '层叠透光与细白石脉'], ['玉扣抽屉', '弧面玉板与竹节边框']]
      },
      {
        key: 'bronze', name: '青铜', short: '铜绿 · 雷纹', kicker: '铜绿藏岁月，兽面守一柜',
        note: '深青铜框用小铆钉和角甲扣合，雷纹收边，兽面纹藏在背板上方与抽屉两端。铜绿斑驳而不脏，黄铜只点到边线和环扣；厚重来自结构，不靠大面积金色。',
        frame: '#526c60', edge: '#344c42', light: '#b6a26c', back: '#6d8271',
        drawer: '#435e51', plaque: '#b6a26c', ink: '#293f34', accent: '#b6a26c',
        materials: [['青铜框架', '#526c60'], ['岁月铜绿', '#6d8271'], ['克制黄铜', '#b6a26c']],
        details: [['兽面雷纹', '对称兽眼、卷角与回纹'], ['斑驳铜绿', '深浅氧化层与细小蚀点'], ['环扣抽屉', '沉入式面板与角甲铆钉']]
      },
      {
        key: 'shapes', name: '盘碗瓶', short: '器形 · 刻线', kicker: '盘的圆，碗的弧，瓶的留白',
        note: '沙色木板用盘、碗、瓶的轮廓组织六格背板。圆弧、三角和尺度线刻入木面，阶梯榫与抽屉上的不同器形呼应；以几何秩序替代旧款紫色，让器形本身成为装饰。',
        frame: '#967b59', edge: '#67543c', light: '#eddfc3', back: '#ded1b5',
        drawer: '#c5b28d', plaque: '#f0e3c8', ink: '#67543c', accent: '#67543c',
        materials: [['暖木榫框', '#967b59'], ['沙色木板', '#ded1b5'], ['阴刻线条', '#67543c']],
        details: [['器形构成', '盘、碗、瓶与几何刻线'], ['细磨木面', '木纤维、阴刻与尺度线'], ['异形抽屉', '左右器形呼应阶梯榫']]
      },
      {
        key: 'legacy', name: '传世纪念', short: '深木 · 金嵌', kicker: '深木留光，金线记一段传承',
        note: '深色木柜保留可读的纵向木纹与榫键，金嵌只沿转角、花枝和铭牌轻轻落笔。抽屉用暗木芯板、细金边和小铜扣，背板留下大块安静的空间，纪念感不等于满柜鎏金。',
        frame: '#503d31', edge: '#33291f', light: '#bea16a', back: '#77523c',
        drawer: '#4b3629', plaque: '#3d3026', ink: '#e0c793', accent: '#bea16a',
        materials: [['深色木柜', '#503d31'], ['温暖木纹', '#77523c'], ['细线金嵌', '#bea16a']],
        details: [['疏枝金嵌', '花枝与折角的细线金饰'], ['深木纹理', '纵向木理与明暗旧光'], ['纪念抽屉', '暗芯板、榫键与细金边']]
      }
    ];
    const SLOT_X = [44, 201];
    const SLOT_Y = [246, 374, 502];
    const DRAWER_X = [41, 198];
    const ARTIFACTS = ['青花盘', '彩陶罐', '玉璧', '青铜鼎', '白瓷瓶', '莲纹碗'];
    const esc = text => String(text).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
    const rect = (x, y, width, height, fill, stroke = 'none', radius = 0, sw = 1) =>
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    const line = (d, color, width = 1, opacity = 1) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const circle = (x, y, r, fill, stroke = 'none', sw = 1) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    const group = (x, y, scale, content, rotation = 0) =>
      `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})">${content}</g>`;
    const text = (x, y, value, color, size = 16) =>
      `<text class="scene-text" x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-size="${size}">${esc(value)}</text>`;
    const random = seed => {
      let value = seed >>> 0;
      return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
    };

    function spiral(color, phase = 0, width = 2.4) {
      const points = [];
      for (let i = 0; i <= 64; i++) {
        const angle = i / 64 * Math.PI * 4 + phase;
        const radius = .8 + i / 64 * 13;
        points.push(`${i ? 'L' : 'M'}${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius * .86 + Math.sin(i * 1.8) * .18).toFixed(2)}`);
      }
      return line(points.join(' '), color, width);
    }
    function fish(color) {
      return `<path d="M-20 0Q-6-14 14-1L24-10 21 2 25 11 12 4Q-6 15-20 0Z" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>
        ${circle(-11, -1, 1.6, color)}${line('M-5-8Q0 0-4 8M1-7L8 0 2 7M-15 1L-9 4', color, 1.6)}`;
    }
    function dancer(color) {
      return `${circle(0, -12, 3, color)}${line('M0-7L1 5M-14-5L-8-1 0-6 8-1 14-5M1 4L-6 14M1 4L8 14', color, 3.2)}
        ${line('M-3-6L-2 5 4 5 3-6', color, 1.3)}`;
    }
    function flower(color) {
      let petals = '';
      for (let i = 0; i < 6; i++) {
        petals += `<path transform="rotate(${i * 60})" d="M0-3C-10-6-10-18 0-15C10-18 10-6 0-3Z" fill="none" stroke="${color}" stroke-width="1.6"/>`;
      }
      return petals + circle(0, 0, 3, color) + circle(0, 0, 6, 'none', color, 1);
    }
    function vine(color) {
      return line('M-43 8C-28-19-11 20 3 0S31-19 44 3M-26 2C-39 3-39-9-30-10M21-4C14-19 32-22 32-12', color, 1.6) +
        `<path d="M-18 4Q-25-9-15-12Q-8-8-18 4M10-5Q3-14 2-1Q4 4 10-5M35 1Q45-12 46 0Q42 6 35 1" fill="${color}" opacity=".7"/>` +
        group(-3, -1, .5, flower(color));
    }
    function cloud(color) {
      return line('M-35 5C-45 5-46-6-35-9C-33-20-17-19-13-10C-4-20 8-12 5-5C24-16 31-6 27 1C43-4 44 9 31 10H-24C-33 10-35 6-27 1C-18-5-9 0-14 5M-13-10C-17-7-19-1-13 0M5-5C-2-3-1 4 5 3', color, 1.7);
    }
    function bamboo(color) {
      return line('M-3 34L0-33M9 34L11-23M-6 15L1 15M-4-4L2-4M-3-23L3-23M7 2L14 2M7 22L14 22', color, 1.8) +
        `<path d="M0-12Q-24-29-25-12Q-9-7 0-12M1 1Q22-20 26-17Q23-4 1 1M9 13Q-7-4-17 0Q-10 15 9 13M10-9Q23-30 32-31Q26-14 10-9" fill="${color}" opacity=".65"/>`;
    }
    function leiwen(color, count = 5) {
      let content = '';
      for (let i = 0; i < count; i++) {
        content += group(i * 16, 0, 1, line('M0 12V0H13V10H4V4H9V7M13 12H16', color, 1.25));
      }
      return content;
    }
    function taotie(color) {
      let halves = '';
      for (const mirror of [-1, 1]) {
        halves += `<g transform="scale(${mirror} 1)">
          ${line('M3-6L10-19 21-23 27-18 17-15 14-8M9-7L25-7 30 0 26 12 12 15 6 7M11-3L25-3 27 1 24 5 11 5ZM13 16L23 19 29 13M3 7L8 10 8 19 15 24 22 24', color, 2)}
          ${circle(19, 1, 2.6, color)}${line('M30-9L37-14 40-6 35 2 38 9 33 18', color, 1.6)}
        </g>`;
      }
      return halves + line('M0-17V16M-4 11L0 18 4 11M-5 22H5', color, 2.3);
    }
    function vesselOutline(kind, color) {
      if (kind === 0) return circle(0, 0, 24, 'none', color, 1.5) + circle(0, 0, 17, 'none', color, 1) + line('M-29 30H29M-29 27V33M29 27V33', color, 1);
      if (kind === 1) return line('M-29-10Q-22 18 0 20Q23 18 29-10M-29-10Q0-22 29-10Q0 2-29-10ZM-12 20V25H12V20M-33 30H33', color, 1.5);
      return line('M-9-29H9L7-18Q6-10 18-4Q29 4 23 19L17 27H-17L-23 19Q-29 4-18-4Q-6-10-7-18ZM-9-24H9M-18 31H18M-32-29V27M-35-29H-29M-35 27H-29', color, 1.5);
    }
    function goldBranch(color) {
      let content = line('M-40 25Q-14 10 2-4Q17-17 37-27M-15 9L-22-14M10-11L31-6', color, 1.2);
      for (const [x, y, rotation] of [[-20, -9, 0], [-3, 0, 30], [17, -18, 15], [29, -8, 70]]) {
        content += group(x, y, .27, flower(color), rotation);
      }
      return content + line('M-27 14Q-42 5-37 0Q-27 1-27 14M4-4Q-7-18-1-19Q8-13 4-4M23-21Q22-35 29-34Q33-28 23-21', color, 1);
    }

    function motif(theme, index = 0) {
      const color = theme.accent;
      switch (theme.key) {
        case 'pottery': return index % 3 === 0 ? spiral(color, .4) : index % 3 === 1 ? fish(color) : dancer(color);
        case 'ceramic': return index % 2 ? vine(color) : flower(color) + circle(0, 0, 23, 'none', color, 1);
        case 'jade': return index % 2 ? bamboo(color) : cloud(color);
        case 'bronze': return index % 2 ? group(-36, -7, 1, leiwen(color)) : taotie(color);
        case 'shapes': return vesselOutline(index % 3, color);
        case 'legacy': return goldBranch(color);
        default: return '';
      }
    }

    // Seeded marks give every view the same handworked surfaces without bitmap assets.
    function surfaceMarks(theme) {
      const rng = random(1243 + THEMES.findIndex(t=>t.key===theme.key) * 101);
      let speckles = '', grain = '';
      for (let i = 0; i < 70; i++) {
        const x = (rng() * 96).toFixed(2), y = (rng() * 80).toFixed(2);
        speckles += circle(x, y, (.25 + rng() * .65).toFixed(2), i % 3 ? theme.edge : theme.light);
      }
      if (theme.key === 'jade') {
        grain = line('M-7 13Q23 44 47 30T104 55M-3 17Q28 49 49 34T101 59M31-8Q18 8 31 23T40 86M66 17L55 26 61 34 54 48', theme.light, .8, .65);
      } else if (theme.key === 'bronze') {
        for (let i = 0; i < 12; i++) {
          const x = rng() * 90, y = rng() * 76;
          grain += `<path d="M${x} ${y}q8-8 16 1t-3 12q-17 4-13-13Z" fill="${i % 2 ? '#a6b69a' : '#2f5145'}" opacity=".12"/>`;
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const x = i * 10 + rng() * 3;
          grain += line(`M${x}-2Q${x - 4} 18 ${x + 1} 39T${x - 2} 84`, theme.edge, .65, .18);
          if (theme.key === 'pottery') {
            grain += line(`M${x} 12l5-7M${x + 1} 18l5-7M${x + 2} 24l5-7`, theme.edge, .55, .26);
          }
        }
      }
      return {speckles, grain};
    }
    function defs(theme, prefix) {
      const {speckles, grain} = surfaceMarks(theme);
      const stone = theme.key === 'jade';
      return `<defs>
        <linearGradient id="${prefix}-frame" x1="0" y1="0" x2="1" y2=".2">
          <stop offset="0" stop-color="${theme.light}" stop-opacity=".55"/>
          <stop offset=".12" stop-color="${theme.frame}"/><stop offset=".6" stop-color="${theme.frame}"/>
          <stop offset="1" stop-color="${theme.edge}" stop-opacity=".8"/>
        </linearGradient>
        <linearGradient id="${prefix}-panel" x1="0" y1="0" x2="${stone ? '1' : '.2'}" y2="1">
          <stop stop-color="${stone ? theme.light : theme.back}"/>
          <stop offset=".42" stop-color="${theme.back}"/>
          <stop offset=".72" stop-color="${stone ? '#d0dfc7' : theme.back}"/>
          <stop offset="1" stop-color="${theme.frame}" stop-opacity="${stone ? '.55' : '.35'}"/>
        </linearGradient>
        <linearGradient id="${prefix}-drawer" x1="0" y1="0" x2=".3" y2="1">
          <stop stop-color="${theme.drawer}"/><stop offset="1" stop-color="${theme.frame}"/>
        </linearGradient>
        <pattern id="${prefix}-grain" width="96" height="80" patternUnits="userSpaceOnUse">${grain}</pattern>
        <pattern id="${prefix}-sand" width="96" height="80" patternUnits="userSpaceOnUse"><g opacity="${theme.key === 'pottery' ? '.22' : '.11'}">${speckles}</g></pattern>
        <pattern id="${prefix}-paper" width="60" height="60" patternUnits="userSpaceOnUse">
          ${line('M2 9l10 1M32 28l16-1M12 51l7 1', '#b49a70', .5, .22)}
          ${circle(25, 13, .6, '#b49a70')}${circle(7, 35, .45, '#b49a70')}
        </pattern>
        <linearGradient id="${prefix}-wall" x1="0" y1="0" x2=".8" y2="1">
          <stop stop-color="#fff9e9"/><stop offset="1" stop-color="#e9d9b8"/>
        </linearGradient>
        <linearGradient id="${prefix}-porcelain" x1="0" y1="0" x2="1" y2=".2">
          <stop stop-color="#b6c6c4"/><stop offset=".28" stop-color="#faf9ec"/><stop offset=".65" stop-color="#e5ebdf"/><stop offset="1" stop-color="#a5baba"/>
        </linearGradient>
        <linearGradient id="${prefix}-clay" x1="0" y1="0" x2="1" y2=".2">
          <stop stop-color="#8e6343"/><stop offset=".32" stop-color="#d3b084"/><stop offset=".7" stop-color="#bb9060"/><stop offset="1" stop-color="#8d6242"/>
        </linearGradient>
        <linearGradient id="${prefix}-stone" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#e3e8c5"/><stop offset=".4" stop-color="#a8c0a0"/><stop offset=".7" stop-color="#d4ddbc"/><stop offset="1" stop-color="#799b80"/>
        </linearGradient>
        <linearGradient id="${prefix}-metal" x1="0" y1="0" x2="1" y2=".5">
          <stop stop-color="#385b4f"/><stop offset=".4" stop-color="#87977b"/><stop offset="1" stop-color="#365044"/>
        </linearGradient>
      </defs>`;
    }
    function coatedRect(x, y, width, height, fill, theme, prefix, radius = 1) {
      return rect(x, y, width, height, fill, theme.edge, radius, 1.3) +
        rect(x + 1, y + 1, width - 2, height - 2, `url(#${prefix}-grain)`, 'none', radius) +
        rect(x + 1, y + 1, width - 2, height - 2, `url(#${prefix}-sand)`, 'none', radius);
    }
    function plank(x, y, width, height, theme, prefix) {
      return coatedRect(x, y, width, height, `url(#${prefix}-frame)`, theme, prefix, 2) +
        line(`M${x + 2} ${y + 2}H${x + width - 2}`, theme.light, 1, .7) +
        line(`M${x + 2} ${y + height - 2}H${x + width - 2}`, theme.edge, 1, .6);
    }
    function band(theme, x, y, width, mode = 0) {
      let content = '';
      switch (theme.key) {
        case 'pottery': {
          content += line(`M${x} ${y - 8}Q${x + width / 2} ${y - 9} ${x + width} ${y - 7}M${x} ${y + 8}Q${x + width / 2} ${y + 10} ${x + width} ${y + 7}`, theme.accent, 1.6);
          const count = mode === 2 ? Math.floor(width / 25) : Math.floor(width / 27);
          for (let i = 0; i < count; i++) {
            const mark = mode === 1 ? fish(theme.accent) : mode === 2 ? dancer(theme.accent) : spiral(theme.accent, i * .2, 2.6);
            content += group(x + 14 + i * width / count, y + Math.sin(i * 2) * .55, mode === 1 ? .44 : .48, mark, i % 2 ? -3 : 2);
            if (mode === 2 && i < count - 1) {
              const start = x + 21 + i * width / count, end = x + 7 + (i + 1) * width / count;
              content += line(`M${start} ${y - 2}Q${(start + end) / 2} ${y - 1} ${end} ${y - 2}`, theme.accent, 1.5);
            }
          }
          return content;
        }
        case 'ceramic':
          for (let i = 0; i < Math.floor(width / 48); i++) content += group(x + 24 + i * 48, y, .55, vine(theme.accent));
          return content;
        case 'jade':
          for (let i = 0; i < Math.floor(width / 60); i++) content += group(x + 30 + i * 60, y, .45, cloud(theme.accent));
          return content;
        case 'bronze': return group(x, y - 5, .75, leiwen(theme.accent, Math.floor(width / 12)));
        case 'shapes':
          for (let i = 0; i < Math.floor(width / 18); i++) content += line(`M${x + i * 18} ${y + 4}l8-8 8 8M${x + i * 18 + 4} ${y + 4}h8`, theme.accent, .9, .6);
          return content;
        case 'legacy':
          return line(`M${x} ${y + 4}V${y - 4}H${x + 22}M${x + width - 22} ${y - 4}H${x + width}V${y + 4}`, theme.accent, 1.1);
        default: return '';
      }
    }

    function backPanel(theme, prefix, x, y, index) {
      let content = coatedRect(x, y, 145, 103, `url(#${prefix}-panel)`, theme, prefix);
      content += line(`M${x + 4} ${y + 100}V${y + 4}H${x + 141}`, theme.light, 1, .6);
      if (theme.key === 'pottery') {
        content += band(theme, x + 6, y + 13, 133, index % 2 ? 1 : 2);
        content += `<g opacity=".28">${group(x + 15, y + 62, .65, spiral(theme.accent, index * .2))}
          ${group(x + 128, y + 65, .65, spiral(theme.accent, 2 + index * .3))}</g>`;
        content += line(`M${x + 8} ${y + 32}l10-6m-10 10l10-6m-10 10l10-6M${x + 126} ${y + 88}l10-7m-10 12l10-7`, theme.edge, .65, .4);
      } else if (theme.key === 'ceramic') {
        content += `<g opacity=".28">${group(x + 73, y + 49, 1.6, motif(theme, 0))}</g>`;
        content += group(x + 72, y + 12, .8, vine(theme.accent));
      } else if (theme.key === 'jade') {
        content += `<g opacity=".32">${group(x + (index % 2 ? 125 : 20), y + 55, 1.15, bamboo(theme.accent))}
          ${group(x + 75, y + 19, .78, cloud(theme.accent))}</g>`;
        content += line(`M${x + 7} ${y + 3}Q${x + 52} ${y + 39} ${x + 95} ${y + 31}T${x + 139} ${y + 66}`, '#f7f9e7', 1, .35);
      } else if (theme.key === 'bronze') {
        content += band(theme, x + 8, y + 7, 128);
        content += `<g opacity=".28">${group(x + 72, y + 55, 1.45, taotie(theme.accent))}</g>`;
        for (const dx of [5, 140]) for (const dy of [5, 97]) content += circle(x + dx, y + dy, 1.1, theme.light);
      } else if (theme.key === 'shapes') {
        content += `<g opacity=".25">${group(x + 72, y + 50, 1.45, vesselOutline(index % 3, theme.accent))}</g>`;
        content += line(`M${x + 9} ${y + 13}h24v-5M${x + 115} ${y + 89}h21v-23`, theme.accent, .9, .5);
        content += circle(x + 128, y + 17, 7, 'none', theme.light, 1);
      } else {
        content += `<g opacity=".7">${group(x + (index % 2 ? 113 : 35), y + 31, .54, goldBranch(theme.accent), index % 2 ? 110 : 0)}</g>`;
        content += line(`M${x + 5} ${y + 25}V${y + 5}H${x + 28}M${x + 116} ${y + 98}H${x + 140}V${y + 75}`, theme.accent, .75, .7);
      }
      content += `<path d="M${x} ${y + 103}h145l7 9H${x - 7}Z" fill="${theme.drawer}" stroke="${theme.edge}" stroke-width="1.2"/>`;
      return `<g data-slot="${index + 1}">${content}</g>`;
    }
    function joinery(theme) {
      let content = '';
      if (theme.key === 'ceramic') {
        for (const x of [28, 347]) {
          content += rect(x, 254, 6, 354, '#edf1e8', theme.ink, 2, .6);
          for (let y = 276; y < 607; y += 62) content += group(x + 3, y, .16, vine(theme.accent), 90);
        }
        for (const y of [357, 485, 613]) content += rect(45, y, 291, 3, '#e9eee4', theme.ink, 1, .6);
      } else if (theme.key === 'jade') {
        for (const x of [31, 194, 350]) {
          for (let y = 273; y < (x === 194 ? 621 : 680); y += 46) {
            content += rect(x - 6, y, 12, 4, theme.light, theme.edge, 2, .6);
            content += line(`M${x - 4} ${y + 2}h8`, theme.frame, .8);
          }
          content += line(`M${x - 3} 249V${x === 194 ? 620 : 676}`, theme.light, 1, .35);
        }
      } else if (theme.key === 'bronze') {
        for (const x of [25, 337]) for (const y of [246, 352, 480, 608, 680]) {
          content += `<path d="M${x} ${y}h17v5h-12v13h-5Z" fill="${theme.edge}" stroke="${theme.accent}" stroke-width=".75"/>`;
          content += circle(x + 3, y + 3, 1.2, theme.light) + circle(x + 13, y + 3, 1.1, theme.light);
        }
        for (const y of [357, 485, 613]) content += band(theme, 50, y, 281);
      } else if (theme.key === 'shapes') {
        for (const x of [24, 340]) for (const y of [249, 377, 505]) {
          content += `<path d="M${x} ${y}h17v4h-4v4h-4v4h-9Z" fill="${theme.drawer}" stroke="${theme.edge}" stroke-width=".8"/>`;
        }
        for (const y of [357, 485, 613]) content += band(theme, 52, y, 280);
      } else if (theme.key === 'pottery') {
        for (const x of [31, 194, 350]) for (const y of [258, 360, 488, 616, 687]) {
          if (x === 194 && y > 620) continue;
          content += circle(x, y, 2.7, theme.edge) + line(`M${x - 1} ${y - 1}l2 2`, theme.light, .8, .55);
        }
        for (const x of [30, 350]) for (let y = 277; y < 615; y += 30) {
          content += line(`M${x - 3} ${y}l6-5m-6 9l6-5m-6 9l6-5`, theme.accent, .9, .55);
        }
      } else {
        for (const x of [29, 343]) for (const y of [250, 357, 485, 613, 684]) {
          content += rect(x, y, 8, 8, theme.back, theme.edge, 1, .7);
          content += line(`M${x + 2} ${y + 2}h4v4`, theme.accent, .8);
        }
        for (const y of [357, 485, 613]) content += band(theme, 48, y, 291);
        content += line('M28 254V675M353 254V675', theme.accent, .6, .55);
      }
      return content;
    }
    function drawer(theme, prefix, x, index) {
      let content = coatedRect(x, 630, 146, 47, `url(#${prefix}-frame)`, theme, prefix, 2);
      content += coatedRect(x + 8, 637, 130, 31, `url(#${prefix}-drawer)`, theme, prefix, theme.key === 'jade' ? 6 : 1);
      const center = x + 73;
      switch (theme.key) {
        case 'pottery':
          content += band(theme, x + 14, 652, 118, 1);
          content += rect(center - 4, 642, 8, 18, theme.edge, theme.light, 3, .6);
          content += circle(center, 647, 1.4, theme.light);
          break;
        case 'ceramic':
          content += rect(x + 10, 639, 126, 27, '#f2f4e9', theme.ink, 1, .7);
          content += group(x + 40, 653, .59, vine(theme.accent)) + group(x + 111, 653, .55, vine(theme.accent), 180);
          content += circle(center, 652, 5, '#edf1e8', theme.ink, 1) + circle(center - 1, 650, 1.4, '#fffdf4');
          break;
        case 'jade':
          content += group(x + 33, 653, .36, cloud(theme.accent)) + group(x + 112, 653, .36, cloud(theme.accent));
          content += `<ellipse cx="${center}" cy="652" rx="9" ry="5" fill="url(#${prefix}-stone)" stroke="${theme.edge}" stroke-width=".8"/>`;
          content += line(`M${center - 5} 650q5-3 10 0`, '#f6f9e7', 1, .7);
          break;
        case 'bronze':
          content += group(x + 31, 653, .39, taotie(theme.accent)) + group(x + 115, 653, .39, taotie(theme.accent));
          content += circle(center, 647, 3, theme.light) + circle(center, 654, 6, 'none', theme.light, 2);
          for (const dx of [5, 141]) content += circle(x + dx, 635, 1.3, theme.light) + circle(x + dx, 672, 1.3, theme.light);
          break;
        case 'shapes':
          content += group(x + 31, 652, .34, vesselOutline(index ? 2 : 0, theme.accent));
          content += line(`M${x + 98} 642h22v6h9m-31 14h31v-6h-8`, theme.accent, 1.1);
          content += rect(center - 10, 648, 20, 6, theme.edge, theme.light, 2, .5);
          break;
        case 'legacy':
          content += rect(x + 10, 639, 126, 27, theme.drawer, theme.accent, 1, .7);
          content += group(x + 34, 653, .35, goldBranch(theme.accent)) + group(x + 113, 653, .35, goldBranch(theme.accent), 180);
          content += rect(center - 3, 645, 6, 13, theme.accent, theme.edge, 2, .6);
          content += circle(center, 649, 1.3, '#ead5ab');
          break;
      }
      return `<g data-drawer="${index + 1}">${content}</g>`;
    }
    function plaque(theme, prefix) {
      let content = '';
      if (theme.key === 'ceramic') {
        content = `<path d="M145 218Q135 216 139 226Q130 236 144 240L152 247H240L248 240Q261 235 251 226Q254 215 244 218L237 211H152Z" fill="${theme.plaque}" stroke="${theme.ink}" stroke-width="1.4"/>`;
        content += line('M149 222l7-6h78l7 6M150 240h91', theme.ink, .7, .5);
        content += group(148, 230, .2, flower(theme.accent)) + group(243, 230, .2, flower(theme.accent));
      } else if (theme.key === 'pottery') {
        content = `<path d="M139 213L250 215 253 242 247 247 137 244 135 220Z" fill="${theme.plaque}" stroke="${theme.edge}" stroke-width="1.6"/>`;
        content += line('M142 219Q192 216 246 221M142 240Q190 244 246 239', theme.ink, 1.2, .65);
        content += group(145, 230, .26, spiral(theme.accent)) + group(245, 230, .26, spiral(theme.accent, 1));
      } else if (theme.key === 'bronze') {
        content = `<path d="M143 212H247L254 220V239L247 247H143L136 239V220Z" fill="${theme.plaque}" stroke="${theme.edge}" stroke-width="2"/>`;
        content += rect(143, 217, 104, 24, theme.plaque, theme.edge, 1, .6);
        for (const x of [141, 249]) content += circle(x, 222, 1.5, theme.edge) + circle(x, 237, 1.5, theme.edge);
      } else if (theme.key === 'shapes') {
        content = `<path d="M141 216H155V212H235V216H249V243H235V247H155V243H141Z" fill="${theme.plaque}" stroke="${theme.edge}" stroke-width="1.5"/>`;
        content += line('M146 224v-4h9M244 235v4h-9', theme.accent, 1);
      } else {
        content = coatedRect(136, 212, 118, 35, theme.key === 'jade' ? `url(#${prefix}-stone)` : theme.frame, theme, prefix, theme.key === 'jade' ? 9 : 4);
        content += rect(142, 217, 106, 24, theme.plaque, theme.accent, theme.key === 'jade' ? 7 : 1, .8);
        if (theme.key === 'jade') content += group(148, 230, .15, cloud(theme.accent)) + group(242, 230, .15, cloud(theme.accent));
      }
      return `<g data-part="plaque">${content}${text(195, 235, theme.name, theme.ink, theme.name.length > 3 ? 18 : 20)}</g>`;
    }

    function artifact(index, prefix) {
      const porcelain = `url(#${prefix}-porcelain)`, clay = `url(#${prefix}-clay)`;
      const stone = `url(#${prefix}-stone)`, metal = `url(#${prefix}-metal)`;
      let content = '';
      switch (index) {
        case 0:
          content = `<ellipse cx="0" cy="-38" rx="41" ry="37" fill="${porcelain}" stroke="#627c86" stroke-width="1.2"/>
            <ellipse cx="0" cy="-38" rx="35" ry="31" fill="#edf2e9" stroke="#456d86" stroke-width="1.4"/>
            <ellipse cx="0" cy="-38" rx="28" ry="25" fill="none" stroke="#456d86" stroke-width=".6"/>`;
          content += group(0, -38, .95, flower('#315b7b'));
          for (let i = 0; i < 10; i++) {
            const angle = i * Math.PI / 5;
            content += group(Math.cos(angle) * 32, -38 + Math.sin(angle) * 28, .2, vine('#315b7b'), i * 36 + 90);
          }
          content += line('M-19-2h38M-15-5v3M15-5v3', '#7d6548', 2);
          break;
        case 1:
          content = `<path d="M-12-78H12L13-66Q34-61 34-39Q34-17 20-4L15 0H-15L-20-4Q-34-17-34-39Q-34-61-13-66Z" fill="${clay}" stroke="#755035" stroke-width="1.4"/>
            <ellipse cx="0" cy="-77" rx="13" ry="3" fill="#6c5137" stroke="#a87e50" stroke-width="1.2"/>
            <path d="M-28-58Q0-52 28-58M-34-43Q0-36 34-43M-26-14Q0-10 26-14" fill="none" stroke="#46362a" stroke-width="2.7"/>`;
          content += group(-14, -30, .75, spiral('#46362a', .3, 2.9)) + group(15, -30, .75, spiral('#46362a', 1.1, 2.9));
          content += group(0, -59, .35, fish('#46362a'));
          for (let i = 0; i < 6; i++) content += line(`M${-22 + i * 8}-9l3-3`, '#78563a', .6, .6);
          break;
        case 2:
          content = `<path d="M0-77A37 37 0 1 1 0-3A37 37 0 1 1 0-77ZM0-50A10 10 0 1 0 0-30A10 10 0 1 0 0-50Z" fill="${stone}" fill-rule="evenodd" stroke="#709078" stroke-width="1.2"/>`;
          content += circle(0, -40, 32, 'none', '#e7ecd0', .8) + circle(0, -40, 15, 'none', '#6a957a', .8);
          for (let i = 0; i < 16; i++) {
            const angle = i * Math.PI / 8;
            content += group(Math.cos(angle) * 24, -40 + Math.sin(angle) * 24, .21, spiral('#789a7f', 0, 2), i * 22.5);
          }
          content += line('M-22-65q8 17 5 26M19-15q-8-14-4-24M-18-2h36', '#eef0d8', .8, .7);
          content += line('M-18-1h36M-14-5v4M14-5v4', '#7d6548', 2);
          break;
        case 3:
          content = line('M-24-53V-73H-10V-53M10-53V-73H24V-53', '#6c8069', 4) +
            `<path d="M-37-52H37L31-23Q23-13 0-13Q-23-13-31-23Z" fill="${metal}" stroke="#344f42" stroke-width="1.4"/>
            <ellipse cx="0" cy="-52" rx="38" ry="7" fill="#4f6857" stroke="#aaac83" stroke-width="1.1"/>
            <path d="M-24-19L-26 0H-17L-12-15M24-19L26 0H17L12-15M-4-14L-5-2H5L4-14" fill="${metal}" stroke="#344f42" stroke-width="1.2"/>`;
          content += group(0, -34, .7, taotie('#b4ae7e')) + group(-28, -46, .65, leiwen('#a6a278', 5));
          content += circle(-25, -29, 2, '#95ad8d') + circle(23, -22, 2.8, '#8ca887');
          break;
        case 4:
          content = `<path d="M-10-83H10L8-58Q7-50 22-39Q35-25 28-10L20-1H-20L-28-10Q-35-25-22-39Q-7-50-8-58Z" fill="${porcelain}" stroke="#819390" stroke-width="1.3"/>
            <ellipse cx="0" cy="-82" rx="10" ry="2.5" fill="#c4d0c6" stroke="#829792" stroke-width=".9"/>`;
          content += group(0, -26, .8, vine('#879d95')) + line('M-8-67h16M-20-5h40M-25-25q-6 13 3 20', '#fffdf0', 1.5, .8);
          break;
        case 5:
          content = `<path d="M-40-36Q-32-7-17-4H17Q32-7 40-36Z" fill="${porcelain}" stroke="#66878a" stroke-width="1.3"/>
            <ellipse cx="0" cy="-36" rx="40" ry="10" fill="#edf1e4" stroke="#4c7584" stroke-width="1.2"/>
            <ellipse cx="0" cy="-36" rx="33" ry="6.5" fill="none" stroke="#4c7584" stroke-width=".8"/>
            <path d="M-16-4v4h32v-4" fill="#c1d0c6" stroke="#66878a" stroke-width="1.1"/>`;
          for (let i = 0; i < 5; i++) {
            content += `<path d="M${-27 + i * 13}-26q-4 12 3 18q8-6 3-18q-3 5-6 0Z" fill="none" stroke="#426c7c" stroke-width="1.2"/>`;
          }
          content += line('M-32-28q32 9 64 0', '#426c7c', 1.3);
          break;
      }
      return `<g data-artifact="${index + 1}"><title>${ARTIFACTS[index]}，程序绘制的器物示意</title>${content}</g>`;
    }

    function cabinet(theme, prefix, showArtifacts = true) {
      let content = `<path d="M22 232L39 215H366L370 686 350 705H22Z" fill="${theme.edge}" stroke="${theme.edge}" stroke-width="1.5"/>`;
      content += line('M358 238l6-7v447l-7 9', theme.light, .8, .35);
      content += coatedRect(30, 232, 323, 450, theme.frame, theme, prefix, 3);
      for (let row = 0; row < SLOT_Y.length; row++) for (let col = 0; col < SLOT_X.length; col++) {
        content += backPanel(theme, prefix, SLOT_X[col], SLOT_Y[row], row * 2 + col);
      }
      content += plank(22, 226, 335, 21, theme, prefix) + plank(24, 680, 333, 17, theme, prefix);
      content += plank(24, 244, 15, 438, theme, prefix) + plank(344, 244, 13, 438, theme, prefix) + plank(188, 245, 13, 381, theme, prefix);
      for (const y of [352, 480, 608]) content += plank(37, y, 308, 11, theme, prefix);
      content += joinery(theme);
      content += band(theme, 41, 236, 90) + band(theme, 259, 236, 85);
      for (let index = 0; index < DRAWER_X.length; index++) content += drawer(theme, prefix, DRAWER_X[index], index);
      content += plank(20, 698, 22, 10, theme, prefix) + plank(334, 698, 22, 10, theme, prefix);
      content += plaque(theme, prefix);
      if (showArtifacts) {
        for (let index = 0; index < 6; index++) {
          const x = index % 2 ? 273 : 116, baseline = 340 + Math.floor(index / 2) * 128;
          content += `<ellipse cx="${x}" cy="${baseline - 1}" rx="35" ry="3" fill="${theme.edge}" opacity=".18"/>`;
          content += group(x, baseline, 1, artifact(index, prefix));
          content += rect(x - 37, baseline + 18, 74, 14, '#f5ead4', '#b7a180', 2, .6) + text(x, baseline + 29, ARTIFACTS[index], '#4f4031', 12);
        }
      }
      return `<g data-cabinet="${theme.key}" stroke-linejoin="round">${content}</g>`;
    }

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
