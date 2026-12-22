// Original, scalable pieces. Every stroke and highlight is drawn locally.
(() => {
  const outline = {
    P:'M13 38c0-5 5-6 6-12l-2-2h14l-2 2c1 6 6 7 6 12Z M16 24a8 8 0 0 1 3-6 7 7 0 1 1 10 0 8 8 0 0 1 3 6Z',
    N:'M10 38c0-6 4-9 9-12 3-2 4-4 4-7l-9 6-2-1-3 2-4-5 6-8 6-3V5l6 4 5-4 1 5c8 4 11 12 11 28Z',
    B:'M12 38c0-3 6-6 6-10l-4-1c-4-6-1-12 8-18a3.2 3.2 0 1 1 4 0c9 6 12 12 8 18l-4 1c0 4 6 7 6 10Z',
    R:'M11 38v-3l4-4V18l-5-4V6h6v5h5V6h6v5h5V6h6v8l-5 4v13l4 4v3Z',
    Q:'M12 37c3-3 4-7 2-11L7 13l10 8 1-12 6 10 6-10 1 12 10-8-7 13c-2 4-1 8 2 11Z',
    K:'M11 38c4-4 4-7 3-11C3 17 11 9 20 15l4 5 4-5c9-6 17 2 6 12-1 4-1 7 3 11Z M24 4v12m-5-8h10'
  };
  const engraving = {
    P:'M17 25h14',
    N:'M28 13c5 5 7 11 7 18M14 16l2-1M9 21h.5M23 19l1-3',
    B:'M29 14l-6 8M15 27h18M19 31h10',
    R:'M15 18h18M15 31h18',
    Q:'M14 26q10-4 20 0m-19 4q9-4 18 0',
    K:'M14 27q10-5 20 0m-19 4q9-5 18 0m-9-11v4'
  };
  const rim={P:11,N:8,B:9,R:9,Q:9,K:9};
  const piece=(pc,small=false)=>{
    const t=pc[1], black=pc[0]==='b', inset=rim[t];
    const paint=small?'currentColor':black?'#182529':'#fffdf2';
    const stroke=small?'currentColor':'#111d22';
    const detail=small?'#202b2d':black?'#b9cebf':'#182529';
    const face=outline[t]+ ' M'+inset+' 42v-2q0-3 3-3h'+(42-inset*2)+'q3 0 3 3v2Z';
    let crown='';
    if(t==='Q') for(const [x,y] of [[7,13],[18,9],[30,9],[41,13]]) crown+='<circle cx="'+x+'" cy="'+y+'" r="2.1"/>';
    return '<svg aria-hidden="true" class="'+(small?'mini':'man')+'" viewBox="0 0 48 48"><g fill="'+paint+'" stroke="'+stroke+'" stroke-width="'+(small?2.6:2.1)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+face+'"/>'+crown+
      (t==='K'?'<path d="M24 4v12m-5-8h10" stroke-width="3.6"/>':'')+
      '<path d="'+engraving[t]+(black&&!small?'M14 37h20':'')+'" stroke="'+detail+'" stroke-width="'+(small?2.1:1.65)+'" fill="none"/>'+
      (black&&!small?'<path d="M'+(inset+3)+' 40h'+(42-inset*2)+'" stroke="#415354" stroke-width="1.5"/>':'')+'</g></svg>';
  };
  const icons = {
    sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5ZM16 10l5 5m0-5-5 5"/>',
    tune:'<path d="M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    board:'<rect x="3" y="3" width="18" height="18" rx="3"/><path fill="currentColor" stroke="none" d="M4 4h8v8H4Zm8 8h8v8h-8Z"/>',
    history:'<path d="M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h5m4-4v5l3.5 2"/>',
    learn:'<path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14"/>',
    undo:'<path d="m8 4-6 6 6 6m-5-6h11a6 6 0 1 1 0 12h-3" transform="translate(0 -1)"/>',
    flip:'<path d="M3 9a9.4 9.4 0 0 1 16-3l2 3m0-6v6h-6m6 6a9.4 9.4 0 0 1-16 3l-2-3m0 6v-6h6"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    prev:'<path d="m15 5-7 7 7 7"/>',
    flag:'<path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
    chip:'<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
    spark:'<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M2 12h2m16 0h2M12 2v2m0 16v2"/>',
    bot:'<rect x="3" y="7" width="18" height="13" rx="4"/><path d="M12 3v4M8 12v3m8-3v3M1 12v3m22-3v3"/>',
    player:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-6 8-6s8 2 8 6"/>',
    arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    hint:'<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8Zm1 4h4"/>'
  };
  const icon=n=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>';
  const mark='<svg aria-hidden="true" class="mark" viewBox="0 0 44 44" fill="currentColor"><path fill-rule="evenodd" d="M4 39h31l-1-5H8ZM8 31h24l-2-6h-6v-5h5C26 13 24 9 17 7L12 2l-1 8-9 9 5 6 10-7c0 6-6 7-9 13Zm3-17 5-2-1 3h-4Z"/><path d="M30 5h6v6h-6zm7 9h4v4h-4zm-7 8h5v5h-5z"/></svg>';
  const bot='<svg viewBox="0 0 44 44" aria-hidden="true"><g fill="currentColor"><rect x="5" y="11" width="34" height="26" rx="9"/><rect x="20.5" y="6" width="3" height="9"/><circle cx="22" cy="6" r="3"/><rect x="1" y="20" width="42" height="9" rx="3"/></g><rect x="9" y="17" width="26" height="14" rx="6" fill="#182426"/><path stroke="currentColor" stroke-width="3.5" stroke-linecap="round" d="M16 22v4m12-4v4"/></svg>';
  window.Art={piece,icon,mark,bot};
})();
