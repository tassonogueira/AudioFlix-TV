// AudioFlix TV — projeto paralelo e leve para TVs antigas (ex.: AOC LE32S5970s).
// Sem framework e sem dependências: HTML renderizado no servidor, JavaScript
// ES5 progressivo, setas do controle navegam o foco e OK toca.
// Busca/capas: iTunes Search API. Áudio: stream do backend AudioFlix
// (BACKEND_URL), que transcodifica para MP3 progressivo.
const http = require('http');
const https = require('https');
const zlib = require('zlib');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const BACKEND = (process.env.BACKEND_URL || 'https://audioflix-bwkk.onrender.com').replace(/\/$/, '');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function send(req, res, title, body, cookie) {
  const html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(title) + '</title><style>'
    + 'html,body,*,a,input,button,a:hover,input:hover,button:hover,a:focus,input:focus,button:focus{cursor:none!important;cursor:url(data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7),none!important}'
    + 'body{margin:0;background:#0b0b10;color:#f2f2f5;font-family:Arial,Helvetica,sans-serif}'
    + '.w{max-width:1000px;margin:0 auto;padding:28px 36px}'
    + 'h1{font-size:40px;margin:0 0 6px}h1 span{color:#e50914}'
    + 'p{font-size:19px;color:#b9b9c4}'
    + 'input{font-size:24px;padding:13px 15px;width:66%;border:2px solid #444;border-radius:8px;background:#17171f;color:#fff}'
    + 'button{font-size:24px;padding:13px 24px;border:0;border-radius:8px;background:#e50914;color:#fff}'
    + 'a.item{display:block;background:#17171f;color:#fff;text-decoration:none;border:2px solid #2a2a35;border-radius:10px;padding:15px 18px;margin:0 0 10px;font-size:23px;overflow:hidden}'
    + 'a.item small{display:block;color:#a7a7b3;font-size:18px;margin-top:3px}'
    + 'a:focus,button:focus,input:focus{outline:6px solid #22c55e;outline-offset:3px;background:#1d2b1d!important;border-color:#22c55e!important;color:#fff!important}'
    + 'audio{width:100%;margin:14px 0}.diag{color:#777;font-size:15px;word-break:break-all}'
    + 'a{color:#7dd3fc}img.capa{width:72px;height:72px;float:left;margin-right:16px;border-radius:8px}'
    + 'img.grande{width:220px;height:220px;border-radius:12px;float:left;margin:0 22px 14px 0}'
    + '.ctl button{margin:0 8px 10px 0}'
    + '#sug{margin:12px 0 4px}.sughead{font-size:18px;color:#a7a7b3;margin:10px 0 8px}'
    + 'a.item.sugitem{padding:12px 16px;font-size:22px;margin:0 0 8px}'
    + '</style></head><body><div class="w">'
    + '<h1>Audio<span>Flix</span> TV</h1>' + body
    + '<p class="diag" id="diag">Servidor respondeu e montou esta página.</p>'
    + '</div><script>'
    + 'var initSug="";'
    + 'var d=document.getElementById("diag"),m="";'
    + 'try{m=document.createElement("audio").canPlayType("audio/mpeg")||"nao"}catch(e){m="erro"}'
    + 'd.innerHTML="Diagnostico: pagina do servidor OK, JavaScript antigo rodou, MP3: "+m+"<br>Navegador: "+navigator.userAgent;'
    // Navegação espacial por foco: setas escolhem o vizinho geométrico na
    // direção, sem cursor. O ponteiro da AOC é desenhado pelo navegador da
    // TV; cursor:none + imagem transparente é o máximo que a página pode.
    + 'function hideCursor(){try{document.documentElement.style.cursor="none";document.body.style.cursor="none"}catch(e){}}'
    + 'hideCursor();document.onmousemove=hideCursor;document.onmouseover=hideCursor;'
    + 'function focusables(){var n=document.querySelectorAll("input,button,a[href]"),out=[],j,r;'
    + 'for(j=0;j<n.length;j++){r=n[j].getBoundingClientRect();if(r.width>0&&r.height>0)out.push(n[j])}return out}'
    + 'function moveFocus(dir){var list=focusables(),cur=document.activeElement,j,found=false;'
    + 'for(j=0;j<list.length;j++)if(list[j]===cur)found=true;'
    + 'if(!found){if(list.length)list[0].focus();return}'
    + 'var r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;'
    + 'var best=null,bestScore=999999999;'
    + 'for(j=0;j<list.length;j++){var el=list[j];if(el===cur)continue;'
    + 'var e2=el.getBoundingClientRect(),ex=e2.left+e2.width/2,ey=e2.top+e2.height/2;'
    + 'var dx=ex-cx,dy=ey-cy,primary,secondary;'
    + 'if(dir==="left"||dir==="right"){if(dir==="left"&&dx>=-4)continue;if(dir==="right"&&dx<=4)continue;'
    + 'primary=Math.abs(dx);secondary=Math.abs(dy);'
    + 'if(e2.top<r.bottom&&e2.bottom>r.top)secondary=secondary/4}'
    + 'else{if(dir==="up"&&dy>=-4)continue;if(dir==="down"&&dy<=4)continue;'
    + 'primary=Math.abs(dy);secondary=Math.abs(dx);'
    + 'if(e2.left<r.right&&e2.right>r.left)secondary=secondary/4}'
    + 'var score=primary+secondary*4;'
    + 'if(score<bestScore){bestScore=score;best=el}}'
    + 'if(best){best.focus();var br=best.getBoundingClientRect();'
    + 'var vh=window.innerHeight||document.documentElement.clientHeight;'
    + 'if(br.top<0||br.bottom>vh){try{best.scrollIntoView(false)}catch(e){}}}}'
    + 'document.onkeydown=function(e){e=e||window.event;var c=e.keyCode||e.which;hideCursor();'
    + 'function stop(){if(e.preventDefault)e.preventDefault();return false}'
    + 'if(c===27){var sg=document.getElementById("sug");if(sg)sg.innerHTML=initSug;var qq=document.getElementById("q");if(qq)qq.focus();return stop()}'
    + 'if(c===37){moveFocus("left");return stop()}'
    + 'if(c===39){moveFocus("right");return stop()}'
    + 'if(c===38){moveFocus("up");return stop()}'
    + 'if(c===40){moveFocus("down");return stop()}'
    + 'if(c===13&&document.activeElement&&document.activeElement.tagName==="A"){location.href=document.activeElement.href;return stop()}'
    + 'if(c===179||c===19){var a=document.getElementById("audio");if(a){if(a.paused)a.play();else a.pause()}return stop()}};'
    + 'var au=document.getElementById("audio");'
    + 'if(au){var tries=0;var go=function(){try{au.load();var pr=au.play();if(pr&&pr.catch)pr.catch(function(){})}catch(e){}};'
    + 'au.addEventListener("canplay",function(){try{au.play()}catch(e){}});'
    + 'au.addEventListener("error",function(){if(tries++<2)setTimeout(go,1500)});'
    + 'setTimeout(go,300);setTimeout(function(){if(au.paused&&au.readyState<3)go()},4000)}'
    + 'var nx=document.getElementById("next");if(au&&nx)au.addEventListener("ended",function(){location.href=nx.href});'
    + 'if(au){var dur=parseInt(au.getAttribute("data-dur")||"0",10);var bar=document.getElementById("bar");var tm=document.getElementById("time");'
    + 'var fmt=function(x){x=Math.max(0,Math.floor(x));return Math.floor(x/60)+":"+("0"+(x%60)).slice(-2)};'
    + 'au.addEventListener("timeupdate",function(){var dd=dur||au.duration;'
    + 'if(bar&&dd&&isFinite(dd))bar.style.width=Math.min(100,au.currentTime/dd*100)+"%";'
    + 'if(tm)tm.innerHTML=fmt(au.currentTime)+(dd&&isFinite(dd)?" / "+fmt(dd):"")})}'
    + 'var qin=document.getElementById("q"),sug=document.getElementById("sug"),st=null,seq=0;'
    + 'function trimT(x){return String(x||"").replace(/^\\s+|\\s+$/g,"")}'
    + 'var lastQ=qin?trimT(qin.value):"",lastSeen=lastQ;'
    + 'if(sug)initSug=sug.innerHTML;'
    + 'function escT(x){return String(x||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")}'
    + 'function doSug(){var v=trimT(qin.value);'
    + 'if(v.length<2){lastQ=v;if(v.length===0&&sug)sug.innerHTML=initSug;return}'
    + 'if(v===lastQ)return;lastQ=v;var my=++seq;'
    + 'sug.innerHTML="<p class=\\"sughead\\">Buscando sugestões...</p>";'
    + 'var x=new XMLHttpRequest();x.open("GET","/api/suggest?q="+encodeURIComponent(v)+"&t="+(new Date().getTime()),true);'
    + 'x.onreadystatechange=function(){if(x.readyState!==4||my!==seq)return;'
    + 'if(trimT(qin.value)!==v)return;'
    + 'try{var arr=JSON.parse(x.responseText),h="",i;'
    + 'if(!arr.length){sug.innerHTML="<p class=\\"sughead\\">Nenhuma sugestão pra \\""+escT(v)+"\\". Aperta Buscar.</p>";return}'
    + 'h="<p class=\\"sughead\\">Sugestões — seta pra baixo e OK toca</p>";'
    + 'for(i=0;i<arr.length;i++)h+="<a class=\\"item sugitem\\" href=\\""+escT(arr[i].href)+"\\">"+escT(arr[i].label)+"<small>"+escT(arr[i].sub)+"</small></a>";'
    + 'sug.innerHTML=h}catch(e){sug.innerHTML="<p class=\\"sughead\\">Sugestões indisponíveis agora. Aperta Buscar.</p>"}};'
    + 'try{x.send()}catch(e){sug.innerHTML=""}}'
    + 'function queueSug(){clearTimeout(st);st=setTimeout(doSug,350)}'
    + 'if(qin&&sug){'
    + 'qin.onkeyup=function(e){e=e||window.event;var c=e.keyCode||e.which;'
    + 'if(c===40||c===38||c===13||c===27)return;queueSug()};'
    + 'qin.oninput=function(){queueSug()};'
    + 'qin.onchange=function(){queueSug()};'
    + 'qin.onfocus=function(){if(trimT(qin.value).length<2)sug.innerHTML=initSug;else queueSug()};'
    + 'setInterval(function(){var v=trimT(qin.value);if(v!==lastSeen){lastSeen=v;queueSug()}},500)}'
    + 'var f=document.getElementById("btnPlay")||document.getElementById("q")||document.querySelector("a.item");if(f)f.focus();hideCursor();'
    + '</script></body></html>';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  if (cookie) res.setHeader('Set-Cookie', cookie);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (String(req.headers['accept-encoding'] || '').indexOf('gzip') >= 0) {
    const gz = zlib.gzipSync(html);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', gz.length);
    return res.end(gz);
  }
  res.setHeader('Content-Length', Buffer.byteLength(html));
  return res.end(html);
}

// Histórico de buscas/recentes em cookie: funciona mesmo se a TV antiga
// não tiver localStorage. Renderizado pelo servidor, aparece sem JS.
const POPULAR = ['Jorge & Mateus', 'Gusttavo Lima', 'Marília Mendonça', 'Legião Urbana', 'Evidências'];

function parseHist(req) {
  try {
    const m = /(?:^|;\s*)afhist=([^;]*)/.exec(req.headers.cookie || '');
    if (!m) return [];
    const arr = JSON.parse(decodeURIComponent(m[1]));
    return Array.isArray(arr)
      ? arr.filter((x) => typeof x === 'string' && x.trim()).slice(0, 8) : [];
  } catch (e) { return []; }
}

function histHeader(req, term) {
  const t = String(term || '').trim().slice(0, 80);
  if (t.length < 2) return null;
  const list = [t].concat(parseHist(req)
    .filter((x) => x.toLowerCase() !== t.toLowerCase())).slice(0, 8);
  return 'afhist=' + encodeURIComponent(JSON.stringify(list))
    + '; Path=/; Max-Age=15552000; SameSite=Lax';
}

function sugInitial(req) {
  const hist = parseHist(req);
  const terms = hist.length ? hist : POPULAR;
  let h = '<p class="sughead">'
    + (hist.length ? 'Recentes — seta pra baixo e OK' : 'Sugestões — ou digita pra buscar')
    + '</p>';
  for (const t of terms) {
    h += '<a class="item sugitem" href="/?q=' + encodeURIComponent(t) + '">'
      + esc(t) + '<small>' + (hist.length ? 'recente' : 'sugestão') + '</small></a>';
  }
  return h;
}

function form(q, req) {
  return '<p>Versão leve pra TV antiga: buscar e tocar. Setas escolhem, OK toca.</p>'
    + '<form method="get" action="/">'
    + '<input id="q" name="q" type="text" autocomplete="off" value="' + esc(q) + '" placeholder="Buscar música ou artista"> '
    + '<button type="submit">Buscar</button></form>'
    + '<div id="sug">' + (q ? '' : sugInitial(req)) + '</div>';
}

function playHref(s, q) {
  return '/play?title=' + encodeURIComponent(s.trackName || '')
    + '&artist=' + encodeURIComponent(s.artistName || '')
    + '&q=' + encodeURIComponent(q || '')
    + (s.trackTimeMillis ? '&dur=' + Math.round(s.trackTimeMillis / 1000) : '')
    + (s.artworkUrl100 ? '&img=' + encodeURIComponent(s.artworkUrl100) : '');
}

function itunes(term, limit) {
  return new Promise((resolve) => {
    const url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term)
      + '&entity=song&country=BR&limit=' + limit;
    const r = https.get(url, (resp) => {
      let data = '';
      resp.on('data', (c) => { data += c; });
      resp.on('end', () => {
        try { resolve(JSON.parse(data).results || []); } catch (e) { resolve([]); }
      });
    });
    r.setTimeout(8000, () => { r.destroy(); resolve([]); });
    r.on('error', () => resolve([]));
  });
}

function dedupe(results, max) {
  const seen = {}; const out = [];
  for (const s of results) {
    if (!s.trackName) continue;
    const k = (s.trackName + '|' + (s.artistName || '')).toLowerCase();
    if (seen[k]) continue;
    seen[k] = 1; out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

// Proxy do áudio: mantém o mesmo domínio (TV antiga sofre com redirect/CORS)
// e repassa Range para o backend.
function proxyAudio(req, res, backendPath) {
  const target = new URL(BACKEND + backendPath);
  const lib = target.protocol === 'https:' ? https : http;
  const headers = {};
  if (req.headers.range) headers.Range = req.headers.range;
  const up = lib.get(target, { headers }, (resp) => {
    const out = { 'Content-Type': resp.headers['content-type'] || 'audio/mpeg', 'Cache-Control': 'no-store' };
    if (resp.headers['content-length']) out['Content-Length'] = resp.headers['content-length'];
    if (resp.headers['content-range']) out['Content-Range'] = resp.headers['content-range'];
    out['Accept-Ranges'] = resp.headers['accept-ranges'] || 'none';
    res.writeHead(resp.statusCode || 200, out);
    resp.pipe(res);
  });
  up.setTimeout(30000, () => up.destroy());
  up.on('error', () => { if (!res.headersSent) { res.writeHead(502); res.end('stream indisponivel'); } });
  req.on('close', () => up.destroy());
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;

  if (p === '/health') {
    res.setHeader('Content-Type', 'application/json');
    return res.end('{"ok":true}');
  }

  if (p === '/teste') {
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Teste TV</title></head>'
      + '<body style="background:#000;color:#fff;font-family:Arial;text-align:center;padding-top:15%">'
      + '<h1 style="font-size:64px">AudioFlix TV OK</h1>'
      + '<p style="font-size:28px">Se voce esta lendo isto, a TV alcancou o servidor.</p>'
      + '<p style="font-size:24px"><a style="color:#7dd3fc" href="/">Abrir AudioFlix TV</a></p>'
      + '</body></html>';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(html);
  }

  if (p === '/api/suggest') {
    const q = String(u.searchParams.get('q') || '').trim().slice(0, 80);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (q.length < 2) return res.end('[]');
    const raw = await itunes(q, 20);
    const out = [];
    const seenArtist = {};
    for (const s of raw) {
      const a = String(s.artistName || '');
      if (a && a.toLowerCase().indexOf(q.toLowerCase()) >= 0
        && !seenArtist[a.toLowerCase()]) {
        seenArtist[a.toLowerCase()] = 1;
        out.push({ label: a, sub: 'artista', href: '/?q=' + encodeURIComponent(a) });
        if (out.length >= 2) break;
      }
    }
    for (const s of dedupe(raw, 6)) {
      out.push({ label: s.trackName, sub: s.artistName || '', href: playHref(s, q) });
    }
    return res.end(JSON.stringify(out.slice(0, 7)));
  }

  if (p === '/api/stream.mp3') {
    return proxyAudio(req, res, '/api/tv/stream.mp3?' + u.searchParams.toString());
  }
  if (p === '/api/mp3') {
    return proxyAudio(req, res, '/api/music/download-full-track?' + u.searchParams.toString() + '&inline=1');
  }

  if (p === '/' || p === '/tv') {
    const q = String(u.searchParams.get('q') || '').trim().slice(0, 120);
    if (!q) return send(req, res, 'AudioFlix TV', form('', req));
    const items = dedupe(await itunes(q, 25), 12);
    let body = form(q, req);
    if (!items.length) body += '<p>Nada encontrado para "' + esc(q) + '". Tenta de novo.</p>';
    else {
      body += '<p>' + items.length + ' resultados. OK numa música pra tocar:</p>';
      for (const s of items) {
        body += '<a class="item" href="' + esc(playHref(s, q)) + '">'
          + (s.artworkUrl100 ? '<img class="capa" src="' + esc(s.artworkUrl100) + '" alt="">' : '')
          + esc(s.trackName)
          + '<small>' + esc(s.artistName) + (s.collectionName ? ' — ' + esc(s.collectionName) : '') + '</small></a>';
      }
    }
    return send(req, res, 'AudioFlix TV — ' + q, body, histHeader(req, q));
  }

  if (p === '/play' || p === '/tv/play') {
    const title = String(u.searchParams.get('title') || '').trim().slice(0, 160);
    const artist = String(u.searchParams.get('artist') || '').trim().slice(0, 160);
    const q = String(u.searchParams.get('q') || '').trim().slice(0, 120);
    const mode = String(u.searchParams.get('mode') || 'stream');
    if (!title) return send(req, res, 'AudioFlix TV', form(q, req) + '<p>Escolhe uma música na busca.</p>');
    const params = '?title=' + encodeURIComponent(title) + '&artist=' + encodeURIComponent(artist);
    const src = mode === 'mp3' ? '/api/mp3' + params : '/api/stream.mp3' + params;
    const outro = mode === 'mp3'
      ? '<a href="/play' + esc(params) + '&q=' + encodeURIComponent(q) + '">Tentar stream rápido</a>'
      : '<a href="/play' + esc(params) + '&mode=mp3&q=' + encodeURIComponent(q) + '">Não tocou? Tentar MP3 completo</a>';
    const dur = parseInt(u.searchParams.get('dur') || '0', 10) || 0;

    const related = await itunes(artist || title, 25);
    const seen = {}; const proximas = [];
    for (const t of related) {
      const k = String(t.trackName || '').toLowerCase();
      if (!t.trackName || k === title.toLowerCase() || seen[k]) continue;
      if (/ao vivo|cover|karaok|remix|ac[uú]stic|vers[aã]o|instrumental|playback/i.test(t.trackName)) continue;
      seen[k] = 1; proximas.push(t);
      if (proximas.length >= 8) break;
    }
    let fila = '';
    if (proximas.length) {
      fila = '<p>Próximas:</p>';
      proximas.forEach((t, i) => {
        fila += '<a class="item"' + (i === 0 ? ' id="next"' : '') + ' href="' + esc(playHref(t, q)) + '">'
          + (t.artworkUrl100 ? '<img class="capa" src="' + esc(t.artworkUrl100) + '" alt="">' : '')
          + esc(t.trackName) + '<small>' + esc(t.artistName) + '</small></a>';
      });
    }
    const img = String(u.searchParams.get('img') || '').slice(0, 300);
    const capa = /^https:\/\//.test(img)
      ? '<img class="grande" src="' + esc(img.replace('100x100', '400x400')) + '" alt="">' : '';
    const body = capa + '<p>Tocando:</p><p style="font-size:28px;color:#fff"><b>' + esc(title) + '</b>'
      + (artist ? ' — ' + esc(artist) : '') + '</p>'
      + '<audio id="audio" controls autoplay preload="auto" data-dur="' + dur + '" src="' + esc(src) + '"></audio>'
      + '<div style="height:14px;background:#2a2a35;border-radius:7px"><div id="bar" style="height:14px;width:0;background:#22c55e;border-radius:7px"></div></div>'
      + '<p id="time">0:00' + (dur ? ' / ' + Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0') : '') + '</p>'
      + '<p class="ctl"><button type="button" onclick="history.back()">⏮ Anterior</button>'
      + '<button type="button" onclick="var a=document.getElementById(\'audio\');a.currentTime=Math.max(0,a.currentTime-10)">⏪ -10s</button>'
      + '<button id="btnPlay" type="button" onclick="var a=document.getElementById(\'audio\');if(a.paused)a.play();else a.pause()">⏯ Pausar/Tocar</button>'
      + '<button type="button" onclick="var a=document.getElementById(\'audio\');a.currentTime=a.currentTime+10">⏩ +10s</button>'
      + (proximas.length ? '<button type="button" onclick="location.href=document.getElementById(\'next\').href">⏭ Próxima</button>' : '')
      + '</p>' + fila
      + '<p>Playlist continua sozinha. Volume é no controle da TV.</p>'
      + '<p>' + outro + '</p>'
      + '<p><a href="/?q=' + encodeURIComponent(q || artist || title) + '">Voltar pra busca</a></p>'
      + form(q, req);
    return send(req, res, 'AudioFlix TV — ' + title, body,
      histHeader(req, artist ? title + ' ' + artist : title));
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  return res.end('nao encontrado');
});

server.listen(PORT, () => console.log('AudioFlix TV em http://localhost:' + PORT));
