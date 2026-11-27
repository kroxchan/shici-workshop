/* Native illustrations extend the approved warm paper, blue porcelain and wood palette. */
(() => {
  const SVG=(body,view='0 0 260 390')=>`<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  function npc(index){
    const portrait=window.__MARKET_NPC_IMAGES?.[index];
    if(portrait)return `<img class="market-npc-portrait" data-portrait="${index}" src="${portrait}" alt="" width="520" height="780" decoding="async" draggable="false">`;
    if(window.MarketPortraits)return window.MarketPortraits.draw(index);
    const suits=['#899e83','#6b9fa3','#b090a0','#d39778'],hair=['#a5a595','#514a41','#55483d','#5b493e'];
    const elder=index===0, woman=index>1;
    const silhouette=woman?'M90 165Q65 168 54 192L45 261L56 330L82 365H181L206 337L212 265L201 195Q191 174 169 165Z':'M88 165Q66 171 53 197L42 279L56 329L80 367H180L204 330L217 274L204 196Q191 174 170 165Z';
    const coiffure=elder?
      '<path d="M87 85Q71 55 102 44Q143 26 170 55L176 92L160 74Q127 56 99 85Z" fill="#b9b6a2"/><path d="M82 81Q72 57 86 48M92 64Q107 43 130 45M142 47Q164 53 173 74" fill="none" stroke="#e5dec4" stroke-width="2"/>' :
      index===1?'<path d="M83 84Q74 45 102 40L103 25Q126 10 148 28L151 42Q183 49 177 88L165 80Q143 72 136 56Q117 74 88 86Z" fill="#514a41"/><path d="M98 45Q127 51 156 42M112 27Q132 33 145 28M94 66Q114 67 132 57" fill="none" stroke="#80705b" stroke-width="1.4"/><path d="M95 42L163 41" stroke="#6d6250" stroke-width="5"/>' :
      index===2?'<ellipse cx="123" cy="43" rx="24" ry="25" fill="#55483d"/><path d="M82 93Q67 53 104 43Q140 27 167 56Q181 69 175 98L165 112L162 81Q137 79 127 58Q109 83 86 88Z" fill="#55483d"/><path d="M92 70Q106 61 116 52M101 83Q121 69 126 55M139 52Q161 65 168 83M110 38Q123 20 138 36" fill="none" stroke="#8c775f" stroke-width="1.4"/><path d="M102 36L150 43" stroke="#c9b389" stroke-width="3"/><circle cx="150" cy="43" r="5" fill="#7798a5" stroke="#506e7d"/>' :
      '<path d="M81 100Q70 51 106 45Q140 27 165 56Q184 79 171 109L160 97L159 77Q135 77 124 57Q109 79 88 84L91 109Z" fill="#5b493e"/><ellipse cx="103" cy="45" rx="16" ry="16" fill="#5b493e"/><ellipse cx="161" cy="56" rx="14" ry="16" fill="#5b493e"/><path d="M94 72Q109 62 121 53M132 48Q154 58 165 81" fill="none" stroke="#977b61" stroke-width="1.4"/><path d="M90 54Q127 31 169 66" fill="none" stroke="#c6ac84" stroke-width="3"/><path d="M99 51L95 42L107 46L114 38L117 49L124 54L113 58L111 67L105 59L95 58Z" fill="#d7bba1" stroke="#9a7757" stroke-width="1"/>';
    const face=`<path d="M84 85Q86 58 127 59Q167 60 176 86L175 116Q171 151 131 164Q92 154 85 123Z" fill="url(#npc-skin-${index})" stroke="#a38268" stroke-width="1.2"/>
      <path d="M90 115Q97 144 130 158" fill="none" stroke="#dbb59a" stroke-width="3" opacity=".28"/>
      <ellipse cx="102" cy="126" rx="13" ry="7" fill="url(#npc-blush-${index})"/><ellipse cx="161" cy="124" rx="12" ry="7" fill="url(#npc-blush-${index})"/>
      <path d="M130 109Q125 119 129 121L134 121" fill="none" stroke="#c79d7e" stroke-width="1.1" stroke-linecap="round"/>`;
    const eyes=elder?
      '<path d="M95 108Q106 98 117 108M144 108Q155 98 166 108" fill="none" stroke="#736254" stroke-width="2.4" stroke-linecap="round"/><path d="M95 94Q107 89 118 93M143 93Q155 88 166 94" fill="none" stroke="#b9b7a2" stroke-width="4" stroke-linecap="round"/><path d="M94 113L99 116M163 113L168 116" fill="none" stroke="#bd9f81" stroke-width="1"/>' :
      '<path d="M96 104Q106 97 118 104Q115 117 101 114Z" fill="#fff5e5" stroke="#7d5e50" stroke-width="1.4"/><ellipse cx="109" cy="107" rx="5.4" ry="7" fill="#9a795e"/><ellipse cx="109" cy="108" rx="3.2" ry="5" fill="#4a4037"/><circle cx="111" cy="104" r="2" fill="#fff9eb"/><path d="M143 104Q155 97 166 104Q162 117 148 114Z" fill="#fff5e5" stroke="#7d5e50" stroke-width="1.4"/><ellipse cx="155" cy="107" rx="5.4" ry="7" fill="#9a795e"/><ellipse cx="155" cy="108" rx="3.2" ry="5" fill="#4a4037"/><circle cx="157" cy="104" r="2" fill="#fff9eb"/><path d="M96 94Q106 89 118 93M143 93Q155 88 166 94" fill="none" stroke="#756052" stroke-width="2" stroke-linecap="round"/>';
    const smile=elder?
      '<path d="M111 138Q130 151 153 137Q149 163 132 169Q114 164 107 145Z" fill="#e3dfce" stroke="#b2a891" stroke-width="1"/><path d="M110 137Q118 129 129 133Q141 128 155 137L145 141L132 137L119 142Z" fill="#efead8"/><path d="M120 139Q132 146 144 138" fill="none" stroke="#a17460" stroke-width="1.6" stroke-linecap="round"/><path d="M118 152Q131 164 145 150" fill="none" stroke="#fff5de" stroke-width="1.5"/>' :
      '<path d="M119 135Q132 145 145 134Q140 149 128 145Z" fill="#cf9482" opacity=".5"/><path d="M119 135Q132 145 145 134" fill="none" stroke="#ae7766" stroke-width="1.6" stroke-linecap="round"/><path d="M124 139Q132 142 140 138" fill="none" stroke="#fff2da" stroke-width="1.7"/>';
    return SVG(`<defs><linearGradient id="npc-coat-${index}" x2="1" y2=".5"><stop stop-color="${suits[index]}"/><stop offset=".45" stop-color="${['#bed0a9','#a8c7bd','#d1bbc2','#edc4a6'][index]}"/><stop offset="1" stop-color="${suits[index]}"/></linearGradient>
      <radialGradient id="npc-skin-${index}" cx=".4" cy=".3" r=".8"><stop stop-color="#fff0d6"/><stop offset=".65" stop-color="#f7debc"/><stop offset="1" stop-color="#e7bd9a"/></radialGradient>
      <radialGradient id="npc-blush-${index}"><stop stop-color="#d98f83" stop-opacity=".45"/><stop offset="1" stop-color="#d98f83" stop-opacity="0"/></radialGradient></defs>
      <g stroke="#79674e" stroke-width="1.4" stroke-linejoin="round">
        <path d="M87 321L80 370L111 374L126 327M137 326L145 374L177 373L171 321" fill="#b4ae91"/>
        <path d="M81 366Q95 359 111 370L111 380H72Q72 372 81 366ZM145 369Q159 362 175 369L185 379H145Z" fill="#756c54"/>
        <path d="${silhouette}" fill="url(#npc-coat-${index})"/>
        <path d="M113 156L109 179L131 209L151 174L150 154" fill="#f0ddba"/>
        <path d="M89 165L111 155L132 188L152 155L173 168L142 220L116 203Z" fill="#efe7c9"/>
        <path d="M93 174L116 204L143 220L119 344L103 349L115 210L83 185" fill="${suits[index]}" stroke="#8c8a6d"/>
        <path d="M159 174L137 207L145 220L173 191" fill="none" stroke="#b5b499" stroke-width="2"/>
        <path d="M76 199L65 245L84 278L118 254L113 229L88 241Z" fill="${suits[index]}"/>
        <path d="M183 196L197 246L178 278L141 254L150 229L172 242Z" fill="${suits[index]}"/>
        <path d="M84 256Q107 232 125 235L139 242L139 253L112 265L97 276Z" fill="#efdabb"/>
        <path d="M179 256Q162 235 143 236L126 241L123 252L148 264L165 275Z" fill="#f2dfbf"/>
        <path d="M122 242L138 248M121 247L135 253M147 242L133 249M151 248L141 255" stroke="#c4a87e" fill="none" stroke-width="1"/>
        <path d="M69 212L70 231M60 268L80 286M193 211L190 232M194 271L176 288M102 291L91 334M149 289L170 338M124 295L122 345" fill="none" stroke="#7f876a" opacity=".5"/>
        <path d="M91 181L103 193M174 177L159 196" stroke="#f6edcb" stroke-width="2" fill="none" opacity=".7"/>
        <path d="M106 199L131 221L151 193M107 205L129 226L148 200" fill="none" stroke="#f3e7c9" stroke-width="1.4" opacity=".8"/>
        <path d="M143 230Q159 220 169 226Q160 241 143 230ZM154 228Q156 218 163 217" fill="none" stroke="#e5dfbd" stroke-width="1.3"/>
        <path d="M87 277Q122 291 172 277L170 290Q127 303 90 289Z" fill="#776c54" opacity=".5" stroke="none"/>
        <circle cx="143" cy="283" r="5" fill="#c6ad75" stroke="#907c54"/><path d="M143 288V302" stroke="#b49e69" stroke-width="2"/>
      </g>${face}${coiffure}${eyes}${smile}
      <path d="M87 104Q77 96 80 113Q82 126 91 125M168 104Q178 100 177 115Q175 125 167 125" fill="#f0dab8" stroke="#a88961" stroke-width="1"/>
      ${woman?'<circle cx="88" cy="126" r="2.5" fill="#cda65f" stroke="#9c7e4f"/><circle cx="168" cy="126" r="2.5" fill="#cda65f" stroke="#9c7e4f"/>':''}`);
  }
  function venue(index){
    const blue=['#93a99b','#73929d','#76969a','#698597'][index];
    const roof='<path d="M17 71L90 36L164 71L159 82H23Z" fill="'+blue+'" stroke="#607373" stroke-width="1.4"/><path d="M32 67L147 67M44 60L133 60M59 53L120 53M77 44L102 44" fill="none" stroke="#bac9b4" stroke-width="1"/>';
    const pots='<path d="M53 96H67L66 103Q77 115 70 128H50Q43 115 54 103Z" fill="#f8efd0" stroke="#55778c" stroke-width="1.2"/><path d="M51 118H70M54 107Q59 116 68 110" stroke="#527a92" fill="none"/><path d="M116 108H133L130 115Q141 128 135 138H113Q106 126 118 115Z" fill="#b3c4a4" stroke="#6f8a73"/>';
    let content='';
    if(index===0)content='<path d="M30 102L129 81L153 99L56 124Z" fill="#aed2b0" stroke="#8b956e"/><path d="M36 116V148M143 108V141M55 122V154" stroke="#a37846" stroke-width="5"/><path d="M13 62H162L174 90H4Z" fill="#eee2b8" stroke="#948361"/><path d="M27 62H48L41 90H16ZM70 62H93L95 90H66ZM116 62H139L157 90H128Z" fill="'+blue+'"/>'+pots+'<path d="M18 25L29 135M18 25Q-2 58 5 77M20 34Q39 55 32 91" fill="none" stroke="#7d9970" stroke-width="2"/>';
    if(index===1)content=roof+'<path d="M28 81H155V138H28Z" fill="#e7c08c" stroke="#94714d"/><path d="M39 84H79V137H39ZM101 84H144V137H101Z" fill="#d0b281" stroke="#9c7e56"/><path d="M46 90H72V117H46ZM108 90H137V116H108Z" fill="#f8eac1" stroke="#8a7856"/><path d="M59 91V117M47 103H73M121 90V116M108 102H137" stroke="#b59a6a"/>'+pots;
    if(index===2)content='<path d="M0 122Q43 105 87 125Q128 143 180 112V171H0Z" fill="#b5cfd0"/><path d="M0 139Q44 121 89 143Q142 158 178 133M14 157Q38 147 64 154M102 163Q135 156 166 155" stroke="#e9eed4" fill="none"/><path d="M21 118Q85 58 154 119L154 132Q85 83 21 131Z" fill="#d8c8a3" stroke="#899082" stroke-width="1.4"/><path d="M20 109Q85 44 154 110M24 101V125M51 80V109M85 70V98M119 84V110M149 101V125" stroke="#959982" fill="none" stroke-width="2"/><path d="M160 28L155 133M158 41Q116 56 135 94M160 29Q179 47 174 80" fill="none" stroke="#7a986a" stroke-width="2"/>';
    if(index===3)content=roof+'<path d="M27 80H155V148H27Z" fill="#ebe0bc" stroke="#ac9c75"/><path d="M67 145V105Q91 77 116 105V145Z" fill="#c5d0a4" stroke="#94977b" stroke-width="4"/><path d="M32 98H58V127H32ZM125 98H149V127H125Z" fill="#bbaa86" stroke="#887b5f"/><path d="M45 99V127M33 112H58M138 99V127M126 112H149" stroke="#eee1b8"/><path d="M168 28V140M169 47L153 33M168 67L180 50M166 91L154 73" stroke="#869c68" stroke-width="3"/>';
    return SVG('<ellipse cx="92" cy="145" rx="74" ry="10" fill="#8c936323"/>'+content,'0 0 180 175');
  }
  const table=()=>SVG(`<defs><linearGradient id="stall-wood" x2="0" y2="1"><stop stop-color="#efbf80"/><stop offset="1" stop-color="#cf995d"/></linearGradient><pattern id="stall-paper" width="280" height="150" patternUnits="userSpaceOnUse"><image href="assets/market-mat-texture.jpg" width="280" height="150" preserveAspectRatio="none"/></pattern></defs>
    <g stroke="#936a41" stroke-width="1.5" stroke-linejoin="round">
      <ellipse cx="195" cy="286" rx="171" ry="9" fill="#817450" opacity=".12" stroke="none"/>
      <path d="M28 238L31 281Q41 286 49 281L52 238M338 238L341 281Q351 286 359 281L362 238" fill="url(#stall-wood)"/>
      <path d="M12 215H378V247Q195 253 12 247Z" fill="url(#stall-wood)"/>
      <path d="M42 52H348L378 215H12Z" fill="#e8bc80"/>
      <path d="M48 62H342L365 203H25Z" fill="#a9c6aa" stroke="#819a81"/>
      <path d="M59 74H331L351 189H39Z" fill="url(#stall-paper)" stroke="#c9c4a0" stroke-width=".8"/>
      <path d="M48 62H342L365 203H25Z" fill="none" stroke="#e9ebc8" stroke-width="2"/>
      <path d="M12 215H378M18 225H372M18 239Q195 244 372 239M36 252L38 275M352 252L350 275" fill="none" stroke="#ae7c49"/>
      <path d="M27 231Q48 228 76 232M126 235Q150 231 171 234M246 231Q279 235 312 231" fill="none" stroke="#f7d499" stroke-width="1"/>
      <path d="M47 55H343" stroke="#f8d8a3" stroke-width="2"/>
    </g>`,'0 0 390 345');
  const corners=[[42,52],[348,52],[378,215],[12,215]];
  function point(u,v){
    const [a,b,c,d]=corners;
    return {x:a[0]*(1-u)*(1-v)+b[0]*u*(1-v)+c[0]*u*v+d[0]*(1-u)*v,
      y:a[1]*(1-u)*(1-v)+b[1]*u*(1-v)+c[1]*u*v+d[1]*(1-u)*v};
  }
  function matrix(u,v){
    const [a,b,c,d]=corners, kx=a[0]-b[0]+c[0]-d[0],ky=a[1]-b[1]+c[1]-d[1];
    const xx=b[0]-a[0]+v*kx,xy=b[1]-a[1]+v*ky,yx=d[0]-a[0]+u*kx,yy=d[1]-a[1]+u*ky;
    const lx=Math.hypot(xx,xy),ly=Math.hypot(yx,yy);
    return `matrix(${(xx/lx).toFixed(4)},${(xy/lx).toFixed(4)},${(yx/ly*.48).toFixed(4)},${(yy/ly*.72).toFixed(4)},0,0)`;
  }
  window.MarketArtwork={npc,venue,table,point,matrix,lots:[{u:.20,v:.42},{u:.50,v:.36},{u:.80,v:.42}]};
})();
