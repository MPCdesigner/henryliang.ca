// Session adapter for web_play.py. Only connect when the player presses Start online.
(() => {
  'use strict';
  const endpoint='wss://henryliang416525--extinction-chess-web-web.modal.run/play';
  const models=['1300','1200','1140','1040'];
  const clocks=[{base:180,increment:2,sim_ceiling:800},{base:300,increment:3,sim_ceiling:2000},{base:600,increment:10,sim_ceiling:8000}];
  const index=Chess.index;
  function decodeMove(m) {
    const from=index(m.from), to=index(m.to);
    if(from<0 || to<0 || (m.promotion && !/^[QRBNK]$/.test(m.promotion))) throw Error('Invalid move');
    return {from,to,promotion:m.promotion || null};
  }
  function decodeAnalysis(a) {
    if(!a) return null;
    return {
      sims:Number(a.sims)||0, value:Number(a.value)||0, seconds:Number(a.seconds)||0,
      best:a.engine_would_play?decodeMove(a.engine_would_play):null,
      top:(a.top||[]).slice(0,3).map(m=>({...decodeMove(m),visits:Number(m.visits)||0}))
    };
  }
  function state(msg) {
    const board=msg.board.flat();
    if (board.length!==64 || !board.every(pc=>pc===null || /^[wb][PNBRQK]$/.test(pc)) ||
        !Chess.colors.includes(msg.to_move) || !Chess.colors.every(c=>Number.isFinite(msg.clocks[c]))) {
      throw Error('Invalid position');
    }
    const result=msg.game_over;
    if(result && result.winner) {
      const lost=Chess.counts(board)[Chess.other(result.winner)];
      result.lost=Object.keys(lost).find(t=>lost[t]===0);
    }
    return {board,turn:msg.to_move,legal:result?[]:msg.legal.map(decodeMove),
      clocks:msg.clocks,result,at:Date.now()};
  }
  function connect(config,events) {
    if(!models.includes(config.model) || !clocks[config.time] || !Chess.colors.includes(config.side)) throw Error('Invalid controls');
    let active=true, pending=null;
    const ws=new WebSocket(endpoint);
    const timeout=setTimeout(()=>fail('The engine took too long to start.'),90000);
    function close() {
      if(!active) return;
      active=false;
      clearTimeout(timeout);
      ws.onopen=ws.onclose=ws.onmessage=ws.onerror=null;
      ws.close();
    }
    function fail(message) {
      if(!active) return;
      close();
      events.error(message);
    }
    function send(data) {
      if(!active || ws.readyState!==WebSocket.OPEN) return fail('Connection closed.');
      try { ws.send(JSON.stringify(data)); } catch (_) { fail('Connection closed.'); }
    }
    ws.onopen=()=>send({type:'new_game',human_color:config.side,model:config.model,...clocks[config.time]});
    ws.onerror=ws.onclose=()=>fail('The engine disconnected. Check your connection and try again.');
    ws.onmessage=event=>{
      if(!active) return;
      try {
        const msg=JSON.parse(event.data);
        switch(msg.type) {
          case 'thinking': events.thinking(Number(msg.sims)||0); break;
          case 'engine_move':
          case 'your_move':
            pending={move:decodeMove(msg),analysis:decodeAnalysis(msg.analysis)};
            break;
          case 'state': {
            clearTimeout(timeout);
            const pos=state(msg);
            if(pos.result) close();
            events.state(pos,pending);
            pending=null;
            break;
          }
          case 'error': fail('The server could not continue this game.'); break;
        }
      } catch (e) { console.error(e); fail('Could not load the engine position.'); }
    };
    return {
      move:m=>send({type:'move',from:Chess.square(m.from),to:Chess.square(m.to),promotion:m.promotion||null}),
      resign:()=>send({type:'resign'}),close
    };
  }
  window.Neural={connect,models,clocks};
})();
