// The board uses the engine's wire order. a1 = 0, h8 = 63. No check filter.
(function(root) {
  'use strict';
  const types = 'PNBRQK';
  const promotions = 'QRBNK';
  const names = {P:'pawn', N:'knight', B:'bishop', R:'rook', Q:'queen', K:'king'};
  const colors = ['white','black'];
  const starts = 'RNBQKBNR';
  const file = i => i & 7;
  const rank = i => i >> 3;
  const square = i => 'abcdefgh'[file(i)] + (rank(i)+1);
  const index = s => /^[a-h][1-8]$/.test(s) ? s.charCodeAt(0)-97+8*(Number(s[1])-1) : -1;
  const other = c => c === 'white' ? 'black' : 'white';
  const color = pc => pc && (pc[0] === 'w' ? 'white' : 'black');
  const rights = {0:2, 7:1, 56:8, 63:4};
  const cross = [[1,0],[-1,0],[0,1],[0,-1]];
  const diag = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const all = cross.concat(diag);
  const jumps = [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
  const vectors = {N:jumps, B:diag, R:cross, Q:all, K:all};
  function initial() {
    const board = Array(64).fill(null);
    for (let i=0;i<8;i++) {
      board[i]='w'+starts[i]; board[8+i]='wP';
      board[48+i]='bP'; board[56+i]='b'+starts[i];
    }
    return {board,turn:'white',castle:15,ep:-1,quiet:0,keys:[],result:null};
  }
  function counts(board) {
    const c = {white:{P:0,N:0,B:0,R:0,Q:0,K:0},black:{P:0,N:0,B:0,R:0,Q:0,K:0}};
    for (const piece of board) if (piece) c[color(piece)][piece[1]]++;
    return c;
  }
  function legal(pos) {
    if (pos.result) return [];
    const {board:b,turn,castle,ep} = pos;
    const self = turn[0], white = self==='w', step = white ? 8 : -8;
    const list = [];
    for(let from=0;from<64;from++) {
      const pc=b[from];
      if(!pc || pc[0]!==self) continue;
      const t=pc[1], x=file(from), y=rank(from);
      if (t==='P') {
        const pushPawn = to => {
          if (rank(to)===0 || rank(to)===7) {
            for (const promotion of promotions) list.push({from,to,promotion});
          } else list.push({from,to});
        };
        const front=from+step;
        if (front>=0 && front<64 && !b[front]) {
          pushPawn(front);
          if(y===(white?1:6) && !b[front+step]) list.push({from,to:front+step});
        }
        for (const d of [-1,1]) {
          if (x+d<0 || x+d>=8) continue;
          const to=front+d;
          if (b[to] && b[to][0]!==self) pushPawn(to);
          else if (to===ep && ep!==-1 && b[to-step]===other(turn)[0]+'P')
            list.push({from,to,remove:to-step});
        }
        continue;
      }
      const limit = (t==='K' || t==='N') ? 1 : 7;
      for (const [dx,dy] of vectors[t]) {
        let nx=x, ny=y;
        for(let n=1;n<=limit;n++) {
          nx+=dx; ny+=dy;
          if(nx<0 || nx>7 || ny<0 || ny>7) break;
          const to=ny*8+nx;
          if(!b[to] || b[to][0]!==self) list.push({from,to});
          if(b[to]) break;
        }
      }
      const home=white?0:56;
      if(t==='K' && from===home+4) {
        // The training engine permits castling through attacked squares.
        if((castle & (white?1:4)) && b[home+7]===self+'R' && !b[home+5] && !b[home+6])
          list.push({from,to:home+6,rook:home+7,land:home+5});
        if((castle & (white?2:8)) && b[home]===self+'R' && !b[home+1] && !b[home+2] && !b[home+3])
          list.push({from,to:home+2,rook:home,land:home+3});
      }
    }
    return list;
  }
  function key(p) {
    return p.board.map(pc=>pc || '-').join('')+'|'+p.turn+'|'+p.castle+'|'+p.ep;
  }
  function play(p,m) {
    const board=p.board.slice(), pc=board[m.from], us=p.turn, them=other(us);
    if (!pc || p.result || pc[0]!==us[0]) throw Error('Move needs a piece of the side to move');
    const quiet = (board[m.to] || pc[1]==='P') ? 0 : p.quiet+1;
    board[m.to] = m.promotion ? us[0]+m.promotion : pc;
    board[m.from] = null;
    if (m.remove!=null) board[m.remove]=null;
    if (m.rook!=null) {board[m.land]=board[m.rook]; board[m.rook]=null;}
    let castle=p.castle & ~(rights[m.from] || 0) & ~(rights[m.to] || 0);
    if(pc[1]==='K') castle &= us==='white' ? 12 : 3;
    const ep=pc[1]==='P' && Math.abs(m.to-m.from)===16 ? (m.from+m.to)/2 : -1;
    const before=key(p), keys=p.keys.concat(before);
    const next={board,turn:them,castle,ep,quiet,keys,result:null};
    const c=counts(board);
    // Opponent first. In a simultaneous extinction the mover wins.
    for (const side of [them,us]) {
      const lost=Object.keys(c[side]).find(t=>!c[side][t]);
      if(lost) {
        next.result={winner:other(side),reason:'extinction',lost};
        return next;
      }
    }
    // C++ records each pre-move position and checks that history after the move.
    let reason=null;
    if(quiet>=100) reason='50-move rule';
    else if(keys.filter(k=>k===before).length>=3) reason='Threefold repetition';
    else if(!legal(next).length) reason='Stalemate';
    if(reason) next.result={winner:null,reason};
    return next;
  }
  function find(p,uci) {
    return legal(p).find(m=>square(m.from)+square(m.to)+(m.promotion||'')===uci);
  }
  function notation(b,m) {
    if(!m || !b[m.from]) return '';
    const t=b[m.from][1];
    if(t==='K' && Math.abs(m.to-m.from)===2) return m.from<m.to?'O-O':'O-O-O';
    const takes=b[m.to] || (t==='P' && file(m.from)!==file(m.to));
    return (t==='P'?'':t)+square(m.from)+(takes?'×':'–')+square(m.to)+(m.promotion?'='+m.promotion:'');
  }
  // A small two-ply opponent for offline practice. Never used for neural games.
  const values={P:100,N:305,B:325,R:480,Q:855,K:240};
  function evaluate(pos,us) {
    if(pos.result) return !pos.result.winner ? 0 : pos.result.winner===us ? 1e6 : -1e6;
    const c=counts(pos.board);
    let score=0;
    for(let i=0;i<64;i++) {
      const piece=pos.board[i];
      if(!piece) continue;
      const side=color(piece), t=piece[1];
      const center=7-Math.abs(file(i)-3.5)-Math.abs(rank(i)-3.5);
      const position = center*({P:4,N:9,B:5,R:1,Q:-2,K:-5}[t]);
      const advance=t==='P' ? (side==='white'?rank(i):7-rank(i))*4 : 0;
      const danger=c[side][t]===1 && t!=='Q' && t!=='K'?110:0;
      score+=(values[t]+position+advance-danger)*(side===us?1:-1);
    }
    return score;
  }
  function practice(pos,random=Math.random) {
    let best=-Infinity, choice=null;
    const moves=legal(pos);
    const priority=(p,m)=>p.board[m.to] ? values[p.board[m.to][1]] : 0;
    for (const m of moves.sort((a,b)=>priority(pos,b)-priority(pos,a))) {
      const n=play(pos,m);
      if(n.result && n.result.winner===pos.turn) return m;
      const noise=(random()-0.5)*24;
      let score=Infinity;
      const replies=legal(n);
      if (!replies.length) score=evaluate(n,pos.turn);
      for (const r of replies.sort((a,b)=>priority(n,b)-priority(n,a))) {
        score=Math.min(score,evaluate(play(n,r),pos.turn));
        if(score+noise<=best) break;
      }
      if (score+noise>best) { best=score+noise; choice=m; }
    }
    return choice;
  }
  const rules={initial,legal,play,practice,index,square,counts,find,other,color,names,types,colors,notation};
  if(typeof module!=='undefined') module.exports=rules;
  else root.Chess=rules;
})(globalThis);
