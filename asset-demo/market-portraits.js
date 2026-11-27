/* Merchant portraits drawn against the approved homepage restorer:
   rounded cranial volume, low slender eyes, three-quarter face and sepia ink. */
(() => {
  const colors=[
    {robe:'#8d9b7d',light:'#bcc5a3',dark:'#65765e',hair:'#ada997',hairLight:'#d5ceba',ink:'#726a57'},
    {robe:'#7a9d99',light:'#b6cac1',dark:'#4f7775',hair:'#514538',hairLight:'#75634d',ink:'#514335'},
    {robe:'#a68b9b',light:'#d0bac2',dark:'#796275',hair:'#514238',hairLight:'#76604c',ink:'#554033'},
    {robe:'#cdad8c',light:'#edd6b4',dark:'#a5836c',hair:'#534738',hairLight:'#7b6851',ink:'#554335'}
  ];
  function eye(x,y,width,young=false,male=false){
    return `<g transform="translate(${x} ${y}) scale(${width/20} 1)">
      <path d="M0 0Q9-1 20-2Q16 6 8 6Q3 5 0 0Z" fill="#fff4df"/>
      <path d="M7 .2Q9-1 14-1L15 3Q14 7 10 6Q6 6 7 .2Z" fill="#796548"/>
      <path d="M10 0Q12-1 14 0L14 3Q13 5 11 5Q9 3 10 0Z" fill="#34362b"/>
      <path d="M0 0Q8 1 20-2" fill="none" stroke="#563e31" stroke-width="1.8" stroke-linecap="round"/>
      ${male?'':'<path d="M0 0L-1.5-2M2 .5L.7-1.5" stroke="#563e31" stroke-width=".9" stroke-linecap="round"/>'}
      <path d="M4 6Q11 8 17 4" fill="none" stroke="#b48d6f" stroke-width=".65"/>
      <path d="M9 1L12 1" stroke="#fff4df" stroke-width="1.1"/>
      ${young?'<path d="M5 8Q12 9 16 6" stroke="#e2b7a0" stroke-width="1" fill="none"/>':''}
      </g>`;
  }
  function head(i,p,c){
    const elder=i===0,male=i<2,young=i===3;
    const face=elder?
      'M104 91Q121 73 148 77Q166 82 175 100L173 124Q171 141 151 153Q130 155 111 138L103 115Z':
      i===1?'M103 89Q121 72 146 77Q165 82 173 102L172 125Q164 144 146 153Q125 150 110 135L102 112Z':
      young?'M103 89Q118 72 145 77Q164 84 173 105L173 121Q169 139 147 153Q127 152 111 137L102 115Z':
      'M103 88Q119 71 145 77Q163 83 173 104L172 123Q166 142 148 153Q128 150 110 135L102 113Z';
    const bun=[
      `<path d="M105 51Q99 38 109 30Q126 21 137 32Q145 42 132 52Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.3"/>
        <path d="M108 40Q118 31 130 37M108 46Q120 36 133 43" fill="none" stroke="${c.hairLight}" stroke-width="1.4"/>`,
      `<path d="M107 50L108 29Q115 19 130 26L137 47Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.5"/>
        <path d="M114 29Q123 26 130 32M114 38L132 40" fill="none" stroke="${c.hairLight}" stroke-width="1.2"/>
        <path d="M106 46L140 49" stroke="#8f805e" stroke-width="4"/>`,
      `<path d="M103 52Q86 39 101 23Q117 11 133 24Q148 39 132 54Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.5"/>
        <path d="M100 28Q114 18 127 29Q135 40 125 45M98 39Q108 30 124 35M102 48Q112 40 129 43" fill="none" stroke="${c.hairLight}" stroke-width="1.5"/>
        <path d="M94 48L142 54" stroke="#c5b089" stroke-width="2.8"/><path d="M138 52L155 56" stroke="#8e7c55" stroke-width="1.4"/>
        <circle cx="155" cy="56" r="3.2" fill="#a4baad" stroke="#677e73"/>`,
      `<path d="M101 53Q91 38 104 27Q121 16 134 31Q142 43 129 55Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.5"/>
        <path d="M103 35Q116 24 128 36M102 45Q116 34 131 44" fill="none" stroke="${c.hairLight}" stroke-width="1.5"/>
        <path d="M94 51Q111 45 133 54" stroke="#c0c5a0" stroke-width="2.5" fill="none"/>
        <g transform="translate(101 50)"><path d="M0 0Q-13-9-12 0Q-10 7 0 0Q-4-13 4-10Q11-6 0 0Q13-3 11 5Q7 12 0 0Q3 14-5 10Q-10 6 0 0" fill="#e8ceaf" stroke="#a9916b" stroke-width=".8"/><circle r="2.5" fill="#b29556"/></g>`
    ][i];
    const brows=elder?
      `<path d="M117 109Q128 108 137 105M152 105Q161 99 168 100" fill="none" stroke="#ddd4b9" stroke-width="3" stroke-linecap="round"/>`:
      male?`<path d="M115 108Q125 108 137 104L136 107Q126 112 115 111Z" fill="${c.ink}"/><path d="M151 104Q159 99 167 100L166 103L151 107Z" fill="${c.ink}"/>`:
        `<path d="M116 109Q126 109 137 105Q127 112 116 111Z" fill="${c.ink}"/><path d="M151 105Q159 100 166 101Q160 104 151 107Z" fill="${c.ink}"/>`;
    const eyes=elder?
      `<path d="M117 119Q125 113 136 116M152 114Q160 108 167 111" fill="none" stroke="#77604b" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M113 119L116 122M137 120L140 123M166 115L170 116M116 127Q127 131 136 126M153 123Q160 125 166 121" fill="none" stroke="#ba9579" stroke-width=".8"/>`:
      `${eye(117,119,male?19:20,young,male)}${eye(152,115,male?13:12,young,male)}`;
    const nose=elder?
      '<path d="M150 115Q148 123 151 129Q157 133 162 128" fill="none" stroke="#b18b6c" stroke-width="1" stroke-linecap="round"/><path d="M147 129Q150 126 152 129" stroke="#b18b6c" stroke-width=".8" fill="none"/>':
      '<path d="M154 120Q154 126 157 129Q156 131 152 131" fill="none" stroke="#b88e70" stroke-width=".8" stroke-linecap="round"/><path d="M149 131L152 131" stroke="#977454" stroke-width=".75"/><path d="M155 124L155 127" stroke="#fff0d4" stroke-width="1.5"/>';
    const mouth=elder?
      `<path d="M134 138Q147 130 157 135L166 133Q164 143 151 142Q142 146 133 141Z" fill="#e9dfc8"/>
        <path d="M129 141Q131 157 146 167Q164 157 169 137L159 144L151 143L139 148Z" fill="#c9c1ad" stroke="#aaa08c" stroke-width=".8"/>
        <path d="M141 141Q150 145 159 139" stroke="#96745c" stroke-width="1" fill="none"/><path d="M138 152Q145 163 150 162M155 148L158 153" fill="none" stroke="#e7dfc9" stroke-width="1.4"/>`:
      `<path d="M143 141Q150 138 155 140Q149 144 144 143Z" fill="${male?'#b58b72':young?'#ca9980':'#bb8778'}" opacity=".7"/>
        <path d="M143 141Q149 142 155 140" stroke="#976e55" stroke-width=".7" fill="none" stroke-linecap="round"/>
        <path d="M147 146L151 145" stroke="#fff0d5" stroke-width="1"/>`;
    return `<g data-face-reference="homepage-restorer" stroke-linejoin="round">
      ${bun}
      <path d="M89 109Q78 87 85 68Q92 46 122 46Q153 45 172 67Q183 83 173 109L162 120L102 128Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.5"/>
      <path d="${face}" fill="url(#${p}-skin)" stroke="#997552" stroke-width="1.2"/>
      <path d="M104 109Q109 136 132 149Q117 143 107 131L101 114Z" fill="#d7b495" opacity=".55"/>
      <path d="M166 106Q173 121 165 135L151 149Q164 141 172 124Z" fill="#e9c3a2" opacity=".45"/>
      <ellipse cx="125" cy="130" rx="12" ry="6.5" fill="url(#${p}-cheek)"/>
      <ellipse cx="161" cy="125" rx="6" ry="5" fill="url(#${p}-cheek)"/>
      <path d="M104 111Q93 100 91 109Q89 119 104 126L107 122" fill="url(#${p}-skin)" stroke="#9f7958" stroke-width="1.1"/>
      <path d="M96 109Q101 111 102 117M96 113L100 120" fill="none" stroke="#b58d6b" stroke-width=".8"/>
      <path d="M90 103Q81 84 89 65Q98 45 126 47Q161 47 176 76Q181 90 171 105Q169 86 154 79Q144 81 137 94Q119 110 104 109L106 124L100 121L98 108Z" fill="${c.hair}" stroke="${c.ink}" stroke-width="1.3"/>
      <path d="M93 70Q100 51 125 53Q145 53 156 65Q132 58 111 71Z" fill="${c.hairLight}" opacity=".55"/>
      <path d="M88 84Q95 98 111 100Q99 103 93 103Z" fill="#302c27" opacity=".25"/>
      <path d="M105 59Q98 78 116 85Q131 90 148 72Q137 93 119 95Q104 91 99 76Z" fill="${c.hairLight}" opacity=".34"/>
      <path d="M137 54Q163 60 169 78Q167 73 157 70Q152 60 137 54Z" fill="${c.hairLight}" opacity=".4"/>
      <path d="M91 76Q93 58 110 54M93 83Q103 101 121 98M96 66Q95 87 119 90Q136 87 147 76M106 56Q106 77 126 81M124 52Q143 60 143 74M149 58Q163 70 168 91M101 102Q123 106 137 92" fill="none" stroke="${c.ink}" stroke-width="1" opacity=".7"/>
      <path d="M94 64Q102 52 116 51M104 62Q110 72 124 75M149 60Q162 73 167 87" fill="none" stroke="${c.hairLight}" stroke-width="1.1" opacity=".75"/>
      ${elder?'<path d="M117 91Q130 85 140 85M115 96Q125 92 135 91" stroke="#c59f80" stroke-width=".7" opacity=".65" fill="none"/>':''}
      ${brows}${eyes}${nose}${mouth}
      ${i===2?'<circle cx="99" cy="127" r="2" fill="#c6a578" stroke="#8e7653" stroke-width=".6"/><path d="M99 129V135" stroke="#ad976b" stroke-width=".8"/><ellipse cx="99" cy="137" rx="1.8" ry="2.7" fill="#b6c6ac" stroke="#7f9376" stroke-width=".6"/>':''}
      ${young?'<path d="M100 126L100 132" stroke="#ab9469" stroke-width=".8"/><circle cx="100" cy="133" r="1.8" fill="#d4c5a0"/>':''}
      </g>`;
  }
  function draw(index){
    const i=((index%4)+4)%4,c=colors[i],p=`merchant-${i}`,woman=i>1;
    return `<svg class="market-npc-portrait" data-portrait="${i}" viewBox="0 0 260 390" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
      <linearGradient id="${p}-robe" x2=".85" y2=".5"><stop stop-color="${c.dark}"/><stop offset=".25" stop-color="${c.robe}"/><stop offset=".55" stop-color="${c.light}"/><stop offset="1" stop-color="${c.robe}"/></linearGradient>
      <linearGradient id="${p}-sleeve" x2=".7" y2="1"><stop stop-color="${c.light}"/><stop offset=".55" stop-color="${c.robe}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
      <radialGradient id="${p}-skin" cx=".65" cy=".3" r=".85"><stop stop-color="#fff2d8"/><stop offset=".68" stop-color="${i===0?'#f0d6b5':'#f8e3c1'}"/><stop offset="1" stop-color="#dcb596"/></radialGradient>
      <radialGradient id="${p}-cheek"><stop stop-color="#d29b80" stop-opacity=".28"/><stop offset="1" stop-color="#d29b80" stop-opacity="0"/></radialGradient>
      </defs>
      <g stroke="#75624b" stroke-width="1.35" stroke-linejoin="round">
      <path d="M82 324L78 377H112L127 327M137 327L145 379H179L172 324" fill="${c.dark}"/>
      <path d="M82 374Q98 367 111 377L111 386H70Q69 380 82 374M146 376Q161 369 176 376L187 386H146Z" fill="#655a46"/>
      <path d="M103 150Q78 153 66 172Q48 214 46 282L59 350Q123 371 196 347L209 277Q208 206 191 175Q179 156 158 151Z" fill="url(#${p}-robe)"/>
      <path d="M120 131L118 156L138 180L155 154L151 134" fill="url(#${p}-skin)" stroke="#b79473"/>
      <path d="M114 147L100 158L133 205L164 156L154 147L136 178Z" fill="#eee9d5"/>
      <path d="M107 161L135 196L157 159" fill="none" stroke="#bfbba7" stroke-width="1.6"/>
      <path d="M103 160L132 201L122 348L138 352L146 204L170 161L161 154L137 190L116 150Z" fill="${c.dark}" stroke="none" opacity=".7"/>
      <path d="M67 204Q52 246 58 285L91 317L104 264L80 235Z" fill="${c.dark}" stroke="none" opacity=".34"/>
      <path d="M162 171Q175 192 176 211L164 223L162 249Q188 244 191 221L182 187Z" fill="${c.light}" stroke="none" opacity=".45"/>
      <path d="M73 179Q58 213 58 246L86 272L122 246L111 223L86 236L91 201" fill="url(#${p}-sleeve)"/>
      <path d="M185 181Q199 214 199 250L176 274L141 247L151 224L175 239L169 202" fill="url(#${p}-sleeve)"/>
      <path d="M82 254L110 232L122 251L96 276Z" fill="#e4dbc0"/><path d="M175 254L152 235L141 253L162 277Z" fill="#e4dbc0"/>
      <path d="M99 253Q107 239 121 237L133 239L140 247L137 254L116 258L109 267Z" fill="url(#${p}-skin)" stroke="#b29170"/>
      <path d="M162 260Q153 244 142 242L133 243L125 251L126 259L144 263L155 270Z" fill="url(#${p}-skin)" stroke="#b29170"/>
      <path d="M121 246L135 250M119 251L132 254M143 248L133 257M147 252L137 260" fill="none" stroke="#bd9877" stroke-width=".75"/>
      <path d="M61 210Q70 222 80 229M64 259Q75 276 92 280M193 214L180 235M192 262L175 283M85 288L75 340M99 297L93 349M155 293Q161 319 174 344M182 296L190 335" fill="none" stroke="${c.dark}" stroke-width="1.6" opacity=".65"/>
      <path d="M73 216Q77 241 97 245M71 267L84 273M186 224L174 245M107 280L101 316" fill="none" stroke="${c.light}" stroke-width="2.5" opacity=".8"/>
      <path d="M79 288Q134 302 180 286L178 298Q133 311 81 302Z" fill="${c.dark}" opacity=".85" stroke="none"/>
      <rect x="140" y="295" width="11" height="11" rx="2" fill="#b6a074" stroke="#8d7b54"/><path d="M146 308V332" stroke="#bca570" stroke-width="2"/>
      ${woman?`<g fill="none" stroke="#e7d9bc" stroke-width="1" opacity=".7"><path d="M161 190Q172 183 179 190Q176 198 166 195Q170 179 177 180M166 197L158 208M168 200Q175 199 179 206Q171 212 168 200"/><path d="M76 307Q87 304 89 314Q80 318 76 307M81 316L77 327M81 321Q90 320 93 328"/></g>`:''}
      </g>${head(i,p,c)}</svg>`;
  }
  window.MarketPortraits={draw};
})();
