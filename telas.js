'use strict';
(window.GEMA_PARTES = window.GEMA_PARTES || {}).telas = VERSAO;
// ================= navegação =================
// V68.4: barra com Início, Extrato e Menu; o + flutua acima da barra; o resto fica no Menu (abre de baixo)
const TABS = [['resumo', 'home-2', 'Início'], ['lanc', 'receipt', 'Extrato'], ['menu', 'menu-2', 'Menu']];
const PLANO = ['contas', 'dividas', 'metas', 'ano', 'fixas', 'agenda'];
// algo urgente para o ponto vermelho do Menu: cartão acima do limite, conta vencida sem pagar ou saldo previsto negativo
function cartoesAcimaLimite() { try { return ativas().filter(c => (c.tipo === 'cartao' || c.tipo === 'loja') && c.limite > 0 && (V.quem === 'all' || c.dono === V.quem)).map(c => ({ c, uso: usoLimite(c) })).filter(x => x.uso > x.c.limite + 0.01); } catch (e) { return []; } }
// v70.3: conta corrente com limite cadastrado e saldo real de hoje negativo
function chequeEspecial() { try { return ativas().filter(c => c.tipo === 'conta' && c.chequeEsp > 0 && (V.quem === 'all' || c.dono === V.quem)).map(c => ({ c, s: r2(saldoEm(c, today())) })).filter(x => x.s < -0.004); } catch (e) { return []; } }
function temUrgente() {
  try { if (!S.eu || !S.contas.length) return false;
    if (cartoesAcimaLimite().length || vencendo().atr.length || chequeEspecial().length) return true;
    const sd = saldoDiario(); return !!(sd && sd.baixo && sd.baixo.s < 0); } catch (e) { return false; }
}
function renderNav() {
  const at = V.tab === 'resumo' || V.tab === 'lanc' ? V.tab : 'menu';
  $('#nav').innerHTML = TABS.map(([k, i, n]) => k === 'menu'
    ? `<button class="${at === k ? 'on' : ''}" data-menu aria-label="Menu${V.urg ? ', tem aviso' : ''}">${(at === k ? tiF : ti)(i, 23)}<span>${n}</span>${V.urg ? '<i class="ndot"></i>' : ''}</button>`
    : `<button class="${at === k ? 'on' : ''}" data-tab="${k}">${(at === k ? tiF : ti)(i, 23)}<span>${n}</span></button>`).join('')
    + `<button class="fab ${V.maisAberto ? 'aberto' : ''}" data-mais aria-label="Adicionar">${ti(V.maisAberto ? 'x' : 'plus', 26)}</button>`;
}
// escrita GEMA (GE verde-abacate, MA amarelo do caroço)
const MARCA_SVG = `<svg viewBox="0 0 728 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GeMa"><path d="M170,0 L14,0 L0,14 L0,86 L14,100 L170,100 L170,44 L92,44 L92,64 L148,64 L148,78 L22,78 L22,22 L170,22 Z" transform="translate(0,0) scale(1)" fill="#7FAE3A" fill-rule="evenodd"/><path d="M150,0 L14,0 L0,14 L0,86 L14,100 L150,100 L150,78 L22,78 L22,61 L128,61 L128,39 L22,39 L22,22 L150,22 Z" transform="translate(186,0) scale(1)" fill="#7FAE3A" fill-rule="evenodd"/><path d="M0,100 L0,0 L42,0 L95,58 L148,0 L190,0 L190,100 L168,100 L168,32 L106,96 L84,96 L22,32 L22,100 Z" transform="translate(352,0) scale(1)" fill="#F2C230" fill-rule="evenodd"/><path d="M0,100 L0,14 L14,0 L156,0 L170,14 L170,100 L148,100 L148,68 L22,68 L22,100 Z M22,22 L148,22 L148,46 L22,46 Z" transform="translate(558,0) scale(1)" fill="#F2C230" fill-rule="evenodd"/></svg>`;
const marcaTopo = () => `<div class="marca"><img src="gema-192.png" alt="">${MARCA_SVG}</div>`;
// valor com centavos menores
const brlC = v => { if (PRIV && !SEM_MASCARA) return 'R$ •••'; const t = BRL.format(Math.round((v || 0) * 100) / 100); const i = t.lastIndexOf(','); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<span class="cents">' + esc(t.slice(i)) + '</span>'; };
// logo e cor do banco
function bancoDe(c) { if (c && c.logo) { const l = BANCOS.find(x => x[4] === c.logo); if (l) return l; } const N = P.norm((c && (c.banco || c.nome)) || ''); return BANCOS.find(([re]) => re.test(N)) || null; }
const corBanco = c => (c && c.cor) || ((bancoDe(c) || [])[2]) || '#4A5568';
function logoMini(c, size = 24) {
  const b = bancoDe(c), img = c && c.icone ? c.icone : c && c.logo ? 'logo-' + c.logo + '.png?v=55' : b && b[4] ? 'logo-' + b[4] + '.png?v=55' : '';
  if (img) return `<span class="lgc" style="width:${size}px;height:${size}px"><img src="${esc(img)}" alt="" loading="lazy" onerror="this.parentNode.innerHTML='${ti('building-bank', 14).replace(/"/g, '&quot;')}'"></span>`;
  return `<span class="lgc" style="width:${size}px;height:${size}px;color:${corBanco(c)}">${ti(c && c.tipo === 'invest' ? 'pig-money' : 'building-bank', Math.round(size * .6))}</span>`;
}
// aviso embaixo com "Desfazer"
function toastDesfazer(msg, desfaz) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = `<span>${esc(msg)}</span>${desfaz ? '<button>Desfazer</button>' : ''}`; document.body.appendChild(d);
  if (desfaz) d.querySelector('button').onclick = () => { d.remove(); desfaz(); }; setTimeout(() => d.remove(), 4200); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b && b.closest('.nav')) { V.voltaPg = null; V.impConta = null; } // v69.1: navegar pela barra esquece o “voltar”
  if (b) { if (b.closest('.nav') && b.dataset.tab === 'ajustes' || b.hasAttribute('data-irajc')) V.maisSec = b.hasAttribute('data-irajc') ? (b.dataset.irajc || 'g-conta') : null; V.tab = b.dataset.tab; render(); window.scrollTo(0, 0); }
});
function render() {
  _fx.tx = null; JLC = null; if (V.tab !== 'lanc') V.sel = null;
  V.urg = temUrgente(); renderNav();
  if (!S.eu || precisaFamilia()) return renderEntrada();
  if (V.tab === 'agenda') { V.tab = 'contas'; V.calAb = true; }
  ({ resumo: rResumo, lanc: rLanc, importar: rImportar, dividas: rDividas, ajustes: rAjustes, fixas: rFixas, ano: rAno, metas: rMetas, contas: rContas })[V.tab]();
  if (PLANO.includes(V.tab)) { document.querySelectorAll('#app .voltar').forEach(x => x.remove()); const h1 = $('#app h1'); const r = h1 && h1.closest('.row'); if (r && r.parentNode === $('#app')) r.remove(); else if (h1 && h1.parentNode.parentNode === $('#app')) h1.parentNode.remove();
    if (V.tab === 'fixas') $('#app').insertAdjacentHTML('afterbegin', navMes(true));
    if (V.tab === 'contas') $('#app').insertAdjacentHTML('afterbegin', navMes(true));
    if (V.tab === 'ano') $('#app').insertAdjacentHTML('afterbegin', `<div class="mesnav"><button class="arr" data-ano="-1" aria-label="Ano anterior">${ti('chevron-left', 16)}</button><button class="lbl">${V.ano}</button><button class="arr" data-ano="1" aria-label="Próximo ano">${ti('chevron-right', 16)}</button></div>`); }
  // v69.5: sem o bloco “Planejamento”: cada tela tem o seu título e volta ao Menu (Contas fixas volta para Contas do mês)
  if (PLANO.includes(V.tab)) $('#app').insertAdjacentHTML('afterbegin', marcaTopo() + `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${V.tab === 'fixas' ? 'data-tab="contas"' : 'data-menu'} aria-label="Voltar">${ti('chevron-left')}</button><h1>${({ contas: 'Contas do mês', fixas: 'Contas fixas', dividas: 'O que devemos', metas: 'Metas e orçamento', ano: 'Ano' })[V.tab] || ''}</h1></div>`);
}
function toast(msg) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; if (/^(Pago|Parcelas pagas|Pagamento ligado|Pagamento lançado|Fatura paga|Quitad)/.test(msg)) d.insertAdjacentHTML('afterbegin', '<svg class="tk" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#7FD23C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'); document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }

function cabecalho(titulo, comMes = true, comQuem = true) {
  return `<div class="row between" style="margin-bottom:12px">
    <div>${comMes ? `<div class="tiny" style="font-weight:600;text-transform:uppercase;letter-spacing:.05em">${esc(titulo)}</div>` : ''}
    <h1 style="${comMes ? '' : 'font-size:28px;margin-top:6px'}">${comMes ? `<span data-mgrade="1" style="cursor:pointer" role="button" aria-label="Escolher o mês">${esc(mlabel(V.mes))} ${ti('chevron-down', 18)}</span>` : esc(titulo)}</h1></div>
    ${comMes ? `<div class="row" style="gap:6px"><button class="iconbtn" data-mes="-1" aria-label="Mês anterior">${ic('left')}</button><button class="iconbtn" data-mes="1" aria-label="Próximo mês">${ic('right')}</button></div>` : ''}
  </div>
  ${comQuem ? `<div class="seg" style="margin-bottom:14px">${quemOpts().map(([k, n]) => `<button class="${V.quem === k ? 'on' : ''}" data-quem="${k}">${esc(n)}</button>`).join('')}</div>` : ''}`;
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-mes]'); if (m) { V.mes = addMonth(V.mes, +m.dataset.mes); render(); }
  const q = e.target.closest('[data-quem]'); if (q) { V.quem = q.dataset.quem; render(); }
});

document.addEventListener('click', e => { if (e.target.closest('[data-dicaios]')) { S.dicaIos = true; salvaLocal(); render(); } if (e.target.closest('[data-dicasync]')) { S.dicaSync = true; salvaLocal(); render(); } });

// ================= boas-vindas =================
// primeira tela: login (traz tudo da nuvem) ou pular e usar só neste celular
const emailDe = u => String((u && u.email) || '').toLowerCase();
const logadoOk = () => !!(SYNC.user && SYNC.user.emailVerified);
const precisaFamilia = () => logadoOk() && !SYNC.famOk;
// código do convite vindo do link (?convite=ABC123)
try { const q = new URLSearchParams(location.search).get('convite'); if (q) { sessionStorage.setItem('gema-convite', q); history.replaceState(null, '', location.pathname); } } catch (e) {}
const conviteDoLink = () => { try { return sessionStorage.getItem('gema-convite') || ''; } catch (e) { return ''; } };
function renderEntrada() {
  $('#nav').innerHTML = '';
  const topo = `<div class="entrada-top"><img src="gema-512.png" alt="">${MARCA_SVG}<p>As finanças da família num lugar só.</p></div>`;
  const modo = V.entModo || (conviteDoLink() ? 'entrar' : '');
  const passos = n => `<div class="passos">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
  // 1. ainda sem login: criar ou entrar
  if (!logadoOk()) {
    if (!modo) {
      $('#app').innerHTML = topo + `<button class="btn pri full big" id="ent-criar">${ti('home-heart', 18)} Criar minha família</button>
        <button class="btn full big" id="ent-entrar" style="margin-top:10px">${ti('ticket', 18)} Entrar numa família com código</button>
        <p class="tiny" style="text-align:center;margin-top:10px">Recebeu um convite? Use o segundo botão.</p>
        <button class="btn full" id="ent-pular" style="margin-top:14px;background:none">Usar só neste celular, sem login</button>`;
      $('#ent-criar').onclick = () => { V.entModo = 'criar'; render(); };
      $('#ent-entrar').onclick = () => { V.entModo = 'entrar'; render(); };
      $('#ent-pular').onclick = () => { V.entModo = 'local'; render(); };
      return;
    }
    if (modo === 'local') return telaPessoas(topo, null);
    const carregando = FB_CFG && !window.firebase && SYNC.estado !== 'offline';
    $('#app').innerHTML = topo + passos(1) + `<p class="small" style="margin:0 2px 10px"><b>${modo === 'criar' ? 'Passo 1: crie o seu login' : 'Passo 1: crie o seu login (ou entre, se já tem)'}</b><br><span class="muted">Cada pessoa da família usa o próprio e-mail e senha.</span></p>`
      + (carregando ? `<div class="card empty small">${ti('cloud', 18, 'style="vertical-align:-3px"')} Preparando o login…</div>` : FB_CFG && window.firebase ? cardSync() : `<div class="card small">Sem internet agora. Tente de novo quando a conexão voltar.</div>`)
      + `<button class="btn full" id="ent-voltar" style="margin-top:6px;background:none">${ti('chevron-left', 16)} Voltar</button>`;
    if (FB_CFG && window.firebase) ligaCardSync();
    $('#ent-voltar').onclick = () => { V.entModo = ''; try { sessionStorage.removeItem('gema-convite'); } catch (e) {} render(); };
    return;
  }
  if (SYNC.buscandoFam) { $('#app').innerHTML = topo + `<div class="card empty">${ti('cloud-download', 36)}<div style="margin-top:6px">Procurando a sua família…</div></div>`; return; }
  // 2. com login e sem família: criar (pessoas) ou entrar com código
  if (modo === 'entrar') {
    const c0 = conviteDoLink().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GEMA/, '');
    $('#app').innerHTML = topo + passos(2) + `<div class="card"><h2 style="margin-bottom:2px">Digite o código do convite</h2><p class="small muted" style="margin-top:0">Quem convidou mandou um código de 6 letras e números, como GEMA-K7P2QX.</p>
      <input class="f codigo" id="ent-cod" maxlength="11" autocapitalize="characters" autocomplete="off" placeholder="K7P2QX" value="${esc(c0)}">
      <div class="tiny" id="ent-err" style="color:var(--red);margin-top:6px"></div>
      <button class="btn pri full" id="ent-ok" style="margin-top:12px">Entrar na família</button>
      <p class="tiny" style="margin-bottom:0">Ao entrar, este celular passa a mostrar os dados da família. O que estava só aqui é apagado.</p></div>
      <button class="btn full" id="ent-outro" style="background:none">Prefiro criar uma família nova</button>
      <button class="btn full" id="ent-sair" style="background:none">${ti('logout', 16)} Sair do login ${esc(emailDe(SYNC.user))}</button>`;
    const err = $('#ent-err');
    $('#ent-ok').onclick = async () => { err.textContent = ''; const b = $('#ent-ok'); b.disabled = true; b.textContent = 'Entrando…';
      try { const d = await entrarComCodigo($('#ent-cod').value); try { sessionStorage.removeItem('gema-convite'); } catch (e) {} V.entModo = ''; V.tab = 'resumo'; render(); toast('Bem-vindo(a) à ' + (d.nomeFam || 'família')); }
      catch (e) { err.textContent = e && e.code === 'permission-denied' ? 'Esse convite não vale mais. Peça um novo.' : (e && e.message) || 'Não deu certo'; b.disabled = false; b.textContent = 'Entrar na família'; } };
    $('#ent-outro').onclick = () => { V.entModo = 'criar'; try { sessionStorage.removeItem('gema-convite'); } catch (e) {} render(); };
    $('#ent-sair').onclick = async () => { await firebase.auth().signOut(); V.entModo = ''; render(); };
    return;
  }
  telaPessoas(topo + passos(2), true);
}
// quem faz parte da família (ao criar a família ou ao usar só neste celular)
function telaPessoas(topo, comLogin) {
  const nomes = (V.entNomes = V.entNomes || (S.pessoas.length ? S.pessoas.map(p => p.nome) : ['']));
  const temDados = S.tx.some(t => !t.del) || S.contas.length;
  $('#app').innerHTML = topo + `<div class="card"><h2 style="margin-bottom:2px">Quem faz parte da família?</h2><p class="small muted" style="margin-top:0">Comece por você. Dá para adicionar mais pessoas depois.</p>
    ${nomes.map((n, i) => `<div class="row" style="gap:8px;margin-top:8px"><div class="avatar" style="width:34px;height:34px;flex:none;background:var(--${i % 2 ? 'p2' : 'p1'}bg);color:var(--${i % 2 ? 'p2' : 'p1'})">${esc((n || '?')[0].toUpperCase())}</div><input class="f" data-enome="${i}" value="${esc(n)}" placeholder="${i ? 'Nome de outra pessoa' : 'Seu nome'}" style="flex:1">${i ? `<button class="iconbtn" data-erem="${i}" aria-label="Tirar" style="box-shadow:none">${ti('x', 16)}</button>` : comLogin ? '<span class="tag acc">admin</span>' : ''}</div>`).join('')}
    <button class="btn sm" id="ent-mais" style="margin-top:10px">${ti('plus', 15)} Adicionar pessoa</button>
    ${temDados ? `<div class="grupo-t" style="margin-top:16px">Os dados que já estão neste celular</div><div class="seg" id="ent-dados"><button class="on" data-ed="zero">Começar do zero</button><button data-ed="levar">Levar para a família</button></div>
      <div class="tiny" style="margin-top:6px">Começar do zero apaga contas, lançamentos, dívidas, fixas e metas deste celular. Regras e categorias ficam.</div>` : ''}
    <button class="btn pri full" id="ent-criarok" style="margin-top:16px">${comLogin ? 'Criar família' : 'Começar'}</button></div>
    <button class="btn full" id="ent-voltar2" style="background:none">${ti('chevron-left', 16)} ${comLogin ? 'Tenho um código de convite' : 'Voltar'}</button>`;
  const lerNomes = () => document.querySelectorAll('[data-enome]').forEach(x => nomes[+x.dataset.enome] = x.value.trim());
  $('#ent-mais').onclick = () => { lerNomes(); nomes.push(''); render(); setTimeout(() => { const l = document.querySelectorAll('[data-enome]'); l[l.length - 1].focus(); }, 30); };
  document.querySelectorAll('[data-erem]').forEach(x => x.onclick = () => { lerNomes(); nomes.splice(+x.dataset.erem, 1); render(); });
  let levar = false; document.querySelectorAll('[data-ed]').forEach(x => x.onclick = () => { levar = x.dataset.ed === 'levar'; document.querySelectorAll('[data-ed]').forEach(y => y.classList.toggle('on', y === x)); });
  $('#ent-voltar2').onclick = () => { V.entModo = comLogin ? 'entrar' : ''; render(); };
  $('#ent-criarok').onclick = async () => {
    lerNomes(); const ok = nomes.filter(Boolean); if (!nomes[0]) { toast('Escreva o seu nome'); return; }
    const b = $('#ent-criarok'); b.disabled = true; b.textContent = 'Criando…';
    try {
      if (comLogin) await criarFamilia(ok, levar);
      else { if (!levar) zeraLocal(); S.pessoas = ok.map((n, i) => Object.assign(S.pessoas[i] || {}, { id: (S.pessoas[i] || {}).id || 'p' + (i + 1), nome: n, aliases: [n] })); S.pessoasUpd = Date.now(); S.eu = S.pessoas[0].id; S.pulouLogin = true; save(false); }
      V.entModo = ''; V.entNomes = null; V.tab = 'resumo'; render(); toast(comLogin ? 'Família criada. Agora cadastre as contas.' : 'Pronto. Agora cadastre as contas.');
    } catch (e) { toast((e && e.message) || 'Não deu certo'); b.disabled = false; b.textContent = comLogin ? 'Criar família' : 'Começar'; }
  };
}
document.addEventListener('click', e => { if (e.target.closest('[data-irpessoas]')) { V.tab = 'ajustes'; V.maisSec = 'pessoas'; render(); setTimeout(() => { const x = document.querySelector('#aj-pessoas'); if (x) x.scrollIntoView({ behavior: 'smooth' }); }, 50); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-eu]'); if (b) { S.eu = b.dataset.eu; save(false); render(); } });

// ================= RESUMO =================
function donut(parts, total) {
  const R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = parts.map(p => { const len = total ? p.v / total * C : 0; const s = `<circle r="${R}" cx="64" cy="64" fill="none" stroke="${p.cor}" stroke-width="18" stroke-dasharray="${Math.max(len - 1.5, 0)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 64 64)"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 128 128" width="128" height="128" style="flex:none"><circle r="${R}" cx="64" cy="64" fill="none" stroke="var(--soft)" stroke-width="18"/>${segs}
  <text x="64" y="60" text-anchor="middle" font-size="10" fill="var(--tx2)" font-family="Inter">Despesas</text><text x="64" y="76" text-anchor="middle" font-size="14" font-weight="700" fill="var(--tx)" font-family="Inter">${esc(brl0(total))}</text></svg>`;
}
const atrasada = t => abertoT(t) && vuT(t) < today();
function gastoAcumulado(mk, diario) {
  const dias = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate(); const v = new Array(dias + 1).fill(0);
  for (const t of live()) { if (!filtraQuem(t) || mesDe(t) !== mk || !gasto(t)) continue; const d = ehCart(conta(t.conta)) && t.venc ? t.venc : t.data; v[+d.slice(8, 10)] -= valorGasto(t); }
  if (diario) return v;
  for (let i = 1; i <= dias; i++) v[i] += v[i - 1];
  return v;
}
function graficoAcumulado() {
  const ant = addMonth(V.mes, -1), hoje = today(), atual = mkey(hoje) === V.mes, futuro = V.mes > mkey(hoje);
  if (futuro) return '';
  const diario = V.evo === 'dia', A = gastoAcumulado(V.mes, diario), B = gastoAcumulado(ant, diario);
  const ate = atual ? +hoje.slice(8, 10) : A.length - 1;
  const W = 320, H = 132, x0 = 34, top = 18, bot = 18, mAnt = MES[+ant.slice(5) - 1].toLowerCase(), mAt = MES[+V.mes.slice(5) - 1].toLowerCase();
  const seg = `<div class="seg mini">${[['acum', 'Acumulado'], ['dia', 'Por dia']].map(([k, n]) => `<button class="${(V.evo || 'acum') === k ? 'on' : ''}" data-evo="${k}">${n}</button>`).join('')}</div>`;
  const dx = d => x0 + 4 + (d - 1) / 30 * (W - x0 - 8), eixoX = [1, 10, 20, 30].map(d => `<text x="${dx(d).toFixed(1)}" y="${H - 3}" text-anchor="middle" font-size="10" fill="var(--tx3)">${d}</text>`).join('');
  let svg, topo, rod;
  if (diario) {
    const vals = A.slice(1, ate + 1), mx = escalaTopo(Math.max(1, ...vals)), y = v => H - bot - v / mx * (H - top - bot), bw = (W - x0 - 8) / 31;
    const tot = vals.reduce((a, v) => a + v, 0), med = tot / Math.max(1, vals.length), maior = vals.indexOf(Math.max(...vals));
    svg = grade(W, H, x0, y, mx) + vals.map((v, i) => v > 0.004 ? `<rect x="${(dx(i + 1) - bw / 2 + 1).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" rx="2.5" fill="${i === maior ? 'var(--red)' : 'var(--acc)'}"/>` : '').join('')
      + (tot > 0.004 ? `<line x1="${x0}" x2="${W}" y1="${y(med).toFixed(1)}" y2="${y(med).toFixed(1)}" stroke="var(--tx2)" stroke-width="1.2" stroke-dasharray="5 4"/><text x="${W}" y="${(y(med) - 5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="700" fill="var(--tx2)">média ${esc(brl0(med))}</text>` : '') + eixoX;
    topo = tot > 0.004 ? pilula(`Maior gasto no dia ${maior + 1}: ${esc(brl0(vals[maior]))}`, 'red') : '';
    rod = tot > 0.004 ? '<span class="muted">Compras no cartão aparecem no dia do vencimento da fatura.</span>' : 'Sem despesas neste mês.';
  } else {
    const mx = escalaTopo(Math.max(1, ...A.slice(0, ate + 1), ...B)), y = v => H - bot - v / mx * (H - top - bot);
    const pts = (arr, n) => arr.slice(1, n + 1).map((v, i) => [dx(i + 1), y(v)]);
    const path = P2 => P2.map(([px, py], i) => (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1)).join(' ');
    const PA = pts(A, ate), PB = pts(B, B.length - 1), dif = A[ate] - (B[Math.min(ate, B.length - 1)] || 0), [ex, ey] = PA[PA.length - 1] || [dx(1), y(0)];
    svg = `<defs><linearGradient id="gev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.32"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>`
      + grade(W, H, x0, y, mx)
      + (PB.length ? `<path d="${path(PB)}" fill="none" stroke="var(--tx3)" stroke-width="2" stroke-dasharray="4 4" opacity=".7"/>` : '')
      + (PA.length ? `<path d="${path(PA)} L${ex.toFixed(1)} ${y(0).toFixed(1)} L${PA[0][0].toFixed(1)} ${y(0).toFixed(1)}Z" fill="url(#gev)"/><path d="${path(PA)}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="var(--card)" stroke="var(--acc)" stroke-width="3"/><text x="${Math.min(ex, W - 4).toFixed(1)}" y="${Math.max(11, ey - 10).toFixed(1)}" text-anchor="${ex > W - 40 ? 'end' : 'middle'}" font-size="11" font-weight="700" fill="var(--tx)">${esc(brl0(A[ate]))}</text>` : '') + eixoX;
    topo = !B[B.length - 1] ? '' : Math.abs(dif) < 1 ? pilula(`Igual a ${mAnt}`, 'acc') : pilula(`${dif > 0 ? '▲' : '▼'} ${esc(brl0(Math.abs(dif)))} ${dif > 0 ? 'a mais' : 'a menos'} que ${atual ? 'no mesmo dia de ' : ''}${mAnt}`, dif > 0 ? 'red' : 'grn');
    rod = `<div class="row small muted" style="gap:14px"><span><span class="dot" style="display:inline-block;background:var(--acc)"></span> ${esc(MES[+V.mes.slice(5) - 1])}</span><span><span class="dot" style="display:inline-block;background:var(--tx3)"></span> ${esc(MES[+ant.slice(5) - 1])} (tracejado)</span></div>`;
  }
  const vazio = !(Math.max(0, ...A.slice(0, ate + 1)) > 0.004) && !(Math.max(0, ...B) > 0.004);
  if (vazio) return `<div class="card"><div class="row between" style="flex-wrap:wrap;gap:6px"><h2 style="margin:0">Evolução das despesas${V.tab === 'ano' ? ' em ' + mAt : ''}</h2></div><div class="small muted" style="margin-top:8px">Sem despesas neste mês até agora.</div></div>`;
  return `<div class="card"><div class="row between" style="flex-wrap:wrap;gap:6px"><h2 style="margin:0">Evolução das despesas${V.tab === 'ano' ? ' em ' + mAt : ''}</h2>${seg}</div>
  ${topo ? `<div style="margin-top:10px">${topo}</div>` : ''}
  ${diario && !(Math.max(0, ...A.slice(1, ate + 1)) > 0.004) ? '' : `<svg viewBox="0 0 ${W} ${H}" width="100%" style="margin:10px 0 6px;display:block;overflow:visible">${svg}</svg>`}
  <div class="small">${diario && !(Math.max(0, ...A.slice(1, ate + 1)) > 0.004) ? 'Sem despesas neste mês até agora.' : rod}</div></div>`;
}
// gráficos: número curto no eixo (1,5 mil) e topo "redondo" da escala
const kfmt = v => v >= 1000 ? (Math.round(v / 100) / 10).toString().replace('.', ',').replace(/,0$/, '') + ' mil' : String(Math.round(v));
const escalaTopo = v => { if (!(v > 0)) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => f <= x) || 10) * e; };
const grade = (W, H, x0, y, mx) => [0, mx / 2, mx].map(v => `<line x1="${x0}" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1" ${v ? 'stroke-dasharray="3 4"' : ''}/><text x="${x0 - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--tx3)">${v ? kfmt(v) : '0'}</text>`).join('');
const pilula = (txt, cor) => `<span style="display:inline-block;background:var(--${cor}bg);color:var(--${cor});border-radius:99px;padding:3px 10px;font-size:12.5px;font-weight:700">${txt}</span>`;
// cor mais clara (mistura com branco): tons da mesma categoria para as subcategorias
const clareia = (hex, f) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16); return '#' + [16, 8, 0].map(b => Math.round(((n >> b) & 255) + (255 - ((n >> b) & 255)) * f).toString(16).padStart(2, '0')).join(''); };
// meia-lua das despesas (Para onde foi): cada fatia é uma categoria (ou subcategoria), da esquerda para a direita
function meiaLua(L, corDe, R, w, gap) {
  const t = L.reduce((a, [, v]) => a + v, 0) || 1, cx = R + w, cy = R + w; let a0 = 180, h = '';
  const p = d => [cx + R * Math.cos(d * Math.PI / 180), cy + R * Math.sin(d * Math.PI / 180)];
  L.forEach(([k, v], i) => { const sw = v / t * 180, s = a0 + (i ? gap / 2 : 0), e = a0 + sw - (i < L.length - 1 ? gap / 2 : 0); a0 += sw;
    const [x1, y1] = p(s), [x2, y2] = p(Math.max(e, s + .4)), rd = sw > 7 || L.length === 1;
    h += `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${corDe(k, i)}" stroke-width="${w}" stroke-linecap="${rd ? 'round' : 'butt'}"/>`; });
  return `<svg viewBox="-2 -2 ${2 * (R + w) + 4} ${R + w + 6}" width="100%" style="display:block;overflow:visible">${h}</svg>`;
}
// rosca das despesas por categoria
function rosca(cats, total, centro, corDe) {
  let off = 25; const tot = cats.reduce((a, [, v]) => a + v, 0) || 1;
  const segs = cats.map(([k, v]) => { const p = v / tot * 100, g = cats.length > 1 ? Math.min(.8, p / 3) : 0, d = Math.max(.01, p - g);
    const h = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${corDe ? corDe(k) : catInfo('despesa', k).cor}" stroke-width="5.5" stroke-dasharray="${d.toFixed(3)} ${(100 - d).toFixed(3)}" stroke-dashoffset="${off.toFixed(3)}"/>`; off -= p; return h; }).join('');
  return `<div class="rosca"><svg viewBox="0 0 42 42" width="168" height="168"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--soft)" stroke-width="5.5"/>${segs}</svg><div class="rc"><div class="tiny">${centro}</div><b>${esc(brl(total))}</b></div></div>`;
}
// ---- Início: peças
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const DIASEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const hojeExtenso = () => { const d = new Date(); return DIASEM[d.getDay()] + ', ' + d.getDate() + ' de ' + MES[d.getMonth()].toLowerCase(); };
function topoInicio() {
  const cor = !SYNC.on ? 'var(--tx3)' : SYNC.estado === 'erro' ? 'var(--red)' : 'var(--acc)';
  return marcaTopo() + `<div class="topo"><div><div class="tiny">${esc(hojeExtenso())}</div><div class="ola">${saudacao()}, ${esc(pnome(S.eu))}</div></div>
    <div class="row" style="gap:10px"><button class="iconbtn olho" data-priv aria-label="${PRIV ? 'Mostrar valores' : 'Esconder valores'}" style="box-shadow:none;background:none">${ti(PRIV ? 'eye-off' : 'eye', 20)}</button>
    <span class="syncdot" style="background:${cor}" title="${SYNC.on ? (SYNC.estado === 'erro' ? 'Erro na sincronização' : 'Sincronizado') : 'Só neste celular'}" data-tab="ajustes"></span>
    <button class="avatar" data-tab="ajustes" aria-label="Mais">${esc((pnome(S.eu)[0] || '?').toUpperCase())}</button></div></div>`;
}
function navMes(comQuem = true) {
  const hoje = mkey(today());
  return `<div class="mesnav"><button class="arr" data-mes="-1" aria-label="Mês anterior">${ti('chevron-left', 16)}</button><button class="lbl" data-mgrade="1" aria-label="Escolher o mês">${esc(mlabel(V.mes))} ${ti('chevron-down', 13)}</button><button class="arr" data-mes="1" aria-label="Próximo mês">${ti('chevron-right', 16)}</button>
    ${comQuem ? `<select class="mini-sel quem" data-quemsel aria-label="De quem">${quemOpts().map(([k, n]) => `<option value="${k}" ${V.quem === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>`;
}
// escolher o mês numa grade (em vez de apertar a seta várias vezes)
function mesGradeSheet() {
  let ano = +V.mes.slice(0, 4); const hoje = mkey(today()), cheios = new Set(live().map(t => mkey(t.data)));
  const sh = sheet('<div id="mg"></div>');
  const desenha = () => { sh.querySelector('#mg').innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button><div class="row" style="gap:6px"><button class="iconbtn" data-ma="-1" aria-label="Ano anterior">${ti('chevron-left', 16)}</button><b style="min-width:54px;text-align:center">${ano}</b><button class="iconbtn" data-ma="1" aria-label="Próximo ano">${ti('chevron-right', 16)}</button></div><button class="chip" data-mhoje>Este mês</button></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${MES.map((n, i) => { const mk = ano + '-' + String(i + 1).padStart(2, '0'), sel = mk === V.mes, tem = cheios.has(mk); return `<button class="btn ${sel ? 'pri' : ''}" data-mk="${mk}" style="position:relative;${!tem && !sel ? 'opacity:.55' : ''};${mk === hoje && !sel ? 'outline:2px solid var(--acc);' : ''}">${esc(n.slice(0, 3))}${tem ? `<span style="position:absolute;top:6px;right:8px;width:6px;height:6px;border-radius:50%;background:${sel ? 'currentColor' : 'var(--acc)'}"></span>` : ''}</button>`; }).join('')}</div>`;
    sh.querySelectorAll('[data-ma]').forEach(b => b.onclick = () => { ano += +b.dataset.ma; desenha(); });
    sh.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { V.mes = b.dataset.mk; sh.remove(); render(); });
    sh.querySelector('[data-mhoje]').onclick = () => { V.mes = hoje; sh.remove(); render(); }; };
  desenha();
}
document.addEventListener('click', e => { if (e.target.closest('[data-mgrade]')) mesGradeSheet(); });
document.addEventListener('change', e => { const q = e.target.closest('[data-quemsel]'); if (q) { V.quem = q.value; render(); } const f = e.target.closest('[data-fluxosel]'); if (f) { V.fluxoConta = f.value; const y = window.scrollY; render(); window.scrollTo(0, y); } });
const ehCofre = c => c.tipo === 'invest';
const nomeCofre = c => c.capital || /^COTAS CAPITAL/.test(P.norm(c.nome)) ? 'Guardado (capital)' : 'Poupança e investimento';
function cardsContas(L) {
  const topo = L.filter(x => !(ehCofre(x.c) && x.c.daConta && L.some(y => y.c.id === x.c.daConta)));
  if (!topo.length) return '';
  return `<div class="secao"><b>Minhas contas</b><button data-iracontas>Ver todas</button></div><div class="ccmini">${topo.map(x => {
    const cof = L.filter(y => ehCofre(y.c) && y.c.daConta === x.c.id && y.s != null), tc = cof.reduce((a, y) => a + y.s, 0);
    const sub = x.semExtrato ? '<span style="color:var(--amb)">sem extrato no mês</span>' : x.s == null ? 'informar saldo' : tc > 0.004 ? `<span style="color:var(--grn)">+ ${esc(brl0(tc))} guardado</span>` : esc(pnome(x.c.dono));
    return `<button data-contad="${x.c.id}"><div class="t">${logoMini(x.c, 24)}<span class="n">${esc(x.c.nome)}</span>${S.pessoas.length > 1 ? `<span class="pp">${esc((pnome(x.c.dono)[0] || '').toUpperCase())}</span>` : ''}</div>
      <div class="v" style="${x.s != null && x.s < 0 ? 'color:var(--red)' : ''}">${x.s == null ? '—' : (x.s < 0 ? '− ' : '') + esc(brl(Math.abs(x.s)))}</div><div class="s">${sub}</div></button>`; }).join('')}</div>`;
}
// fatura do mês que ainda não foi importada (cartão com compras no mês anterior e nada neste)
function faturasFaltando(mk) {
  const hoje = today(), hm = mkey(hoje); if (mk > hm) return [];
  const I = idx(), out = [];
  for (const c of S.contas) { if (c.tipo !== 'cartao' || !c.venc || (V.quem !== 'all' && c.dono !== V.quem)) continue; // sem dia de vencimento não dá para saber de qual fatura é cada compra
    const M = I.compras.get(c.id); if (!M || !M.has(addMonth(mk, -1)) || M.has(mk)) continue;
    if (mk === hm && +hoje.slice(8, 10) < (c.venc || c.fech || 10)) continue;
    out.push(c); }
  return out;
}
// saldo do extrato diferente do calculado
// só a conferência mais recente de cada conta; não avisa se você confirmou ("está certo") ou se informou o saldo à mão depois daquela data
function difSaldo(c) {
  const H = c.saldosHist || [], h = H[H.length - 1]; if (!h || h.ok) return null;
  if (c.saldoRef && c.saldoRef.manual && c.saldoRef.data > h.data) return null;
  const calc = saldoEm(c, h.data); if (calc == null || Math.abs(calc - h.valor) <= 0.05) return null;
  return { c, h, calc, dif: calc - h.valor };
}
function saldosQueNaoBatem(mk) {
  const out = [], hoje = mkey(today());
  for (const c of S.contas) { if (c.arquivada || (V.quem !== 'all' && c.dono !== V.quem)) continue;
    const x = difSaldo(c); if (x && (mkey(x.h.data) === mk || mk === hoje)) out.push(x); }
  return out;
}
// tela da diferença: o que pode ser e as três saídas (seguir o extrato, criar ajuste, está certo)
function difSaldoSheet(cid, depois) {
  const c = conta(cid), x = c && difSaldo(c); if (!x) { toast('O saldo já bate'); return; }
  const { h, calc, dif } = x, r = c.saldoRef, ini = (c.saldosHist || []).filter(y => y.data < h.data).pop(), de = ini ? ini.data : c.desde || P.addDays(h.data, -90);
  const ate = r && r.data > h.data ? r.data : h.data, L = live().filter(t => t.conta === c.id && t.data > de && t.data <= ate), ad = Math.abs(dif);
  const mesmo = L.filter(t => Math.abs(Math.abs(t.valor) - ad) <= 0.05).slice(0, 4);
  const dups = []; { const v = {}; for (const t of L) { const k = t.data + '|' + t.valor; (v[k] = v[k] || []).push(t); } for (const g of Object.values(v)) if (g.length === 2 && !g.some(t => t.dispensaDup)) dups.push(g[0]); }
  const meses = []; for (let m = mkey(de < h.data ? P.addDays(de, 1) : h.data); m <= mkey(ate); m = mkey(P.addDays(m + '-28', 5))) if (!L.some(t => mkey(t.data) === m)) meses.push(m);
  const dicas = [];
  if (mesmo.length) dicas.push(`Lançamento${mesmo.length > 1 ? 's' : ''} com o mesmo valor da diferença: ${mesmo.map(t => `<a href="#" data-dstx="${esc(t.id)}" style="color:inherit;font-weight:600">${esc(t.nome || t.desc)} (${esc(dshort(t.data))})</a>`).join(', ')}. Pode estar duplicado ou com o sinal trocado.`);
  if (dups.length) dicas.push(`Possíve${dups.length > 1 ? 'is duplicados' : 'l duplicado'}: ${dups.slice(0, 3).map(t => `<a href="#" data-dstx="${esc(t.id)}" style="color:inherit;font-weight:600">${esc(t.nome || t.desc)} ${esc(brl(t.valor))} (${esc(dshort(t.data))})</a>`).join(', ')}.`);
  if (meses.length) dicas.push(`Sem nenhum lançamento em ${meses.map(m => MES[+m.slice(5) - 1].toLowerCase()).join(', ')}. Faltou importar o extrato desse período?`);
  if (r && r.manual && r.data > h.data) dicas.push(`Você informou o saldo em ${esc(dshort(r.data))}; algum lançamento entre ${esc(dshort(h.data))} e essa data pode estar faltando.`);
  if (c.tipo === 'beneficio') dicas.push('Benefícios como Flash, VR e Caju têm várias carteiras (alimentação, refeição, mobilidade, saldo livre). Se o extrato mostra o saldo de uma só, a diferença vem daí; nesse caso use "Está certo".');
  if (h.conf) { const ue = ultimoExtrato(c); if (ue && ue < P.addDays(h.data, -1)) dicas.unshift(`O último extrato importado é de ${esc(dshort(ue))}. O que aconteceu depois ainda não entrou no app. <a href="#" data-dsimp style="color:inherit;font-weight:600">Importar extrato</a>`); }
  if (!dicas.length) dicas.push('Não achei nada suspeito. Confira se todos os lançamentos do período foram importados.');
  const vAj = r && r.data > h.data ? dif : -dif;
  const s = sheet(`<div class="row between"><h2 style="margin:0">Saldo não bate</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="row" style="gap:10px;margin:10px 0">${logoMini(c, 34)}<div><b>${esc(c.nome)}</b><div class="tiny">${esc(pnome(c.dono))}</div></div></div>
    <div class="card" style="margin:0;padding:12px 14px"><div class="row between small"><span>${h.conf ? 'No banco em' : 'Extrato de'} ${esc(dshort(h.data))}</span><b>${esc(brl(h.valor))}</b></div>
      <div class="row between small" style="margin-top:6px"><span>O app calcula</span><b>${esc(brl(calc))}</b></div>
      <div class="row between small" style="margin-top:6px;color:var(--red)"><span>Diferença</span><b>${esc(brl(ad))}</b></div></div>
    <div class="tiny" style="font-weight:600;margin:14px 0 4px">O QUE PODE SER</div>
    ${dicas.map(d => `<div class="small" style="display:flex;gap:6px;margin-bottom:6px"><span style="color:var(--amb)">${ti('info-circle', 15)}</span><span>${d}</span></div>`).join('')}
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
      <button class="btn full" id="ds-ext" style="flex-direction:column;align-items:flex-start;text-align:left;height:auto;padding:10px 14px"><b>Usar o saldo do ${h.conf ? 'banco' : 'extrato'}</b><span class="tiny">O saldo passa a ser ${esc(brl(h.valor))} em ${esc(dshort(h.data))}</span></button>
      <button class="btn full" id="ds-aj" style="flex-direction:column;align-items:flex-start;text-align:left;height:auto;padding:10px 14px"><b>Criar ajuste de ${esc(brl(ad))}</b><span class="tiny">Lançamento "Ajuste de saldo", que não conta como gasto nem receita</span></button>
      <button class="btn full" id="ds-ok" style="flex-direction:column;align-items:flex-start;text-align:left;height:auto;padding:10px 14px"><b>Está certo, não avisar mais</b><span class="tiny">Marca o ${h.conf ? 'saldo' : 'extrato'} de ${esc(dshort(h.data))} como conferido</span></button></div>
    ${L.length ? `<div class="tiny" style="font-weight:600;margin:16px 0 4px">DESDE ${ini ? 'A ÚLTIMA CONFERÊNCIA (' + esc(dshort(ini.data)) + ')' : 'O COMEÇO'}</div><div class="card" style="padding:0 14px;margin:0">${L.slice(-8).reverse().map(t => `<div class="linha" data-dstx="${esc(t.id)}" style="cursor:pointer">${catIc(t.tipo, t.cat, 30, t.sub)}<div class="mid"><div class="t">${esc(t.nome || t.desc)}</div><div class="s">${esc(dshort(t.data))}</div></div><b class="small" style="color:${t.valor < 0 ? 'var(--red)' : 'var(--grn)'}">${esc(brl(t.valor))}</b></div>`).join('')}</div>` : ''}`);
  if (s.querySelector('[data-dsimp]')) s.querySelector('[data-dsimp]').onclick = e => { e.preventDefault(); s.remove(); V.tab = 'importar'; render(); };
  const fim = (msg, undo) => { c.upd = Date.now(); HMOT = 'ajustou o saldo do ' + c.nome + ' ' + pnome(c.dono); save(); s.remove(); render(); toastDesfazer(msg, undo); if (depois) setTimeout(depois, 300); };
  const antes = JSON.stringify(c), volta = () => { const o = JSON.parse(antes); for (const k of Object.keys(c)) if (!(k in o)) delete c[k]; Object.assign(c, o, { upd: Date.now() }); };
  s.querySelectorAll('[data-dstx]').forEach(a => a.onclick = e => { e.preventDefault(); const t = S.tx.find(y => y.id === a.dataset.dstx); if (t) { s.remove(); editarTx(t); } });
  s.querySelector('#ds-ext').onclick = () => { c.saldoRef = { valor: h.valor, data: h.data }; delete c.semSaldo; h.ok = true; fim('Saldo agora segue o extrato', () => { volta(); save(); render(); }); };
  s.querySelector('#ds-aj').onclick = () => { const id = 'm:' + uid(), ag = Date.now();
    S.tx.push({ id, conta: c.id, data: r && r.data > h.data ? P.addDays(h.data, 1) : h.data, desc: 'Ajuste de saldo', nome: 'Ajuste de saldo', valor: Math.round(vAj * 100) / 100, tipo: 'neutro', cat: '', sub: '', ajuste: true, travado: true, criado: ag, upd: ag });
    fim('Ajuste de saldo criado', () => { const t = S.tx.find(y => y.id === id); if (t) { t.del = true; t.upd = Date.now(); } volta(); save(); render(); }); };
  s.querySelector('#ds-ok').onclick = () => { h.ok = true; fim('Não vou mais avisar deste extrato', () => { volta(); save(); render(); }); };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-difsaldo]'); if (!b || e.target.closest('[data-avok]')) return; e.stopPropagation(); const bg = b.closest('.sheetbg'); if (bg) bg.remove(); difSaldoSheet(b.dataset.difsaldo); }, true);
// ================= v62: orçamento por envelope (família toda) =================
const ENV_FIXO = { includes: c => c === cn('div') };
const totFam = mk => { const q = V.quem; V.quem = 'all'; try { return totaisMes(mk); } finally { V.quem = q; } };
const envDe = mk => (S.env || {})[mk] || null;
const envAtivo = () => Object.keys(S.env || {}).length > 0;
function envCarry(mk) { // o que veio da sobra do mês anterior
  const a = envDe(addMonth(mk, -1)), out = { cats: {}, dist: 0 }; if (!a || !a.sobra) return out;
  if (a.sobra.modo === 'levar') out.cats = Object.assign({}, a.sobra.cats || {}); else if (a.sobra.modo === 'distribuir') out.dist = Object.values(a.sobra.cats || {}).reduce((x, y) => x + y, 0);
  return out;
}
function envMes(mk) {
  const e = envDe(mk); if (!e) return null;
  const T = totFam(mk), cr = envCarry(mk), col = {};
  for (const [k, v] of Object.entries(e.dist || {})) col[k] = (col[k] || 0) + (+v || 0);
  for (const [k, v] of Object.entries(cr.cats)) col[k] = (col[k] || 0) + v;
  for (const m of e.mov || []) { col[m.de] = (col[m.de] || 0) - m.v; col[m.para] = (col[m.para] || 0) + m.v; }
  const cats = Object.keys(col).filter(k => col[k] > 0.004 || (T.porCat[k] || 0) > 0.004).sort((a, b) => (ENV_FIXO.includes(b) ? 1 : 0) - (ENV_FIXO.includes(a) ? 1 : 0) || (col[b] || 0) - (col[a] || 0));
  const L = cats.filter(k => col[k] > 0.004).map(k => ({ cat: k, col: r2(col[k]), gasto: r2(T.porCat[k] || 0), resta: r2(col[k] - (T.porCat[k] || 0)), fixo: ENV_FIXO.includes(k) }));
  const fora = cats.filter(k => !(col[k] > 0.004) && (T.porCat[k] || 0) > 0.5).map(k => ({ cat: k, gasto: r2(T.porCat[k]) }));
  return { e, T, L, fora, entra: T.ent + cr.dist, dist: Object.values(e.dist || {}).reduce((a, v) => a + (+v || 0), 0) + (e.guardar || 0) };
}
function envSugestao(modo, mk) {
  const out = {};
  if (modo === 'igual') { const a = envDe(addMonth(mk, -1)); if (a) return Object.assign({}, a.dist || {}); }
  // média dos últimos 3 meses que têm gastos (mês sem extrato importado puxaria a média para baixo)
  const ms = []; for (let i = 1; i <= 8 && ms.length < 3; i++) { const t = totFam(addMonth(mk, -i)); if (t.desp > 0) ms.push(t); }
  const med = c => ms.length ? ms.reduce((a, t) => a + (t.porCat[c] || 0), 0) / ms.length : 0;
  const cats = [...new Set([...ms.flatMap(t => Object.keys(t.porCat)), ...Object.keys(S.orc || {})])].filter(c => c && c !== cn('mei'));
  for (const c of cats) { const v = med(c) || (S.orc || {})[c] || 0; if (v >= 20) out[c] = ENV_FIXO.includes(c) ? r2(v) : Math.ceil(v / 50) * 50; }
  return out;
}
function distribuirSheet(mk) {
  mk = mk || mkey(today()); const e0 = envDe(mk), cr = envCarry(mk), T = totFam(mk), nm = MES[+mk.slice(5) - 1].toLowerCase();
  let dist = e0 ? Object.assign({}, e0.dist) : envSugestao('media', mk), guardar = e0 ? e0.guardar || 0 : 0, auto = !e0;
  const todas = () => [...new Set([...Object.keys(dist), ...(S.cats.despesa || []).map(c => c.nome)])].filter(c => c && c !== cn('mei'));
  const entra = T.ent + cr.dist;
  const s = sheet(`<div class="row between"><h2 style="margin:0">Distribuir ${esc(nm)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div><div id="ds-corpo"></div>`);
  const corpo = s.querySelector('#ds-corpo');
  const desenha = () => {
    const soma = Object.values(dist).reduce((a, v) => a + (+v || 0), 0), falta = r2(entra - soma - guardar), C = todas().sort((a, b) => (ENV_FIXO.includes(b) ? 1 : 0) - (ENV_FIXO.includes(a) ? 1 : 0) || (dist[b] || 0) - (dist[a] || 0));
    const lin = c => `<div class="row" style="gap:10px;padding:8px 0;border-bottom:1px solid var(--line);align-items:center">${catIc('despesa', c, 30)}<div class="mid"><div class="t" style="font-weight:600">${esc(c)}${ENV_FIXO.includes(c) ? ' <span class="tag" style="font-size:10px">fixo</span>' : ''}</div>${cr.cats[c] ? `<div class="tiny">+ ${esc(brl0(cr.cats[c]))} que sobrou</div>` : ''}</div><input class="f" data-dsv="${esc(c)}" inputmode="decimal" style="margin:0 0 0 auto;width:108px;flex:none;text-align:right;font-weight:700" value="${dist[c] ? String((+dist[c]).toFixed(dist[c] % 1 ? 2 : 0)).replace('.', ',') : ''}" placeholder="0"></div>`;
    const com = C.filter(c => dist[c] > 0), sem = C.filter(c => !(dist[c] > 0));
    corpo.innerHTML = `<div class="hero" style="padding:14px 16px;margin:10px 0 10px"><div class="row between"><div><div class="lbl">Entrou em ${esc(nm)}${cr.dist ? ' + sobra' : ''}</div><b style="font-size:20px">${esc(brl(entra))}</b></div><div style="text-align:right"><div class="lbl" id="ds-fl">${falta < -0.004 ? 'Passou do que entrou' : 'Falta distribuir'}</div><b id="ds-fv" style="font-size:20px;color:${falta < -0.004 ? '#FF8A8A' : falta > 0.004 ? '#FFC94D' : '#B6E37A'}">${esc(brl(Math.abs(falta)))}</b></div></div></div>
      ${T.ent < 1 ? '<div class="tiny" style="margin:-2px 2px 8px;color:var(--amb)">Ainda não entrou nada este mês. Dá para distribuir agora pelo que costuma entrar e ajustar quando o salário cair.</div>' : ''}
      <div class="row wrap" style="gap:6px;margin:0 0 8px"><button class="btn sm pri" data-dsm="media">${ti('sparkles', 14)} Pela média</button>${envDe(addMonth(mk, -1)) ? '<button class="btn sm" data-dsm="igual">Igual ao mês passado</button>' : ''}<button class="btn sm" data-dsm="zera">Zerar</button></div>
      <div class="card" style="padding:0 14px;margin:0">${com.map(lin).join('')}
        <div class="row" style="gap:10px;padding:8px 0;align-items:center">${icBox('pig-money', '#6D5FD9', 30)}<div class="mid"><div class="t" style="font-weight:600">Guardar</div><div class="tiny">para o cofrinho ou uma meta</div></div><input class="f" id="ds-gu" inputmode="decimal" value="${guardar ? String(guardar).replace('.', ',') : ''}" placeholder="0" style="margin:0 0 0 auto;width:108px;flex:none;text-align:right;font-weight:700;color:var(--vio)"></div></div>
      ${falta > 0.004 ? `<button class="btn sm full" id="ds-resto" style="margin-top:8px">Pôr o que falta (${esc(brl(falta))}) em Guardar</button>` : ''}
      ${sem.length ? `<details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:600">Outras categorias (${sem.length})</summary><div class="card" style="padding:0 14px;margin:6px 0 0">${sem.map(lin).join('')}</div></details>` : ''}
      <button class="btn pri full" id="ds-ok" style="margin-top:12px">${e0 ? 'Salvar' : 'Pronto, distribuído'}</button>
      <div class="tiny" style="margin:8px 2px 0">Vale para a família toda: os gastos dos dois saem dos mesmos envelopes.</div>`;
    const topo = () => { const f = r2(entra - Object.values(dist).reduce((a, v) => a + (+v || 0), 0) - guardar), fl = corpo.querySelector('#ds-fl'), fv = corpo.querySelector('#ds-fv'); fl.textContent = f < -0.004 ? 'Passou do que entrou' : 'Falta distribuir'; fv.textContent = brl(Math.abs(f)); fv.style.color = f < -0.004 ? '#FF8A8A' : f > 0.004 ? '#FFC94D' : '#B6E37A'; };
    corpo.querySelectorAll('[data-dsv]').forEach(i => i.oninput = () => { const v = Math.abs(P.money(i.value)) || 0; if (v > 0) dist[i.dataset.dsv] = r2(v); else delete dist[i.dataset.dsv]; topo(); });
    corpo.querySelector('#ds-gu').oninput = e => { guardar = r2(Math.abs(P.money(e.target.value)) || 0); topo(); };
    corpo.querySelectorAll('[data-dsm]').forEach(b => b.onclick = () => { dist = b.dataset.dsm === 'zera' ? {} : envSugestao(b.dataset.dsm, mk); desenha(); });
    if (corpo.querySelector('#ds-resto')) corpo.querySelector('#ds-resto').onclick = () => { const f = r2(entra - Object.values(dist).reduce((x, v) => x + (+v || 0), 0) - guardar); if (f > 0) guardar = r2(guardar + f); desenha(); };
    corpo.querySelector('#ds-ok').onclick = () => { S.env = S.env || {}; S.env[mk] = Object.assign(S.env[mk] || { mov: [] }, { dist, guardar, feito: Date.now(), upd: Date.now() }); HMOT = 'distribuiu o orçamento de ' + nm; save(false); s.remove(); V.tab = 'metas'; render(); toast('Envelopes prontos'); };
  };
  desenha();
}
function cobrirSheet(mk, alvo) {
  const m = envMes(mk); if (!m) return; const a = m.L.find(x => x.cat === alvo), fontes = m.L.filter(x => x.cat !== alvo && x.resta > 0.5 && !x.fixo).sort((x, y) => y.resta - x.resta);
  const falta = a ? Math.max(0, -a.resta) : 0; let de = fontes[0] && fontes[0].cat;
  const s = sheet(`<div class="row between"><h2 style="margin:0">${a && a.resta < 0 ? 'Cobrir ' + esc(alvo) : 'Mover para ' + esc(alvo)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    ${a && a.resta < 0 ? `<p class="tiny" style="margin:4px 0 8px">${esc(alvo)} passou ${esc(brl(falta))}. Tirar de:</p>` : '<p class="tiny" style="margin:4px 0 8px">Tirar de:</p>'}
    <div class="card" style="padding:0 14px;margin:0">${fontes.map((x, i) => `<label class="row" style="gap:10px;padding:9px 0;border-bottom:1px solid var(--line);align-items:center;cursor:pointer">${catIc('despesa', x.cat, 28)}<div class="mid small">${esc(x.cat)} <span class="tiny">resta ${esc(brl0(x.resta))}</span></div><input type="radio" name="cb-de" value="${esc(x.cat)}" ${i === 0 ? 'checked' : ''}></label>`).join('') || '<div class="tiny" style="padding:12px 0">Nenhum envelope com sobra.</div>'}</div>
    <label class="l">Quanto (R$)</label><input class="f" id="cb-v" inputmode="decimal" value="${String((falta || 0).toFixed(2)).replace('.', ',')}">
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="cb-ok">Mover</button></div>`);
  s.querySelector('#cb-ok').onclick = () => { const r = s.querySelector('input[name="cb-de"]:checked'), v = r2(Math.abs(P.money(s.querySelector('#cb-v').value)) || 0); if (!r || !(v > 0)) { toast('Escolha de onde e quanto'); return; }
    const e = S.env[mk]; (e.mov = e.mov || []).push({ de: r.value, para: alvo, v, em: Date.now() }); e.upd = Date.now(); HMOT = 'moveu ' + brl(v) + ' de ' + r.value + ' para ' + alvo; save(false); s.remove(); render(); toast('Movido'); };
}
function sobraMes(mk) { const m = envMes(mk); if (!m) return null; const cats = {}; for (const x of m.L) if (!x.fixo && x.resta > 0.5) cats[x.cat] = r2(x.resta); const tot = Object.values(cats).reduce((a, v) => a + v, 0); return { cats, tot }; }
function viradaPendente() { const mk = mkey(today()), a = addMonth(mk, -1), e = envDe(a); if (!e || e.sobra) return null; const s = sobraMes(a); return s && s.tot > 0.5 ? Object.assign(s, { mk: a }) : null; }
function cardEnvelopes(mk) {
  const hoje = today(), m = envMes(mk), vr = mk === mkey(hoje) ? viradaPendente() : null;
  const vira = vr ? `<div class="card" style="padding:12px 14px;border:1.5px solid var(--acc)"><b>Sobrou ${esc(brl(vr.tot))} em ${esc(MES[+vr.mk.slice(5) - 1].toLowerCase())}</b><div class="tiny" style="margin:2px 0 8px">${Object.entries(vr.cats).slice(0, 4).map(([c, v]) => esc(c) + ' ' + esc(brl0(v))).join(' · ')}${Object.keys(vr.cats).length > 4 ? '…' : ''}</div>
    <div class="row wrap" style="gap:6px"><button class="btn sm pri" data-envvira="levar">Levar para ${esc(MES[+mk.slice(5) - 1].toLowerCase())}</button><button class="btn sm" data-envvira="guardar">Guardar</button><button class="btn sm" data-envvira="distribuir">Voltar para distribuir</button></div></div>` : '';
  if (!m) { const T = totFam(mk); if (mk < mkey(hoje)) return '';
    return vira + `<div class="card" style="padding:14px 16px"><div class="row" style="gap:12px">${icBox('mail-opened', '#3F8A14', 40)}<div class="mid"><b>Orçamento por envelope</b><div class="tiny">${T.ent > 0 ? 'Entrou ' + esc(brl(T.ent)) + ' em ' + esc(MES[+mk.slice(5) - 1].toLowerCase()) + '. ' : ''}Reparta o dinheiro do mês entre as categorias e acompanhe quanto ainda pode gastar em cada uma.</div></div></div><button class="btn pri full" data-envdist="${mk}" style="margin-top:10px">Distribuir ${esc(MES[+mk.slice(5) - 1].toLowerCase())}</button></div>`; }
  const dm = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate(), dl = mk === mkey(hoje) ? dm - +hoje.slice(8) + 1 : mk > mkey(hoje) ? dm : 0;
  const pode = m.L.reduce((a, x) => a + Math.max(0, x.resta), 0), podeV = m.L.filter(x => !x.fixo).reduce((a, x) => a + Math.max(0, x.resta), 0), falta = r2(m.entra - m.dist);
  const bar = x => { const p = Math.min(100, x.gasto / Math.max(1, x.col) * 100), cor = x.resta < -0.004 ? 'var(--red)' : p > 80 ? 'var(--amb)' : 'var(--acc)'; return `<div style="height:7px;border-radius:9px;background:var(--soft);margin-top:6px;overflow:hidden"><i style="display:block;height:100%;width:${p.toFixed(1)}%;background:${cor}"></i></div>`; };
  return vira + `<div class="card" style="padding:12px 14px"><div class="row between"><div><div class="tiny">Ainda pode gastar</div><b style="font-size:20px">${esc(brl(pode))}</b></div>${dl ? `<div style="text-align:right"><div class="tiny">por dia (sem fixos) · ${dl} dias</div><b style="font-size:20px">${esc(brl(podeV / dl))}</b></div>` : ''}</div>
      ${Math.abs(falta) > 0.5 ? `<div class="tiny" style="margin-top:6px;color:var(--${falta > 0 ? 'amb' : 'red'})">${falta > 0 ? 'Ainda tem ' + esc(brl(falta)) + ' sem envelope' : 'Os envelopes passam ' + esc(brl(-falta)) + ' do que entrou'} · <a href="#" data-envdist="${mk}" style="color:inherit;font-weight:700">ajustar</a></div>` : ''}</div>
    <div class="card" style="padding:0 14px">${m.L.map(x => `<div style="padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer" data-envcob="${esc(x.cat)}"><div class="row" style="gap:10px;align-items:center">${catIc('despesa', x.cat, 30)}<div class="mid"><div class="t" style="font-weight:600">${esc(x.cat)}${x.fixo ? ' <span class="tag" style="font-size:10px">fixo</span>' : ''}</div><div class="tiny">${esc(brl0(x.gasto))} de ${esc(brl0(x.col))}</div></div><b class="small" style="white-space:nowrap;color:${x.resta < -0.004 ? 'var(--red)' : 'inherit'}">${x.resta < -0.004 ? 'passou ' + esc(brl0(-x.resta)) : 'resta ' + esc(brl0(x.resta))}</b></div>${bar(x)}${x.resta < -0.5 && !x.fixo ? `<button class="btn sm pri" data-envcob="${esc(x.cat)}" style="margin-top:8px">Cobrir de outro envelope</button>` : ''}</div>`).join('')}
      ${m.fora.length ? `<div class="tiny" style="padding:10px 0">Fora dos envelopes: ${m.fora.map(x => esc(x.cat) + ' ' + esc(brl0(x.gasto))).join(' · ')}</div>` : ''}
      ${m.e.guardar ? `<div class="row" style="gap:10px;padding:10px 0;align-items:center">${icBox('pig-money', '#6D5FD9', 30)}<div class="mid small">Guardar</div><b class="small" style="color:var(--vio)">${esc(brl0(m.e.guardar))}</b></div>` : ''}</div>
    <button class="btn sm full" data-envdist="${mk}">${ti('pencil', 14)} Mudar a distribuição</button>`;
}
document.addEventListener('click', e => {
  const d = e.target.closest('[data-envdist]'); if (d) { e.preventDefault(); e.stopPropagation(); const bg = d.closest('.sheetbg'); if (bg) bg.remove(); distribuirSheet(d.dataset.envdist); return; }
  const c = e.target.closest('[data-envcob]'); if (c && V.tab === 'metas') { e.stopPropagation(); cobrirSheet(V.mes, c.dataset.envcob); return; }
  const v = e.target.closest('[data-envvira]'); if (v) { e.stopPropagation(); const vr = viradaPendente(); if (!vr) return; const modo = v.dataset.envvira; S.env[vr.mk].sobra = { modo, cats: vr.cats, em: Date.now() }; S.env[vr.mk].upd = Date.now(); HMOT = 'decidiu a sobra de ' + MES[+vr.mk.slice(5) - 1].toLowerCase(); save(false); render(); toast(modo === 'levar' ? 'A sobra foi para os envelopes deste mês' : modo === 'guardar' ? 'Marcado para guardar. Use o Guardar do + para registrar no cofrinho.' : 'A sobra volta para distribuir'); }
}, true);
// ================= v61: resumo do mês e patrimônio =================
function resumoMes(mk) {
  const T = totaisMes(mk), ant = []; for (let i = 1; i <= 6 && ant.length < 3; i++) { const t = totaisMes(addMonth(mk, -i)); if (t.desp > 0) ant.push(t); }
  const med = f => ant.length ? ant.reduce((a, t) => a + f(t), 0) / ant.length : null;
  const cats = [...new Set([...Object.keys(T.porCat), ...ant.flatMap(t => Object.keys(t.porCat))])].filter(Boolean);
  const dif = ant.length ? cats.map(c => [c, (T.porCat[c] || 0) - med(t => t.porCat[c] || 0), T.porCat[c] || 0]).filter(x => Math.abs(x[1]) >= 20).sort((a, b) => b[1] - a[1]) : [];
  return { mk, T, n: ant.length, mEnt: med(t => t.ent), mDesp: med(t => t.desp), sub: dif.filter(x => x[1] > 0).slice(0, 3), des: dif.filter(x => x[1] < 0).slice(-3).reverse() };
}
function cardResumo(mk, fechar) {
  const R = resumoMes(mk), T = R.T, sob = T.ent - T.desp, nm = MES[+mk.slice(5) - 1];
  const seta = v => `<b style="color:${v > 0 ? 'var(--red)' : 'var(--grn)'};white-space:nowrap">${v > 0 ? '▲' : '▼'} ${esc(brl0(Math.abs(v)))}</b>`;
  const lin = ([c, d, v]) => `<div class="row between small" style="padding:4px 0;gap:8px"><span class="row" style="gap:8px;min-width:0">${catIc('despesa', c, 24)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c)}</span></span><span style="white-space:nowrap">${esc(brl0(v))} ${seta(d)}</span></div>`;
  return `<div class="card" style="padding:14px 16px;${fechar ? 'border:1.5px solid var(--acc)' : ''}">
    <div class="row between"><b>${esc(nm)}${mk.slice(0, 4) !== today().slice(0, 4) ? ' ' + mk.slice(0, 4) : ''} ${mk === mkey(today()) ? 'até agora' : 'fechou'}</b>${fechar ? `<button class="iconbtn" data-resfecha="${mk}" aria-label="Fechar" style="width:26px;height:26px;box-shadow:none;background:none">${ti('x', 15)}</button>` : ''}</div>
    <div class="grid2" style="margin-top:10px;gap:8px"><div><div class="tiny">Entrou</div><b style="color:var(--grn)">${esc(brl0(T.ent))}</b>${R.n ? `<div class="tiny">média ${esc(brl0(R.mEnt))}</div>` : ''}</div><div><div class="tiny">Saiu</div><b style="color:var(--red)">${esc(brl0(T.desp))}</b>${R.n ? `<div class="tiny">média ${esc(brl0(R.mDesp))}</div>` : ''}</div></div>
    <div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--${sob >= 0 ? 'grn' : 'red'}bg)"><div class="tiny">${sob >= 0 ? 'Sobrou' : 'Faltou'}</div><b style="font-size:20px">${esc(brl(Math.abs(sob)))}</b></div>
    ${R.sub.length ? `<div class="tiny" style="font-weight:600;margin:12px 0 4px">MAIS QUE A MÉDIA</div>${R.sub.map(lin).join('')}` : ''}
    ${R.des.length ? `<div class="tiny" style="font-weight:600;margin:10px 0 4px">MENOS QUE A MÉDIA</div>${R.des.map(lin).join('')}` : ''}
    ${!R.n ? '<div class="tiny" style="margin-top:10px">Ainda não há meses anteriores para comparar.</div>' : ''}
    <button class="btn sm full" data-resver="${mk}" style="margin-top:12px">Ver ${esc(nm.toLowerCase())} inteiro</button></div>`;
}
function resumoInicio(mk) {
  const h = today(); if (mk !== mkey(h) || +h.slice(8) > 7) return '';
  const m0 = addMonth(mk, -1); if ((S.resumoVisto || {})[m0]) return '';
  const T = totaisMes(m0); if (!(T.desp > 0 || T.ent > 0)) return '';
  return cardResumo(m0, true);
}
function cardMesesAno(ano) {
  const L = []; for (let m = 12; m >= 1; m--) { const mk = ano + '-' + String(m).padStart(2, '0'); if (mk > mkey(today())) continue; const T = totaisMes(mk); if (T.desp > 0 || T.ent > 0) L.push([mk, T]); }
  if (!L.length) return '';
  return `<div class="row between" style="margin:16px 2px 8px"><h2 style="margin:0">Como foi cada mês</h2></div><div class="card" style="padding:0 14px">${L.map(([mk, T]) => { const s = T.ent - T.desp;
    return `<div class="linha" data-resmes="${mk}" style="cursor:pointer">${icBox('calendar', '#6D5FD9', 32)}<div class="mid"><div class="t">${esc(MES[+mk.slice(5) - 1])}${mk === mkey(today()) ? ' <span class="tiny">até agora</span>' : ''}</div><div class="s">entrou ${esc(brl0(T.ent))} · saiu ${esc(brl0(T.desp))}</div></div><b class="small" style="color:var(--${s >= 0 ? 'grn' : 'red'})">${s >= 0 ? '+ ' : '− '}${esc(brl0(Math.abs(s)))}</b></div>`; }).join('')}</div>`;
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-resfecha]'); if (f) { e.stopPropagation(); S.resumoVisto = S.resumoVisto || {}; S.resumoVisto[f.dataset.resfecha] = 1; salvaLocal(); render(); return; }
  const v = e.target.closest('[data-resver]'); if (v) { const bg = v.closest('.sheetbg'); if (bg) bg.remove(); limpaFiltros(); V.mes = v.dataset.resver; V.tab = 'resumo'; render(); window.scrollTo(0, 0); return; }
  const m = e.target.closest('[data-resmes]'); if (m) sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Resumo do mês</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>${cardResumo(m.dataset.resmes)}`);
  const p = e.target.closest('[data-patm]'); if (p) { V.patSel = p.dataset.patm; render(); }
}, true);
// ---- patrimônio: o que vocês têm (contas, cofrinhos, bens) menos o que devem (dívidas, Mercado Crédito, compras futuras nos cartões e lojas)
const pagaAte = (x, f) => x.pago && (x.pagoEm || x.venc) <= f;
function valorBem(c, f) { const H = (c.bemHist || []).slice().sort((a, b) => a.data.localeCompare(b.data)); if (!H.length) return c.bemValor || 0; const h = H.filter(x => x.data <= f).pop() || H[0]; return h.valor; }
function patrimonioEm(f) {
  const vivos = S.contas.filter(c => !c.arquivada);
  const contas = vivos.filter(c => ['conta', 'beneficio'].includes(c.tipo)).reduce((a, c) => { const v = saldoEm(c, f); return a + (v > 0 ? v : 0); }, 0);
  const inv = vivos.filter(c => c.tipo === 'invest').reduce((a, c) => { const v = saldoEm(c, f); return a + (v > 0 ? v : 0); }, 0);
  const K = (S.contratos || []).filter(c => c.tipo !== 'fgts');
  const ini = c => c.contratado || ((c.parcelas || [])[0] || {}).venc || '0000';
  const bensL = K.filter(c => c.bemValor > 0 && ini(c) <= f).map(c => ({ nome: c.nome, v: valorBem(c, f) })), bens = bensL.reduce((a, x) => a + x.v, 0);
  const resto = c => ini(c) > f ? 0 : (c.parcelas || []).filter(x => x.venc > f && !pagaAte(x, f)).reduce((a, x) => a + (x.valor || 0), 0) + (c.entrada && !c.entrada.pago && (c.entrada.data || '') > f ? c.entrada.valor || 0 : 0);
  const div = K.filter(c => !ehMC(c)).reduce((a, c) => a + resto(c), 0), mc = K.filter(ehMC).reduce((a, c) => a + resto(c), 0);
  const cart = live().filter(t => t.valor < 0 && t.tipo !== 'pagdivida' && ehCart(conta(t.conta)) && t.data <= f && (t.venc || t.data) > f && !(t.pagoEm && t.pagoEm <= f)).reduce((a, t) => a - t.valor, 0);
  const tem = contas + inv + bens, deve = div + mc + cart;
  return { f, contas, inv, bens, bensL, div, mc, cart, tem, deve, p: tem - deve };
}
function cardPatrimonio() {
  const hoje = today(), mk0 = mkey(hoje), M = []; for (let i = 11; i >= 0; i--) M.push(addMonth(mk0, -i));
  const fimDe = m => m === mk0 ? hoje : P.addDays(addMonth(m, 1) + '-01', -1);
  const D = M.map(m => Object.assign(patrimonioEm(fimDe(m)), { m })).filter((x, i, A) => x.tem > 0.5 || x.deve > 0.5 || i === A.length - 1);
  if (!D.length) return '';
  const sel = D.find(x => x.m === V.patSel) || D[D.length - 1], i0 = D.indexOf(sel), ant = D[i0 - 1];
  const W = 320, H = 130, vs = D.map(x => x.p), mn = Math.min(...vs), mx = Math.max(...vs), sx = i => D.length > 1 ? 16 + i * (W - 32) / (D.length - 1) : W / 2, sy = v => 10 + (H - 34) * (1 - (v - mn) / Math.max(1, mx - mn));
  const z = mn < 0 && mx > 0 ? `<line x1="8" x2="${W - 8}" y1="${sy(0)}" y2="${sy(0)}" stroke="var(--line)" stroke-dasharray="3 3"/>` : '';
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block">${z}<path d="${D.map((x, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ',' + sy(x.p).toFixed(1)).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>
    ${D.map((x, i) => `<g data-patm="${x.m}" style="cursor:pointer"><rect x="${sx(i) - 13}" y="0" width="26" height="${H}" fill="transparent"/><circle cx="${sx(i)}" cy="${sy(x.p)}" r="${x === sel ? 5.5 : 3.5}" fill="${x === sel ? 'var(--acc2)' : 'var(--acc)'}"/><text x="${sx(i)}" y="${H - 4}" text-anchor="middle" font-size="10" fill="${x === sel ? 'var(--tx)' : 'var(--tx3)'}" font-weight="${x === sel ? 700 : 400}">${MESC[+x.m.slice(5) - 1]}</text></g>`).join('')}</svg>`;
  const lin = (ic, cor, t, v, neg, ir) => v > 0.004 ? `<div class="row between" ${ir ? `data-irpat="${ir}" role="button"` : ''} style="padding:8px 0;border-bottom:1px solid var(--line);gap:8px;${ir ? 'cursor:pointer' : ''}"><span class="row" style="gap:8px">${icBox(ic, cor, 28)}<span class="small">${esc(t)}</span></span><b class="small" style="white-space:nowrap;color:${neg ? 'var(--red)' : 'inherit'}">${neg ? '− ' : ''}${esc(brl(v))}</b></div>` : '';
  const dv = ant ? sel.p - ant.p : null, nmSel = sel.m === mk0 ? 'hoje' : 'no fim de ' + MES[+sel.m.slice(5) - 1].toLowerCase();
  const semBem = (S.contratos || []).some(c => c.tipo === 'financ' && !(c.bemValor > 0) && (c.parcelas || []).some(x => !x.pago));
  return `<div class="card" style="padding:14px 16px 8px">
    <div class="row between"><div><div class="tiny">Patrimônio ${esc(nmSel)}</div><b style="font-size:22px;color:${sel.p < 0 ? 'var(--red)' : 'inherit'}">${sel.p < 0 ? '− ' : ''}${esc(brl(Math.abs(sel.p)))}</b></div>${dv != null ? `<div style="text-align:right"><div class="tiny">vs ${esc(MESC[+ant.m.slice(5) - 1])}</div><b style="color:${dv >= 0 ? 'var(--grn)' : 'var(--red)'}">${dv >= 0 ? '▲' : '▼'} ${esc(brl0(Math.abs(dv)))}</b></div>` : ''}</div>
    ${D.length > 1 ? svg : ''}<div class="tiny" style="margin:2px 0 8px">O que a família tem menos o que deve. Toque num mês para ver o detalhe.</div>
    <div class="tiny" style="font-weight:600;margin:6px 0 0">O QUE TÊM · ${esc(brl0(sel.tem))}</div>
    ${lin('building-bank', '#2F6DB5', 'Contas e benefícios', sel.contas, 0, 'g-conta')}${lin('pig-money', '#6D5FD9', 'Poupança, investimentos e guardado', sel.inv, 0, 'g-conta')}${sel.bensL.map(b => lin('home', '#B07F00', b.nome + ' (bem)', b.v)).join('')}
    <div class="tiny" style="font-weight:600;margin:12px 0 0">O QUE DEVEM · ${esc(brl0(sel.deve))}</div>
    ${lin('home-dollar', '#8D6E63', 'Financiamentos e dívidas', sel.div, 1, 'dividas')}${lin('shopping-bag', '#E0762F', 'Mercado Crédito', sel.mc, 1, 'g-credito')}${lin('credit-card', '#D6404A', 'Cartões e lojas (compras futuras)', sel.cart, 1, 'g-cartao')}
    <div class="tiny" style="margin:8px 0 4px">Dívidas pela soma das parcelas que faltam (inclui os juros futuros).${semBem ? ' <a href="#" data-tab="dividas" style="color:var(--acc2);font-weight:600">Coloque o valor da casa</a> na dívida do financiamento para ela contar do lado do que têm.' : ''}</div></div>`;
}
// ---- leitura da Shopee: nome mais completo entre prints e releitura de compra que faltou
P.qualNome = d => { const x = String(d || '').replace(/\s+/g, ' ').trim(); return (/^[A-ZÀ-Ú][A-Za-zÀ-ú]{2,}\b|^[A-ZÀ-Ú]{2,}\b|^[A-ZÀ-Ú][a-zà-ú]?\s\d/.test(x) ? 1000 : /^[A-ZÀ-Ú]/.test(x) ? 400 : 0) + x.length; };
async function recuperaShopee(cvs, falta, jaNomes) {
  const T = await ocr(), w = await T.createWorker('por', 1); await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  const chave = x => P.norm(x).replace(/[^A-Z]/g, '').slice(2, 14), ja = jaNomes.map(chave), alvo = Math.round(falta * 100);
  try {
    for (const cv of cvs) { const H = Math.round(cv.width * 0.22), st = Math.round(H * 0.6);
      for (let y = 0; y < cv.height; y += st) {
        const c = document.createElement('canvas'); c.width = cv.width; c.height = Math.min(H, cv.height - y); c.getContext('2d').drawImage(cv, 0, y, cv.width, c.height, 0, 0, cv.width, c.height);
        const { data } = await w.recognize(c); const L = String(data.text || '').split('\n').map(x => x.trim()).filter(Boolean);
        const iv = L.findIndex(l => { const m = l.match(/R\s?[\$S5]\s*\d[\d.]*(?:[,:]\s?\d{1,2})?/); if (!m) return false; const mv = P.moneyOCR(m[0]); return mv && (mv.certo ? Math.round(Math.abs(mv.v) * 100) === alvo : +mv.raw === alvo || Math.round(+mv.raw * 10) === alvo); });
        if (iv < 0) continue;
        const cand = L.map((l, i) => ({ l: l.replace(/[+-]?\s*R\s?[\$S5].*$/, '').replace(/\.{2,}.*$/, '').replace(/….*$/, '').replace(/[+>|]\s*$/, '').trim(), i }))
          .filter(x => x.l.replace(/[^A-Za-zÀ-ú]/g, '').length >= 8 && !/VALOR|TOTAL DE|PARCELADO|DETALHES|OCULTAR|FATURA/.test(P.norm(x.l)) && !ja.includes(chave(x.l)))
          .sort((a, b) => (P.qualNome(b.l) - Math.abs(b.i - iv) * 30) - (P.qualNome(a.l) - Math.abs(a.i - iv) * 30));
        if (!cand.length) continue;
        let parc = ''; for (let j = cand[0].i; j <= Math.min(L.length - 1, iv + 2); j++) { const m = L[j].match(/[\[\(\{|]\s*(\d{1,2})\s*\/\s*(\d{1,2})/); if (m && +m[1] <= +m[2]) { parc = +m[1] + '/' + +m[2]; break; } }
        return { nome: cand[0].l, parc };
      } }
  } catch (e) { console.warn(e); } finally { try { await w.terminate(); } catch (e) { } }
  return null;
}
// ================= v60: busca por valor e reembolsos =================
// busca: números viram valor (9,99 exato · 59 = 59,00 a 59,99 · 50-100 · >500 · <10); o resto procura no nome
function parseBusca(str) {
  const toks = P.norm(str).split(' ').filter(Boolean), txt = [], F = [], rot = [];
  const num = x => Math.abs(P.money(x)), NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?)';
  for (const w of toks) { let m;
    if (V.buscaTxt) { txt.push(w); continue; }
    if ((m = new RegExp('^([<>])=?' + NUM + '$').exec(w))) { const v = num(m[2]); if (m[1] === '>') { F.push([v, Infinity]); rot.push('acima de ' + brl(v)); } else { F.push([0, v]); rot.push('até ' + brl(v)); } }
    else if ((m = new RegExp('^' + NUM + '-' + NUM + '$').exec(w))) { const a = num(m[1]), b = num(m[2]); F.push([Math.min(a, b), Math.max(a, b) + (/,/.test(m[2]) ? 0 : 0.999)]); rot.push(brl(Math.min(a, b)) + ' a ' + brl(Math.max(a, b))); }
    else if ((m = new RegExp('^' + NUM + '$').exec(w))) { const v = num(m[1]); if (/,/.test(w)) { F.push([v - 0.005, v + 0.005]); rot.push(brl(v)); } else { F.push([v, v + 0.999]); rot.push(brl(v) + ' a ' + brl(v + 0.99)); } }
    else txt.push(w); }
  return { txt, F, rot, temNum: !!F.length || (V.buscaTxt && toks.some(w => /\d/.test(w))) };
}
const casaValor = (t, F) => { const v = Math.abs(t.valor); return F.every(([a, b]) => v >= a && v <= b); };
// ---- reembolsos: gasto que alguém vai devolver. Enquanto espera (ou depois que voltou) não conta como gasto seu
const reembAtivo = t => !!(t.reemb && (t.reemb.st === 'esperando' || t.reemb.st === 'voltou'));
const reembAberto = () => live().filter(t => t.reemb && t.reemb.st === 'esperando' && filtraQuem(t)).sort((a, b) => a.data.localeCompare(b.data));
function sugestoesReemb() {
  const out = [], usados = new Set();
  for (const t of reembAberto()) { const r = t.reemb, nm = P.norm(r.quem || '').split(' ')[0], ign = r.ign || [];
    const C = live().filter(x => x.valor > 0 && !x.reembDe && !usados.has(x.id) && !ign.includes(x.id) && x.data >= t.data && P.diffDias(x.data, t.data) <= 90 && Math.abs(x.valor - r.valor) <= 0.01 && ['receita', 'transf'].includes(x.tipo) && !interno(x))
      .sort((a, b) => (nm && P.norm((b.nome || '') + ' ' + (b.desc || '')).includes(nm) ? 1 : 0) - (nm && P.norm((a.nome || '') + ' ' + (a.desc || '')).includes(nm) ? 1 : 0) || a.data.localeCompare(b.data));
    if (C[0]) { usados.add(C[0].id); out.push([t, C[0]]); } }
  return out;
}
function ligaReemb(t, x) {
  const ag = Date.now();
  Object.assign(x, { reembDe: t.id, tipoAntes: x.tipo, catAntes: x.cat || '', subAntes: x.sub || '', tipo: 'neutro', cat: '', sub: '', upd: ag });
  Object.assign(t.reemb, { st: 'voltou', rec: x.id, quando: x.data }); t.upd = ag;
}
function desligaReemb(t) {
  const ag = Date.now(), x = t.reemb && t.reemb.rec && S.tx.find(y => y.id === t.reemb.rec);
  if (x && x.reembDe === t.id) { Object.assign(x, { tipo: x.tipoAntes || 'receita', cat: x.catAntes || '', sub: x.subAntes || '', upd: ag }); delete x.reembDe; delete x.tipoAntes; delete x.catAntes; delete x.subAntes; }
  if (t.reemb) { delete t.reemb.rec; delete t.reemb.quando; } t.upd = ag;
}
const tagReemb = t => {
  const chip = (tx, cor) => ` <span style="display:inline-block;padding:0 6px;border-radius:99px;font-size:10.5px;font-weight:600;background:${cor}1f;color:${cor}">${esc(tx)}</span>`;
  if (t.reemb && t.reemb.st === 'esperando') return chip((t.reemb.ate && t.reemb.ate < today() ? 'passou do prazo · ' : '') + 'a receber' + (t.reemb.quem ? ' de ' + t.reemb.quem : ''), t.reemb.ate && t.reemb.ate < today() ? '#C98A00' : '#2F7BE5');
  if (t.reemb && t.reemb.st === 'voltou') return chip('voltou ' + brl(t.reemb.valor), '#3F8A14');
  if (t.reembDe) { const o = S.tx.find(y => y.id === t.reembDe); return chip('reembolso' + (o ? ' de ' + (o.nome || o.desc || '') : ''), '#3F8A14'); }
  return '';
};
function reembSheet(t) {
  const r = t.reemb || {}, tot = Math.abs(t.valor), liga = r.rec && S.tx.find(y => y.id === r.rec);
  const s = sheet(`<div class="row between"><h2 style="margin:0">Vão me devolver</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="tiny" style="margin:4px 0 10px">“${esc(t.nome || t.desc)}” · ${esc(brl(tot))} em ${esc(dshort(t.data))}. Enquanto espera, o valor não conta como gasto seu.</p>
    <label class="l">Quem vai devolver</label><input class="f" id="rb-quem" value="${esc(r.quem || '')}" placeholder="Nome">
    <div class="grid2"><div><label class="l">Quanto (R$)</label><input class="f" id="rb-val" inputmode="decimal" value="${String((r.valor || tot).toFixed(2)).replace('.', ',')}"></div><div><label class="l">Até quando (opcional)</label><input class="f" id="rb-ate" type="date" value="${esc(r.ate || '')}"></div></div>
    <p class="tiny" style="margin:6px 2px 0">Pode ser só uma parte: dividiu a conta, o seu pedaço continua como gasto e o resto fica a receber.</p>
    ${liga ? `<div class="aviso" style="margin-top:12px;background:var(--grnbg);color:var(--grn)">${ti('link', 18)}<span class="tx">Voltou por “${esc(liga.nome || liga.desc)}” em ${esc(dshort(liga.data))}</span><b class="ac" id="rb-desl">Desligar</b></div>` : r.st === 'voltou' ? `<div class="tiny" style="margin-top:10px;color:var(--grn);font-weight:600">Voltou em ${esc(dshort(r.quando || today()))}</div>` : ''}
    <div class="grid2" style="margin-top:16px">${t.reemb ? '<button class="btn" id="rb-tira" style="color:var(--red)">Não é reembolso</button>' : '<button class="btn" data-fechar>Cancelar</button>'}<button class="btn pri" id="rb-ok">Salvar</button></div>`);
  s.querySelector('#rb-ok').onclick = () => {
    const v = Math.abs(P.money(s.querySelector('#rb-val').value)); if (!(v > 0)) { toast('Digite quanto vai voltar'); return; }
    t.reemb = Object.assign(t.reemb || { st: 'esperando', em: Date.now() }, { quem: s.querySelector('#rb-quem').value.trim(), valor: Math.min(r2(v), tot), ate: s.querySelector('#rb-ate').value || '' });
    if (t.reemb.st === 'nao') t.reemb.st = 'esperando';
    t.upd = Date.now(); HMOT = 'marcou como reembolsável'; save(); s.remove(); render(); toast('Marcado: a receber');
  };
  if (s.querySelector('#rb-tira')) s.querySelector('#rb-tira').onclick = () => { desligaReemb(t); delete t.reemb; t.upd = Date.now(); save(); s.remove(); render(); toast('Voltou a ser gasto normal'); };
  if (s.querySelector('#rb-desl')) s.querySelector('#rb-desl').onclick = () => { desligaReemb(t); t.reemb.st = 'esperando'; save(); s.remove(); render(); toast('Desligado'); };
}
function cardReemb(mk) {
  const A = reembAberto(), sug = sugestoesReemb(), V2 = live().filter(t => t.reemb && t.reemb.st === 'voltou' && filtraQuem(t) && mkey(t.reemb.quando || t.data) === mk);
  if (!A.length && !V2.length) return '';
  const falta = A.reduce((a, t) => a + t.reemb.valor, 0), voltou = V2.reduce((a, t) => a + t.reemb.valor, 0), hoje = today();
  const bt = (tx, at, pri) => `<button class="btn sm ${pri ? 'pri' : ''}" ${at}>${tx}</button>`;
  const lin = (t, s, acoes, dir) => `<div class="linha" style="align-items:flex-start;padding:10px 0"><span class="icl" data-rbed="${esc(t.id)}" style="cursor:pointer">${catIc(t.tipo, t.cat, 34, t.sub)}</span><div class="mid" data-rbed="${esc(t.id)}" style="cursor:pointer"><div class="t">${esc(t.nome || t.desc)}</div><div class="s" style="white-space:normal">${s}</div>${acoes ? `<div class="row wrap" style="gap:6px;margin-top:7px">${acoes}</div>` : ''}</div><b class="small" style="white-space:nowrap">${esc(brl(dir))}</b></div>`;
  return `<div class="row between" style="margin:16px 2px 8px"><h2 style="margin:0">A receber</h2><span class="tiny">reembolsos</span></div>
  <div class="card" style="padding:12px 14px"><div class="row between"><div><div class="tiny">Falta voltar</div><b style="font-size:18px">${esc(brl(falta))}</b></div><div style="text-align:right"><div class="tiny">Voltou em ${esc(MES[+mk.slice(5) - 1].toLowerCase())}</div><b style="font-size:18px;color:var(--grn)">${esc(brl(voltou))}</b></div></div></div>
  ${sug.map(([t, x]) => `<div class="card" style="padding:12px 14px"><div class="row" style="gap:10px;align-items:flex-start">${ti('link', 20, 'style="color:var(--acc2);flex:none"')}<div class="mid"><div class="t" style="font-weight:600">Esse Pix é o reembolso?</div><div class="s" style="white-space:normal">Entrou ${esc(brl(x.valor))} (“${esc(x.nome || x.desc)}”) em ${esc(dshort(x.data))} · bate com “${esc(t.nome || t.desc)}”${t.reemb.quem ? ' de ' + esc(t.reemb.quem) : ''}</div><div class="row" style="gap:6px;margin-top:8px">${bt('Sim, ligar', `data-rbliga="${esc(t.id)}‖${esc(x.id)}"`, 1)}${bt('Não', `data-rbnao="${esc(t.id)}‖${esc(x.id)}"`)}</div></div></div></div>`).join('')}
  ${A.length ? `<div class="card" style="padding:0 14px">${A.map(t => { const r = t.reemb, venc = r.ate && r.ate < hoje;
    return lin(t, `${esc(r.quem || 'Alguém')} · desde ${esc(dshort(t.data))}${r.valor < Math.abs(t.valor) - 0.004 ? ' · parte de ' + esc(brl(Math.abs(t.valor))) : ''}${r.ate ? ` · ${venc ? '<b style="color:var(--amb)">passou do prazo (' + esc(dshort(r.ate)) + ')</b>' : 'até ' + esc(dshort(r.ate))}` : ''}`,
      venc ? bt('Não vão devolver', `data-rbst="nao|${esc(t.id)}"`) + bt('Continuar esperando', `data-rbst="mais|${esc(t.id)}"`) + bt('Recebi em dinheiro', `data-rbst="din|${esc(t.id)}"`) : bt('Recebi em dinheiro', `data-rbst="din|${esc(t.id)}"`), r.valor); }).join('')}</div>` : ''}
  ${V2.length ? `<div class="card" style="padding:0 14px">${V2.map(t => lin(t, `${esc(t.reemb.quem || '')} · voltou ${esc(dshort(t.reemb.quando || t.data))}${t.reemb.rec ? ' por Pix' : ' em dinheiro'}`, '', t.reemb.valor)).join('')}</div>` : ''}`;
}
document.addEventListener('click', e => {
  const ed = e.target.closest('[data-rbed]'); if (ed) { const t = S.tx.find(y => y.id === ed.dataset.rbed); if (t) reembSheet(t); return; }
  const lg = e.target.closest('[data-rbliga]'), no = e.target.closest('[data-rbnao]'), st = e.target.closest('[data-rbst]');
  const par = v => { const i = v.indexOf('‖') >= 0 ? v.indexOf('‖') : v.indexOf('|'); return [v.slice(0, i), v.slice(i + 1)]; };
  if (lg) { const [a, b] = par(lg.dataset.rbliga), t = S.tx.find(y => y.id === a), x = S.tx.find(y => y.id === b); if (t && x) { ligaReemb(t, x); HMOT = 'ligou o reembolso de ' + (t.nome || t.desc); save(); render(); toast('Reembolso ligado'); } }
  if (no) { const [a, b] = par(no.dataset.rbnao), t = S.tx.find(y => y.id === a); if (t) { t.reemb.ign = (t.reemb.ign || []).concat([b]); t.upd = Date.now(); save(); render(); } }
  if (st) { const [k, id] = par(st.dataset.rbst), t = S.tx.find(y => y.id === id); if (!t) return; const r = t.reemb;
    if (k === 'nao') { r.st = 'nao'; toast('Voltou a contar como gasto seu'); }
    if (k === 'mais') { r.ate = P.addDays(today(), 30); toast('Esperando mais 30 dias'); }
    if (k === 'din') { r.st = 'voltou'; r.quando = today(); toast('Marcado como recebido'); }
    t.upd = Date.now(); save(); render(); }
});
// ---- versão nova: o app abre com a cópia guardada e avisa quando chegou outra
function avisoVersao() {
  if (document.getElementById('novaver')) return;
  const d = document.createElement('div'); d.id = 'novaver';
  d.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));z-index:9999;background:var(--tx);color:var(--bg);border-radius:14px;padding:11px 14px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;max-width:520px;margin:0 auto';
  d.innerHTML = `${ti('refresh', 18)}<span class="small" style="flex:1">Nova versão pronta</span><b class="small" style="color:#B6E37A">Atualizar</b>`;
  d.onclick = () => location.reload(); document.body.appendChild(d);
}
// ================= v59: conferência de saldo, saúde dos dados e histórico =================
// ---- conferência: o saldo vale como conferido quando o último extrato ou a última conferência bateu (ou você informou o saldo)
const contasConf = () => ordemContas(S.contas.filter(c => ativa(c) && !c.oculta && ['conta', 'beneficio', 'invest'].includes(c.tipo) && saldoConta(c) != null));
function conferido(c) {
  const x = difSaldo(c), h = (c.saldosHist || []).slice(-1)[0], r = c.saldoRef && c.saldoRef.manual ? c.saldoRef.data : '';
  let d = !x && h ? h.data : ''; if (r > d) d = r; return { data: d || null, dif: x };
}
const diasSemConf = c => { const d = conferido(c).data; return d ? P.diffDias(today(), d) : 999; };
const semConferir = () => contasConf().filter(c => (V.quem === 'all' || c.dono === V.quem) && !difSaldo(c) && diasSemConf(c) > 7);
// V68.7: conta fechada (conferida com o banco) até uma data. Dentro do período fechado, mudar valor, data, conta ou apagar pede para reabrir.
const fechadaAte = c => (c && c.fechadoAte) || '';
const emFechado = (cid, data) => { const c = conta(cid), f = fechadaAte(c); return !!(f && data && data <= f); };
function fechaConta(c, d) { const ant = c.fechadoAte; c.fechadoAte = d; c.upd = Date.now(); return ant; }
function reabreConta(c, desde) { const d = P.addDays(desde, -1); if (!c.fechadoAte || d >= c.fechadoAte) return; if (inicioDados(c) && d < inicioDados(c)) delete c.fechadoAte; else c.fechadoAte = d; c.upd = Date.now(); }
// itens: [{ conta, data }]. Sem conta fechada no meio, segue direto; com, pergunta e reabre a partir da data mais antiga.
function guardaFechado(itens, segue) {
  const F = new Map(); for (const x of itens) if (x && emFechado(x.conta, x.data)) { const d = F.get(x.conta); if (!d || x.data < d) F.set(x.conta, x.data); }
  if (!F.size) return segue();
  const L = [...F.entries()].map(([cid, d]) => [conta(cid), d]), um = L.length === 1;
  const msg = um ? `${L[0][0].nome} (${pnome(L[0][0].dono)}) foi conferida com o banco até ${dshort(L[0][0].fechadoAte)}. Mudar isso desfaz o saldo que bateu. Reabrir a conta a partir de ${dshort(L[0][1])} e continuar?`
    : `${L.map(([c]) => c.nome + ' (' + pnome(c.dono) + ')').join(', ')} foram conferidas com o banco. Mudar isso desfaz os saldos que bateram. Reabrir e continuar?`;
  confirma(msg, () => { for (const [c, d] of L) reabreConta(c, d); segue(); }, 'Reabrir e continuar', false);
}
// conferiu e bateu: fecha até a data (com Desfazer)
function fechaAoConferir(c, d) { const ant = fechaConta(c, d); save(false); toastDesfazer(`${c.nome} fechada até ${dshort(d)}`, () => { if (ant) c.fechadoAte = ant; else delete c.fechadoAte; c.upd = Date.now(); save(false); render(); }); }
function registraConf(c, valor) {
  const d = today(); c.saldosHist = (c.saldosHist || []).filter(h => h.data !== d).concat([{ data: d, valor: r2(valor), conf: true }]).sort((a, b) => a.data.localeCompare(b.data)).slice(-24); c.upd = Date.now();
}
function conferirSheet() {
  const L = contasConf().filter(c => V.quem === 'all' || c.dono === V.quem);
  const linha = c => { const sd = saldoConta(c), cf = conferido(c), hoje = cf.data === today() && !cf.dif, d = diasSemConf(c);
    const st = hoje ? `<span class="small" style="color:var(--grn);font-weight:600;white-space:nowrap">${ti('check', 15, 'style="vertical-align:-3px"')} Bate</span>` : cf.dif ? `<b class="small" style="color:var(--amb);white-space:nowrap">${esc((cf.dif.dif > 0 ? '− ' : '+ ') + brl(Math.abs(cf.dif.dif)))}</b>` : '';
    const acoes = hoje ? '' : cf.dif ? `<div class="row" style="gap:6px;margin-top:7px"><button class="btn sm pri" data-cfdif="${c.id}">Achar a diferença</button></div>`
      : `<div class="row" style="gap:6px;margin-top:7px" data-cfbt="${c.id}"><button class="btn sm pri" data-cfok="${c.id}">${ti('check', 14)} Bate</button><button class="btn sm" data-cfnao="${c.id}">Está diferente</button></div>
         <div class="row" style="gap:6px;margin-top:7px;display:none" data-cfin="${c.id}"><input class="f" inputmode="decimal" placeholder="Saldo no banco" style="flex:1;margin:0;height:36px"><button class="btn sm pri" data-cfver="${c.id}">Ver diferença</button></div>`;
    return `<div class="linha" style="align-items:flex-start;padding:11px 0"><span class="icl">${logoMini(c, 34)}</span><div class="mid"><div class="t">${esc(c.nome)} <span class="tiny">· ${esc(pnome(c.dono))}</span></div>
      <div class="s">No app: <b>${esc(brl(sd))}</b>${cf.dif ? ` · no banco: <b>${esc(brl(cf.dif.h.valor))}</b>` : ''}${!hoje && !cf.dif ? ` · <span style="${d > 7 ? 'color:var(--amb)' : ''}">${d >= 999 ? 'nunca conferido' : 'conferido ' + esc(dshort(cf.data))}</span>` : ''}</div>${acoes}</div>${st}</div>`; };
  const s = sheet(`<div class="row between"><h2 style="margin:0">Conferir saldos</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="tiny" style="margin:4px 0 8px">Abra o app do banco e veja se o saldo de hoje bate. Conta conferida só volta a pedir depois de 7 dias.</p>
    <div class="card" style="padding:0 14px;margin:0" id="cf-lista">${L.map(linha).join('') || '<div class="tiny" style="padding:14px 0">Nenhuma conta com saldo</div>'}</div>`);
  const reabre = () => { s.remove(); conferirSheet(); };
  s.addEventListener('click', e => {
    const ok = e.target.closest('[data-cfok]'), nao = e.target.closest('[data-cfnao]'), ver = e.target.closest('[data-cfver]'), dif = e.target.closest('[data-cfdif]');
    if (ok) { const c = conta(ok.dataset.cfok); registraConf(c, saldoConta(c)); HMOT = 'conferiu o saldo do ' + c.nome + ' ' + pnome(c.dono); save(); reabre(); fechaAoConferir(c, today()); }
    if (nao) { const id = nao.dataset.cfnao; s.querySelector(`[data-cfbt="${id}"]`).style.display = 'none'; const w = s.querySelector(`[data-cfin="${id}"]`); w.style.display = 'flex'; w.querySelector('input').focus(); }
    if (ver) { const c = conta(ver.dataset.cfver), tx = s.querySelector(`[data-cfin="${c.id}"] input`).value.trim(), v = tx ? (/^-|^−/.test(tx) ? -1 : 1) * Math.abs(P.money(tx.replace(/^[-−]\s*/, ''))) : NaN;
      if (!isFinite(v)) { toast('Digite o saldo que aparece no banco'); return; }
      registraConf(c, v); HMOT = 'conferiu o saldo do ' + c.nome + ' ' + pnome(c.dono); save();
      if (difSaldo(c)) { s.remove(); difSaldoSheet(c.id, conferirSheet); } else { reabre(); fechaAoConferir(c, today()); } }
    if (dif) { s.remove(); difSaldoSheet(dif.dataset.cfdif, conferirSheet); }
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-conferir]'); if (!b) return; e.stopPropagation(); const bg = b.closest('.sheetbg'); if (bg) bg.remove(); conferirSheet(); }, true);
document.addEventListener('click', e => { const b = e.target.closest('[data-saude]'); if (!b) return; e.stopPropagation(); const bg = b.closest('.sheetbg'); if (bg) bg.remove(); V.tab = 'ajustes'; V.maisSec = 'saude'; render(); window.scrollTo(0, 0); }, true);

// ---- saúde dos dados: o que o app consegue conferir sozinho
const okSaude = k => { const v = (S.saudeOk || {})[k]; return v && (!/^tmp:/.test(k) || Date.now() - v < 30 * 864e5); };
function marcaSaude(k) { S.saudeOk = S.saudeOk || {}; S.saudeOk[k] = Date.now(); save(false); }
function repetidos() {
  const m = new Map();
  for (const t of live()) { if (t.dispensaDup || t.ajuste) continue; const k = t.conta + '|' + t.data + '|' + t.valor + '|' + P.norm(t.nome || t.desc || '').slice(0, 12); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
  return [...m.values()].filter(g => g.length > 1);
}
function saudeItens() {
  const A = [], OK = [], certos = [], hoje = today(), vivos = new Set(live().map(t => t.id));
  const al = (k, t, s, acoes, inicio) => A.push({ k, t, s, acoes, inicio }), bom = (t, s) => OK.push({ t, s });
  const sc = semConferir();
  if (sc.length) al('conf', `${sc.length} ${sc.length > 1 ? 'saldos' : 'saldo'} sem conferir há mais de 7 dias`, sc.slice(0, 4).map(c => c.nome + ' ' + pnome(c.dono)).join(', ') + (sc.length > 4 ? '…' : ''), [['Conferir agora', 'data-conferir', 1]]);
  else bom('Saldos conferidos', 'Todas as contas conferidas nos últimos 7 dias');
  const nb = saldosQueNaoBatem(mkey(hoje));
  if (nb.length) al('dif', `${nb.length} ${nb.length > 1 ? 'saldos não batem' : 'saldo não bate'} com o banco`, nb.map(x => `${x.c.nome} ${pnome(x.c.dono)}: ${brl(Math.abs(x.dif))}`).join(' · '), [['Resolver', `data-difsaldo="${nb[0].c.id}"`, 1]]);
  { const ng = ativas().filter(c => c.tipo === 'conta' && !(c.chequeEsp > 0) && saldoEm(c, hoje) < -0.004); // v70.3: banco não deixa conta sem limite ficar negativa
    if (ng.length) al('neg', `${ng.length} ${ng.length > 1 ? 'contas' : 'conta'} com saldo negativo`, ng.map(c => `${c.nome} ${pnome(c.dono)}: ${brl(saldoEm(c, hoje))}`).join(' · ') + ' · sem cheque especial: deve faltar ou sobrar lançamento', [['Ver', `data-contad="${ng[0].id}"`, 1]]); }
  const X = extratosAtrasados();
  if (X.length) al('ext', 'Extratos atrasados', X.map(x => `${x.c.nome} ${pnome(x.c.dono)} (${dshort(x.u)})`).join(' · '), [['Importar', 'data-tab="importar"', 1]]);
  else bom('Extratos em dia', 'Nenhuma conta sem extrato há mais de 15 dias');
  { const D = live().filter(t => t.compraDuvida && !t.compra); if (D.length) al('compra', `${D.length} ${D.length > 1 ? 'parcelas' : 'parcela'} sem compra definida`, 'O app achou mais de uma compra possível: ' + [...new Set(D.map(t => t.nome || t.desc))].slice(0, 3).join(', '), [['Decidir', 'data-sd="compra"', 1]], 1); }
  const R = repetidos();
  if (R.length) al('dup', `${R.length} ${R.length > 1 ? 'possíveis repetidos' : 'possível repetido'}`, R.slice(0, 3).map(g => `${g[0].nome || g[0].desc} ${brl(g[0].valor)} (${dshort(g[0].data)}, ${g.length}×)`).join(' · '), [['Ver', 'data-sd="dupver"'], ['Estão certos', 'data-sd="dupok"']], 1);
  else bom('Sem lançamentos repetidos', '');
  const mortos = live().filter(t => !conta(t.conta));
  if (mortos.length) al('morto', `${mortos.length} ${mortos.length > 1 ? 'lançamentos' : 'lançamento'} de conta apagada`, 'Somam nos totais mas a conta não existe mais', [['Apagar', 'data-sd="mortos"', 1]], 1);
  else bom('Nenhum lançamento de conta apagada', '');
  const soltas = []; for (const c of S.contratos || []) for (const x of c.parcelas || []) if (x.pago && x.pagoTx && !vivos.has(x.pagoTx)) soltas.push([c, x]);
  if (soltas.length) al('solta', `${soltas.length} ${soltas.length > 1 ? 'parcelas pagas' : 'parcela paga'} sem o pagamento`, [...new Set(soltas.map(([c]) => c.nome))].join(', ') + ' · o lançamento que pagava foi apagado', [['Manter como pagas', 'data-sd="soltas"', 1]], 1);
  else bom('Parcelas ligadas aos pagamentos', 'Mercado Crédito, Shopee, financiamentos');
  const lim = P.addDays(hoje, -92), sem = live().filter(t => (t.tipo === 'despesa' || t.tipo === 'receita') && !t.cat && t.data >= lim);
  if (sem.length) al('semcat', `${sem.length} ${sem.length > 1 ? 'lançamentos' : 'lançamento'} sem categoria`, 'Nos últimos 3 meses', [['Revisar', 'data-sd="semcat"', 1]]);
  else bom('Todos os lançamentos com categoria', '');
  for (const c of S.contratos || []) { const n = parcAtrasadas(c).length; if (!n || c.quitado) continue; const k = 'atr:' + c.id + ':' + n;
    if (okSaude(k)) certos.push(`${c.nome} atrasado`); else al('atr', `${c.nome}: ${n} ${n > 1 ? 'parcelas atrasadas' : 'parcela atrasada'}`, 'Se já pagou, marque como paga na dívida', [['Ver', `data-sd="atrver|${c.id}"`], ['Está certo', `data-sd="ok|${k}"`]]); }
  const temSal = (S.fixas || []).some(f => f.tipo === 'receita');
  if (!temSal && !okSaude('tmp:sal')) al('sal', 'Salário sem previsão', 'Sem ele o “saldo previsto no fim do mês” fica incompleto', [['Cadastrar', 'data-sd="sal"', 1], ['Depois', 'data-sd="ok|tmp:sal"']], 1);
  else if (temSal) bom('Salário com previsão', '');
  if (SYNC.loop && Date.now() - SYNC.loop.em < 10 * 60e3) al('sync', 'Sincronização indo e voltando', `“${SYNC.loop.n}” mudou muitas vezes seguidas entre os celulares; pausei o envio por 2 minutos. Se repetir, me avise.`, [], 1);
  if (SYNC.on) { if (SYNC.estado === 'erro') al('sync', 'Sincronização com erro', SYNC.erro || '', [['Ver', 'data-maissec="sync"', 1]], 1);
    else bom('Celulares sincronizados', SYNC.ultimo ? 'Última sincronização: ' + new Date(SYNC.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''); }
  const nDup = new Set(live().filter(t => t.dispensaDup).map(t => t.conta + t.data + t.valor)).size;
  if (nDup) certos.push(`${nDup} ${nDup > 1 ? 'repetidos' : 'repetido'} de verdade`);
  if (okSaude('tmp:sal') && !temSal) certos.push('Salário: depois');
  return { A, OK, certos };
}
function secSaude() {
  const { A, OK, certos } = saudeItens();
  const bt = ([t, at, pri]) => `<button class="btn sm ${pri ? 'pri' : ''}" ${at}>${esc(t)}</button>`;
  const lin = (ic, t, s, acoes) => `<div class="linha" style="align-items:flex-start;padding:11px 0"><span style="flex:none;margin-top:1px">${ic}</span><div class="mid"><div class="t" style="font-weight:600">${esc(t)}</div>${s ? `<div class="s" style="white-space:normal">${esc(s)}</div>` : ''}${acoes && acoes.length ? `<div class="row wrap" style="gap:6px;margin-top:7px">${acoes.map(bt).join('')}</div>` : ''}</div></div>`;
  const warn = ti('alert-triangle', 20, 'style="color:var(--amb)"'), ok = ti('circle-check', 20, 'style="color:var(--grn)"');
  return `<p class="small muted" style="margin:-6px 2px 12px">${A.length ? `${A.length} ${A.length > 1 ? 'itens' : 'item'} para olhar` : 'Tudo certo'} · conferido agora</p>
    ${A.length ? `<div class="card" style="padding:0 14px">${A.map(x => lin(warn, x.t, x.s, x.acoes)).join('')}</div>` : ''}
    <div class="dayh">Tudo certo</div><div class="card" style="padding:0 14px">${OK.map(x => lin(ok, x.t, x.s)).join('')}
    ${certos.length ? lin(ti('info-circle', 20, 'style="color:var(--tx3)"'), 'Marcados como “está certo”', certos.join(' · '), [['Desmarcar', 'data-sd="desmarca"']]) : ''}</div>`;
}
function repetidosSheet() {
  const R = repetidos();
  const s = sheet(`<div class="row between"><h2 style="margin:0">Possíveis repetidos</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="tiny" style="margin:4px 0 8px">Mesma conta, dia, valor e nome. Toque para abrir e apagar o que sobrou, ou marque que estão certos.</p>
    ${R.map((g, i) => `<div class="card" style="padding:0 14px;margin:0 0 8px">${g.map(t => `<div class="linha" data-rptx="${esc(t.id)}" style="cursor:pointer">${catIc(t.tipo, t.cat, 32, t.sub)}<div class="mid"><div class="t">${esc(t.nome || t.desc)}</div><div class="s">${esc((conta(t.conta) || {}).nome || '')} · ${esc(dshort(t.data))}</div></div><b class="small">${esc(brl(t.valor))}</b></div>`).join('')}
      <div style="padding:8px 0"><button class="btn sm" data-rpok="${i}">Estão certos</button></div></div>`).join('')}`);
  s.addEventListener('click', e => { const a = e.target.closest('[data-rptx]'), b = e.target.closest('[data-rpok]');
    if (a) { const t = S.tx.find(y => y.id === a.dataset.rptx); if (t) { s.remove(); editarTx(t); } }
    if (b) { const ag = Date.now(); for (const t of R[+b.dataset.rpok]) { t.dispensaDup = true; t.upd = ag; } HMOT = 'marcou repetidos como certos'; save(); s.remove(); render(); if (repetidos().length) repetidosSheet(); } });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sd]'); if (!b) return; const [a, k] = b.dataset.sd.split(/\|(.*)/s), ag = Date.now();
  if (a === 'ok') { marcaSaude(k); render(); }
  if (a === 'desmarca') { S.saudeOk = {}; S.saudeOkUpd = ag; for (const t of S.tx) if (t.dispensaDup && !t.del) { delete t.dispensaDup; t.upd = ag; } save(); render(); }
  if (a === 'dupver') repetidosSheet();
  if (a === 'dupok') { for (const g of repetidos()) for (const t of g) { t.dispensaDup = true; t.upd = ag; } HMOT = 'marcou repetidos como certos'; save(); render(); }
  if (a === 'mortos') confirma('Apagar os lançamentos de contas que não existem mais?', () => { for (const t of live()) if (!conta(t.conta)) { t.del = true; t.apagadoMao = true; t.upd = ag; } HMOT = 'apagou lançamentos de conta apagada'; save(); render(); toast('Apagados'); }, 'Apagar');
  if (a === 'soltas') { const vivos = new Set(live().map(t => t.id)); for (const c of S.contratos || []) { let m = 0; for (const x of c.parcelas || []) if (x.pago && x.pagoTx && !vivos.has(x.pagoTx)) { delete x.pagoTx; m++; } if (m) c.upd = ag; } save(); render(); }
  if (a === 'compra') { const t = live().find(o => o.compraDuvida && !o.compra); if (t) { const bg = b.closest('.sheetbg'); if (bg) bg.remove(); juntarParcelaSheet(t); } return; }
  if (a === 'semcat') { limpaFiltros(); V.tab = 'lanc'; V.revisar = true; render(); window.scrollTo(0, 0); }
  if (a === 'atrver') { V.tab = 'dividas'; render(); const c = (S.contratos || []).find(x => x.id === k); if (c) detalheContrato(c); }
  if (a === 'sal') editarFixa(null, { tipo: 'receita', nome: 'Salário', cat: 'Salário', sub: '', dono: S.eu, valor: 0, dia: 5 });
});

// ---- histórico: o que mudou, quem mudou e desfazer. Fica em cada celular (as mudanças do outro chegam pela sincronização)
const HKEY = 'financas-hist', HIGN = new Set(['upd', 'por', 'porEm', 'restaurado']);
let HIST = (() => { try { return JSON.parse(localStorage.getItem(HKEY) || '[]'); } catch (e) { return []; } })(), SNAP = null, HMOT = null, HIST_ALVO = null;
const HCOL = { tx: () => S.tx, contas: () => S.contas, contratos: () => (S.contratos = S.contratos || []), fixas: () => (S.fixas = S.fixas || []) };
const HKN = { tx: ['lançamento', 'lançamentos'], contas: ['conta', 'contas'], contratos: ['dívida', 'dívidas'], fixas: ['conta fixa', 'contas fixas'] };
const limpaH = o => { const r = {}; for (const k of Object.keys(o).sort()) if (!HIGN.has(k) && k[0] !== '_') r[k] = o[k]; return JSON.stringify(r); };
function snapTudo() { SNAP = {}; for (const k in HCOL) { const m = new Map(); for (const x of HCOL[k]()) if (x && x.id) m.set(x.id, [x.upd || 0, limpaH(x)]); SNAP[k] = m; } }
function salvaHist() { const lim = Date.now() - 31 * 864e5; HIST = HIST.filter(e => e.em > lim).slice(-300); try { localStorage.setItem(HKEY, JSON.stringify(HIST)); } catch (e) { HIST = HIST.slice(-60); try { localStorage.setItem(HKEY, JSON.stringify(HIST)); } catch (e2) {} } }
const quemH = p => p && pessoa(p) ? pnome(p) : 'Outro celular';
function histRegistra(orig) {
  if (!SNAP) { try { snapTudo(); } catch (e) {} return; }
  const mot = HMOT; HMOT = null; const ag = Date.now(), por = {};
  for (const k in HCOL) { const m = SNAP[k], vivos = new Set();
    for (const x of HCOL[k]()) { if (!x || !x.id) continue; vivos.add(x.id); const a = m.get(x.id);
      if (a && k === 'tx' && a[0] === (x.upd || 0)) continue;
      const j = limpaH(x); m.set(x.id, [x.upd || 0, j]); if (a && a[1] === j) continue;
      let ac = 'alterou', f = null;
      if (!a) ac = 'criou';
      else { const o = JSON.parse(a[1]), n = JSON.parse(j); if (k === 'tx' && !o.del && n.del) ac = 'apagou'; else if (k === 'tx' && o.del && !n.del) ac = 'restaurou'; else f = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter(q => JSON.stringify(o[q]) !== JSON.stringify(n[q])); }
      let p; if (orig === 'local') { p = S.eu; x.por = S.eu; x.porEm = x.upd || 0; } else p = x.por && x.porEm === (x.upd || 0) ? x.por : '?';
      (por[p] = por[p] || []).push({ k, id: x.id, a: ac, f, antes: a ? a[1] : null }); }
    for (const [id, a] of [...m]) if (!vivos.has(id)) { m.delete(id); const p = orig === 'local' ? S.eu : '?'; (por[p] = por[p] || []).push({ k, id, a: 'apagou', sumiu: true, antes: a[1] }); }
  }
  for (const p in por) { let I = por[p];
    if (orig === 'remoto' && I.length > 200 && I.every(i => i.a === 'criou')) continue; // primeira sincronização deste celular
    const u = HIST[HIST.length - 1];
    if (u && !u.desfeito && u.orig === orig && u.por === p && (u.mot || null) === (mot || null) && ag - u.em < (orig === 'local' ? 60e3 : 600e3) && u.itens.length + I.length <= 400) {
      const ja = new Set(u.itens.map(i => i.k + i.id)); u.itens.push(...I.filter(i => !ja.has(i.k + i.id))); u.em = ag; continue; }
    const e = { id: uid(), em: ag, orig, por: p, mot: mot || null, itens: I.slice(0, 400) }; if (I.length > 400) e.parcial = I.length; HIST.push(e); }
  if (Object.keys(por).length) salvaHist();
}
const objH = it => HCOL[it.k]().find(x => x.id === it.id) || (it.antes ? JSON.parse(it.antes) : null);
const nomeH = it => { const o = objH(it); return o ? (o.nome || o.desc || '') : ''; };
function descHist(e) {
  const I = e.itens, cont = {}; for (const i of I) { const k = i.a + '|' + i.k; cont[k] = (cont[k] || 0) + 1; }
  const partes = Object.entries(cont).map(([k, n]) => { const [a, kk] = k.split('|'); return `${a} ${n > 1 ? n + ' ' + HKN[kk][1] : (kk === 'tx' ? 'o lançamento' : kk === 'contas' ? 'a conta' : kk === 'contratos' ? 'a dívida' : 'a conta fixa')}`; });
  let t = e.mot || partes.join(' e '), s = '';
  if (I.length === 1) { const it = I[0], o = objH(it) || {}, f = it.f || [];
    if (!e.mot && it.a === 'alterou') t = f.includes('cat') || f.includes('sub') ? 'mudou a categoria' : f.includes('valor') ? 'mudou o valor' : f.includes('nome') ? 'mudou o nome' : f.includes('pagoEm') || f.includes('pago') ? 'marcou como pago' : f.includes('saldosHist') || f.includes('saldoRef') ? 'mexeu no saldo' : t;
    s = e.mot && (it.k === 'contas' || P.norm(e.mot).includes(P.norm(nomeH(it)))) ? '' : `“${nomeH(it)}”` + (it.a === 'alterou' && (f.includes('cat') || f.includes('sub')) && o.cat ? ': ' + o.cat + (o.sub ? ' › ' + o.sub : '') : it.a === 'alterou' && f.includes('valor') && it.antes ? ': ' + brl(JSON.parse(it.antes).valor) + ' → ' + brl(o.valor) : '');
  } else { const nms = [...new Set(I.map(nomeH).filter(Boolean))]; s = (e.mot ? partes.join(' e ') + ' · ' : '') + nms.slice(0, 2).join(', ') + (nms.length > 2 ? '…' : ''); }
  if (e.parcial) s += ` · e mais ${e.parcial - 400}`;
  return { t, s };
}
const icHist = e => { const I = e.itens, a = I.every(i => i.a === 'criou') ? 'criou' : I.every(i => i.a === 'apagou') ? 'apagou' : 'alterou';
  return e.mot && /extrato|backup/.test(e.mot) ? 'upload' : e.mot && /saldo/.test(e.mot) ? 'scale' : a === 'criou' ? 'plus' : a === 'apagou' ? 'trash' : (I.length === 1 && (I[0].f || []).some(f => f === 'cat' || f === 'sub')) ? 'tag' : 'pencil'; };
const corQuem = p => { const c = pessoa(p) && corPessoa(p); return c ? `var(--${c})` : '#8D9584'; };
function desfazHist(eid, so) {
  const e = HIST.find(x => x.id === eid); if (!e) return; const ag = Date.now(), dt = descHist(so ? Object.assign({}, e, { itens: e.itens.filter(i => i.id === so), parcial: 0 }) : e); let n = 0;
  for (const it of e.itens) { if (so && it.id !== so) continue;
    const arr = HCOL[it.k](), i = arr.findIndex(x => x.id === it.id), cur = i >= 0 ? arr[i] : null;
    if (it.antes == null) { if (!cur) continue; if (it.k === 'tx') { cur.del = true; cur.apagadoMao = true; cur.upd = ag; } else { arr.splice(i, 1); S.apagados = S.apagados || {}; (S.apagados[it.k] = S.apagados[it.k] || {})[it.id] = ag; } }
    else { const o = JSON.parse(it.antes);
      if (cur) { for (const q of Object.keys(cur)) if (!(q in o) && !HIGN.has(q)) delete cur[q]; Object.assign(cur, o, { upd: ag, restaurado: ag }); }
      else { arr.push(Object.assign(o, { upd: ag, restaurado: ag })); if (S.apagados && S.apagados[it.k]) delete S.apagados[it.k][it.id]; } }
    n++; }
  if (!n) { toast('Nada para desfazer'); return; }
  if (!so) e.desfeito = true; else e.itens = e.itens.filter(i => i.id !== so);
  if (!e.itens.length) e.desfeito = true;
  HMOT = 'desfez “' + dt.t + '”' + (dt.s && dt.s[0] === '“' ? ' em ' + dt.s.split(':')[0] : ''); salvaHist(); save(); render(); toast('Desfeito');
}
function secHist() {
  const f = V.hFil || 'all', dia = ms => { const d = new Date(ms), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return iso === today() ? 'Hoje' : iso === P.addDays(today(), -1) ? 'Ontem' : dshort(iso); };
  const L = HIST.slice().reverse().filter(e => f === 'all' || (f === 'del' ? e.itens.some(i => i.a === 'apagou') : e.por === f));
  const G = []; for (const e of L) { const d = dia(e.em); if (!G.length || G[G.length - 1][0] !== d) G.push([d, []]); G[G.length - 1][1].push(e); }
  const lin = e => { const d = descHist(e), h = new Date(e.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `<div class="linha" style="align-items:flex-start;padding:10px 0">${icBox(icHist(e), corQuem(e.por), 32)}<div class="mid"><div class="t" style="white-space:normal"><b>${esc(quemH(e.por))}</b> <span style="font-weight:500">${esc(d.t)}</span></div><div class="s" style="white-space:normal">${esc(h)}${d.s ? ' · ' + esc(d.s) : ''}</div></div>
      ${e.desfeito ? '<span class="tag">desfeito</span>' : e.parcial ? '' : `<button class="iconbtn" data-hundo="${e.id}" aria-label="Desfazer" style="width:32px;height:32px;box-shadow:none;background:var(--soft)">${ti('arrow-back-up', 16)}</button>`}</div>`; };
  const chip = (k, n) => `<button class="chip ${f === k ? 'on' : ''}" data-hfil="${k}">${esc(n)}</button>`;
  return `<p class="small muted" style="margin:-6px 2px 10px">Quem mudou o quê nos últimos 30 dias. As mudanças do outro celular aparecem quando chegam pela sincronização.</p>
    <div class="row wrap" style="gap:6px;margin:0 0 10px">${chip('all', 'Todos')}${S.pessoas.map(p => chip(p.id, p.nome || 'Pessoa')).join('')}${chip('del', 'Apagados')}</div>
    ${G.length ? G.map(([d, X]) => `<div class="dayh">${esc(d)}</div><div class="card" style="padding:0 14px">${X.map(lin).join('')}</div>`).join('') : `<div class="card empty"><div class="e">${ti('history', 40)}</div>Ainda não há mudanças registradas. A partir de agora, tudo que vocês mudarem aparece aqui.</div>`}`;
}
document.addEventListener('click', e => {
  const u = e.target.closest('[data-hundo]'); if (u) { e.stopPropagation(); const x = HIST.find(y => y.id === u.dataset.hundo); if (x) confirma(`Desfazer “${descHist(x).t}”?`, () => desfazHist(x.id), 'Desfazer', false); return; }
  const u1 = e.target.closest('[data-hundo1]'); if (u1) { e.stopPropagation(); e.preventDefault(); const hv = u1.dataset.hundo1, eid = hv.slice(0, hv.indexOf('|')), id = hv.slice(hv.indexOf('|') + 1); const bg = u1.closest('.sheetbg'); if (bg) bg.remove(); desfazHist(eid, id); return; }
  const fl = e.target.closest('[data-hfil]'); if (fl) { V.hFil = fl.dataset.hfil; render(); }
}, true);
// rodapé das telas de editar: quem criou e quem mudou
function rodapeHist(k, id) {
  const o = HCOL[k]().find(x => x.id === id); if (!o) return '';
  const E = HIST.filter(e => e.itens.some(i => i.k === k && i.id === id)).slice(-3).reverse(), L = [];
  const qd = ms => { const d = new Date(ms); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  for (const e of E) { const it = e.itens.find(i => i.k === k && i.id === id), d = descHist(Object.assign({}, e, { itens: [it], parcial: 0 }));
    L.push(`${ti(it.a === 'criou' ? 'plus' : 'pencil', 13, 'style="vertical-align:-2px"')} ${esc(d.t[0].toUpperCase() + d.t.slice(1))} por <b>${esc(quemH(e.por))}</b> em ${esc(qd(e.em))}${e.desfeito ? '' : ` · <a href="#" data-hundo1="${e.id}|${esc(id)}" style="color:var(--acc2);font-weight:600">desfazer</a>`}`); }
  if (!E.length && o.por) L.push(`${ti('pencil', 13, 'style="vertical-align:-2px"')} Alterado por <b>${esc(quemH(o.por))}</b>${o.upd ? ' em ' + esc(qd(o.upd)) : ''}`);
  if (!L.length) return '';
  return `<div class="tiny" style="margin:14px 2px 0;padding-top:10px;border-top:1px solid var(--line);line-height:1.7">${L.join('<br>')}</div>`;
}
// lançamentos que parecem transferência entre vocês (mesmo valor, sinal trocado, até 3 dias, contas de vocês) e ainda não foram ligados
function suspeitasTransf(mk) {
  const L = live().filter(t => !t.par && !t.travado && !t.dispensa && (t.tipo === 'receita' || t.tipo === 'despesa') && !t.cat && CONTA_TR.includes((conta(t.conta) || {}).tipo) && (!mk || mkey(t.data) === mk));
  const out = [], usados = new Set();
  for (const a of L) { if (usados.has(a.id) || a.valor >= 0) continue;
    const b = L.find(b => !usados.has(b.id) && b.valor > 0 && b.conta !== a.conta && Math.abs(a.valor + b.valor) < 0.006 && (Math.abs(P.diffDias(a.data, b.data)) <= 3 || pertoBanco(a.data, b.data)));
    if (b) { usados.add(a.id); usados.add(b.id); out.push([a, b]); } }
  return out;
}
// possível duplicado: mesma conta, mesmo dia, mesmo valor, dois lançamentos do extrato (três ou mais iguais quase sempre são compras de verdade)
function duplicadosMes(mk) {
  const by = new Map();
  for (const t of live()) { if (mkey(t.data) !== mk || !filtraQuem(t) || t.dispensaDup || /^(esp\||tr\||m:)/.test(t.id) || t.espTransf || t.manual || t.tipo === 'neutro') continue;
    const k = t.conta + '|' + t.data + '|' + Math.round(t.valor * 100); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
  const out = []; for (const G of by.values()) if (G.length === 2 && G[0].par !== G[1].id && (G[0].parc || '') === (G[1].parc || '')) out.push(G);
  return out;
}
function itensRevisar(mk) {
  const semCat = live().filter(t => mesDe(t) === mk && filtraQuem(t) && t.tipo === 'despesa' && !t.cat && !interno(t)).length;
  const sp = semPar().filter(t => mkey(t.data) === mk && filtraQuem(t)).length, su = suspeitasTransf(mk).length, dup = duplicadosMes(mk).length;
  return { semCat, semPar: sp, susp: su, dup, total: semCat + sp + su + dup };
}
// revisão rápida: um item por vez, com sugestão e Aceitar / Outra / Pular
function filaRevisao(mk) {
  const F = [];
  for (const [a, b] of suspeitasTransf(mk)) F.push({ k: 'susp', a, b });
  for (const t of semPar().filter(t => mkey(t.data) === mk && filtraQuem(t))) F.push({ k: 'sempar', t });
  for (const [a, b] of duplicadosMes(mk)) F.push({ k: 'dup', a, b });
  const G = new Map(); for (const t of live()) { if (mesDe(t) !== mk || !filtraQuem(t) || t.tipo !== 'despesa' || t.cat || interno(t)) continue; const k = P.norm(t.nome || t.desc); const g = G.get(k) || { nome: t.nome || t.desc, L: [] }; g.L.push(t); G.set(k, g); }
  for (const g of [...G.values()].sort((a, b) => b.L.length - a.L.length)) F.push({ k: 'cat', g });
  for (const c of faturasFaltando(mk)) F.push({ k: 'fat', c });
  if (mk === mkey(today())) for (const r of recorrentes()) F.push({ k: 'rec', r });
  return F;
}
function revisaoRapida(mk = V.mes) {
  const F = filaRevisao(mk); let i = 0, feitos = 0;
  if (!F.length) { toast('Nada para revisar em ' + MES[+mk.slice(5) - 1].toLowerCase()); return; }
  const s = sheet(`<div class="row between"><h2 style="margin:0">Revisão rápida</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div><div id="rr-c"></div>`);
  const fecha = () => { s.remove(); if (feitos) save(); render(); };
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-fechar]')) { if (feitos) save(); render(); } });
  const vivo = t => t && !t.del && S.tx.includes(t);
  const lin = (t, cor) => { const c = conta(t.conta) || {}; return `<div class="linha"><span class="icl">${logoMini(c, 30)}</span><div class="mid"><div class="t" style="font-weight:500">${esc(t.nome || t.desc)}</div><div class="s">${dshort(t.data)} · ${esc(c.nome || '')}${S.pessoas.length > 1 ? ' ' + esc(pnome(c.dono)) : ''}${t.desc && t.desc !== t.nome ? ' · ' + esc(t.desc) : ''}</div></div><span class="v" style="color:var(--${cor || (t.valor > 0 ? 'grn' : 'red')})">${t.valor > 0 ? '+ ' : ''}${esc(brl(t.valor))}</span></div>`; };
  const ainda = x => x.k === 'rec' ? !(S.recIgn || []).includes(x.r.chave) && recorrentes().some(y => y.chave === x.r.chave) : x.k === 'susp' ? vivo(x.a) && vivo(x.b) && !x.a.par && !x.b.par && !x.a.dispensa : x.k === 'sempar' ? vivo(x.t) && x.t.tipo === 'transf' && !x.t.par : x.k === 'dup' ? vivo(x.a) && vivo(x.b) && !x.a.dispensaDup : x.k === 'cat' ? x.g.L.some(t => vivo(t) && t.tipo === 'despesa' && !t.cat) : true;
  const prox = (fez) => { if (fez) feitos++; i++; while (i < F.length && !ainda(F[i])) i++; desenha(); };
  const desenha = () => {
    const c = s.querySelector('#rr-c');
    if (i >= F.length) { c.innerHTML = `<div class="card empty" style="margin-top:12px"><div class="e">${ti('circle-check', 40)}</div>Revisão concluída${feitos ? ' · ' + feitos + ' resolvido(s)' : ''}.</div><button class="btn pri full" id="rr-fim">Fechar</button>`; c.querySelector('#rr-fim').onclick = fecha; return; }
    const x = F[i], pct = Math.round(i / F.length * 100);
    let h = `<div class="tiny" style="margin:6px 2px 4px">${i + 1} de ${F.length}</div><div class="limbar" style="margin:0 0 12px;height:5px"><i style="width:${pct}%"></i></div>`, bts = '';
    if (x.k === 'susp') { h += `<b>Parece transferência entre vocês</b><p class="small muted" style="margin:4px 0 8px">O mesmo valor saiu de uma conta e entrou em outra${x.a.data === x.b.data ? ' no mesmo dia' : ' em dias próximos'}.</p><div class="menu">${lin(x.a)}${lin(x.b)}</div>`;
      bts = `<button class="btn pri full" data-rr="sim">${ti('check', 16)} É transferência</button><div class="grid2" style="margin-top:8px"><button class="btn" data-rr="nao">Não é</button><button class="btn" data-rr="pula">Pular</button></div>`; }
    else if (x.k === 'sempar') { h += `<b>Transferência sem a outra conta</b><p class="small muted" style="margin:4px 0 8px">Falta dizer de qual conta veio ou para qual foi.</p><div class="menu">${lin(x.t, 'tx3')}</div>`;
      bts = `<button class="btn pri full" data-rr="conta">${ti('arrows-left-right', 16)} Escolher a outra conta</button><button class="btn full" data-rr="pula" style="margin-top:8px">Pular</button>`; }
    else if (x.k === 'dup') { h += `<b>Possível duplicado</b><p class="small muted" style="margin:4px 0 8px">Dois lançamentos iguais na mesma conta e no mesmo dia.</p><div class="menu">${lin(x.a)}${lin(x.b)}</div>`;
      bts = `<button class="btn pri full" data-rr="dup">${ti('trash', 16)} É duplicado: excluir um</button><div class="grid2" style="margin-top:8px"><button class="btn" data-rr="naodup">São dois mesmo</button><button class="btn" data-rr="pula">Pular</button></div>`; }
    else if (x.k === 'cat') { const t0 = x.g.L.find(t => vivo(t) && !t.cat) || x.g.L[0], sg = sugereClass(t0, x.g.nome), tot = x.g.L.reduce((a, t) => a + t.valor, 0); x.sg = sg;
      h += `<b>Sem categoria</b><div class="menu" style="margin-top:8px">${x.g.L.length > 1 ? `<div class="linha"><span class="icl">${catIc('despesa', '', 30)}</span><div class="mid"><div class="t" style="font-weight:500">${esc(x.g.nome)}</div><div class="s">${x.g.L.length} lançamentos no mês</div></div><span class="v" style="color:var(--red)">${esc(brl(tot))}</span></div>` : lin(t0)}</div>
        ${sg ? `<div class="ecsug" style="margin-top:10px">${iconeClass(sg.v, 34)}<div class="mid"><div class="t">Sugestão: ${esc(rotuloClass(sg.v))}</div><div class="s">${sg.por === 'regra' ? 'Regra do app para esse nome' : 'Igual a nomes parecidos que vocês já classificaram'}</div></div></div>` : ''}`;
      bts = sg ? `<button class="btn pri full" data-rr="aceita">${ti('check', 16)} Aceitar</button><div class="grid2" style="margin-top:8px"><button class="btn" data-rr="outra">Outra</button><button class="btn" data-rr="pula">Pular</button></div>` : `<button class="btn pri full" data-rr="outra">${ti('category', 16)} Escolher categoria</button><button class="btn full" data-rr="pula" style="margin-top:8px">Pular</button>`; }
    else if (x.k === 'rec') { h += `<b>Cobrança que se repete</b><p class="small muted" style="margin:4px 0 8px">Apareceu ${x.r.meses} meses seguidos com o mesmo valor, perto do dia ${x.r.dia}.</p><div class="menu"><div class="linha"><span class="icl">${catIc('despesa', x.r.cat, 30)}</span><div class="mid"><div class="t" style="font-weight:500">${esc(x.r.nome)}</div><div class="s">${esc(x.r.conta)}</div></div><span class="v">${esc(brl(x.r.valor))}<div class="tiny">por mês</div></span></div></div>`;
      bts = `<button class="btn pri full" data-rr="fixa">${ti('repeat', 16)} Virar conta fixa</button><div class="grid2" style="margin-top:8px"><button class="btn" data-rr="recign">Não perguntar mais</button><button class="btn" data-rr="pula">Pular</button></div>`; }
    else if (x.k === 'fat') { h += `<b>Fatura não importada</b><p class="small muted" style="margin:4px 0 8px">A fatura de ${MES[+mk.slice(5) - 1].toLowerCase()} do ${esc(x.c.nome)}${S.pessoas.length > 1 ? ' (' + esc(pnome(x.c.dono)) + ')' : ''} ainda não entrou. Sem ela, os gastos do cartão ficam de fora do mês.</p>`;
      bts = `<button class="btn pri full" data-rr="imp">${ti('upload', 16)} Importar agora</button><button class="btn full" data-rr="pula" style="margin-top:8px">Pular</button>`; }
    c.innerHTML = h + `<div style="margin-top:14px">${bts}</div>`;
    c.querySelectorAll('[data-rr]').forEach(b => b.onclick = () => acao(x, b.dataset.rr));
  };
  const classifica = (x, v) => { const ag = Date.now(); for (const t of x.g.L) if (vivo(t) && !t.cat && !t.travado) { aplicaClass(t, v); t.upd = ag; } aprendeRegra(nomeOrig(x.g.L[0]) || x.g.nome, v); save(false); prox(true); };
  const acao = (x, a) => {
    if (a === 'pula') return prox(false);
    const ag = Date.now();
    if (a === 'sim') { for (const [y, o] of [[x.a, x.b], [x.b, x.a]]) Object.assign(y, { tipo: 'transf', cat: '', sub: '', par: o.id, travado: true, upd: ag }); save(false); return prox(true); }
    if (a === 'nao') { x.a.dispensa = x.b.dispensa = true; x.a.upd = x.b.upd = ag; save(false); return prox(true); }
    if (a === 'naodup') { x.a.dispensaDup = x.b.dispensaDup = true; x.a.upd = x.b.upd = ag; save(false); return prox(true); }
    if (a === 'dup') return excluirLanc(x.b, () => prox(true));
    if (a === 'conta') { prox(false); return resolverTransf([x.t]); }
    if (a === 'aceita' && x.sg) return classifica(x, x.sg.v);
    if (a === 'outra') return escolheClass(x.sg ? x.sg.v : 'despesa||', { nome: x.g.nome, t: x.g.L[0], sugestao: x.sg, aoEscolher: v => classifica(x, v) });
    if (a === 'imp') { s.remove(); if (feitos) save(); V.tab = 'importar'; render(); }
    if (a === 'recign') { ignoraRec(x.r.chave); return prox(true); }
    if (a === 'fixa') { const r = x.r; prox(true); return editarFixa(null, { nome: r.nome, chave: r.chave, valor: r.valor, dia: r.dia, tipo: 'despesa', cat: r.cat, sub: r.sub, dono: r.dono || S.eu }); }
  };
  if (!ainda(F[0])) prox(false); else desenha();
}
// data do último extrato importado da conta (lançamentos do banco ou saldo do extrato)
function ultimoExtrato(c) {
  let u = ''; for (const t of S.tx) if (t.conta === c.id && !t.del && !/^(m:|esp\||tr\||jr\|)/.test(t.id) && t.data > u) u = t.data;
  const h = (c.saldosHist || []).filter(h => !h.conf).slice(-1)[0]; if (h && h.data > u) u = h.data;
  return u || null;
}
// conferiu o saldo (ou o extrato trouxe o saldo) nos últimos 15 dias: não cobra extrato atrasado
const conferiuRecente = c => { const cf = conferido(c); return !!(cf && cf.data && !cf.dif && P.diffDias(today(), cf.data) <= 15); };
function extratosAtrasados() {
  const hoje = today();
  return ativas().filter(c => ['conta', 'beneficio'].includes(c.tipo) && (V.quem === 'all' || c.dono === V.quem)).map(c => ({ c, u: ultimoExtrato(c) })).filter(x => x.u && P.diffDias(hoje, x.u) > 15 && !conferiuRecente(x.c)).sort((a, b) => a.u.localeCompare(b.u));
}
function atrasadosSheet() {
  const L = extratosAtrasados(), hoje = today();
  const s = sheet(`<div class="row between"><h2 style="margin:0">Extratos para importar</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="tiny" style="margin:4px 0 8px">Contas sem extrato novo há mais de 15 dias. Os saldos e o resumo ficam mais certos com tudo importado.</p>
    <div class="card" style="padding:4px 14px;margin:0">${L.map(x => `<div class="linha">${logoMini(x.c, 30)}<div class="mid"><div class="t" style="font-weight:500">${esc(x.c.nome)} <span class="tiny">${esc(pnome(x.c.dono))}</span></div><div class="s">Último extrato: ${esc(dshort(x.u))} · há ${P.diffDias(hoje, x.u)} dias</div></div></div>`).join('')}</div>
    <button class="btn pri full" id="at-imp" style="margin-top:12px">${ti('upload', 16)} Importar extrato</button>`);
  s.querySelector('#at-imp').onclick = () => { s.remove(); V.tab = 'importar'; render(); };
}
document.addEventListener('click', e => { if (e.target.closest('[data-atrasados]')) { e.stopPropagation(); atrasadosSheet(); } }, true);
function avisosInicio(mk, T) {
  // v70.3: “Fazer hoje” (prazo ou dinheiro em risco, nesta ordem) e “Quando der” (manutenção, até 3 e o resto em “Ver mais”)
  const A = [], H = [], hj = (p, x) => H.push([p, x]), nm = MESC[+mk.slice(5) - 1];
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches;
  const semBackup = !SYNC.on && S.mud > 0 && (!S.ultimoBackup || Date.now() - S.ultimoBackup > 3 * 864e5);
  if (!storageOk) hj(0, ['red', 'alert-triangle', 'Este navegador não está guardando os dados. Salve um backup antes de fechar.', 'Ajustes', 'data-tab="ajustes"']);
  if (SYNC.on && SYNC.estado === 'erro') hj(1, ['red', 'cloud-off', SYNC.erro || 'Erro na sincronização', 'Ver', 'data-tab="ajustes"']);
  for (const c of faturasFaltando(mk)) A.push(['amb', 'alert-triangle', `Fatura de ${nm} do ${c.nome} (${pnome(c.dono)}) não importada`, 'Importar', 'data-tab="importar"']);
  for (const x of saldosQueNaoBatem(mk)) hj(7, ['red', 'scale', `Saldo do ${x.c.nome} (${pnome(x.c.dono)}) não bate com o extrato de ${dshort(x.h.data)}: diferença de ${brl(Math.abs(x.dif))}`, 'Resolver', `data-difsaldo="${x.c.id}"`]);
  avisosVenc(mk).forEach((x, i) => hj(2 + i, x));
  if (mk === mkey(today())) for (const x of chequeEspecial()) hj(4, ['red', 'alert-triangle', `${x.c.nome} (${pnome(x.c.dono)}) está no cheque especial: ${brl(x.s)} · usando ${brl(-x.s)} de ${brl(x.c.chequeEsp)}`, 'Ver', `data-contad="${x.c.id}"`]);
  if (mk === mkey(today())) for (const x of cartoesAcimaLimite()) hj(6, ['red', 'credit-card', `${x.c.nome} (${pnome(x.c.dono)}) acima do limite: ${brl(x.uso)} de ${brl(x.c.limite)}`, 'Ver', `data-menuir="sec:${x.c.tipo === 'loja' ? 'g-credito' : 'g-cartao'}"`]);
  if (mk === mkey(today())) { const X = extratosAtrasados(); if (X.length) A.push(['blu', 'file-upload', X.length === 1 ? `${X[0].c.nome} (${pnome(X[0].c.dono)}) sem extrato há ${P.diffDias(today(), X[0].u)} dias` : `${X.length} contas sem extrato há mais de 15 dias`, 'Ver', 'data-atrasados']); }
  if (mk === mkey(today())) { const sg = sugestoesReemb(), vz = reembAberto().filter(t => t.reemb.ate && t.reemb.ate < today()); if (sg.length) A.push(['grn', 'link', sg.length === 1 ? `Entrou ${brl(sg[0][1].valor)}: é o reembolso de “${sg[0][0].nome || sg[0][0].desc}”?` : `${sg.length} Pix parecem reembolsos`, 'Ver', 'data-tab="contas"']); else if (vz.length) A.push(['amb', 'arrow-back-up', vz.length === 1 ? `${vz[0].reemb.quem || 'Alguém'} ainda não devolveu ${brl(vz[0].reemb.valor)}` : `${vz.length} reembolsos passaram do prazo`, 'Ver', 'data-tab="contas"']); }
  if (mk === mkey(today()) && envAtivo()) { const vr = viradaPendente(); if (vr) A.push(['grn', 'mail-opened', `Sobrou ${brl(vr.tot)} nos envelopes de ${MES[+vr.mk.slice(5) - 1].toLowerCase()}`, 'Decidir', 'data-tab="metas"']); else if (!envDe(mk) && totFam(mk).ent > 0) A.push(['grn', 'mail-opened', `Entrou ${brl(totFam(mk).ent)}: distribua nos envelopes`, 'Distribuir', `data-envdist="${mk}"`]); }
  if (mk === mkey(today())) { const sc = semConferir(); if (sc.length) A.push(['amb', 'scale', sc.length === 1 ? `Saldo do ${sc[0].nome} (${pnome(sc[0].dono)}) sem conferir ${diasSemConf(sc[0]) >= 999 ? 'ainda' : 'há ' + diasSemConf(sc[0]) + ' dias'}` : `${sc.length} saldos sem conferir há mais de 7 dias`, 'Conferir', 'data-conferir']);
    const sd = saudeItens().A.filter(x => x.inicio); if (sd.length) A.push(['blu', 'heartbeat', sd.length === 1 ? sd[0].t : `${sd.length} itens para olhar na Saúde dos dados`, 'Ver', 'data-saude']); }
  for (const c of S.contratos || []) { const q = c.pagas < c.total && quitacaoSugerida(c); if (q) A.push(['amb', 'help-circle', `O pagamento de ${brl(-q.t.valor)} em ${dshort(q.t.data)} quitou ${c.nome}?`, 'Ver', `data-quitar="${c.id}" data-qtx="${esc(q.t.id)}"`]); }
  if (mk === mkey(today())) { const sd = saldoDiario(); if (sd && sd.baixo) hj(5, ['red', 'alert-triangle', `Saldo previsto ${sd.baixo.s < 0 ? 'negativo' : 'abaixo de ' + brl0(sd.lim)} em ${dshort(sd.baixo.d)}: ${brl(sd.baixo.s)}`, 'Ver', 'data-saldodia']); }
  const r = itensRevisar(mk); if (r.total) A.push(['blu', 'help-circle', `${r.total} ${r.total > 1 ? 'itens' : 'item'} para revisar${r.susp ? ` (${r.susp} parece${r.susp > 1 ? 'm' : ''} transferência)` : ''}`, 'Revisar', 'data-revisar']);
  { const Ac = [], Pe = []; // limites: um aviso só (o detalhe fica em Menu › Metas e orçamento)
    const EM = envMes(mk), LIMS = EM ? EM.L.filter(x => !x.fixo).map(x => [x.cat, x.col]) : Object.entries(S.orc || {});
    for (const [k, o] of LIMS) { if (!(o > 0)) continue; const v = (EM ? EM.T : T).porCat[k] || 0, rt = ritmoMes(mk, v);
      if (v > o) Ac.push([k, v, o]); else if (v >= o * 0.8 || (rt && rt.dia >= 5 && rt.proj > o * 1.05)) Pe.push([k, v, o]); }
    const pl = (n, a, b) => n + ' ' + (n > 1 ? a : b);
    if (Ac.length) A.push(['red', 'target', (Ac.length === 1 ? `${Ac[0][0]} passou do limite: ${brl0(Ac[0][1])} de ${brl0(Ac[0][2])}` : `${pl(Ac.length, 'categorias passaram', 'categoria passou')} do limite`) + (Pe.length ? ` · ${pl(Pe.length, 'perto', 'perto')} do limite` : ''), 'Ver', 'data-tab="metas"']);
    else if (Pe.length) A.push(['amb', 'target', Pe.length === 1 ? `${Pe[0][0]}: ${Math.round(Pe[0][1] / Pe[0][2] * 100)}% do limite usado` : `${Pe.length} categorias perto do limite`, 'Ver', 'data-tab="metas"']); }
  for (const x of aumentosFixas(mk)) A.push(['amb', 'trending-up', `${x.f.nome} subiu de ${brl(x.antes)} para ${brl(x.agora)}`, 'Ver', `data-efixa="${x.f.id}"`, `data-avok="${x.k}"`]);
  if (S.pessoas.some(p => !p.nome)) A.push(['acc', 'users', 'Coloque os nomes de vocês', 'Ir', 'data-irpessoas']);
  if (semBackup) A.push(['amb', 'device-floppy', `${S.mud} alteração(ões) sem backup`, 'Salvar', 'data-tab="ajustes"']);
  if (FB_CFG && window.firebase && !SYNC.user && !S.dicaSync) A.push(['acc', 'cloud', 'Sincronize os dois celulares entrando com o seu e-mail', 'Entrar', 'data-tab="ajustes"', 'data-dicasync']);
  if (ios && !S.dicaIos) A.push(['amb', 'device-mobile-message', 'No iPhone, use Compartilhar → Adicionar à Tela de Início para o Safari não apagar os dados', 'Ok', 'data-dicaios']);
  if (!A.length && !H.length) return '';
  const lin = ([cor, ic, tx, ac, at, fecha]) => `<div class="avl" ${at}><span class="avi" style="background:var(--${cor}bg);color:var(--${cor === 'acc' ? 'acc2' : cor})">${ti(ic, 17)}</span><span class="tx">${esc(tx)}</span><b class="ac">${esc(ac)}</b>${fecha ? `<button class="iconbtn" ${fecha} aria-label="Fechar aviso" style="width:24px;height:24px;box-shadow:none;background:none">${ti('x', 14)}</button>` : ''}</div>`, Hs = H.sort((a, b) => a[0] - b[0]).map(x => x[1]), mais = A.length - 3;
  return `<div class="card avisos">${Hs.length ? `<div class="avh"><b>Fazer hoje</b><span>${Hs.length}</span></div>${Hs.map(lin).join('')}` : `<div class="avl avok" style="cursor:default"><span class="avi" style="background:var(--grnbg);color:var(--grn)">${ti('check', 17)}</span><span class="tx"><b>Nada para hoje</b><br><span class="tiny">Nada vencido ou vencendo e saldo previsto em dia</span></span></div>`}
    ${A.length ? `<div class="avh"><b>Quando der</b><span>${A.length}</span></div>${A.slice(0, V.avTodos ? A.length : 3).map(lin).join('')}${mais > 0 ? `<button class="linkbtn" data-avtodos style="padding:10px 0;font-weight:600">${V.avTodos ? 'Ver menos' : 'Ver mais ' + mais}</button>` : ''}` : ''}</div>`;
}
// ================= v70.3: Por que esse número? (a conta armada com as mesmas funções do cálculo) =================
function porqueSheet(k) {
  const mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), sg = v => (v < 0 ? '− ' : '') + brl(Math.abs(v));
  const lin = (s, t, v, sub, forte) => `<div class="row" style="gap:8px;padding:9px 0;border-top:1px solid var(--line);align-items:flex-start"><span style="width:14px;font-weight:700;color:var(--tx3)">${s}</span><span style="flex:1">${forte ? `<b>${esc(t)}</b>` : esc(t)}${sub ? `<span class="tiny" style="display:block;white-space:normal">${esc(sub)}</span>` : ''}</span><b style="white-space:nowrap">${esc(v)}</b></div>`;
  const nomes = (L, f) => { const n = L.map(f); return n.slice(0, 4).join(', ') + (n.length > 4 ? ' e mais ' + (n.length - 4) : ''); };
  const fora = L => `<div class="card" style="padding:12px 14px;margin-top:10px"><b class="small">${L[0]}</b>${L.slice(1).map(x => `<div class="tiny" style="margin-top:4px">• ${x}</div>`).join('')}</div>`;
  let tit = '', corpo = '';
  if (k === 'contas') {
    const C = contasDoMes(mk), D = C.filter(x => x.s != null && !x.c.foraTotal), F = C.filter(x => x.c.foraTotal), tot = D.reduce((a, x) => a + x.s, 0);
    tit = mk < mkey(today()) ? 'Saldo nas contas no fim de ' + nm : 'Saldo nas contas';
    corpo = `<div class="card" style="padding:2px 14px">${D.map((x, i) => lin(i ? '+' : '', x.c.nome + ' · ' + pnome(x.c.dono), sg(x.s))).join('').replace('border-top:1px solid var(--line)', 'border-top:0')}${lin('=', 'Total', sg(tot), '', 1)}</div>`
      + fora(['Não entra', ...(F.length ? ['Contas marcadas “fora do saldo total”: ' + esc(nomes(F, x => x.c.nome + ' ' + pnome(x.c.dono)))] : []), 'Cartões e crédito em app: são o que vocês devem (ficam em O que devemos)', 'Limite do cheque especial']);
  } else if (k === 'prev') {
    const hm = mkey(today()); let base = totalContas(mk), rec = [], fx = [], pa = [], fat = [];
    for (let m = hm; m <= mk; m = addMonth(m, 1)) { const p = pendentes(m); rec = rec.concat(p.receber); fx = fx.concat(p.pagar.filter(x => !x.contrato)); pa = pa.concat(p.pagar.filter(x => x.contrato)); fat = fat.concat(faturasDoMes(m).filter(g => g.aberto > 0.004)); }
    const sR = soma(rec), sF = soma(fx), sP = soma(pa), sT = soma(fat, 'aberto'), tot = base + sR - sF - sP - sT, dd = x => ' (' + dshort(x.venc) + ')';
    tit = 'Saldo previsto no fim de ' + nm;
    corpo = `<div class="card" style="padding:2px 14px">${lin('', 'Saldo nas contas hoje', sg(base), 'O mesmo do topo da Início').replace('border-top:1px solid var(--line)', 'border-top:0')}${lin('+', 'A receber até o fim do mês', brl(sR), rec.length ? nomes(rec, x => x.nome + dd(x)) : 'Nada cadastrado')}${lin('−', 'Contas fixas a pagar', brl(sF), fx.length ? nomes(fx, x => x.nome + dd(x)) : 'Nenhuma em aberto')}${lin('−', 'Parcelas de dívidas', brl(sP), pa.length ? nomes(pa, x => x.nome + dd(x)) : 'Nenhuma em aberto')}${lin('−', 'Faturas em aberto', brl(sT), fat.length ? nomes(fat, g => g.c.nome + ' ' + pnome(g.c.dono)) : 'Nenhuma em aberto')}${lin('=', 'Previsto no fim do mês', sg(tot), '', 1)}</div>`
      + fora(['Não entra', 'Gastos do dia a dia que ainda não aconteceram (só o que está cadastrado)', 'Contas marcadas “fora do saldo total”', 'Limite do cheque especial']);
  } else {
    const T = totaisMes(mk), R = Object.entries(T.porRec).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]);
    tit = (T.saldo >= 0 ? 'Sobrou' : 'Faltou') + ' em ' + nm;
    corpo = `<div class="card" style="padding:2px 14px">${lin('', 'Receitas do mês', brl(T.ent), R.length ? nomes(R, ([c, v]) => (c || 'Sem categoria') + ' ' + brl0(v)) : 'Nenhuma').replace('border-top:1px solid var(--line)', 'border-top:0')}${lin('−', 'Despesas do mês', brl(T.desp), 'Inclui as compras no cartão da fatura que vence em ' + nm)}${lin('=', T.saldo >= 0 ? 'Sobrou' : 'Faltou', sg(T.saldo), '', 1)}</div>`
      + fora(['Não conta, para não contar duas vezes', 'Pagamento da fatura: as compras já contaram', 'Transferência entre as contas de vocês', 'Dinheiro guardado e resgatado'].concat(T.entDiv > 0.004 ? ['Atenção: as receitas incluem ' + esc(brl(T.entDiv)) + ' de empréstimo recebido'] : []));
  }
  sheet(`<div class="row between" style="margin-bottom:2px"><div><h2 style="margin:0">${esc(tit)}</h2><div class="tiny">Por que esse número?</div></div><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div><div style="margin-top:10px">${corpo}</div>`);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-porque]'); if (b) { e.stopPropagation(); e.preventDefault(); porqueSheet(b.dataset.porque); } }, true);
// lembretes: o que vence hoje, amanhã e nos próximos 3 dias, e o que já venceu sem estar marcado como pago
const quandoVence = iso => { const h = today(); return iso === h ? 'vence hoje' : iso === P.addDays(h, 1) ? 'vence amanhã' : 'vence ' + dlabel(iso); };
function vencendo(mk = mkey(today())) {
  const hoje = today(), lim = P.addDays(hoje, 3); if (mk !== mkey(hoje)) return { prox: [], atr: [] };
  let L = faltaItens(mk); if (mkey(lim) !== mk) L = L.concat(faltaItens(mkey(lim)));
  return { prox: L.filter(x => x.tipo === 'pagar' && x.venc && x.venc >= hoje && x.venc <= lim && !x.atrasadas), atr: L.filter(x => x.tipo === 'pagar' && (x.atrasadas || (x.venc && x.venc < hoje))) };
}
function avisosVenc(mk) { // v70.3: na Início entra o que venceu e o que vence hoje ou amanhã (2 e 3 dias ficam em “Falta pagar”)
  const { prox, atr } = vencendo(mk), A = [], ja = prox.filter(x => x.venc <= P.addDays(today(), 1));
  if (atr.length) A.push(['red', 'alert-triangle', atr.length === 1 ? `${atr[0].nome} venceu e não está marcada como paga (${brl(atr[0].valor)})` : `${atr.length} contas venceram e não estão marcadas como pagas (${brl(soma(atr))})`, 'Ver', 'data-ir="falta"']);
  if (ja.length) A.push(['amb', 'bell', ja.length === 1 ? `${ja[0].nome} ${quandoVence(ja[0].venc)} · ${brl(ja[0].valor)}` : `${ja.length} contas vencem até amanhã: ${brl(soma(ja))}`, 'Ver', 'data-ir="falta"']);
  return A;
}
// eventos na agenda do iPhone (.ics): um evento de dia inteiro por vencimento, com alerta às 9h do dia anterior
function icsDe(L) {
  const z = n => String(n).padStart(2, '0'), d = new Date(), st = d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + 'T' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + '00Z';
  const tx = v => String(v).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const ev = x => { const ini = x.venc.replace(/-/g, ''), fim = P.addDays(x.venc, 1).replace(/-/g, ''), uid = 'gema-' + String(x.k || x.nome).replace(/[^A-Za-z0-9]/g, '') + '-' + ini + '@gema';
    return ['BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + ini, 'DTEND;VALUE=DATE:' + fim, 'SUMMARY:' + tx((x.tipo === 'receber' ? 'Receber: ' : 'Vence: ') + x.nome + ' ' + brl(x.valor)), 'DESCRIPTION:' + tx('Lembrete do GeMa' + (x.parc ? ' · parcela ' + x.parc : '')),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(x.nome + (x.tipo === 'receber' ? ' entra amanhã' : ' vence amanhã')), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'].join('\r\n'); };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GeMa//Financas//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...L.map(ev), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
function abreIcs(L) {
  const blob = new Blob([icsDe(L)], { type: 'text/calendar;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; if (!/iP(hone|ad|od)/.test(navigator.userAgent)) a.download = 'gema-vencimentos.ics';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
}
function agendaSheet(mk = V.mes) {
  const hoje = today(), L = faltaItens(mk).filter(x => x.venc && (x.venc >= hoje || x.atrasadas));
  if (!L.length) { toast('Nada para pôr na agenda em ' + MES[+mk.slice(5) - 1].toLowerCase()); return; }
  const on = new Set(L.map(x => x.k));
  const s = sheet(`<div class="row between"><h2 style="margin:0">Pôr na agenda do iPhone</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:4px 0 10px">Cria um evento no dia de cada vencimento, com alerta às 9h do dia anterior. Quem avisa é a agenda do iPhone.</p>
    <div class="menu" id="ag-l">${L.map(x => `<div class="linha"><div class="mid"><div class="t" style="font-weight:500">${esc(x.nome)}${x.parc ? ` <span class="tiny">${esc(x.parc)}</span>` : ''}</div><div class="s">${esc(dlabel(x.venc))} · ${x.tipo === 'receber' ? 'receber' : 'pagar'} ${esc(brl(x.valor))}</div></div><button class="tg on" data-agk="${esc(x.k)}" type="button" aria-label="Incluir"></button></div>`).join('')}</div>
    <button class="btn pri full" id="ag-ok" style="margin-top:12px">${ti('calendar-plus', 17)} Criar ${L.length} evento${L.length > 1 ? 's' : ''}</button>
    <p class="tiny" style="margin:8px 2px 0">No iPhone, toque em “Adicionar todos” na tela que abrir. Se repetir, a agenda pode duplicar os eventos.</p>`);
  const bt = s.querySelector('#ag-ok'), conta_ = () => { bt.innerHTML = `${ti('calendar-plus', 17)} Criar ${on.size} evento${on.size === 1 ? '' : 's'}`; bt.disabled = !on.size; };
  s.querySelectorAll('[data-agk]').forEach(b => b.onclick = () => { b.classList.toggle('on'); b.classList.contains('on') ? on.add(b.dataset.agk) : on.delete(b.dataset.agk); conta_(); });
  bt.onclick = () => { const E = L.filter(x => on.has(x.k)); if (!E.length) return; s.remove(); abreIcs(E); toast(E.length + ' evento(s) enviados para a agenda'); };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-agenda]'); if (!b) return; e.stopPropagation(); agendaSheet(b.dataset.agenda || V.mes); }, true);
// ritmo do mês atual: quanto vai dar no fim do mês se continuar gastando assim
function ritmoMes(mk, v) {
  const hoje = today(); if (mk !== mkey(hoje)) return null;
  const dia = +hoje.slice(8), dm = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate();
  return { dia, faltam: dm - dia, proj: v / dia * dm };
}
// conta fixa que veio mais cara que no mês anterior (pelo lançamento que o app achou no extrato)
function aumentosFixas(mk) {
  const out = [], ok = S.avOk || {};
  for (const f of S.fixas || []) { if (f.tipo !== 'despesa' || (V.quem !== 'all' && f.dono !== V.quem && f.dono !== 'casa')) continue;
    const k = 'aum:' + f.id + ':' + mk; if (ok[k]) continue;
    const a = fixaPaga(f, mk); let b = null; for (let i = 1; i <= 13 && !b; i++) b = fixaPaga(f, addMonth(mk, -i)); if (!a || !b || a.manual || b.manual || a.id === b.id || f.variavel) continue;
    const agora = Math.abs(a.valor), antes = Math.abs(b.valor); if (agora > antes * 1.05 + 1) out.push({ f, k, agora, antes }); }
  return out;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-avok]'); if (!b) return; e.stopPropagation(); e.preventDefault(); (S.avOk = S.avOk || {})[b.dataset.avok] = 1; salvaLocal(); render(); }, true);
// média dos gastos dos meses anteriores com extrato (até 3), para comparar o mês com o normal
function mediaGastos(mk, n = 3) {
  const M = []; for (let i = 1; i <= 6 && M.length < n; i++) { const m = addMonth(mk, -i); if (temDadosMes(m)) M.push(totaisMes(m)); }
  const R = { n: M.length, desp: 0, porCat: {}, porSub: {} }; if (!M.length) return R;
  for (const T of M) { R.desp += T.desp / M.length; for (const k in T.porCat) R.porCat[k] = (R.porCat[k] || 0) + T.porCat[k] / M.length;
    for (const k in T.porSub) { const o = R.porSub[k] = R.porSub[k] || {}; for (const sb in T.porSub[k]) o[sb] = (o[sb] || 0) + T.porSub[k][sb] / M.length; } }
  return R;
}
// o que falta pagar e receber no mês (fixas, parcelas, faturas em aberto, atrasadas)
function faltaItens(mk) {
  const hm = mkey(today()); if (mk < hm) return [];
  const out = [], pd = pendentes(mk);
  for (const x of pd.pagar) out.push(Object.assign({ tipo: 'pagar', k: x.fixa ? 'f:' + x.fixa.id + ':' + x.oc : 'c:' + x.contrato.id + ':' + x.parc }, x));
  for (const x of pd.receber) out.push(Object.assign({ tipo: 'receber', k: 'f:' + x.fixa.id + ':' + x.oc }, x));
  for (const f of faturasDoMes(mk)) if (f.aberto > 0.004) out.push({ tipo: 'pagar', k: 'fat:' + f.c.id, nome: 'Fatura ' + f.c.nome, valor: f.aberto, venc: f.venc, fatura: f.c });
  if (mk === hm) for (const c of S.contratos || []) { if (V.quem !== 'all' && c.dono !== V.quem) continue; const a = parcAtrasadas(c).filter(p => mkey(p.venc) < mk); if (a.length) out.push({ tipo: 'pagar', k: 'atr:' + c.id, nome: c.nome, valor: a.reduce((s, p) => s + p.valor, 0), venc: a[0].venc, contrato: c, atrasadas: a }); }
  return out.sort((a, b) => (a.venc || '').localeCompare(b.venc || ''));
}
function cardFalta(mk, max) {
  const L = faltaItens(mk); if (mk < mkey(today())) return '';
  const hoje = today();
  const linha = x => { const atr = x.venc && x.venc < hoje; const icone = x.fatura ? `<span class="icl">${logoMini(x.fatura, 34)}</span>` : x.fixa ? (x.fixa.ic ? icBox(x.fixa.ic, x.fixa.cor || catInfo(x.fixa.tipo, x.fixa.cat).cor, 34) : catIc(x.fixa.tipo, x.fixa.cat, 34, x.fixa.sub)) : x.contrato && x.contrato.banco ? `<span class="icl">${logoMini({ banco: x.contrato.banco }, 34)}</span>` : icBox(x.contrato ? (x.contrato.tipo === 'casa' || x.contrato.tipo === 'vendedor' ? 'home' : 'file-invoice') : 'receipt', '#B26B00', 34);
    return `<div class="linha">${icone}<div class="mid"><div class="t">${esc(x.nome)}${x.parc ? ` <span class="tiny">${esc(x.parc)}</span>` : ''}${x.cartao ? ` <span class="tiny">· na fatura do ${esc(x.cartao.nome)}</span>` : ''}</div><div class="s" style="${atr ? 'color:var(--red);font-weight:600' : ''}">${x.atrasadas ? x.atrasadas.length + ' parcela(s) atrasada(s) · cobra juros' : (atr ? 'Venceu ' : x.tipo === 'receber' ? 'Previsto ' : 'Vence ') + dlabel(x.venc)}</div></div>
      <div class="v" style="color:var(--${x.tipo === 'receber' ? 'grn' : 'tx'})">${x.tipo === 'receber' ? '+ ' : ''}${x.aprox ? '≈ ' : ''}${esc(brl(x.valor))}</div><button class="bolinha" data-pagar="${esc(x.k)}" aria-label="Marcar como ${x.tipo === 'receber' ? 'recebido' : 'pago'}">${ti('circle', 22)}</button></div>`; };
  if (max) { if (!L.length) return ''; return `<div class="card" id="falta"><div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Próximos vencimentos</h2><button class="linkbtn" data-tab="contas">${L.length > max ? 'ver todos (' + L.length + ')' : 'ver todos'}</button></div>${L.slice(0, max).map(linha).join('')}</div>`; }
  return `<div class="card" id="falta"><div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Falta pagar e receber</h2><span class="row" style="gap:10px"><span class="tiny">${L.length ? L.length + (L.length > 1 ? ' itens' : ' item') : ''}</span>${L.some(x => x.venc && x.venc >= hoje) ? `<button class="linkbtn" data-agenda="${mk}">${ti('calendar-plus', 15, 'style="vertical-align:-3px"')} Agenda</button>` : ''}</span></div>
    ${L.length ? L.map(linha).join('') : `<div class="small muted" style="padding:6px 0">Tudo pago neste mês. ${ti('circle-check', 15, 'style="vertical-align:-3px;color:var(--grn)"')}</div>`}</div>`;
}
function marcaPago(k, mes) {
  const mk = mes || V.mesFalta || V.mes, x = faltaItens(mk).find(y => y.k === k); if (!x) return;
  const agora = Date.now(); let desfaz;
  if (x.fixa) { const f = x.fixa, k2 = x.oc || mk; (f.pagos = f.pagos || {})[k2] = true; f.upd = agora; desfaz = () => { delete f.pagos[k2]; f.upd = Date.now(); }; }
  else if (x.fatura) { const L = live().filter(t => t.conta === x.fatura.id && naFatura(t) && mesDe(t) === mk && abertoT(t)); const antes = L.map(t => [t, t.aberto]);
    for (const t of L) { delete t.aberto; t.quitada = true; t.upd = agora; } desfaz = () => { for (const [t, ab] of antes) { if (ab) t.aberto = ab; delete t.quitada; t.upd = Date.now(); } }; }
  else if (x.contrato && x.atrasadas) { for (const p of x.atrasadas) p.pago = true; x.contrato.upd = agora; desfaz = () => { for (const p of x.atrasadas) p.pago = false; x.contrato.upd = Date.now(); }; }
  else if (x.contrato) { const c = x.contrato; const p = (c.parcelas || []).find(p => !p.pago && p.venc && mkey(p.venc) === mk);
    if (p) { p.pago = true; desfaz = () => { p.pago = false; c.upd = Date.now(); }; } else { (c.pagosMan = c.pagosMan || {})[mk] = true; desfaz = () => { delete c.pagosMan[mk]; c.upd = Date.now(); }; } c.upd = agora; }
  save(); const y = window.scrollY; render(); window.scrollTo(0, y);
  toastDesfazer(x.tipo === 'receber' ? 'Marcado como recebido' : 'Marcado como pago', () => { desfaz(); save(); const y2 = window.scrollY; render(); window.scrollTo(0, y2); });
}
// comparação com o mês passado: só quando o mês passado tem extrato
const temDadosMes = mk => live().some(t => mesDe(t) === mk && filtraQuem(t));
function seloVar(v, ant, ok) {
  if (!ok) return '';
  if (!(ant > 0.004) || (ant < 20 && v > ant * 3) || ant < v * 0.1) return v > 0.004 ? '<span class="selo nv">novo</span>' : '';
  const p = (v - ant) / ant * 100; if (Math.abs(p) < 1) return '<span class="selo eq">=</span>';
  if (p > 300) return '<span class="selo up">▲ bem acima</span>';
  return `<span class="selo ${p > 0 ? 'up' : 'dn'}">${p > 0 ? '▲' : '▼'} ${Math.round(Math.abs(p))}%</span>`;
}
function cardParaOnde(T, Ta, okAnt) {
  const cats = Object.entries(T.porCat).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]);
  if (!cats.length) return `<div class="card" id="para-onde"><h2>Para onde foi</h2><div class="empty"><div class="e">${ti('chart-pie', 40)}</div>Nenhuma despesa neste mês.<br><button class="btn pri sm" style="margin-top:10px" data-tab="importar">Importar extrato</button></div></div>`;
  const tot = cats.reduce((a, [, v]) => a + v, 0), mx = cats[0][1], dif = T.desp - Ta.desp, mAnt = Ta.n > 1 ? 'média de ' + Ta.n + ' meses' : 'mês anterior';
  const acima = okAnt ? cats.map(([k, v]) => [k, v - (Ta.porCat[k] || 0), Ta.porCat[k] || 0]).filter(([, d, m]) => m > 0.004 && d > Math.max(30, m * 0.15)).sort((a, b) => b[1] - a[1]).slice(0, 2) : [];
  const mostrar = V.todasCat ? cats : cats.slice(0, 5);
  return `<div class="card" id="para-onde"><div class="row between"><h2 style="margin:0">Para onde foi</h2>${cats.length > 5 ? `<button class="linkbtn" data-todascat>${V.todasCat ? 'só as maiores' : 'todas (' + cats.length + ')'}</button>` : ''}</div>
    ${(() => { const big = !!V.todasCat, ab = V.abreCat && T.porSub[V.abreCat] ? V.abreCat : null;
      const subs = ab ? Object.entries(T.porSub[ab]).filter(([, x]) => x > 0.004).sort((a, b) => b[1] - a[1]) : [];
      const fat = ab && subs.length ? subs : big ? cats : cats.slice(0, 5), cb = ab ? catInfo('despesa', ab).cor : '';
      const cor = ab && subs.length ? (k, i) => clareia(cb, Math.min(.7, i * .16)) : k => catInfo('despesa', k).cor;
      const R = big ? 122 : 96, wd = big ? 22 : 18, larg = big ? 290 : 230;
      const meio = ab ? `<div class="tiny" style="max-width:150px;margin:0 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ab || 'Sem categoria')}</div><b style="font-size:${big ? 22 : 19}px;letter-spacing:-.02em">${esc(brl(T.porCat[ab] || 0))}</b>`
        : `<div class="tiny">Total gasto</div><b style="font-size:${big ? 22 : 19}px;letter-spacing:-.02em">${esc(big ? brl(T.desp) : brl0(T.desp))}</b>`;
      const cmp = ab ? `<div class="tiny" style="text-align:center;margin-top:8px">${subs.length > 1 ? subs.length + ' subcategorias · ' : ''}toque de novo na categoria para voltar</div>`
        : okAnt && Ta.desp > 0.004 ? `<div style="text-align:center;margin-top:8px">${seloVar(T.desp, Ta.desp, true)} <span class="small muted">${esc(brl0(Math.abs(dif)))} ${dif >= 0 ? 'acima' : 'abaixo'} da média</span></div>` : '';
      return `<div style="position:relative;width:${larg}px;max-width:100%;margin:${big ? 12 : 8}px auto 0">${meiaLua(fat, cor, R, wd, big ? 1.6 : 4)}<div style="position:absolute;left:0;right:0;bottom:0;text-align:center">${meio}</div></div>${cmp}<div style="height:6px"></div>`; })()}
    ${false ? `<div class="tiny" style="margin:2px 0 6px;color:var(--tx2)">${ti('trending-up', 14, 'style="vertical-align:-2px;color:var(--red)"')} Gastou mais que o normal em: ${acima.map(([k, d]) => `<b>${esc(k || 'Sem categoria')}</b> (+${esc(brl0(d))})`).join(', ')}${ritmoMes(V.mes, 1) ? ' até agora' : ''}</div>` : ''}
    ${mostrar.map(([k, v]) => { const ab = V.abreCat === k, o = (S.orc || {})[k];
      return `<div class="linha" data-cat="${esc(k)}" style="cursor:pointer">${catIc('despesa', k, 34)}<div class="mid"><div class="row between"><span class="t">${esc(k || 'Sem categoria')}</span><span class="v">${esc(brl(v))}</span></div>
        <div class="row between" style="margin-top:2px"><span class="tiny">${Math.round(v / tot * 100)}%${o ? ' · limite ' + esc(brl0(o)) : ''}</span>${seloVar(v, Ta.porCat[k] || 0, okAnt)}</div>
        <div class="barrinha"><i style="width:${Math.max(3, v / mx * 100)}%;background:${catInfo('despesa', k).cor}"></i></div></div></div>
        ${ab ? (() => { const subs = Object.entries(T.porSub[k] || {}).filter(([, x]) => Math.abs(x) > 0.004).sort((a, b) => b[1] - a[1]); const sa = (Ta.porSub || {})[k] || {};
          return `<div style="margin:0 0 6px 45px;border-left:2px solid ${catInfo('despesa', k).cor}33;padding-left:10px">${subs.map(([sb, x], si) => `<div class="row between" data-catsub="${esc(k)}|${esc(sb)}" style="padding:6px 0;cursor:pointer;gap:8px"><span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:${clareia(catInfo('despesa', k).cor, Math.min(.7, si * .16))}"></span>${esc(sb || (k ? 'Sem subcategoria' : 'Sem categoria'))}</span><span class="row" style="gap:6px"><span class="small" style="font-weight:600">${esc(brl(x))}</span>${seloVar(x, sa[sb] || 0, okAnt)}</span></div>`).join('')}
          <button class="btn sm" data-catver="${esc(k)}" style="margin:4px 0 2px">${ti('list', 15)} Ver lançamentos</button></div>`; })() : ''}`; }).join('')}
    ${(() => { const ng = Object.entries(T.porCat).filter(([, v]) => v < -0.004); if (!ng.length) return '';
      return ng.map(([k, v]) => `<div class="linha" data-catver="${esc(k)}" style="cursor:pointer">${catIc('despesa', k, 34)}<div class="mid"><div class="row between"><span class="t">${esc(k || 'Sem categoria')}</span><span class="v" style="color:var(--grn)">− ${esc(brl(-v))}</span></div><div class="tiny">Devoluções e entradas nesta categoria abatem do total. Toque para conferir.</div></div></div>`).join(''); })()}
    ${cats.length > 5 && V.todasCat ? `<button class="btn full sm" data-todascat style="margin-top:8px;background:none;color:var(--acc2)">Mostrar só as maiores</button>` : ''}</div>`;
}
// começo do zero: convite para cadastrar contas, cartões e crédito em app
function primeirosPassos() {
  const tem = g => ativas().some(c => grupoDe(c) === g);
  if (tem('conta') && (tem('cartao') || tem('credito')) || S.passosOk) return '';
  const p = (g, t, sub) => `<div class="linha" data-passo="${g}" style="cursor:pointer">${icBox(tem(g) ? 'check' : GRUPOS[g].ic, tem(g) ? '#3F8A14' : GRUPOS[g].cor, 34)}<div class="mid"><div class="t" style="font-weight:600${tem(g) ? ';text-decoration:line-through;color:var(--tx3)' : ''}">${t}</div><div class="s">${sub}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div>`;
  return `<div class="card"><div class="row between"><h2 style="margin:0">Primeiros passos</h2>${tem('conta') ? '<button class="linkbtn" id="passos-ok">Pronto</button>' : ''}</div><p class="tiny" style="margin:2px 0 8px">Cadastre o que a família usa. Depois é só importar os extratos.</p><button class="btn pri full" id="cfg-guiada" style="margin-bottom:8px">${ti('sparkles', 16)} Configuração guiada</button><div class="menu" style="margin:0">
    ${p('conta', 'Cadastrar contas', 'Bancos, benefícios (VR, VA) e cofrinhos')}${p('cartao', 'Cadastrar cartões de crédito', 'Limite, fechamento e vencimento')}${p('credito', 'Cadastrar crédito em app e loja', 'Shopee, Mercado Crédito, BônusCred, crediário')}</div></div>`;
}
document.addEventListener('click', e => { const x = e.target.closest('[data-passo]'); if (x) editarConta(null, x.dataset.passo); if (e.target.closest('#passos-ok')) { S.passosOk = true; save(false); render(); } if (e.target.closest('#cfg-guiada')) configGuiada(); });

// ---- Configuração guiada: contas (com o saldo de hoje), cartões, crédito em app com limites, contas fixas e salário
function configGuiada() {
  const n = g => ativas().filter(c => grupoDe(c) === g).length, nf = (S.fixas || []).filter(f => !f.del).length;
  const volta = () => { render(); configGuiada(); };
  const passos = [
    ['conta', 'Contas', 'Banco, benefício e cofrinho. Informe o saldo de hoje de cada uma.', n('conta'), () => editarConta(null, 'conta', { aoSalvar: volta }), 'wallet'],
    ['cartao', 'Cartões de crédito', 'Nubank, Riachuelo… com limite, fechamento e vencimento.', n('cartao'), () => editarConta(null, 'cartao', { aoSalvar: volta }), 'credit-card'],
    ['credito', 'Crédito em app', 'Mercado Crédito, Shopee, BônusCred… com os limites de cada um.', n('credito'), () => editarConta(null, 'credito', { aoSalvar: volta }), 'shopping-bag'],
    ['fixa', 'Salário e contas fixas', 'Salário, luz, água, internet, assinaturas.', nf, () => { V.tab = 'fixas'; render(); editarFixa(null); }, 'repeat'],
    ['cats', 'Categorias', 'Uma a uma: manter, renomear, juntar ou arquivar. É mais fácil agora do que com histórico.', S.recomeco && S.recomeco.catOk ? 1 : 0, () => revisaoCatsTudo(), 'tags']
  ];
  const s = sheet(`<div class="row between"><h2 style="margin:0">Configuração guiada</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:6px 0 10px">Na ordem. Cada passo abre o cadastro e volta para cá.</p>
    <div class="menu">${passos.map(([k, t, sub, q, , ic], i) => `<div class="linha" data-cg="${i}" style="cursor:pointer">${icBox(q ? 'check' : ic, q ? '#3F8A14' : '#5E6656', 36)}<div class="mid"><div class="t" style="font-weight:600">${i + 1}. ${t}${q && k !== 'cats' ? ` <span class="tiny" style="font-weight:400">· ${q} cadastrado${q > 1 ? 's' : ''}</span>` : ''}</div><div class="s">${sub}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div>`).join('')}</div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Depois</button><button class="btn pri" id="cg-imp">${ti('file-upload', 16)} Importar extratos</button></div>`);
  s.querySelectorAll('[data-cg]').forEach(x => x.onclick = () => { s.remove(); passos[+x.dataset.cg][4](); });
  s.querySelector('#cg-imp').onclick = () => { s.remove(); S.passosOk = true; save(false); V.tab = 'importar'; render(); window.scrollTo(0, 0); };
}


// ---- Recomeço do zero com confirmação dos dois celulares (o estado viaja no documento "meta" da nuvem)
function recLib() { const R = S.recomeco; if (!R || !R.rid || R.lib) return true; const ps = S.pessoas || []; return ps.length > 0 && ps.every(p => (R.conf || {})[p.id]); }
const recFalta = () => { const R = S.recomeco || {}; return (S.pessoas || []).filter(p => !(R.conf || {})[p.id]); };
function iniciaRecomeco() {
  const ag = Date.now(); S.recomeco = { rid: ag, em: ag, por: S.eu || '', conf: S.eu ? { [S.eu]: ag } : {}, lib: !SYNC.on || (S.pessoas || []).length < 2, catOk: false };
  save(false); if (SYNC.on) agendaPush(200);
}
function recebeRecomeco(r) {
  const L = S.recomeco || {};
  if ((r.rid || 0) > (L.rid || 0)) { S.recomeco = { rid: r.rid, em: r.em, por: r.por, conf: Object.assign({}, r.conf), lib: !!r.lib, catOk: false }; setTimeout(() => { try { toast('Recomeço do zero iniciado por ' + (pnome(r.por) || 'outro celular') + '. Confirme na tela Início quando este celular estiver vazio.'); } catch (e) {} }, 800); }
  else if ((r.rid || 0) === (L.rid || 0)) { L.conf = L.conf || {}; for (const k in r.conf || {}) L.conf[k] = Math.max(L.conf[k] || 0, r.conf[k]); if (r.lib) L.lib = true; S.recomeco = L; }
  if (S.recomeco && !S.recomeco.lib && recLib()) S.recomeco.lib = true;
}
function confirmaRecomeco(forca) {
  const R = S.recomeco; if (!R || !S.eu) return;
  const n = live().length; if (!forca && n > 0) { toast(`Este celular ainda tem ${n} lançamento(s). Aguarde a sincronização e tente de novo.`); return; }
  R.conf = R.conf || {}; R.conf[S.eu] = Date.now(); if (recLib()) R.lib = true;
  save(false); if (SYNC.on) agendaPush(200); render(); toast(R.lib ? 'Liberado: já pode lançar' : 'Confirmado. Aguardando ' + recFalta().map(p => pnome(p.id)).join(' e '));
}
function liberaRecomeco() { const R = S.recomeco; if (!R) return; R.lib = true; save(false); if (SYNC.on) agendaPush(200); render(); toast('Lançamentos liberados'); }
function recomecoBloqueia() { if (recLib()) return false; toast('Recomeço em andamento: falta ' + recFalta().map(p => pnome(p.id)).join(' e ') + ' confirmar. Dá para cadastrar contas e cartões; os lançamentos esperam.'); return true; }
function recomecoBanner() {
  const R = S.recomeco; if (!R || !R.rid || recLib()) return '';
  const eu = S.eu && (R.conf || {})[S.eu], falta = recFalta().map(p => pnome(p.id)).join(' e ');
  return `<div class="card" style="border:1px solid var(--amb)"><div class="row" style="gap:10px;align-items:flex-start"><span style="color:var(--amb)">${ti('alert-triangle', 22)}</span><div style="flex:1"><b>Recomeço do zero em andamento</b><div class="small muted" style="margin-top:2px">${eu ? 'Você já confirmou. Falta ' + esc(falta) + '.' : 'Confirme que este celular está vazio para liberar os lançamentos.'}</div></div></div>
    <div class="grid2" style="margin-top:10px">${eu ? '' : '<button class="btn pri" id="rc-conf">Este celular está vazio</button>'}<button class="btn" id="rc-lib">Liberar mesmo assim</button></div></div>`;
}
document.addEventListener('click', e => { if (e.target.closest('#rc-conf')) confirmaRecomeco(); if (e.target.closest('#rc-lib')) confirma('Liberar os lançamentos sem esperar a confirmação? Se o outro celular ainda tiver dados antigos, eles podem voltar.', liberaRecomeco, 'Liberar'); });

// ---- Revisão de categorias, uma a uma: manter, arquivar, juntar ou editar
function revisaoCats(tipo = 'despesa', i = 0) {
  const L = S.cats[tipo].filter(c => !c.arq), c = L[i];
  if (!c) { S.recomeco = Object.assign(S.recomeco || {}, { catOk: true }); save(false); toast('Categorias revisadas'); return; }
  const s = sheet(`<div class="row between"><div class="small muted">${tipo === 'despesa' ? 'Gastos' : tipo === 'receita' ? 'Entradas' : 'Dívidas'} · ${i + 1} de ${L.length}</div><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div style="text-align:center;margin:14px 0">${catIc(tipo, c.nome, 56)}<h2 style="margin:8px 0 2px">${esc(c.nome)}</h2><div class="small muted">${c.subs && c.subs.length ? esc(c.subs.join(' · ')) : 'Sem subcategorias'}</div></div>
    <div class="grid2"><button class="btn pri" id="rv-ok">${ti('check', 16)} Manter</button><button class="btn" id="rv-ed">${ti('pencil', 16)} Renomear ou editar</button></div>
    <div class="grid2" style="margin-top:8px"><button class="btn" id="rv-arq">${ti('archive', 16)} Arquivar</button><button class="btn" id="rv-sair">Terminar depois</button></div>`);
  const prox = k => { s.remove(); revisaoCats(tipo, k); };
  s.querySelector('#rv-ok').onclick = () => prox(i + 1);
  s.querySelector('#rv-arq').onclick = () => { c.arq = true; S.catsUpd = Date.now(); save(false); prox(i); };
  s.querySelector('#rv-ed').onclick = () => { s.remove(); editarCat(S.cats[tipo].indexOf(c), tipo); const bg = document.querySelector('.sheetbg'); if (bg) new MutationObserver((m, o) => { if (!document.body.contains(bg)) { o.disconnect(); revisaoCats(tipo, i); } }).observe(document.body, { childList: true }); };
  s.querySelector('#rv-sair').onclick = () => s.remove();
}
function revisaoCatsTudo() { revisaoCats('despesa', 0); }

// ---- Recomeçar do zero: backup → apagar → conferir o outro celular → categorias → configuração guiada
function recomecarSheet() {
  const R = S.recomeco || {}, tx = live().length, ct = S.contas.length, bk = S.ultimoBackup && Date.now() - S.ultimoBackup < 6 * 3600e3;
  const zerado = !tx && !ct, cfg = ativas().some(c => grupoDe(c) === 'conta');
  const passo = (n, ok, t, sub, bt, id) => `<div class="linha">${icBox(ok ? 'check' : 'circle', ok ? '#3F8A14' : '#5E6656', 36)}<div class="mid"><div class="t" style="font-weight:600;white-space:normal">${n}. ${t}</div><div class="s" style="white-space:normal">${sub}</div></div>${bt ? `<button class="btn" id="${id}" style="padding:8px 12px">${bt}</button>` : ''}</div>`;
  const s = sheet(`<div class="row between"><h2 style="margin:0">Recomeçar do zero</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:6px 0 10px">${SYNC.on ? 'A sincronização está ligada: apagar vale para os dois celulares.' : 'Sincronização desligada: só este celular será apagado.'}</p>
    <div class="menu">
    ${passo(1, bk, 'Backup', bk ? 'Backup feito há pouco.' : 'Guarde uma cópia antes de apagar.', bk ? '' : 'Salvar', 'rc-bk')}
    ${passo(2, zerado, 'Apagar tudo', zerado ? 'Este celular está vazio.' : `Hoje: ${ct} conta(s) e ${tx} lançamento(s).`, zerado ? '' : 'Apagar', 'rc-zero')}
    ${passo(3, !!R.rid && recLib(), 'Conferir os dois celulares', !R.rid ? 'Aparece depois de apagar: cada celular confirma que está vazio.' : (S.pessoas || []).map(p => esc(pnome(p.id)) + (((R.conf || {})[p.id]) ? ' ✓' : ' …')).join(' · ') + (recLib() ? ' · liberado' : ''), !R.rid || recLib() ? '' : ((S.eu && (R.conf || {})[S.eu]) ? 'Liberar' : 'Está vazio'), 'rc-outro')}
    ${passo(4, !!R.catOk, 'Revisar categorias', 'Uma a uma: manter, renomear, juntar ou arquivar, sem histórico para atrapalhar.', 'Revisar', 'rc-cat')}
    ${passo(5, cfg, 'Configuração guiada', 'Contas com saldo, cartões, crédito em app e contas fixas.', 'Abrir', 'rc-cfg')}</div>`);
  const q = id => s.querySelector('#' + id), marca = o => { S.recomeco = Object.assign(S.recomeco || {}, o); save(false); };
  if (q('rc-bk')) q('rc-bk').onclick = () => { s.remove(); salvarBackup(); setTimeout(recomecarSheet, 600); };
  if (q('rc-zero')) q('rc-zero').onclick = () => { s.remove(); apagarDados(); };
  if (q('rc-outro')) q('rc-outro').onclick = () => { s.remove(); if (S.eu && (S.recomeco.conf || {})[S.eu]) liberaRecomeco(); else confirmaRecomeco(); setTimeout(recomecarSheet, 400); };
  if (q('rc-cat')) q('rc-cat').onclick = () => { s.remove(); revisaoCatsTudo(); };
  if (q('rc-cfg')) q('rc-cfg').onclick = () => { s.remove(); configGuiada(); };
}
function rResumo() {
  const mk = V.mes, T = totaisMes(mk), Ta = totaisMes(addMonth(mk, -1)), okAnt = temDadosMes(addMonth(mk, -1));
  const L = contasDoMes(mk);
  const totCx = L.some(x => x.s != null && !x.c.foraTotal) ? L.filter(x => !x.c.foraTotal).reduce((a, x) => a + (x.s || 0), 0) : null;
  const pv = previsao(mk), passado = mk < mkey(today());
  const recs = Object.entries(T.porRec).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]);
  const rec = recorrentes().slice(0, 4), mxR = Math.max(T.ent, T.desp, 1);
  $('#app').innerHTML = topoInicio() + navMes() + `
  <div class="hero2" data-iracontas style="cursor:pointer"><div class="lbl">${passado ? 'Saldo nas contas no fim de ' + MES[+mk.slice(5) - 1].toLowerCase() : 'Saldo nas contas'}<button type="button" class="ajuda" data-porque="contas" aria-label="Por que esse número?" style="margin-left:6px;vertical-align:1px">?</button></div>
    <div class="big">${totCx == null ? '—' : (totCx < 0 ? '− ' : '') + brlC(Math.abs(totCx))}</div>
    ${(() => { const A = L.filter(x => x.m && x.m.ini != null && !x.c.foraTotal && x.c.tipo !== 'invest'); return A.length ? `<div class="sep"><span>No início de ${esc(MES[+mk.slice(5) - 1].toLowerCase())}</span><b style="white-space:nowrap">${(() => { const v = A.reduce((a, x) => a + x.m.ini, 0); return (v < 0 ? '− ' : '') + esc(brl(Math.abs(v))); })()}</b></div>` : ''; })()}
    ${pv && pv.contas != null && !passado ? `<div class="sep"><span>Saldo previsto no fim do mês<button type="button" class="ajuda" data-porque="prev" aria-label="Por que esse número?" style="margin-left:6px;vertical-align:1px">?</button></span><b style="white-space:nowrap">${pv.contas < 0 ? '− ' : ''}${esc(brl(Math.abs(pv.contas)))}</b></div>` : ''}
    ${(() => { const gu = S.contas.filter(c => ativa(c) && c.tipo === 'invest' && (V.quem === 'all' || c.dono === V.quem)).reduce((a, c) => a + (saldoConta(c) || 0), 0); return gu > 0.004 ? `<div class="sep"><span>Guardado</span><b>${esc(brl(gu))}</b></div>` : ''; })()}</div>
  ${cardsContas(L)}
  ${recomecoBanner()}
  ${primeirosPassos()}
  ${resumoInicio(mk)}
  ${avisosInicio(mk, T)}
  <div class="card res"><h2 style="margin-bottom:2px">Resultado do mês</h2>
    <div class="r" data-ir="de-onde"><span class="muted">${ti('arrow-down-left', 15, 'style="vertical-align:-3px;color:var(--grn)"')} Receitas</span><b style="color:var(--grn)">${esc(brl(T.ent))}</b></div>
    <div class="bar" style="background:var(--grnbg)"><i style="width:${T.ent / mxR * 100}%;background:var(--grn)"></i></div>
    <div class="r" data-ir="para-onde"><span class="muted">${ti('arrow-up-right', 15, 'style="vertical-align:-3px;color:var(--red)"')} Despesas</span><b style="color:var(--red)">${esc(brl(T.desp))}</b></div>
    <div class="bar" style="background:var(--redbg)"><i style="width:${T.desp / mxR * 100}%;background:var(--red)"></i></div>
    <div class="row between" style="border-top:1px solid var(--line);margin-top:10px;padding-top:9px"><b>${T.saldo >= 0 ? 'Sobrou' : 'Faltou'}<button type="button" class="ajuda" data-porque="res" aria-label="Por que esse número?" style="margin-left:6px;vertical-align:1px">?</button></b><b class="${T.saldo >= 0 ? 'ouro' : ''}" style="${T.saldo >= 0 ? '' : 'color:var(--red)'}">${T.saldo >= 0 ? '+ ' : '− '}${esc(brl(Math.abs(T.saldo)))}</b></div>
    ${pv && (pv.entra || pv.falta) ? `<div class="tiny" style="margin-top:4px">Resultado previsto no fim do mês: ${pv.res < 0 ? '− ' : '+ '}${esc(brl(Math.abs(pv.res)))}</div>` : ''}
    ${(() => { const E = economiaMes(mk); return E.tot > 0.004 ? `<div class="ecofx" data-eco>${ti('discount', 15)}<span>Vocês economizaram em ${MES[+mk.slice(5) - 1].toLowerCase()}</span><b>${esc(brl(E.tot))}</b>${ti('chevron-right', 14)}</div>` : ''; })()}</div>
  ${cardFalta(mk, 3)}
  ${(() => { const Tm = mediaGastos(mk); return cardParaOnde(T, Tm, Tm.n > 0); })()}
  ${recs.length && !V.abreRec ? `<div class="card" id="de-onde" data-abrerec style="cursor:pointer;padding:12px 16px"><div class="row" style="gap:11px">${icBox('arrow-down-left', '#3F8A14', 32)}<b style="flex:1">De onde veio</b><b class="small" style="color:var(--grn)">${esc(brl(T.ent))}</b>${ti('chevron-right', 16)}</div></div>` : ''}
  ${recs.length && V.abreRec ? `<div class="card" id="de-onde"><div class="row between" data-abrerec style="cursor:pointer"><h2 style="margin:0">De onde veio</h2>${ti('chevron-up', 16)}</div>
    <div style="position:relative;width:230px;max-width:100%;margin:10px auto 8px">${meiaLua(recs, k => k === 'Empréstimos recebidos' ? '#B26B00' : catInfo('receita', k).cor, 96, 18, 4)}<div style="position:absolute;left:0;right:0;bottom:0;text-align:center"><div class="tiny">Total recebido</div><b style="font-size:19px;letter-spacing:-.02em;color:var(--grn)">${esc(brl0(T.ent))}</b></div></div>
    ${recs.map(([k, v]) => `<div class="linha" data-reccat="${esc(k)}" style="cursor:pointer">${k === 'Empréstimos recebidos' ? icBox('cash', '#B26B00', 34) : catIc('receita', k, 34)}<div class="mid"><div class="row between"><span class="t">${esc(k || 'Sem categoria')}</span><span class="v" style="color:var(--grn)">${esc(brl(v))}</span></div><div class="row between"><span class="tiny">${Math.round(v / T.ent * 100)}% das receitas${k === 'Empréstimos recebidos' ? ' · vira dívida' : ''}</span>${seloVar(v, Ta.porRec[k] || 0, okAnt)}</div></div></div>`).join('')}
    ${V.quem === 'all' ? '<p class="tiny" style="margin:8px 0 0">Pix entre vocês e transferências entre contas não entram aqui.</p>' : ''}</div>` : ''}
  ${false ? `<div class="card"><div class="row between"><h2 style="margin:0">Cobranças que se repetem</h2><button class="btn sm" data-tab="fixas">Ver</button></div><p class="tiny" style="margin:4px 0 2px">Aparecem todo mês com o mesmo valor. Confira se ainda usam cada uma.</p>
    ${rec.map(r => `<div class="linha" data-virafixa="${esc(r.chave)}" style="cursor:pointer">${catIc('despesa', r.cat, 34)}<div class="mid"><div class="t">${esc(r.nome)}</div><div class="s">${r.meses} meses seguidos · ${esc(r.conta)}</div></div><div class="v">${esc(brl(r.valor))}<div class="tiny">por mês</div></div><button class="iconbtn" data-recign="${esc(r.chave)}" aria-label="Não perguntar mais" style="width:28px;height:28px;box-shadow:none;background:none;color:var(--tx3)">${ti('x', 15)}</button></div>`).join('')}
    <p class="tiny" style="margin:6px 0 0">Toque para virar conta fixa · ${ti('x', 12, 'style="vertical-align:-2px"')} para não perguntar mais.</p></div>` : ''}`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-avtodos]')) { V.avTodos = !V.avTodos; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const pg = e.target.closest('[data-pagar]'); if (pg) { e.stopPropagation(); marcaPago(pg.dataset.pagar, pg.dataset.mes); return; }
  const tc = e.target.closest('[data-todascat]'); if (tc) { V.todasCat = !V.todasCat; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const cd = e.target.closest('[data-contad]'); if (cd) { abreContaPg(cd.dataset.contad); return; }
}, true);

function detalheConta(c, m) {
  const L = (rot, v, cor, sinal = '') => `<div class="row between" style="padding:5px 0"><span class="small">${rot}</span><span class="small" style="font-weight:600;${cor ? 'color:var(--' + cor + ')' : ''}">${sinal}${esc(brl(Math.abs(v)))}</span></div>`;
  return `<div style="margin:0 0 10px 52px;padding:4px 12px;border-left:2px solid var(--line)">
    ${L('Saldo inicial', m.ini, m.ini < 0 ? 'red' : '', m.ini < 0 ? '−' : '')}
    ${L('Receitas', m.rec, 'grn', '+')}
    ${L('Despesas', m.desp, 'red', '−')}
    ${m.tc > 0.004 ? L('Veio de outra conta de vocês', m.tc, 'grn', '+') : ''}
    ${m.td > 0.004 ? L('Foi para outra conta de vocês', m.td, 'red', '−') : ''}
    ${Math.abs(m.aj) > 0.004 ? L('Ajustes (estornos, ignorados)', m.aj, m.aj < 0 ? 'red' : 'grn', m.aj < 0 ? '−' : '+') : ''}
    <div class="row between" style="padding:8px 0 4px;border-top:1px solid var(--line);margin-top:4px"><b>Saldo final</b><b>${esc(brl(m.fim))}</b></div>
    <div class="row" style="gap:6px;margin:4px 0 6px"><button class="btn sm" data-verconta="${c.id}">${ti('list', 15)} Lançamentos</button><button class="btn sm" data-editconta="${c.id}">${ti('pencil', 15)} Editar saldo</button></div></div>`;
}
document.addEventListener('click', e => {
  const ac = e.target.closest('[data-abreconta]'); if (ac && V.tab === 'resumo' && !e.target.closest('button')) { const k = ac.dataset.abreconta; V.abreConta = V.abreConta === k ? null : k; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const vc = e.target.closest('[data-verconta]'); if (vc && V.tab === 'resumo') { limpaFiltros(); V.fConta = vc.dataset.verconta; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  const cs = e.target.closest('[data-catsub]'); if (cs && V.tab === 'resumo') { const p = cs.dataset.catsub.indexOf('|'), k = cs.dataset.catsub.slice(0, p), sb = cs.dataset.catsub.slice(p + 1); limpaFiltros(); V.fCat = k || '(sem)'; V.fSub = sb || '(sem)'; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  const cv = e.target.closest('[data-catver]'); if (cv && V.tab === 'resumo') { limpaFiltros(); V.fCat = cv.dataset.catver || '(sem)'; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  const c = e.target.closest('[data-cat]'); if (c && V.tab === 'resumo' && !c.dataset.cat) { limpaFiltros(); V.fCat = '(sem)'; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  if (c && V.tab === 'resumo') { const k = c.dataset.cat; V.abreCat = V.abreCat === k ? null : k; const y = window.scrollY; render(); window.scrollTo(0, y); }
  if (e.target.closest('[data-saldodia]')) { saldoDiaSheet(); return; }
  const r = e.target.closest('[data-revisar]'); if (r) { revisaoRapida(V.mes); return; }
  const rc = e.target.closest('[data-reccat]'); if (rc && V.tab === 'resumo') { limpaFiltros(); V.fRec = rc.dataset.reccat || '(sem)'; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  const ev = e.target.closest('[data-evo]'); if (ev) { V.evo = ev.dataset.evo; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if (e.target.closest('[data-iracontas]')) { V.tab = 'ajustes'; V.maisSec = 'g-conta'; render(); scrollTo(0, 0); return; }
  const ar = e.target.closest('[data-abrerec]'); if (ar && V.tab === 'resumo') { V.abreRec = !V.abreRec; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const ir = e.target.closest('[data-ir]'); if (ir && V.tab === 'resumo') { if (ir.dataset.ir === 'de-onde' && !V.abreRec) { V.abreRec = true; render(); } const el = document.getElementById(ir.dataset.ir); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target.closest('[data-priv]')) { PRIV = !PRIV; try { localStorage.setItem('gema-priv', PRIV ? '1' : '0'); } catch (er) {} const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const m = e.target.closest('[data-irmes]'); if (m) { V.mes = m.dataset.irmes; if (V.tab === 'ano') { limpaFiltros(); V.busca = ''; V.voltaPg = { tab: 'ano', nome: 'Ano' }; V.tab = 'lanc'; window.scrollTo(0, 0); } render(); }
  const pa = e.target.closest('[data-irpat]'); if (pa && V.tab === 'ano') { const k = pa.dataset.irpat; if (k === 'dividas') V.tab = 'dividas'; else { V.tab = 'ajustes'; V.maisSec = k; } render(); window.scrollTo(0, 0); }
});


// ================= BOTÃO + =================
// v69.5: + com as ações da tela (Contas do mês, O que devemos, Metas, Empréstimos)
function maisOpcoesSheet(titulo, itens) {
  V.maisAberto = true; renderNav();
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><b style="font-size:16px">${esc(titulo)}</b><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button></div>
    ${itens.map((x, i) => `<button class="addrow" data-addo="${i}">${icBox(x[0], x[1], 40)}<div style="flex:1"><div class="t">${x[2]}</div><div class="s">${x[3]}</div></div>${ti('chevron-right', 18)}</button>`).join('')}`);
  new MutationObserver((m, o) => { if (!document.body.contains(s)) { o.disconnect(); V.maisAberto = false; renderNav(); } }).observe(document.body, { childList: true });
  s.querySelectorAll('[data-addo]').forEach(b => b.onclick = () => { s.remove(); voltaMais(); itens[+b.dataset.addo][4](); });
}
// v70.3: a próxima janela aberta logo depois de escolher no + ganha “‹ Voltar” para o +
const voltaMais = () => { VOLTA_MAIS = true; setTimeout(() => { VOLTA_MAIS = false; }, 400); };
const vaiImportar = () => { V.voltaPg = null; V.tab = 'importar'; V.imp = null; render(); window.scrollTo(0, 0); };
function maisSheet() {
  if (V.tab === 'contas' || V.tab === 'fixas') return maisOpcoesSheet('Contas do mês', [['repeat', '#6D5FD9', 'Nova conta fixa', 'Aluguel, luz, internet, escola…', () => editarFixa(null)], ['arrow-up-right', '#D6404A', 'Novo gasto', 'Gasto do mês', () => editarTx(null, { sinal: -1 })], ['arrow-down-left', '#3F8A14', 'Nova receita', 'Salário, Pix recebido…', () => editarTx(null, { sinal: 1 })]]);
  if (V.tab === 'dividas' || V.tab === 'ajustes' && /^(g-emprest|emprest:)/.test(V.maisSec || '')) { const c0 = /^emprest:/.test(V.maisSec || '') && S.contratos.find(k => k.id === V.maisSec.slice(8));
    return maisOpcoesSheet(V.tab === 'dividas' ? 'O que devemos' : 'Empréstimos', [['building-bank', '#8D6E63', 'Nova dívida', 'Empréstimo, financiamento ou com pessoa', () => editarContrato(null, { tipo: 'emprestimo' })], ['file-upload', '#3F6B12', 'Importar contrato', 'PDF do banco (Nubank, Mercado Pago…)', vaiImportar], ['credit-card-pay', '#3F8A14', 'Pagar parcela', c0 ? c0.nome : 'A mais antiga em aberto primeiro', () => pagarParcelaSheet(c0 || null)]]); }
  if (V.tab === 'ajustes' && /^mc:/.test(V.maisSec || '')) { const d = V.maisSec.slice(3), aP = diasMC(d).filter(g => g.pago < g.tot - 0.009).sort((a, b) => a.venc.localeCompare(b.venc));
    return maisOpcoesSheet('Mercado Crédito · ' + pnome(d), [['shopping-cart', '#D6404A', 'Nova compra ou empréstimo', 'Compra no Mercado Livre, dinheiro na conta ou extra', () => mcTipoSheet(d)], ['file-upload', '#3F6B12', 'Importar contrato', 'PDF do Mercado Pago', vaiImportar], ['credit-card-pay', '#3F8A14', 'Pagar', aP.length ? 'Vence ' + dshort(aP[0].venc) + ' · ' + brl(r2(aP[0].tot - aP[0].pago)) : 'Nada em aberto', () => pagarMCSheet(d)]]); }
  if (V.tab === 'ajustes' && V.maisSec === 'g-conta') return maisOpcoesSheet('Contas', [['arrow-up-right', '#D6404A', 'Novo gasto', 'Sai de uma conta', () => editarTx(null, { sinal: -1 })], ['arrow-down-left', '#3F8A14', 'Nova receita', 'Entra numa conta', () => editarTx(null, { sinal: 1 })], ['arrows-left-right', '#2F6DB5', 'Entre contas', 'Transferir de uma conta para outra', () => editarTx(null, { sinal: 0 })], ['pig-money', '#6D5FD9', 'Guardar', 'Poupança, cofrinho ou investimento', () => guardarSheet()], ['building-bank', '#2F6DB5', 'Nova conta', 'Conta, benefício ou guardado', () => editarConta(null, 'conta')], ['file-upload', '#3F6B12', 'Importar extrato', 'OFX, CSV, PDF ou print', vaiImportar]]);
  if (V.tab === 'ajustes' && V.maisSec === 'g-cartao') return maisOpcoesSheet('Cartões de crédito', [['shopping-cart', '#D6404A', 'Nova compra no cartão', 'Cai na fatura certa', compraCartao], ['credit-card-pay', '#3F8A14', 'Pagar fatura', 'A mais antiga em aberto primeiro', () => escolheCredito('cartao', 'Pagar a fatura de qual cartão?', c => lancarPagamento(c, null))], ['link', '#2F6DB5', 'Ligar pagamento', 'Pagamento do extrato que é de uma fatura', () => escolheCredito('cartao', 'Ligar pagamento de qual cartão?', ligarPagSheet)], ['credit-card', '#2F6DB5', 'Novo cartão', 'Cadastro do cartão', () => editarConta(null, 'cartao')], ['file-upload', '#3F6B12', 'Importar fatura', 'OFX, CSV, PDF ou print', vaiImportar]]);
  if (V.tab === 'ajustes' && V.maisSec === 'g-credito') return maisOpcoesSheet('Crédito em app e loja', [['shopping-cart', '#D6404A', 'Nova compra no crédito', 'Shopee, BônusCred, Mercado Crédito…', credAppSheet], ['credit-card-pay', '#3F8A14', 'Pagar', 'A mais antiga em aberto primeiro', () => escolheCredito('loja', 'Pagar qual crédito?', c => lancarPagamento(c, null))], ['link', '#2F6DB5', 'Ligar pagamento', 'Pagamento do extrato que é de uma compra', () => escolheCredito('loja', 'Ligar pagamento de qual crédito?', ligarPagSheet)], ['shopping-bag', '#2F6DB5', 'Novo crédito', 'App ou loja que vende a prazo', () => editarConta(null, 'credito')], ['file-upload', '#3F6B12', 'Importar', 'Extrato, PDF ou print do app', vaiImportar]]);
  if (V.tab === 'metas') return maisOpcoesSheet('Metas e orçamento', [['target', '#D2487A', 'Nova meta', 'Juntar dinheiro até uma data', () => editarMeta(null)], ['chart-bar', '#6D5FD9', 'Novo limite', 'Teto de gasto numa categoria', () => editarLimite(null)], ['mail', '#2F6DB5', 'Distribuir o mês', 'Dividir o que entrou em envelopes', () => distribuirSheet(V.mes)]]);
  if (V.tab === 'ajustes' && /^conta:/.test(V.maisSec || '') && conta(V.maisSec.slice(6))) return maisContaSheet(conta(V.maisSec.slice(6)));
  if (V.tab === 'ajustes' && /^cartao:/.test(V.maisSec || '') && conta(V.maisSec.slice(7))) return maisCartaoSheet(conta(V.maisSec.slice(7)));
  if (V.tab === 'ajustes' && /^credito:/.test(V.maisSec || '') && conta(V.maisSec.slice(8))) return maisCartaoSheet(conta(V.maisSec.slice(8)));
  // v70.3: Extrato com + próprio (segue o filtro de conta) e Início no padrão das outras telas
  if (V.tab === 'lanc') { const c0 = conta(V.fConta), cc = c0 && ['conta', 'beneficio', 'invest'].includes(c0.tipo) ? c0 : null, nm = cc ? cc.nome + ' · ' + pnome(cc.dono) : '', em = o => cc ? Object.assign(o, { conta: cc.id }) : o;
    return maisOpcoesSheet(cc ? 'Extrato · ' + nm : 'Extrato', [['arrow-up-right', '#D6404A', 'Novo gasto', cc ? 'Sai do ' + esc(nm) : 'Sai de uma conta', () => editarTx(null, em({ sinal: -1 }))], ['arrow-down-left', '#3F8A14', 'Nova receita', cc ? 'Entra no ' + esc(nm) : 'Salário, Pix recebido…', () => editarTx(null, em({ sinal: 1 }))], ['arrows-left-right', '#2F6DB5', 'Entre contas', cc ? 'Do ' + esc(nm) + ' para outra conta' : 'Transferir de uma conta para outra', () => editarTx(null, em({ sinal: 0 }))], ['file-upload', '#3F6B12', cc ? 'Importar extrato' : 'Importar extrato ou fatura', cc ? 'Já vai para o ' + esc(nm) : 'OFX, CSV, PDF ou print', () => { V.voltaPg = null; V.impConta = cc ? cc.id : null; V.tab = 'importar'; V.imp = null; render(); window.scrollTo(0, 0); }]]); }
  return maisOpcoesSheet('Adicionar', [['arrow-up-right', '#D6404A', 'Novo gasto', 'Sai de uma conta', () => editarTx(null, { sinal: -1 })], ['arrow-down-left', '#3F8A14', 'Nova receita', 'Salário, Pix recebido…', () => editarTx(null, { sinal: 1 })], ['arrows-left-right', '#2F6DB5', 'Entre contas', 'Transferir de uma conta para outra', () => editarTx(null, { sinal: 0 })], ['credit-card', '#D6404A', 'Compra no cartão', 'Cai na fatura certa', compraCartao], ['receipt', '#3F8A14', 'Paguei fatura ou dívida', 'Fatura do cartão ou parcela de dívida', () => editarTx(null, { sinal: -1, pagdiv: true })], ['file-upload', '#3F6B12', 'Importar extrato ou fatura', 'OFX, CSV, PDF ou print', vaiImportar]]);
}
// v69.1: o + muda conforme a tela. Na tela de uma conta: gasto e receita já nessa conta, nova conta e importar extrato.
function maisContaSheet(c) {
  V.maisAberto = true; renderNav();
  const row = (k, ic, cor, t, sub) => `<button class="addrow" data-addc="${k}">${icBox(ic, cor, 40)}<div style="flex:1"><div class="t">${t}</div><div class="s">${sub}</div></div>${ti('chevron-right', 18)}</button>`;
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><b style="font-size:16px">${esc(c.nome)} · ${esc(pnome(c.dono))}</b><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button></div>
    ${row('gasto', 'arrow-up-right', '#D6404A', 'Novo gasto', 'Sai desta conta')}
    ${row('receita', 'arrow-down-left', '#3F8A14', 'Nova receita', 'Entra nesta conta')}
    ${row('conta', 'building-bank', '#2F6DB5', 'Nova conta', 'Conta, benefício ou guardado')}
    ${row('importar', 'file-upload', '#3F6B12', 'Importar extrato', 'OFX, CSV, PDF ou print')}`);
  new MutationObserver((m, o) => { if (!document.body.contains(s)) { o.disconnect(); V.maisAberto = false; renderNav(); } }).observe(document.body, { childList: true });
  s.querySelectorAll('[data-addc]').forEach(b => b.onclick = () => { s.remove(); voltaMais(); const k = b.dataset.addc;
    if (k === 'gasto') editarTx(null, { sinal: -1, conta: c.id }); else if (k === 'receita') editarTx(null, { sinal: 1, conta: c.id });
    else if (k === 'conta') editarConta(null, 'conta'); else if (k === 'importar') { V.voltaPg = null; V.impConta = c.id; V.tab = 'importar'; V.imp = null; render(); window.scrollTo(0, 0); } });
}
// v69.2: o + na tela do cartão (e, v69.3, do crédito): compra já nele, pagar, importar e novo
function maisCartaoSheet(c) {
  V.maisAberto = true; renderNav();
  const d = dadosCartao(c, V.mes), nm = MES[+V.mes.slice(5) - 1].toLowerCase(), f = d.f, loja = c.tipo === 'loja';
  const row = (k, ic, cor, t, sub) => `<button class="addrow" data-addk="${k}">${icBox(ic, cor, 40)}<div style="flex:1"><div class="t">${t}</div><div class="s">${sub}</div></div>${ti('chevron-right', 18)}</button>`;
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><b style="font-size:16px">${esc(c.nome)} · ${esc(pnome(c.dono))}</b><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button></div>
    ${row('compra', 'shopping-cart', '#D6404A', 'Nova compra', loja ? 'Já neste crédito' : 'Já neste cartão, na fatura certa')}
    ${row('pagar', 'credit-card-pay', '#3F8A14', loja ? 'Pagar' : 'Pagar fatura', 'A mais antiga em aberto primeiro')}
    ${row('importar', 'file-upload', '#3F6B12', loja ? 'Importar extrato' : 'Importar fatura', 'OFX, CSV, PDF ou print')}
    ${row('novo', 'building-bank', '#2F6DB5', loja ? 'Novo crédito' : 'Novo cartão', loja ? 'App ou loja que vende a prazo' : 'Cadastro do cartão')}`);
  new MutationObserver((m, o) => { if (!document.body.contains(s)) { o.disconnect(); V.maisAberto = false; renderNav(); } }).observe(document.body, { childList: true });
  s.querySelectorAll('[data-addk]').forEach(b => b.onclick = () => { s.remove(); voltaMais(); const k = b.dataset.addk;
    if (k === 'compra') editarTx(null, { sinal: -1, conta: c.id }); else if (k === 'pagar') lancarPagamento(c, null);
    else if (k === 'novo') editarConta(null, loja ? 'credito' : 'cartao'); else if (k === 'importar') { V.voltaPg = null; V.impConta = c.id; V.tab = 'importar'; V.imp = null; render(); window.scrollTo(0, 0); } });
}
// escolher qual cartão ou crédito (um só: vai direto)
function escolheCredito(tipo, titulo, fn) {
  const L = ordemContas(ativas().filter(c => c.tipo === tipo && !c.oculta && (V.quem === 'all' || c.dono === V.quem)));
  if (!L.length) { toast(tipo === 'cartao' ? 'Nenhum cartão cadastrado' : 'Nenhum crédito cadastrado'); return; }
  if (L.length === 1) return fn(L[0]);
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">${esc(titulo)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="menu">${L.map(c => `<div class="linha" data-esc="${c.id}" style="cursor:pointer">${logoBanco(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${esc(pnome(c.dono))}${c.venc ? ' · vence dia ' + c.venc : ''}</div></div>${ti('chevron-right', 16)}</div>`).join('')}</div>`);
  s.querySelectorAll('[data-esc]').forEach(x => x.onclick = () => { s.remove(); fn(conta(x.dataset.esc)); });
}
// escolher qual cartão (ou loja que cobra por fatura) e abrir a compra já nele
function compraCartao() {
  const L = ordemContas(ativas().filter(c => c.tipo === 'cartao' && !c.oculta));
  if (!L.length) { toast('Cadastre um cartão de crédito primeiro'); V.tab = 'ajustes'; V.maisSec = 'g-cartao'; render(); window.scrollTo(0, 0); return; }
  if (L.length === 1) return editarTx(null, { sinal: -1, conta: L[0].id });
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Compra em qual cartão?</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="menu">${L.map(c => `<div class="linha" data-cc="${c.id}" style="cursor:pointer">${logoBanco(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${esc(pnome(c.dono))}${c.venc ? ' · vence dia ' + c.venc : ''}</div></div>${ti('chevron-right', 16)}</div>`).join('')}</div>`);
  s.querySelectorAll('[data-cc]').forEach(x => x.onclick = () => { s.remove(); editarTx(null, { sinal: -1, conta: x.dataset.cc }); });
}
// o que foi no app: compra ou dinheiro emprestado (entra como dívida, com juros pelo valor recebido e pela parcela)
function lojaTipoSheet(c) {
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">O que você fez no app?</p>
    <div class="menu"><div class="linha" data-lt="compra" style="cursor:pointer">${icBox('shopping-bag', '#E0762F', 40)}<div class="mid"><div class="t">Compra</div><div class="s">Produto ou serviço, à vista ou parcelado${cobraDe(c) === 'prazo' ? ', vence em ' + (c.prazo || 30) + ' dias' : ''}</div></div>${ti('chevron-right', 16)}</div>
    <div class="linha" data-lt="dinheiro" style="cursor:pointer">${icBox('cash', '#11935A', 40)}<div class="mid"><div class="t">Dinheiro na conta</div><div class="s">Empréstimo do app: valor recebido, parcelas e juros${c.limiteEmp > 0 ? ' · limite separado' : ' · mesmo limite das compras'}</div></div>${ti('chevron-right', 16)}</div></div>`);
  s.querySelectorAll('[data-lt]').forEach(x => x.onclick = () => { s.remove();
    if (x.dataset.lt === 'compra') editarTx(null, { sinal: -1, conta: c.id });
    else editarContrato(null, { tipo: 'emprestimo', banco: c.nome, appConta: c.id, dono: c.dono && c.dono !== 'casa' ? c.dono : S.eu, nome: 'Dinheiro ' + c.nome }); });
}
// Mercado Crédito: o mesmo "o que foi?" dos outros apps
function mcTipoSheet(dono) {
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Mercado Crédito</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">O que você fez no app?</p>
    <div class="menu">${[['produto', 'shopping-bag', '#E0762F', 'Compra', 'Produto no Mercado Livre, parcelado'], ['dinheiro', 'cash', '#11935A', 'Dinheiro na conta', 'Empréstimo do app: valor recebido, parcelas e juros'], ['extra', 'bolt', '#F08C00', 'Dinheiro Extra', 'Limite à parte, paga em até 28 dias']].map(([m, ic, cor, t, d]) => `<div class="linha" data-mct="${m}" style="cursor:pointer">${icBox(ic, cor, 40)}<div class="mid"><div class="t">${t}</div><div class="s">${d}</div></div>${ti('chevron-right', 16)}</div>`).join('')}</div>`);
  s.querySelectorAll('[data-mct]').forEach(x => x.onclick = () => { s.remove(); editarContrato(null, { tipo: 'emprestimo', banco: 'Mercado Pago', mc: true, modo: x.dataset.mct, dono }); });
}
// crédito em app: escolhe o app e depois o tipo
function credAppSheet() {
  const L = ordemContas(ativas().filter(c => c.tipo === 'loja' && !c.oculta));
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Crédito em app</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">Em qual app foi?</p>
    <div class="menu"><div class="linha" data-ca="mc" style="cursor:pointer"><img src="logo-mercado-credito.png?v=55" alt="" style="width:40px;height:40px;border-radius:12px;object-fit:cover"><div class="mid"><div class="t">Mercado Crédito</div><div class="s">Compra, dinheiro na conta ou Dinheiro Extra</div></div>${ti('chevron-right', 16)}</div>
    ${L.map(c => `<div class="linha" data-ca="${c.id}" style="cursor:pointer">${logoBanco(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${esc(pnome(c.dono))} · ${cobraDe(c) === 'prazo' ? 'vence em ' + (c.prazo || 30) + ' dias' : 'fatura'}</div></div>${ti('chevron-right', 16)}</div>`).join('')}</div>
    <button class="btn full" data-ca="novo" style="margin-top:10px">${ti('plus', 16)} Outro app ou loja</button>`);
  s.querySelectorAll('[data-ca]').forEach(x => x.onclick = () => { const k = x.dataset.ca; s.remove();
    if (k === 'mc') mcTipoSheet(S.eu);
    else if (k === 'novo') editarConta(null, 'credito');
    else lojaTipoSheet(conta(k)); });
}
document.addEventListener('click', e => { if (e.target.closest('[data-mais]')) { if (document.querySelector('.sheetbg')) document.querySelectorAll('.sheetbg').forEach(x => x.remove()); else maisSheet(); } });
// guardar ou resgatar do cofrinho / poupança / cotas
function guardarSheet(cofreId, resgatar, daConta) {
  // v69.1: aberto pela conta, só os guardados ligados a ela; guardado ligado a uma conta só mexe com ela
  const cofres = S.contas.filter(c => c.tipo === 'invest' && ativa(c) && (!daConta || c.daConta === daConta));
  if (!cofres.length) { toast('Crie um cofrinho em Menu › Contas'); return; }
  let modo = resgatar ? -1 : 1, sel = cofreId || (cofres.find(c => c.dono === S.eu) || cofres[0]).id;
  const metas = S.metas || [];
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button><b>Guardar dinheiro</b><span style="width:38px"></span></div>
    <div class="seg" id="gd-modo" style="margin:6px 0 8px"><button data-m="1">Guardar</button><button data-m="-1">Resgatar</button></div>
    <input id="gd-v" class="valorbig" inputmode="decimal" placeholder="0,00" style="border:0;background:none;width:100%;outline:none;color:var(--vio)">
    <div class="tiny" id="gd-l1" style="margin:6px 2px">Guardar em</div><div id="gd-cofres"></div>
    <label class="l" id="gd-l2">Saindo de</label><select class="f" id="gd-c"></select>
    <label class="l">Data</label><input class="f" id="gd-d" type="date" value="${today()}">
    <div id="gd-meta"></div>
    <button class="btn pri full" id="gd-ok" style="margin-top:14px;padding:14px;background:var(--vio);color:#fff">Guardar</button>`);
  const pinta = () => {
    s.querySelectorAll('#gd-modo button').forEach(b => b.classList.toggle('on', +b.dataset.m === modo));
    s.querySelector('#gd-l1').textContent = modo > 0 ? 'Guardar em' : 'Resgatar de'; s.querySelector('#gd-l2').textContent = modo > 0 ? 'Saindo de' : 'Voltando para'; s.querySelector('#gd-ok').textContent = modo > 0 ? 'Guardar' : 'Resgatar';
    s.querySelector('#gd-cofres').innerHTML = cofres.map(c => { const sd = saldoConta(c); return `<div class="linha" data-cof="${c.id}" style="cursor:pointer;border:1.5px solid ${c.id === sel ? 'var(--vio)' : 'var(--line)'};border-radius:14px;padding:9px 11px;margin-bottom:6px;background:${c.id === sel ? 'var(--viobg)' : 'var(--card)'}">${icBox(c.capital ? 'coins' : 'pig-money', '#6D5FD9', 34)}<div class="mid"><div class="t">${esc(c.nome)} <span class="tiny">${esc(pnome(c.dono))}</span></div><div class="s">${sd != null ? 'Tem ' + esc(brl(sd)) : 'Saldo não informado'}${rendeuMes(c, mkey(today())) ? ' · rendeu ' + esc(brl(rendeuMes(c, mkey(today())))) + ' no mês' : ''}</div></div>${c.id === sel ? `<span style="color:var(--vio)">${ti('check', 18)}</span>` : ''}</div>`; }).join('');
    if (daConta && modo > 0) s.querySelector('#gd-cofres').insertAdjacentHTML('beforeend', `<button type="button" class="btn sm full" id="gd-novo" style="margin:0 0 6px">${ti('plus', 15)} Criar outro guardado em ${esc((conta(daConta) || {}).nome || '')}</button>`);
    if (s.querySelector('#gd-novo')) s.querySelector('#gd-novo').onclick = () => { const ct = conta(daConta); s.remove(); editarConta(null, 'conta', { tipo: 'invest', daConta, dono: ct ? ct.dono : S.eu }); };
    s.querySelectorAll('[data-cof]').forEach(x => x.onclick = () => { sel = x.dataset.cof; pinta(); });
    const b = conta(sel), cs = b.daConta && conta(b.daConta) ? [conta(b.daConta)] : S.contas.filter(x => x.tipo === 'conta').sort((a, z) => (a.id === b.daConta ? -1 : z.id === b.daConta ? 1 : 0)), atual = s.querySelector('#gd-c').value;
    s.querySelector('#gd-c').innerHTML = cs.map(x => `<option value="${x.id}" ${x.id === atual ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('');
    const m = metas.find(m => m.cofre === sel); s.querySelector('#gd-meta').innerHTML = m ? (() => { const g = progressoMeta(m); return `<div class="orig" style="background:var(--viobg);color:var(--vio)">${ti('target', 14, 'style="vertical-align:-2px"')} Meta “${esc(m.nome)}”: ${esc(brl(g.tem))} de ${esc(brl(m.alvo))}<div class="prog" style="background:#fff8"><i style="width:${Math.min(100, g.pct)}%;background:var(--vio)"></i></div></div>`; })() : '';
  };
  s.querySelectorAll('#gd-modo button').forEach(b => b.onclick = () => { modo = +b.dataset.m; pinta(); });
  pinta(); setTimeout(() => s.querySelector('#gd-v').focus(), 250);
  s.querySelector('#gd-ok').onclick = () => { const v = Math.abs(P.money(s.querySelector('#gd-v').value)), d = s.querySelector('#gd-d').value, cid = s.querySelector('#gd-c').value, ct = conta(cid), b = conta(sel), guardar = modo > 0;
    if (!v || !d || !ct || !b) { toast('Preencha o valor'); return; }
    const agora = Date.now(), id = 'm:' + uid(), nome = (guardar ? 'Guardado em ' : 'Resgatado de ') + b.nome;
    S.tx.push({ id, conta: cid, data: d, desc: nome, nome, valor: guardar ? -v : v, tipo: 'transf', cat: 'Investimento', sub: '', cofre: b.id, manual: true, criado: agora, upd: agora });
    S.tx.push({ id: 'esp|' + id, conta: b.id, data: d, desc: (guardar ? 'Guardado de ' : 'Resgatado para ') + ct.nome, nome: (guardar ? 'Guardado de ' : 'Resgatado para ') + ct.nome, valor: guardar ? v : -v, tipo: 'transf', cat: 'Investimento', sub: '', criado: agora, upd: agora });
    if (!b.daConta) { b.daConta = cid; b.upd = agora; }
    save(); s.remove(); render(); toastDesfazer(guardar ? 'Guardado' : 'Resgatado', () => { for (const x of S.tx) if (x.id === id || x.id === 'esp|' + id) { x.del = true; x.upd = Date.now(); } save(); render(); }); };
}
// ================= METAS =================
function progressoMeta(m) {
  const c = m.cofre && conta(m.cofre); const tem = c ? Math.max(0, saldoConta(c) || 0) : (m.guardado || 0);
  const pct = m.alvo > 0 ? tem / m.alvo * 100 : 0; let porMes = null;
  if (m.prazo && tem < m.alvo) { const n = Math.max(1, difMeses(mkey(today()), m.prazo) + 1); porMes = (m.alvo - tem) / n; }
  // ritmo real: quanto entrou por mês no cofrinho da meta nos últimos 3 meses fechados
  let ritmo = null, chega = null, atraso = null;
  if (c && !c.semSaldo) { const hm = mkey(today()), L = live().filter(t => t.conta === c.id), ini = L.reduce((a, t) => !a || t.data < a ? t.data : a, '');
    const ms = [1, 2, 3].map(i => addMonth(hm, -i)).filter(mm => ini && mm >= mkey(ini));
    if (ms.length) { ritmo = ms.reduce((a, mm) => a + L.filter(t => mkey(t.data) === mm).reduce((b, t) => b + t.valor, 0), 0) / ms.length;
      if (ritmo > 0.5 && tem < m.alvo) { chega = addMonth(hm, Math.ceil((m.alvo - tem) / ritmo)); if (m.prazo) atraso = difMeses(m.prazo.slice(0, 7), chega); } } }
  return { tem, pct, porMes, ritmo, chega, atraso };
}
const mesAno = mm => MESC[+mm.slice(5) - 1] + '/' + mm.slice(0, 4);
function metaRitmo(m, g) {
  if (g.tem >= m.alvo || g.ritmo == null) return '';
  if (!(g.ritmo > 0.5)) return `<div class="tiny" style="margin-top:3px;color:var(--amb)">Nos últimos meses não entrou dinheiro nessa meta.</div>`;
  const base = `Guardando ${esc(brl(g.ritmo))}/mês (média dos últimos meses), chega em ${esc(mesAno(g.chega))}`;
  if (g.atraso == null) return `<div class="tiny" style="margin-top:3px">${base}.</div>`;
  return g.atraso > 0 ? `<div class="tiny" style="margin-top:3px;color:var(--amb)">${base}: ${g.atraso} ${g.atraso > 1 ? 'meses' : 'mês'} depois do prazo.</div>` : `<div class="tiny" style="margin-top:3px;color:var(--grn)">${base}: ${g.atraso < 0 ? 'antes do prazo' : 'no prazo'}.</div>`;
}
// ================= AGENDA: calendário do mês e os próximos 6 meses =================
function itensAgenda(mk) {
  const Y = +mk.slice(0, 4), M = +mk.slice(5), dia = d => P.iso(Y, M, Math.min(d || 1, new Date(Y, M, 0).getDate()));
  const L = faltaItens(mk).filter(x => x.venc && !x.atrasadas).map(x => Object.assign({}, x));
  for (const f of (S.fixas || []).filter(f => V.quem === 'all' || f.dono === V.quem || f.dono === 'casa')) { for (const o of ocFixa(f, mk)) { const pg = o.pg; if (pg) L.push({ tipo: f.tipo === 'receita' ? 'receber' : 'pagar', nome: f.nome, valor: Math.abs(pg.valor || o.valor || 0), venc: pg.data && mkey(pg.data) === mk ? pg.data : o.venc, fixa: f, pago: true }); } }
  for (const f of faturasDoMes(mk)) if (!(f.aberto > 0.004)) L.push({ tipo: 'pagar', nome: 'Fatura ' + f.c.nome, valor: f.total, venc: f.venc, fatura: f.c, pago: true });
  return L.sort((a, b) => a.venc.localeCompare(b.venc));
}
function projecao(n = 6) {
  const hm = mkey(today()), PF = Object.fromEntries(proximasFaturas(n).map(x => [x.m, x.total]));
  const temRec = (S.fixas || []).some(f => f.tipo === 'receita' && (V.quem === 'all' || f.dono === V.quem || f.dono === 'casa'));
  const ms = []; for (let i = 1; i <= 6 && ms.length < 3; i++) { const m = addMonth(hm, -i); if (temDadosMes(m)) ms.push(m); }
  const recDe = m => { const T = totaisMes(m); return T.ent - (T.entDiv || 0); }, media = ms.length ? ms.reduce((a, m) => a + recDe(m), 0) / ms.length : 0;
  let saldo = totalContas(hm); const R = [];
  for (let i = 0; i < n; i++) {
    const m = addMonth(hm, i), pd = pendentes(m);
    const entra = temRec ? soma(pd.receber) : i === 0 ? Math.max(0, media - recDe(hm)) : media;
    const fixas = soma(pd.pagar.filter(x => x.fixa)), parc = soma(pd.pagar.filter(x => x.contrato)), fat = PF[m] || 0, sai = fixas + parc + fat;
    if (saldo != null) saldo += entra - sai;
    R.push({ m, entra, fixas, parc, fat, sai, saldo, est: !temRec && ms.length > 0 });
  }
  return R;
}
// Contas do mês: o que vence no mês (fixas, faturas e parcelas), com o calendário e os próximos meses guardados num toque
function rContas() {
  const mk = V.mes, hoje = today(), Y = +mk.slice(0, 4), M = +mk.slice(5), dm = new Date(Y, M, 0).getDate(), w0 = new Date(Y, M - 1, 1).getDay();
  const L = itensAgenda(mk).sort((a, b) => a.venc.localeCompare(b.venc)), porDia = {}; for (const x of L) (porDia[x.venc] = porDia[x.venc] || []).push(x);
  if (V.diaAg && mkey(V.diaAg) !== mk) V.diaAg = null;
  const pv = previsto(mk), rec = recorrentes(), F = (S.fixas || []).filter(f => (V.quem === 'all' || f.dono === V.quem || f.dono === 'casa') && !fxEncerrada(f));
  const cel = d => { const iso = P.iso(Y, M, d), I = porDia[iso] || [], cor = x => x.pago ? 'var(--tx3)' : x.tipo === 'receber' ? 'var(--grn)' : iso < hoje ? 'var(--red)' : 'var(--amb)';
    return `<button class="agd${iso === hoje ? ' hoje' : ''}${V.diaAg === iso ? ' sel' : ''}" data-agdia="${iso}" type="button"><span class="n">${d}</span><span class="pts">${I.slice(0, 3).map(x => `<i style="background:${cor(x)}"></i>`).join('')}</span></button>`; };
  const linha = x => { const icn = x.fatura ? `<span class="icl">${logoMini(x.fatura, 34)}</span>` : x.fixa ? (x.fixa.ic ? icBox(x.fixa.ic, x.fixa.cor || catInfo(x.fixa.tipo, x.fixa.cat).cor, 34) : catIc(x.fixa.tipo, x.fixa.cat, 34, x.fixa.sub)) : icBox('file-invoice', '#B26B00', 34);
    const st = x.pago ? `<span style="color:var(--grn)">${x.tipo === 'receber' ? 'entrou' : 'pago'}</span>` : x.venc < hoje ? '<span style="color:var(--red)">venceu</span>' : 'a pagar';
    const bola = x.pago ? `<span class="stb ok">${ti('check', 13)}</span>` : `<span class="stb${x.venc < hoje ? ' atr' : ''}"></span>`;
    return `<div class="linha"${x.fixa ? ` data-efixa="${x.fixa.id}" style="cursor:pointer"` : x.fatura ? ` data-cartaod="${x.fatura.id}" style="cursor:pointer"` : x.contrato ? ` data-abreemp="${x.contrato.id}" style="cursor:pointer"` : ''}>${icn}<div class="mid"><div class="t">${esc(x.nome)}${x.parc ? ` <span class="tiny">${esc(x.parc)}</span>` : ''}</div><div class="s">${esc(dlabel(x.venc))} · ${st}${x.fixa ? ' · fixa' : ''}</div></div><div class="v" style="color:var(--${x.tipo === 'receber' ? 'grn' : 'tx'})">${x.tipo === 'receber' ? '+ ' : ''}${esc(brl(x.valor))}</div>${bola}</div>`; };
  const sel = V.diaAg ? porDia[V.diaAg] || [] : L, pend = L.filter(x => !x.pago);
  const PJ = projecao(6), nomeM = m => MES[+m.slice(5) - 1] + (m.slice(0, 4) !== hoje.slice(0, 4) ? ' ' + m.slice(0, 4) : '');
  const vPJ = r => r.saldo != null ? r.saldo : r.entra - r.sai;
  const lin = (attr, ic, cor, t, res, dir) => `<div class="dvg"><div class="dvh" ${attr}>${icBox(ic, cor, 34)}<span class="t">${t}</span><span class="tiny" style="margin-left:auto;text-align:right">${res || ''}</span>${dir || ti('chevron-right', 16)}</div></div>`;
  let h = '';
  const RB = cardReemb(mk);
  if (pv) h += `<div class="hero"><div class="lbl">Previsto no fim do mês</div><div class="big">${esc(brl(pv.valor))}</div><div class="two"><div>Ainda vai entrar<b>${esc(brl(pv.entra))}</b></div><div style="text-align:right">Ainda vai sair<b>${esc(brl(pv.falta))}</b></div></div></div>`;
  h += RB;
  h += `<div class="row between" style="margin:16px 2px 8px"><h2 style="margin:0">${V.diaAg ? esc(dlabel(V.diaAg)) : 'Vencimentos'}</h2>${V.diaAg ? '<button class="linkbtn" data-agdia="">Ver o mês todo</button>' : `<button class="linkbtn" id="ct-cal">${ti('calendar', 15, 'style="vertical-align:-3px"')} ${V.calAb ? 'esconder calendário' : 'ver calendário'}</button>`}</div>`;
  if (V.calAb || V.diaAg) h += `<div class="card"><div class="agg">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span class="wd">${d}</span>`).join('')}${'<span></span>'.repeat(w0)}${Array.from({ length: dm }, (_, i) => cel(i + 1)).join('')}</div>
    <div class="row tiny" style="gap:12px;margin-top:8px;flex-wrap:wrap"><span><i class="ptl" style="background:var(--amb)"></i>a pagar</span><span><i class="ptl" style="background:var(--red)"></i>venceu</span><span><i class="ptl" style="background:var(--grn)"></i>a receber</span><span><i class="ptl" style="background:var(--tx3)"></i>pago</span>${pend.some(x => x.venc >= hoje) ? `<button class="linkbtn" data-agenda="${mk}" style="margin-left:auto">${ti('calendar-plus', 15, 'style="vertical-align:-3px"')} Pôr na agenda</button>` : ''}</div></div>`;
  h += `<div class="card" style="padding:6px 14px">${sel.length ? sel.map(linha).join('') : `<div class="small muted" style="padding:10px 0">${V.diaAg ? 'Nada vence neste dia.' : mk < mkey(hoje) ? 'Nenhuma conta fixa ou fatura neste mês.' : 'Nada cadastrado para vencer. Cadastre as contas fixas para elas aparecerem aqui.'}</div>`}</div>`;
  h += lin('id="ct-pj"', 'calendar-repeat', '#3F8A14', 'Próximos 6 meses', V.pjAb ? '' : PJ.slice(1, 3).map(r => esc(MESC[+r.m.slice(5) - 1]) + ' ' + esc(brl0(vPJ(r)))).join(' · '), ti(V.pjAb ? 'chevron-down' : 'chevron-right', 16));
  if (V.pjAb) h = h.slice(0, -6) + `<div class="dvc" style="padding-bottom:10px"><p class="tiny" style="margin:8px 0 4px">${PJ[0].saldo != null ? 'Quanto deve sobrar nas contas no fim de cada mês' : 'Quanto entra e sai em cada mês'}, com contas fixas, faturas (já com as parcelas) e parcelas de dívidas.</p>
    ${PJ.map(r => `<div class="pjl"><div class="row between"><b class="small">${esc(nomeM(r.m))}</b><b class="small" style="color:var(--${vPJ(r) < 0 ? 'red' : r.saldo != null ? 'tx' : 'grn'})">${vPJ(r) < 0 ? '− ' : r.saldo != null ? '' : '+ '}${esc(brl(Math.abs(vPJ(r))))}</b></div>
      <div class="tiny">Entra <span style="color:var(--grn)">${esc(brl0(r.entra))}</span>${r.est ? ' (estimado)' : ''} · Sai <span style="color:var(--red)">${esc(brl0(r.sai))}</span>${r.sai ? ` <span style="color:var(--tx3)">(${[r.fixas ? 'fixas ' + brl0(r.fixas) : '', r.fat ? 'faturas ' + brl0(r.fat) : '', r.parc ? 'dívidas ' + brl0(r.parc) : ''].filter(Boolean).map(esc).join(' · ')})</span>` : ''}</div></div>`).join('')}
    ${PJ.some(r => r.saldo != null && r.saldo < 0) ? `<div class="banner red" style="margin:10px 0 0">${ti('alert-triangle', 18)} <span>Em ${esc(nomeM(PJ.find(r => r.saldo < 0).m).toLowerCase())} o saldo fica negativo se nada mudar.</span></div>` : ''}
    <p class="tiny" style="margin:8px 0 0">${PJ[0].est ? 'Entradas estimadas pela média dos últimos meses. Cadastre o salário em Contas fixas para ficar exato. ' : ''}Gastos do dia a dia (mercado, posto) que não são fixos não entram na conta.</p></div></div>`;
  if (rec.length) h += lin('id="ct-sug"', 'sparkles', '#B26B00', `${rec.length} sugest${rec.length > 1 ? 'ões' : 'ão'} de contas fixas`, '');
  h += `<div class="dvg"><div class="dvh" data-tab="fixas">${icBox('repeat', '#6D5FD9', 34)}<span class="t">Contas fixas <span class="muted" style="font-weight:500">· ${F.length}</span></span><button class="btn sm pri" id="nova-fixa" style="margin-left:auto">${ti('plus', 15)} Fixa</button></div></div>`;
  $('#app').innerHTML = h;
  $('#nova-fixa').onclick = e => { e.stopPropagation(); editarFixa(null); };
  if ($('#ct-sug')) $('#ct-sug').onclick = () => { V.tab = 'fixas'; render(); const x = $('#fx-sug'); if (x) x.scrollIntoView({ block: 'start' }); };
  if ($('#ct-cal')) $('#ct-cal').onclick = () => { V.calAb = !V.calAb; render(); };
  $('#ct-pj').onclick = () => { V.pjAb = !V.pjAb; const y = window.scrollY; render(); window.scrollTo(0, y); };
}
document.addEventListener('click', e => { const d = e.target.closest('[data-agdia]'); if (!d || V.tab !== 'contas') return; V.diaAg = d.dataset.agdia && V.diaAg !== d.dataset.agdia ? d.dataset.agdia : null; const y = window.scrollY; render(); window.scrollTo(0, y); });
function rMetas() {
  const M = S.metas || [], T = totaisMes(V.mes), lim = Object.entries(S.orc || {}).filter(([, o]) => o > 0);
  const ENV = cardEnvelopes(V.mes), temEnv = !!envMes(V.mes);
  $('#app').innerHTML = `${navMes(false)}
  ${ENV ? `<div class="row between" style="margin:4px 2px 8px"><b>Envelopes${temEnv ? ' · ' + esc(MES[+V.mes.slice(5) - 1].toLowerCase()) : ''}</b></div>${ENV}` : ''}
  <div class="row between" style="margin:${ENV ? 16 : 4}px 2px 8px"><b>Guardar dinheiro</b><button class="btn sm pri" data-nmeta="guardar">${ti('plus', 15)} Nova meta</button></div>
  ${M.length ? M.map(m => { const g = progressoMeta(m); return `<div class="card" data-emeta="${m.id}" style="cursor:pointer"><div class="row" style="gap:11px">${icBox(m.ic || 'shield-check', '#6D5FD9', 38)}<div style="flex:1;min-width:0"><div class="row between"><b>${esc(m.nome)}</b><span class="tiny">${Math.round(g.pct)}%</span></div><div class="tiny">${esc(brl(g.tem))} de ${esc(brl(m.alvo))}${m.prazo ? ' · até ' + MESC[+m.prazo.slice(5) - 1] + '/' + m.prazo.slice(0, 4) : ''}${m.cofre && conta(m.cofre) ? ' · ' + esc(conta(m.cofre).nome) : ''}</div></div></div>
      <div class="prog"><i style="width:${Math.min(100, g.pct)}%;background:var(--vio)"></i></div><div class="tiny">${g.tem >= m.alvo ? 'Meta alcançada!' : g.porMes ? 'Guarde ' + esc(brl(g.porMes)) + ' por mês para chegar lá' : 'Use o Guardar do + para alimentar a meta'}</div>${metaRitmo(m, g)}</div>`; }).join('')
    : `<div class="card empty small">${ti('target', 30)}<br>Crie uma meta para guardar dinheiro, como uma reserva de emergência.<br>O app mostra quanto falta e quanto guardar por mês.</div>`}
  ${temEnv ? '' : `<div class="row between" style="margin:16px 2px 8px"><b>Limite de gasto por mês</b><button class="btn sm" data-nmeta="limite">${ti('plus', 15)} Novo limite</button></div>
  ${lim.length ? `<div class="card">${lim.map(([k, o]) => { const v = T.porCat[k] || 0, p = v / o * 100; return `<div class="linha" data-elim="${esc(k)}" style="cursor:pointer">${catIc('despesa', k, 34)}<div class="mid"><div class="row between"><span class="t">${esc(k)} até ${esc(brl0(o))}</span>${v > o ? '<span class="selo up">passou</span>' : `<span class="tiny">${Math.round(p)}%</span>`}</div><div class="tiny">Gasto ${esc(brl(v))} em ${esc(MES[+V.mes.slice(5) - 1].toLowerCase())}${(() => { const rt = ritmoMes(V.mes, v); return rt && v <= o ? ` · faltam ${rt.faltam} dias${rt.dia >= 5 && rt.proj > o ? ` · <span style="color:var(--amb)">no ritmo atual fecha em ${esc(brl0(rt.proj))}</span>` : ''}` : ''; })()}</div>
      <div class="prog"><i style="width:${Math.min(100, p)}%;background:${v > o ? 'var(--red)' : p > 80 ? 'var(--amb)' : 'var(--acc)'}"></i></div></div></div>`; }).join('')}</div>`
    : `<div class="card empty small">Defina um teto para uma categoria (ex.: Mercado até R$ 2.500). A barra enche no mês e avisa no Início quando passar.</div>`}`}`;
}
function editarMeta(m) {
  const novo = !m, b = m || { id: 'mt:' + uid(), nome: '', alvo: 0, prazo: '', cofre: '' };
  const cofres = S.contas.filter(c => c.tipo === 'invest');
  const s = sheet(`<h2>${novo ? 'Nova meta' : 'Editar meta'}</h2><label class="l">Nome</label><input class="f" id="mt-n" value="${esc(b.nome)}" placeholder="Reserva de emergência">
    <div class="grid2"><div><label class="l">Quanto quer juntar (R$)</label><input class="f" id="mt-a" inputmode="decimal" value="${b.alvo ? String(b.alvo).replace('.', ',') : ''}"></div><div><label class="l">Até (mês)</label><input class="f" id="mt-p" type="month" value="${b.prazo || ''}"></div></div>
    <label class="l">Onde o dinheiro fica</label><select class="f" id="mt-c"><option value="">Não está num cofrinho (informo à mão)</option>${cofres.map(c => `<option value="${c.id}" ${c.id === b.cofre ? 'selected' : ''}>${esc(c.nome)} · ${esc(pnome(c.dono))}</option>`).join('')}</select>
    <div id="mt-gw"><label class="l">Quanto já tem (R$)</label><input class="f" id="mt-g" inputmode="decimal" value="${b.guardado ? String(b.guardado).replace('.', ',') : ''}"></div>
    <div class="grid2" style="margin-top:16px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="mt-del">Excluir</button>'}<button class="btn pri" id="mt-ok">Salvar</button></div>`);
  const vis = () => s.querySelector('#mt-gw').style.display = s.querySelector('#mt-c').value ? 'none' : ''; s.querySelector('#mt-c').onchange = vis; vis();
  if (!novo) s.querySelector('#mt-del').onclick = () => confirma('Excluir esta meta?', () => { S.metas = S.metas.filter(x => x !== m); marcaApagado('metas', m.id); save(); s.remove(); render(); }, 'Excluir');
  s.querySelector('#mt-ok').onclick = () => { const nome = s.querySelector('#mt-n').value.trim(), alvo = P.money(s.querySelector('#mt-a').value);
    if (!nome || !(alvo > 0)) { toast('Preencha o nome e o valor'); return; }
    Object.assign(b, { nome, alvo, prazo: s.querySelector('#mt-p').value || '', cofre: s.querySelector('#mt-c').value || '', guardado: P.money(s.querySelector('#mt-g').value) || 0, upd: Date.now() });
    if (novo) (S.metas = S.metas || []).push(b); save(); s.remove(); render(); toast('Meta salva'); };
}
function editarLimite(k) {
  const cats = S.cats.despesa.map(c => c.nome).concat(Object.keys(CAT_CALC));
  const s = sheet(`<h2>${k ? 'Limite de ' + esc(k) : 'Novo limite de gasto'}</h2><label class="l">Categoria</label><select class="f" id="lm-c" ${k ? 'disabled' : ''}>${cats.map(c => `<option ${c === k ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <label class="l">Até quanto por mês (R$)</label><input class="f" id="lm-v" inputmode="decimal" value="${k && S.orc[k] ? String(S.orc[k]).replace('.', ',') : ''}">
    <div class="grid2" style="margin-top:16px">${k ? '<button class="btn danger" id="lm-del">Tirar limite</button>' : '<button class="btn" data-fechar>Cancelar</button>'}<button class="btn pri" id="lm-ok">Salvar</button></div>`);
  const grava = v => { const c = k || s.querySelector('#lm-c').value; S.orc = S.orc || {}; if (v > 0) S.orc[c] = v; else delete S.orc[c]; (S.orcUpd = S.orcUpd || {})[c] = Date.now(); save(); s.remove(); render(); };
  if (k) s.querySelector('#lm-del').onclick = () => grava(0);
  s.querySelector('#lm-ok').onclick = () => { const v = P.money(s.querySelector('#lm-v').value); if (!(v > 0)) { toast('Preencha o valor'); return; } grava(v); };
}
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nmeta]'); if (n) { n.dataset.nmeta === 'limite' ? editarLimite(null) : editarMeta(null); return; }
  const m = e.target.closest('[data-emeta]'); if (m) { editarMeta((S.metas || []).find(x => x.id === m.dataset.emeta)); return; }
  const l = e.target.closest('[data-elim]'); if (l) { editarLimite(l.dataset.elim); return; }
});
// ================= CONTAS FIXAS e SALDO PREVISTO =================
// ================= CONTAS FIXAS: frequência, início/fim/pausa, valor por mês, conferência com folga =================
const FREQ = { mensal: ['Todo mês', 1], bimestral: ['A cada 2 meses', 2], trimestral: ['A cada 3 meses', 3], semestral: ['A cada 6 meses', 6], anual: ['Uma vez por ano', 12], quinzenal: ['A cada 15 dias', 0], semanal: ['Toda semana', 0] };
const fxSemana = f => f.freq === 'semanal' || f.freq === 'quinzenal';
const ddias = (a, b) => -P.diffDias(a, b); // de a até b
let _fx = { tx: null, cand: new Map(), oc: new Map(), norm: new WeakMap() };
function fxCache() { if (_fx.tx !== S.tx || _fx.n !== S.tx.length || _fx.v !== (S._fxv || 0)) _fx = { tx: S.tx, n: S.tx.length, v: S._fxv || 0, cand: new Map(), oc: new Map(), norm: _fx.norm }; return _fx; }
const fxMexeu = () => { S._fxv = (S._fxv || 0) + 1; };
function txNorm(t) { const src = (t.nome || '') + ' ' + (t.desc || ''), c = _fx.norm.get(t); if (c && c.s === src) return c.n; const n = P.norm(src); _fx.norm.set(t, { s: src, n }); return n; }
// v70.11: a conta fixa pode ter mais de um nome no extrato, separados por vírgula (ex.: "Sanepar, Companhia de Saneamento")
const chavesFixa = f => String(f.chave || f.nome || '').split(/[,;]/).map(x => P.norm(x)).filter(x => x.length >= 3);
function fxCands(f) {
  const C = fxCache(), key = f.id + '|' + (f.chave || f.nome) + '|' + f.tipo; if (C.cand.has(key)) return C.cand.get(key);
  const K = chavesFixa(f), L = K.length ? live().filter(t => t.tipo === f.tipo && K.some(k => txNorm(t).includes(k))) : []; C.cand.set(key, L); return L;
}
// mês dentro do período (começa, termina num mês, pausa)
function fxAtiva(f, mk) {
  if (f.inicio && mk < f.inicio.slice(0, 7)) return false;
  if (f.fim && f.fim.tipo === 'mes' && f.fim.mes && mk > f.fim.mes) return false;
  if (f.pausa && f.pausa.de && mk >= f.pausa.de && (!f.pausa.volta || mk < f.pausa.volta)) return false;
  return true;
}
// datas de vencimento no mês (sem olhar pausa), já no dia útil quando pedido; cada uma com o número da vez
function fxDatas(f, mk) {
  const Y = +mk.slice(0, 4), M = +mk.slice(5), ult = new Date(Y, M, 0).getDate(), D = [];
  if (fxSemana(f)) {
    const passo = f.freq === 'semanal' ? 7 : 14, base = f.inicio && f.inicio.length === 10 ? f.inicio : P.iso(Y, M, Math.min(f.dia || 1, ult));
    let k = Math.max(0, Math.ceil(ddias(base, mk + '-01') / passo)), d = P.addDays(base, k * passo);
    while (d.slice(0, 7) === mk) { D.push({ d, n: k + 1 }); k++; d = P.addDays(d, passo); }
  } else {
    const per = (FREQ[f.freq] || FREQ.mensal)[1], anc = (f.inicio || '').slice(0, 7);
    let n = 0; if (anc) { const dm = difMeses(anc, mk); if (dm < 0 || dm % per) return []; n = dm / per + 1; } else if (per > 1) return [];
    D.push({ d: P.iso(Y, M, Math.min(f.dia || 1, ult)), n });
  }
  const vz = f.fim && f.fim.tipo === 'vezes' ? +f.fim.vezes || 0 : 0;
  return D.filter(x => !vz || !x.n || x.n <= vz).map(x => ({ d: f.diaUtil && !diaUtil(x.d) ? proxUtil(x.d) : x.d, n: x.n }));
}
const fxValorBase = (f, mk) => { const L = (f.valores || []).filter(x => x.desde <= mk).sort((a, b) => a.desde.localeCompare(b.desde)); return L.length ? L[L.length - 1].valor : f.valor || 0; };
// lançamento do extrato que paga esta vez: até 10 dias antes ou depois (3 na semanal, 6 na quinzenal), valor parecido, o mais perto
function fxCasa(f, venc, vp, usados, mk) {
  const jan = f.freq === 'semanal' ? 3 : f.freq === 'quinzenal' ? 6 : 10, mensal = !fxSemana(f);
  let viz = null, best = null, bs = 1e9;
  for (const t of fxCands(f)) {
    if (usados && usados.has(t.id)) continue;
    // lançamento com o vencimento informado ("conta com vencimento em"): paga só aquela vez, mesmo se pago com atraso
    if (t.vencRef) { if (Math.abs(ddias(t.vencRef, venc)) > 5) continue; const v = Math.abs(t.valor), sc = (vp > 0 ? Math.abs(v - vp) / vp : 0) - 5; if (sc < bs) { bs = sc; best = t; } continue; }
    const d = Math.abs(ddias(venc, t.data)), fora = d > jan;
    if (fora) { if (!mensal || mkey(t.data) !== mk) continue;
      if (!viz) { viz = []; const per = (FREQ[f.freq] || FREQ.mensal)[1]; for (const m of [addMonth(mk, -per), addMonth(mk, per)]) if (fxAtiva(f, m)) for (const x of fxDatas(f, m)) viz.push(x.d); }
      if (viz.some(v => Math.abs(ddias(v, t.data)) <= jan)) continue; }
    const v = Math.abs(t.valor), dv = vp > 0 ? Math.abs(v - vp) / vp : 0;
    if (!f.variavel && vp > 0 && dv > 0.5) continue;
    const sc = dv + d / 30 + (fora ? 1 : 0); if (sc < bs) { bs = sc; best = t; }
  }
  return best;
}
// previsão do valor: o valor cadastrado (ou o que vale a partir daquele mês); na que varia, a média dos últimos 3 pagamentos
function fxPrevisto(f, mk) {
  const base = fxValorBase(f, mk); if (!f.variavel) return base;
  const C = fxCache(), key = 'p|' + f.id + '|' + mk; if (C.oc.has(key)) return C.oc.get(key);
  const vals = []; for (let i = 1; i <= 18 && vals.length < 3; i++) { const m = addMonth(mk, -i); if (!fxAtiva(f, m)) continue; for (const x of fxDatas(f, m).reverse()) { const t = fxCasa(f, x.d, 0, null, m); if (t) vals.push(Math.abs(t.valor)); if (vals.length >= 3) break; } }
  const r = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 100) / 100 : base; C.oc.set(key, r); return r;
}
// as vezes que a conta vence no mês: { venc, valor previsto, pg (lançamento ou marcado à mão), k (chave para marcar como paga), aprox }
function ocFixa(f, mk) {
  const C = fxCache(), key = f.id + '|' + mk + '|' + (f.upd || 0); if (C.oc.has(key)) return C.oc.get(key);
  const out = [];
  if (fxAtiva(f, mk)) { const D = fxDatas(f, mk), usados = new Set(), vp = fxPrevisto(f, mk), P0 = f.pagos || {};
    for (const x of D) { let pg = null;
      if (P0[x.d] || (D.length === 1 && P0[mk])) pg = { manual: true, data: x.d };
      else { const t = fxCasa(f, x.d, vp, usados, mk); if (t) { usados.add(t.id); pg = t; } }
      out.push({ venc: x.d, valor: vp, pg, k: x.d, n: x.n, aprox: !!f.variavel }); } }
  C.oc.set(key, out); return out;
}
// conta fixa que o lançamento paga: { f, venc, valor } (venc vazio quando só bate o nome)
function fixaPorNome(nome, tipo) { const N = P.norm(nome || ''); if (!N) return null; return (S.fixas || []).find(f => (f.tipo || 'despesa') === (tipo || 'despesa') && chavesFixa(f).some(k => N.includes(k))) || null; }
function fixaDoTx(t) {
  if (!t || !t.data) return null;
  for (const f of S.fixas || []) { if (!fxCands(f).includes(t)) continue;
    for (const d of [0, -1, 1, -2]) { const m = addMonth(mkey(t.data), d); for (const o of ocFixa(f, m)) if (o.pg === t) return { f, venc: o.venc, valor: o.valor }; }
    return { f, venc: '', valor: fxValorBase(f, mkey(t.data)) }; }
  const f = fixaPorNome(t.nome || t.desc, t.tipo); return f ? { f, venc: '', valor: fxValorBase(f, mkey(t.data)) } : null;
}
// juros pelo atraso: o que passou do valor da conta (null = não dá para saber, conta que varia)
function jurosAtraso(valor, data, venc, f) {
  if (!venc || !data || data <= venc || !f || f.variavel) return null;
  const vp = fxValorBase(f, mkey(venc)); if (!vp) return null;
  const j = Math.round((Math.abs(valor) - vp) * 100) / 100; return j > 0.009 ? j : 0;
}
// próxima vez que vence a partir de um mês (para "não vence neste mês")
function fxProxima(f, mk) { for (let i = 0; i < 25; i++) { const m = addMonth(mk, i); const o = ocFixa(f, m); if (o.length) return o[0].venc; } return null; }
const fxEncerrada = f => !fxProxima(f, mkey(today())) && !(f.pausa && f.pausa.de);
const fxCartao = f => { const c = f.pagaEm && conta(f.pagaEm); return f.tipo !== 'receita' && ehCart(c) ? c : null; };
function fixaPaga(f, mk) { const o = ocFixa(f, mk).find(x => x.pg); return o ? o.pg : null; }
function fxRotulo(f) {
  const fr = f.freq || 'mensal';
  if (fxSemana(f)) { const b = f.inicio && f.inicio.length === 10 ? f.inicio : null; return (fr === 'semanal' ? 'toda semana' : 'a cada 15 dias') + (b ? ' (' + ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(b + 'T12:00:00Z').getUTCDay()] + ')' : ''); }
  if (fr === 'anual') return 'todo ano · ' + String(f.dia || 1).padStart(2, '0') + '/' + MESC[+(f.inicio || '0000-01').slice(5, 7) - 1];
  return (fr === 'mensal' ? '' : FREQ[fr][0].toLowerCase() + ' · ') + 'dia ' + (f.dia || 1);
}
const difMeses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));
// faturas que vencem no mês, por cartão (com o quanto ainda está em aberto)
function faturasDoMes(mk) {
  const hoje = today(), G = new Map();
  for (const t of live()) {
    const c = conta(t.conta); if (!ehCart(c) || !naFatura(t) || mesDe(t) !== mk || (V.quem !== 'all' && c.dono !== V.quem)) continue;
    const g = G.get(c.id) || { c, total: 0, aberto: 0, venc: vuT(t) || t.data }; G.set(c.id, g);
    g.total -= t.valor; if (!t.pagoEm && (t.aberto || (t.venc && vuT(t) >= hoje))) g.aberto -= t.valor; if (t.venc && vuT(t) < g.venc) g.venc = vuT(t);
  }
  return [...G.values()].filter(g => Math.abs(g.total) > 0.004).sort((a, b) => b.total - a.total);
}
// o que ainda falta pagar e receber no mês (fixas pendentes e parcelas de dívidas); só no mês atual e nos próximos
function pendentes(mk) {
  const hojeMk = mkey(today()), out = { pagar: [], receber: [] }; if (mk < hojeMk) return out;
  const Y = +mk.slice(0, 4), M = +mk.slice(5), dia = d => P.iso(Y, M, Math.min(d || 1, new Date(Y, M, 0).getDate()));
  for (const f of (S.fixas || []).filter(f => V.quem === 'all' || f.dono === V.quem || f.dono === 'casa')) {
    const cart = fxCartao(f);
    if (cart) { // paga no cartão: o dinheiro sai na fatura do mês seguinte; entra aqui o que ainda não foi cobrado no mês anterior
      const mv = addMonth(mk, -1), Y2 = +mk.slice(0, 4), M2 = +mk.slice(5), vf = P.iso(Y2, M2, Math.min(cart.venc || 10, new Date(Y2, M2, 0).getDate()));
      for (const o of ocFixa(f, mv)) if (!o.pg) out.pagar.push({ nome: f.nome, valor: Math.abs(o.valor || 0), venc: vf, fixa: f, oc: o.k, aprox: o.aprox, cartao: cart });
      continue; }
    for (const o of ocFixa(f, mk)) if (!o.pg) (f.tipo === 'receita' ? out.receber : out.pagar).push({ nome: f.nome, valor: Math.abs(o.valor || 0), venc: o.venc, fixa: f, oc: o.k, aprox: o.aprox });
  }
  for (const c of S.contratos || []) {
    if (c.tipo === 'fgts' || (V.quem !== 'all' && c.dono !== V.quem)) continue;
    if (c.parcelas && c.parcelas.length) { for (const p of c.parcelas) if (!p.pago && p.venc && mkey(p.venc) === mk) out.pagar.push({ nome: c.nome, valor: p.valor, venc: p.venc, contrato: c, parc: p.n + '/' + c.parcelas.length }); continue; }
    if (!c.parcela || !c.dia || (c.pagas || 0) >= (c.total || 0) || (c.pagosMan || {})[mk]) continue;
    const pagoAgora = live().some(t => t.contrato === c.id && mkey(t.data) === hojeMk);
    if (mk === hojeMk && pagoAgora) continue;
    const n = difMeses(hojeMk, mk) + (pagoAgora ? 0 : 1); // quantas parcelas até este mês
    if ((c.pagas || 0) + n > c.total) continue;
    out.pagar.push({ nome: c.nome, valor: c.parcela, venc: vu(dia(c.dia)), contrato: c, parc: ((c.pagas || 0) + n) + '/' + c.total });
  }
  out.pagar.sort((a, b) => a.venc.localeCompare(b.venc)); out.receber.sort((a, b) => a.venc.localeCompare(b.venc));
  return out;
}
const soma = (L, k = 'valor') => L.reduce((a, x) => a + (x[k] || 0), 0);
// v68.3: saldo previsto dia a dia (contas correntes) nas próximas semanas, para avisar antes de o saldo ficar negativo ou abaixo do mínimo
const saldoMin = () => { try { return Math.max(0, +localStorage.getItem('gema-saldomin') || 0); } catch (e) { return 0; } };
const addDiasIso = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), x = new Date(y, m - 1, d + n); return P.iso(x.getFullYear(), x.getMonth() + 1, x.getDate()); };
function saldoDiario(dias = 35) {
  const hoje = today(), hojeMk = mkey(hoje), fim = addDiasIso(hoje, dias);
  const cs = S.contas.filter(c => !c.arquivada && c.tipo === 'conta' && !c.foraTotal && (V.quem === 'all' || c.dono === V.quem) && inicioDados(c) && inicioDados(c) <= hoje);
  if (!cs.length) return null;
  let s0 = 0; for (const c of cs) s0 += saldoEm(c, hoje);
  const ev = []; // { d, v, nome }
  for (let m = hojeMk; m <= mkey(fim); m = addMonth(m, 1)) {
    const pd = pendentes(m);
    for (const x of pd.receber) if (x.venc >= hoje) ev.push({ d: x.venc, v: x.valor, nome: x.nome });
    for (const x of pd.pagar) ev.push({ d: x.venc < hoje ? hoje : x.venc, v: -x.valor, nome: x.nome });
    for (const g of faturasDoMes(m)) if (g.aberto > 0.004) ev.push({ d: (g.venc || hoje) < hoje ? hoje : g.venc, v: -g.aberto, nome: 'Fatura ' + g.c.nome });
  }
  ev.sort((a, b) => a.d.localeCompare(b.d));
  const lim = saldoMin(), D = []; let s = s0, i = 0;
  for (let d = hoje; d <= fim; d = addDiasIso(d, 1)) {
    const hoje_ = []; while (i < ev.length && ev[i].d <= d) { s += ev[i].v; if (ev[i].d === d || d === hoje) hoje_.push(ev[i]); i++; }
    D.push({ d, s: r2(s), ev: hoje_ });
  }
  const baixos = D.filter(x => x.s < lim), pior = D.reduce((a, x) => x.s < a.s ? x : a, D[0]);
  return { s0: r2(s0), D, lim, baixo: baixos[0] || null, baixos, pior };
}
// previsto do mês: receitas, despesas, resultado e saldo das contas no fim do mês
function saldoDiaSheet() {
  const sd = saldoDiario(); if (!sd) { toast('Sem contas correntes com saldo para prever'); return; }
  const nomeDia = d => { const [y, m, dd] = d.split('-').map(Number); return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(y, m - 1, dd).getDay()] + ', ' + dshort(d); };
  const L = sd.baixos.length ? sd.baixos : [sd.pior];
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><h2 style="margin:0">Saldo previsto dia a dia</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 8px">Parte do saldo de hoje nas contas correntes (${esc(brl(sd.s0))}) e aplica, nas datas, o que está previsto: contas fixas, parcelas de dívidas e faturas em aberto. Só vale para o que está cadastrado.</p>
    ${sd.baixo ? '' : `<div class="banner acc">Nenhum dia ${sd.lim ? 'abaixo de ' + esc(brl(sd.lim)) : 'com saldo negativo'} nas próximas 5 semanas. O pior dia é ${esc(nomeDia(sd.pior.d))}: ${esc(brl(sd.pior.s))}.</div>`}
    <div class="menu" style="margin-top:6px">${L.slice(0, 12).map(x => `<div class="linha" style="align-items:flex-start"><div class="mid"><b class="small">${esc(nomeDia(x.d))}</b>${x.ev.map(e => `<div class="tiny">${esc(e.nome)} ${e.v < 0 ? '−' : '+'}${esc(brl(Math.abs(e.v)))}</div>`).join('')}</div><b style="color:${x.s < 0 ? 'var(--red)' : 'var(--amb)'}">${esc(brl(x.s))}</b></div>`).join('')}</div>
    ${sd.baixos.length > 12 ? `<div class="tiny" style="margin:6px 2px">Mais ${sd.baixos.length - 12} dia(s) abaixo do limite.</div>` : ''}
    <label class="l">Avisar quando o saldo previsto ficar abaixo de (R$)</label><input class="f" id="sdm" inputmode="decimal" value="${sd.lim ? String(sd.lim).replace('.', ',') : ''}" placeholder="0 = só avisar se ficar negativo">
    <div class="tiny" style="margin-top:4px">Fica guardado neste aparelho.</div>
    <div class="grid2" style="margin-top:12px"><button class="btn" data-fechar>Fechar</button><button class="btn pri" id="sdm-ok">Salvar limite</button></div>`);
  s.querySelector('#sdm-ok').onclick = () => { const v = Math.max(0, parseFloat(String(s.querySelector('#sdm').value).replace(/\./g, '').replace(',', '.')) || 0); try { localStorage.setItem('gema-saldomin', String(v)); } catch (e) {} s.remove(); render(); toast(v ? 'Aviso abaixo de ' + brl(v) : 'Aviso só se ficar negativo'); };
}
function previsao(mk) {
  const hojeMk = mkey(today()); if (mk < hojeMk) return null;
  const T = totaisMes(mk), pd = pendentes(mk);
  const rec = T.ent + soma(pd.receber), desp = T.desp + soma(pd.pagar);
  let contas = totalContas(mk);
  if (contas != null) for (let m = hojeMk; m <= mk; m = addMonth(m, 1)) { const p = m === mk ? pd : pendentes(m); contas += soma(p.receber) - soma(p.pagar) - soma(faturasDoMes(m), 'aberto'); }
  return { rec, desp, res: rec - desp, contas, entra: soma(pd.receber), falta: soma(pd.pagar), pd };
}
function previsto(mk) {
  const p = previsao(mk); if (!p || (!p.entra && !p.falta)) return null;
  return { valor: p.contas != null ? p.contas : p.res, entra: p.entra, falta: p.falta };
}
function recorrentes() {
  // mesma descrição, mesmo valor (até 10% de diferença), 2 ou mais meses seguidos, no máximo 2 vezes por mês
  const hoje = today();
  const ult = live().reduce((m, t) => t.data > m && t.data <= hoje ? t.data : m, ''); if (!ult) return [];
  const desde = mkey(addMeses(ult, -5)), g = new Map();
  for (const t of live()) {
    if (t.tipo !== 'despesa' || t.valor >= 0 || t.parc || t.data > hoje || mkey(t.data) < desde || !filtraQuem(t)) continue;
    const k = P.norm(t.nome || t.desc).replace(/\d+\/\d+$/, '').trim(); if (k.length < 3) continue;
    if (!g.has(k)) g.set(k, []); g.get(k).push(t);
  }
  const fixasK = (S.fixas || []).flatMap(chavesFixa), ign = new Set(S.recIgn || []);
  const out = [];
  for (const [k, L] of g) {
    const porMes = {}; for (const t of L) (porMes[mkey(t.data)] = porMes[mkey(t.data)] || []).push(t);
    if (Object.values(porMes).some(x => x.length > 2)) continue;
    const ms = Object.keys(porMes).sort(); if (ms.length < 2) continue;
    let seq = 1, best = 1; for (let i = 1; i < ms.length; i++) { seq = addMonth(ms[i - 1], 1) === ms[i] ? seq + 1 : 1; best = Math.max(best, seq); }
    if (best < 2 || ms[ms.length - 1] < addMonth(mkey(ult), -1)) continue;
    const vals = L.map(t => -t.valor).sort((a, b) => a - b), med = vals[Math.floor(vals.length / 2)];
    if (vals.some(v => Math.abs(v - med) > med * 0.1 + 0.01)) continue;
    if (fixasK.some(f => f && (k.includes(f) || f.includes(k))) || ign.has(k)) continue;
    const ex = L[L.length - 1];
    out.push({ chave: k, nome: ex.nome || ex.desc, valor: med, meses: best, cat: ex.cat, sub: ex.sub, conta: (conta(ex.conta) || {}).nome || '', dono: (conta(ex.conta) || {}).dono, dia: +ex.data.slice(8, 10) });
  }
  return out.sort((a, b) => b.valor - a.valor);
}
function rFixas() {
  const mk = V.mes, F0 = (S.fixas || []).filter(f => V.quem === 'all' || f.dono === V.quem || f.dono === 'casa').sort((a, b) => (a.dia || 0) - (b.dia || 0));
  const ENC = F0.filter(fxEncerrada), F = F0.filter(f => !ENC.includes(f));
  const pv = previsto(mk), rec = recorrentes();
  let h = `<div class="row" style="gap:10px;margin-bottom:12px"><button class="voltar" data-tab="resumo" aria-label="Voltar">${ti('chevron-left')}</button><div style="flex:1"><div class="tiny" style="font-weight:600">CONTAS FIXAS</div><h1>${esc(mlabel(mk))}</h1></div><div class="row" style="gap:6px"><button class="iconbtn" data-mes="-1" aria-label="Mês anterior">${ti('chevron-left')}</button><button class="iconbtn" data-mes="1" aria-label="Próximo mês">${ti('chevron-right')}</button></div></div>
  <p class="small muted" style="margin-top:-4px">O que se repete: todo mês, a cada alguns meses, todo ano ou toda semana. O app confere sozinho se já caiu no extrato (até 10 dias antes ou depois do vencimento) e calcula com quanto vocês fecham o mês.</p>`;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">Contas fixas</h2><button class="btn sm pri" id="nova-fixa">${ti('plus', 16)} Adicionar</button></div>`;
  if (!F.length) h += `<div class="empty small">Cadastre o que se repete: salário, água, luz, internet, financiamento, parcela do vendedor…</div>`;
  else h += `<div class="list" style="margin-top:6px">${F.map(f => itemFixa(f, mk)).join('')}</div>`;
  h += `</div>`;
  if (ENC.length) h += `<details class="card"><summary class="row between" style="cursor:pointer;list-style:none"><h2 style="margin:0">Encerradas</h2><span class="tiny">${ENC.length} ${ti('chevron-down', 14, 'style="vertical-align:-2px"')}</span></summary><div class="list" style="margin-top:6px">${ENC.map(f => itemFixa(f, mk, true)).join('')}</div></details>`;
  if (rec.length) h += `<div class="card" id="fx-sug"><h2>Sugestões</h2><p class="small muted" style="margin-top:-4px">Cobranças que apareceram em meses seguidos com o mesmo valor. Toque para virar conta fixa, ou no ${ti('x', 12, 'style="vertical-align:-2px"')} para não perguntar mais.</p><div class="list">${rec.map(r => `<div class="it" data-virafixa="${esc(r.chave)}">${catIc('despesa', r.cat, 36)}<div class="mid"><div class="t">${esc(r.nome)}</div><div class="s">${r.meses} meses seguidos · ${esc(r.conta)}</div></div><div class="val">${esc(brl(r.valor))}</div><button class="iconbtn" data-recign="${esc(r.chave)}" aria-label="Não perguntar mais" style="width:28px;height:28px;box-shadow:none;background:none;color:var(--tx3)">${ti('x', 15)}</button></div>`).join('')}</div></div>`;
  $('#app').innerHTML = h;
  $('#nova-fixa').onclick = () => editarFixa(null);
}
function itemFixa(f, mk, enc) {
  const O = ocFixa(f, mk), pagas = O.filter(o => o.pg), pausada = f.pausa && f.pausa.de && mk >= f.pausa.de && (!f.pausa.volta || mk < f.pausa.volta);
  let st;
  if (enc) { const ult = (() => { for (let i = 0; i < 60; i++) { const m = addMonth(mkey(today()), -i); const o = ocFixa(f, m); if (o.length) return o[o.length - 1].venc; } return null; })(); st = `<span class="tiny">encerrada${ult ? ' · última em ' + dshort(ult) : ''}</span>`; }
  else if (pausada) st = `<span class="tag amb">pausada${f.pausa.volta ? ' até ' + MESC[+f.pausa.volta.slice(5) - 1] + '/' + f.pausa.volta.slice(2, 4) : ''}</span>`;
  else if (!O.length) { const px = fxProxima(f, mk); st = `<span class="tiny">não vence neste mês${px ? ' · próxima ' + dshort(px) : ''}</span>`; }
  else if (pagas.length === O.length) st = `<span class="ok">${ti('check', 13, 'style="vertical-align:-2px"')} ${f.tipo === 'receita' ? 'entrou' : 'paga'}${O.length > 1 ? ` (${O.length}x)` : pagas[0].pg.data ? ' em ' + dshort(pagas[0].pg.data) : ''}</span>`;
  else st = `<span class="pend">${O.length > 1 ? `${pagas.length} de ${O.length} pagas` : 'pendente'}</span>`;
  const fim = f.fim && f.fim.tipo === 'vezes' && O[0] && O[0].n ? ` · ${O[0].n}/${f.fim.vezes}` : f.fim && f.fim.tipo === 'mes' && !enc ? ` · até ${MESC[+f.fim.mes.slice(5) - 1]}/${f.fim.mes.slice(2, 4)}` : '';
  const tot = O.length ? O.reduce((a, o) => a + (o.pg && o.pg.valor ? Math.abs(o.pg.valor) : o.valor), 0) : fxPrevisto(f, mk), aprox = f.variavel && O.some(o => !o.pg);
  const pe = f.pagaEm && conta(f.pagaEm), via = pe ? (ehCart(pe) ? ' · no ' + esc(pe.nome) : ' · débito no ' + esc(pe.nome)) : '';
  return `<div class="it" data-efixa="${f.id}"${enc ? ' style="opacity:.7"' : ''}>${f.ic ? icBox(f.ic, f.cor || catInfo(f.tipo, f.cat).cor, 36) : catIc(f.tipo, f.cat, 36, f.sub)}<div class="mid"><div class="t">${esc(f.nome)}</div><div class="s" style="white-space:normal;line-height:1.5">${donoTag(f.dono)} ${esc(fxRotulo(f))}${fim}${via} · ${st}</div></div><div class="val ${f.tipo === 'receita' ? 'pos' : ''}">${aprox ? '≈ ' : ''}${esc(brl(tot))}</div></div>`;
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-efixa]'); if (f) { const x = (S.fixas || []).find(y => y.id === f.dataset.efixa); if (x) historicoFixa(x); }
  const r = e.target.closest('[data-virafixa]'); if (r) { const x = recorrentes().find(y => y.chave === r.dataset.virafixa); if (x) editarFixa(null, { nome: x.nome, chave: x.chave, valor: x.valor, dia: x.dia, tipo: 'despesa', cat: x.cat, sub: x.sub, dono: x.dono || S.eu }); }
});
const ignoraRec = k => { S.recIgn = [...new Set([...(S.recIgn || []), k])]; S.recIgnUpd = Date.now(); save(false); };
document.addEventListener('click', e => { const b = e.target.closest('[data-recign]'); if (!b) return; e.stopPropagation(); e.preventDefault(); const k = b.dataset.recign; ignoraRec(k); const y = window.scrollY; render(); window.scrollTo(0, y);
  toastDesfazer('Não vai mais sugerir essa cobrança', () => { S.recIgn = (S.recIgn || []).filter(x => x !== k); S.recIgnUpd = Date.now(); save(false); render(); }); }, true);
// histórico de uma conta fixa: o que foi pago mês a mês, total do ano, média, comparação com o ano passado, meses sem pagamento
function dadosHistFixa(f, ate) {
  const M = []; for (let i = 11; i >= 0; i--) { const m = addMonth(ate, -i), O = ocFixa(f, m); M.push({ m, tem: O.length > 0, pago: O.reduce((a, o) => a + (o.pg ? Math.abs(o.pg.valor || o.valor) : 0), 0), falta: O.filter(o => !o.pg && o.venc < today()).length, man: O.some(o => o.pg && o.pg.manual) }); }
  const ano = ate.slice(0, 4), somaAno = a => { let t = 0, n = 0; for (let i = 1; i <= 12; i++) { const m = a + '-' + String(i).padStart(2, '0'); if (m > ate.replace(ano, a)) break; for (const o of ocFixa(f, m)) if (o.pg) { t += Math.abs(o.pg.valor || o.valor); n++; } } return { t, n }; };
  const A = somaAno(ano), B = somaAno(String(+ano - 1));
  return { M, total: A.t, media: A.n ? A.t / A.n : 0, n: A.n, antes: B.n ? B.t / B.n : 0, faltou: M.filter(x => x.falta) };
}
function historicoFixa(f) {
  const ate = mkey(today()) < V.mes ? mkey(today()) : V.mes, H = dadosHistFixa(f, ate), mx = Math.max(1, ...H.M.map(x => x.pago)), rec = f.tipo === 'receita';
  const var_ = H.antes && H.media ? (H.media - H.antes) / H.antes * 100 : null;
  const s = sheet(`<div class="row between"><div class="row" style="gap:10px">${f.ic ? icBox(f.ic, f.cor || catInfo(f.tipo, f.cat).cor, 40) : catIc(f.tipo, f.cat, 40, f.sub)}<div><h2 style="margin:0">${esc(f.nome)}</h2><div class="tiny">${esc(fxRotulo(f))}${f.variavel ? ' · valor varia' : ''}</div></div></div><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="hbars" style="margin-top:14px">${H.M.map(x => `<div class="hb${x.m === ate ? ' cur' : ''}" title="${esc(mlabel(x.m))}"><div class="hv">${x.pago ? (PRIV && !SEM_MASCARA ? '•' : x.pago >= 10000 ? Math.round(x.pago / 1000) + 'k' : Math.round(x.pago)) : x.falta ? '!' : ''}</div><div class="hbar" style="height:${x.pago ? Math.max(4, x.pago / mx * 90) : x.tem ? 3 : 0}px;${x.falta ? 'background:var(--red)' : x.man ? 'opacity:.55' : ''}"></div><div class="hm">${MESC[+x.m.slice(5) - 1]}</div></div>`).join('')}</div>
    <div class="grid2" style="margin-top:12px;gap:8px">
      <div class="card" style="margin:0;padding:10px 12px"><div class="tiny">${rec ? 'Recebido' : 'Pago'} em ${ate.slice(0, 4)}</div><b>${esc(brl(H.total))}</b><div class="tiny">${H.n} ${H.n === 1 ? 'vez' : 'vezes'}</div></div>
      <div class="card" style="margin:0;padding:10px 12px"><div class="tiny">Média por vez</div><b>${esc(brl(H.media))}</b><div class="tiny">${var_ == null ? 'sem dados do ano passado' : `${var_ >= 0 ? '+' : '−'}${Math.abs(var_).toFixed(0)}% vs ${+ate.slice(0, 4) - 1}`}</div></div></div>
    ${H.faltou.length ? `<div class="aviso red" style="margin-top:10px">${ti('alert-triangle', 18)}<span class="tx">Sem pagamento em ${H.faltou.map(x => MESC[+x.m.slice(5) - 1]).join(', ')}</span></div>` : ''}
    ${H.M.some(x => x.man) ? '<div class="tiny" style="margin-top:8px">Barras claras: marcado como pago à mão (sem o lançamento do extrato).</div>' : ''}
    <button class="btn full pri" id="hf-ed" style="margin-top:14px">${ti('pencil', 16)} Editar conta fixa</button>`);
  s.querySelector('#hf-ed').onclick = () => { s.remove(); editarFixa(f); };
}
const tgRow = (id, on, txt, sub) => `<div class="row" style="gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);margin:8px 0 0"><span style="flex:1"><span class="small">${txt}</span>${sub ? `<div class="tiny">${sub}</div>` : ''}</span><button class="tg ${on ? 'on' : ''}" data-tg="${id}" type="button" aria-label="${esc(txt)}"></button></div>`;
function editarFixa(f, sug) {
  const novo = !f; const b = f || Object.assign({ id: 'fx:' + uid(), nome: '', tipo: 'despesa', cat: '', sub: '', valor: 0, dia: 10, dono: S.eu, chave: '' }, sug || {});
  const s = sheet(`<div class="row between"><h2 style="margin:0">${novo ? 'Nova conta fixa' : 'Editar conta fixa'}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
  <div class="row" style="gap:12px;margin-top:12px"><span id="fx-prev"></span><div><button class="btn sm" id="fx-ic">${ti('palette', 16)} Escolher ícone</button> <button class="btn sm" id="fx-icx" style="display:none">Usar o da categoria</button></div></div>
  <label class="l">Nome</label><input class="f" id="fx-nome" value="${esc(b.nome)}" placeholder="Luz (Copel)">
  <label class="l">Entrada ou saída?</label><div class="seg" id="fx-tipo"><button class="${b.tipo !== 'receita' ? 'on' : ''}" data-v="despesa">Sai dinheiro</button><button class="${b.tipo === 'receita' ? 'on' : ''}" data-v="receita">Entra dinheiro</button></div>
  <label class="l">Repete</label><select class="f" id="fx-freq">${Object.entries(FREQ).map(([k, [n]]) => `<option value="${k}" ${k === (b.freq || 'mensal') ? 'selected' : ''}>${n}</option>`).join('')}</select>
  <div class="grid2"><div><label class="l">${b.variavel ? 'Valor de referência' : 'Valor'} (R$)</label><input class="f" id="fx-val" inputmode="decimal" value="${b.valor ? String(fxValorBase(b, V.mes).toFixed(2)).replace('.', ',') : ''}" placeholder="0,00"></div><div id="fx-dia-w"><label class="l">Dia do mês</label><input class="f" id="fx-dia" inputmode="numeric" value="${b.dia || ''}"></div></div>
  ${tgRow('fx-var', b.variavel, 'O valor muda todo mês (luz, água)', 'A previsão usa a média dos últimos 3 pagamentos')}
  <div class="grid2"><div><label class="l" id="fx-ini-l">Começa em</label><input class="f" id="fx-ini" type="month" value="${(b.inicio || '').slice(0, 7)}"><input class="f" id="fx-inid" type="date" value="${b.inicio && b.inicio.length === 10 ? b.inicio : today()}" style="display:none"></div>
    <div><label class="l">Termina</label><select class="f" id="fx-fimt"><option value="nunca">Nunca</option><option value="mes" ${b.fim && b.fim.tipo === 'mes' ? 'selected' : ''}>Em um mês</option><option value="vezes" ${b.fim && b.fim.tipo === 'vezes' ? 'selected' : ''}>Depois de N vezes</option></select></div></div>
  <div id="fx-fimm-w" style="display:none"><label class="l">Última vez em</label><input class="f" id="fx-fimm" type="month" value="${b.fim && b.fim.mes || ''}"></div>
  <div id="fx-fimv-w" style="display:none"><label class="l">Quantas vezes no total</label><input class="f" id="fx-fimv" inputmode="numeric" value="${b.fim && b.fim.vezes || ''}" placeholder="12"></div>
  ${tgRow('fx-util', b.diaUtil, 'Se cair no fim de semana ou feriado, vence no próximo dia útil')}
  ${!novo ? `<div class="row between" style="gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);margin:8px 0 0"><span class="small" id="fx-pausa-t">${b.pausa && b.pausa.de ? `Pausada${b.pausa.volta ? ' até ' + MES[+b.pausa.volta.slice(5) - 1].toLowerCase() + ' de ' + b.pausa.volta.slice(0, 4) : ''}` : 'Não vai ter por uns meses?'}</span><button class="btn sm" id="fx-pausa" type="button">${b.pausa && b.pausa.de ? 'Retomar' : 'Pausar'}</button></div>
    <div id="fx-pausa-w" style="display:none"><label class="l">Volta em</label><input class="f" id="fx-volta" type="month" value="${addMonth(mkey(today()), 2)}"></div>` : ''}
  <label class="l">Classificação</label><select class="f" id="fx-class">${opcoesClass(`${b.tipo}|${b.cat || ''}|${b.sub || ''}`)}</select>
  <label class="l">De quem</label><select class="f" id="fx-dono">${[...S.pessoas.map(p => [p.id, p.nome]), ['casa', 'Casa (os dois)']].map(([k, n]) => `<option value="${k}" ${k === b.dono ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
  <label class="l">Como é paga</label><select class="f" id="fx-paga"><option value="">Boleto, Pix ou não sei</option>${S.contas.filter(c => !c.arquivada && (CONTA_TR.includes(c.tipo) || ehCart(c))).map(c => `<option value="${c.id}" ${c.id === b.pagaEm ? 'selected' : ''}>${ehCart(c) ? 'No ' : 'Débito automático no '}${esc(c.nome)}${S.pessoas.length > 1 ? ' (' + esc(pnome(c.dono)) + ')' : ''}</option>`).join('')}</select>
  <div class="tiny" style="margin-top:4px">No cartão, a conta vem na fatura do mês seguinte e não é contada duas vezes.</div>
  <label class="l">Texto que aparece no extrato</label><input class="f" id="fx-chave" value="${esc(b.chave)}" placeholder="ex.: Copel, Copel Distribuição"><p class="tiny" style="margin:4px 2px 0">Mais de um nome? Separe por vírgula.</p>
  <div class="tiny" style="margin-top:4px">Serve para o app saber que a conta já foi paga. Em branco, usa o nome.</div>
  <div class="grid2" style="margin-top:18px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="fx-del">Excluir</button>'}<button class="btn pri" id="fx-ok">Salvar</button></div>`);
  let tipo = b.tipo === 'receita' ? 'receita' : 'despesa', fic = b.ic || '', fcor = b.cor || '', pausaAcao = null;
  const $f = q => s.querySelector(q);
  const mostra = () => { const fr = $f('#fx-freq').value, sem = fr === 'semanal' || fr === 'quinzenal', ft = $f('#fx-fimt').value;
    $f('#fx-dia-w').style.visibility = sem ? 'hidden' : ''; $f('#fx-ini').style.display = sem ? 'none' : ''; $f('#fx-inid').style.display = sem ? '' : 'none';
    $f('#fx-ini-l').textContent = sem ? 'Primeira vez em' : fr === 'anual' ? 'Mês (e ano em que começa)' : 'Começa em';
    $f('#fx-fimm-w').style.display = ft === 'mes' ? '' : 'none'; $f('#fx-fimv-w').style.display = ft === 'vezes' ? '' : 'none'; };
  $f('#fx-freq').onchange = mostra; $f('#fx-fimt').onchange = mostra; mostra();
  s.querySelectorAll('.tg[data-tg]').forEach(x => x.onclick = () => x.classList.toggle('on'));
  if ($f('#fx-pausa')) $f('#fx-pausa').onclick = () => { if (b.pausa && b.pausa.de && pausaAcao !== 'retomar') { pausaAcao = 'retomar'; $f('#fx-pausa-t').textContent = 'Volta a valer ao salvar'; $f('#fx-pausa').style.display = 'none'; }
    else { pausaAcao = 'pausar'; $f('#fx-pausa-w').style.display = ''; $f('#fx-pausa-t').textContent = 'Pausa a partir deste mês'; $f('#fx-pausa').style.display = 'none'; } };
  const prevFx = () => { const [tp, ct, sb] = s.querySelector('#fx-class').value.split('|'); s.querySelector('#fx-prev').innerHTML = fic ? icBox(fic, fcor || catInfo(tp, ct).cor, 48) : catIc(tp, ct, 48, sb); s.querySelector('#fx-icx').style.display = fic ? '' : 'none'; };
  s.querySelector('#fx-class').addEventListener('change', prevFx); prevFx(); campoClass(s.querySelector('#fx-class'), { nome: () => s.querySelector('#fx-nome').value });
  s.querySelector('#fx-ic').onclick = () => { const [tp, ct] = s.querySelector('#fx-class').value.split('|'); escolheIcone(fic || 'receipt', fcor || catInfo(tp, ct).cor, (n, co) => { fic = n; fcor = co; prevFx(); }); };
  s.querySelector('#fx-icx').onclick = () => { fic = ''; fcor = ''; prevFx(); };
  s.querySelectorAll('#fx-tipo button').forEach(x => x.onclick = () => { tipo = x.dataset.v; s.querySelectorAll('#fx-tipo button').forEach(y => y.classList.toggle('on', y === x)); });
  if (!novo) s.querySelector('#fx-del').onclick = () => confirma('Excluir esta conta fixa?', () => { S.fixas = S.fixas.filter(x => x !== f); marcaApagado('fixas', f.id); save(); s.remove(); render(); }, 'Excluir');
  s.querySelector('#fx-ok').onclick = () => {
    const nome = $f('#fx-nome').value.trim(), v = Math.abs(P.money($f('#fx-val').value));
    if (!nome || isNaN(v) || !v) { toast('Preencha o nome e o valor'); return; }
    const fr = $f('#fx-freq').value, sem = fr === 'semanal' || fr === 'quinzenal', ft = $f('#fx-fimt').value, hm = mkey(today());
    let ini = sem ? $f('#fx-inid').value : $f('#fx-ini').value;
    if (sem && !/^\d{4}-\d{2}-\d{2}$/.test(ini)) { toast('Escolha a data da primeira vez'); return; }
    if (!sem && ini && !/^\d{4}-\d{2}$/.test(ini)) ini = '';
    if (!sem && !ini && (fr !== 'mensal' || ft === 'vezes')) ini = (b.inicio || '').slice(0, 7) || V.mes || hm; // a cada 2/3/6/12 meses e "N vezes" precisam saber de onde contar
    let fim = null;
    if (ft === 'mes') { const m = $f('#fx-fimm').value; if (!/^\d{4}-\d{2}$/.test(m)) { toast('Escolha o mês da última vez'); return; } if (ini && m < ini.slice(0, 7)) { toast('A última vez é antes do começo'); return; } fim = { tipo: 'mes', mes: m }; }
    if (ft === 'vezes') { const n = parseInt($f('#fx-fimv').value); if (!(n > 0)) { toast('Informe quantas vezes'); return; } fim = { tipo: 'vezes', vezes: n }; }
    let pausa = b.pausa || null;
    if (pausaAcao === 'retomar') pausa = null;
    if (pausaAcao === 'pausar') { const vt = $f('#fx-volta').value; if (!/^\d{4}-\d{2}$/.test(vt) || vt <= hm) { toast('A volta tem que ser depois deste mês'); return; } pausa = { de: hm, volta: vt }; }
    const [, cat, sub] = $f('#fx-class').value.split('|'), variavel = $f('[data-tg="fx-var"]').classList.contains('on');
    const aplica = modoValor => {
      const antes = fxValorBase(b, V.mes);
      if (!novo && modoValor === 'daqui' && Math.abs(antes - v) > 0.004) { const L = (b.valores && b.valores.length ? b.valores : [{ desde: '0000-00', valor: b.valor || antes }]).filter(x => x.desde < V.mes); L.push({ desde: V.mes, valor: v }); b.valores = L; b.valor = L.slice().sort((a, c) => a.desde.localeCompare(c.desde)).pop().valor; }
      else if (novo || Math.abs(antes - v) > 0.004) { delete b.valores; b.valor = v; }
      Object.assign(b, { nome, tipo, freq: fr, dia: Math.min(31, Math.max(1, parseInt($f('#fx-dia').value) || (sem ? +ini.slice(8, 10) : 1))), cat: cat || '', sub: sub || '', dono: $f('#fx-dono').value, chave: $f('#fx-chave').value.trim(), upd: Date.now() });
      for (const [k, x] of [['inicio', ini || null], ['fim', fim], ['pausa', pausa], ['variavel', variavel || null], ['diaUtil', $f('[data-tg="fx-util"]').classList.contains('on') || null], ['pagaEm', $f('#fx-paga').value || null]]) { if (x) b[k] = x; else delete b[k]; }
      if (b.freq === 'mensal') delete b.freq;
      if (fic) { b.ic = fic; b.cor = fcor; } else { delete b.ic; delete b.cor; }
      if (novo) (S.fixas = S.fixas || []).push(b); fxMexeu(); save(); s.remove(); render(); toast('Conta fixa salva');
    };
    // mudou o valor de uma conta que já existe: vale daqui pra frente ou corrige todos os meses?
    const antes = novo ? v : fxValorBase(b, V.mes);
    if (novo || variavel || Math.abs(antes - v) <= 0.004) return aplica('todos');
    const q = sheet(`<h2 style="margin:0 0 6px">O valor mudou</h2><p class="small muted" style="margin:0 0 12px">De ${esc(brl(antes))} para ${esc(brl(v))}.</p>
      <div style="display:flex;flex-direction:column;gap:8px"><button class="btn full" data-mv="daqui" style="flex-direction:column;align-items:flex-start;text-align:left;height:auto;padding:10px 14px"><b>De ${esc(MES[+V.mes.slice(5) - 1].toLowerCase())} em diante</b><span class="tiny">Os meses anteriores ficam com ${esc(brl(antes))}</span></button>
      <button class="btn full" data-mv="todos" style="flex-direction:column;align-items:flex-start;text-align:left;height:auto;padding:10px 14px"><b>Corrigir em todos os meses</b><span class="tiny">O valor estava errado desde o começo</span></button></div>`);
    q.querySelectorAll('[data-mv]').forEach(x => x.onclick = () => { q.remove(); aplica(x.dataset.mv); });
  };
}

// ================= RESUMO DO ANO =================
// ajuda para a declaração do Imposto de Renda: saldos em 31/12, dívidas, rendimentos, saúde e educação
function dadosIR(ano) {
  const fim = ano + '-12-31', ref = fim < today() ? fim : today(), passou = fim < today();
  const contas = S.contas.filter(c => ['conta', 'invest', 'beneficio'].includes(c.tipo) && filtraQuem({ conta: c.id }) && (!c.arquivada || saldoEm(c, ref)))
    .map(c => ({ c, v: saldoEm(c, ref) })).filter(x => x.v != null || !x.c.arquivada);
  const dividas = (S.contratos || []).filter(k => k.tipo !== 'fgts' && !k.del).map(k => {
    let v; if (passou && k.parcelas && k.parcelas.length && k.parcelas.every(x => x.venc)) v = k.parcelas.filter(x => x.venc > fim).reduce((a, x) => a + x.valor, 0) + (k.entrada && k.entrada.venc > fim ? k.entrada.valor || 0 : 0);
    else v = restoContrato(k);
    return { k, v };
  }).filter(x => x.v > 0.004);
  const L = live().filter(t => t.data.slice(0, 4) === String(ano) && filtraQuem(t));
  const somaG = f => { const o = {}; for (const t of L) { const g = gasto(t); if (!g) continue; for (const p of partesGasto(t, g)) if (f(p) && -p.v > 0.004) o[p.sub || 'Outros'] = (o[p.sub || 'Outros'] || 0) - p.v; } for (const k in o) if (o[k] < 0.005) delete o[k]; return o; };
  const saude = somaG(p => p.cat === cn('saude') && p.sub !== 'Farmácia e remédios');
  const farm = Object.values(somaG(p => p.cat === cn('saude') && p.sub === 'Farmácia e remédios')).reduce((a, b) => a + b, 0);
  const educ = somaG(p => /EDUCA|ESCOLA|CURSO|FACULDADE|MENSALIDADE ESCOLAR/.test(P.norm((p.cat || '') + ' ' + (p.sub || ''))));
  const rend = L.filter(t => t.tipo === 'receita' && t.cat === 'Rendimentos').reduce((a, t) => a + t.valor, 0);
  return { ref, passou, contas, dividas, saude, farm, educ, rend };
}
function cardIR(ano) {
  const R = dadosIR(ano), tot = o => Object.values(o).reduce((a, b) => a + b, 0);
  const linha = (ic, cor, t, s2, v) => `<div class="it" style="cursor:default">${ic}<div class="mid"><div class="t">${t}</div>${s2 ? `<div class="s">${s2}</div>` : ''}</div><div class="val">${v}</div></div>`;
  const grp = (tit, o) => Object.keys(o).length ? `<div class="tiny" style="font-weight:600;margin:12px 0 2px">${tit} · ${esc(brl(tot(o)))}</div><div>${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="row between" style="padding:5px 0;border-bottom:1px solid var(--line)"><span class="small">${esc(k)}</span><span class="small" style="font-weight:600">${esc(brl(v))}</span></div>`).join('')}</div>` : '';
  return `<div class="card" id="ir"><h2>${ti('receipt-tax', 18, 'style="vertical-align:-3px"')} Ajuda para o Imposto de Renda</h2>
    <div class="small muted" style="margin-bottom:6px">Saldos ${R.passou ? 'em 31/12/' + ano : 'de hoje (' + esc(dshort(R.ref)) + ')'} para a ficha "Bens e direitos".</div>
    ${R.contas.length ? `<div class="list">${R.contas.map(({ c, v }) => linha(logoMini(c, 32), '', esc(c.nome), esc((S.pessoas.length > 1 ? pnome(c.dono) + ' · ' : '') + ({ conta: 'Conta', invest: 'Cofrinho', beneficio: 'Benefício' }[c.tipo] || '')), v == null ? '<span class="tag amb">sem saldo</span>' : esc(brl(v)))).join('')}</div>` : '<div class="small muted">Nenhuma conta.</div>'}
    ${R.dividas.length ? `<div class="tiny" style="font-weight:600;margin:12px 0 2px">DÍVIDAS EM ${R.passou ? '31/12' : 'ABERTO HOJE'} (ficha "Dívidas e ônus")</div><div class="list">${R.dividas.map(({ k, v }) => linha(icBox('trending-down', '#D6404A', 32), '', esc(k.nome || 'Dívida'), '', esc(brl(v)))).join('')}</div>` : ''}
    ${R.rend > 0.004 ? `<div class="row between" style="margin-top:12px"><span class="small">Rendimentos recebidos no ano</span><b>${esc(brl(R.rend))}</b></div>` : ''}
    ${grp('SAÚDE (DEDUTÍVEL)', R.saude)}${R.farm > 0.004 ? `<div class="tiny" style="margin-top:4px">Farmácia (${esc(brl(R.farm))}) não entra: remédio comprado na farmácia não é dedutível.</div>` : ''}
    ${grp('EDUCAÇÃO', R.educ)}
    <div class="tiny" style="margin-top:12px;color:var(--amb)">${ti('info-circle', 13, 'style="vertical-align:-2px"')} Para deduzir, guarde os recibos com CPF/CNPJ de quem atendeu. Confira tudo com o informe do banco e com seu contador.</div></div>`;
}
function dadosAno(ano) {
  const meses = Array.from({ length: 12 }, (_, i) => ano + '-' + P.pad(i + 1));
  const porMes = meses.map(mk => totaisMes(mk));
  const cats = {}; meses.forEach((mk, i) => { for (const [k, v] of Object.entries(porMes[i].porCat)) { cats[k] = cats[k] || new Array(12).fill(0); cats[k][i] += v; } });
  const L = live().filter(t => t.data.slice(0, 4) === String(ano) && filtraQuem(t));
  return { meses, porMes, cats, L };
}
// rendimentos, descontos e juros do ano (D = dadosAno)
function rendAno(D) { const rend = D.L.filter(t => t.tipo === 'receita' && t.cat === 'Rendimentos'); const rc = rend.filter(t => (conta(t.conta) || {}).tipo === 'invest').reduce((a, t) => a + t.valor, 0), rcc = rend.reduce((a, t) => a + t.valor, 0) - rc;
    const jur = -D.L.filter(ehJuros).reduce((a, t) => a + t.valor, 0) + D.L.filter(t => t.tipo === 'despesa' && !ehJuros(t) && t.juros > 0).reduce((a, t) => a + t.juros, 0) + D.L.filter(t => t.pixJuros > 0).reduce((a, t) => a + t.pixJuros, 0);
    const dsc = D.L.filter(ehEconomia).reduce((a, t) => a + t.valor, 0) + D.L.filter(t => t.desconto > 0).reduce((a, t) => a + t.desconto, 0);
    return { saldo: rcc + rc + dsc - jur, html: `<div class="list">
      <div class="it" style="cursor:default"><div class="ic" style="background:var(--accbg);color:var(--grn)">${ti('trending-up', 20)}</div><div class="mid"><div class="t">Rendimento das contas</div></div><div class="val pos">${esc(brl(rcc))}</div></div>
      <div class="it" style="cursor:default"><div class="ic" style="background:var(--accbg);color:var(--grn)">${ti('pig', 20)}</div><div class="mid"><div class="t">Rendimento dos cofrinhos</div></div><div class="val pos">${esc(brl(rc))}</div></div>
      <div class="it" style="cursor:default"><div class="ic" style="background:var(--accbg);color:var(--grn)">${ti('discount', 20)}</div><div class="mid"><div class="t">Descontos e cashback</div><div class="s">Pagar em dia ou adiantado, cashback</div></div><div class="val pos">${esc(brl(dsc))}</div></div>
      <div class="it" style="cursor:default"><div class="ic" style="background:var(--redbg);color:var(--red)">${ti('alert-triangle', 20)}</div><div class="mid"><div class="t">Juros pagos</div><div class="s">Atrasos e tarifas de juros</div></div><div class="val neg">${esc(brl(jur))}</div></div></div>` }; }
// Ano › Mês a mês: entradas e despesas de cada mês; tocar escolhe o mês (a evolução embaixo acompanha)
function graficoMeses(D) {
  const W = 320, H = 140, x0 = 34, top = 10, bot = 18, mx = escalaTopo(Math.max(1, ...D.porMes.map(t => Math.max(t.ent, t.desp))));
  const y = v => H - bot - v / mx * (H - top - bot), slot = (W - x0) / 12, bw = Math.min(10, slot / 2 - 2), sel = D.meses.indexOf(V.mes);
  const tem = t => t.ent > 0.004 || t.desp > 0.004;
  const barras = D.porMes.map((t, i) => { const cx = x0 + slot * (i + .5), op = sel >= 0 && i !== sel ? .35 : 1;
    return `<g data-anomes="${D.meses[i]}" style="cursor:pointer"><rect x="${(x0 + slot * i).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" fill="transparent"/>
      ${i === sel ? `<rect x="${(x0 + slot * i + 1).toFixed(1)}" y="${top - 6}" width="${(slot - 2).toFixed(1)}" height="${H - top - bot + 6}" rx="8" fill="var(--soft)"/>` : ''}
      ${t.ent > 0.004 ? `<rect class="gb" style="--i:${i}" x="${(cx - bw - 1).toFixed(1)}" y="${y(t.ent).toFixed(1)}" width="${bw}" height="${(y(0) - y(t.ent)).toFixed(1)}" rx="3" fill="var(--grn)" opacity="${op}"/>` : ''}
      ${t.desp > 0.004 ? `<rect class="gb" style="--i:${i}" x="${(cx + 1).toFixed(1)}" y="${y(t.desp).toFixed(1)}" width="${bw}" height="${(y(0) - y(t.desp)).toFixed(1)}" rx="3" fill="var(--red)" opacity="${op}"/>` : ''}
      <text x="${cx.toFixed(1)}" y="${H - 3}" text-anchor="middle" font-size="10.5" font-weight="${i === sel ? 800 : 500}" fill="var(--${i === sel ? 'tx' : tem(t) ? 'tx2' : 'tx3'})">${MESC[i][0].toUpperCase()}</text></g>`; }).join('');
  const t = sel >= 0 ? D.porMes[sel] : null, sd = t ? t.ent - t.desp : 0;
  return `<div class="card"><div class="row between"><h2 style="margin:0">Mês a mês</h2>${t ? `<button class="linkbtn" data-irmes="${V.mes}">abrir ${esc(MES[sel].toLowerCase())}</button>` : ''}</div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" style="margin:12px 0 8px;display:block;overflow:visible">${grade(W, H - 0, x0, y, mx)}${barras}</svg>
    ${t ? `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><b class="small" style="margin-right:2px">${esc(MES[sel])}</b><span class="small" style="color:var(--grn)">${ti('arrow-down-left', 13, 'style="vertical-align:-2px"')} ${esc(brl0(t.ent))}</span><span class="small" style="color:var(--red)">${ti('arrow-up-right', 13, 'style="vertical-align:-2px"')} ${esc(brl0(t.desp))}</span>${tem(t) ? pilula(`${sd >= 0 ? 'Sobrou' : 'Faltou'} ${esc(brl0(Math.abs(sd)))}`, sd >= 0 ? 'grn' : 'red') : ''}</div>` : `<div class="row small muted" style="gap:14px"><span><span class="dot" style="display:inline-block;background:var(--grn)"></span> Entradas</span><span><span class="dot" style="display:inline-block;background:var(--red)"></span> Despesas</span></div>`}
    <div class="tiny" style="margin-top:6px">Toque num mês para ver os números e a evolução dele.</div></div>`;
}
document.addEventListener('click', e => { const g = e.target.closest('[data-anomes]'); if (g && V.tab === 'ano') { V.mes = g.dataset.anomes; const y = window.scrollY; render(); window.scrollTo(0, y); } });
function rAno() {
  const ano = V.ano || +V.mes.slice(0, 4); V.ano = ano;
  const D = dadosAno(ano);
  const ent = D.porMes.reduce((a, t) => a + t.ent, 0), desp = D.porMes.reduce((a, t) => a + t.desp, 0);
  const comDados = D.porMes.filter(t => t.desp > 0).length || 1;
  const mx = Math.max(1, ...D.porMes.map(t => Math.max(t.ent, t.desp)));
  const cats = Object.entries(D.cats).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0), v]).filter(x => x[1] > 0.004).sort((a, b) => b[1] - a[1]);
  const maiores = D.L.filter(t => t.tipo === 'despesa' && t.valor < 0).sort((a, b) => a.valor - b.valor).slice(0, 8);
  $('#app').innerHTML = `<div class="row" style="gap:10px;margin-bottom:12px"><button class="voltar" data-tab="resumo" aria-label="Voltar">${ti('chevron-left')}</button><div style="flex:1"><div class="tiny" style="font-weight:600">RESUMO DO ANO</div><h1>${ano}</h1></div><div class="row" style="gap:6px"><button class="iconbtn" data-ano="-1" aria-label="Ano anterior">${ti('chevron-left')}</button><button class="iconbtn" data-ano="1" aria-label="Próximo ano">${ti('chevron-right')}</button></div></div>
  <div class="seg" style="margin-bottom:14px">${quemOpts().map(([k, n]) => `<button class="${V.quem === k ? 'on' : ''}" data-quem="${k}">${esc(n)}</button>`).join('')}</div>
  ${ano === +today().slice(0, 4) ? `<div class="row between" style="margin:0 2px 8px"><h2 style="margin:0">Patrimônio</h2></div>${cardPatrimonio()}` : ''}
  <div class="hero"><div class="lbl">Saldo do ano</div><div class="big">${esc(brl(ent - desp))}</div><div class="two"><div>Entradas<b>${esc(brl(ent))}</b></div><div style="text-align:right">Despesas<b>${esc(brl(desp))}</b></div></div>
  <div class="sep"><span>Média de despesas por mês</span><b style="font-size:15px">${esc(brl(desp / comDados))}</b></div></div>
  ${graficoMeses(D)}
  ${cardMesesAno(ano)}
  <div class="card">${(() => { const gr = {}; for (const [k, v] of cats) { const g = grupoCat(catInfo('despesa', k) || { nome: k }); gr[g] = (gr[g] || 0) + v; }
      return desp > 0 ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${GRUPOS_CAT.filter(g => gr[g]).map(g => `<span class="tag">${g} ${Math.round(gr[g] / desp * 100)}%</span>`).join('')}</div>` : ''; })()}
    <div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Maiores categorias</h2>${cats.length > 5 ? `<button class="linkbtn" id="ano-cats">${V.anoCats ? 'só as maiores' : 'todas (' + cats.length + ')'}</button>` : ''}</div>
    ${cats.length ? (() => { const big = !!V.anoCats, ab = V.anoAbre && cats.some(([k]) => k === V.anoAbre) ? V.anoAbre : null;
      const sub = {}; if (ab) for (const t of D.porMes) for (const [sb, x] of Object.entries((t.porSub || {})[ab] || {})) sub[sb] = (sub[sb] || 0) + x;
      const subs = Object.entries(sub).filter(([, x]) => x > 0.004).sort((a, b) => b[1] - a[1]), cb = ab ? catInfo('despesa', ab).cor : '';
      const fat = ab && subs.length ? subs : big ? cats.map(([k, v]) => [k, v]) : cats.slice(0, 5).map(([k, v]) => [k, v]);
      const cor = ab && subs.length ? (k, i) => clareia(cb, Math.min(.7, i * .16)) : k => catInfo('despesa', k).cor;
      const vt = ab ? cats.find(([k]) => k === ab)[1] : desp;
      return `<div style="position:relative;width:${big ? 290 : 230}px;max-width:100%;margin:10px auto 4px">${meiaLua(fat, cor, big ? 122 : 96, big ? 22 : 18, big ? 1.6 : 4)}<div style="position:absolute;left:0;right:0;bottom:0;text-align:center"><div class="tiny" style="max-width:150px;margin:0 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${ab ? esc(ab || 'Sem categoria') : 'Gasto no ano'}</div><b style="font-size:${big ? 22 : 19}px;letter-spacing:-.02em">${esc(big ? brl(vt) : brl0(vt))}</b></div></div>
      ${ab ? `<div class="tiny" style="text-align:center;margin-bottom:4px">${subs.length > 1 ? subs.length + ' subcategorias · ' : ''}toque de novo na categoria para voltar</div>` : ''}`; })() : ''}
    ${cats.length ? `<div class="list">${(V.anoCats ? cats : cats.slice(0, 5)).map(([k, v]) => `<div class="it" data-anocat="${esc(k)}" style="cursor:pointer">${catIc('despesa', k, 36)}<div class="mid"><div class="row between"><span class="t">${esc(k || 'Sem categoria')}</span><span class="val">${esc(brl(v))}</span></div><div class="s">${Math.round(v / desp * 100)}% · média ${esc(brl0(v / comDados))} por mês${(() => { const a = D.cats[k], i = a.indexOf(Math.max(...a)); return comDados > 1 ? ' · maior em ' + MESC[i] : ''; })()}</div><div class="barrinha"><i style="width:${Math.max(3, v / cats[0][1] * 100)}%;background:${catInfo('despesa', k).cor}"></i></div></div></div>${V.anoAbre === k ? (() => { const sub = {}; for (const t of D.porMes) for (const [sb, x] of Object.entries((t.porSub || {})[k] || {})) sub[sb] = (sub[sb] || 0) + x; const L2 = Object.entries(sub).filter(([, x]) => Math.abs(x) > 0.004).sort((a, b) => b[1] - a[1]);
      return `<div style="margin:0 0 6px 48px;border-left:2px solid ${catInfo('despesa', k).cor}33;padding-left:10px">${L2.map(([sb, x], si) => `<div class="row between" style="padding:6px 0;gap:8px"><span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:${clareia(catInfo('despesa', k).cor, Math.min(.7, si * .16))}"></span>${esc(sb || 'Sem subcategoria')}</span><span class="small" style="font-weight:600">${esc(brl(x))}</span></div>`).join('')}</div>`; })() : ''}`).join('')}</div>` : '<div class="small muted">Nenhuma despesa neste ano.</div>'}</div>
  ${ano === +V.mes.slice(0, 4) ? graficoAcumulado() : ''}
  ${(() => { const R = rendAno(D); return `<div class="dvg"><div class="dvh" id="ano-rend">${icBox('discount', '#3F8A14', 34)}<span class="t">Rendimentos, descontos e juros</span><span class="tiny" style="margin-left:auto;color:var(--${R.saldo < 0 ? 'red' : 'grn'})">${R.saldo < 0 ? '−' : '+'}${esc(brl(Math.abs(R.saldo)))}</span>${ti('chevron-right', 16)}</div></div>`; })()}
  ${maiores.length ? `<div class="dvg"><div class="dvh" id="ano-maiores">${icBox('chart-bar', '#D6404A', 34)}<span class="t">${Math.min(5, maiores.length)} maiores gastos</span><span style="margin-left:auto"></span>${ti('chevron-right', 16)}</div></div>` : ''}
  <div class="dvg"><div class="dvh" id="ano-ir">${icBox('receipt', '#6D5FD9', 34)}<span class="t">Imposto de renda</span><span class="tiny" style="margin-left:auto">saldos, dívidas, saúde</span>${ti('chevron-right', 16)}</div></div>
  <div class="dvg"><div class="dvh" id="exp-ano">${icBox('download', '#607D8B', 34)}<span class="t">Exportar planilha do ano</span><span style="margin-left:auto"></span>${ti('chevron-right', 16)}</div></div>`;
  if ($('#ano-cats')) $('#ano-cats').onclick = () => { V.anoCats = !V.anoCats; const y = window.scrollY; render(); window.scrollTo(0, y); };
  document.querySelectorAll('[data-anocat]').forEach(x => x.onclick = () => { V.anoAbre = V.anoAbre === x.dataset.anocat ? null : x.dataset.anocat; const y = window.scrollY; render(); window.scrollTo(0, y); });
  $('#ano-rend').onclick = () => sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Rendimentos, descontos e juros · ${ano}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>${rendAno(D).html}`);
  if ($('#ano-maiores')) $('#ano-maiores').onclick = () => sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Maiores gastos · ${ano}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div><div class="list" data-fechar-ao-tocar>${maiores.slice(0, 5).map(itemTx).join('')}</div>`);
  $('#ano-ir').onclick = () => sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Imposto de renda · ${ano}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>${cardIR(ano) || '<div class="small muted">Nada para o imposto de renda neste ano.</div>'}`);
  $('#exp-ano').onclick = () => exportarAno(ano);
}
document.addEventListener('click', e => { const a = e.target.closest('[data-ano]'); if (a && a.tagName === 'BUTTON') { V.ano = (V.ano || +V.mes.slice(0, 4)) + +a.dataset.ano; render(); } });
async function compartilharArquivo(out, nome) {
  const file = new File([out], nome, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: nome });
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
}
async function exportarAno(ano) {
  try {
    const X = await xlsx(), D = dadosAno(ano), wb = X.utils.book_new();
    const sh = rows => X.utils.json_to_sheet(rows.length ? rows : [{}]);
    X.utils.book_append_sheet(wb, sh(D.porMes.map((t, i) => ({ Mês: MES[i], Entradas: +t.ent.toFixed(2), Despesas: +t.desp.toFixed(2), Saldo: +t.saldo.toFixed(2), 'Entradas que são dívida': +t.entDiv.toFixed(2), 'Dívidas pagas': +t.pagDiv.toFixed(2) }))), 'Resumo mensal');
    X.utils.book_append_sheet(wb, sh(Object.entries(D.cats).map(([k, a]) => Object.assign({ Categoria: k || 'Sem categoria' }, Object.fromEntries(a.map((v, i) => [MES[i], +v.toFixed(2)])), { Total: +a.reduce((x, y) => x + y, 0).toFixed(2) }))), 'Categorias x meses');
    X.utils.book_append_sheet(wb, sh(D.L.sort((a, b) => a.data.localeCompare(b.data)).map(t => { const c = conta(t.conta) || {}; return { Data: t.data, Descrição: t.nome || t.desc, Valor: t.valor, Tipo: TIPOS[t.tipo] || t.tipo, Categoria: t.cat || '', Subcategoria: t.sub || '', Conta: c.nome || '', De: donoNome(c.dono) }; })), 'Lançamentos ' + ano);
    const R = dadosIR(ano), ir = [];
    for (const { c, v } of R.contas) ir.push({ Grupo: 'Saldo em ' + R.ref.split('-').reverse().join('/'), Item: c.nome, De: donoNome(c.dono), Valor: v == null ? '' : +v.toFixed(2) });
    for (const { k, v } of R.dividas) ir.push({ Grupo: 'Dívida', Item: k.nome || 'Dívida', De: '', Valor: +v.toFixed(2) });
    if (R.rend > 0.004) ir.push({ Grupo: 'Rendimentos', Item: 'Rendimentos no ano', De: '', Valor: +R.rend.toFixed(2) });
    for (const [k, v] of Object.entries(R.saude)) ir.push({ Grupo: 'Saúde (dedutível)', Item: k, De: '', Valor: +v.toFixed(2) });
    if (R.farm > 0.004) ir.push({ Grupo: 'Farmácia (não dedutível)', Item: 'Farmácia', De: '', Valor: +R.farm.toFixed(2) });
    for (const [k, v] of Object.entries(R.educ)) ir.push({ Grupo: 'Educação', Item: k, De: '', Valor: +v.toFixed(2) });
    X.utils.book_append_sheet(wb, sh(ir), 'Imposto de Renda');
    await compartilharArquivo(X.write(wb, { type: 'array', bookType: 'xlsx' }), 'gema-ano-' + ano + '.xlsx');
  } catch (e) { if (!(e && e.name === 'AbortError')) toast('Não consegui exportar: ' + (e.message || e)); }
}

// ================= LANÇAMENTOS =================
// v68.3: resumo da conta no mês (aparece em Lançamentos ao filtrar uma conta): o que já aconteceu e o que está previsto
function resumoContaMes() {
  const c = conta(V.fConta); if (!c || !['conta', 'beneficio', 'invest'].includes(c.tipo)) return '';
  const mk = V.mes, hoje = today(), hm = mkey(hoje), L = live().filter(t => t.conta === c.id && mkey(t.data) === mk && t.data <= hoje);
  const ent = r2(L.filter(t => t.valor > 0).reduce((a, t) => a + t.valor, 0)), sai = r2(L.filter(t => t.valor < 0).reduce((a, t) => a - t.valor, 0));
  const fim = mk === hm ? hoje : P.addDays(addMonth(mk, 1) + '-01', -1), sf = mk <= hm ? saldoEm(c, fim) : null;
  const cards = S.contas.filter(x => x.tipo === 'cartao' && !x.arquivada && x.pagaPor === c.id);
  const fat = mk < hm ? [] : cards.flatMap(x => resumoFaturas(x).filter(f => f.st !== 'paga' && f.venc && mkey(f.venc) === mk).map(f => ({ n: x.nome, v: f.falta > 0.009 ? f.falta : f.total, d: f.venc })));
  const prev = r2(fat.reduce((a, f) => a + f.v, 0)), sp = mk >= hm && saldoConta(c) != null ? r2((mk === hm ? saldoConta(c) : saldoEm(c, hoje) || saldoConta(c)) - prev) : null;
  const lin = (k, v, cor) => `<div class="row between small"${cor ? ` style="color:${cor}"` : ''}><span>${k}</span><b>${esc(brl(v))}</b></div>`;
  return `<div class="card" style="margin:0 0 10px;padding:10px 12px"><div class="grid2"><div><div class="tiny" style="font-weight:600">Efetivado${mk === hm ? ' até hoje' : ''}</div>${lin('Entrou', ent, 'var(--grn)')}${lin('Saiu', sai, 'var(--red)')}${sf != null ? lin('Saldo em ' + dshort(fim), sf) : ''}</div>
    <div><div class="tiny" style="font-weight:600">Previsto</div>${mk < hm ? '<div class="tiny">Mês já fechado</div>' : fat.length ? fat.map(f => lin('Fatura ' + esc(f.n) + ' · ' + esc(dshort(f.d)), -f.v, 'var(--red)')).join('') + (sp != null ? lin('Saldo depois', sp) : '') : '<div class="tiny">Nenhuma fatura de cartão sai desta conta neste mês</div>'}</div></div>
    ${mk >= hm ? '<div class="tiny" style="margin-top:6px">Contas fixas e dívidas ainda não têm conta definida: aparecem em Falta pagar no Início.</div>' : ''}</div>`;
}
function rLanc() {
  const contas = S.contas.filter(c => V.quem === 'all' || c.dono === V.quem);
  const rv = itensRevisar(V.mes);
  if (V.simples === undefined) { try { V.simples = !!localStorage.getItem('gema-simples'); } catch (x) { V.simples = false; } }
  const filtros = [/^mc:/.test(V.fConta) ? ['conta', 'Mercado Crédito ' + pnome(V.fConta.slice(3))] : /^g:/.test(V.fConta) ? ['conta', GRUPOS[V.fConta.slice(2)].nome] : V.fConta && conta(V.fConta) ? ['conta', conta(V.fConta).nome + ' ' + pnome(conta(V.fConta).dono)] : null, V.fCat ? ['cat', (V.fCat === '(sem)' ? 'Sem categoria' : V.fCat) + (V.fSub ? ' › ' + (V.fSub === '(sem)' ? 'sem subcategoria' : V.fSub) : '')] : null, V.fRec ? ['rec', V.fRec === '(sem)' ? 'Receita sem categoria' : V.fRec] : null, V.fFat ? ['fat', 'Vencem em ' + MES[+V.mes.slice(5) - 1].toLowerCase() + ' e atrasadas'] : null].filter(Boolean);
  $('#app').innerHTML = marcaTopo() + `${V.voltaPg ? `<button class="linkbtn voltapg" data-voltapg>${ti('chevron-left', 16)} Voltar para ${esc(V.voltaPg.nome)}</button>` : ''}<div class="topo"><div class="ola">Extrato</div><div class="row" style="gap:6px"><button class="iconbtn" data-selab aria-label="Selecionar vários" style="box-shadow:none;background:${V.sel ? 'var(--soft)' : 'none'}">${ti('list-check', 20)}</button><button class="iconbtn" data-buscaab aria-label="Buscar" style="box-shadow:none;background:${V.buscaAb || V.busca ? 'var(--soft)' : 'none'}">${ti('search', 20)}</button><button class="iconbtn" data-simples aria-label="Lista simples" style="box-shadow:none;background:${V.simples ? 'var(--soft)' : 'none'}">${ti('list-details', 20)}</button><button class="iconbtn" data-filtros aria-label="Filtros" style="box-shadow:none;background:${V.fConta ? 'var(--soft)' : 'none'}">${ti('adjustments-horizontal', 20)}</button></div></div>
  ${V.buscaAb || V.busca ? `<div style="position:relative;margin-bottom:10px"><input class="f" id="busca" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar em todos os meses" value="${esc(V.busca)}" style="padding-left:36px;border-radius:99px"><span style="position:absolute;left:12px;top:11px;color:var(--tx3)">${ti('search', 17)}</span></div>` : ''}
  ${navMes()}
  ${resumoContaMes()}
  <div class="chips" style="margin-bottom:10px">${[['', 'Todos'], ['ent', 'Entradas'], ['sai', 'Saídas']].concat(['apagar', 'pagos', 'areceber', 'recebidos'].includes(V.fSt) ? [[V.fSt, { apagar: 'A pagar', pagos: 'Pagos', areceber: 'A receber', recebidos: 'Recebidos' }[V.fSt]]] : []).map(([k, n]) => `<button class="chip ${!V.revisar && (V.fSt || '') === k ? 'on' : ''}" data-fst="${k}">${n}</button>`).join('')}
    <button class="chip ${V.revisar ? 'on' : ''}" data-fx="rev" style="${V.revisar ? '' : rv.total ? 'background:var(--ambbg);color:var(--amb);border-color:transparent' : ''}">A revisar${rv.total ? ' ' + rv.total : ''}</button></div>
  ${filtros.length ? `<div class="chips" style="margin:-4px -16px 10px">${filtros.map(([k, n]) => `<button class="chip on" data-fx="${k}">${esc(n)} ${ti('x', 13, 'style="vertical-align:-2px"')}</button>`).join('')}</div>` : ''}
  <div id="lista-lanc" class="${V.simples ? 'simples' : ''}"></div><div id="selbar"></div>`;
  pintaLista();
  let tmr = null;
  const b = $('#busca'); if (b) { if (V.buscaAb && !V.busca) b.focus(); b.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => { V.busca = b.value; pintaLista(); }, 180); }; }
}
function filtrosSheet() {
  const contas = S.contas.filter(c => (V.quem === 'all' || c.dono === V.quem) && (!c.arquivada || c.id === V.fConta));
  const s = sheet(`<div class="row between"><h2 style="margin:0">Filtros</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <label class="l">De quem</label><div class="seg">${quemOpts().map(([k, n]) => `<button class="${V.quem === k ? 'on' : ''}" data-fq="${k}">${esc(n)}</button>`).join('')}</div>
    <label class="l">Conta</label><div class="seg st" style="margin-bottom:8px">${[['', 'Todas'], ['g:conta', 'Contas'], ['g:cartao', 'Cartões'], ['g:credito', 'Crédito em app']].map(([k, n]) => `<button class="${(V.fConta || '') === k ? 'on' : ''}" data-fcon="${k}">${n}</button>`).join('')}</div>
    ${['conta', 'cartao', 'credito'].map(g => { const X = ordemContas(contas.filter(c => grupoDe(c) === g)); return X.length ? `<div class="tiny" style="font-weight:600;margin:8px 2px 4px">${GRUPOS[g].nome}</div><div class="menu">${X.map(c => `<div class="linha" data-fcon="${c.id}" style="cursor:pointer"><span class="icl">${logoMini(c, 28)}</span><span class="mid small" style="font-weight:500">${esc(c.nome)} · ${esc(pnome(c.dono))}</span>${(V.fConta || '') === c.id ? ti('check', 18, 'style="color:var(--acc2)"') : ''}</div>`).join('')}${g === 'credito' ? donosMCtodos().filter(d => V.quem === 'all' || d === V.quem).map(d => `<div class="linha" data-fcon="mc:${d}" style="cursor:pointer"><span class="icl">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' }, 28)}</span><span class="mid small" style="font-weight:500">Mercado Crédito · ${esc(pnome(d))}</span>${(V.fConta || '') === 'mc:' + d ? ti('check', 18, 'style="color:var(--acc2)"') : ''}</div>`).join('') : ''}</div>` : g === 'credito' && donosMCtodos().length ? `<div class="tiny" style="font-weight:600;margin:8px 2px 4px">${GRUPOS[g].nome}</div><div class="menu">${donosMCtodos().map(d => `<div class="linha" data-fcon="mc:${d}" style="cursor:pointer"><span class="icl">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' }, 28)}</span><span class="mid small" style="font-weight:500">Mercado Crédito · ${esc(pnome(d))}</span></div>`).join('')}</div>` : ''; }).join('')}
    <label class="l">Categoria</label><div class="row" style="gap:8px"><select class="f" id="fl-cat"><option value=""></option>${V.fCat ? `<option value="despesa|${esc(V.fCat === '(sem)' ? '' : V.fCat)}|${esc(V.fSub && V.fSub !== '(sem)' ? V.fSub : '')}" selected></option>` : V.fRec ? `<option value="receita|${esc(V.fRec === '(sem)' ? '' : V.fRec)}|" selected></option>` : ''}</select>${V.fCat || V.fRec ? `<button class="btn sm" id="fl-cat0">Todas</button>` : ''}</div>`);
  s.querySelectorAll('[data-fq]').forEach(x => x.onclick = () => { V.quem = x.dataset.fq; s.remove(); render(); filtrosSheet(); });
  s.querySelectorAll('[data-fcon]').forEach(x => x.onclick = () => { V.fConta = x.dataset.fcon; s.remove(); render(); });
  const fc = s.querySelector('#fl-cat');
  campoClass(fc, { vazio: 'Todas as categorias', aba: 'despesa', filtro: true });
  fc.onchange = () => { const [tp, ct, sb] = fc.value.split('|'); V.fCat = V.fRec = V.fSub = '';
    if (tp === 'receita') V.fRec = ct || '(sem)'; else if (tp === 'despesa') { V.fCat = ct || '(sem)'; V.fSub = sb || ''; } else return toast('Escolha uma categoria de gasto ou de entrada');
    s.remove(); render(); };
  if (s.querySelector('#fl-cat0')) s.querySelector('#fl-cat0').onclick = () => { V.fCat = V.fRec = V.fSub = ''; s.remove(); render(); };
}
document.addEventListener('click', e => {
  const bm = e.target.closest('[data-bmodo]'); if (bm) { V.buscaTxt = bm.dataset.bmodo === 'txt'; pintaLista(); return; }
  if (e.target.closest('[data-buscaab]')) { V.buscaAb = !(V.buscaAb || V.busca); if (!V.buscaAb) V.busca = ''; render(); return; }
  if (e.target.closest('[data-filtros]')) { filtrosSheet(); return; }
  if (e.target.closest('[data-rendmes]')) { V.fRec = 'Rendimentos'; V.fSt = ''; render(); scrollTo(0, 0); return; }
  const sp = e.target.closest('[data-susp]'); if (sp) { confirmaSuspeita(sp.dataset.susp); return; }
  const pt = e.target.closest('[data-pagotx]'); if (pt) { e.stopPropagation(); const t = S.tx.find(x => x.id === pt.dataset.pagotx); if (!t) return; delete t.aberto; t.quitada = true; t.upd = Date.now(); save(); pintaLista(); toastDesfazer('Marcado como pago', () => { t.aberto = true; delete t.quitada; t.upd = Date.now(); save(); pintaLista(); }); }
}, true);
// parece transferência: confirmar liga as duas pontas; "não é" deixa como está e não pergunta de novo
function confirmaSuspeita(ids) {
  const [ia, ib] = ids.split(','), a = S.tx.find(x => x.id === ia), b = S.tx.find(x => x.id === ib); if (!a || !b) return;
  const ca = conta(a.conta), cb = conta(b.conta);
  const s = sheet(`<h2>Parece transferência</h2><p class="small muted" style="margin:-4px 0 10px">Mesmo valor saiu de uma conta de vocês e entrou em outra${a.data === b.data ? ' no mesmo dia' : ' em dias próximos'}.</p>
    <div class="menu"><div class="linha"><span class="icl">${logoMini(ca, 30)}</span><div class="mid"><div class="t" style="font-weight:500">${esc(a.nome || a.desc)}</div><div class="s">${dshort(a.data)} · ${esc(ca.nome)} ${esc(pnome(ca.dono))}</div></div><span class="v" style="color:var(--red)">${esc(brl(a.valor))}</span></div>
    <div class="linha"><span class="icl">${logoMini(cb, 30)}</span><div class="mid"><div class="t" style="font-weight:500">${esc(b.nome || b.desc)}</div><div class="s">${dshort(b.data)} · ${esc(cb.nome)} ${esc(pnome(cb.dono))}</div></div><span class="v" style="color:var(--grn)">+ ${esc(brl(b.valor))}</span></div></div>
    <div class="grid2" style="margin-top:14px"><button class="btn" id="su-nao">Não é</button><button class="btn pri" id="su-sim">É transferência</button></div>`);
  s.querySelector('#su-sim').onclick = () => { const ag = Date.now(); for (const [x, o] of [[a, b], [b, a]]) Object.assign(x, { tipo: 'transf', cat: '', sub: '', par: o.id, travado: true, upd: ag }); save(); s.remove(); render(); toast('Ligadas como transferência'); };
  s.querySelector('#su-nao').onclick = () => { const ag = Date.now(); a.dispensa = b.dispensa = true; a.upd = b.upd = ag; save(); s.remove(); render(); };
}
const MAX_BUSCA = 300;
const textoBusca = new WeakMap(); // texto de busca já pronto de cada lançamento
function pintaLista() {
  const q = P.norm(V.busca);
  const todosMeses = !!q; // com busca, procura em todos os meses
  const comp = V.fCat || V.fRec || V.fSt || V.fFat; // filtros do Resumo e Compras do crédito (v69.3): o mês é o da fatura, como nos totais
  let L = live().filter(t => (todosMeses || (comp ? mesDe(t) : mkey(t.data)) === V.mes || V.fFat && t.venc && abertoT(t) && mesDe(t) < V.mes && t.conta === V.fConta) && filtraQuem(t));
  if (V.fConta) L = /^mc:/.test(V.fConta) ? L.filter(t => { const Q = pagosMC().get(t.id); return Q && Q.some(q => q.c.dono === V.fConta.slice(3)); }) : /^g:/.test(V.fConta) ? L.filter(t => grupoDe(conta(t.conta)) === V.fConta.slice(2)) : L.filter(t => t.conta === V.fConta);
  if (V.fCat) L = L.filter(t => { const g = gasto(t); return g && partesGasto(t, g).some(p => (V.fCat === '(sem)' ? !p.cat : p.cat === V.fCat) && (!V.fSub || (V.fSub === '(sem)' ? !p.sub : p.sub === V.fSub))); });
  if (V.fRec) L = L.filter(t => ehReceita(t) && (t.cat || '') === (V.fRec === '(sem)' ? '' : V.fRec));
  const abertoCart = t => ehCart(conta(t.conta)) && abertoT(t);
  if (V.fSt === 'apagar') L = L.filter(t => gasto(t) && abertoCart(t));
  if (V.fSt === 'pagos') L = L.filter(t => gasto(t) && !abertoCart(t));
  if (V.fSt === 'recebidos') L = L.filter(ehReceita);
  if (V.fSt === 'areceber') L = [];
  if (V.fSt === 'ent') L = L.filter(t => t.valor > 0 && t.tipo !== 'transf' && t.tipo !== 'neutro' && !interno(t));
  if (V.fSt === 'sai') L = L.filter(t => t.valor < 0 && t.tipo !== 'transf' && t.tipo !== 'neutro' && !interno(t));
  const pend = !todosMeses && (V.fSt === 'apagar' || V.fSt === 'areceber') ? (V.fSt === 'apagar' ? pendentes(V.mes).pagar : pendentes(V.mes).receber).filter(x => !V.fConta) : [];
  if (V.revisar) L = L.filter(t => t.tipo === 'despesa' && !t.cat);
  const bt = document.querySelector('#bt-porNome'); if (bt) bt.style.display = V.revisar ? '' : 'none';
  const QB = q ? parseBusca(V.busca) : null;
  if (q) {
    const termos = QB.txt;
    if (QB.F.length) L = L.filter(t => casaValor(t, QB.F));
    if (termos.length) L = L.filter(t => { let e = textoBusca.get(t); if (!e || e.u !== t.upd) { e = { u: t.upd, s: P.norm([t.nome, t.desc, t.cat, t.sub, brl(t.valor), (conta(t.conta) || {}).nome, t.reemb ? t.reemb.quem : ''].join(' ')) }; textoBusca.set(t, e); } return termos.every(w => e.s.includes(w)); });
  }
  L.sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0));
  if (V.revisar && !q) return pintaRevisar();
  const total = L.length; if (total > MAX_BUSCA) L = L.slice(0, MAX_BUSCA);
  const semFiltro = !q && !V.fConta && !V.fCat && !V.fRec && !V.fSt, T = semFiltro ? totaisMes(V.mes) : null;
  // rendimentos diários do cofrinho: um card só por mês (toque para ver todos)
  let REND = [];
  if (!q && !V.fCat && !V.fRec && (!V.fSt || V.fSt === 'ent') && !V.revisar && !(V.fConta && !/^g:/.test(V.fConta) && conta(V.fConta) && ['conta', 'beneficio', 'invest'].includes(conta(V.fConta).tipo))) { REND = L.filter(t => t.tipo === 'receita' && t.cat === 'Rendimentos'); if (REND.length > 1) L = L.filter(t => !REND.includes(t)); else REND = []; }
  const ent = T ? T.ent : L.filter(t => (t.tipo === 'receita' && !interno(t)) || (t.tipo === 'entdivida' && t.valor > 0)).reduce((a, t) => a + t.valor, 0);
  const sai = T ? T.desp : L.filter(t => gasto(t)).reduce((a, t) => a - valorGasto(t), 0);
  // contas fixas ainda não pagas do mês aparecem no dia do vencimento como "previsto" (fora dos totais)
  const prevs = !todosMeses && !q && !V.fCat && !V.fRec && !V.fSt && !V.revisar && V.mes >= mkey(today()) && !/^g:/.test(V.fConta || '') ? faltaItens(V.mes).filter(x => x.fixa && (!V.fConta || x.fixa.pagaEm === V.fConta || (x.cartao && x.cartao.id === V.fConta))) : [];
  let html = (V.fSt === 'apagar' || V.fSt === 'areceber') ? '' : `<div class="resumo2"><div><div class="tiny">Entradas</div><b style="color:var(--grn)">${esc(brl(ent))}</b></div><div><div class="tiny">Saídas</div><b style="color:var(--red)">${esc(brl(sai))}</b></div></div>
    ${REND.length ? (() => { const cs = [...new Set(REND.map(t => conta(t.conta)).filter(Boolean).map(c => c.nome))]; const tot = REND.reduce((a, t) => a + t.valor, 0);
      return `<div class="rendg" data-rendmes style="cursor:pointer">${icBox('trending-up', '#3F8A14', 36)}<div class="mid"><div class="t">Rendimentos de ${esc(MES[+V.mes.slice(5) - 1].toLowerCase())}</div><div class="s">${REND.length} lançamentos · ${esc(cs.join(', '))} · toque para ver</div></div><b style="color:var(--grn)">${tot < 0 ? '− ' : '+ '}${esc(brl(Math.abs(tot)))}</b></div>`; })() : ''}
    ${q && QB.temNum ? `<div class="chips" style="margin:8px 0 0">${QB.rot.length ? `<button class="chip on" data-bmodo="txt">Valor ${esc(QB.rot.join(' e '))}</button><button class="chip" data-bmodo="txt">Nome com “${esc(V.busca.trim())}”</button>` : `<button class="chip" data-bmodo="num">Valor</button><button class="chip on" data-bmodo="num">Nome com “${esc(V.busca.trim())}”</button>`}</div>` : ''}
    ${q || total > MAX_BUSCA ? `<div class="tiny" style="margin:8px 4px 0">${q ? 'Em todos os meses: ' : ''}${total} lançamento(s)${q && total ? ' · soma ' + esc(brl(L.reduce((a, t) => a + t.valor, 0))) : ''}${total > MAX_BUSCA ? ` (mostrando os ${MAX_BUSCA} mais recentes)` : ''}</div>` : ''}`;
  if (V.fSt === 'apagar' || V.fSt === 'areceber') {
    const vir = pend.map(x => `<div class="linha" ${x.fixa ? 'data-tab="fixas"' : 'data-tab="dividas"'} style="cursor:pointer">${x.fixa ? (x.fixa.ic ? icBox(x.fixa.ic, x.fixa.cor || catInfo(x.fixa.tipo, x.fixa.cat).cor, 36) : catIc(x.fixa.tipo, x.fixa.cat, 36, x.fixa.sub)) : icBox('file-invoice', '#8D6E63', 36)}<div class="mid"><div class="t">${esc(x.nome)}</div><div class="s">${x.fixa ? 'Conta fixa' : 'Parcela ' + esc(x.parc || '')} · ${dlabel(x.venc)}</div></div><div class="v">${esc(brl(x.valor))}</div></div>`).join('');
    if (vir) html += `<div class="dia"><span>${V.fSt === 'apagar' ? 'Contas fixas e parcelas pendentes' : 'Ainda vai entrar'}</span><span>${esc(brl(soma(pend)))}</span></div><div class="grupo">${vir}</div>`;
    if (L.length && V.fSt === 'apagar') html += `<div class="dia"><span>Compras com a fatura em aberto</span><span>${esc(brl(-L.reduce((a, t) => a + t.valor, 0)))}</span></div>`;
    if (!vir && !L.length) html += `<div class="card empty"><div class="e">${ti('circle-check', 40)}</div>${mkey(today()) > V.mes ? 'Mês já fechado.' : 'Nada pendente neste mês.'}</div>`;
  } else if (!L.length && !prevs.length) html += `<div class="card empty" style="margin-top:12px"><div class="e">${ti('list-details', 40)}</div>${q ? 'Nada encontrado.' : `Nenhum lançamento em ${esc(MES[+V.mes.slice(5) - 1].toLowerCase())}.`}<br><button class="btn pri sm" style="margin-top:10px" data-tab="importar">Importar extrato</button></div>`;
  const anoAtual = today().slice(0, 4), hoje = today(), ontem = P.addDays(hoje, -1);
  const susp = new Map(); for (const [x, y] of suspeitasTransf()) { susp.set(x.id, x.id + ',' + y.id); susp.set(y.id, x.id + ',' + y.id); }
  // uma conta só filtrada (conta, benefício ou cofrinho): mostra o saldo no fim de cada dia, como no app do banco
  const sc = V.fConta && !/^g:/.test(V.fConta) && conta(V.fConta) && ['conta', 'beneficio', 'invest'].includes(conta(V.fConta).tipo) ? conta(V.fConta) : null;
  const ocultas = new Set(), somaPag = new Map();
  for (const t of L) if (t.tipo === 'pagdivida' && t.cartao) { const F = comprasDoPag(t); if (F.length) { let a = 0; for (const x of F) { ocultas.add(x.id); if (L.includes(x) && gasto(x)) a += valorGasto(x); } somaPag.set(t.id, a); } }
  // transferência entre contas de vocês: sem filtro de conta, mostra uma linha só (a de saída, "A → B")
  if (!V.fConta) { const ids = new Set(L.map(t => t.id)); for (const t of L) if (t.tipo === 'transf' && t.valor > 0 && t.par && t.par !== 'fora' && ids.has(t.par)) { const o = S.tx.find(x => x.id === t.par); if (o && o.tipo === 'transf' && o.valor < 0) ocultas.add(t.id); } }
  const porDia = new Map(); for (const t of L) { if (ocultas.has(t.id)) continue; if (!porDia.has(t.data)) porDia.set(t.data, []); porDia.get(t.data).push(t); }
  const PV = new Map(); for (const x of prevs) { if (!PV.has(x.venc)) PV.set(x.venc, []); PV.get(x.venc).push(x); }
  // Mercado Crédito: parcelas que ainda vão vencer neste mês aparecem como "a pagar" (cada compra com o seu nome)
  const MCV = new Map();
  if (!todosMeses && !q && !V.fCat && !V.fRec && !V.fSt && !V.revisar && (!V.fConta || /^mc:/.test(V.fConta)))
    for (const c of (S.contratos || []).filter(c => ehMC(c) && (V.quem === 'all' || c.dono === V.quem) && (!/^mc:/.test(V.fConta || '') || c.dono === V.fConta.slice(3))))
      for (const x of c.parcelas || []) if (!x.pago && x.venc && mkey(x.venc) === V.mes) { if (!MCV.has(x.venc)) MCV.set(x.venc, []); MCV.get(x.venc).push({ c, x }); }
  const linhaPrev = x => `<div class="linha prev">${x.fixa.ic ? icBox(x.fixa.ic, x.fixa.cor || catInfo(x.fixa.tipo, x.fixa.cat).cor, 34) : catIc(x.fixa.tipo, x.fixa.cat, 34, x.fixa.sub)}<div class="mid" data-efixa="${x.fixa.id}" style="cursor:pointer"><div class="t">${esc(x.nome)}</div><div class="s"${x.venc < hoje ? ' style="color:var(--red);font-weight:600"' : ''}>previsto${x.cartao ? ' · na fatura do ' + esc(x.cartao.nome) : ''}${x.venc < hoje ? ' · venceu' : ''}</div></div><div class="v" style="color:var(--${x.tipo === 'receber' ? 'grn' : 'tx2'})">${x.tipo === 'receber' ? '+ ' : ''}${x.aprox ? '≈ ' : ''}${esc(brl(x.valor))}</div><button class="bolinha" data-pagar="${esc(x.k)}" data-mes="${V.mes}" aria-label="Marcar como ${x.tipo === 'receber' ? 'recebido' : 'pago'}">${ti('circle', 22)}</button></div>`;
  const dias = [...new Set([...porDia.keys(), ...PV.keys(), ...MCV.keys()])].sort((a, b) => b.localeCompare(a));
  for (const dia of dias) {
    const G = porDia.get(dia) || [], X = PV.get(dia) || [], Y = MCV.get(dia) || [];
    const td = G.reduce((a, t) => a + ((t.tipo === 'receita' && !interno(t)) || (t.tipo === 'entdivida' && t.valor > 0) ? t.valor : gasto(t) ? valorGasto(t) : 0), 0) + G.reduce((a, t) => a + (somaPag.get(t.id) || 0), 0);
    html += `<div class="dia"><span>${dia === hoje ? 'Hoje · ' : dia === ontem ? 'Ontem · ' : ''}${dlabel(dia)}${dia.slice(0, 4) !== anoAtual ? ' ' + dia.slice(0, 4) : ''}</span><span>${sc ? (() => { const v = saldoEm(sc, dia); return v == null ? '' : `<span style="font-weight:500;opacity:.75">saldo</span> ${v < -0.004 ? '<span style="color:var(--red)">− ' + esc(brl(-v)) + '</span>' : esc(brl(v))}`; })() : Math.abs(td) > 0.004 ? (td < 0 ? '− ' : '+ ') + esc(brl(Math.abs(td))) + ' <span style="font-weight:500;opacity:.75">no dia</span>' : ''}</span></div><div class="grupo">${X.map(linhaPrev).join('')}${Y.map(({ c, x }) => linhaParcMC(c, x)).join('')}${G.map(t => { const Q = pagosMC().get(t.id); if (Q && Q.length && Q.every(q => ehMC(q.c))) return itemPagMC(t, Q); const F = comprasDoPag(t); return F.length ? itemPagFat(t, F) : itemTx(t, susp.get(t.id)); }).join('')}</div>`;
  }
  $('#lista-lanc').innerHTML = html;
  pintaSel();
}
// selecionar vários lançamentos (botão ou toque longo): trocar categoria, conta ou excluir de uma vez
let selIgnora = false;
function pintaSel() {
  const bar = $('#selbar'); if (!bar) return;
  document.querySelectorAll('#lista-lanc [data-tx]').forEach(el => { const on = !!V.sel && V.sel.has(el.dataset.tx); el.classList.toggle('on', on);
    let ck = el.querySelector('.ckx'); if (V.sel) { if (!ck) { ck = document.createElement('span'); ck.className = 'ckx'; el.prepend(ck); } ck.innerHTML = ti(on ? 'square-check' : 'square', 20); } else if (ck) ck.remove(); });
  const ll = $('#lista-lanc'); if (ll) ll.style.paddingBottom = V.sel ? '150px' : '';
  if (!V.sel) { bar.innerHTML = ''; return; }
  const L = selTx(), tot = L.reduce((a, t) => a + t.valor, 0), n = L.length;
  bar.innerHTML = `<div class="selbar"><div class="row between" style="gap:8px"><div><b>${n} selecionado${n === 1 ? '' : 's'}</b>${n ? `<div class="tiny">${tot < 0 ? '− ' : ''}${esc(brl(Math.abs(tot)))}</div>` : '<div class="tiny">Toque nos lançamentos</div>'}</div><div class="row" style="gap:6px"><button class="btn sm" data-selall>Todos</button><button class="btn sm" data-selx>Cancelar</button></div></div>
    <div class="acts"><button class="btn sm" data-selact="cat" ${n ? '' : 'disabled'}>${ti('category', 15)} Categoria</button><button class="btn sm" data-selact="conta" ${n ? '' : 'disabled'}>${ti('building-bank', 15)} Conta</button><button class="btn sm" data-selact="del" ${n ? '' : 'disabled'} style="color:var(--red)">${ti('trash', 15)} Excluir</button></div></div>`;
}
const selTx = () => V.sel ? S.tx.filter(t => !t.del && V.sel.has(t.id)) : [];
function acaoSel(tipo) {
  const L = selTx(); if (!L.length) return;
  const fim = (msg, snap) => { V.sel = null; IDX = null; save(); render(); toastDesfazer(msg, () => { S.tx = JSON.parse(snap); const ag = Date.now(), ids = new Set(L.map(t => t.id)); S.tx.forEach(t => { if (ids.has(t.id) || ids.has(String(t.id).replace(/^(esp|jr)\|/, ''))) t.upd = ag; }); IDX = null; save(); render(); }); };
  if (tipo === 'del' && L.some(t => emFechado(t.conta, t.data)) && !acaoSel._ok) { guardaFechado(L.map(t => ({ conta: t.conta, data: t.data })), () => { acaoSel._ok = true; try { acaoSel(tipo); } finally { acaoSel._ok = false; } }); return; }
  if (tipo === 'del') { confirma(`Excluir ${L.length} lançamento${L.length > 1 ? 's' : ''}?`, () => { const snap = JSON.stringify(S.tx); for (const t of L) excluirTx(t); fim(L.length + ' excluído(s)', snap); }, 'Excluir'); return; }
  const s = sheet(`<div class="row between"><h2 style="margin:0">${tipo === 'cat' ? 'Trocar categoria' : 'Trocar conta'}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:4px 0 10px">${L.length} lançamento(s) selecionado(s).</p>
    ${tipo === 'cat' ? `<select class="f" id="bk-v">${opcoesClass(classVal(L[0]))}</select>` : `<select class="f" id="bk-v">${opcoesContas(L[0].conta)}</select>`}
    <button class="btn pri full" id="bk-ok" style="margin-top:12px;padding:14px">Aplicar</button>`);
  s.querySelector('#bk-ok').onclick = function bkOk(ev) { if (tipo === 'conta' && !(ev && ev._fechOk)) { const v0 = s.querySelector('#bk-v').value, it = L.filter(t => t.conta !== v0).flatMap(t => [{ conta: t.conta, data: t.data }, { conta: v0, data: t.data }]); if (it.some(x => emFechado(x.conta, x.data))) { guardaFechado(it, () => bkOk({ _fechOk: true })); return; } }
    const v = s.querySelector('#bk-v').value, snap = JSON.stringify(S.tx), ag = Date.now(); let n = 0, pul = 0;
    for (const t of L) {
      if (tipo === 'cat') { if (t.tipo === 'transf' && (t.par && t.par !== 'fora' || t.cofre || t.espTransf || /^esp\|/.test(t.id))) { pul++; continue; } aplicaClass(t, v); t.travado = true; }
      else { const c = conta(v); if (!c || /^esp\|/.test(t.id) || t.espTransf) { pul++; continue; } t.conta = v; if (ehCart(c)) t.venc = t.venc || vencDe(c, t.data) || undefined; else delete t.venc; }
      t.upd = ag; n++; }
    s.remove(); fim(n + ' atualizado(s)' + (pul ? ` · ${pul} transferência(s) ligada(s) ficaram como estavam` : ''), snap); };
}
document.addEventListener('click', e => { if (!e.target.closest('[data-voltapg]') || !V.voltaPg) return; const v = V.voltaPg; V.voltaPg = null; limpaFiltros(); V.tab = v.tab; V.maisSec = v.sec; if (v.mes) V.mes = v.mes; render(); window.scrollTo(0, 0); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-simples]')) { V.simples = !V.simples; try { localStorage.setItem('gema-simples', V.simples ? '1' : ''); } catch (x) {} render(); return; }
  if (e.target.closest('[data-selab]')) { V.sel = V.sel ? null : new Set(); render(); return; }
  if (e.target.closest('[data-selx]')) { V.sel = null; render(); return; }
  if (e.target.closest('[data-selall]')) { const ids = [...document.querySelectorAll('#lista-lanc [data-tx]')].map(el => el.dataset.tx); const todos = ids.every(id => V.sel.has(id)); ids.forEach(id => todos ? V.sel.delete(id) : V.sel.add(id)); pintaSel(); return; }
  const a = e.target.closest('[data-selact]'); if (a) { acaoSel(a.dataset.selact); return; }
});
{ let tm = null, x0 = 0, y0 = 0; // toque longo num lançamento abre a seleção
  document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('#lista-lanc [data-tx]'); if (!el || V.sel) return; const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY;
    tm = setTimeout(() => { tm = null; V.sel = new Set([el.dataset.tx]); selIgnora = true; setTimeout(() => { selIgnora = false; }, 700); if (navigator.vibrate) navigator.vibrate(15); render(); }, 500); }, { passive: true });
  document.addEventListener('touchmove', e => { if (tm && (Math.abs(e.touches[0].clientX - x0) > 8 || Math.abs(e.touches[0].clientY - y0) > 8)) { clearTimeout(tm); tm = null; } }, { passive: true });
  document.addEventListener('touchend', () => { if (tm) { clearTimeout(tm); tm = null; } }, { passive: true }); }
function pintaRevisar() {
  const mk = V.mes, susp = suspeitasTransf(mk), sp = semPar().filter(t => mkey(t.data) === mk && filtraQuem(t));
  const sc = live().filter(t => mesDe(t) === mk && filtraQuem(t) && t.tipo === 'despesa' && !t.cat && !interno(t));
  const G = new Map(); for (const t of sc) { const k = P.norm(t.nome || t.desc); const g = G.get(k) || { nome: t.nome || t.desc, L: [], v: 0 }; g.L.push(t); g.v += t.valor; G.set(k, g); }
  let h = '';
  if (susp.length) h += `<div class="dia"><span>Parece transferência · confirmar?</span><span>${susp.length}</span></div><div class="grupo">${susp.map(([a, b]) => `<div class="linha duv" data-susp="${a.id},${b.id}" style="cursor:pointer">${icBox('help', '#B26B00', 36)}<div class="mid"><div class="t">${esc(conta(a.conta).nome)} ${esc(pnome(conta(a.conta).dono))} → ${esc(conta(b.conta).nome)} ${esc(pnome(conta(b.conta).dono))}</div><div class="s" style="color:var(--amb)">${dshort(a.data)}${a.data !== b.data ? ' e ' + dshort(b.data) : ''} · toque para confirmar</div></div><div class="v">${esc(brl(-a.valor))}</div></div>`).join('')}</div>`;
  if (sp.length) h += `<div class="dia"><span>Transferência sem a outra conta</span><span>${sp.length}</span></div><div class="grupo">${sp.map(t => itemTx(t)).join('')}</div><button class="btn full sm" data-resolvetr style="margin-top:8px">${ti('arrows-left-right', 15)} Escolher as contas</button>`;
  if (G.size) h += `<div class="dia"><span>Sem categoria</span><span>${sc.length}</span></div><div class="grupo">${[...G.values()].sort((a, b) => b.L.length - a.L.length || a.v - b.v).map(g => `<div class="linha" data-tx="${g.L[0].id}" style="cursor:pointer">${catIc('despesa', '', 36)}<div class="mid"><div class="t">${esc(g.nome)}</div><div class="s">${g.L.length > 1 ? g.L.length + ' lançamentos · ' : ''}${(() => { const sg = sugereClass(g.L[0], g.nome); return sg ? `<span style="color:var(--acc2)">Sugestão: ${esc(rotuloClass(sg.v))}</span>` : esc((conta(g.L[0].conta) || {}).nome || ''); })()}</div></div><div class="v">${esc(brl(g.v))}</div></div>`).join('')}</div>
    <button class="btn pri full" data-pornome style="margin-top:10px">${ti('list-check', 16)} Classificar em lote</button>`;
  const dups = duplicadosMes(mk);
  if (dups.length) h += `<div class="dia"><span>Possível duplicado</span><span>${dups.length}</span></div><div class="grupo">${dups.map(([a]) => itemTx(a)).join('')}</div>`;
  if (!h) h = `<div class="card empty" style="margin-top:12px"><div class="e">${ti('circle-check', 40)}</div>Nada para revisar em ${esc(MES[+mk.slice(5) - 1].toLowerCase())}.</div>`;
  else h = `<button class="btn pri full" data-revisar style="margin:4px 0 6px">${ti('player-skip-forward', 16)} Revisar um por um</button>` + h;
  $('#lista-lanc').innerHTML = h;
}
// Mercado Crédito em Lançamentos: cada parcela aparece com o nome da compra (igual aos itens da fatura da Shopee);
// o débito do Mercado Pago aparece como "Pagamento Mercado Crédito" logo acima delas. Os totais não mudam (já vinham divididos).
function linhaParcMC(c, x, pago) {
  const cc = catContr(c), J = (jurosParcelas(c) || {})[x.n] || 0, I = (iofParcelas(c) || {})[x.n] || 0, jt = r2(J + I), pr = r2(x.valor - jt), N = (c.parcelas || []).length || c.total;
  const mini = `<span class="mini">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' }, 17).replace(/width:\s*\d+px;height:\s*\d+px/, 'width:100%;height:100%')}</span>`;
  const chip = (t, cor) => `<span style="display:inline-block;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:600;background:${cor}1f;color:${cor};margin:3px 4px 0 0">${esc(t)}</span>`;
  const ehProd = c.modo === 'produto' && cc.cat && cc.cat !== cn('div');
  const chips = pago && jt > 0.004 ? `<div>${ehProd ? chip(cc.cat + ' ' + brl(pr), catInfo('despesa', cc.cat).cor) : ''}${chip('Juros e IOF ' + brl(jt), catInfo('despesa', cn('div')).cor)}</div>` : '';
  return `<div class="linha ${pago ? '' : 'prev'}" data-mcdet="${c.id}" style="cursor:pointer${pago ? ';padding-left:14px' : ''}"><span class="icl">${catIc('despesa', cc.cat || cn('div'), 34, ehProd ? cc.sub : '', ehProd ? '' : 'credit-card-pay')}${mini}</span><div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${esc(ehProd ? cc.cat + (cc.sub ? ' › ' + cc.sub : '') : (MODOS_MC[c.modo] || 'Crédito'))} · Mercado Crédito · parcela ${x.n}/${N}${pago ? '' : x.venc < today() ? ' · <span style="color:var(--red);font-weight:600">venceu · sem pagamento ligado</span>' : ' · <span style="color:var(--amb);font-weight:600">a pagar</span>'}</div>${chips}</div><div class="v" style="color:var(--red)">− ${esc(brl(x.valor))}</div></div>`;
}
function itemPagMC(t, Q) {
  const c = conta(t.conta) || {}, mini = `<span class="mini">${logoMini(c, 17).replace('class="lgc"', 'class="lgc" style="width:100%;height:100%;border:0"')}</span>`;
  const ms = [...new Set(Q.map(q => MESC[+q.x.venc.slice(5, 7) - 1]))].join(', ');
  return `<div class="linha" data-tx="${t.id}" style="cursor:pointer"><span class="icl">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' }, 36)}${mini}</span><div class="mid"><div class="t">Pagamento Mercado Crédito</div><div class="s">${esc(c.nome || '')} · ${esc(pnome(c.dono))} · paga ${Q.length} parcela${Q.length > 1 ? 's' : ''} de ${esc(ms)} · <span class="tag" style="font-size:10px;padding:0 6px">não conta de novo</span></div></div><div class="v" style="color:var(--tx3)">− ${esc(brl(-t.valor))}</div></div>`
    + Q.map(q => linhaParcMC(q.c, q.x, true)).join('');
}
document.addEventListener('click', e => { const m = e.target.closest('[data-mcdet]'); if (m && V.tab === 'lanc') { const c = (S.contratos || []).find(k => k.id === m.dataset.mcdet); if (c) detalheContrato(c); } });
// pagamento de fatura de cartão: a linha do pagamento (conta de onde saiu, desconto/juros) e, embaixo, as compras da fatura como no extrato
function comprasDoPag(t) { return t.tipo === 'pagdivida' && t.cartao && !t.del ? S.tx.filter(x => !x.del && x.pagoPor === t.id && x.id !== t.id).sort((a, b) => a.data.localeCompare(b.data) || (a.nome || a.desc || '').localeCompare(b.nome || b.desc || '')) : []; }
function itemPagFat(t, Q) {
  const c = conta(t.conta) || {}, cart = conta(t.cartao) || {}, mini = `<span class="mini">${logoMini(c, 17).replace('class="lgc"', 'class="lgc" style="width:100%;height:100%;border:0"')}</span>`;
  const compras = r2(Q.filter(x => x.valor < 0 && !x.juros).reduce((a, x) => a - x.valor, 0)), desc = r2(Q.filter(x => x.valor > 0).reduce((a, x) => a + x.valor, 0)), jur = r2(Q.filter(x => x.juros).reduce((a, x) => a - x.valor, 0));
  const chip = (tx, cor) => `<span style="display:inline-block;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:600;background:${cor}1f;color:${cor};margin:3px 4px 0 0">${esc(tx)}</span>`;
  const resumo = `${esc(brl(compras))} em ${Q.filter(x => x.valor < 0 && !x.juros).length} compra${Q.filter(x => x.valor < 0 && !x.juros).length > 1 ? 's' : ''}`;
  return `<div class="linha" data-tx="${t.id}" style="cursor:pointer"><span class="icl">${logoMini(cart, 36)}${mini}</span><div class="mid"><div class="t">Pagamento da fatura ${esc(cart.nome || '')}</div><div class="s">Saiu de ${esc(c.nome || '')} · ${esc(pnome(c.dono))} · ${resumo}</div><div>${desc > 0.004 ? chip('Desconto ' + brl(desc), '#3F8A14') : ''}${jur > 0.004 ? chip('Juros e multa ' + brl(jur), '#C0392B') : ''}</div></div><div class="v" style="color:var(--red)">− ${esc(brl(-t.valor))}</div></div>`
    + Q.map(x => `<div class="linha prev" data-tx="${x.id}" style="cursor:pointer;padding-left:14px">${catIc(x.tipo, x.cat, 30, x.sub)}<div class="mid"><div class="t">${esc(x.nome || x.desc)}</div><div class="s">${esc(dshort(x.data))}${x.parc ? ' · parcela ' + esc(x.parc) : ''}${x.cat ? ' · ' + esc(x.cat) : ''}</div></div><div class="v" style="color:${x.valor > 0 ? 'var(--grn)' : 'var(--tx3)'}">${x.valor > 0 ? '+' : '−'} ${esc(brl(Math.abs(x.valor)))}</div></div>`).join('');
}
function itemTx(t, susp) {
  const c = conta(t.conta) || {};
  const titulo = t.nome || t.desc;
  const mini = `<span class="mini">${logoMini(c, 17).replace('class="lgc"', 'class="lgc" style="width:100%;height:100%;border:0"')}</span>`;
  let ico = catIc(t.tipo, t.cat, 36, t.sub), sub;
  if (t.tipo === 'transf') {
    ico = icBox(t.cofre || t.cat === 'Investimento' ? 'pig-money' : 'arrows-left-right', t.cofre || t.cat === 'Investimento' ? '#6D5FD9' : '#2F6DB5', 36);
    const o = t.par && t.par !== 'fora' ? S.tx.find(x => x.id === t.par) : t.espTransf ? S.tx.find(x => x.id === t.espTransf) : null, oc = o && conta(o.conta);
    sub = t.cofre && conta(t.cofre) ? (t.valor < 0 ? c.nome + ' → ' : conta(t.cofre).nome + ' → ') + (t.valor < 0 ? conta(t.cofre).nome : c.nome)
      : oc ? 'Transferência · ' + (t.valor < 0 ? c.nome + ' ' + pnome(c.dono)[0] + ' → ' + oc.nome + ' ' + pnome(oc.dono)[0] : oc.nome + ' ' + pnome(oc.dono)[0] + ' → ' + c.nome + ' ' + pnome(c.dono)[0])
      : t.par === 'fora' ? (t.valor < 0 ? 'Pix/transferência para fora · despesa · ' : 'Pix/transferência de fora · receita · ') + c.nome : ehTransfConta(t) ? '' : 'Transferência · ' + c.nome;
    if (!sub) sub = null;
  } else sub = (temPartes(t) ? 'Dividido: ' + t.partes.map(p => p.sub || p.cat || 'sem categoria').join(' + ') : t.tipo === 'despesa' || t.tipo === 'receita' || t.tipo === 'entdivida' ? (t.cat ? t.cat + (t.sub ? ' › ' + t.sub : '') : 'Sem categoria') : TIPOS[t.tipo]) + ' · ' + (c.nome || '') + ' ' + (pnome(c.dono)[0] || '');
  if (t.reembDe) { const o = S.tx.find(y => y.id === t.reembDe); ico = icBox('arrow-back-up', '#3F8A14', 36); sub = 'Reembolso de “' + (o ? o.nome || o.desc : '') + '” · ' + (c.nome || '') + ' ' + (pnome(c.dono)[0] || ''); }
  const aPagar = ehCart(c) && naFatura(t) && abertoT(t);
  const extra = [ehEconomia(t) ? 'economia, não conta como entrada' : '', t.parc ? 'parcela ' + t.parc : '', t.venc && ehCart(c) ? 'vence ' + dshort(vuT(t)) : '', t.pagoEm && t.venc && t.pagoEm > t.venc ? 'paga com atraso' : '', t.vencRef ? 'conta de ' + MESC[+t.vencRef.slice(5, 7) - 1] + (t.data > t.vencRef ? ' · ' + P.diffDias(t.data, t.vencRef) + 'd de atraso' : ' · em dia') + (typeof t.juros === 'number' && t.juros ? ' · juros ' + brl(t.juros) : '') : '', t.pixJuros > 0.004 ? 'juros ' + brl(t.pixJuros) : ''].filter(Boolean).join(' · ');
  const tf = transfFora(t), cor = (t.tipo === 'transf' && !tf) || t.tipo === 'neutro' || t.tipo === 'pagdivida' && !ehCart(c) ? 'var(--tx3)' : t.valor > 0 ? 'var(--grn)' : 'var(--red)';
  const subHtml = susp ? '<span style="color:var(--amb);font-weight:600">Parece transferência · confirmar?</span>' : sub == null ? '<span style="color:var(--amb);font-weight:600">Transferência · escolher a outra conta</span>' : (t.reemb && t.reemb.st !== 'nao' ? tagReemb(t).trim() + ' ' : '') + esc(sub) + (extra ? ' · ' + esc(extra) : '') + (atrasada(t) ? ' · <b style="color:var(--red)">atrasada</b>' : '');
  return `<div class="linha ${susp ? 'duv' : ''}" ${susp ? `data-susp="${susp}"` : `data-tx="${t.id}"`} style="cursor:pointer"><span class="icl">${ico}${mini}</span><div class="mid"><div class="t">${esc(titulo)}</div><div class="s">${subHtml}</div></div><div class="v" style="color:${cor}">${t.valor > 0 && (t.tipo !== 'transf' || tf) ? '+ ' : t.valor < 0 && (t.tipo !== 'transf' || tf) ? '− ' : ''}${esc(brl(Math.abs(t.valor)))}</div>${aPagar ? `<button class="bolinha" data-pagotx="${t.id}" aria-label="Marcar como pago">${ti('circle', 22)}</button>` : ''}</div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-resolvetr]')) { resolverTransf(semPar().filter(t => mkey(t.data) === V.mes && filtraQuem(t))); return; }
  const f = e.target.closest('[data-fx]');
  if (e.target.closest('[data-pornome]')) { classificarPorNome(); return; }
  if (f) { const k = f.dataset.fx; if (k === 'tudo') limpaFiltros(); if (k === 'rev') V.revisar = !V.revisar; if (k === 'cat') { V.fCat = ''; V.fSub = ''; } if (k === 'rec') V.fRec = ''; if (k === 'conta') { V.fConta = ''; V.fFat = false; } if (k === 'fat') V.fFat = false; render(); }
  const fs = e.target.closest('[data-fst]'); if (fs) { V.fSt = fs.dataset.fst; V.revisar = false; render(); }
  const fc = e.target.closest('[data-fconta]'); if (fc) { V.fConta = V.fConta === fc.dataset.fconta ? '' : fc.dataset.fconta; render(); }
  const tx = e.target.closest('[data-tx]');
  if (tx && V.sel && tx.closest('#lista-lanc')) { if (selIgnora) { selIgnora = false; return; } const id = tx.dataset.tx; if (V.sel.has(id)) V.sel.delete(id); else V.sel.add(id); pintaSel(); return; }
  if (tx) editarTx(S.tx.find(t => t.id === tx.dataset.tx));
  if (e.target.closest('[data-novo]')) maisSheet();
});

// ---- seletor de classificação (tipo + categoria + sub)
function opcoesClass(sel) {
  const o = (v, t) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`;
  let h = '<optgroup label="Despesa">' + o('despesa||', 'Sem categoria');
  for (const c of S.cats.despesa) { h += o(`despesa|${c.nome}|`, c.nome); for (const s of c.subs) h += o(`despesa|${c.nome}|${s}`, '      ' + c.nome + ' › ' + s); }
  h += '</optgroup><optgroup label="Entrada">' + o('receita||', 'Entrada sem categoria');
  for (const c of S.cats.receita) h += o(`receita|${c.nome}|`, c.nome);
  h += '</optgroup><optgroup label="Entrada que é dívida">';
  for (const c of S.cats.entdivida) h += o(`entdivida|${c.nome}|`, c.nome);
  const CT = ordemContas(ativas().filter(ehCart)).concat(sel && sel.startsWith('pagdivida|@') ? S.contas.filter(c => ehCart(c) && c.arquivada && sel === 'pagdivida|@' + c.id + '|') : []);
  if (CT.length) { h += '</optgroup><optgroup label="Pagamento de cartão ou crédito">'; for (const c of CT) h += o(`pagdivida|@${c.id}|`, 'Pagamento de ' + c.nome + (S.pessoas.length > 1 ? ' · ' + pnome(c.dono) : '')); }
  h += '</optgroup><optgroup label="Não conta no resumo">' + o('transf||', 'Transferência entre contas') + o('pagdivida||', 'Pagamento de fatura/dívida') + o('neutro||', 'Ignorar (Pix devolvido, estorno…)');
  if (sel && !h.includes(`value="${esc(sel)}"`)) h += o(sel, sel.split('|').filter(Boolean).join(' › '));
  return h + '</optgroup>';
}
const classVal = t => t.tipo === 'pagdivida' && (t.cartaoFixo || t.cartao) && conta(t.cartaoFixo || t.cartao) ? `pagdivida|@${t.cartaoFixo || t.cartao}|` : t.tipo === 'neutro' && t.cat === 'Descontos e cashback' ? 'neutro|Descontos e cashback|' : `${t.tipo}|${t.tipo === 'despesa' || t.tipo === 'receita' || t.tipo === 'entdivida' ? (t.cat || '') : ''}|${t.tipo === 'despesa' ? (t.sub || '') : ''}`;
// MEI: o mesmo nome é gasto quando o dinheiro sai e entrada quando entra
function meiPeloSentido(t) {
  if (t.tipo === 'despesa' && (t.cat === 'Aporte no MEI' || t.cat === cn('mei')) && t.valor > 0) Object.assign(t, { tipo: 'receita', cat: 'Retirada do MEI', sub: '' });
  else if (t.tipo === 'receita' && t.cat === 'Retirada do MEI' && t.valor < 0) Object.assign(t, { tipo: 'despesa', cat: cn('mei'), sub: 'Aporte' });
}
function aplicaClass(t, v) { aplicaClass0(t, v); meiPeloSentido(t); }
function aplicaClass0(t, v) { if (/^pagdivida\|@/.test(v)) { t.cartaoFixo = v.split('|')[1].slice(1); t.tipo = 'pagdivida'; t.cat = ''; t.sub = ''; return; } delete t.cartaoFixo; const [tipo, cat, sub] = v.split('|'); t.tipo = tipo; t.cat = cat || (tipo === 'pagdivida' || tipo === 'transf' ? t.cat || '' : ''); t.sub = sub || ''; if (tipo === 'pagdivida' || tipo === 'transf' || (tipo === 'neutro' && cat !== 'Descontos e cashback')) { t.cat = ''; t.sub = ''; } }
// exclusão feita por vocês: marca para o app não recriar e desfaz as ligações automáticas
function excluirTx(x) {
  const agora = Date.now(), acha = id => S.tx.find(y => y.id === id && !y.del), apaga = y => { y.del = true; y.apagadoMao = true; y.upd = agora; };
  apaga(x);
  if (x.espTransf) { const o = acha(x.espTransf); if (o) { o.par = 'fora'; delete o.paraConta; delete o.palpite; if (o.cofre === x.conta) delete o.cofre; o.upd = agora; } }
  else if (x.par && x.par !== 'fora') { const o = acha(x.par); if (o) { if (o.espTransf) apaga(o); else { o.par = 'fora'; o.upd = agora; } } }
  if (x.cofre) { const m = acha('esp|' + x.id); if (m) apaga(m); }
  if (/^esp\|/.test(x.id)) { const o = acha(x.id.slice(4)); if (o) { delete o.cofre; o.upd = agora; } }
  for (const y of S.tx) if (!y.del && (y.juros === x.id || y.id === 'jr|' + x.id)) apaga(y);
}
// transferência: de qual conta saiu e em qual entrou, ligando os dois lançamentos (inclusive o banco que lança no próximo dia útil)
function vinculoTransf(t) {
  if (!t || t.tipo !== 'transf') return '';
  const c = conta(t.conta) || {}, o = t.par && t.par !== 'fora' ? S.tx.find(x => x.id === t.par && !x.del) : t.espTransf ? S.tx.find(x => x.id === t.espTransf && !x.del) : null;
  const oc = o ? conta(o.conta) : t.cofre ? conta(t.cofre) : null, sai = t.valor < 0, dn = cc => cc && S.pessoas.length > 1 ? ' · ' + esc(pnome(cc.dono)) : '';
  const lado = (cc, tx, rot, eu) => `<div class="vl"${tx && !eu ? ` data-vtx="${esc(tx.id)}" style="cursor:pointer"` : ''}><div class="tiny" style="font-weight:600;letter-spacing:.03em">${rot}</div><div class="row" style="gap:8px;margin-top:4px">${cc ? logoMini(cc, 28) : icBox(t.par === 'fora' ? 'world' : 'help', '#9196A1', 28)}<div style="min-width:0;flex:1"><div class="t" style="font-weight:600;font-size:14px">${cc ? esc(cc.nome) : t.par === 'fora' ? 'Fora da família' : 'Falta escolher'}</div><div class="tiny">${cc ? dn(cc).slice(3) : ''}${tx ? (cc && S.pessoas.length > 1 ? ' · ' : '') + esc(dlabel(tx.data)) : ''}${eu ? ' · este' : ''}</div></div>${tx && !eu ? ti('chevron-right', 15, 'style="color:var(--tx3)"') : ''}</div></div>`;
  const deH = sai ? lado(c, t, 'DE', true) : lado(oc, o, 'DE'), paraH = sai ? lado(oc, o, 'PARA') : lado(c, t, 'PARA', true);
  let st;
  if (o && (o.espTransf || /^(esp|tr)\|/.test(o.id))) st = `A outra ponta foi criada pelo app. Quando você importar o extrato ${oc ? 'do ' + esc(oc.nome) : 'da outra conta'}, ela é trocada pelo lançamento de verdade.`;
  else if (o && o.data !== t.data) { const [pri, seg] = t.data < o.data ? [t, o] : [o, t], cs = conta(seg.conta) || {}, cp = conta(pri.conta) || {};
    st = `${esc(cp.nome || '')} lançou em ${esc(dlabel(pri.data))} e ${esc(cs.nome || '')} em ${esc(dlabel(seg.data))}${!diaUtil(pri.data) || seg.data === proxUtil(pri.data) ? ' (próximo dia útil)' : ''}. É a mesma transferência e conta uma vez só.`; }
  else if (o) st = 'Ligada ao lançamento do extrato da outra conta. Toque nela para abrir.';
  else if (t.cofre && oc) st = 'Movimento do cofrinho, lançado pelo app junto com o extrato.';
  else if (t.par === 'fora') st = 'Dinheiro de ou para uma conta que não é de vocês.';
  else st = 'Ainda não sei a outra conta. Use o botão abaixo para escolher.';
  return `<div class="vinc"><div class="row" style="gap:6px;align-items:stretch">${deH}<div style="display:flex;align-items:center;color:var(--tx3)">${ti('arrow-right', 18)}</div>${paraH}</div>
    <div class="tiny" style="margin-top:8px;color:${o || t.cofre || t.par === 'fora' ? 'var(--tx2)' : 'var(--amb)'}">${ti(o || t.cofre ? 'link' : 'info-circle', 13, 'style="vertical-align:-2px"')} ${st}</div>
    ${o ? `<div class="tiny" style="margin-top:4px">Outra ponta: ${esc(o.nome || o.desc || '')} · ${o.valor > 0 ? '+ ' : ''}${esc(brl(o.valor))}</div>` : ''}</div>`;
}
// excluir pela tela: lançamento do extrato que já está no saldo informado pelo banco pergunta se o saldo fica como o do banco ou muda junto
function excluirLanc(x, aoFim) {
  if (!excluirLanc._esc && x.compra && parcDe(x)) { return escopoParcela(x, 'apagar', esc => {
    if (esc === 'so') { excluirLanc._esc = true; try { excluirLanc(x, aoFim); } finally { excluirLanc._esc = false; } return; }
    const k0 = parcDe(x).k, L = live().filter(o => o.compra === x.compra && (esc === 'todas' || parcDe(o).k >= k0)), it = L.map(o => ({ conta: o.conta, data: o.data }));
    guardaFechado(it, () => { const snap = JSON.stringify(S.tx), ag = Date.now(); for (const o of L) excluirTx(o);
      if (esc === 'prox') for (const o of live()) if (o.compra === x.compra) { o.compraAte = k0 - 1; o.upd = ag; }
      IDX = null; save(); if (aoFim) aoFim(); render(); toastDesfazer(L.length + ' parcela(s) apagada(s)', () => { S.tx = JSON.parse(snap); const a2 = Date.now(); S.tx.forEach(t => { if (L.some(o => o.id === t.id) || t.compra === x.compra) t.upd = a2; }); IDX = null; save(); render(); }); });
  }); }
  if (!excluirLanc._ok && emFechado(x.conta, x.data)) { guardaFechado([{ conta: x.conta, data: x.data }], () => { excluirLanc._ok = true; try { excluirLanc(x, aoFim); } finally { excluirLanc._ok = false; } }); return; }
  const c = conta(x.conta) || {}, imp = !x.manual && !/^(m:|esp\||tr\|)/.test(x.id) && !x.espTransf;
  const coberto = imp && ['conta', 'beneficio', 'invest'].includes(c.tipo) && !!c.saldoRef && x.data <= c.saldoRef.data;
  const semRef = imp && !c.saldoRef && !c.semSaldo && (c.tipo === 'beneficio' || c.tipo === 'invest');
  const r2 = v => Math.round(v * 100) / 100;
  const faz = tirar => {
    const antes = JSON.stringify(S.tx), ca = JSON.stringify(c), t0 = Date.now();
    excluirTx(x);
    let mexeu = false;
    if (coberto && tirar) { c.saldoRef.valor = r2(c.saldoRef.valor - x.valor); for (const h of c.saldosHist || []) if (h.data >= x.data) h.valor = r2(h.valor - x.valor); mexeu = true; }
    if (semRef && !tirar) { c.saldoIni = r2((c.saldoIni || 0) + x.valor); mexeu = true; }
    if (mexeu) c.upd = t0;
    const mud = new Set(S.tx.filter(y => (y.upd || 0) >= t0).map(y => y.id));
    IDX = null; save(); if (aoFim) aoFim(); render();
    toastDesfazer('Lançamento excluído', () => { const ag = Date.now(); S.tx = JSON.parse(antes); for (const y of S.tx) if (mud.has(y.id)) y.upd = ag;
      if (mexeu) { const o = JSON.parse(ca); for (const k of Object.keys(c)) if (!(k in o)) delete c[k]; Object.assign(c, o, { upd: ag }); }
      IDX = null; save(); render(); });
  };
  if (!coberto && !semRef) { confirma('Excluir este lançamento?', () => faz(false), 'Excluir'); return; }
  const sa = saldoConta(c), muda = sa == null ? null : sa - x.valor;
  const s = sheet(`<h2>Excluir este lançamento?</h2><p class="small muted" style="margin:-4px 0 12px">Ele veio do extrato ${esc(c.nome || '')}${S.pessoas.length > 1 ? ' (' + esc(pnome(c.dono)) + ')' : ''}. ${coberto ? 'O saldo de lá é o que o banco informou.' : ''}</p>
    <button class="btn pri full" id="ex-manter" style="text-align:left;padding:12px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div>Manter o saldo do banco</div><div class="tiny" style="color:inherit;opacity:.85;font-weight:400">Para duplicado ou lançamento errado.${sa != null ? ' Saldo continua ' + esc(brl(sa)) + '.' : ''}</div></button>
    <button class="btn full" id="ex-tirar" style="text-align:left;padding:12px 14px;margin-top:8px;display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div>Tirar do saldo também</div><div class="tiny" style="font-weight:400">${muda != null ? 'Saldo passa para ' + esc(brl(muda)) + '.' : 'O saldo muda pelo valor do lançamento.'}</div></button>
    <button class="btn full" data-fechar style="margin-top:8px">Cancelar</button>`);
  s.querySelector('#ex-manter').onclick = () => { s.remove(); faz(false); };
  s.querySelector('#ex-tirar').onclick = () => { s.remove(); faz(true); };
}
// revisar em lote: agrupado pelo nome, com sugestão; escolher uma vez vale para o grupo e vira regra
function classificarPorNome() {
  const G = new Map();
  for (const t of live()) { if (!((t.tipo === 'despesa' || t.tipo === 'receita') && !t.cat) || t.travado && t.cat) continue;
    const k = P.norm(t.nome || t.desc); if (!k) continue; const g = G.get(k) || { nome: t.nome || t.desc, k, L: [], v: 0, tipo: t.tipo }; g.L.push(t); g.v += t.valor; G.set(k, g); }
  const L = [...G.values()].sort((a, b) => b.L.length - a.L.length || a.v - b.v);
  if (!L.length) { toast('Nada sem categoria'); return; }
  for (const g of L) g.sug = sugereClass(g.L[0], g.nome);
  let feitos = 0;
  const s = sheet(`<div class="row between"><h2 style="margin:0">Classificar em lote</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <p class="small muted" style="margin:6px 0 4px">Agrupados pelo nome. Uma escolha vale para o grupo e para as próximas importações.</p>
    <div id="lt-lista" style="max-height:60vh;overflow:auto"></div><div id="lt-pe"></div>`);
  const resugere = () => { for (const g of L) if (!g.feito) g.sug = sugereClass(g.L[0], g.nome); };
  const aplica = (g, v) => { const ag = Date.now(); for (const t of g.L) { aplicaClass(t, v); t.upd = ag; } aprendeRegra(nomeOrig(g.L[0]) || g.nome, v); g.feito = v; feitos += g.L.length; save(false); resugere(); desenha(); };
  const desenha = () => {
    const ab = L.filter(g => !g.feito), comSug = ab.filter(g => g.sug);
    s.querySelector('#lt-lista').innerHTML = ab.length ? ab.map(g => { const i = L.indexOf(g); return `<div class="lote"><div class="mid" style="min-width:0"><div class="row between" style="gap:8px"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(g.nome)}</b><b class="small ${g.v > 0 ? 'pos' : ''}" style="white-space:nowrap">${esc(brl(g.v))}</b></div>
      <div class="tiny">${g.L.length > 1 ? g.L.length + ' lançamentos · ' : ''}${g.sug ? `<span style="color:var(--acc2)">Sugestão: ${esc(rotuloClass(g.sug.v))}</span>` : 'Sem sugestão'}</div>
      <div class="row" style="gap:6px;margin-top:6px">${g.sug ? `<button class="chip on" data-lta="${i}">${ti('check', 14)} Aceitar</button>` : ''}<button class="chip" data-lte="${i}">${g.sug ? 'Outra' : 'Escolher'}</button><button class="chip" data-ltp="${i}" style="color:var(--tx3)">Depois</button></div></div></div>`; }).join('')
      : `<div class="card empty small">${ti('circle-check', 30)}<div>Tudo classificado.</div></div>`;
    s.querySelector('#lt-pe').innerHTML = (comSug.length ? `<button class="btn pri full" id="lt-todas" style="margin-top:12px">${ti('checks', 16)} Aceitar todas as sugestões (${comSug.length})</button>` : '') + `<button class="btn full" id="lt-fim" style="margin-top:8px">${feitos ? 'Pronto · ' + feitos + ' classificado(s)' : 'Fechar'}</button>`;
    s.querySelectorAll('[data-lta]').forEach(x => x.onclick = () => { const g = L[+x.dataset.lta]; aplica(g, g.sug.v); });
    s.querySelectorAll('[data-lte]').forEach(x => x.onclick = () => { const g = L[+x.dataset.lte]; escolheClass(g.sug ? g.sug.v : (g.tipo === 'receita' ? 'receita||' : 'despesa||'), { nome: g.nome, t: g.L[0], sugestao: g.sug, aoEscolher: v => aplica(g, v) }); });
    s.querySelectorAll('[data-ltp]').forEach(x => x.onclick = () => { L[+x.dataset.ltp].feito = 'depois'; desenha(); });
    if (s.querySelector('#lt-todas')) s.querySelector('#lt-todas').onclick = () => { for (const g of comSug) { const ag = Date.now(); for (const t of g.L) { aplicaClass(t, g.sug.v); t.upd = ag; } aprendeRegra(nomeOrig(g.L[0]) || g.nome, g.sug.v); g.feito = g.sug.v; feitos += g.L.length; } save(false); desenha(); };
    s.querySelector('#lt-fim').onclick = () => { s.remove(); if (feitos) { save(); toast(feitos + ' lançamento(s) classificados'); } render(); };
  };
  s.addEventListener('click', e => { if ((e.target === s || e.target.closest('[data-fechar]')) && feitos) { save(); render(); } });
  desenha();
}
// ===== seletor de categoria: abas, busca, sugestão, mais usadas, grade e subcategorias =====
const VAZIAS = new Set(['PIX', 'COMPRA', 'COMPRAS', 'PAG', 'PAGAMENTO', 'PAGTO', 'TRANSFERENCIA', 'TRANSF', 'ENVIADO', 'ENVIADA', 'RECEBIDO', 'RECEBIDA', 'DEBITO', 'CREDITO', 'CARTAO', 'LTDA', 'EIRELI', 'COM', 'BRASIL', 'QRCODE', 'CODE', 'PARC', 'PARCELA', 'NACIONAL', 'INTERNACIONAL', 'APROVADA', 'VISA', 'MASTERCARD', 'ELO', 'LOJA', 'LOJAS', 'COMERCIO', 'SERVICOS', 'DOS', 'DAS', 'PARA']);
const chaveNome = n => P.norm(n || '').split(/[^A-Z0-9]+/).filter(w => w.length > 2 && !VAZIAS.has(w) && !/\d/.test(w));
// palpite de categoria: regra do app → o que vocês escolheram para nomes parecidos
function sugereClass(t, nome) {
  const nm = nome || (t && (t.nome || t.desc)) || ''; if (!P.norm(nm)) return null;
  const tp = t && t.valor > 0 ? 'receita' : 'despesa';
  try { const r = P.classify({ desc: (t && t.desc) || nm, valor: (t && t.valor) || -1 }, conta(t && t.conta) || {}, S.regras, S.pessoas);
    if (r && r.cat && r.tipo === tp) return { v: `${r.tipo}|${r.cat}|${r.sub || ''}`, por: 'regra' }; } catch (e) {}
  const W = chaveNome(nm); if (!W.length) return null;
  const cont = new Map();
  for (const x of live()) { if (x === t || !x.cat || x.tipo !== tp) continue; const X = chaveNome(x.nome || x.desc); if (!X.length) continue;
    const comum = W.filter(w => X.includes(w)).length; if (!comum) continue; const sc = comum / Math.max(W.length, X.length); if (sc < 0.5) continue;
    const k = classVal(x); cont.set(k, (cont.get(k) || 0) + sc); }
  const b = [...cont.entries()].sort((a, z) => z[1] - a[1])[0];
  if (b) return { v: b[0], por: 'parecido' };
  // palavras do nome
  if (tp === 'despesa') { const N = ' ' + P.norm(nm).replace(/MERCADO ?PAGO|MERCADO ?LIVRE|MERCADO ?CREDITO/g, '') + ' ';
    for (const [re, v] of PALAVRAS_CAT) if (re.test(N)) { const [, ct, sb] = v.split('|'), c = S.cats.despesa.find(x => x.nome === ct); if (c && (!sb || c.subs.includes(sb))) return { v, por: 'palavra' }; } }
  return null;
}
const PALAVRAS_CAT = [[/MERCAD|MERCEARIA|HORTIFRUT|SACOLAO|EMPORIO/, 'despesa|Mercado e padaria|Mercado'], [/PADARIA|PANIFIC|CONFEITAR/, 'despesa|Mercado e padaria|Padaria'], [/ACOUGUE|CASA DE CARNES|FRIGORIF/, 'despesa|Mercado e padaria|Açougue'],
  [/ GAS |GAS$|^GAS|GAS E AGUA/, 'despesa|Contas da casa|Gás de cozinha'], [/ TIM[ *]| VIVO | CLARO |RECARGA/, 'despesa|Contas da casa|Celular'], [/TELECOM|FIBRA|NET /, 'despesa|Contas da casa|Internet'],
  [/POSTO|COMBUST|PETRO/, 'despesa|Carro|Gasolina'], [/OFICINA|MECANIC|AUTO ?PECA|BORRACHAR/, 'despesa|Carro|Consertos'], [/SORVE|GELATO|ACAI|LANCH|BURG|DOG|PASTEL|SALGAD/, 'despesa|Comer fora|Lanches e sorvete'],
  [/RESTAURANT|CHURRASC|PIZZ|SUSHI|BAR E |BOTEC/, 'despesa|Comer fora|Restaurante'], [/FARMA|DROGA/, 'despesa|Saúde|Farmácia'], [/ODONTO|DENTIS/, 'despesa|Saúde|Dentista'], [/MODA|CONFEC|ROUPA|BOUTIQ/, 'despesa|Vestuário|Roupas'],
  [/CALCAD|SAPAT/, 'despesa|Vestuário|Calçados'], [/BARBEAR|BARBER|CABELEIR|SALAO|ESTETICA/, 'despesa|Beleza|Corte de cabelo']];
PALAVRAS_CAT.forEach(x => { const [tp, ct, sb] = x[1].split('|'); x[1] = mapeiaCat70(...mapeiaCat67(...mapeiaCat(tp, ct, sb))).join('|'); });
// quanto cada grupo pesa nos gastos dos últimos 3 meses (%)
function pesoGrupos() { const desde = P.addDays(today(), -90), g = {}; let tot = 0;
  for (const t of live()) { if (t.data < desde) continue; const q = gasto(t); if (!q) continue; for (const p of partesGasto(t, q)) { const v = -p.v; if (v <= 0) continue; const c = catInfo('despesa', p.cat); const gr = (c && c.grupo) || grupoCat({ nome: p.cat }); g[gr] = (g[gr] || 0) + v; tot += v; } }
  const r = {}; for (const k in g) r[k] = tot ? Math.round(g[k] / tot * 100) : 0; return r; }
function usoClass(tipo) { const desde = P.addDays(today(), -90), m = new Map(); for (const t of live()) if (t.tipo === tipo && t.cat && t.data >= desde) { const k = classVal(t); m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); }
function rotuloClass(v) {
  const [tp, ct, sb] = String(v || '').split('|');
  if (tp === 'pagdivida' && ct && ct[0] === '@') { const c = conta(ct.slice(1)); return 'Pagamento de ' + (c ? c.nome : 'cartão'); }
  if (tp === 'despesa') return ct ? ct + (sb ? ' › ' + sb : '') : 'Sem categoria';
  if (tp === 'receita') return ct || 'Entrada sem categoria';
  if (tp === 'entdivida') return ct ? ct + ' (entrada que é dívida)' : 'Entrada que é dívida';
  if (tp === 'neutro' && ct === 'Descontos e cashback') return 'Desconto ou cashback';
  return { transf: 'Transferência entre contas', pagdivida: 'Pagamento de fatura ou dívida', neutro: 'Ignorar (não conta)' }[tp] || 'Escolher';
}
function iconeClass(v, size = 34) {
  const [tp, ct, sb] = String(v || '').split('|');
  if (tp === 'pagdivida' && ct && ct[0] === '@' && conta(ct.slice(1))) return `<span class="icl" style="width:${size}px;height:${size}px;display:grid;place-items:center">${logoMini(conta(ct.slice(1)), size)}</span>`;
  if (tp === 'neutro' && ct === 'Descontos e cashback') return icBox('discount', '#11935A', size);
  return catIc(tp, ct, size, sb);
}
const gastoSub = (cat, sub) => { let v = 0; for (const t of live()) if (t.tipo === 'despesa' && mesDe(t) === V.mes && filtraQuem(t)) for (const p of partesGasto(t, { cat: t.cat || '', sub: t.sub || '' })) if (p.cat === cat && (sub == null || p.sub === sub)) v -= p.v; return v; };
function escolheClass(atual, op = {}) {
  const [tp0] = String(atual || '').split('|');
  let aba = op.aba || ({ receita: 'receita', entdivida: 'divida', pagdivida: 'divida', transf: 'outros', neutro: 'outros' })[tp0] || (op.valor > 0 ? 'receita' : 'despesa'), aberta = null, q = '';
  const sug = op.sugestao !== undefined ? op.sugestao : sugereClass(op.t, op.nome);
  const s = sheet(`<div class="row between" style="margin-bottom:10px"><h2 style="margin:0">Categoria</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <div class="seg" id="ec-abas">${[['despesa', 'Gasto'], ['receita', 'Entrada'], ['divida', 'Dívida'], ['outros', 'Outros']].map(([k, n]) => `<button data-eca="${k}">${n}</button>`).join('')}</div>
    <div class="busca"><span>${ti('search', 17)}</span><input id="ec-q" placeholder="Buscar categoria ou subcategoria" autocomplete="off"></div>
    <div id="ec-corpo"></div>`);
  const corpo = s.querySelector('#ec-corpo');
  const escolhe = v => { s.remove(); op.aoEscolher(v); };
  const marca = v => v === atual ? ' on' : '';
  const chipV = v => `<button class="chip clchip${marca(v)}" data-ecv="${esc(v)}">${iconeClass(v, 20)}<span>${esc(String(v).split('|')[2] || String(v).split('|')[1] || rotuloClass(v))}</span></button>`;
  const grade = (tipo, L) => `<div class="cgrade">${L.map(c => { const v = `${tipo}|${c.nome}|`, on = String(atual).startsWith(`${tipo}|${c.nome}|`); return `<button class="cgi${on ? ' on' : ''}" ${tipo === 'despesa' && c.subs.length ? `data-ecc="${esc(c.nome)}"` : `data-ecv="${esc(v)}"`}>${catIc(tipo, c.nome, 44)}<span>${esc(c.nome)}</span></button>`; }).join('')}</div>`;
  const linha = (v, sub2 = '', rot) => `<div class="linha${marca(v)}" data-ecv="${esc(v)}" style="cursor:pointer">${iconeClass(v, 32)}<div class="mid"><div class="t" style="font-weight:500">${esc(rot || rotuloClass(v))}</div>${sub2 ? `<div class="s">${sub2}</div>` : ''}</div>${v === atual ? ti('check', 18, 'style="color:var(--acc2)"') : ''}</div>`;
  const desenha = () => {
    s.querySelectorAll('[data-eca]').forEach(x => x.classList.toggle('on', x.dataset.eca === aba && !q));
    let h = '';
    if (q) {
      const Q = P.norm(q), R = [];
      for (const c of S.cats.despesa.filter(c => !c.arq)) { if (P.norm(c.nome).includes(Q)) R.push(`despesa|${c.nome}|`); for (const sb of c.subs) if (P.norm(sb).includes(Q) || P.norm(c.nome).includes(Q)) R.push(`despesa|${c.nome}|${sb}`); }
      for (const t of ['receita', 'entdivida']) for (const c of S.cats[t].filter(c => !c.arq)) if (P.norm(c.nome).includes(Q)) R.push(`${t}|${c.nome}|`);
      for (const c of ordemContas(ativas().filter(ehCart))) if (P.norm(c.nome).includes(Q)) R.push(`pagdivida|@${c.id}|`);
      for (const v of ['transf||', 'neutro||']) if (P.norm(rotuloClass(v)).includes(Q)) R.push(v);
      h = R.length ? `<div class="menu">${R.slice(0, 30).map(v => linha(v)).join('')}</div>` : `<div class="card empty small">Nada com “${esc(q)}”.${aba === 'despesa' || !aba ? '' : ''}</div>`;
      h += `<button class="btn sm full" id="ec-novacat" style="margin-top:8px">${ti('plus', 15)} Criar categoria “${esc(q)}”</button>`;
    } else if (aberta) {
      const c = S.cats.despesa.find(x => x.nome === aberta);
      h = `<div class="row" style="gap:10px;margin:2px 0 8px"><button class="iconbtn" id="ec-volta" aria-label="Voltar" style="box-shadow:none;background:var(--soft)">${ti('chevron-left', 18)}</button>${catIc('despesa', c.nome, 34)}<b style="font-size:16px">${esc(c.nome)}</b></div>
        <div class="menu">${linha(`despesa|${c.nome}|`, 'Sem subcategoria', 'Só ' + c.nome)}${c.subs.map(sb => { const g = gastoSub(c.nome, sb); return linha(`despesa|${c.nome}|${sb}`, g > 0.004 ? brl0(g) + ' em ' + MESC[+V.mes.slice(5) - 1] : '', sb); }).join('')}
        <div class="linha" style="cursor:pointer;color:var(--acc2)" id="ec-novasub"><span style="width:32px;display:grid;place-items:center">${ti('plus', 18)}</span><span class="mid" style="font-weight:600">Nova subcategoria em ${esc(c.nome)}</span></div></div>`;
    } else if (aba === 'despesa' || aba === 'receita') {
      const tipo = aba;
      if (sug && sug.v.startsWith(tipo + '|') && sug.v !== atual) h += `<div class="ecsug" data-ecv="${esc(sug.v)}">${iconeClass(sug.v, 34)}<div class="mid"><div class="t">Sugestão: ${esc(rotuloClass(sug.v))}</div><div class="s">${sug.por === 'regra' ? 'Regra do app para esse nome' : 'Igual a nomes parecidos que vocês já classificaram'}</div></div>${ti('check', 18)}</div>`;
      const U = usoClass(tipo).filter(v => { const [, ct] = v.split('|'); const c = S.cats[tipo].find(x => x.nome === ct); return c && !c.arq; }).slice(0, 6);
      if (U.length) h += `<div class="grupo-t">Mais usadas</div><div class="chips" style="flex-wrap:wrap">${U.map(chipV).join('')}</div>`;
      const vis = S.cats[tipo].filter(c => !c.arq || String(atual).startsWith(`${tipo}|${c.nome}|`));
      if (tipo === 'despesa') { const pct = pesoGrupos(); for (const g of GRUPOS_CAT) { const L = vis.filter(c => grupoCat(c) === g); if (L.length) h += `<div class="grupo-t">${g}${pct[g] ? ` <span class="tiny" style="font-weight:500;text-transform:none;letter-spacing:0">· ${pct[g]}% dos gastos</span>` : ''}</div>` + grade(tipo, L); } }
      else h += `<div class="grupo-t">Todas</div>` + grade(tipo, vis);
      h += `<div class="menu" style="margin-top:12px">${linha(tipo === 'despesa' ? 'despesa||' : 'receita||')}</div>`;
    } else if (aba === 'divida') {
      const CT = ordemContas(ativas().filter(ehCart));
      h += `<div class="grupo-t">Entrou dinheiro que é dívida</div>` + grade('entdivida', S.cats.entdivida.filter(c => !c.arq));
      h += `<div class="grupo-t">Pagamento de cartão ou crédito</div><div class="menu">${CT.map(c => linha(`pagdivida|@${c.id}|`, S.pessoas.length > 1 ? esc(pnome(c.dono)) : '')).join('')}${linha('pagdivida||', 'Fatura, empréstimo ou outra dívida')}</div>`;
    } else {
      h += `<div class="menu">${linha('transf||', 'Entre as contas de vocês. Não é gasto nem entrada.')}${linha('neutro||', 'Pix devolvido, estorno, valor que volta')}${linha('neutro|Descontos e cashback|', 'Economia: não conta como entrada, aparece em “Vocês economizaram”')}</div>`;
    }
    corpo.innerHTML = h;
    corpo.querySelectorAll('[data-ecv]').forEach(x => x.onclick = () => escolhe(x.dataset.ecv));
    corpo.querySelectorAll('[data-ecc]').forEach(x => x.onclick = () => { aberta = x.dataset.ecc; desenha(); });
    const vt = corpo.querySelector('#ec-volta'); if (vt) vt.onclick = () => { aberta = null; desenha(); };
    const ns = corpo.querySelector('#ec-novasub'); if (ns) ns.onclick = () => {
      ns.outerHTML = `<div class="linha"><input class="f" id="ec-sn" placeholder="Nome da subcategoria" style="flex:1"><button class="btn pri sm" id="ec-snok">Criar</button></div>`;
      const inp = corpo.querySelector('#ec-sn'); inp.focus();
      corpo.querySelector('#ec-snok').onclick = () => { const n = inp.value.trim(), c = S.cats.despesa.find(x => x.nome === aberta); if (!n) return; if (!c.subs.some(x => P.norm(x) === P.norm(n))) { c.subs.push(n); S.catsUpd = Date.now(); save(false); } escolhe(`despesa|${c.nome}|${c.subs.find(x => P.norm(x) === P.norm(n))}`); };
    };
    const nc = corpo.querySelector('#ec-novacat'); if (nc) nc.onclick = () => {
      const tipo = aba === 'receita' ? 'receita' : 'despesa', n = q.trim(); if (S.cats[tipo].some(x => P.norm(x.nome) === P.norm(n))) { toast('Essa categoria já existe'); return; }
      S.cats[tipo].push({ nome: n, e: '', cor: CORES_IC[S.cats[tipo].length % CORES_IC.length], subs: [], i: 'tag' }); S.catsUpd = Date.now(); save(false); escolhe(`${tipo}|${n}|`);
    };
  };
  s.querySelectorAll('[data-eca]').forEach(x => x.onclick = () => { aba = x.dataset.eca; aberta = null; q = ''; s.querySelector('#ec-q').value = ''; desenha(); });
  s.querySelector('#ec-q').oninput = e => { q = e.target.value.trim(); aberta = null; desenha(); };
  if (op.abrir && tp0 === 'despesa') { const [, ct] = atual.split('|'); const c = S.cats.despesa.find(x => x.nome === ct); if (c && c.subs.length) aberta = ct; }
  desenha();
}
// troca um <select> de categoria por um botão que abre o seletor (o select continua guardando o valor)
function campoClass(sel, op = {}) {
  if (!sel || sel.dataset.cc) return; sel.dataset.cc = 1; sel.style.display = 'none';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'clsbtn' + (op.compacto ? ' compacto' : '');
  const pinta = () => { const v = sel.value; b.innerHTML = v ? `${iconeClass(v, op.compacto ? 24 : 30)}<span class="nm">${esc(rotuloClass(v))}</span>${ti('chevron-down', 16)}` : `<span class="ic" style="width:${op.compacto ? 24 : 30}px;height:${op.compacto ? 24 : 30}px;background:var(--soft);color:var(--tx3)">${ti('category', 15)}</span><span class="nm muted">${esc(op.vazio || 'Escolher categoria')}</span>${ti('chevron-down', 16)}`; };
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); escolheClass(sel.value, { nome: op.nome ? op.nome() : '', t: op.t ? op.t() : null, valor: op.valor ? op.valor() : -1, abrir: true, aoEscolher: v => { if (![...sel.options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = rotuloClass(v); sel.appendChild(o); } sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); pinta(); } }); };
  sel.insertAdjacentElement('afterend', b); pinta(); sel.addEventListener('change', pinta);
}
// nome limpo do estabelecimento: "PAG*JOSEMARIA 0012" vira "Padaria do José" (a regra de categoria continua pelo nome do extrato)
// o que o importador aprendeu: colunas de CSV ("csv:"), entrada/saída por descrição ("s:") e conta de cada tipo de arquivo ("c:")
function aprendeLeitor(k, v) { if (!k) return; S.leitores = S.leitores || {}; S.leitores[k] = Object.assign({}, v, { upd: Date.now() }); P.leitores = S.leitores; save(false); }
const sigLeitor = res => 'c:' + [res.formato, res.banco || '', res.tipo || '', P.norm(res.cab || '').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)].join('|');
const chaveApelido = desc => P.norm(P.clean(desc || '').nome || '');
const apelidoDe = desc => { const a = (S.apelidos || {})[chaveApelido(desc)]; return a && a.nome ? a.nome : null; };
const nomeOrig = t => (t && t.desc && P.clean(t.desc).nome) || (t && t.nome) || '';
function aprendeRegra(nome, v) {
  const k = P.norm(nome); if (!k || k.length < 3) return;
  // pagamento de um cartão/crédito: o app passa a reconhecer esse nome no extrato como pagamento dele
  if (/^pagdivida\|@/.test(v)) { const c = conta(v.split('|')[1].slice(1)); if (c) { c.pagChaves = [...new Set([...(c.pagChaves || []), k])]; c.upd = Date.now(); } v = 'pagdivida||'; }
  const [tipo, cat, sub] = v.split('|');
  S.regras = S.regras.filter(r => !(r.user && P.norm(r.k) === k));
  // a regra vale só no mesmo sentido: um gasto não vira regra para dinheiro que entra (e vice-versa)
  const sinal = { despesa: -1, pagdivida: -1, receita: 1, entdivida: 1 }[tipo];
  S.regras.push(Object.assign({ k, cat, sub, tipo, user: true, exato: false, upd: Date.now() }, sinal ? { sinal } : {}));
}

// ---- folha (bottom sheet)
let VOLTA_MAIS = false;
function sheet(html, onMount) {
  const bg = document.createElement('div'); bg.className = 'sheetbg';
  let rod = ''; if (HIST_ALVO) { try { rod = rodapeHist(HIST_ALVO[0], HIST_ALVO[1]); } catch (e) {} HIST_ALVO = null; }
  const voltaMais = VOLTA_MAIS; VOLTA_MAIS = false;
  bg.innerHTML = `<div class="sheet"><div class="grab"></div>${voltaMais ? `<button type="button" class="linkbtn" data-voltamais style="margin:0 0 6px;padding:2px 0;display:inline-flex;align-items:center;gap:2px">${ti('chevron-left', 16)} Voltar</button>` : ''}${html}${rod}</div>`;
  bg.addEventListener('click', e => { if (e.target.closest('[data-voltamais]')) { bg.remove(); maisSheet(); return; } if (e.target === bg || e.target.closest('[data-fechar]')) fechaSheet(bg); });
  document.body.appendChild(bg); anima.sheet(bg); if (onMount) onMount(bg); return bg;
}
function confirma(msg, ok, txtOk = 'Confirmar', perigo = true) {
  const s = sheet(`<h2>${esc(msg)}</h2><div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn ${perigo ? 'danger' : 'pri'}" id="cfok">${esc(txtOk)}</button></div>`);
  s.querySelector('#cfok').onclick = () => { s.remove(); ok(); };
}
// lista de contas para escolher, separada nos três grupos (arquivadas só se já for a escolhida)
function opcoesContas(sel) {
  return ['conta', 'cartao', 'credito'].map(g => { const X = ordemContas(S.contas.filter(c => grupoDe(c) === g && (!c.arquivada || c.id === sel))); return X.length ? `<optgroup label="${GRUPOS[g].nome}">${X.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.nome)}${S.pessoas.length > 1 || c.dono === 'casa' ? ' · ' + esc(pnome(c.dono)) : ''}</option>`).join('')}</optgroup>` : ''; }).join('');
}
const contaPadrao = () => { const p = pessoa(S.eu), pr = p && p.contaPrincipal && conta(p.contaPrincipal); if (ativa(pr)) return pr.id; const L = ordemContas(ativas()); return (L.find(c => c.dono === S.eu && c.tipo === 'conta') || L.find(c => c.tipo === 'conta') || L[0] || {}).id; };
function editarTx(t, modo) {
  HIST_ALVO = t && t.id ? ['tx', t.id] : null;
  if (!t && recomecoBloqueia()) return;
  if (!t && !ativas().length) { toast('Cadastre uma conta primeiro'); V.tab = 'ajustes'; V.maisSec = 'g-conta'; render(); return; }
  const novo = !t, tpl = modo && modo.copia;
  const base = t || (tpl ? Object.assign({ id: 'm:' + uid(), data: today(), desc: tpl.nome || tpl.desc, nome: tpl.nome || tpl.desc }, ...['conta', 'valor', 'tipo', 'cat', 'sub', 'obs'].map(k => tpl[k] != null ? { [k]: tpl[k] } : {}), temPartes(tpl) ? { partes: tpl.partes.map(p => Object.assign({}, p)) } : {}) : null) || { id: 'm:' + uid(), conta: contaPadrao(), data: V.mes === mkey(today()) ? today() : V.mes + '-01', valor: 0, desc: '', nome: '', tipo: 'despesa', cat: '', sub: '' };
  if (novo && modo && !tpl) { if (modo.conta && conta(modo.conta)) base.conta = modo.conta; if (modo.pagdiv) Object.assign(base, { tipo: 'pagdivida', cat: '', sub: '' }); }
  const c0 = conta(base.conta) || {};
  const opContas = opcoesContas(base.conta);
  const valAbs = Math.abs(base.valor || 0);
  const ehCt = c0.tipo === 'cartao' || c0.tipo === 'loja';
  const parcInfo = (() => { if (novo) return ''; if (base.contrato) { const K = (base.contratos || [base.contrato]).map(id => (S.contratos || []).find(x => x.id === id)).filter(Boolean), k = K[0];
      const desf = (S.contratos || []).some(c => (c.parcelas || []).some(x => x.pagoTx === base.id));
      return k ? `<div class="campo"><span class="k">${ti('file-invoice', 18)}</span><div class="v" data-fechar data-tab="dividas" style="cursor:pointer"><div class="l">${K.length > 1 ? 'Paga parcelas de ' + K.length + ' dívidas' : 'Dívida'}</div><div>${K.map(x => esc(x.nome)).join(' + ')}${base.parc ? ' · parcela ' + esc(base.parc) : ''}</div>${base.desconto ? `<div class="tiny" style="color:var(--grn)">Desconto por pagar em dia: ${esc(brl(base.desconto))}</div>` : ''}</div>${desf ? `<button class="chip" id="ed-despaga" type="button">Desfazer</button>` : ti('chevron-right', 16)}</div>` : ''; }
    const pm = /^(\d+)\/(\d+)$/.exec(base.parc || '') || [];
    if (ehCart(conta(base.conta)) && base.tipo !== 'pagdivida') return `<div class="campo"><span class="k">${ti('calendar-stats', 18)}</span><div class="v"><div class="l">Parcela</div><div class="row" style="gap:6px;align-items:center;margin-top:2px"><input class="f" id="ed-pk" inputmode="numeric" value="${pm[1] || ''}" style="width:52px;padding:5px 6px;margin:0;text-align:center"><span class="small">de</span><input class="f" id="ed-pn" inputmode="numeric" value="${pm[2] || ''}" style="width:52px;padding:5px 6px;margin:0;text-align:center"><span class="tiny">vazio = à vista</span></div></div></div>`;
    return base.parc ? `<div class="campo"><span class="k">${ti('calendar-stats', 18)}</span><div class="v"><div class="l">Parcela</div><div>${esc(base.parc)}</div></div></div>` : ''; })();
  const usadas = (() => { const n = {}; for (const x of live().slice(-400)) if (x.tipo === 'despesa' && x.cat) { const k = 'despesa|' + x.cat + '|' + (x.sub || ''); n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k); })();
  const contasRap = ordemContas(ativas().filter(c => ['conta', 'beneficio', 'cartao', 'loja'].includes(c.tipo) && !c.oculta)).sort((a, b) => (a.id === base.conta ? 0 : 1) - (b.id === base.conta ? 0 : 1) || (a.dono === S.eu ? 0 : 1) - (b.dono === S.eu ? 0 : 1)).slice(0, 8);
  const sel0 = modo && modo.sinal != null ? modo.sinal : base.valor > 0 ? 1 : -1;
  const jurFat = !novo && typeof base.juros === 'string' ? (() => { const pg = S.tx.find(x => x.id === base.juros); if (!pg) return ''; const A = ((pg.fatura || {}).atrasadas || []).map(id => S.tx.find(x => x.id === id)).filter(Boolean);
    return `<div class="card" style="margin:8px 0;padding:10px 12px"><div class="small" style="font-weight:600;margin-bottom:4px">${ti('alert-triangle', 14, 'style="vertical-align:-2px;color:var(--red)"')} De onde vem este juros</div>
      <div class="tiny">Pagamento de ${esc(brl(-pg.valor))} em ${esc(dshort(pg.data))} (${esc((conta(pg.conta) || {}).nome || '')}) = compras ${esc(brl((pg.fatura || {}).compras || 0))} + juros ${esc(brl(-base.valor))}</div>
      ${A.length ? `<div class="tiny" style="margin-top:6px">Compras pagas depois do vencimento:</div>${A.map(x => `<div class="row between tiny" style="padding:3px 0;border-top:1px solid var(--line)"><span>${esc(x.nome || x.desc)} · venc. ${esc(dshort(x.venc))}</span><b>${P.diffDias(x.pagoEm || pg.data, x.venc)} dia(s) · ${esc(brl(-x.valor))}</b></div>`).join('')}` : ''}</div>`; })() : '';
  const fx0 = novo ? null : fixaDoTx(base), vr0 = base.vencRef || (fx0 && fx0.venc) || '';
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button><b>${novo ? (modo && modo.pagdiv ? 'Paguei dívida ou fatura' : sel0 === 0 ? 'Transferência' : sel0 > 0 ? 'Nova receita' : 'Novo gasto') : 'Editar lançamento'}</b>${novo ? '<span style="width:38px"></span>' : `<button class="iconbtn" id="ed-del" aria-label="Excluir" style="box-shadow:none;background:var(--redbg);color:var(--red)">${ti('trash', 18)}</button>`}</div>
    <div class="seg" id="ed-sinal" style="margin:6px 0 10px"><button class="${sel0 < 0 ? 'on' : ''}" data-s="-1">Saiu dinheiro</button><button class="${sel0 > 0 ? 'on' : ''}" data-s="1">Entrou dinheiro</button>${novo ? `<button class="${sel0 === 0 ? 'on' : ''}" data-s="0">Entre contas</button>` : ''}</div>
    <div style="text-align:center"><div class="tiny">Valor</div><input id="ed-val" class="valorbig" inputmode="decimal" value="${valAbs ? String(valAbs.toFixed(2)).replace('.', ',') : ''}" placeholder="0,00" style="border:0;background:none;width:100%;outline:none;color:var(--${sel0 === 0 ? 'blu' : sel0 > 0 ? 'grn' : 'red'})"></div>
    <div style="text-align:center;margin-bottom:8px"><input class="f" id="ed-nome" value="${esc(base.nome || base.desc)}" placeholder="Descrição (ex.: Padaria)" autocomplete="off" style="text-align:center;border-radius:99px;background:var(--soft);border:0;max-width:300px;display:inline-block;padding:8px 14px"><div id="ed-sug" class="sugs" style="display:none"></div></div>
    ${!novo && base.desc && chaveApelido(base.desc) ? `<div class="row" id="ed-ap-w" style="display:none;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);margin:0 0 8px"><span style="color:var(--acc2)">${ti('pencil', 18)}</span><span class="small" style="flex:1">Sempre chamar “${esc(P.clean(base.desc).nome)}” de “<span id="ed-apn"></span>”</span><button class="tg on" id="ed-ap" type="button" aria-label="Sempre chamar assim"></button></div>` : ''}
    <div id="ed-tr" style="display:none"><label class="l">Saiu de</label><select class="f" id="ed-de">${S.contas.filter(c => ['conta', 'beneficio', 'invest'].includes(c.tipo)).map(c => `<option value="${c.id}" ${c.id === base.conta ? 'selected' : ''}>${esc(c.nome)} · ${esc(pnome(c.dono))} · saldo ${esc(brl(saldoConta(c) || 0))}</option>`).join('')}</select>
      <div style="text-align:center;margin:6px 0 -6px"><button class="iconbtn" id="ed-inv" aria-label="Inverter" style="margin:0 auto;width:32px;height:32px;border-radius:50%;background:var(--blubg);color:var(--blu);box-shadow:none">${ti('arrows-up-down', 16)}</button></div>
      <label class="l">Entrou em</label><select class="f" id="ed-para"><option value="">Escolha</option>${S.contas.filter(c => ['conta', 'beneficio', 'invest'].includes(c.tipo)).map(c => `<option value="${c.id}">${esc(c.nome)} · ${esc(pnome(c.dono))} · saldo ${esc(brl(saldoConta(c) || 0))}</option>`).join('')}</select>
      <div class="orig">Não conta como gasto nem receita. Lança a saída numa conta e a entrada na outra, já ligadas.</div></div>
    ${novo && usadas.length ? `<div class="chips" id="ed-rcat" style="margin-bottom:8px">${usadas.map(k => { const [, c1, s1] = k.split('|'); return `<button class="chip" data-rc="${esc(k)}">${esc(s1 || c1)}</button>`; }).join('')}</div>` : ''}
    <div class="campo" id="ed-clw"><span class="k">${ti('category', 18)}</span><div class="v"><div class="l">Categoria</div><select class="f" id="ed-class" style="border:0;padding:2px 26px 2px 0;background-color:transparent">${opcoesClass(classVal(base))}</select></div></div>
    <div id="ed-div"></div>
    <div class="row" id="ed-lembrar-w" style="display:none;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);margin:4px 0"><span style="color:var(--acc2)">${ti('wand', 18)}</span><span class="small" style="flex:1">Usar sempre esta categoria para “<span id="ed-lnome"></span>”</span><button class="tg on" id="ed-lembrar" type="button" aria-label="Usar sempre"></button></div>
    <div class="campo" id="ed-cw"><span class="k">${ti('building-bank', 18)}</span><div class="v"><div class="l">Conta</div>
      ${novo ? `<div class="chips" id="ed-rconta" style="flex-wrap:wrap;margin:4px 0 0;padding:0">${contasRap.slice(0, 4).map(c => `<button class="chip ${c.id === base.conta ? 'on' : ''}" data-rconta="${c.id}">${esc(c.nome)}${S.pessoas.length > 1 ? ' ' + esc(pnome(c.dono)[0] || '') : ''}</button>`).join('')}<button class="chip" id="ed-outra" type="button">outra…</button></div>` : ''}
      <select class="f" id="ed-conta" style="border:0;padding:2px 26px 2px 0;background-color:transparent;${novo ? 'display:none' : ''}">${opContas}</select></div></div>
    <div class="campo"><span class="k">${ti('calendar', 18)}</span><div class="v"><div class="l">Data</div><input class="f" id="ed-data" type="date" value="${base.data}" style="border:0;padding:2px 0;background:transparent"></div>${novo ? `<button class="chip" data-dia="0">Hoje</button><button class="chip" data-dia="-1">Ontem</button>` : ''}</div>
    <div id="ed-vr-w" style="display:none"><div class="campo"><span class="k">${ti('calendar-event', 18)}</span><div class="v"><div class="l">Conta com vencimento em</div><input class="f" id="ed-vr" type="date" value="${vr0}" style="border:0;padding:2px 0;background:transparent"></div><button class="chip" id="ed-vr-x" type="button" style="${vr0 ? '' : 'display:none'}">Limpar</button></div>
      <div class="tiny" id="ed-vr-info" style="margin:-2px 2px 6px"></div>
      <div class="campo" id="ed-jur-w" style="display:none"><span class="k" style="color:var(--red)">${ti('alert-triangle', 18)}</span><div class="v"><div class="l">Juros e multa por atraso</div><input class="f" id="ed-jur" inputmode="decimal" value="${(typeof base.juros === 'number' && base.juros) ? String((typeof base.juros === 'number' && base.juros).toFixed(2)).replace('.', ',') : ''}" placeholder="0,00" style="border:0;padding:2px 0;background:transparent"></div></div></div>
    ${!novo && ehPixCred(base) ? (() => { const N = nParc(base)[1], tb = base.pixTot || (base.pixBase ? Math.round(base.pixBase * N * 100) / 100 : 0);
      return `<div class="campo"><span class="k">${ti('cash', 18)}</span><div class="v"><div class="l">Valor do Pix, sem juros${N > 1 ? ` (total das ${N} parcelas)` : ''}</div><input class="f" id="ed-pixb" inputmode="decimal" value="${tb ? String(tb.toFixed(2)).replace('.', ',') : ''}" placeholder="quanto chegou para quem recebeu" style="border:0;padding:2px 0;background:transparent"></div></div>
      <div class="tiny" id="ed-pixinfo" style="margin:-2px 2px 6px">${base.pixJuros > 0.004 ? `Juros nesta parcela: <b>${esc(brl(base.pixJuros))}</b>${N > 1 ? ` · na compra toda: <b>${esc(brl(-base.valor * N - tb))}</b>` : ''}${base.pixAdic && base.pixAdic !== 'manual' ? ' · calculado pelo “Valor adicionado” na conta' : ''}` : 'O valor da parcela inclui os juros. Informe quanto foi o Pix para o app separar os juros.'}</div>`; })() : ''}
    <div id="ed-venc-w" style="${ehCt ? '' : 'display:none'}"><div class="campo"><span class="k">${ti('calendar-event', 18)}</span><div class="v"><div class="l">${novo ? '1º vencimento' : 'Vencimento'}</div><input class="f" id="ed-venc" type="date" value="${base.venc || ''}" style="border:0;padding:2px 0;background:transparent"></div>
      ${novo ? `<div style="width:90px"><div class="l tiny">Parcelas</div><input class="f" id="ed-np" inputmode="numeric" value="1" style="padding:6px 8px"></div>` : ''}</div>
      ${novo ? `<div class="chips" id="ed-npc" style="margin:2px 0 2px">${[1, 2, 3, 6, 10, 12].map(n => `<button class="chip ${n === 1 ? 'on' : ''}" data-np="${n}">${n}x</button>`).join('')}</div><div class="seg mini" id="ed-npv" style="margin:4px 0 4px;display:none"><button type="button" class="on" data-npv="tot">Valor é o total</button><button type="button" data-npv="parc">Valor é a parcela</button></div><div class="tiny" id="ed-npres" style="margin:0 2px 6px"></div>` : ''}
      ${!novo && /MEI/.test(base.cat || '') && meiDe(base) ? (m => `<div class="campo"><span class="k">${ti('building-store', 18)}</span><div class="v"><div class="l">MEI</div><div>${esc(m.nome || 'MEI')}${m.dono ? ' · ' + esc(pnome(m.dono)) : ''}</div></div></div>`)(meiDe(base)) : ''}
      ${!novo ? `<div class="campo"><span class="k">${ti('circle-check', 18)}</span><div class="v"><div>Pago</div><div class="tiny">Desligado, fica em "a pagar"</div></div><button class="tg ${pagaT(base) ? 'on' : ''}" id="ed-pago" type="button" aria-label="Pago"></button></div>` : ''}</div>
    ${parcInfo}
    ${base.obs ? `<div class="campo"><span class="k">${ti('notes', 18)}</span><div class="v"><div class="l">Observação</div><input class="f" id="ed-obs" value="${esc(base.obs || '')}" placeholder="Adicionar nota" style="border:0;padding:2px 0;background:transparent"></div></div>` : ''}
    ${!novo ? histLugar(base) : ''}
    ${!novo && base.valor < 0 && base.tipo === 'despesa' && !temPartes(base) ? `<div class="linha" id="ed-reemb" style="cursor:pointer;margin-top:8px;padding:10px 12px;border:1px solid var(--line);border-radius:12px">${icBox('arrow-back-up', '#2F7BE5', 30)}<div class="mid"><div class="t" style="font-weight:600">Vão me devolver</div><div class="s">${base.reemb ? esc(base.reemb.st === 'voltou' ? 'Voltou ' + brl(base.reemb.valor) : base.reemb.st === 'nao' ? 'Não vão devolver · conta como gasto' : 'A receber ' + brl(base.reemb.valor) + (base.reemb.quem ? ' de ' + base.reemb.quem : '')) : 'Marque se alguém vai te pagar de volta'}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div>` : ''}
    ${!novo && base.reembDe ? `<div class="aviso" style="margin-top:8px;background:var(--grnbg);color:var(--grn)">${ti('link', 18)}<span class="tx">Reembolso de “${esc((S.tx.find(y => y.id === base.reembDe) || {}).nome || '')}”. Não conta como entrada.</span><b class="ac" id="ed-rbdes">Desligar</b></div>` : ''}
    ${!novo && base.tipo !== 'transf' ? `<div class="grid2" style="margin-top:8px"><button class="btn sm" id="ed-rep" type="button">${ti('copy', 15)} Repetir hoje</button><button class="btn sm" id="ed-fixa" type="button">${ti('calendar-repeat', 15)} Repetir todo mês</button></div>` : ''}
    ${jurFat}
    ${!novo && base.desc ? `<div class="orig">${ti('file', 13, 'style="vertical-align:-2px"')} No extrato: <span style="color:var(--tx2)">${esc(base.desc)}</span>${base.arq ? '<br>Importado de ' + esc(base.arq) : base.manual ? '<br>Lançado à mão' : ''}</div>` : ''}
    ${!novo ? vinculoTransf(base) : ''}
    ${!novo && base.tipo === 'pagdivida' && base.valor < 0 && !base.contrato && CONTA_TR.includes(c0.tipo) ? (() => { const lig = S.tx.some(x => !x.del && x.pagoPor === base.id), cs = ativas().filter(x => ['cartao', 'loja'].includes(x.tipo)); return !cs.length ? '' : lig ? `<button class="btn full" data-lfat="${esc(base.id)}" style="margin-top:8px">${ti('receipt', 16)} Ver a fatura deste pagamento</button>` : `<div class="card" style="margin:8px 0;padding:10px 12px"><div class="small" style="font-weight:600">Este pagamento ainda não está ligado a uma fatura</div><div class="tiny">Ligue para ver as compras dentro dele.</div><select class="f" id="ed-lfat-c" style="margin-top:6px">${cs.map(x => `<option value="${x.id}" ${x.id === base.cartao ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select><button class="btn sm pri" data-lfat="${esc(base.id)}" style="margin-top:6px">Escolher a fatura</button></div>`; })() : ''}
    ${!novo && !base.contrato && base.valor < 0 && base.tipo !== 'transf' && CONTA_TR.includes(c0.tipo) && (S.contratos || []).some(k => k.tipo !== 'fgts' && (k.parcelas || []).some(x => !x.pago)) ? `<button class="btn full" id="ed-pdiv" style="margin-top:8px">${ti('file-invoice', 16)} Pagou parcela de dívida(s)</button>` : ''}
    ${!novo && CONTA_TR.includes(c0.tipo) ? `<button class="btn full" id="ed-par" data-txt-tr="${base.par || base.cofre ? 'Trocar a outra conta (conta, cofrinho, poupança)' : 'Escolher a outra conta (conta, cofrinho, poupança)'}" style="margin-top:8px;color:var(--blu);${['transf', 'receita', 'despesa'].includes(base.tipo) ? '' : 'display:none'}">${ti('arrows-left-right', 16)} <span>${base.tipo === 'transf' ? (base.par || base.cofre ? 'Trocar a outra conta (conta, cofrinho, poupança)' : 'Escolher a outra conta (conta, cofrinho, poupança)') : 'Virar transferência entre contas'}</span></button>` : ''}
    ${novo ? `<details id="ed-mais" style="margin-top:8px"${modo && modo.pagdiv ? ' open' : ''}><summary class="small" style="cursor:pointer;font-weight:600;color:var(--acc2);list-style:none">${ti('chevron-down', 14, 'style="vertical-align:-2px"')} Mais opções</summary>
      <div class="campo"><span class="k">${ti('circle-check', 18)}</span><div class="v"><div>Pago</div><div class="tiny">Desligado, fica em "a pagar"</div></div><button class="tg ${ehCt ? '' : 'on'}" id="ed-pago" type="button" aria-label="Pago"></button></div>
      <label class="l">Depois de salvar</label>
      <div class="chips" id="ed-pos" style="flex-wrap:wrap;margin:2px 0 4px;padding:0"><button type="button" class="chip ${modo && modo.pagdiv ? '' : 'on'}" data-pos="">Nada</button><button type="button" class="chip" data-pos="reemb">Vão me devolver</button><button type="button" class="chip" data-pos="fixa">Repetir todo mês</button><button type="button" class="chip ${modo && modo.pagdiv ? 'on' : ''}" data-pos="div">Pagou parcela de dívida</button></div>
      <div class="tiny" id="ed-pos-t" style="margin:0 2px 6px"></div></details>` : ''}
    <button class="btn pri full" id="ed-ok" style="margin-top:12px;padding:14px">${novo && sel0 === 0 ? 'Transferir' : 'Salvar'}</button>`);
  let sinal = sel0;
  const marcaSinal = v => { sinal = v; s.querySelectorAll('#ed-sinal button').forEach(x => x.classList.toggle('on', +x.dataset.s === v)); s.querySelector('#ed-val').style.color = `var(--${v === 0 ? 'blu' : v > 0 ? 'grn' : 'red'})`; const ok = s.querySelector('#ed-ok'); if (novo) ok.textContent = v === 0 ? 'Transferir' : 'Salvar'; };
  // entrou/saiu e a classificação andam juntas: entrada vira "Entrada", saída vira "Despesa"
  const modoTr = on => { s.querySelector('#ed-tr').style.display = on ? '' : 'none'; const rc = s.querySelector('#ed-rcat'); if (rc) rc.style.display = on ? 'none' : ''; s.querySelector('#ed-clw').style.display = on ? 'none' : ''; s.querySelector('#ed-cw').style.display = on ? 'none' : ''; const vw = s.querySelector('#ed-venc-w'); if (on && vw) vw.style.display = 'none'; };
  s.querySelectorAll('#ed-sinal button').forEach(b => b.onclick = () => { marcaSinal(+b.dataset.s); modoTr(sinal === 0); if (sinal === 0) return; const c = s.querySelector('#ed-class');
    if (sinal > 0 && /^despesa\|/.test(c.value)) c.value = 'receita||'; else if (sinal < 0 && /^(receita|entdivida)\|/.test(c.value)) c.value = 'despesa||';
    c.dispatchEvent(new Event('change')); });
  const cls = s.querySelector('#ed-class');
  campoClass(cls, { nome: () => s.querySelector('#ed-nome').value.trim() || base.desc, t: () => Object.assign({}, base, { valor: sinal >= 0 ? 1 : -1, nome: s.querySelector('#ed-nome').value.trim() || base.nome }), valor: () => sinal });
  cls.addEventListener('change', () => { if (/^(receita|entdivida)\|/.test(cls.value) && sinal < 0) marcaSinal(1); else if (/^despesa\|/.test(cls.value) && sinal > 0 && !/estorno|devol/i.test(base.desc || '')) marcaSinal(-1); });
  cls.onchange = () => { const n = s.querySelector('#ed-nome').value.trim(); if (!novo && n) { s.querySelector('#ed-lembrar-w').style.display = 'flex'; s.querySelector('#ed-lnome').textContent = n; } };
  s.querySelector('#ed-conta').onchange = e => { const c = conta(e.target.value); s.querySelector('#ed-venc-w').style.display = c && (c.tipo === 'cartao' || c.tipo === 'loja') ? '' : 'none'; s.querySelectorAll('[data-rconta]').forEach(x => x.classList.toggle('on', x.dataset.rconta === e.target.value)); };
  if (sinal === 0) modoTr(true);
  if (novo && sinal !== 0) setTimeout(() => s.querySelector('#ed-val').focus(), 250);
  const lb = s.querySelector('#ed-lembrar'); lb.onclick = () => lb.classList.toggle('on');
  if (s.querySelector('#ed-ap-w')) { const w = s.querySelector('#ed-ap-w'), apb = s.querySelector('#ed-ap'), ni = s.querySelector('#ed-nome'), n0 = base.nome || base.desc;
    apb.onclick = () => apb.classList.toggle('on');
    ni.addEventListener('input', () => { const n = ni.value.trim(); const mostra = n && P.norm(n) !== P.norm(n0); w.style.display = mostra ? 'flex' : 'none'; s.querySelector('#ed-apn').textContent = n; }); }
  // conta paga: de qual vencimento é, se foi em dia ou com atraso, e o juros (calculado pelo valor da conta fixa)
  let jurMao = typeof base.juros === 'number' && base.juros > 0;
  const vrRes = () => { const w = s.querySelector('#ed-vr-w'), cc = conta(s.querySelector('#ed-conta').value);
    const vis = sinal < 0 && !ehCart(cc) && !/^(transf|pagdivida)\|/.test(cls.value); w.style.display = vis ? '' : 'none'; if (!vis) return;
    const vr = s.querySelector('#ed-vr').value, d = s.querySelector('#ed-data').value || today(), nm = s.querySelector('#ed-nome').value.trim();
    const fx = fx0 || (fixaPorNome(nm, 'despesa') ? { f: fixaPorNome(nm, 'despesa') } : null), inf = s.querySelector('#ed-vr-info'), jw = s.querySelector('#ed-jur-w'), ji = s.querySelector('#ed-jur');
    s.querySelector('#ed-vr-x').style.display = vr ? '' : 'none';
    if (!vr) { inf.textContent = fx ? 'Conta fixa “' + fx.f.nome + '”: informe o vencimento se foi paga atrasada ou adiantada.' : ''; jw.style.display = 'none'; return; }
    const at = P.diffDias(d, vr);
    inf.innerHTML = (at > 0 ? `<b style="color:var(--red)">Paga com ${at} dia${at > 1 ? 's' : ''} de atraso</b>` : `<b style="color:var(--grn)">Paga em dia</b>${at < 0 ? ' (' + -at + ' dia' + (at < -1 ? 's' : '') + ' antes)' : ''}`) + (fx ? ' · conta de ' + esc(MES[+vr.slice(5, 7) - 1].toLowerCase()) + ' de “' + esc(fx.f.nome) + '”' : '') + ' · a despesa entra no mês do pagamento';
    jw.style.display = at > 0 ? '' : 'none';
    if (at > 0 && !jurMao) { const j = jurosAtraso(P.money(s.querySelector('#ed-val').value) || 0, d, vr, fx && fx.f); ji.value = j ? String(j.toFixed(2)).replace('.', ',') : ''; ji.placeholder = j === null ? 'informe se teve' : '0,00'; } };
  s.querySelector('#ed-jur').addEventListener('input', () => { jurMao = true; });
  s.querySelector('#ed-vr-x').onclick = () => { s.querySelector('#ed-vr').value = ''; jurMao = false; s.querySelector('#ed-jur').value = ''; vrRes(); };
  ['#ed-vr', '#ed-data', '#ed-val', '#ed-nome'].forEach(id => s.querySelector(id).addEventListener('input', vrRes));
  ['#ed-vr', '#ed-data', '#ed-conta', '#ed-class'].forEach(id => s.querySelector(id).addEventListener('change', vrRes));
  s.querySelectorAll('#ed-sinal button').forEach(b => b.addEventListener('click', vrRes)); vrRes();
  // dividir em categorias (só gasto)
  let partes = temPartes(base) ? base.partes.map(p => Object.assign({}, p)) : null;
  const pintaDiv = () => { const w = s.querySelector('#ed-div'); if (!w) return;
    if (sinal >= 0 || !/^despesa\|/.test(cls.value)) { w.innerHTML = ''; return; }
    w.innerHTML = partes ? `<div class="campo" id="ed-divab" style="cursor:pointer"><span class="k">${ti('arrows-split', 18)}</span><div class="v"><div class="l">Dividido em ${partes.length} categorias</div><div class="small">${partes.map(p => esc(p.sub || p.cat || 'Sem categoria') + ' ' + esc(brl(Math.abs(p.valor)))).join(' · ')}</div></div>${ti('chevron-right', 16)}</div>`
      : `<button class="btn sm full" id="ed-divab" type="button" style="margin:0 0 6px">${ti('arrows-split', 15)} Dividir em categorias</button>`;
    w.querySelector('#ed-divab').onclick = e => { e.preventDefault(); const tot = Math.abs(P.money(s.querySelector('#ed-val').value) || 0); if (!tot) { toast('Preencha o valor primeiro'); return; }
      dividirSheet(tot, partes, cls.value, s.querySelector('#ed-nome').value.trim(), np => { partes = np; if (np) { const p0 = np.slice().sort((a, b) => a.valor - b.valor)[0]; cls.value = 'despesa|' + (p0.cat || '') + '|' + (p0.sub || ''); if (![...cls.options].some(o => o.value === cls.value)) { const o = document.createElement('option'); o.value = cls.value; o.textContent = rotuloClass(cls.value); cls.appendChild(o); } cls.dispatchEvent(new Event('change')); } pintaDiv(); }); }; };
  cls.addEventListener('change', pintaDiv); s.querySelectorAll('#ed-sinal button').forEach(b => b.addEventListener('click', pintaDiv)); pintaDiv();
  s.querySelectorAll('[data-rc]').forEach(x => x.onclick = () => { cls.value = x.dataset.rc; cls.dispatchEvent(new Event('change')); s.querySelectorAll('[data-rc]').forEach(y => y.classList.toggle('on', y === x)); });
  s.querySelectorAll('[data-rconta]').forEach(x => x.onclick = () => { const sc = s.querySelector('#ed-conta'); sc.value = x.dataset.rconta; sc.dispatchEvent(new Event('change')); });
  if (s.querySelector('#ed-outra')) s.querySelector('#ed-outra').onclick = () => { const sc = s.querySelector('#ed-conta'); s.querySelector('#ed-outra').remove(); sc.style.display = ''; sc.style.marginTop = '6px'; sc.focus(); };
  if (novo && !s.querySelector('#ed-rconta .chip.on')) { const sc = s.querySelector('#ed-conta'); if (s.querySelector('#ed-outra')) { s.querySelector('#ed-outra').remove(); sc.style.display = ''; } }
  s.querySelectorAll('[data-dia]').forEach(x => x.onclick = () => { s.querySelector('#ed-data').value = P.addDays(today(), +x.dataset.dia); npRes(); });
  // parcelas: atalhos e resumo (“10x de R$ 38,90 · 1ª vence 05/12”)
  function npRes() {
    const r = s.querySelector('#ed-npres'); if (!r) return;
    const np = Math.max(1, Math.min(48, parseInt(s.querySelector('#ed-np').value) || 1)), v = Math.abs(P.money(s.querySelector('#ed-val').value) || 0), c = conta(s.querySelector('#ed-conta').value);
    s.querySelectorAll('[data-np]').forEach(x => x.classList.toggle('on', +x.dataset.np === np));
    const npv = s.querySelector('#ed-npv'); if (npv) npv.style.display = np > 1 && ehCart(c) ? '' : 'none'; const ehParc = np > 1 && npv && npv.querySelector('.on').dataset.npv === 'parc';
    if (!ehCart(c)) { r.textContent = ''; return; }
    const v1 = s.querySelector('#ed-venc').value || vencDe(c, s.querySelector('#ed-data').value || today());
    const dc = s.querySelector('#ed-data').value || today(), md = melhorDia(c), dd = +dc.slice(8);
    r.textContent = (np > 1 && v ? np + 'x de ' + brl(ehParc ? v : Math.floor(v / np * 100) / 100) + (ehParc ? ' (total ' + brl(v * np) + ')' : '') : np > 1 ? np + ' parcelas' : 'À vista') + (v1 && cobraDe(c) === 'fatura' ? ' · entra na fatura de ' + MES[+v1.slice(5, 7) - 1].toLowerCase() : '') + (v1 ? ' · ' + (np > 1 ? '1ª vence ' : 'vence ') + dshort(v1) : '') + (md ? (dd === md ? ' · melhor dia de compra ✓' : ' · melhor dia: ' + md) : '');
  }
  s.querySelectorAll('[data-np]').forEach(x => x.onclick = () => { s.querySelector('#ed-np').value = x.dataset.np; npRes(); });
  s.querySelectorAll('[data-npv]').forEach(x => x.onclick = () => { s.querySelectorAll('[data-npv]').forEach(y => y.classList.toggle('on', y === x)); npRes(); });
  ['#ed-np', '#ed-val', '#ed-data', '#ed-venc', '#ed-conta'].forEach(id => { const el = s.querySelector(id); if (el) el.addEventListener(id === '#ed-conta' ? 'change' : 'input', npRes); });
  npRes();
  s.querySelectorAll('[data-vtx]').forEach(el => el.onclick = () => { const o = S.tx.find(x => x.id === el.dataset.vtx); if (!o) return; s.remove(); editarTx(o); });
  if (s.querySelector('#ed-inv')) s.querySelector('#ed-inv').onclick = () => { const d = s.querySelector('#ed-de'), p = s.querySelector('#ed-para'); if (!p.value) return; const x = d.value; d.value = p.value; p.value = x; };
  if (s.querySelector('#ed-pago')) { const pg = s.querySelector('#ed-pago'); let tocou = false; pg.onclick = () => { tocou = true; pg.classList.toggle('on'); };
    if (novo) s.querySelector('#ed-conta').addEventListener('change', e => { if (tocou) return; const c = conta(e.target.value); pg.classList.toggle('on', !(c && ehCart(c))); }); } // v68.9: compra no cartão nasce “a pagar” (só fica paga quando a fatura é paga)
  if (novo && s.querySelector('#ed-pos')) { const pt = s.querySelector('#ed-pos-t'), TXT = { reemb: 'Depois de salvar, escolha quem vai devolver e quando.', fixa: 'Depois de salvar, cria a conta fixa com este valor e dia.', div: 'Depois de salvar, marque as dívidas que este pagamento quitou.' };
    s.querySelectorAll('[data-pos]').forEach(x => x.onclick = () => { s.querySelectorAll('[data-pos]').forEach(y => y.classList.toggle('on', y === x)); pt.textContent = TXT[x.dataset.pos] || ''; });
    pt.textContent = modo && modo.pagdiv ? TXT.div : ''; }
  if (s.querySelector('#ed-par')) { cls.addEventListener('change', () => { const bp = s.querySelector('#ed-par'), tp = cls.value.split('|')[0]; bp.style.display = ['transf', 'receita', 'despesa'].includes(tp) ? '' : 'none'; bp.querySelector('span').textContent = tp === 'transf' ? bp.dataset.txtTr : 'Virar transferência entre contas'; });
    s.querySelector('#ed-par').onclick = () => { s.remove(); if (!base.tipo || base.tipo !== 'transf') { aplicaClass(base, 'transf||'); base.travado = true; }
      if (base.par && base.par !== 'fora') { const o = S.tx.find(x => x.id === base.par); if (o && !o.espTransf) { delete o.par; o.upd = Date.now(); } }
      // espelho antigo do cofrinho (do extrato): sai, porque vai ser escolhido de novo
      const esp = S.tx.find(x => x.id === 'esp|' + base.id && !x.del); if (esp) { esp.del = true; esp.upd = Date.now(); }
      delete base.par; delete base.cofre; base.upd = Date.now();
      const nm = base.nome || P.clean(base.desc || '').nome;
      if (!nm || P.norm(nm).length < 4) return resolverTransf([base]);
      const q = sheet(`<h2>Virar transferência</h2><p class="small muted" style="margin:0 0 12px">Sempre que aparecer “${esc(nm)}” no extrato, tratar como transferência entre contas?</p><div class="grid2"><button class="btn" id="vt-uma">Só esta</button><button class="btn pri" id="vt-sempre">Fazer sempre</button></div>`);
      q.querySelector('#vt-uma').onclick = () => { q.remove(); resolverTransf([base]); };
      q.querySelector('#vt-sempre').onclick = () => { q.remove(); aprendeRegra(nm, 'transf||'); const k = P.norm(nm), outros = live().filter(o => o !== base && P.norm(o.nome || '') === k && o.tipo !== 'transf' && !o.travado && CONTA_TR.includes((conta(o.conta) || {}).tipo));
        for (const o of outros) { aplicaClass(o, 'transf||'); o.upd = Date.now(); } pareiaTransf(); save(false); resolverTransf([base].concat(outros.filter(o => !o.par))); }; }; }
  if (!novo) s.querySelector('#ed-del').onclick = () => excluirLanc(base, () => s.remove());
  if (s.querySelector('#ed-rep')) s.querySelector('#ed-rep').onclick = () => { s.remove(); editarTx(null, { copia: base }); };
  if (s.querySelector('#ed-fixa')) s.querySelector('#ed-fixa').onclick = () => { const nm = base.nome || P.clean(base.desc || '').nome, rec = base.valor > 0;
    const ja = fixaPorNome(nm, rec ? 'receita' : 'despesa'); if (ja) { s.remove(); toast('Já existe a conta fixa “' + ja.nome + '”'); editarFixa(ja); return; }
    s.remove(); editarFixa(null, { nome: nm, chave: nomeOrig(base) || nm, valor: Math.abs(base.valor), dia: +base.data.slice(8, 10), tipo: rec ? 'receita' : 'despesa', cat: base.tipo === 'despesa' || base.tipo === 'receita' ? base.cat || '' : '', sub: base.tipo === 'despesa' || base.tipo === 'receita' ? base.sub || '' : '', dono: (conta(base.conta) || {}).dono || S.eu, pagaEm: base.conta }); };
  s.querySelectorAll('[data-hl]').forEach(el => el.onclick = () => { const o = S.tx.find(x => x.id === el.dataset.hl); if (!o) return; s.remove(); editarTx(o); });
  if (s.querySelector('#ed-hab')) s.querySelector('#ed-hab').onclick = () => { const l = s.querySelector('#ed-hlist'), on = l.style.display === 'none'; l.style.display = on ? '' : 'none'; s.querySelector('#ed-hab .chev').style.transform = on ? 'rotate(90deg)' : ''; };
  if (s.querySelector('#ed-reemb')) s.querySelector('#ed-reemb').onclick = () => { s.remove(); reembSheet(base); };
  if (s.querySelector('#ed-rbdes')) s.querySelector('#ed-rbdes').onclick = () => { const o = S.tx.find(y => y.id === base.reembDe); if (o) { desligaReemb(o); o.reemb.st = 'esperando'; } else { Object.assign(base, { tipo: base.tipoAntes || 'receita', cat: base.catAntes || '', sub: base.subAntes || '', upd: Date.now() }); delete base.reembDe; } save(); s.remove(); render(); toast('Desligado'); };
  if (s.querySelector('#ed-hbusca')) s.querySelector('#ed-hbusca').onclick = () => { s.remove(); limpaFiltros(); V.busca = base.nome || base.desc || ''; V.buscaAb = true; V.tab = 'lanc'; render(); };
  // autocomplete: lugares já usados, com categoria, conta e valor de costume
  if (novo && !tpl) { const ni = s.querySelector('#ed-nome'), box = s.querySelector('#ed-sug'); let SG = null;
    const pinta = () => { const q = P.norm(ni.value); if (q.length < 2) { box.style.display = 'none'; return; } SG = SG || lugaresConhecidos();
      const L = SG.filter(x => x.k.includes(q)).sort((a, b) => (b.k.startsWith(q) - a.k.startsWith(q)) || b.n - a.n).slice(0, 5).filter(x => x.k !== q || x.n > 0);
      if (!L.length) { box.style.display = 'none'; return; }
      box.innerHTML = L.map((x, i) => `<div class="sug" data-sg="${i}">${catIc(x.tipo, x.cat, 28, x.sub)}<div class="mid"><div class="t">${esc(x.nome)}</div><div class="s">${esc(x.cat ? x.cat + (x.sub ? ' › ' + x.sub : '') : TIPOS[x.tipo] || '')}${conta(x.conta) ? ' · ' + esc(conta(x.conta).nome) : ''}</div></div><span class="v">${esc(brl(x.valor))}</span></div>`).join('');
      box.style.display = ''; box.querySelectorAll('[data-sg]').forEach(el => el.onclick = () => { const x = L[+el.dataset.sg]; aplicaSug(x); box.style.display = 'none'; }); };
    const aplicaSug = x => { ni.value = x.nome; marcaSinal(x.valor < 0 ? -1 : 1); modoTr(false);
      const cv = x.cls; if (![...cls.options].some(o => o.value === cv)) { const o = document.createElement('option'); o.value = cv; o.textContent = rotuloClass(cv); cls.appendChild(o); } cls.value = cv; cls.dispatchEvent(new Event('change'));
      const sc = s.querySelector('#ed-conta'); if (x.conta && [...sc.options].some(o => o.value === x.conta)) { sc.value = x.conta; sc.dispatchEvent(new Event('change')); }
      const vi = s.querySelector('#ed-val'); if (!P.money(vi.value)) vi.value = String(Math.abs(x.valor).toFixed(2)).replace('.', ',');
      box.style.display = 'none'; npRes(); vrRes(); };
    ni.addEventListener('input', pinta); ni.addEventListener('focus', pinta); ni.addEventListener('blur', () => setTimeout(() => { box.style.display = 'none'; }, 200)); }
  if (s.querySelector('#ed-pdiv')) s.querySelector('#ed-pdiv').onclick = () => { s.remove(); pagarDividasSheet(base); };
  if (s.querySelector('#ed-despaga')) s.querySelector('#ed-despaga').onclick = () => { const snap = JSON.stringify({ tx: S.tx, ct: S.contratos }), ag = Date.now();
    for (const c of S.contratos) { let m = false; for (const x of c.parcelas || []) if (x.pagoTx === base.id) { x.pago = false; delete x.pagoEm; delete x.pagoTx; delete x.desc; m = true; } if (m) { c.upd = ag; ajustaContrato(c); } }
    const jr = S.tx.find(x => x.id === 'jr|' + base.id && !x.del); if (jr) { jr.del = true; jr.upd = ag; } if (base.valorOrig != null) { base.valor = base.valorOrig; delete base.valorOrig; }
    delete base.contrato; delete base.contratos; delete base.desconto; base.desligado = true; base.upd = ag; save(); s.remove(); render();
    toastDesfazer('Pagamento desligado da dívida', () => { const o = JSON.parse(snap); S.tx = o.tx; S.contratos = o.ct; const a2 = Date.now(); S.tx.forEach(x => { if (x.id === base.id || x.id === 'jr|' + base.id) x.upd = a2; }); S.contratos.forEach(c => c.upd = a2); IDX = null; save(); render(); }); };
  // V68.7: conta fechada pede para reabrir antes de mudar valor, data ou conta (ou de lançar dentro do período fechado)
  const itensFech = () => { const q = x => s.querySelector(x), d = (q('#ed-data') || {}).value || today();
    if (novo) return sinal === 0 ? [{ conta: (q('#ed-de') || {}).value, data: d }, { conta: (q('#ed-para') || {}).value, data: d }] : [{ conta: (q('#ed-conta') || {}).value, data: d }];
    const nc = (q('#ed-conta') || {}).value || t.conta, nv = Math.abs(P.money((q('#ed-val') || {}).value || '0'));
    return Math.abs(nv - Math.abs(t.valor)) > 0.004 || d !== t.data || nc !== t.conta ? [{ conta: t.conta, data: t.data }, { conta: nc, data: d }] : []; };
  s.querySelector('#ed-ok').onclick = function okTx(ev) {
    if (!(ev && ev._fechOk)) { const it = itensFech(); if (it.some(x => emFechado(x.conta, x.data))) { guardaFechado(it, () => okTx({ _fechOk: true })); return; } }
    if (novo && sinal === 0) {
      const v = Math.abs(P.money(s.querySelector('#ed-val').value)), de = conta(s.querySelector('#ed-de').value), pa = conta(s.querySelector('#ed-para').value), d = s.querySelector('#ed-data').value || today();
      if (!v) { toast('Preencha o valor'); return; } if (!pa) { toast('Escolha a conta de destino'); return; } if (pa === de) { toast('As contas precisam ser diferentes'); return; }
      const agora = Date.now(), nm = s.querySelector('#ed-nome').value.trim(), base2 = { data: d, tipo: 'transf', cat: '', sub: '', manual: true, travado: true, criado: agora, upd: agora };
      const ia = 'm:' + uid(), ib = 'm:' + uid();
      const a = Object.assign({}, base2, { id: ia, conta: de.id, valor: -v, desc: nm || 'Para ' + pa.nome, nome: nm || 'Para ' + pa.nome + ' · ' + pnome(pa.dono) });
      const b = Object.assign({}, base2, { id: ib, conta: pa.id, valor: v, desc: nm || 'De ' + de.nome, nome: nm || 'De ' + de.nome + ' · ' + pnome(de.dono) });
      if (pa.tipo === 'invest') { a.cat = b.cat = 'Investimento'; a.cofre = pa.id; b.id = 'esp|' + ia; if (!pa.daConta && de.tipo === 'conta') pa.daConta = de.id; }
      else if (de.tipo === 'invest') { a.cat = b.cat = 'Investimento'; b.cofre = de.id; a.id = 'esp|' + ib; }
      else { a.par = b.id; b.par = a.id; }
      S.tx.push(a, b); save(); s.remove(); render(); toast('Transferência lançada'); return;
    }
    const v = P.money(s.querySelector('#ed-val').value);
    const posEl = novo && s.querySelector('#ed-pos .chip.on'), pos = posEl ? posEl.dataset.pos : '';
    const nome = s.querySelector('#ed-nome').value.trim();
    if (!nome || isNaN(v) || v === 0) { toast('Preencha a descrição e o valor'); return; }
    if (partes && sinal < 0 && /^despesa\|/.test(cls.value)) { const sp = partes.reduce((a, p) => a + p.valor, 0); if (Math.abs(sp + Math.abs(v)) > 0.011) { toast('A divisão soma ' + brl(Math.abs(sp)) + ', mas o valor é ' + brl(Math.abs(v)) + '. Ajuste a divisão.'); return; } }
    const t2 = novo ? base : t;
    const antes = classVal(t2);
    let nAp = 0;
    { const w = s.querySelector('#ed-ap-w'); if (w && w.style.display !== 'none' && s.querySelector('#ed-ap').classList.contains('on')) { const k = chaveApelido(t2.desc); if (k) { S.apelidos = S.apelidos || {}; S.apelidos[k] = { nome, upd: Date.now() };
      for (const o of live()) if (o !== t2 && o.desc && chaveApelido(o.desc) === k && o.nome !== nome) { o.nome = nome; o.upd = Date.now(); nAp++; } } } }
    t2.nome = nome; if (novo) t2.desc = nome; t2.valor = sinal * Math.abs(v); t2.data = s.querySelector('#ed-data').value || today();
    t2.conta = s.querySelector('#ed-conta').value; aplicaClass(t2, cls.value);
    if (partes && t2.tipo === 'despesa') t2.partes = partes.map(p => ({ cat: p.cat || '', sub: p.sub || '', valor: Math.round(p.valor * 100) / 100 }));
    else delete t2.partes;
    const eo = s.querySelector('#ed-obs'); if (eo) { const obs = eo.value.trim(); if (obs) t2.obs = obs; else delete t2.obs; }
    { const w = s.querySelector('#ed-vr-w'), vr = s.querySelector('#ed-vr').value, j = P.money(s.querySelector('#ed-jur').value);
      if (w.style.display !== 'none' && vr && t2.tipo === 'despesa') { t2.vencRef = vr; if (t2.data > vr && j > 0.009) t2.juros = Math.round(Math.min(j, Math.abs(t2.valor)) * 100) / 100; else if (typeof t2.juros === 'number') delete t2.juros; }
      else { delete t2.vencRef; if (typeof t2.juros === 'number') delete t2.juros; } }
    { const pb = s.querySelector('#ed-pixb'); if (pb && ehPixCred(t2)) { const v0 = t2.pixTot || (t2.pixBase ? Math.round(t2.pixBase * nParc(t2)[1] * 100) / 100 : 0), vv = P.money(pb.value) || 0;
      if (Math.abs(vv - v0) > 0.009) { const G = grupoPixCred(t2); if (!G.includes(t2)) G.push(t2);
        if (vv > 0) { if (vv > -t2.valor * nParc(t2)[1] + 0.01) { toast('O valor do Pix não pode ser maior que a soma das parcelas'); return; } poeJurosPix(G, vv, 'manual', Date.now()); }
        else { for (const o of G) { delete o.pixAdic; delete o.pixBase; delete o.pixJuros; delete o.pixTot; o.upd = Date.now(); } jurosPixCredito(); } } } }
    const pg = s.querySelector('#ed-pago'); if (pg) { if (pg.classList.contains('on')) { if (!pagaT(t2)) { delete t2.aberto; t2.quitada = true; } } else { t2.aberto = true; delete t2.quitada; if (t2.pagoPor) { delete t2.pagoEm; delete t2.pagoPor; delete t2.pagoAuto; } } }
    if (!novo && s.querySelector('#ed-pk')) { const k = parseInt(s.querySelector('#ed-pk').value), n = parseInt(s.querySelector('#ed-pn').value); if (n > 1 && k >= 1 && k <= n) t2.parc = k + '/' + n; else if (!s.querySelector('#ed-pk').value.trim() && !s.querySelector('#ed-pn').value.trim()) delete t2.parc; }
    const c = conta(t2.conta); const ve = s.querySelector('#ed-venc').value;
    t2.venc = c && (c.tipo === 'cartao' || c.tipo === 'loja') ? (ve || vencDe(c, t2.data) || undefined) : undefined;
    t2.upd = Date.now();
    let n = 0;
    const np = novo ? Math.max(1, Math.min(48, parseInt((s.querySelector('#ed-np') || {}).value) || 1)) : 1;
    if (novo && np > 1 && c && (c.tipo === 'cartao' || c.tipo === 'loja')) {
      const ehParc = !!s.querySelector('[data-npv="parc"].on'), tot = ehParc ? Math.round(Math.abs(t2.valor) * np * 100) / 100 : Math.abs(t2.valor), cada = ehParc ? Math.abs(t2.valor) : Math.floor(tot / np * 100) / 100, v0 = t2.venc || t2.data;
      const compra = 'cp:' + uid();
      for (let i = 0; i < np; i++) {
        const vi = i === np - 1 ? Math.round((tot - cada * (np - 1)) * 100) / 100 : cada;
        S.tx.push(Object.assign({}, t2, { id: 'm:' + uid(), valor: -vi, data: addMeses(t2.data, i), venc: addMeses(v0, i), parc: (i + 1) + '/' + np, compra, partes: undefined, criado: Date.now(), upd: Date.now(), travado: true }, i > 0 || addMeses(v0, i) >= today() ? { quitada: undefined, aberto: true } : {})); // parcela que ainda vai vencer não nasce paga
      }
      save(); s.remove(); render(); toast(np + ' parcelas criadas'); return;
    }
    if (novo) { t2.criado = Date.now(); S.tx.push(t2); }
    if (!novo && cls.value !== antes && !t2.partes && s.querySelector('#ed-lembrar').classList.contains('on')) {
      aprendeRegra(nomeOrig(t2) || nome, cls.value);
      const k = P.norm(nome);
      // só os do mesmo sentido (saiu/entrou) e nunca transferências ou pagamentos já ligados
      for (const o of live()) if (o !== t2 && P.norm(o.nome) === k && classVal(o) !== cls.value && !o.travado && Math.sign(o.valor) === Math.sign(t2.valor) && o.tipo !== 'transf' && !o.contrato && !(o.tipo !== 'pagdivida' && ehCart(conta(o.conta) || {}) && P.classify({ desc: o.desc, valor: o.valor, fitid: '' }, conta(o.conta), [], S.pessoas).auto === 'limite')) { aplicaClass(o, cls.value); o.upd = Date.now(); n++; }
    }
    t2.travado = true;
    if (t2.ligMao) try { conciliaFaturas(); } catch (e) { console.warn(e); } // v70.4: pagamento do crédito por compra editado: acerta a data das compras e os juros
    if (!novo && t2.manual && t2.tipo === 'transf') { const o = S.tx.find(x => !x.del && (x.id === t2.par || x.id === 'esp|' + t2.id || 'esp|' + x.id === t2.id)); if (o && o.manual !== false) { o.valor = -t2.valor; o.data = t2.data; o.upd = Date.now(); } }
    save(); s.remove(); render(); toast(n || nAp ? `Salvo. ${Math.max(n, nAp)} lançamento(s) iguais atualizados` : 'Salvo');
    if (novo && pos) setTimeout(() => {
      if (pos === 'reemb') { if (t2.valor < 0 && t2.tipo === 'despesa' && !temPartes(t2)) reembSheet(t2); else toast('Só um gasto sem divisão pode ter reembolso'); }
      else if (pos === 'fixa') { const rec = t2.valor > 0, ja = fixaPorNome(nome, rec ? 'receita' : 'despesa'); if (ja) { toast('Já existe a conta fixa “' + ja.nome + '”'); editarFixa(ja); } else editarFixa(null, { nome, chave: nomeOrig(t2) || nome, valor: Math.abs(t2.valor), dia: +t2.data.slice(8, 10), tipo: rec ? 'receita' : 'despesa', cat: t2.tipo === 'despesa' || t2.tipo === 'receita' ? t2.cat || '' : '', sub: t2.tipo === 'despesa' || t2.tipo === 'receita' ? t2.sub || '' : '', dono: (conta(t2.conta) || {}).dono || S.eu, pagaEm: t2.conta }); }
      else if (pos === 'div') { if (t2.valor < 0 && (S.contratos || []).some(k => k.tipo !== 'fgts' && (k.parcelas || []).some(x => !x.pago))) pagarDividasSheet(t2); else toast('Não há parcela de dívida em aberto para ligar'); }
    }, 350);
  };
  // v68.9: parcela de uma compra: perguntar o alcance (só esta, esta e as próximas, todas) quando muda nome, categoria ou valor
  if (!novo && t && t.compra) { const corpo = s.querySelector('#ed-ok').onclick;
    s.querySelector('#ed-ok').onclick = function (ev) {
      const irmas = live().filter(o => o.compra === t.compra && o.id !== t.id), q = x => s.querySelector(x);
      const nv = Math.abs(P.money((q('#ed-val') || {}).value || '0')), mudouV = Math.abs(nv - Math.abs(t.valor)) > 0.004, mudouN = ((q('#ed-nome') || {}).value || '').trim() !== (t.nome || ''), mudouC = q('#ed-class') && q('#ed-class').value !== classVal(t);
      if (!irmas.length || !(mudouV || mudouN || mudouC)) return corpo.call(this, ev);
      escopoParcela(t, 'mudar', esc => { corpo.call(this, ev); if (esc === 'so') return; const k0 = parcDe(t).k, ag = Date.now(); let n = 0;
        for (const o of irmas) { const k = parcDe(o) ? parcDe(o).k : 0; if (esc === 'prox' && k < k0) continue; if (pagaT(o) && mudouV) continue;
          if (mudouN) o.nome = t.nome; if (mudouC) { o.tipo = t.tipo; o.cat = t.cat; o.sub = t.sub; o.travado = true; } if (mudouV && k !== 1) o.valor = t.valor; o.upd = ag; n++; }
        save(); render(); toast('Também mudou ' + n + ' parcela' + (n === 1 ? '' : 's')); });
    }; }
}
// v68.9: alcance numa compra parcelada
function escopoParcela(t, acao, ok) {
  const p = parcDe(t), irmas = live().filter(o => o.compra === t.compra), ks = irmas.map(o => parcDe(o).k).sort((a, b) => a - b);
  const prox = ks.filter(k => k >= p.k), todas = ks;
  const lista = L => L.length === 1 ? 'a ' + L[0] + 'ª' : (L.length <= 4 ? L.join(', ') : L[0] + ' a ' + L[L.length - 1]);
  const sh = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">${esc(t.nome || t.desc)} · parcela ${p.k} de ${p.n}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">${acao === 'apagar' ? 'Apagar' : 'Mudar'} quais parcelas desta compra?</p>
    <div class="escopos"><button class="escopo" data-esc="so"><b>Só esta parcela</b><span>A ${p.k}ª de ${p.n}</span></button>
    ${prox.length > 1 || acao === 'apagar' ? `<button class="escopo" data-esc="prox"><b>Esta e as próximas</b><span>${acao === 'apagar' ? 'Parcelas ' + lista(prox) + ' e as que ainda não vieram (a compra para aqui)' : 'Parcelas ' + lista(prox)}</span></button>` : ''}
    ${todas.length > 1 ? `<button class="escopo" data-esc="todas"><b>Todas as parcelas</b><span>Parcelas ${lista(todas)}${acao === 'apagar' ? ' e as que ainda não vieram' : ''}</span></button>` : ''}</div>`);
  sh.querySelectorAll('[data-esc]').forEach(b => b.onclick = () => { sh.remove(); ok(b.dataset.esc); });
}
// v68.9: parcelas que o app não soube juntar (duas compras possíveis): você decide
function juntarParcelaSheet(t) {
  const c = conta(t.conta), p = parcDe(t); if (!c || !p) return;
  const G = new Map(); for (const o of live()) if (o.conta === c.id && o.compra && parcDe(o) && parcDe(o).n === p.n) { const g = G.get(o.compra) || { id: o.compra, L: [] }; g.L.push(o); G.set(o.compra, g); }
  const cands = [...G.values()].filter(g => !g.L.some(o => parcDe(o).k === p.k));
  const sh = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">De qual compra é esta parcela?</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">${esc(t.nome || t.desc)} · ${p.k}/${p.n} · ${esc(brl(-t.valor))} · ${esc(c.nome)}</p>
    <div class="escopos">${cands.map(g => `<button class="escopo" data-jc="${esc(g.id)}"><b>${esc(g.L[0].nome || g.L[0].desc)}</b><span>${g.L.map(o => parcDe(o).k + '/' + p.n + ' ' + brl(-o.valor)).join(' · ')}</span></button>`).join('')}
    <button class="escopo" data-jc=""><b>É outra compra</b><span>Fica separada das outras</span></button></div>`);
  sh.querySelectorAll('[data-jc]').forEach(b => b.onclick = () => { sh.remove(); t.compra = b.dataset.jc || 'cp:' + uid(); delete t.compraDuvida; t.upd = Date.now(); IDX = null; save(); render(); toast('Parcela ligada'); const prox = live().find(o => o.compraDuvida && !o.compra); if (prox) setTimeout(() => juntarParcelaSheet(prox), 300); });
}

// lugares já usados (pelo nome): a categoria, a conta e o valor mais comuns, para o autocomplete
function lugaresConhecidos() {
  const M = new Map(); const L = live().filter(t => (t.tipo === 'despesa' || t.tipo === 'receita') && (t.nome || t.desc)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 3000);
  for (const t of L) { const nm = t.nome || t.desc, k = P.norm(nm); if (k.length < 2) continue; let g = M.get(k); if (!g) { g = { k, nome: nm, n: 0, cls: {}, contas: {}, vals: [], tipo: t.tipo, cat: '', sub: '' }; M.set(k, g); }
    g.n++; const cv = classVal(t); g.cls[cv] = (g.cls[cv] || 0) + 1; g.contas[t.conta] = (g.contas[t.conta] || 0) + 1; if (g.vals.length < 5) g.vals.push(t.valor); }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
  return [...M.values()].map(g => { const cv = top(g.cls), [tipo, cat, sub] = cv.split('|'), v = g.vals.slice().sort((a, b) => a - b); return Object.assign(g, { cls: cv, tipo, cat: cat || '', sub: sub || '', conta: top(g.contas), valor: v[Math.floor(v.length / 2)] }); });
}
// histórico do lugar: quanto gastou ali no ano, quantas vezes e a média
function histLugar(t) {
  const k = P.norm(t.nome || t.desc || ''); if (k.length < 2 || !['despesa', 'receita'].includes(t.tipo)) return '';
  const ano = t.data.slice(0, 4), L = live().filter(x => x.tipo === t.tipo && x.data.slice(0, 4) === ano && P.norm(x.nome || x.desc || '') === k).sort((a, b) => b.data.localeCompare(a.data));
  if (L.length < 2) return '';
  const tot = Math.abs(L.reduce((a, x) => a + x.valor, 0)), med = tot / L.length;
  return `<div class="campo" id="ed-hab" style="cursor:pointer;margin-top:4px"><span class="k">${ti('history', 18)}</span><div class="v"><div class="l">${t.tipo === 'receita' ? 'Recebido' : 'Gasto'} aqui em ${ano}</div><div class="small">${t.tipo === 'receita' ? 'Recebeu' : 'Você gastou'} <b>${esc(brl(tot))}</b> em ${L.length} vezes · média ${esc(brl(med))}</div></div><span class="chev" style="transition:transform .2s">${ti('chevron-right', 16)}</span></div>
    <div id="ed-hlist" style="display:none;margin:0 0 6px 30px">${L.slice(0, 8).map(x => `<div class="row between small" ${x.id !== t.id ? `data-hl="${esc(x.id)}" style="padding:6px 0;cursor:pointer;border-top:1px solid var(--line)"` : 'style="padding:6px 0;border-top:1px solid var(--line);font-weight:600"'}><span>${esc(dshort(x.data))} · ${esc((conta(x.conta) || {}).nome || '')}</span><span>${esc(brl(Math.abs(x.valor)))}</span></div>`).join('')}
    <button class="btn sm" id="ed-hbusca" type="button" style="margin-top:4px">${ti('search', 14)} Ver todos${L.length > 8 ? ' (' + L.length + ')' : ''}</button></div>`;
}
// marcar à mão: este pagamento quitou a parcela de uma ou mais dívidas; o app calcula desconto (pago em dia, valor menor) ou juros
function pagarDividasSheet(t) {
  const A = -t.valor, N = P.norm((t.desc || '') + ' ' + (t.nome || ''));
  const C = (S.contratos || []).filter(c => c.tipo !== 'fgts' && (c.parcelas || []).some(x => !x.pago)).map(c => ({ c, x: parcelaPara(c, t.data) || (c.parcelas || []).find(x => !x.pago) })).filter(q => q.x);
  const bate = q => (q.c.chaves || []).some(k => { k = P.norm(k); return k.length >= 3 && N.includes(k); });
  const sel = new Set(C.filter(bate).map(q => q.c.id));
  if (!sel.size) { const um = C.find(q => Math.abs(q.x.valor - A) <= q.x.valor * 0.2); if (um) sel.add(um.c.id); }
  const s = sheet(`<div class="row between"><h2 style="margin:0">Pagou parcela de dívida</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:4px 0 10px">${esc(t.nome || t.desc)} · ${esc(dshort(t.data))} · <b>${esc(brl(A))}</b>. Marque as dívidas que este pagamento quitou.</p>
    <div class="menu">${C.map(q => `<div class="linha" data-pdc="${q.c.id}" style="cursor:pointer"><span class="ck" style="color:var(--acc2)">${ti(sel.has(q.c.id) ? 'square-check' : 'square', 22)}</span><div class="mid"><div class="t">${esc(q.c.nome)} <span class="tiny">${esc(pnome(q.c.dono) || '')}</span></div><div class="s">Parcela ${q.c.parcelas.indexOf(q.x) + 1}/${q.c.parcelas.length} · vence ${esc(dshort(q.x.venc))}</div></div><div class="v">${esc(brl(q.x.valor))}</div></div>`).join('')}</div>
    <div class="card" id="pd-res" style="margin:10px 0 0;padding:10px 12px"></div>
    <button class="btn pri full" id="pd-ok" style="margin-top:12px;padding:14px">Confirmar</button>`);
  const res = () => { const Q = C.filter(q => sel.has(q.c.id)), soma = Math.round(Q.reduce((a, q) => a + q.x.valor, 0) * 100) / 100, dif = Math.round((soma - A) * 100) / 100;
    const ultV = Q.reduce((m, q) => q.x.venc > m ? q.x.venc : m, ''), emDia = Q.length && t.data <= P.addDays(ultV, 3);
    s.querySelector('#pd-res').innerHTML = !Q.length ? '<span class="small muted">Nenhuma dívida marcada.</span>' : `<div class="row between small"><span>Parcelas</span><b>${esc(brl(soma))}</b></div><div class="row between small"><span>Pago</span><b>${esc(brl(A))}</b></div>
      ${dif > 0.009 ? `<div class="row between small" style="color:var(--grn)"><span>Desconto${emDia ? ' por pagar em dia' : ''}</span><b>${esc(brl(dif))}</b></div>` : dif < -0.009 ? `<div class="row between small" style="color:var(--red)"><span>${emDia ? 'Pago a mais' : 'Juros e multas'}</span><b>${esc(brl(-dif))}</b></div>` : '<div class="small" style="color:var(--grn)">Valor exato</div>'}
      ${dif > soma * 0.3 ? '<div class="tiny" style="color:var(--amb);margin-top:4px">Desconto alto: confira se marcou as dívidas certas.</div>' : ''}`;
    s.querySelector('#pd-ok').disabled = !Q.length; };
  s.querySelectorAll('[data-pdc]').forEach(el => el.onclick = () => { const id = el.dataset.pdc; if (sel.has(id)) sel.delete(id); else sel.add(id); el.querySelector('.ck').innerHTML = ti(sel.has(id) ? 'square-check' : 'square', 22); res(); });
  res();
  s.querySelector('#pd-ok').onclick = () => { const Q = C.filter(q => sel.has(q.c.id)); if (!Q.length) return;
    const snap = JSON.stringify({ tx: S.tx, ct: S.contratos }), ag = Date.now();
    const r = pagaParcelas(t, Q, ag); t.travado = true; delete t.desligado;
    // aprende o nome do extrato: da próxima vez liga sozinho
    const nm = nomeOrig(t); if (nm && P.norm(nm).length >= 3) for (const q of Q) { q.c.chaves = q.c.chaves || []; if (!q.c.chaves.some(k => P.norm(k) === P.norm(nm))) q.c.chaves.push(nm); }
    save(); s.remove(); render();
    toastDesfazer(Q.length + ' parcela(s) baixada(s)' + (r.dif > 0.009 ? ' · desconto ' + brl(r.dif) : r.dif < -0.009 && !r.emDia ? ' · juros ' + brl(-r.dif) : ''), () => { const o = JSON.parse(snap); S.tx = o.tx; S.contratos = o.ct; const a2 = Date.now(); S.tx.forEach(x => { if (x.id === t.id || x.id === 'jr|' + t.id) x.upd = a2; }); S.contratos.forEach(c => c.upd = a2); IDX = null; save(); render(); }); };
}
// dividir um gasto em várias categorias: partes com categoria e valor; a soma tem que fechar com o total
function dividirSheet(total, atuais, clsAtual, nome, aoSalvar) {
  const r2 = v => Math.round(v * 100) / 100;
  let L = atuais ? atuais.map(p => ({ cat: p.cat || '', sub: p.sub || '', v: Math.abs(p.valor) })) : (() => { const [, ct, sb] = String(clsAtual || '').split('|'); return [{ cat: ct || '', sub: sb || '', v: total }, { cat: '', sub: '', v: 0 }]; })();
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Dividir ${esc(brl(total))}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">Cada parte entra na sua categoria no resumo e no orçamento. O saldo não muda.</p>
    <div id="dv-l"></div><button class="btn sm full" id="dv-add" type="button" style="margin-top:6px">${ti('plus', 15)} Adicionar parte</button>
    <div class="tiny" id="dv-res" style="margin:10px 2px;text-align:center"></div>
    <div class="grid2">${atuais ? '<button class="btn" id="dv-tira">Desfazer divisão</button>' : '<button class="btn" data-fechar>Cancelar</button>'}<button class="btn pri" id="dv-ok">Salvar divisão</button></div>`);
  const res = () => { const sm = r2(L.reduce((a, p) => a + (p.v || 0), 0)), f = r2(total - sm), el = s.querySelector('#dv-res');
    el.innerHTML = Math.abs(f) < 0.006 ? `<span style="color:var(--grn)">${ti('circle-check', 14, 'style="vertical-align:-2px"')} Fecha certinho</span>` : f > 0 ? `Falta dividir <b>${esc(brl(f))}</b>` : `<span style="color:var(--red)">Passou <b>${esc(brl(-f))}</b> do total</span>`; return f; };
  const desenha = () => {
    s.querySelector('#dv-l').innerHTML = L.map((p, i) => { const v = `despesa|${p.cat}|${p.sub}`; return `<div class="row" style="gap:8px;margin-bottom:8px"><button class="clsbtn compacto" data-dvc="${i}" type="button" style="flex:1;min-width:0">${p.cat ? iconeClass(v, 24) : `<span class="ic" style="width:24px;height:24px;background:var(--soft);color:var(--tx3)">${ti('category', 14)}</span>`}<span class="nm${p.cat ? '' : ' muted'}">${esc(p.cat ? rotuloClass(v) : 'Escolher categoria')}</span></button>
      <input class="f" data-dvv="${i}" inputmode="decimal" value="${p.v ? String(r2(p.v).toFixed(2)).replace('.', ',') : ''}" placeholder="0,00" style="width:96px;text-align:right">${L.length > 2 ? `<button class="iconbtn" data-dvx="${i}" type="button" aria-label="Tirar parte" style="box-shadow:none;width:30px;height:30px">${ti('x', 15)}</button>` : ''}</div>`; }).join('');
    s.querySelectorAll('[data-dvc]').forEach(b => b.onclick = () => { const p = L[+b.dataset.dvc]; escolheClass(`despesa|${p.cat}|${p.sub}`, { aba: 'despesa', nome, t: { valor: -1, nome, desc: nome }, abrir: true, aoEscolher: v => { const [tp, ct, sb] = v.split('|'); if (tp !== 'despesa') { toast('Na divisão, cada parte é um gasto'); return; } p.cat = ct || ''; p.sub = sb || ''; desenha(); } }); });
    s.querySelectorAll('[data-dvv]').forEach(inp => inp.oninput = () => { L[+inp.dataset.dvv].v = Math.abs(P.money(inp.value) || 0); res(); });
    s.querySelectorAll('[data-dvx]').forEach(b => b.onclick = () => { L.splice(+b.dataset.dvx, 1); desenha(); });
    res(); };
  s.querySelector('#dv-add').onclick = () => { const f = r2(total - L.reduce((a, p) => a + (p.v || 0), 0)); L.push({ cat: '', sub: '', v: f > 0 ? f : 0 }); desenha(); };
  if (s.querySelector('#dv-tira')) s.querySelector('#dv-tira').onclick = () => { s.remove(); aoSalvar(null); };
  s.querySelector('#dv-ok').onclick = () => {
    const U = L.filter(p => p.v > 0.004);
    if (U.length < 2) { toast('Divida em pelo menos 2 partes com valor'); return; }
    if (U.some(p => !p.cat)) { toast('Escolha a categoria de cada parte'); return; }
    if (Math.abs(res()) > 0.006) { toast('A soma das partes tem que dar ' + brl(total)); return; }
    s.remove(); aoSalvar(U.map(p => ({ cat: p.cat, sub: p.sub, valor: -r2(p.v) })));
  };
  desenha();
}


// ===== v70.1: animações. Curtas e sem atrasar nada; com “reduzir movimento” ligado no celular, nada se mexe =====
const MOV = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// Motion (MIT, motion.dev): mola da folha e da troca de tela. Sem ele, o navegador faz a mesma animação mais simples
if (MOV) { const sm = document.createElement('script'); sm.src = 'motion.js?v=' + VERSAO; sm.async = true; document.head.appendChild(sm); }
const mola = (el, kf, opt) => { if (!MOV || !el) return null; try { if (window.Motion && Motion.animate) return Motion.animate(el, kf, Object.assign({ type: 'spring', stiffness: 420, damping: 36 }, opt || {})); } catch (e) {}
  const k = Object.entries(kf), fr = [{}, {}]; for (const [p, v] of k) { const css = p === 'y' ? (x => `translateY(${typeof x === 'number' ? x + 'px' : x})`) : p === 'scale' ? (x => `scale(${x})`) : null; const pp = css ? 'transform' : p; fr[0][pp] = css ? css(v[0]) : v[0]; fr[1][pp] = css ? css(v[1]) : v[1]; }
  return el.animate(fr, { duration: (opt && opt.ms) || 300, easing: 'cubic-bezier(.2,.9,.25,1.15)' }); };
function fechaSheet(bg) { if (!bg || !document.body.contains(bg)) return; const sh = bg.querySelector('.sheet'); if (!MOV || !sh) { bg.remove(); return; }
  bg.style.pointerEvents = 'none'; bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  const a = sh.animate([{ transform: getComputedStyle(sh).transform === 'none' ? 'translateY(0)' : getComputedStyle(sh).transform }, { transform: 'translateY(105%)' }], { duration: 220, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' });
  a.onfinish = () => bg.remove(); setTimeout(() => bg.remove(), 400); }
const anima = {
  // folha sobe com mola; arrastar para baixo (pela alça, ou pela folha quando ela está no topo) fecha
  sheet(bg) { const sh = bg.querySelector('.sheet'); if (!sh) return; if (MOV && window.Motion) { sh.style.animation = 'none'; mola(sh, { y: ['100%', 0] }); }
    let y0 = null, dy = 0, t0 = 0, puxa = false;
    sh.addEventListener('touchstart', e => { const g = e.target.closest('.grab'); if (!g && (sh.scrollTop > 0 || e.target.closest('input,select,textarea,.logolib,[contenteditable],.swacts'))) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); puxa = !!g; }, { passive: true });
    sh.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (!puxa && (dy < 6 || sh.scrollTop > 0)) { if (dy < 0) y0 = null; return; } puxa = true; if (e.cancelable) e.preventDefault(); sh.style.transform = `translateY(${Math.max(0, dy)}px)`; }, { passive: false });
    sh.addEventListener('touchend', () => { if (y0 == null || !puxa) { y0 = null; return; } const v = dy / Math.max(1, Date.now() - t0); y0 = null; puxa = false;
      if (dy > 110 || (dy > 40 && v > .6)) fechaSheet(bg); else { const de = dy; sh.style.transform = ''; mola(sh, { y: [de, 0] }); } });
    segs(bg); },
  // número grande conta até o valor
  conta(el) { if (!MOV || !el) return; const txt = el.textContent, m = txt.match(/(−|-)?\s*R\$\s*([\d.]+),(\d{2})/); if (!m) return; const v = +(m[2].replace(/\./g, '') + '.' + m[3]) * (m[1] ? -1 : 1); if (!(Math.abs(v) > 1)) return;
    const html = el.innerHTML, t0 = performance.now(), dur = 650; el.style.fontVariantNumeric = 'tabular-nums';
    const passo = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); if (p < 1 && document.body.contains(el)) { el.textContent = brl(v * e); requestAnimationFrame(passo); } else el.innerHTML = html; };
    requestAnimationFrame(passo); },
};
// marcador que desliza nas abas (seg): guarda a posição de cada uma para a próxima tela desenhada
const SEGPOS = new Map();
function segs(raiz) { if (!MOV) return; (raiz || document).querySelectorAll('.seg').forEach((sg, i) => posSeg(sg, (raiz && raiz.id) || 'app', i)); }
function posSeg(sg, raiz, i) { const on = sg.querySelector(':scope>button.on'); let ind = sg.querySelector(':scope>.segind'); if (!on) { if (ind) ind.remove(); sg.classList.remove('ind'); return; }
  const k = raiz + '|' + i + '|' + sg.children.length, x = on.offsetLeft, w = on.offsetWidth; if (!w) return;
  if (!ind) { ind = document.createElement('span'); ind.className = 'segind'; sg.prepend(ind); const ant = SEGPOS.get(k); if (ant && ant.x !== x) { ind.style.transition = 'none'; ind.style.width = ant.w + 'px'; ind.style.transform = `translateX(${ant.x}px)`; ind.offsetWidth; ind.style.transition = ''; } }
  sg.classList.add('ind'); ind.style.width = w + 'px'; ind.style.transform = `translateX(${x}px)`; SEGPOS.set(k, { x, w }); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.seg>button'); if (b) setTimeout(() => { const sg = b.parentNode; if (document.body.contains(sg)) { const r = sg.closest('.sheet') ? sg.closest('.sheetbg') : null; const L = [...(r || document).querySelectorAll('.seg')]; posSeg(sg, r ? (r.id || 'app') : 'app', L.indexOf(sg)); } }, 0); }, true);
// troca de tela: entrada em cascata, barras que enchem, número que conta e a tela que cresce a partir do que foi tocado
let ULT_TELA = null, ULT_MES = null, TOQUE = null;
document.addEventListener('pointerdown', e => { const a = e.target.closest && e.target.closest('[data-maissec],[data-abreemp],[data-mcver],[data-cartaod],[data-credab],[data-contr],[data-irpat],[data-irmes],.dvl,[data-tab]'); TOQUE = a && !a.closest('.nav') ? { x: e.clientX, y: e.clientY, t: Date.now() } : null; }, true);
document.addEventListener('click', e => { const m = e.target.closest && e.target.closest('[data-mes],[data-ano]'); if (m) V._dirMes = +(m.dataset.mes || m.dataset.ano) > 0 ? 1 : -1; }, true);
{ const render0 = render;
  render = function () { render0.apply(this, arguments);
    const app = $('#app'); if (!app) return; const tela = V.tab + '|' + (V.maisSec || ''), mes = V.tab === 'ano' ? String(V.ano) : V.mes;
    if (MOV && ULT_TELA !== null) {
      if (tela !== ULT_TELA) { app.classList.remove('mes-prox', 'mes-ant'); app.classList.remove('gema-entra'); app.offsetWidth; app.classList.add('gema-entra'); clearTimeout(render._te); render._te = setTimeout(() => app.classList.remove('gema-entra'), 1300);
        app.querySelectorAll('.hero .big, .hero2 .big, .cmhero .big').forEach(el => anima.conta(el));
        if (TOQUE && Date.now() - TOQUE.t < 600) { app.style.transformOrigin = `${TOQUE.x}px ${TOQUE.y + window.scrollY}px`; const a = mola(app, { scale: [.94, 1], opacity: [.4, 1] }, { stiffness: 360, damping: 30 }); TOQUE = null; if (a && a.finished) a.finished.then(() => { app.style.transformOrigin = ''; }).catch(() => {}); }
        metasBatidas(); }
      else if (mes !== ULT_MES && V._dirMes) { app.classList.remove('gema-entra', 'mes-prox', 'mes-ant'); app.offsetWidth; app.classList.add(V._dirMes > 0 ? 'mes-prox' : 'mes-ant'); clearTimeout(render._tm); render._tm = setTimeout(() => app.classList.remove('mes-prox', 'mes-ant'), 500); }
    }
    V._dirMes = 0; ULT_TELA = tela; ULT_MES = mes; segs(app); };
}
// meta batida: confete uma vez por meta
function metasBatidas() { if (!MOV || V.tab !== 'metas') return; let vistas = {}; try { vistas = JSON.parse(localStorage.getItem('gema-metas-ok') || '{}'); } catch (e) {}
  const novas = (S.metas || []).filter(m => m.id && !vistas[m.id] && m.alvo > 0 && progressoMeta(m).pct >= 100); if (!novas.length) return;
  novas.forEach(m => { vistas[m.id] = Date.now(); }); try { localStorage.setItem('gema-metas-ok', JSON.stringify(vistas)); } catch (e) {}
  confete(); toast(novas.length > 1 ? novas.length + ' metas batidas!' : 'Meta batida: ' + (novas[0].nome || '')); }
function confete() { if (!MOV) return; const cores = ['#E5A100', '#7FAE3A', '#2F6DB5', '#D6404A', '#6D5FD9', '#EC6FA6'], W = window.innerWidth;
  for (let i = 0; i < 36; i++) { const d = document.createElement('i'); d.className = 'confete'; d.style.background = cores[i % cores.length]; d.style.left = (W / 2 + (Math.random() - .5) * 80) + 'px'; d.style.top = '38%'; document.body.appendChild(d);
    const dx = (Math.random() - .5) * W * .9, dy = 160 + Math.random() * 320, r = (Math.random() - .5) * 720;
    d.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx * .6}px,${-120 - Math.random() * 100}px) rotate(${r / 2}deg)`, opacity: 1, offset: .35 }, { transform: `translate(${dx}px,${dy}px) rotate(${r}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => d.remove(); } }
// Extrato: arrastar o lançamento para a esquerda mostra Editar e Excluir
{ let el = null, x0 = 0, y0 = 0, dx = 0, modo = null, aberto = null;
  const fecha = (r, anim = true) => { if (!r) return; const ac = r.parentNode && r.parentNode.querySelector(':scope>.swacts'); r.style.transition = anim ? 'transform .22s ease' : ''; r.style.transform = ''; setTimeout(() => { if (ac && r.style.transform === '') ac.remove(); r.classList.remove('swrow'); r.style.transition = ''; }, 240); if (aberto === r) aberto = null; };
  document.addEventListener('touchstart', e => { const r = e.target.closest && e.target.closest('#lista-lanc .linha[data-tx]'); if (aberto && r !== aberto && !e.target.closest('.swacts')) fecha(aberto); if (!r || V.sel || !MOV && false) { el = null; return; } el = r; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; modo = null; }, { passive: true });
  document.addEventListener('touchmove', e => { if (!el) return; const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!modo) { if (Math.abs(mx) < 10 && Math.abs(my) < 10) return; modo = Math.abs(mx) > Math.abs(my) * 1.3 && mx < 0 || (aberto === el && Math.abs(mx) > Math.abs(my)) ? 'x' : 'y';
      if (modo === 'x') { const t = S.tx.find(x => x.id === el.dataset.tx); if (!t) { el = null; return; } const pai = el.parentNode; if (getComputedStyle(pai).position === 'static') pai.style.position = 'relative'; pai.style.overflow = 'hidden';
        if (!pai.querySelector(':scope>.swacts')) { const ac = document.createElement('div'); ac.className = 'swacts'; ac.style.top = el.offsetTop + 'px'; ac.style.height = el.offsetHeight + 'px'; ac.style.bottom = 'auto';
          ac.innerHTML = `<button type="button" data-swed style="background:#2F6DB5">${ti('pencil', 18)}Editar</button><button type="button" data-swdel style="background:#D6404A">${ti('trash', 18)}Excluir</button>`;
          ac.querySelector('[data-swed]').onclick = ev => { ev.stopPropagation(); fecha(el || aberto); editarTx(t); };
          ac.querySelector('[data-swdel]').onclick = ev => { ev.stopPropagation(); const r = aberto; fecha(r); excluirLanc(t, () => render()); };
          pai.appendChild(ac); }
        el.classList.add('swrow'); } }
    if (modo !== 'x') return; if (e.cancelable) e.preventDefault(); dx = Math.min(0, Math.max(-170, mx + (aberto === el ? -136 : 0))); el.style.transition = ''; el.style.transform = `translateX(${dx}px)`; }, { passive: false });
  document.addEventListener('touchend', () => { if (!el || modo !== 'x') { el = null; return; } const r = el; el = null; r._swipe = Date.now();
    if (dx < -60) { r.style.transition = 'transform .25s cubic-bezier(.3,1.3,.5,1)'; r.style.transform = 'translateX(-136px)'; aberto = r; } else fecha(r); });
  // depois de arrastar, o toque não abre o lançamento
  document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('#lista-lanc .linha[data-tx]'); if (r && r._swipe && Date.now() - r._swipe < 400) { e.stopPropagation(); e.preventDefault(); } if (r && aberto === r && !e.target.closest('.swacts')) { e.stopPropagation(); e.preventDefault(); fecha(r); } }, true); }
