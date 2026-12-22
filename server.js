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

function send(req, res, title, body) {
  const html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(title) + '</title><style>'
    + '*{cursor:none!important}body{margin:0;background:#0b0b10;color:#f2f2f5;font-family:Arial,Helvetica,sans-serif}'
    + '.w{max-width:1000px;margin:0 auto;padding:28px 36px}'
    + 'h1{font-size:40px;margin:0 0 6px}h1 span{color:#e50914}'
    + 'p{font-size:19px;color:#b9b9c4}'
    + 'input{font-size:24px;padding:13px 15px;width:66%;border:2px solid #444;border-radius:8px;background:#17171f;color:#fff}'
    + 'button{font-size:24px;padding:13px 24px;border:0;border-radius:8px;background:#e50914;color:#fff}'
    + 'a.item{display:block;background:#17171f;color:#fff;text-decoration:none;border:2px solid #2a2a35;border-radius:10px;padding:15px 18px;margin:0 0 10px;font-size:23px;overflow:hidden}'
    + 'a.item small{display:block;color:#a7a7b3;font-size:18px;margin-top:3px}'
    + 'a:focus,button:focus,input:focus{outline:5px solid #22c55e;outline-offset:3px;background:#1d2b1d!important}'
    + 'audio{width:100%;margin:14px 0}.diag{color:#777;font-size:15px;word-break:break-all}'
    + 'a{color:#7dd3fc}img.capa{width:72px;height:72px;float:left;margin-right:16px;border-radius:8px}'
    + 'img.grande{width:220px;height:220px;border-radius:12px;float:left;margin:0 22px 14px 0}'
    + '.ctl button{margin:0 8px 10px 0}'
    + '</style></head><body><div class="w">'
    + '<h1>Audio<span>Flix</span> TV</h1>' + body
    + '<p class="diag" id="diag">Servidor respondeu e montou esta página.</p>'
    + '</div><script>'
    + 'var d=document.getElementById("diag"),m="";'
    + 'try{m=document.createElement("audio").canPlayType("audio/mpeg")||"nao"}catch(e){m="erro"}'
    + 'd.innerHTML="Diagnostico: pagina do servidor OK, JavaScript antigo rodou, MP3: "+m+"<br>Navegador: "+navigator.userAgent;'
    + 'document.onkeydown=function(e){e=e||window.event;var c=e.keyCode||e.which;'
    + 'var n=document.querySelectorAll("a.item,input,button"),i=-1,j;'
    + 'for(j=0;j<n.length;j++)if(n[j]===document.activeElement)i=j;'
    + 'if(c===27){var sg=document.getElementById("sug");if(sg)sg.innerHTML="";var qq=document.getElementById("q");if(qq)qq.focus();return false}'
    + 'if(c===40&&document.activeElement&&document.activeElement.id==="q"){var fa=document.querySelector("#sug a.item");if(fa){fa.focus();return false}}'
    + 'if((c===40||c===39)&&i<n.length-1){n[i+1].focus();return false}'
    + 'if((c===38||c===37)&&i>0){n[i-1].focus();return false}'
    + 'if(c===13&&document.activeElement&&document.activeElement.tagName==="A"){location.href=document.activeElement.href;return false}'
    + 'if(c===179||c===19){var a=document.getElementById("audio");if(a){if(a.paused)a.play();else a.pause()}return false}};'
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
    + 'var qin=document.getElementById("q"),sug=document.getElementById("sug"),st=null,lastQ="";'
    + 'function escT(x){return String(x||"").replace(/&/g,"&amp;").replace(/</g,"&lt;")}'
    + 'function doSug(){var v=qin.value.replace(/^\\s+|\\s+$/g,"");'
    + 'if(v.length<2||v===lastQ){if(v.length<2)sug.innerHTML="";return}lastQ=v;'
    + 'var x=new XMLHttpRequest();x.open("GET","/api/suggest?q="+encodeURIComponent(v),true);'
    + 'x.onreadystatechange=function(){if(x.readyState!==4)return;'
    + 'if(qin.value.replace(/^\\s+|\\s+$/g,"")!==v)return;'
    + 'try{var arr=JSON.parse(x.responseText),h="",i;'
    + 'for(i=0;i<arr.length;i++)h+="<a class=\\"item\\" href=\\""+arr[i].href+"\\">"+escT(arr[i].label)+"<small>"+escT(arr[i].sub)+"</small></a>";'
    + 'sug.innerHTML=h}catch(e){sug.innerHTML=""}};x.send()}'
    + 'if(qin&&sug){qin.onkeyup=function(e){e=e||window.event;var c=e.keyCode||e.which;'
    + 'if(c===40||c===38||c===13||c===27)return;clearTimeout(st);st=setTimeout(doSug,450)}}'
    + 'var f=document.getElementById("audio")||document.querySelector("a.item")||document.getElementById("q");if(f)f.focus();'
    + '</script></body></html>';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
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

function form(q) {
  return '<p>Versão leve pra TV antiga: buscar e tocar. Setas escolhem, OK toca.</p>'
    + '<form method="get" action="/">'
    + '<input id="q" name="q" type="text" autocomplete="off" value="' + esc(q) + '" placeholder="Buscar música ou artista"> '
    + '<button type="submit">Buscar</button></form><div id="sug"></div>';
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
    const items = dedupe(await itunes(q, 15), 6);
    return res.end(JSON.stringify(items.map((s) => ({
      label: s.trackName, sub: s.artistName || '', href: playHref(s, q),
    }))));
  }

  if (p === '/api/stream.mp3') {
    return proxyAudio(req, res, '/api/tv/stream.mp3?' + u.searchParams.toString());
  }
  if (p === '/api/mp3') {
    return proxyAudio(req, res, '/api/music/download-full-track?' + u.searchParams.toString() + '&inline=1');
  }

  if (p === '/' || p === '/tv') {
    const q = String(u.searchParams.get('q') || '').trim().slice(0, 120);
    if (!q) return send(req, res, 'AudioFlix TV', form(''));
    const items = dedupe(await itunes(q, 25), 12);
    let body = form(q);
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
    return send(req, res, 'AudioFlix TV — ' + q, body);
  }

  if (p === '/play' || p === '/tv/play') {
    const title = String(u.searchParams.get('title') || '').trim().slice(0, 160);
    const artist = String(u.searchParams.get('artist') || '').trim().slice(0, 160);
    const q = String(u.searchParams.get('q') || '').trim().slice(0, 120);
    const mode = String(u.searchParams.get('mode') || 'stream');
    if (!title) return send(req, res, 'AudioFlix TV', form(q) + '<p>Escolhe uma música na busca.</p>');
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
      + '<button type="button" onclick="var a=document.getElementById(\'audio\');if(a.paused)a.play();else a.pause()">⏯ Pausar/Tocar</button>'
      + '<button type="button" onclick="var a=document.getElementById(\'audio\');a.currentTime=a.currentTime+10">⏩ +10s</button>'
      + (proximas.length ? '<button type="button" onclick="location.href=document.getElementById(\'next\').href">⏭ Próxima</button>' : '')
      + '</p>' + fila
      + '<p>Playlist continua sozinha. Volume é no controle da TV.</p>'
      + '<p>' + outro + '</p>'
      + '<p><a href="/?q=' + encodeURIComponent(q || artist || title) + '">Voltar pra busca</a></p>'
      + form(q);
    return send(req, res, 'AudioFlix TV — ' + title, body);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  return res.end('nao encontrado');
});

server.listen(PORT, () => console.log('AudioFlix TV em http://localhost:' + PORT));
