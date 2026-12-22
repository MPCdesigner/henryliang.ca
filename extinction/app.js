(() => {
  'use strict';
  const C=Chess, {icon,mark,piece,bot}=Art, $=id=>document.getElementById(id);
  const board=$('board'), main=$('main'), overlay=$('overlay'), sheet=$('sheet');
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const fmtTime=secs=>{
    const n=Math.max(0,Math.ceil(secs));
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  };
  function read(name,fallback) {
    try { return JSON.parse(localStorage.getItem('ec1.'+name)) ?? fallback; }
    catch (_) {return fallback;}
  }
  function save(name,value) {
    try {localStorage.setItem('ec1.'+name,JSON.stringify(value));}
    catch (_) {toast('Device storage is full. Progress may not be saved.');}
  }
  function button(action,label,content,cls='',disabled=false) {
    return '<button type="button" data-action="'+action+'" class="'+cls+'" aria-label="'+label+'"'+
      (disabled?' disabled':'')+'>'+content+'</button>';
  }
  const ib=(action,label,img,cls='squareBtn',disabled=false)=>button(action,label,icon(img),cls,disabled);
  const primary=(action,text,img,disabled=false)=>button(action,text,(img?icon(img):'')+text,'primary',disabled);
  const secondary=(action,label)=>button(action,label,label,'secondary');
  const defaults={mode:'offline',side:'white',model:'1300',time:0};
  const prefs={sound:true,danger:true,coords:true,theme:'grove',...read('prefs',{})};
  const records=read('games',[]), lessonsDone=read('solved',[]);
  const lessons=[
    {title:'The queen trade',lead:'White to move. Win the game in one move.',
      hint:'The queens face each other on the open d-file. Black cannot recapture after extinction.',
      intro:'See why a routine queen trade can end the game.',
      line:'e2e4 d7d6 d2d4 e7e5 d4e5 d6e5',
      answer:'Black had only one queen. Taking it ends the game immediately, before the king can recapture.'},
    {title:'The last knight',lead:'White to move. Which piece can you eliminate?',
      hint:'One knight has already fallen. Look at what your bishop on d5 can take.',
      intro:'Follow the last surviving knight on the board.',
      line:'g2g3 b8c6 f1g2 g8f6 b1c3 c6b4 c3d5 b4d5 g2d5 f6e4',
      answer:'That was Black’s second knight. Losing both knights ends the game even with the king still safe.'},
    {title:'Ignore the attack',lead:'Your king is under attack. Win in one move.',
      hint:'Check has no special force here. Your bishop can take the black king on e8.',
      intro:'Learn when to leave your own king under attack.',
      line:'e2e4 e7e5 f1c4 f8c5 c4f7 c5f2',
      answer:'There is no check or checkmate. Capturing Black’s only king ends the game first.'}
  ];
  let screen='play', dialog='', selected=null, drag=null, promotion=null, currentLesson=0;
  let lessonPos, review, cursor=0, sheetBack=null, audio, botTimer, toastTimer, online=null;
  let draft, flip=false, pending=false, connecting=false, lastNotice='';
  const fresh=cfg=>({cfg:{...cfg},frames:[{pos:C.initial()}]});
  function restore() {
    const g=read('current',null);
    if(!g?.frames?.length || g.cfg.mode==='online') return fresh(defaults);
    if(g.keys) {
      g.frames.forEach((f,i)=>{f.pos.keys=g.keys.slice(0,i);});
      delete g.keys;
    }
    return g;
  }
  function saveGame() {
    // Store the repetition history once, not a full copy for every ply.
    const frames=game.frames.map(f=>({...f,pos:{...f.pos,keys:undefined}}));
    save('current',{cfg:game.cfg,frames,keys:live().keys});
  }
  let game=restore();
  flip=game.cfg.side==='black';
  const live=()=>game.frames[game.frames.length-1].pos;
  const net=()=>game.cfg.mode==='online';
  const openNet=()=>!!online && !live().result;
  const active=()=>!live().result && (game.frames.length>1 || openNet());
  const ours=()=>game.cfg.mode==='local' || live().turn===game.cfg.side;
  const showing=()=>screen==='review'?review.frames[cursor].pos:screen==='puzzle'?lessonPos:live();
  const moves=pos=>pos.legal ?? C.legal(pos);
  const modeName=cfg=>cfg.mode==='online'?'Engine '+cfg.model:cfg.mode==='offline'?'Practice bot':'Two players';
  const outcome=g=>{
    const r=g.frames[g.frames.length-1].pos.result;
    if(!r) return '';
    if(!r.winner) return 'Draw';
    if(g.cfg.mode==='local') return cap(r.winner)+' wins';
    return r.winner===g.cfg.side?'You won':'You lost';
  };
  function reason(result) {
    if(result.lost) return cap(C.other(result.winner))+' lost the last '+C.names[result.lost]+'.';
    return ({timeout:'Time ran out.',resignation:'Resignation',extinction:'Extinction'})[result.reason] ||
      (['50-move rule','Threefold repetition','Stalemate'].includes(result.reason)?result.reason:'Game over');
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent=message; $('toast').hidden=false;
    toastTimer=setTimeout(()=>$('toast').hidden=true,2700);
  }
  function note(capture=false,win=false) {
    if(!prefs.sound) return;
    try {
      audio ||= new AudioContext();
      if(audio.state==='suspended') audio.resume();
      const tones=win?[420,560,840]:capture?[290,190]:[440,330];
      tones.forEach((hz,i)=>{
        const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+i*(win?.09:.027);
        osc.type='sine'; osc.frequency.value=hz;
        gain.gain.setValueAtTime(.085,t); gain.gain.exponentialRampToValueAtTime(.0001,t+(win?.35:.11));
        osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t+.4);
      });
    } catch (_) { /* Sound is optional on older WebViews. */ }
  }
  function clearDrag() {
    if(drag) {
      drag.ghost?.remove(); drag.source?.classList.remove('lifted'); drag=null;
    }
  }
  function modal(id,title,body,back=null) {
    clearDrag(); dialog=id; sheetBack=back;
    sheet.innerHTML='<div class="grip"></div><div class="sheetTop"><h2 id="title">'+title+'</h2>'+
      ib('close','Close','close','plain')+'</div>'+body;
    overlay.hidden=false; sheet.scrollTop=0;
    $('shell').inert=true;
    sheet.querySelector('button')?.focus({preventScroll:true});
  }
  function dismiss() {
    const back=sheetBack;
    dialog=''; sheetBack=null; overlay.hidden=true; $('shell').inert=false;
    if(back) back();
  }
  function hide() {sheetBack=null; dismiss();}
  function go(where) {
    if(openNet() && where!=='play') {toast('Finish the online game first.'); return;}
    hide(); clearDrag(); selected=null; screen=where; main.scrollTop=0;
    flip=where==='review'?review.cfg.side==='black':where==='puzzle'?false:game.cfg.side==='black';
    draw();
  }
  function topbar() {
    $('brand').innerHTML=mark+'<strong>Extinction <span>Chess</span></strong>';
    $('tools').innerHTML=ib('sound',prefs.sound?'Mute sounds':'Enable sounds',prefs.sound?'sound':'mute','plain')+
      ib('settings','Settings','tune','plain');
    const tab=screen==='puzzle'?'learn':screen==='review'?'history':screen;
    $('tabs').innerHTML=[['play','Play','board'],['learn','Learn','learn'],['history','Games','history']].map(([id,label,img])=>
      button(id,label,icon(img)+'<span>'+label+'</span>',tab===id?'tab on':'tab')).join('');
    document.body.dataset.theme=prefs.theme;
  }
  function draw() {
    topbar();
    const onBoard=!['history','learn'].includes(screen);
    $('arena').hidden=!onBoard; $('page').hidden=onBoard; $('shell').dataset.screen=screen;
    if(screen==='learn') return learnPage();
    if(screen==='history') return historyPage();
    if(screen==='puzzle') puzzleInfo();
    else {
      const below=flip?'black':'white';
      $('above').innerHTML=player(C.other(below));
      $('below').innerHTML=player(below);
      if(screen==='review') reviewBar(); else toolbar();
    }
    drawBoard();
    tick();
  }
  function player(side) {
    const pos=showing(), cfg=(screen==='review'?review:game).cfg;
    const isBot=cfg.mode!=='local' && side!==cfg.side;
    const isClock=cfg.mode==='online' && pos.clocks;
    const turn=side===pos.turn && !pos.result && screen==='play';
    const name=isBot?modeName(cfg):cfg.mode==='local'?cap(side):'You';
    let line=cap(side);
    if(screen==='play') {
      if(pos.result) line=pos.result.winner?(pos.result.winner===side?'Winner':'Defeated'):'Draw';
      else if(connecting) line=isBot?'Connecting…':cap(side);
      else if(turn) line=isBot?'Thinking…':cfg.mode==='local'?'To move':pending?'Sending…':'Your move';
      else if(isBot) line=cfg.mode==='online'?'Neural network':'Offline';
    }
    const avatar=isBot?(cfg.mode==='offline'?bot:mark):piece(side[0]+'P');
    const counts=C.counts(pos.board)[side];
    const rack=C.types.split('').map(t=>{
      const n=counts[t];
      return '<span class="count '+(n===0?'gone':n===1 && prefs.danger?'last':'')+'" aria-label="'+n+' '+C.names[t]+(n===1?'':'s')+'">'+piece('w'+t,true)+'<b>'+n+'</b></span>';
    }).join('');
    return '<div class="player '+(turn?'toMove':'')+'"><span class="av '+(isBot?'cpu':'human')+'">'+avatar+
      '</span><div class="who"><b>'+name+'</b><span>'+(turn?'<i></i>':'')+line+'</span></div>'+
      (isClock?'<span class="clock" id="clock-'+side+'">'+fmtTime(pos.clocks[side])+'</span>':'')+
      '<div class="rack" aria-label="'+cap(side)+' pieces remaining">'+rack+'</div></div>';
  }
  function tick() {
    if(screen!=='play' || !net() || !live().clocks) return;
    const pos=live();
    C.colors.forEach(s=>{
      const el=$('clock-'+s); if(!el) return;
      const seconds=pos.clocks[s]-(s===pos.turn&&!pos.result?(Date.now()-pos.at)/1000:0);
      el.textContent=fmtTime(seconds); el.classList.toggle('low',seconds<20);
    });
  }
  function toolbar() {
    const canUndo=game.frames.length>1 && !net() && !live().result && (game.cfg.mode==='local'||game.cfg.side==='white'||game.frames.length>2);
    const tools=ib('moves','Move list','list')+ib('flip','Flip board','flip')+
      (openNet()?ib('settings','Board settings','tune'):ib('undo','Undo move','undo','squareBtn',!canUndo));
    const action=connecting?secondary('cancel','Cancel'):openNet()?secondary('resign','Resign'):primary('setup','New game','plus');
    $('controls').innerHTML='<div class="caption" id="caption" aria-live="polite"></div><div class="row controls">'+tools+action+'</div>';
    const frame=game.frames[game.frames.length-1];
    if(live().result) $('caption').innerHTML=button('result',outcome(game),outcome(game)+' · Review game '+icon('next'),'link');
    else if(connecting) $('caption').textContent='Starting the GPU session…';
    else if(frame.text) $('caption').innerHTML='<span class="ply">'+Math.ceil((game.frames.length-1)/2)+'. '+frame.text+'</span> <span id="feedback"></span>';
    else $('caption').innerHTML='<span class="dot"></span> Capture the last piece of any kind to win.';
    if($('feedback')) $('feedback').textContent=lastNotice;
  }
  function drawBoard() {
    clearDrag();
    const pos=showing(), counts=C.counts(pos.board);
    const last=screen==='review'?review.frames[cursor].move:screen==='puzzle'?null:game.frames[game.frames.length-1].move;
    let html='';
    for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
      const i=flip?row*8+7-col:(7-row)*8+col, pc=pos.board[i];
      const isLast=pc && counts[C.color(pc)][pc[1]]===1;
      const coord=C.square(i), name=pc?C.color(pc)+' '+C.names[pc[1]]+(isLast?', last of its kind':''):'empty';
      html+='<button class="sq '+((row+col)%2?'dark':'light')+
        (last && (last.from===i || last.to===i)?' moved':'')+'" data-i="'+i+'" aria-label="'+coord+' '+name+'">'+
        (prefs.coords?((col===0?'<span class="rank">'+coord[1]+'</span>':'')+(row===7?'<span class="file">'+coord[0]+'</span>':'')):'')+
        (pc?piece(pc):'')+(isLast && prefs.danger?'<span class="endangered"></span>':'')+'</button>';
    }
    board.innerHTML=html;
    markMoves();
  }
  const cell=i=>board.querySelector('[data-i="'+i+'"]');
  function markMoves() {
    for(const el of board.children) el.classList.remove('picked','legal','capture');
    if(selected==null) return;
    cell(selected).classList.add('picked');
    const pos=showing();
    moves(pos).filter(m=>m.from===selected).forEach(m=>{
      cell(m.to).classList.add(pos.board[m.to] || m.remove!=null?'capture':'legal');
    });
  }
  function canMove() {
    return !dialog && (screen==='puzzle' && !lessonPos.result ||
      (screen==='play' && !connecting && !pending && ours() && !live().result));
  }
  function tap(i) {
    if(!canMove()) return;
    const pos=showing();
    if(selected===i) {selected=null; markMoves(); return;}
    if(C.color(pos.board[i])===pos.turn) {selected=i; markMoves(); return;}
    if(selected==null) return;
    const matches=moves(pos).filter(m=>m.from===selected && m.to===i);
    selected=null; markMoves();
    if(matches.length>1) {
      promotion=matches;
      modal('promotion','Promote pawn','<div class="promotions">'+matches.map((m,n)=>
        button('promo-'+n,'Promote to '+C.names[m.promotion],piece(pos.turn[0]+m.promotion),'promote')).join('')+'</div>');
    } else if(matches.length===1) make(matches[0]);
  }
  // Touch browsers can retarget the compatibility click to a sheet that the
  // move opened on pointerup. Require a fresh gesture for any sheet action.
  let boardGesture=false;
  document.addEventListener('pointerdown',e=>{boardGesture=board.contains(e.target);},true);
  document.addEventListener('click',e=>{
    if(boardGesture && e.detail>0) {e.preventDefault();e.stopImmediatePropagation();}
    boardGesture=false;
  },true);
  board.addEventListener('pointerdown',e=>{
    if(!canMove() || e.button!==0 || !e.isPrimary) return;
    const source=e.target.closest('.sq'); if(!source) return;
    const from=+source.dataset.i;
    drag={from,source,id:e.pointerId,x:e.clientX,y:e.clientY};
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId) return;
    const pc=showing().board[drag.from];
    if(C.color(pc)!==showing().turn) return;
    if(!drag.ghost && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7) {
      selected=drag.from; markMoves();
      drag.ghost=document.createElement('div'); drag.ghost.className='ghost';
      drag.ghost.style.width=(board.clientWidth/6.3)+'px';
      drag.ghost.innerHTML=piece(pc); document.body.append(drag.ghost);
      drag.source.classList.add('lifted');
    }
    if(drag.ghost) drag.ghost.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-62%)';
  });
  board.addEventListener('pointerup',e=>{
    if(!drag || drag.id!==e.pointerId) return;
    const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq');
    const from=drag.from, lifted=!!drag.ghost;
    clearDrag();
    if(dest && (lifted || from===+dest.dataset.i)) tap(+dest.dataset.i);
  });
  board.addEventListener('pointercancel',clearDrag);
  board.addEventListener('click',e=>{
    const el=e.target.closest('.sq'); if(el && e.detail===0) tap(+el.dataset.i);
  });
  board.addEventListener('contextmenu',e=>e.preventDefault());

  function make(m) {
    if(screen==='puzzle') {
      const next=C.play(lessonPos,m);
      if(next.result?.winner==='white') {
        if(!lessonsDone.includes(currentLesson)) lessonsDone.push(currentLesson);
        save('solved',lessonsDone);
        lessonPos=next;
        note(true,true); draw();
      } else toast('That leaves every kind on the board. Try again.');
    } else if(net()) {
      if(!online || pending) return;
      pending=true; draw(); online.move(m);
    } else commit(C.play(live(),m),{move:m});
  }
  function commit(pos,info) {
    const old=live();
    if(info) {
      const m=info.move;
      const text=C.notation(old.board,m);
      const captured=text.includes('×');
      lastNotice='';
      if(captured && !pos.result) {
        const t=old.board[m.to]?.[1] || 'P', side=C.other(old.turn);
        if(C.counts(pos.board)[side][t]===1) lastNotice=cap(side)+' has one '+C.names[t]+' left.';
      }
      game.frames.push({pos,...info,text});
      note(captured,!!pos.result);
    } else {
      game.frames[game.frames.length-1].pos=pos;
      lastNotice='';
    }
    pending=false; connecting=false; selected=null;
    if(pos.result) return finish();
    if(!net()) saveGame();
    if(screen==='play') draw();
    scheduleBot();
  }
  function scheduleBot() {
    clearTimeout(botTimer);
    if(game.cfg.mode==='offline' && !ours() && !live().result) {
      botTimer=setTimeout(()=>{
        if(game.cfg.mode!=='offline' || ours() || live().result) return;
        const move=C.practice(live());
        if(move) commit(C.play(live(),move),{move});
      },440);
    }
  }
  function undo() {
    if(net() || live().result || game.frames.length<2) return;
    const steps=game.cfg.mode==='local' || !ours()?1:2;
    if(game.frames.length<=steps) return;
    clearTimeout(botTimer); game.frames.splice(-steps);
    selected=null; lastNotice='Move undone';
    saveGame(); draw();
  }
  function stopOnline() {
    online?.close(); online=null;
    connecting=false; pending=false;
  }
  function finish() {
    stopOnline(); clearTimeout(botTimer);
    // History stores the board, moves and a short search summary, never credentials.
    const record={cfg:game.cfg,date:Date.now(),frames:game.frames.map(f=>{
      const {board,turn,result,clocks}=f.pos;
      return {...f,pos:{board,turn,result,clocks}};
    })};
    records.unshift(record); records.splice(20); save('games',records);
    save('current',null);
    go('play'); resultSheet();
  }
  function resultSheet() {
    modal('result',outcome(game),'<p class="lead">'+reason(live().result)+'</p>'+
      '<div class="summary">'+modeName(game.cfg)+' <b>'+Math.ceil((game.frames.length-1)/2)+' moves</b></div>'+
      primary('review-current','Review game','list')+secondary('setup','New game'));
  }
  function cancelOnline(message) {
    stopOnline();
    game=restore();
    lastNotice=''; go('play'); scheduleBot();
    if(message) modal('error','Game interrupted','<p class="lead">'+message+
      ' Online games cannot resume after a disconnect.</p>'+primary('retry','Game options','tune')+secondary('close','Back to practice'));
  }
  function startGame() {
    clearTimeout(botTimer); stopOnline();
    game=fresh(draft); lastNotice='';
    if(net()) {
      connecting=true;
      try {
        online=Neural.connect(game.cfg,{
          state:commit,
          thinking:sims=>{
            if($('feedback')) $('feedback').textContent=sims.toLocaleString()+' simulations';
          },
          error:cancelOnline
        });
      } catch (_) {cancelOnline('The engine could not connect.'); return;}
    } else saveGame();
    go('play'); scheduleBot();
  }
  function setup(keep=false) {
    if(!keep) draft={...game.cfg,mode:'online'};
    const choice=(field,value,title,desc='')=>button('pick-'+field+'-'+value,title,
      '<b>'+title+'</b>'+(desc?'<small>'+desc+'</small>':''),'choice'+(draft[field]===value?' chosen':''));
    const neural=draft.mode==='online', local=draft.mode==='local';
    const standalone=location.protocol==='file:';
    let content='<h3>Opponent</h3><div class="options">'+choice('mode','online','Neural','Online')+
      choice('mode','offline','Practice','Offline')+choice('mode','local','2 players','Pass & play')+'</div>';
    if(neural) {
      content+='<h3>Training checkpoint</h3><div class="options">'+Neural.models.map(model=>choice('model',model,model)).join('')+
        '</div><h3>Time control</h3><div class="options">'+Neural.clocks.map((c,i)=>choice('time',i,
          (c.base/60)+' + '+c.increment,c.sim_ceiling.toLocaleString()+' sims')).join('')+'</div>';
    }
    if(!local) content+='<h3>Play as</h3><div class="options">'+choice('side','white','White')+choice('side','black','Black')+'</div>';
    content+='<p class="disclosure">'+icon(neural?'chip':local?'player':'bot')+'<span>'+
      (neural?(standalone?'Use the Android app for online games. This file preview works offline.':
      'Uses Henry’s Modal GPU while you play. Stay connected and keep the game open.'):
      local?'Share this device. White moves first. No timer or GPU usage.':
      'A simple two-ply bot runs on this device. No timer or GPU usage.')+'</span></p>';
    if(active()) content+='<p class="warning">Starting a game replaces your current position.</p>';
    content+=primary('start',neural?'Start online game':'Start game','arrow',neural && standalone);
    modal('setup','New game',content);
  }
  function settings() {
    const toggle=(id,label,hint)=>button('toggle-'+id,label,'<div><b>'+label+'</b><small>'+hint+
      '</small></div><span class="switch '+(prefs[id]?'checked':'')+'"></span>','toggle');
    const palettes=[['grove','Grove'],['sand','Sand'],['slate','Slate']];
    modal('settings','Settings','<h3>Board</h3><div class="options">'+palettes.map(([id,name])=>
      button('theme-'+id,name,'<i class="swatch '+id+'"></i>'+name,'choice'+(prefs.theme===id?' chosen':''))).join('')+'</div>'+
      toggle('danger','Last pieces','Gold dots mark the last piece of each kind.')+
      toggle('coords','Coordinates','Show ranks and files on the board.')+
      toggle('sound','Move sounds','Play a sound for moves and captures.')+
      '<p class="foot">Extinction Chess · Private build 0.1<br>Neural engine by Henry Liang. Games and settings stay on this device. Online moves go to the engine.</p>'+
      primary('close','Done','check'));
  }
  function learnPage() {
    $('page').innerHTML='<div class="pagehead"><h1>Learn to play</h1><span>'+lessonsDone.length+' / '+lessons.length+'</span></div>'+
      '<p class="lead">Win by capturing your opponent’s last piece of any one kind. Both knights, both rooks, even a single queen.</p>'+
      lessons.map((l,i)=>button('lesson-'+i,l.title,'<span class="tile">'+
        piece(['wQ','wN','wK'][i])+'</span><span class="entry"><b>'+l.title+'</b><small>'+l.intro+'</small></span>'+
        icon(lessonsDone.includes(i)?'check':'next'),'rowLink')).join('')+
      '<h3>What changes?</h3><div class="rules"><p><b>Ignore check.</b> Kings can be captured, stand next to each other, and castle through an attack.</p>'+
      '<p><b>Watch the gold dots.</b> They mark the last piece of a kind on each side. The numbers by each player show how many remain.</p>'+
      '<p><b>Promote carefully.</b> You can promote to a second king. Promoting your last pawn loses unless that move also wipes out an enemy kind. A double extinction goes to the mover.</p></div>';
  }
  function puzzle(i) {
    currentLesson=i; lessonPos=C.initial();
    for(const step of lessons[i].line.split(' ')) lessonPos=C.play(lessonPos,C.find(lessonPos,step));
    go('puzzle');
  }
  function puzzleInfo() {
    const l=lessons[currentLesson], done=!!lessonPos.result;
    $('above').innerHTML='<div class="puzzlehead">'+ib('learn','All lessons','prev')+
      '<div><small>LESSON 0'+(currentLesson+1)+'</small><h2>'+l.title+'</h2></div></div>';
    $('below').innerHTML='<p class="explain">'+(done?'<b>Correct! </b>'+l.answer:l.lead)+'</p>';
    $('controls').innerHTML=done?(currentLesson+1===lessons.length?primary('learn','Finish lessons','check'):
      primary('lesson-'+(currentLesson+1),'Next lesson','arrow')):button('hint','Show hint',icon('hint')+'Show hint','secondary');
  }
  function historyPage() {
    const onlineGames=records.filter(g=>g.cfg.mode==='online');
    $('page').innerHTML='<div class="pagehead"><h1>Games</h1>'+icon('history')+'</div>'+
      (records.length?'<p class="lead">Up to 20 recent games on this device. Select a game to replay it.</p>'+
        (onlineGames.length?'<div class="summary">Wins against the network <b>'+onlineGames.filter(g=>outcome(g)==='You won').length+' / '+onlineGames.length+'</b></div>':'')+
        records.map((g,i)=>button('review-'+i,outcome(g)+' vs '+modeName(g.cfg),
          '<span class="tile">'+(g.cfg.mode==='online'?mark:g.cfg.mode==='local'?icon('player'):bot)+'</span><span class="entry"><b>'+
          outcome(g)+' · '+modeName(g.cfg)+'</b><small>'+new Date(g.date).toLocaleDateString()+' · '+Math.ceil((g.frames.length-1)/2)+
          ' moves</small></span>'+icon('next'),'rowLink')).join(''):
        '<div class="empty">'+mark+'<h2>No games yet</h2><p>Finish a game to replay the moves here. Online games include the network’s search results.</p>'+
          primary('play','Back to board','board')+'</div>');
  }
  function openReview(g) {
    review=g; cursor=g.frames.length-1; go('review');
  }
  function reviewBar() {
    const frame=review.frames[cursor], last=review.frames.length-1;
    const analysis=frame.analysis;
    let text=cursor?Math.ceil(cursor/2)+'. '+frame.text:'Starting position';
    if(cursor===last) text+=' · '+outcome(review);
    $('controls').innerHTML='<div class="caption">'+text+'</div><div class="row controls">'+
      ib('history','Back to games','history')+ib('moves','Review moves','list')+ib('prev','Previous move','prev','squareBtn',cursor===0)+
      ib('next','Next move','next','squareBtn',cursor===last)+
      (analysis?primary('analysis','Search','chip'):ib('flip','Flip board','flip'))+'</div>';
  }
  function searchSheet() {
    const f=review.frames[cursor], a=f.analysis;
    if(!a) return;
    const before=review.frames[cursor-1].pos.board;
    modal('analysis','Network search','<p class="lead">Before '+f.text+' · '+a.sims.toLocaleString()+
      ' simulations</p><div class="summary">Value for White <b>'+a.value.toFixed(3)+'</b></div>'+
      (a.best?'<div class="summary">Engine choice <b>'+C.notation(before,a.best)+'</b></div>':'')+
      (a.top.length?'<h3>Most visited moves</h3>'+a.top.map(m=>'<div class="summary">'+C.notation(before,m)+' <b>'+m.visits.toLocaleString()+
        ' visits</b></div>').join(''):'')+secondary('close','Close'));
  }
  function moveList() {
    const g=screen==='review'?review:game;
    const body=g.frames.slice(1).map((f,i)=>{
      const text=(i%2===0?(i/2+1)+'. ':'')+f.text;
      return screen==='review'?button('jump-'+(i+1),text,text,'move'+(cursor===i+1?' chosen':'')):'<div class="move">'+text+'</div>';
    }).join('');
    modal('moves','Moves',body?'<div class="moves">'+body+'</div>':'<p class="lead">No moves yet. Tap a piece to see its moves, then tap a highlighted square.</p>');
    if(body) sheet.scrollTop=screen==='review'?(sheet.querySelector('.chosen')?.offsetTop||0)-120:sheet.scrollHeight;
  }
  const actions={
    sound:()=>{prefs.sound=!prefs.sound; save('prefs',prefs); topbar(); if(prefs.sound) note();},
    settings, close:dismiss, moves:moveList, analysis:searchSheet, undo,
    flip:()=>{flip=!flip; selected=null; draw();},
    setup:()=>setup(), retry:()=>setup(true), cancel:()=>cancelOnline(),
    start:()=>{ if(draft.mode==='local') draft.side='white'; startGame(); },
    resign:()=>modal('resign','Resign game?','<p class="lead">This ends the online game and disconnects the GPU session.</p>'+
      primary('confirm','Resign game','flag')+secondary('close','Keep playing')),
    confirm:()=>{hide(); pending=true; online?.resign();},
    result:resultSheet, 'review-current':()=>openReview(game),
    play:()=>go('play'), learn:()=>go('learn'), history:()=>go('history'),
    hint:()=>modal('hint','Hint','<p class="lead">'+lessons[currentLesson].hint+'</p>'+primary('close','Try it','arrow')),
    prev:()=>{if(cursor>0) {cursor--; draw();}},
    next:()=>{if(cursor<review.frames.length-1) {cursor++; draw();}}
  };
  document.addEventListener('click',event=>{
    if(event.target===overlay) {dismiss();return;}
    const btn=event.target.closest('[data-action]');
    if(!btn || btn.disabled) return;
    const action=btn.dataset.action;
    if(actions[action]) {actions[action]();return;}
    const [kind,arg,val]=action.split('-');
    switch(kind) {
      case 'pick': draft[arg]=arg==='time'?Number(val):val; setup(true); break;
      case 'theme': case 'toggle':
        if(kind==='theme') prefs.theme=arg; else prefs[arg]=!prefs[arg];
        save('prefs',prefs); draw(); settings(); break;
      case 'promo': hide(); make(promotion[+arg]); break;
      case 'lesson': puzzle(+arg); break;
      case 'review': openReview(records[+arg]); break;
      case 'jump': cursor=+arg; hide(); draw(); break;
    }
  });
  window.backAction=()=>{
    if(dialog) dismiss();
    else if(selected!=null) {selected=null;markMoves();}
    else if(screen==='review') go('history');
    else if(screen==='puzzle') go('learn');
    else if(screen!=='play') go('play');
    else if(connecting) cancelOnline();
    else if(openNet()) actions.resign();
    else return false;
    return true;
  };
  // The web app's updater waits rather than reload during an online game.
  window.appBusy=()=>connecting || openNet();
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') window.backAction();
    if(!dialog && screen==='review') {
      if(e.key==='ArrowLeft') actions.prev();
      if(e.key==='ArrowRight') actions.next();
    }
  });
  window.addEventListener('pagehide',stopOnline);
  let backgroundTimeout;
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(backgroundTimeout);
    if(document.hidden && openNet()) {
      backgroundTimeout=setTimeout(()=>{
        if(document.hidden && openNet()) cancelOnline('The game was in the background for a minute.');
      },60000);
    } else tick();
  });
  setInterval(tick,250);
  draw(); scheduleBot();
})();
