'use strict';
(window.GEMA_PARTES = window.GEMA_PARTES || {})['telas-mais'] = VERSAO;
// ================= IMPORTAR =================
let pdfjsPronto = null, xlsxPronto = null;
function carregaScript(src) { return new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => err(new Error('Não consegui carregar ' + src)); document.head.appendChild(s); }); }
function pdfjs() {
  if (!pdfjsPronto) pdfjsPronto = carregaScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js').then(() => carregaScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js')).then(() => window.pdfjsLib);
  return pdfjsPronto;
}
function xlsx() { if (!xlsxPronto) xlsxPronto = carregaScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js').then(() => window.XLSX); return xlsxPronto; }
// Monta linhas de texto a partir do PDF, com 3+ espaços entre colunas
async function pdfLines(pdf) {
  const out = [];
  let yOff = 0;
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({
      x: i.transform[4], y: vp.height - i.transform[5], w: i.width, s: i.str, h: Math.abs(i.transform[3]) || 8,
    }));
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const rows = [];
    for (const it of items) {
      const r = rows.find(r => Math.abs(r.y - it.y) < Math.max(2.5, it.h * 0.35));
      if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] });
    }
    rows.sort((a, b) => a.y - b.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      let text = '', end = null;
      for (const it of r.items) {
        if (end !== null) {
          const gap = it.x - end;
          const cw = it.h * 0.5;
          text += gap > cw * 1.6 ? '   ' : (gap > cw * 0.15 && !text.endsWith(' ') && !it.s.startsWith(' ') ? ' ' : '');
        }
        text += it.s;
        end = it.x + it.w;
      }
      out.push({ y: r.y + yOff, text: text.replace(/\s+$/, '') });
    }
    yOff += vp.height + 50;
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = pdfLines;


async function lerArquivo(file) {
  const nome = file.name || 'arquivo';
  const ext = (nome.split('.').pop() || '').toLowerCase();
  const buf = await file.arrayBuffer();
  const head = new TextDecoder('latin1').decode(buf.slice(0, 600));
  if (/^(png|jpe?g|webp|heic|heif|gif|bmp)$/.test(ext) || /^image\//.test(file.type || '')) {
    const el = document.querySelector('#ocr-prog');
    const texto = await lerPrint(file, pct => { const x = document.querySelector('#ocr-prog'); if (x) x.textContent = pct + '%'; });
    return P.parsePrint(texto, new Date().getFullYear(), nome, diaDoArquivo(file));
  }
  if (ext === 'pdf' || head.startsWith('%PDF')) {
    const lib = await pdfjs();
    const pdf = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const lines = await pdfLines(pdf);
    const r = P.parsePDF(lines, new Date().getFullYear());
    if (r && !r.contrato) { r.cab = lines.slice(0, 30).map(l => l.text).join('\n'); const ag = P.norm(r.cab).match(/AGENCIA:?\s*(\d+)\s*CONTA:?\s*([\d-]+)/); if (ag && !r.ag) { r.ag = ag[1]; r.cc = ag[2]; } }
    return r;
  }
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('\uFFFD')) text = new TextDecoder('latin1').decode(buf);
  if (ext === 'ofx' || ext === 'qfx' || /<OFX>|OFXHEADER/i.test(text)) return P.parseOFX(text);
  if (ext === 'xlsx' || ext === 'xls') {
    const X = await xlsx(); const wb = X.read(buf, { type: 'array' });
    return P.parseCSV(X.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: ';' }));
  }
  return P.parseCSV(text);
}
// de quem é o arquivo: nome do arquivo, titular no cabeçalho, salário/Pix para si mesmo (CPF) e agência/conta cadastradas
const sigConta = (ag, cc) => { const a = String(ag || '').replace(/\D/g, '').replace(/^0+/, ''), c = String(cc || '').replace(/\D/g, '').replace(/^0+/, ''); return a && c ? 'AG' + a + 'C' + c : null; };
const sigMesma = (x, y) => { if (!x || !y) return false; if (x === y) return true; const [a1, c1] = x.slice(2).split('C'), [a2, c2] = y.slice(2).split('C'); return a1 === a2 && c1.length > 3 && c2.length > 3 && (c1.startsWith(c2) || c2.startsWith(c1)); };
const contaPorSig = sig => sig ? S.contas.filter(c => sigMesma(sigConta(c.agencia, c.numero), sig)) : [];
const nomesDe = p => [p.nome, ...(p.aliases || [])].map(x => P.norm(x || '')).filter(x => x.length >= 4);
function cpfBate(p, N) { const k = String(p.cpf6 || '').replace(/\D/g, ''); if (k.length !== 6) return false; const D = N.replace(/[^\d.*•X-]/g, ' ');
  return (N.match(/\d{11}/g) || []).some(d => d.slice(3, 9) === k) || (D.match(/\d{3}\.\d{3}/g) || []).some(d => d.replace('.', '') === k) || (N.match(/\d{3}\.\d{3}\.\d{3}-\d{2}/g) || []).some(d => d.replace(/\D/g, '').slice(3, 9) === k); }
function donoDoArquivo(res, nomeArq) {
  const pts = {}; const F = P.norm(nomeArq || ''), C = P.norm(res.cab || '');
  for (const p of S.pessoas) {
    let n = 0; const primeiro = (P.norm(p.nome || '').split(' ')[0] || '');
    if (primeiro.length >= 3 && new RegExp('\\b' + primeiro + '\\b').test(F)) n += 10;
    if (nomesDe(p).some(a => C.slice(0, 300).includes(a))) n += 6;
    for (const r of (res.rows || []).slice(0, 400)) { const N = P.norm(r.desc || ''); if (/SALARIO|PIX PARA SI|MESMA TITULARIDADE/.test(N) && (nomesDe(p).some(a => N.includes(a)) || cpfBate(p, N))) n += 3; }
    pts[p.id] = n;
  }
  const L = Object.entries(pts).sort((a, b) => b[1] - a[1]);
  return L.length && L[0][1] > 0 && (L.length < 2 || L[0][1] > L[1][1]) ? L[0][0] : null;
}
function adivinhaConta(res, nomeArq) {
  if (res.acctKey) { const c = S.contas.find(c => (c.chaves || []).includes(res.acctKey)); if (c) return c.id; }
  const pg = contaPorSig(sigConta(res.ag, res.cc)); if (pg.length === 1) return pg[0].id;
  const tipos = res.tipo === 'loja' ? ['loja', 'cartao'] : res.tipo === 'cartao' ? ['cartao', 'loja'] : res.tipo === 'beneficio' ? ['beneficio'] : res.tipo === 'invest' ? ['invest'] : ['conta'];
  const cand = S.contas.filter(c => !c.arquivada && tipos.includes(c.tipo) && res.banco && P.norm(c.banco) === P.norm(res.banco));
  const dono = donoDoArquivo(res, nomeArq);
  // dono do arquivo conhecido: nunca cai na conta de outra pessoa (o Sicredi do Gessiano não vai para o Sicredi da Maria)
  const ach = dono ? (cand.find(c => c.dono === dono) || {}).id : ((res.tipo === 'invest' ? (cand.length === 1 ? cand[0] : null) : cand.find(c => c.dono === S.eu) || cand[0]) || {}).id;
  if (ach) return ach;
  if (dono) return '';
  const ap = (S.leitores || {})[sigLeitor(res)]; return ap && conta(ap.conta) ? ap.conta : '';
}
// v68.1: Pix com o nome de vocês e um CNPJ (ex.: MEI da Maria): pergunta se é o MEI, em vez de deixar sem dono
function sugestaoMei(res) {
  const ja = (S.meiChaves || []).map(k => P.norm(k).replace(/\D/g, '')).filter(k => k.length >= 6), no = V.meiNao || (V.meiNao = new Set());
  const out = new Map();
  for (const r of res.rows) {
    const m = String(r.desc || '').match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/); if (!m || no.has(m[0])) continue;
    const dig = m[0].replace(/\D/g, ''); if (ja.some(k => dig.includes(k))) continue;
    const N = P.norm(r.desc), dono = S.pessoas.find(q => [q.nome, ...(q.aliases || [])].some(x => { const A = P.norm(x || ''); return A.length > 3 && N.includes(A); }));
    if (!dono) continue;
    const o = out.get(m[0]) || { cnpj: m[0], dono: dono.id, n: 0, v: 0 }; o.n++; o.v += Math.abs(r.valor); out.set(m[0], o);
  }
  return [...out.values()];
}
document.addEventListener('click', e => {
  const sim = e.target.closest('[data-meisim]'), nao = e.target.closest('[data-meinao]'); if (!sim && !nao) return;
  const I = V.imp; if (!I) return;
  if (nao) { (V.meiNao = V.meiNao || new Set()).add(nao.dataset.meinao); return rImportar(); }
  const k = sim.dataset.meisim; S.meiChaves = [...(S.meiChaves || []), k]; P.meiChaves = S.meiChaves; S.cfgUpd = Object.assign(S.cfgUpd || {}, { mei: Date.now() });
  const sit = I.sit; V.imp = montaPrevia(I.res, I.contaId, I.nomeArq); if (sit) V.imp.sit = sit; save(false); rImportar(); toast('MEI registrado: esses Pix passam a contar como aporte no MEI');
}, true);
function montaPrevia(res, contaId, nomeArq) {
  const c = conta(contaId);
  // lido pelo leitor geral: entrada/saída que vocês já corrigiram antes vale de novo
  for (const r of res.rows) if (r.geral && !r._sinalMao) { const a = (S.leitores || {})['s:' + chaveApelido(r.desc)]; if (a && a.s) { r.valor = a.s * Math.abs(r.valor); delete r.confira; } }
  // apagado em "Apagar dados" pode ser importado de novo; apagado um a um, não
  const ids = new Set(S.tx.filter(t => !t.del).flatMap(t => t.extId ? [t.id, t.extId] : [t.id]));
  // lançados à mão (ainda sem o extrato): o mesmo valor na mesma conta, até 3 dias, é o mesmo lançamento
  const manuais = live().filter(t => t.conta === contaId && /^m:/.test(t.id) && !t.extId && !t.ajuste && !t.cofre);
  // excluídos antes: aparecem na prévia, desmarcados, para trazer de volta se quiser
  const excl = new Set(S.tx.filter(t => t.del && !t.zerado && !/^(esp|tr|jr)\|/.test(t.id) && !t.juros).map(t => t.id));
  const naLoja = c && (c.tipo === 'loja' || c.tipo === 'cartao') ? live().filter(t => t.conta === contaId && t.venc) : [];
  const usados = new Set();
  // Nubank repete o mesmo código (FITID) em todas as parcelas da compra: a parcela 2/3 tinha o mesmo id da 1/3 e era tida como repetida
  const porId = new Map(S.tx.map(t => [t.id, t])), vistos = new Map();
  const linhas = res.rows.map(r => {
    let id = contaId + '|' + r.fitid;
    { const pr = P.clean(r.desc).parc, ex = porId.get(id), ja = vistos.get(id);
      if (pr && ((ex && ex.parc && ex.parc !== pr) || (ja && ja !== pr))) id += '#' + pr;
      if (!vistos.has(id)) vistos.set(id, pr || ''); }
    if (!ids.has(id) && c && (c.tipo === 'conta' || c.tipo === 'invest')) {
      // movimento de cofrinho lançado à mão antes: o do extrato não entra de novo
      const ig = live().find(t => t.conta === contaId && !usados.has(t.id) && (c.tipo === 'invest' ? /^esp\||^tr\|/.test(t.id) : t.manual && t.cofre) && Math.abs(t.valor - r.valor) < 0.006 && Math.abs(P.diffDias(t.data, r.data)) <= 2);
      if (ig) { usados.add(ig.id); ids.add(id); r._igual = ig.id; }
    }
    if (!ids.has(id) && manuais.length) { const ig = manuais.filter(t => !usados.has(t.id) && Math.abs(t.valor - r.valor) < 0.006 && Math.abs(P.diffDias(t.data, r.data)) <= 3).sort((a, b) => Math.abs(P.diffDias(a.data, r.data)) - Math.abs(P.diffDias(b.data, r.data)))[0];
      if (ig) { usados.add(ig.id); ids.add(id); r._igual = ig.id; r._manual = true; }
      else { const qs = manuais.find(t => !usados.has(t.id) && Math.sign(t.valor) === Math.sign(r.valor) && Math.abs(t.valor - r.valor) <= Math.abs(t.valor) * 0.1 && Math.abs(P.diffDias(t.data, r.data)) <= 3); if (qs) r._quase = qs.id; } }
    if (!ids.has(id) && r.venc && naLoja.length) { const ig = naLoja.find(t => !usados.has(t.id) && t.venc === r.venc && Math.abs(t.valor - r.valor) < 0.011); if (ig) { usados.add(ig.id); ids.add(id); r._igual = ig.id; } }
    const cl = P.classify(r, c, S.regras, S.pessoas);
    const cln = P.clean(r.desc); { const ap = apelidoDe(r.desc); if (ap) cln.nome = ap; }
    // parcela 2/3, 3/3…: usa o nome e a categoria da parcela anterior da mesma compra (o print às vezes corta letras: "ueca" em vez de "Cueca")
    { const pm = /^(\d+)\/(\d+)$/.exec(cln.parc || ''), v0 = r.venc || r.data;
      if (pm && +pm[1] > 1 && c && (c.tipo === 'loja' || c.tipo === 'cartao')) {
        const ant = live().filter(t => t.conta === contaId && t.parc && Math.abs(t.valor - r.valor) < 0.025).map(t => ({ t, m: /^(\d+)\/(\d+)$/.exec(t.parc) })).filter(x => x.m && x.m[2] === pm[2] && +x.m[1] < +pm[1] && mkey(x.t.venc || x.t.data) === mkey(addMeses(v0, -(+pm[1] - +x.m[1])))).sort((a, b) => +b.m[1] - +a.m[1])[0];
        if (ant) { if (P.qualNome(ant.t.nome) >= P.qualNome(cln.nome) - 2) cln.nome = ant.t.nome || cln.nome; if (ant.t.cat && (!cl.cat || cl.auto !== 'manual')) { cl.tipo = ant.t.tipo; cl.cat = ant.t.cat; cl.sub = ant.t.sub; } } } }
    // nome cortado no começo ("bacate…", "5 Cuecas…"): procura a mesma compra já lançada nesta conta com o nome inteiro
    if (c && (c.tipo === 'loja' || c.tipo === 'cartao') && cln.nome && P.qualNome(cln.nome) < 1000) { const k = P.norm(cln.nome).replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (k.length >= 8) { const o = live().find(t => t.conta === contaId && t.nome && P.qualNome(t.nome) >= 1000 && P.norm(t.nome).replace(/[^A-Z0-9]/g, '').includes(k)); if (o) cln.nome = o.nome; } }
    const ex = !ids.has(id) && excl.has(id);
    const ileg = !P.dataOk(r.data) || !!r.semValor;
    return { r, id, dup: ids.has(id), excluido: ex, ilegivel: ileg, sel: !ids.has(id) && !ex && !ileg, tipo: cl.tipo, cat: cl.cat, sub: cl.sub, auto: cl.auto, espelho: cl.espelho, nome: cln.nome, meio: cln.meio, parc: cln.parc };
  });
  // estorno/Pix no crédito do Nubank: o lançamento ":reversal" e o original (mesmo código) não contam
  const porFit = new Map(linhas.map(l => [String(l.r.fitid), l]));
  for (const l of linhas) {
    const m = String(l.r.fitid || '').match(/^(.*):reversal$/i); if (!m || l.dup) continue;
    const o = porFit.get(m[1]);
    if (o && o.auto === 'limite') continue;
    const limite = d => /VALOR ADICIONADO NA CONTA POR CARTAO/.test(P.norm(d || ''));
    // Pix no crédito: "Valor adicionado" é dinheiro do limite (entrada que é dívida) e o Pix enviado vale normalmente
    if (o && !o.dup && (limite(o.r.desc) || limite(l.r.desc))) { const ad = limite(o.r.desc) ? o : l, px = ad === o ? l : o; Object.assign(ad, { tipo: 'entdivida', cat: 'Limite do cartão', sub: '', auto: 'limite', espelho: undefined });
      const cl = P.classify({ desc: px.r.desc, valor: px.r.valor }, c, S.regras, S.pessoas); Object.assign(px, { tipo: cl.tipo, cat: cl.cat, sub: cl.sub, auto: cl.auto, espelho: cl.espelho }); continue; }
    if (!o && limite(l.r.desc)) { Object.assign(l, { tipo: 'entdivida', cat: 'Limite do cartão', sub: '', auto: 'limite', espelho: undefined }); continue; }
    if (o && !o.dup) { if (o.tipo !== 'neutro') Object.assign(o, { tipo: 'neutro', cat: '', sub: '', auto: 'estorno', espelho: undefined }); }
    else if (!o) { const ex = S.tx.find(t => t.id === contaId + '|' + m[1] && !t.del); if (ex && limite(ex.desc)) continue; if (ex && ex.tipo !== 'neutro' && !ex.travado) l.parTx = ex.id; }
  }
  for (const l of linhas) if (/^(CREDITO|DEBITO) EM CONTA$/.test(P.norm(l.nome))) l.confira = true;
  // Pix devolvido: a devolução e o Pix original viram "Ignorar"
  const jaTem = live().filter(t => t.conta === contaId && !t.travado).map(t => ({ t, valor: t.valor, data: t.data, desc: t.desc }));
  const cands = linhas.filter(l => !l.dup).map(l => ({ l, valor: l.r.valor, data: l.r.data, desc: l.r.desc })).concat(jaTem);
  for (const l of linhas) {
    if (l.dup || !P.isDevol(l.r.desc)) continue;
    Object.assign(l, { tipo: 'neutro', cat: '', sub: '', auto: 'devol', espelho: undefined });
    const o = P.achaOriginal({ valor: l.r.valor, data: l.r.data, desc: l.r.desc }, cands);
    if (!o) continue;
    o._par = 1;
    if (o.l) Object.assign(o.l, { tipo: 'neutro', cat: '', sub: '', auto: 'devol' }); else l.parTx = o.t.id;
  }
  // v67.6: situação da fatura (paga ou em aberto) é escolhida aqui; vencimento nunca vale como pagamento
  for (const l of linhas) l.pago = !!(l.r.pago || l.r.pagoEm);
  let sit = '';
  if (c && ehCart(c)) { const comMarca = res.rows.some(r => r.pago || r.pagoEm || r.aberto); const hoje = today();
    if (comMarca) sit = res.rows.every(r => r.pago || r.pagoEm) ? 'tudo' : res.rows.every(r => !r.pago && !r.pagoEm) ? 'aberto' : 'parte';
    else if (res.rows.every(r => (r.venc || vencDe(c, r.data) || hoje) >= hoje)) sit = 'aberto'; }
  return { res, contaId, nomeArq, linhas, sit, sitArq: !!sit && res.rows.some(r => r.pago || r.pagoEm || r.aberto) };
}
function rImportar() {
  const I = V.imp;
  let h = cabecalho('Importar', false, false);
  if (!I) {
    h += `<div class="drop" id="drop">${ic('up')}<div style="font-weight:700;margin-top:6px">Escolher arquivos</div><div class="small muted">Extrato OFX, CSV ou Excel · fatura, extrato ou contrato em PDF · prints</div></div>
    <div class="card" style="margin-top:14px"><h2>Como baixar em cada banco</h2>
    <div class="menu small" style="box-shadow:none;margin:0">
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'Nubank' })}<div class="mid"><b>Nubank</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Conta: Extrato → ícone de compartilhar → OFX. Cartão: fatura → Exportar fatura (CSV) pelo e-mail.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'Sicredi' })}<div class="mid"><b>Sicredi</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Extrato → período → Exportar em CSV ou OFX.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'Inter' })}<div class="mid"><b>Inter</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Extrato → Exportar → OFX ou CSV.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'Mercado Pago' })}<div class="mid"><b>Mercado Pago</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Sua atividade → Extrato da conta → PDF ou CSV. O dinheiro guardado no cofrinho vai sozinho para a conta de investimento. Rendimentos do cofrinho: print de “Movimentações do cofrinho”.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'BônusCred' })}<div class="mid"><b>BônusCred e Riachuelo</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Baixe o extrato ou a fatura em PDF.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer">${logoBanco({ banco: 'Shopee' })}<div class="mid"><b>Shopee</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Não tem arquivo: tire um print da fatura e importe a imagem. O app lê o texto e mostra para você conferir. Ou lance pelo botão + como compra parcelada.</div></details>
      <details class="comob"><summary class="linha" style="cursor:pointer"><div class="ic" style="background:var(--ambbg);color:var(--amb)">${ti('file-dollar', 20)}</div><div class="mid"><b>Empréstimos</b></div>${ti('chevron-down', 16, 'style="color:var(--tx3)"')}</summary><div class="tiny" style="padding:0 4px 12px 52px;color:var(--tx2)">Importe o PDF do contrato (Mercado Pago: “Documento descritivo de crédito”; Nubank: contrato do empréstimo). Ele vai para Dívidas com todas as parcelas.</div></details>
    </div></div>
    <p class="tiny">Outro banco ou formato? Mande mesmo assim: o leitor geral tenta ler PDF, CSV e prints e mostra tudo para você conferir. O que você corrigir ele aprende.</p>`;
    $('#app').innerHTML = h;
    $('#drop').onclick = () => $('#fileIn').click();
    return;
  }
  const L = I.linhas, c = conta(I.contaId);
  // V68.7: linha nova dentro do período já conferido vem desmarcada (marcar reabre a conta)
  if (c && fechadaAte(c)) for (const l of L) if (!l.dup && !l.excluido && !l.fechVisto && l.r && l.r.data && l.r.data <= c.fechadoAte) { l.fechVisto = true; l.fech = true; l.sel = false; }
  const novos = L.filter(l => !l.dup && !l.excluido), sel = L.filter(l => l.sel), rev = novos.filter(l => l.tipo === 'despesa' && !l.cat), exL = L.filter(l => l.excluido);
  const opContas = opcoesContas(I.contaId);
  // v68.3: importação em 2 passos. "Conferir" = o que mexe com contas e pagamentos; "Categorias" = o que ficou sem categoria, uma linha por loja; "Todas" = a lista inteira como antes
  const semParcela = l => l.r.semParc && !/\b\d{1,2}\s*\/\s*\d{1,2}\b/.test(l.r.desc || '');
  const especial = l => !!(semParcela(l) || l.fech || l.dup || l.excluido || ['transf', 'pagdivida', 'neutro', 'entdivida'].includes(l.tipo) || l.r.confira || l.r.geral || (c && ehCart(c) && I.sit === 'parte' && l.r.valor < 0));
  const precisaCat = l => !l.dup && !l.excluido && l.tipo === 'despesa' && !l.cat;
  const esp = L.filter(especial), nomeK = l => P.norm(l.nome), vistos = new Set();
  const grupoCat = L.filter(l => { if (!precisaCat(l) || vistos.has(nomeK(l))) return false; vistos.add(nomeK(l)); return true; });
  if (!I.vista) I.vista = esp.length ? 'conferir' : rev.length ? 'categorias' : 'todas';
  const vista = I.vista, iguaisN = l => L.filter(o => o !== l && precisaCat(o) && nomeK(o) === nomeK(l)).length;
  const mostra = l => vista === 'todas' || (vista === 'conferir' ? especial(l) : grupoCat.includes(l));
  h += `<div class="card"><div class="row" style="gap:12px"><div class="ic" style="background:var(--accbg);color:var(--acc)">${ic('file', 'width="20" height="20"')}</div><div class="mid" style="flex:1;min-width:0"><div class="t" style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(I.nomeArq)}</div><div class="s small muted">${esc(I.res.formato)}${I.res.banco ? ' · ' + esc(I.res.banco) : ' · formato genérico'} · ${L.length} lançamento(s)</div></div></div>
    <label class="l">Importar na conta</label><select class="f" id="imp-conta"><option value="">Escolha a conta…</option>${opContas}</select>
    ${!I.contaId ? (() => { const g = I.res.tipo === 'cartao' || /RIACHUELO|MIDWAY/.test(P.norm(I.res.banco || '')) ? 'cartao' : I.res.tipo === 'loja' ? 'credito' : 'conta', bk = I.res.banco && BANCOS.find(([re]) => re.test(P.norm(I.res.banco))); return `<button class="btn full" id="imp-novaconta" style="margin-top:8px;color:var(--acc2)">${ti('plus', 16)} ${bk && bk[4] ? 'Cadastrar ' + esc(GRUPOS[g].um === 'conta' ? LOGO_NOME[bk[4]] || I.res.banco : GRUPOS[g].um + ' ' + (LOGO_NOME[bk[4]] || I.res.banco)) + ' agora' : 'Cadastrar uma ' + (g === 'conta' ? 'conta' : 'conta nova') + ' agora'}</button>`; })() : ''}
    ${I.res.generico ? `<div class="banner amb" style="margin:10px 0 0">Lido pelo leitor geral: confira valores, datas e se cada um é entrada ou saída. O que você corrigir eu aprendo para a próxima.<button class="btn sm" id="imp-inv" style="margin-left:auto">Inverter todos</button></div>` : ''}
    ${I.res.cofrinho ? `<div class="banner acc" style="margin:10px 0 0">Print do cofrinho: rendimentos entram como receita no cofrinho; o dinheiro guardado ou retirado que já veio no extrato da conta não entra de novo.</div>` : ''}
    ${I.res.prazo ? `<div class="banner acc" style="margin:10px 0 0">Data da compra = vencimento − ${I.res.prazo} dias.</div>` : ''}
    ${I.res.aviso ? `<div class="banner ${I.res.confira ? 'amb' : 'acc'}" style="margin:10px 0 0">${esc(I.res.aviso)}</div>` : ''}
    ${I.vazio ? `<div class="banner acc" style="margin:10px 0 0">Extrato sem movimento no período. Importar registra a conta${I.res.saldo != null ? ' e o saldo de ' + esc(brl(I.res.saldo)) + (I.res.saldoData ? ' em ' + esc(dshort(I.res.saldoData)) : '') : ''}.</div>` : ''}
    ${c && ['conta', 'invest', 'beneficio'].includes(c.tipo) && (I.res.saldo == null || isNaN(I.res.saldo)) && !c.saldoRef ? `<div class="card" style="margin:10px 0 0"><label class="l" style="margin-top:0">Saldo do banco no fim do extrato (opcional)</label><input class="f" id="imp-saldo" inputmode="decimal" placeholder="ex.: 1.234,56" value="${esc(I.saldoIni || '')}"><div class="tiny" style="margin-top:4px">Sem o saldo, o app não sabe quanto você tem na conta. Você pode informar depois em Mais.</div></div>` : ''}
    ${sugestaoMei(I.res).map(m => `<div class="banner amb" style="margin:10px 0 0;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">${esc(pnome(m.dono))} aparece com o CNPJ ${esc(m.cnpj)} em ${m.n} Pix (${esc(brl(m.v))}). É o MEI? Se sim, conta como aporte no MEI.</span><button class="btn sm" data-meinao="${esc(m.cnpj)}">Não</button><button class="btn sm pri" data-meisim="${esc(m.cnpj)}">É o MEI</button></div>`).join('')}
    ${I.res.formato === 'Imagem' && !I.res.aviso && !I.res.generico && !I.res.cofrinho ? `<div class="banner amb" style="margin:10px 0 0">Lido de imagem: confira nomes e valores antes de importar.</div>` : ''}
    ${exL.length ? `<div class="banner amb" style="margin:10px 0 0;align-items:center">${ti('trash', 18)} <span style="flex:1">${exL.length} lançamento(s) deste arquivo foram excluídos por vocês. Ficam de fora, a não ser que queira de volta.</span><button class="btn sm" id="imp-volta">${exL.every(l => l.sel) ? 'Deixar de fora' : 'Trazer de volta'}</button></div>` : ''}
    ${c && ehCart(c) ? `<div class="grupo-t" style="margin-top:14px">Esta fatura já foi paga?</div><div class="seg" id="imp-sit">${[['aberto', 'Em aberto'], ['tudo', 'Já paguei tudo'], ['parte', 'Parte paga']].map(([k, n]) => `<button data-isit="${k}" class="${I.sit === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="tiny" style="margin-top:6px">${!I.sit ? '<b style="color:var(--amb)">Escolha uma opção para importar.</b> ' : ''}${I.sit === 'tudo' ? 'O app procura o pagamento nos extratos importados (valor e data). Se não achar, a fatura fica paga e você pode lançar o pagamento depois em Faturas.' : I.sit === 'parte' ? (I.sitArq ? 'Marcado como no arquivo. ' : '') + 'Toque em “paga” ou “em aberto” em cada compra para corrigir.' : I.sit === 'aberto' ? 'Tudo fica a pagar até o pagamento aparecer no extrato da conta.' : ''} O vencimento nunca vale como data de pagamento.</div>` : ''}
    <div class="row wrap" style="gap:6px;margin-top:12px"><span class="tag acc">${novos.length} novos</span>${L.some(l => l.fech && !l.dup) ? `<span class="tag amb">${ti('lock', 12, 'style="vertical-align:-1px"')} ${L.filter(l => l.fech && !l.dup).length} no período conferido</span>` : ''}${L.length - novos.length - exL.length ? `<span class="tag">${L.length - novos.length - exL.length} já importados</span>` : ''}${exL.length ? `<span class="tag red">${exL.length} excluídos antes</span>` : ''}${rev.length ? `<span class="tag amb">${rev.length} sem categoria</span>` : ''}</div>
  </div>
  <div class="seg" id="imp-vista" style="margin:12px 0 0">${[['conferir', 'Conferir', esp.length], ['categorias', 'Categorias', grupoCat.length], ['todas', 'Todas', L.length]].map(([k, n, q]) => `<button data-ivista="${k}" class="${vista === k ? 'on' : ''}">${n} (${q})</button>`).join('')}</div>
  ${vista === 'conferir' ? `<div class="tiny" style="margin:6px 2px 0">Passo 1: confira transferências, pagamentos de fatura e itens duplicados ou suspeitos. ${esp.length ? '' : 'Nada para conferir neste arquivo. '}</div>` : vista === 'categorias' ? `<div class="tiny" style="margin:6px 2px 0">Passo 2: uma linha por loja. Ao escolher, o app oferece usar a mesma categoria nas outras compras da loja. ${grupoCat.length ? '' : 'Tudo categorizado. '}</div>` : ''}
  <div class="card" style="padding:6px 14px">${L.map((l, i) => {
    if (!mostra(l)) return '';
    const ci = catInfo(l.tipo, l.cat);
    return `<div class="prow ${l.dup ? 'dup' : ''}">${l.fech && !l.dup && L.indexOf(l) === L.findIndex(x => x.fech && !x.dup) ? `<div class="banner amb" style="margin:0 0 10px">${ti('lock', 16)} <span>${L.filter(x => x.fech && !x.dup).length} linha(s) com data até ${esc(dshort(c.fechadoAte))}, período já conferido, vieram desmarcadas. Marque só o que faltou no app: a conta reabre a partir dessa data.</span></div>` : ''}<div class="row" style="gap:10px;align-items:flex-start"><input type="checkbox" class="chk" data-isel="${i}" ${l.sel ? 'checked' : ''} ${l.dup ? 'disabled' : ''} style="margin-top:2px">
      <div style="flex:1;min-width:0"><div class="row between" style="gap:8px"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px"><span style="color:${ci.cor};display:inline-flex">${ti(ci.i || ICON_CAT[l.cat] || ({ transf: 'arrows-exchange', pagdivida: 'credit-card-pay', neutro: 'player-pause' })[l.tipo] || (l.tipo === 'receita' ? 'coin' : 'help-circle'), 17)}</span>${esc(l.nome)}</b><b class="${l.r.valor > 0 ? 'pos' : ''}" style="white-space:nowrap">${esc(brl(l.r.valor))}</b></div>
      <div class="tiny">${c && ehCart(c) && I.sit === 'parte' && !l.dup && l.r.valor < 0 ? `<button class="tag ${l.pago ? 'acc' : 'amb'}" data-ipago="${L.indexOf(l)}" style="border:0;cursor:pointer;margin-right:4px">${l.pago ? 'paga' : 'em aberto'}</button>` : ''}${dshort(l.r.data)}${l.meio ? ' · ' + esc(l.meio) : ''}${l.r.venc ? ' · vence ' + dshort(l.r.venc) : ''}${l.dup ? (l.r._manual ? ' · <b style="color:var(--acc2)">você já lançou à mão</b>' : ' · já importado') : ''}${!l.dup && semParcela(l) ? ' · <b style="color:var(--amb)">está em Parcelado, mas a parcela não foi lida: toque em Corrigir e acrescente no nome (ex.: 1/3)</b>' : ''}${!l.dup && l.r._quase && S.tx.find(x => x.id === l.r._quase) ? ` · parece o que você lançou à mão (${esc(brl(S.tx.find(x => x.id === l.r._quase).valor))}) <button class="chip on" data-imesmo="${i}" style="padding:2px 8px">É o mesmo</button>` : ''}${l.excluido ? ' · <b style="color:var(--red)">excluído antes</b>' : ''}${l.auto === 'casal' ? ' · entre vocês' : ''}${l.auto === 'devol' ? ' · Pix devolvido' : ''}${l.auto === 'estorno' ? ' · estornado' : ''}${l.auto === 'limite' ? ' · limite do cartão' : ''}${l.parc ? ' · parcela ' + l.parc : ''}${l.confira ? ' · <b style="color:var(--amb)">confira o que foi</b>' : ''}${!l.dup && l.r.confira ? ' · <b style="color:var(--amb)">entrada ou saída? confira</b>' : ''}${l.ilegivel ? ` · <b style="color:var(--amb)">${l.r.semValor ? 'valor não lido' : 'data ilegível'}: toque em Corrigir</b>` : ''}${l.espelho === 'invest' ? ' · vai para o investimento' : ''}</div>
      ${vista === 'categorias' && iguaisN(l) ? `<div class="tiny" style="margin:2px 0 4px">+ ${iguaisN(l)} compra(s) iguais nesta lista</div>` : ''}
      ${l.dup ? '' : `<div class="row" style="gap:6px;flex-wrap:wrap"><select class="f" data-icls="${i}" style="flex:${l.r.geral ? '1 1 100%' : '1'};min-width:0">${opcoesClass(classVal(l))}</select>${l.r.geral ? `<button class="btn sm" data-isinal="${i}" style="margin-top:6px" title="Trocar entrada/saída">${ti('arrows-up-down', 15)} ${l.r.valor > 0 ? 'Entrada' : 'Saída'}</button>` : ''}${I.res.formato === 'Imagem' || I.res.generico ? `<button class="btn sm" data-iedit="${i}" style="margin-top:6px">Corrigir</button>` : ''}</div>`}</div></div></div>`; }).join('')}</div>
  ${vista === 'conferir' && grupoCat.length ? `<button class="btn full" data-ivista="categorias" style="margin-top:10px">Próximo: categorias (${grupoCat.length})</button>` : ''}
  <div style="position:sticky;bottom:calc(env(safe-area-inset-bottom) + 66px);display:grid;grid-template-columns:1fr 2fr;gap:10px;padding:10px 0;margin:0 -16px;padding-left:16px;padding-right:16px;background:linear-gradient(to top,var(--bg) 75%,transparent)">
    <button class="btn" id="imp-cancel" style="background:var(--card);box-shadow:var(--sh)">Cancelar</button><button class="btn pri" id="imp-ok">Importar ${sel.length}</button></div>`;
  $('#app').innerHTML = h;
  document.querySelectorAll('[data-ivista]').forEach(x => x.onclick = () => { I.vista = x.dataset.ivista; rImportar(); window.scrollTo(0, 0); });
  $('#imp-conta').onchange = e => { V.imp = montaPrevia(I.res, e.target.value, I.nomeArq); rImportar(); };
  if ($('#imp-novaconta')) $('#imp-novaconta').onclick = () => {
    const g = I.res.tipo === 'cartao' || /RIACHUELO|MIDWAY/.test(P.norm(I.res.banco || '')) ? 'cartao' : I.res.tipo === 'loja' ? 'credito' : 'conta', bk = I.res.banco && BANCOS.find(([re]) => re.test(P.norm(I.res.banco)));
    editarConta(null, g, { logo: bk && bk[4], dono: donoDoArquivo(I.res, I.nomeArq), tipo: I.res.tipo === 'beneficio' ? 'beneficio' : null, aoSalvar: id => { V.imp = montaPrevia(I.res, id, I.nomeArq); rImportar(); } });
  };
  if ($('#imp-inv')) $('#imp-inv').onclick = () => { I.res.rows.forEach(r => { r.valor = -r.valor; delete r.confira; if (r.geral) { r._sinalMao = true; const k = chaveApelido(r.desc); if (k) { S.leitores = S.leitores || {}; S.leitores['s:' + k] = { s: Math.sign(r.valor), upd: Date.now() }; } } }); P.leitores = S.leitores; save(false); V.imp = montaPrevia(I.res, I.contaId, I.nomeArq); rImportar(); };
  document.querySelectorAll('[data-isinal]').forEach(x => x.onclick = e => { e.preventDefault(); const l = L[+x.dataset.isinal];
    l.r.valor = -l.r.valor; l.r._sinalMao = true; delete l.r.confira; aprendeLeitor('s:' + chaveApelido(l.r.desc), { s: Math.sign(l.r.valor) });
    if (l.auto !== 'manual') { const cl = P.classify(l.r, c, S.regras, S.pessoas); Object.assign(l, { tipo: cl.tipo, cat: cl.cat, sub: cl.sub, auto: cl.auto, espelho: cl.espelho }); }
    rImportar(); });
  $('#imp-cancel').onclick = () => { V.imp = null; V.fila = []; rImportar(); };
  document.querySelectorAll('[data-isit]').forEach(b => b.onclick = () => { I.sit = b.dataset.isit; if (I.sit !== 'parte') for (const l of L) l.pago = I.sit === 'tudo'; else if (!I.sitArq) for (const l of L) l.pago = false; rImportar(); });
  document.querySelectorAll('[data-ipago]').forEach(b => b.onclick = e => { e.preventDefault(); const l = L[+b.dataset.ipago]; l.pago = !l.pago; rImportar(); });
  $('#imp-ok').onclick = confirmaImport;
  document.querySelectorAll('[data-iedit]').forEach(x => x.onclick = () => {
    const l = L[+x.dataset.iedit];
    const cI = conta(I.contaId), ehCt = !!(cI && (cI.tipo === 'loja' || cI.tipo === 'cartao')), pm = /^(\d+)\/(\d+)$/.exec(l.parc || '') || [];
    const s = sheet(`<h2>Corrigir o que foi lido</h2><label class="l">Descrição</label><input class="f" id="ie-n" value="${esc(/^Compra Shopee não lida/.test(l.nome) ? '' : l.nome)}" placeholder="${esc(l.nome)}">
      <div class="grid2"><div><label class="l">Valor${ehCt ? ' da parcela' : ''} (R$)</label><input class="f" id="ie-v" inputmode="decimal" value="${String(Math.abs(l.r.valor).toFixed(2)).replace('.', ',')}"></div><div><label class="l">Data</label><input class="f" id="ie-d" type="date" value="${P.dataOk(l.r.data) ? l.r.data : ''}"></div></div>
      ${ehCt ? `<label class="l">Parcela</label><div class="row" style="gap:8px;align-items:center"><input class="f" id="ie-pk" inputmode="numeric" value="${pm[1] || ''}" style="width:64px;margin:0;text-align:center"><span class="small">de</span><input class="f" id="ie-pn" inputmode="numeric" value="${pm[2] || ''}" style="width:64px;margin:0;text-align:center"><span class="tiny" style="flex:1">vazio = à vista</span></div>
        <div class="tiny" style="margin-top:6px">Com a parcela, as próximas faturas se ligam a esta compra${cI.nome === 'Shopee' ? ' e os juros da Shopee são calculados' : ''}.</div>` : ''}
      <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="ie-ok">Salvar</button></div>`);
    s.querySelector('#ie-ok').onclick = () => { const v = P.money(s.querySelector('#ie-v').value); if (isNaN(v) || !v) { toast('Valor inválido'); return; }
      l.nome = s.querySelector('#ie-n').value.trim() || l.nome;
      if (s.querySelector('#ie-pk')) { const k = parseInt(s.querySelector('#ie-pk').value), n = parseInt(s.querySelector('#ie-pn').value); l.parc = n > 1 && k >= 1 && k <= n ? k + '/' + n : ''; }
      l.r.desc = l.nome + (l.parc ? ' ' + l.parc : ''); l.r.valor = Math.sign(l.r.valor || -1) * Math.abs(v); l.r.data = s.querySelector('#ie-d').value || l.r.data; if (!P.dataOk(l.r.data)) { toast('Escolha a data'); return; } if ((l.r.venc || l.ilegivel) && I.res.prazo) l.r.venc = P.addDays(l.r.data, I.res.prazo); if (l.ilegivel) { l.ilegivel = false; l.sel = true; delete l.r.semValor; } s.remove(); rImportar(); };
  });
  if ($('#imp-volta')) $('#imp-volta').onclick = () => { const todos = exL.every(l => l.sel); for (const l of exL) l.sel = !todos; rImportar(); };
  document.querySelectorAll('[data-imesmo]').forEach(x => x.onclick = e => { e.preventDefault(); const l = L[+x.dataset.imesmo]; Object.assign(l.r, { _igual: l.r._quase, _manual: true, ajustaValor: true }); l.dup = true; l.sel = false; rImportar(); toast('Fica o seu lançamento, com o valor do extrato'); });
  document.querySelectorAll('[data-isel]').forEach(x => x.onchange = () => { if (x.checked && L[+x.dataset.isel].ilegivel) { x.checked = false; toast(L[+x.dataset.isel].r.semValor ? 'Corrija o valor antes de importar' : 'Corrija a data antes de importar'); return; } L[+x.dataset.isel].sel = x.checked; $('#imp-ok').textContent = 'Importar ' + L.filter(l => l.sel).length; });
  document.querySelectorAll('[data-icls]').forEach(x => campoClass(x, { compacto: true, nome: () => L[+x.dataset.icls].nome, t: () => ({ desc: L[+x.dataset.icls].r.desc, nome: L[+x.dataset.icls].nome, valor: L[+x.dataset.icls].r.valor, conta: I.contaId }) }));
  document.querySelectorAll('[data-icls]').forEach(x => x.onchange = () => {
    const l = L[+x.dataset.icls]; const v = x.value; const antes = classVal(l);
    let [tipo, cat, sub] = v.split('|'); if (cat && cat[0] === '@') { l.cartaoFixo = cat.slice(1); cat = ''; } else delete l.cartaoFixo; Object.assign(l, { tipo, cat, sub, auto: 'manual' });
    const iguais = L.filter(o => o !== l && !o.dup && P.norm(o.nome) === P.norm(l.nome) && o.auto !== 'manual');
    const aplica = () => { aprendeRegra(P.clean(l.r.desc).nome || l.nome, v); iguais.forEach(o => Object.assign(o, { tipo, cat, sub, auto: 'regra' })); save(false); rImportar(); };
    if (antes !== v) {
      const s = sheet(`<h2>Usar sempre “${esc(v.split('|').filter(Boolean).join(' › ') || TIPOS[tipo])}” para ${esc(l.nome)}?</h2><p class="small muted">Nas próximas importações, “${esc(l.nome)}” já vem classificado assim.${iguais.length ? ' Também atualizo os outros ' + iguais.length + ' desta lista.' : ''}</p><div class="grid2"><button class="btn" id="r-nao">Só este</button><button class="btn pri" id="r-sim">Sempre</button></div>`);
      s.querySelector('#r-nao').onclick = () => { s.remove(); rImportar(); };
      s.querySelector('#r-sim').onclick = () => { s.remove(); aplica(); };
    }
  });
}
function confirmaImport() {
  if (recomecoBloqueia()) return;
  const I = V.imp; const c = conta(I.contaId);
  if (!c) { toast('Escolha a conta primeiro'); $('#imp-conta').focus(); return; }
  if (ehCart(c) && !I.sit) { toast('Diga se a fatura já foi paga'); const x = $('#imp-sit'); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const sitDe = l => !ehCart(c) || l.r.valor >= 0 ? null : I.sit === 'tudo' || (I.sit === 'parte' && l.pago) ? 'paga' : 'aberta';
  if (I.res.generico || I.res.cofrinho) { const k = sigLeitor(I.res); if (((S.leitores || {})[k] || {}).conta !== c.id) aprendeLeitor(k, { conta: c.id }); }
  if (fechadaAte(c)) { const d0 = I.linhas.filter(l => l.sel && !l.dup && l.r && l.r.data && l.r.data <= c.fechadoAte).map(l => l.r.data).sort()[0]; if (d0) reabreConta(c, d0); }
  let n = 0, criouInv = ''; const agora = Date.now();
  for (const l of I.linhas) {
    // já importado: só atualiza a situação (paga / em aberto)
    if (l.dup && l.r._manual) { const ex = S.tx.find(x => x.id === l.r._igual); if (ex) { Object.assign(ex, { extId: l.id, desc: l.r.desc, data: P.dataOk(l.r.data) ? l.r.data : ex.data, conferido: true, arq: I.nomeArq || ex.arq, upd: agora }); if (l.r.ajustaValor) ex.valor = Math.round(l.r.valor * 100) / 100; } continue; }
    if (l.dup) { const ex = S.tx.find(x => x.id === (l.r._igual || l.id)); if (ex && l.r.pagoEm && ex.pagoEm !== l.r.pagoEm) { ex.pagoEm = l.r.pagoEm; delete ex.aberto; ex.upd = agora; }
      // importar de novo também refaz a situação (paga ou em aberto)
      else if (ex && sitDe(l) && !(ex.pagoPor && S.tx.some(x => x.id === ex.pagoPor && x.travado))) { const pg = sitDe(l) === 'paga'; if (pg !== !!ex.quitada || pg === !!ex.aberto) { if (pg) { ex.quitada = true; delete ex.aberto; } else { delete ex.quitada; ex.aberto = true; } ex.upd = agora; } }
      continue; }
    if (!l.sel || !P.dataOk(l.r.data)) continue;
    const t = { id: l.id, conta: c.id, arq: I.nomeArq || undefined, data: l.r.data, desc: l.r.desc, nome: l.nome, meio: l.meio, parc: l.parc || undefined, valor: Math.round(l.r.valor * 100) / 100, tipo: l.tipo, cat: l.cat, sub: l.sub, criado: agora, upd: agora };
    if (l.cartaoFixo) t.cartaoFixo = l.cartaoFixo;
    if (l.r.pagoEm) t.pagoEm = l.r.pagoEm; else if (sitDe(l) === 'paga') t.quitada = true; else if (sitDe(l) === 'aberta' || l.r.aberto) t.aberto = true;
    if (c.tipo === 'cartao' || c.tipo === 'loja') t.venc = l.r.venc || vencDe(c, t.data) || undefined;
    if (l.auto === 'manual') t.travado = true;
    const velho = S.tx.findIndex(x => x.id === t.id && x.del);
    if (velho >= 0 && S.tx[velho].apagadoMao) continue;
    if (velho >= 0) { t.restaurado = agora; S.tx[velho] = t; } else S.tx.push(t); n++;
    if (l.parTx) { const o = S.tx.find(x => x.id === l.parTx); if (o && !o.travado) Object.assign(o, { tipo: 'neutro', cat: '', sub: '', upd: agora }); }
    if (l.espelho === 'invest' && t.tipo === 'transf' && c.tipo !== 'invest') { const nv = espelhaInvest(t, c, agora); if (nv) criouInv = nv; }
  }
  conciliaFaturas(); pareiaTransf(); try { jurosPixCredito(); } catch (e) { console.warn(e); }
  if (I.res.inicio && ['conta', 'beneficio', 'invest'].includes(c.tipo) && (!c.desde || I.res.inicio < c.desde)) { c.desde = I.res.inicio; c.upd = agora; }
  if (I.res.ag && I.res.cc && c.tipo === 'conta' && !c.agencia && !c.numero) { c.agencia = String(I.res.ag).replace(/\D/g, ''); c.numero = String(I.res.cc); c.dadosAuto = true; c.upd = agora; }
  if (I.res.acctKey && !(c.chaves || []).includes(I.res.acctKey)) { S.contas.forEach(x => x.chaves = (x.chaves || []).filter(k => k !== I.res.acctKey)); (c.chaves = c.chaves || []).push(I.res.acctKey); }
  baixaContratos();
  // saldo informado no extrato (OFX, CSV ou PDF)
  { const q = document.querySelector('#imp-saldo'), v = q ? parseFloat(String(q.value).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) : NaN;
    if (!isNaN(v) && (I.res.saldo == null || isNaN(I.res.saldo))) { I.res.saldo = v; I.res.saldoData = I.linhas.filter(l => l.sel || l.dup).reduce((m, l) => l.r.data > m ? l.r.data : m, '') || today(); I.saldoManual = true; } }
  if (I.res.saldo != null && !isNaN(I.res.saldo) && (c.tipo === 'conta' || c.tipo === 'invest' || c.tipo === 'beneficio')) {
    const d = I.res.saldoData || I.linhas.reduce((m, l) => l.r.data > m ? l.r.data : m, '');
    if (d) { c.saldosHist = (c.saldosHist || []).filter(h => h.data !== d).concat([{ data: d, valor: I.res.saldo }]).sort((a, b) => a.data.localeCompare(b.data)).slice(-24); c.upd = agora; }
    if (d && (!c.saldoRef || d >= c.saldoRef.data)) { c.saldoRef = Object.assign({ valor: I.res.saldo, data: d }, I.saldoManual ? { manual: true } : {}); c.upd = agora; }
  }
  HMOT = 'importou o extrato do ' + c.nome + ' ' + pnome(c.dono); save();
  if (criouInv) setTimeout(() => toast('Criei a conta “' + criouInv + '” para acompanhar o investimento'), 2700);
  const meses = [...new Set(I.linhas.filter(l => l.sel && P.dataOk(l.r.data)).map(l => mkey(l.r.data)))].sort();
  { const F = ehCart(c) ? resumoFaturas(c) : [], lig = F.filter(f => f.pgs.length).length, sem = F.filter(f => f.semLanc).length, ju = ehCart(c) ? r2(live().filter(t => t.conta === c.id && t.juros).reduce((a, t) => a - t.valor, 0)) : 0;
    toast(`${n} lançamento(s) importados em ${c.nome}` + (lig ? ` · ${lig} fatura(s) ligadas ao pagamento do banco` : '') + (sem ? ` · ${sem} paga(s) sem o pagamento no app (veja em Ligar pagamentos)` : '') + (ju > 0.009 ? ` · ${brl(ju)} de juros e multa calculados pelo app (confira em Faturas)` : '')); }
  V.imp = null;
  if (V.fila && V.fila.length) return proximoDaFila();
  if (meses.length) V.mes = meses[meses.length - 1];
  V.tab = 'resumo'; render(); window.scrollTo(0, 0);
}
// ---- transferências: cada ponta na sua conta (para o saldo de cada uma ficar certo)
const CONTA_TR = ['conta', 'beneficio'];
const ehTransfConta = t => t.tipo === 'transf' && !t.cofre && t.cat !== 'Investimento' && !/^esp\|/.test(t.id) && !t.espTransf && CONTA_TR.includes((conta(t.conta) || {}).tipo);
// banco da outra ponta: nome do banco no extrato ou o código (ISPB) no identificador do Pix
const BANCO_PIX = [[/NU PAGAMENTOS|NUBANK|\b18236120/, 'NUBANK'], [/MERCADO ?PAGO|\b10573521/, 'MERCADO PAGO'], [/SICREDI|\b01181521|\b81466286/, 'SICREDI'], [/BANCO INTER|\bINTER\b|\b00416968/, 'INTER'], [/CAJU|EMPRESA DE BENEFICIOS/, 'CAJU'], [/FLASH/, 'FLASH']];
function pistaPix(t) {
  const N = P.norm((t.desc || '') + ' ' + (t.nome || '')), id = String(t.id || '');
  const ag = N.match(/AGENCIA:?\s*(\d+)\s*CONTA:?\s*([\d-]+)/); const e2e = id.match(/\bE(\d{8})\d{8,}/) || N.match(/\bE(\d{8})\d{8,}/);
  let banco = null; for (const [re, b] of BANCO_PIX) if (re.test(N) || (e2e && re.test(e2e[1]))) { banco = b; break; }
  // só vale o banco do Pix recebido pelo identificador (no enviado, o código é do próprio banco)
  if (!ag && e2e && t.valor < 0 && !BANCO_PIX.some(([re]) => re.test(N))) banco = null;
  const dono = S.pessoas.find(p => [p.nome, ...(p.aliases || [])].some(x => { const A = P.norm(x || ''); return A.length > 5 && N.includes(A); })) || S.pessoas.find(p => cpfBate(p, N));
  const mei = (S.meiChaves || []).some(k => { const K = P.norm(k).replace(/\D/g, ''); return K.length >= 6 && N.replace(/\D/g, '').includes(K); });
  return { sig: ag ? 'AG' + ag[1] + 'C' + ag[2].replace(/\D/g, '') : null, banco, dono: dono ? dono.id : null, mei };
}
const nomeDaFamilia = t => !!pistaPix(t).dono;
// contas de benefício (Flash, Caju, VR…)
const LOGOS_BENEF = ['flash', 'caju'], RE_BENEF = /FLASH|CAJU|ALELO|SODEXO|PLUXEE|TICKET|\bVR\b|VALE ?REFEICAO|VALE ?ALIMENTACAO|SWILE|IFOOD BENEF/;
const ehBeneficio = c => !!c && (c.tipo === 'beneficio' || (c.tipo === 'conta' && (LOGOS_BENEF.includes(c.logo) || RE_BENEF.test(P.norm((c.banco || '') + ' ' + (c.nome || ''))))));
let JUNTOU = 0; // transferências que o app tinha lançado e que acharam o lançamento de verdade do outro banco
// v67.6: Pix que o extrato mostra sem o nome de quem recebeu ou mandou (Sicredi: "PAGAMENTO PIX")
const pixSemNome = t => /^(PAGAMENTO|RECEBIMENTO|TRANSF(ERENCIA)?|ENVIO|PIX)( (PIX|ENVIADO|RECEBIDO|ENVIADA|RECEBIDA))*$/.test(P.norm(String(t.desc || '').replace(/[+\-]\s*$/, '')).trim());
// conta cujo extrato cobre a data (tem lançamento antes e depois): se lá não há a outra ponta, o app não inventa uma
const extratoCobre = (cid, d) => { let a = false, b = false; for (const x of S.tx) { if (x.del || x.conta !== cid || x.espTransf || x.manual) continue; if (x.data <= d) a = true; if (x.data >= d) b = true; if (a && b) return true; } return false; };
function pareiaTransf() {
  const agora = Date.now(); let mudou = false;
  const todos = live();
  const byId = new Map(todos.map(t => [t.id, t]));
  const esp = todos.filter(t => t.espTransf);
  // espelho sem origem: apaga
  for (const m of esp) { const o = byId.get(m.espTransf); if (!o || o.par !== m.id) { m.del = true; m.upd = agora; byId.delete(m.id); mudou = true; } }
  const ehEsp = id => { const x = byId.get(id); return !!(x && x.espTransf && !x.del); };
  const solta = t => { if (t.par && ehEsp(t.par)) { const m = byId.get(t.par); m.del = true; m.upd = agora; byId.delete(m.id); JUNTOU++; } };
  const T = todos.filter(t => !t.del && ehTransfConta(t)).sort((a, b) => a.data.localeCompare(b.data));
  for (const t of T) if (t.par && t.par !== 'fora' && !byId.has(t.par)) { delete t.par; delete t.paraConta; delete t.palpite; t.upd = agora; mudou = true; }
  // acha o par de verdade: mesmo valor com sinal trocado, em outra conta de vocês, até 1 dia ou no próximo dia útil (substitui o lançado pelo app)
  const livre = t => !t.par || ehEsp(t.par);
  const outros = todos.filter(t => !t.del && CONTA_TR.includes((conta(t.conta) || {}).tipo) && !t.espTransf && !t.cofre && !t.contrato && !t.cartao && !/^esp\|/.test(t.id) && t.cat !== 'Investimento');
  const combina = (a, b) => { // a pista do nome tem que bater com o dono da outra conta
    const pa = pistaPix(a), pb = pistaPix(b), ca = conta(a.conta), cb = conta(b.conta);
    if (pa.mei || pb.mei) return false;
    if (pa.dono && cb.dono !== pa.dono && cb.dono !== 'casa') return false;
    if (pb.dono && ca.dono !== pb.dono && ca.dono !== 'casa') return false;
    if (pa.banco && !P.norm(cb.banco || cb.nome).includes(pa.banco)) return false;
    if (pb.banco && !P.norm(ca.banco || ca.nome).includes(pb.banco)) return false;
    return true; };
  for (const a of T) {
    if (!livre(a) || a.par === 'fora') continue;
    const cands = outros.filter(b => b !== a && livre(b) && b.par !== 'fora' && b.conta !== a.conta && Math.abs(a.valor + b.valor) <= 0.006
      && (b.tipo === 'transf' || ((b.tipo === 'receita' || b.tipo === 'despesa') && (nomeDaFamilia(b) || pixSemNome(b)) && !b.travado))
      && pertoBanco(a.data, b.data) && combina(a, b));
    if (!cands.length) continue;
    const dia = cands.filter(b => b.data === a.data), pool = dia.length ? dia : cands;
    if (pool.length > 1) continue; // mais de uma possibilidade: não adivinha
    const best = pool[0];
    // e a outra ponta também não pode ter outra opção igual
    if (T.filter(x => x !== a && livre(x) && x.par !== 'fora' && x.conta !== best.conta && Math.abs(x.valor + best.valor) <= 0.006 && x.data === a.data && combina(x, best)).length) continue;
    solta(a); solta(best);
    a.par = best.id; best.par = a.id; for (const x of [a, best]) { delete x.paraConta; delete x.palpite; x.upd = agora; }
    if (best.tipo !== 'transf' && !best.travado) Object.assign(best, { tipo: 'transf', cat: '', sub: '' });
    mudou = true;
  }
  // sem par: descobre a conta pela pista do extrato (agência/conta já vista, banco, nome) e pelo histórico
  const pares = T.filter(t => t.par && t.par !== 'fora' && !ehEsp(t.par));
  const aprendido = {}, hist = {};
  for (const a of pares) { const b = byId.get(a.par); if (!b) continue; const pa = pistaPix(a); if (pa.sig) { aprendido[pa.sig] = b.conta; const cb = conta(b.conta); if (cb && cb.tipo === 'conta' && !cb.agencia && !cb.numero) { const [ag, cc] = pa.sig.slice(2).split('C'); cb.agencia = ag; cb.numero = cc; cb.dadosAuto = true; cb.upd = agora; mudou = true; } }
    const k = a.conta + '>' + (conta(b.conta) || {}).dono + (a.valor < 0 ? '-' : '+'); (hist[k] = hist[k] || {})[b.conta] = (hist[k][b.conta] || 0) + 1; }
  for (const a of T) {
    if (a.par && !(ehEsp(a.par) && byId.get(a.par).palpite)) continue;
    const c0 = conta(a.conta), pi = pistaPix(a);
    if (pi.mei) continue; // dinheiro do MEI: conta que o app não acompanha
    let dest = pi.sig && aprendido[pi.sig];
    if (!dest && pi.sig) { const cs = contaPorSig(pi.sig).filter(c => c.id !== a.conta); if (cs.length === 1) dest = cs[0].id; }
    if (!dest && pi.dono && pi.banco) {
      const cands = S.contas.filter(c => CONTA_TR.includes(c.tipo) && c.dono === pi.dono && c.id !== a.conta && P.norm(c.banco || c.nome).includes(pi.banco));
      if (cands.length === 1) dest = cands[0].id;
    }
    const atual = a.par && byId.get(a.par);
    if (!dest) { if (atual && atual.palpite) { atual.del = true; atual.upd = agora; delete a.par; delete a.paraConta; delete a.palpite; mudou = true; } continue; }
    if (atual && atual.conta === dest) continue;
    if (extratoCobre(dest, a.data)) { if (atual && atual.palpite) { atual.del = true; atual.upd = agora; delete a.par; delete a.paraConta; delete a.palpite; a.upd = agora; mudou = true; } continue; } // o extrato de lá não tem a outra ponta: fica para vocês escolherem
    mandaPara(a, dest, true); mudou = true;
  }
  return mudou;
}
const semPar = () => live().filter(t => ehTransfConta(t) && !t.par && !t.espTransf);
// lança a outra ponta na conta escolhida (some sozinha quando o extrato dessa conta for importado)
function mandaPara(t, destId, palpite) {
  const agora = Date.now();
  for (const m of S.tx.filter(m => m.espTransf === t.id && !m.del)) { m.del = true; m.upd = agora; }
  if (destId === 'fora') { t.par = 'fora'; t.upd = agora; return; }
  const d = conta(destId); if (!d) return;
  if (d.tipo === 'invest') { Object.assign(t, { tipo: 'transf', cat: 'Investimento', sub: '', cofre: d.id }); if (!d.daConta && conta(t.conta).tipo === 'conta') d.daConta = t.conta; }
  else if (t.cofre) { delete t.cofre; if (t.cat === 'Investimento') t.cat = ''; }
  const id = 'tr|' + t.id + '|' + destId; const ex = S.tx.find(x => x.id === id);
  const o = conta(t.conta);
  const pal = d.tipo === 'invest' ? (t.valor < 0 ? 'Guardado de ' : 'Resgatado para ') : (t.valor < 0 ? 'Recebido de ' : 'Enviado para ');
  const novo = { id, conta: destId, data: t.data, desc: pal + o.nome + ' · ' + pnome(o.dono), nome: pal + o.nome, valor: -t.valor, tipo: 'transf', cat: '', sub: '', espTransf: t.id, criado: agora, upd: agora };
  if (palpite) novo.palpite = true;
  if (ex && ex.apagadoMao && palpite) { t.par = 'fora'; t.upd = agora; return; }
  if (ex) { if (ex.del) novo.restaurado = agora; Object.assign(ex, novo); if (!palpite) delete ex.palpite; delete ex.del; delete ex.apagadoMao; } else S.tx.push(novo);
  t.par = id; t.paraConta = destId; t.upd = agora;
}
function resolverTransf(lista) {
  const L = lista || semPar(); if (!L.length) { toast('Todas as transferências já estão ligadas'); return; }
  const opc = t => { const o = conta(t.conta); const cs = S.contas.filter(c => c.tipo === 'conta' && c.id !== t.conta);
    const ordem = cs.sort((a, b) => (a.dono === o.dono ? 0 : 1) - (b.dono === o.dono ? 0 : 1));
    const inv = S.contas.filter(c => c.tipo === 'invest').sort((a, b) => (a.daConta === t.conta ? 0 : 1) - (b.daConta === t.conta ? 0 : 1));
    return `<option value="">${t.valor < 0 ? 'Foi para qual conta?' : 'Veio de qual conta?'}</option><optgroup label="Contas">${ordem.map(c => `<option value="${c.id}">${esc(c.nome)} · ${esc(pnome(c.dono))}</option>`).join('')}</optgroup>${inv.length ? `<optgroup label="Cofrinhos, poupança e investimentos">${inv.map(c => `<option value="${c.id}">${esc(c.nome)} · ${esc(pnome(c.dono))}</option>`).join('')}</optgroup>` : ''}<option value="fora">Conta que não acompanho aqui</option>`; };
  const s = sheet(`<div class="row between"><h2 style="margin:0">Transferências</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ic('x')}</button></div>
    <p class="small muted" style="margin-top:4px">Não achei a outra ponta destas transferências. Escolha a conta para o saldo de cada uma ficar certo. Quando você importar o extrato dessa conta, o app troca pelo lançamento de verdade.</p>
    <div class="list">${L.map((t, i) => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row between"><div><div style="font-weight:600">${esc(t.nome || t.desc)}</div><div class="tiny">${dshort(t.data)} · ${esc(conta(t.conta).nome)} · ${esc(pnome(conta(t.conta).dono))}</div></div><b class="${t.valor > 0 ? 'pos' : ''}">${esc(brl(t.valor))}</b></div><select class="f" data-trdest="${i}" style="margin-top:6px">${opc(t)}</select></div>`).join('')}</div>
    <button class="btn pri full" id="tr-ok" style="margin-top:14px">Salvar</button>`);
  s.querySelector('#tr-ok').onclick = () => { let n = 0; s.querySelectorAll('[data-trdest]').forEach(x => { if (x.value) { mandaPara(L[+x.dataset.trdest], x.value); n++; } }); if (n) { save(); toast(n + ' transferência(s) ligadas'); } s.remove(); render(); };
}
// ---- pagamento de fatura: liga o pagamento ao cartão e confere com as compras
function cartaoDoPagamento(t) {
  const c0 = conta(t.conta); if (!c0 || c0.tipo !== 'conta') return null;
  if (t.cartaoFixo && ehCart(conta(t.cartaoFixo))) return conta(t.cartaoFixo);
  const N = P.norm((t.desc || '') + ' ' + (t.nome || ''));
  const porNome = S.contas.find(c => (c.tipo === 'cartao' || c.tipo === 'loja') && (c.pagChaves || []).some(k => k && N.includes(P.norm(k))));
  if (porNome) return porNome;
  if (/PAGAMENTO (DE )?FATURA/.test(N)) {
    const cs = S.contas.filter(c => c.tipo === 'cartao' && !c.arquivada);
    const pp = cs.find(c => c.pagaPor === t.conta); if (pp) return pp;
    // v67.6: o Nubank usa o mesmo código no pagamento da conta e no "Pagamento recebido" da fatura
    const fit = String(t.id || '').split('|').slice(1).join('|');
    if (fit) { const cr = live().find(x => x.valor > 0 && ehCart(conta(x.conta)) && String(x.id).split('|').slice(1).join('|') === fit); if (cr) return conta(cr.conta); }
    // um só cartão do mesmo banco e da mesma pessoa
    const mesmo = cs.filter(c => c.dono === c0.dono && P.norm(c.banco || c.nome).split(' ')[0] === P.norm(c0.banco || c0.nome).split(' ')[0]);
    if (mesmo.length === 1) return mesmo[0];
  }
  return null;
}
// crédito "Pagamento recebido" dentro da fatura do cartão
const ehCredPag = t => t.valor > 0 && /PAGAMENTO (RECEBIDO|EFETUADO|DE FATURA)|PAGTO|PGTO RECEBIDO/.test(P.norm((t.desc || '') + ' ' + (t.nome || '')));
const fitDe = t => String(t.id || '').split('|').slice(1).join('|');
// pagamentos de um cartão: saídas das contas ligadas a ele + créditos da própria fatura que não têm o lançamento da conta
function pagamentosCartao(c) {
  const daConta = live().filter(t => t.cartao === c.id && t.valor < 0 && !t.contrato && CONTA_TR.includes((conta(t.conta) || {}).tipo));
  const cred = live().filter(t => t.conta === c.id && ehCredPag(t));
  const usados = new Set(), out = daConta.map(t => ({ t, v: -t.valor, d: t.data }));
  for (const cr of cred) {
    const par = daConta.find(p => !usados.has(p.id) && (fitDe(p) && fitDe(p) === fitDe(cr) || Math.abs(-p.valor - cr.valor) < 0.011 && Math.abs(P.diffDias(p.data, cr.data)) <= 3));
    if (par) { usados.add(par.id); if (cr.espelhoDe !== par.id) { cr.espelhoDe = par.id; cr.upd = Date.now(); } continue; }
    if (cr.espelhoDe) { delete cr.espelhoDe; cr.upd = Date.now(); }
    out.push({ t: cr, v: cr.valor, d: cr.data, doCartao: true });
  }
  return out.sort((a, b) => a.d.localeCompare(b.d) || a.v - b.v);
}
// v67.6: cartão com fatura mensal. Cada pagamento vai para a fatura atrasada mais antiga (até 2 meses) ou para a próxima que vence;
// o que sobra adianta a fatura seguinte. A compra fica paga no dia do pagamento que fechou a fatura (é onde aparece em Lançamentos).
function conciliaFaturaMensal(c, agora) {
  let mudou = false;
  const itens = live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && t.venc);
  const manual = new Set(live().filter(t => t.travado && t.cartao === c.id).map(t => t.id));
  const estado = t => (t.pagoPor || '') + '|' + (t.pagoEm || ''), antes = new Map(itens.map(t => [t, estado(t)]));
  for (const t of itens) if (t.pagoPor && !manual.has(t.pagoPor)) { delete t.pagoEm; delete t.pagoPor; delete t.pagoAuto; }
  const F = {}; for (const t of itens) { if (t.pagoPor) continue; const mk = mesDe(t); const f = F[mk] = F[mk] || { mk, venc: t.venc, ini: t.data, itens: [], total: 0, pago: 0, pgs: [] }; f.itens.push(t); f.total = r2(f.total - t.valor); if (t.venc < f.venc) f.venc = t.venc; if (t.data < f.ini) f.ini = t.data; }
  const fats = Object.values(F).sort((a, b) => a.mk.localeCompare(b.mk));
  const aloc = new Map();
  for (const p of pagamentosCartao(c)) {
    if (manual.has(p.t.id)) continue;
    let A = r2(p.v); const al = {};
    // a fatura que vence logo depois do pagamento é a que ele paga; se ela não foi importada, o pagamento é de fatura anterior ao extrato
    let alvo = ''; if (c.venc) { const [y, m] = p.d.split('-').map(Number); let v = P.iso(y, m, Math.min(c.venc, new Date(y, m, 0).getDate())); if (v < p.d) v = addMeses(v, 1); alvo = mkey(v); }
    const fila = fats.filter(f => f.total - f.pago > 0.009 && f.venc < p.d && P.diffDias(p.d, f.venc) <= 62)
      .concat(fats.filter(f => f.venc >= p.d && f.ini <= P.addDays(p.d, 45) && (!alvo || F[alvo] && f.mk >= alvo)));
    for (const f of fila) { if (A <= 0.009) break; const x = r2(Math.min(A, f.total - f.pago)); if (x <= 0.009) continue; f.pago = r2(f.pago + x); A = r2(A - x); al[f.mk] = x; f.pgs.push(p);
      if (f.total - f.pago <= 0.009) { f.fechou = p; } }
    aloc.set(p.t.id, { al, sobra: A > 0.009 ? A : 0 });
  }
  for (const f of fats) if (f.fechou) for (const t of f.itens) { t.pagoEm = f.fechou.d; t.pagoPor = f.fechou.t.id; t.pagoAuto = true; delete t.aberto; }
  // pagamento sem fatura importada (fatura anterior ao extrato) fica anotado, sem mexer em compras
  for (const p of pagamentosCartao(c)) { const a = aloc.get(p.t.id); if (!a) continue; const nv = JSON.stringify(a); if (JSON.stringify(p.t.fatAloc || null) !== nv) { p.t.fatAloc = a; p.t.upd = agora; mudou = true; } }
  for (const t of itens) if (estado(t) !== antes.get(t)) { t.upd = agora; mudou = true; }
  return mudou;
}
function conciliaFaturas() {
  const agora = Date.now(); let mudou = false;
  try { if (ligaParcelas()) mudou = true; } catch (e) { console.warn(e); } // v68.9: parcelas novas entram na compra certa
  const pags = live().filter(t => t.valor < 0 && !t.contrato && (t.tipo === 'pagdivida' || t.cartao)).sort((a, b) => a.data.localeCompare(b.data));
  for (const t of pags) { const c = cartaoDoPagamento(t); const id = c ? c.id : undefined;
    if (t.cartao !== id) { t.cartao = id; if (c && !t.travado) { t.tipo = 'pagdivida'; t.cat = ''; t.sub = ''; } t.upd = agora; mudou = true; }
    // aprende a conta que paga o cartão (próximas importações já vêm ligadas)
    if (c && c.tipo === 'cartao' && !c.pagaPor && /PAGAMENTO (DE )?FATURA/.test(P.norm(t.desc || ''))) { c.pagaPor = t.conta; c.upd = agora; mudou = true; } }
  for (const c of S.contas.filter(c => c.tipo === 'cartao' && cobraDe(c) === 'fatura')) if (conciliaFaturaMensal(c, agora)) mudou = true;
  // só cartões em que cada compra tem o seu vencimento (BônusCred)
  for (const c of S.contas.filter(c => c.prazo)) {
    const itens = live().filter(t => t.conta === c.id && t.valor < 0 && t.venc && !t.juros);
    const estado = t => (t.pagoPor || '') + '|' + (t.pagoEm || '') + '|' + (t.aberto ? 1 : 0), antes = new Map(itens.map(t => [t, estado(t)]));
    const manual = new Set(live().filter(t => t.travado && t.cartao === c.id).map(t => t.id));
    // vencimento nunca é data de pagamento: compra "paga" sem pagamento do banco fica quitada, sem data
    for (const t of itens) if (t.pagoPor && !manual.has(t.pagoPor)) { delete t.pagoPor; delete t.pagoEm; delete t.pagoAuto; if (!t.quitada) t.aberto = true; }
    for (const pg of live().filter(t => t.cartao === c.id && t.valor < 0 && !manual.has(t.id)).sort((a, b) => a.data.localeCompare(b.data))) {
      const D = pg.data, A = -pg.valor;
      const doPrint = itens.filter(t => t.pagoEm && !t.pagoPor && t.pagoEm >= P.addDays(D, -3) && t.pagoEm <= P.addDays(D, 3));
      // o pagamento quita as compras pela ordem do vencimento, só do último mês (as mais antigas foram pagas antes do extrato)
      const abertas = itens.filter(t => !t.pagoEm && t.data <= D && t.venc >= P.addDays(D, -40)).sort((a, b) => a.venc.localeCompare(b.venc) || a.data.localeCompare(b.data));
      let soma = doPrint.reduce((a, t) => a - t.valor, 0); const baixa = [];
      if (!doPrint.length) for (const t of abertas) { if (soma - t.valor > A + 0.01) break; soma -= t.valor; baixa.push(t); }
      for (const t of baixa) { t.pagoEm = D; t.pagoPor = pg.id; t.pagoAuto = true; delete t.aberto; }
      // v69.3: o que sobra paga primeiro compras atrasadas mais antigas que a janela (em aberto no app), da mais antiga para a mais nova, antes de virar juros
      if (!doPrint.length) for (const t of itens.filter(t => !t.pagoEm && !t.quitada && t.data <= D && t.venc < P.addDays(D, -40) && !baixa.includes(t)).sort((a, b) => a.venc.localeCompare(b.venc) || a.data.localeCompare(b.data))) { if (soma - t.valor > A + 0.01) break; soma -= t.valor; baixa.push(t); t.pagoEm = D; t.pagoPor = pg.id; t.pagoAuto = true; delete t.aberto; }
      const dif = Math.round((A - soma) * 100) / 100, jid = c.id + '|juros|' + pg.id, ex = S.tx.find(x => x.id === jid);
      const todas = abertas.every(t => baixa.includes(t));
      const soPrint = !!doPrint.length;
      const pagas = doPrint.concat(baixa), atrasou = pagas.filter(t => (t.pagoEm || D) > t.venc);
      // o que sobrou em aberto ainda não venceu na data do pagamento: o que passou das compras vencidas é juros, não pagamento parcial
      const restoVencido = abertas.filter(t => !baixa.includes(t) && t.venc <= D);
      const ok = soPrint || todas || restoVencido.length === 0;
      pg.fatura = { compras: Math.round(soma * 100) / 100, dif: ok ? dif : 0, falta: ok ? 0 : restoVencido.reduce((a, t) => a - t.valor, 0), nAtraso: atrasou.length, atrasadas: atrasou.map(t => t.id) };
      // v68.2: a diferença a mais no pagamento sempre vira juros e multa (o app avisa; dá para corrigir em Faturas › Calcular juros)
      const venceu = true;
      if (ok && dif > 0.01 && pagas.length) {
        const fat = 'fatura de ' + MES[+D.slice(5, 7) - 1].toLowerCase();
        const nj = venceu ? { desc: (atrasou.length ? 'Juros por atraso – ' : 'Juros e multa – ') + fat + ' (' + c.nome + ')', nome: (atrasou.length ? 'Juros por atraso – ' : 'Juros e multa – ') + fat, cat: cn('div'), sub: 'Juros e multas' } : { desc: 'Diferença no pagamento ' + c.nome, nome: 'Pagou a mais que as compras', cat: '', sub: '' };
        pg.fatura.juros = venceu;
        if (ex && ex.del && ex.apagadoMao) { pg.fatura.dif = 0; delete pg.fatura.juros; }
        if (!ex) { S.tx.push(Object.assign({ id: jid, conta: c.id, data: D, pagoEm: D, valor: -dif, tipo: 'despesa', juros: pg.id, criado: agora, upd: agora }, nj)); mudou = true; }
        else if (!ex.travado && !ex.apagadoMao && (ex.del || Math.abs(ex.valor + dif) > 0.004 || ex.desc !== nj.desc)) { if (ex.del) ex.restaurado = agora; Object.assign(ex, nj, { valor: -dif }); delete ex.del; ex.upd = agora; mudou = true; }
      } else if (ex && !ex.del && !ex.travado) { ex.del = true; ex.upd = agora; mudou = true; }
    }
    const vivos = new Set(live().filter(t => t.cartao === c.id).map(t => t.id));
    for (const j of live().filter(t => t.conta === c.id && t.juros && !vivos.has(t.juros) && !t.travado)) { j.del = true; j.upd = agora; mudou = true; }
    for (const t of itens) if (estado(t) !== antes.get(t)) { t.upd = agora; mudou = true; }
  }
  return mudou;
}
// dinheiro que vai para o cofrinho/caixinha/cotas aparece também na conta de investimento (ligada à conta)
const ehCapital = d => /CAPITAL/.test(P.norm(d || ''));
function espelhaInvest(t, c, agora = Date.now()) {
  let criou = '';
  const cap = ehCapital(t.desc);
  const nmC = cap ? '' : (t.desc || '').replace(/^.*?(dinheiro\s+(reservado|retirado|guardado|resgatado)|aplica[çc][ãa]o|resgate)\s*(rdb)?\s*/i, '').replace(/\s+\d{6,}.*$/, '').trim();
  const nomeInv = cap ? 'Cotas capital ' + (c.banco || c.nome) : nmC && nmC.length > 2 ? nmC : 'Cofrinho ' + (c.banco || c.nome);
  const daConta = S.contas.filter(x => x.tipo === 'invest' && (x.daConta === c.id || (!x.daConta && x.dono === c.dono && P.norm(x.banco) === P.norm(c.banco))));
  let inv = daConta.find(x => P.norm(x.nome) === P.norm(nomeInv)) || (cap ? null : daConta.find(x => /^COFRINHO (MERCADO PAGO|NUBANK|INTER|SICREDI)$/.test(P.norm(x.nome)) && !live().some(y => y.conta === x.id)));
  if (inv && P.norm(inv.nome) !== P.norm(nomeInv) && nmC) { inv.nome = nomeInv; inv.upd = agora; }
  if (!inv) { inv = { id: 'inv-' + uid(), nome: nomeInv, dono: c.dono, tipo: 'invest', banco: c.banco || c.nome, daConta: c.id, chaves: [], saldoIni: 0, parcial: true, upd: agora }; if (cap) inv.capital = true; S.contas.push(inv); criou = inv.nome; }
  if (!inv.daConta) inv.daConta = c.id;
  const pal = cap ? (t.valor < 0 ? 'Integralizado de ' : 'Capital devolvido para ') : (t.valor < 0 ? 'Guardado de ' : 'Resgatado para ');
  if (!S.tx.some(x => x.id === 'esp|' + t.id)) S.tx.push({ id: 'esp|' + t.id, conta: inv.id, data: t.data, desc: pal + c.nome, nome: pal + c.nome, valor: -t.valor, tipo: 'transf', cat: 'Investimento', sub: '', criado: agora, upd: agora });
  t.cofre = inv.id; t.upd = agora;
  // saldo do cofrinho = o que entrou por ele; se começar com resgate, não dá para saber (pede o saldo)
  if (inv.parcial && !inv.saldoRef && !inv.saldoIni && S.tx.filter(x => !x.del && x.conta === inv.id).reduce((a, x) => a + x.valor, 0) < -0.004) { inv.semSaldo = true; delete inv.parcial; }
  return criou;
}
// ---- contratos de crédito (PDF do Mercado Pago e do Nubank)
function achaDono(nome) {
  const N = P.norm(nome || ''); if (!N) return null;
  const p = S.pessoas.find(p => [p.nome, ...(p.aliases || [])].some(a => { const A = P.norm(a); return A && A.length > 3 && (N.includes(A) || A.includes(N)); }));
  return p ? p.id : null;
}
function ajustaContrato(c) {
  if (!c.parcelas || !c.parcelas.length) return c;
  c.total = c.parcelas.length; c.pagas = c.parcelas.filter(x => x.pago).length;
  const prox = c.parcelas.find(x => !x.pago) || c.parcelas[c.parcelas.length - 1];
  c.parcela = prox.valor; c.dia = +prox.venc.slice(8, 10);
  return c;
}
// valor “cheio” da parcela, para medir o desconto por antecipar: nas dívidas de parcela fixa, a maior parcela do contrato
function valorCheio(c, x) {
  if (c.variavel || !c.parcelas || !c.parcelas.length) return x.valor;
  const V = c.parcelas.map(y => y.valor), mx = Math.max(...V), mn = Math.min(...V);
  return mn >= mx * 0.95 ? Math.max(mx, x.valor) : x.valor;
}
// desconto (pagou até o vencimento por menos) ou juros (pagou depois, por mais), por parcela
function acertoParcela(c, x, pago, data) {
  if (x.descMan) return;
  const cheio = valorCheio(c, x), d = Math.round((cheio - pago) * 100) / 100;
  delete x.desc; delete x.jur;
  if (d > 0.009 && data <= P.addDays(x.venc, 3)) x.desc = d;
  else if (d < -0.009 && data > P.addDays(x.venc, 3)) x.jur = -d;
}
// parcelas marcadas como pagas (pelo contrato ou à mão) sem o pagamento ligado: procura no extrato o pagamento daquele dia
// (uma parcela, ou várias dívidas do mesmo banco pagas juntas) e liga, calculando desconto ou juros
function vinculaParcelasPagas(ag) {
  ag = ag || Date.now(); let n = 0;
  const usados = new Set(live().filter(t => t.contrato).map(t => t.id));
  const soltas = []; for (const c of S.contratos || []) for (const x of c.parcelas || []) if (x.pago && x.pagoEm && !x.pagoTx && !x.manual) soltas.push({ c, x });
  const contasDe = c => S.contas.filter(k => k.tipo === 'conta' && (c.dono === 'casa' || k.dono === c.dono || (c.chaves || []).length)).map(k => k.id);
  const pega = (t, Q) => { const A = -t.valor, soma = Q.reduce((a, q) => a + q.x.valor, 0);
    for (const q of Q) { q.x.pagoTx = t.id; acertoParcela(q.c, q.x, Q.length === 1 ? A : q.x.valor * (A / soma), t.data); }
    const ids = [...new Set(Q.map(q => q.c.id))]; t.contrato = ids[0]; if (ids.length > 1) t.contratos = ids; else delete t.contratos;
    const ds = Q.reduce((a, q) => a + (q.x.desc || 0), 0); if (ds > 0.009) t.desconto = Math.round(ds * 100) / 100; else delete t.desconto;
    if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' });
    t.upd = ag; usados.add(t.id); for (const c of new Set(Q.map(q => q.c))) { c.upd = ag; ajustaContrato(c); } n += Q.length; };
  // 1) pagamento do mesmo dia com o valor exato de uma parcela, ou da soma das parcelas pagas naquele dia (dívidas do mesmo banco)
  const porDia = new Map(); for (const q of soltas) if (!q.x.pagoTx) { const k = q.x.pagoEm + '|' + P.norm(q.c.banco || q.c.id); if (!porDia.has(k)) porDia.set(k, []); porDia.get(k).push(q); }
  for (const Q of porDia.values()) {
    const ok = new Set(contasDe(Q[0].c)), soma = Math.round(Q.reduce((a, q) => a + q.x.valor, 0) * 100) / 100;
    const cands = live().filter(t => t.valor < 0 && ok.has(t.conta) && !usados.has(t.id) && !t.contrato && !t.contratos && ['despesa', 'pagdivida'].includes(t.tipo) && Math.abs(P.diffDias(t.data, Q[0].x.pagoEm)) <= 1);
    const t = cands.find(t => Math.abs(-t.valor - soma) <= 0.02); if (t) { pega(t, Q); continue; }
    for (const q of Q) { const u = cands.find(t => !usados.has(t.id) && Math.abs(-t.valor - q.x.valor) <= 0.02); if (u) pega(u, [q]); }
  }
  // 2) o lançamento já ligado ao contrato, do mesmo dia, com valor parecido (até 5%)
  for (const q of soltas) { if (q.x.pagoTx) continue;
    const t = live().find(t => t.contrato === q.c.id && !(t.contratos || []).length && t.valor < 0 && Math.abs(P.diffDias(t.data, q.x.pagoEm)) <= 1 && !q.c.parcelas.some(y => y.pagoTx === t.id) && Math.abs(-t.valor - q.x.valor) <= q.x.valor * 0.05);
    if (t) pega(t, [q]); }
  if (n) IDX = null;
  return n;
}
function somaDescontoTx(t) {
  let d = 0; for (const c of S.contratos || []) for (const x of c.parcelas || []) if (x.pagoTx === t.id) d += x.desc || 0;
  d = Math.round(d * 100) / 100; if (d > 0.009) t.desconto = d; else delete t.desconto;
}
// detalhe da dívida: parcelas pagas com o lançamento ligado e o desconto ou os juros (editável)
function detalheContrato(c) {
  if (!c) return;
  const P0 = c.parcelas || [], pagas = P0.filter(x => x.pago), pend = P0.filter(x => !x.pago), resta = restoContrato(c);
  const eco = () => P0.reduce((a, x) => a + (x.pago && x.desc > 0 ? x.desc : 0), 0), jur = () => P0.reduce((a, x) => a + (x.pago && x.jur > 0 ? x.jur : 0), 0);
  const icone = iconeDivida(c);
  const jurosC = c.totalPagar && c.liberado ? c.totalPagar - c.liberado : 0, atrC = parcAtrasadas(c), jrC = -live().filter(t => t.jurosDe === c.id).reduce((a, t) => a + t.valor, 0), qs = pend.length ? quitacaoSugerida(c) : null;
  const JP = ehMC(c) ? jurosParcelas(c) : null, IP = ehMC(c) ? iofParcelas(c) || {} : {};
  const outros = t => { const L = []; for (const k of S.contratos) if (k !== c) for (const y of k.parcelas || []) if (y.pagoTx === t.id) L.push('a parcela ' + y.n + ' de ' + k.nome); return L; };
  const linha = x => { const t = x.pagoTx && S.tx.find(y => y.id === x.pagoTx && !y.del), cx = t && conta(t.conta), atras = x.pagoEm > P.addDays(x.venc, 3), v = atras ? x.jur || 0 : x.desc || 0, ou = t ? outros(t) : [];
    return `<div class="pcl"><div class="row between"><b class="small">Parcela ${x.n} · venc. ${esc(dshort(x.venc))}</b><span class="tag acc">paga ${esc(dshort(x.pagoEm || x.venc))}</span></div>
      ${t ? `<div class="pctx" data-dctx="${esc(t.id)}">${cx ? logoMini(cx, 20) : ''}<span class="m">${esc(t.nome || t.desc)} · ${esc(cx ? cx.nome : '')}</span><b>${esc(brl(-t.valor))}</b>${ti('chevron-right', 14)}</div>
        ${ou.length ? `<div class="tiny" style="margin-top:4px">Este pagamento também pagou ${esc(ou.join(' e '))}</div>` : ''}
        <div class="row" style="gap:8px;margin-top:8px"><span class="small" style="flex:1">${atras ? 'Juros e multas' : 'Desconto'}</span><input class="f dcin" data-dcn="${x.n}" data-dck="${atras ? 'jur' : 'desc'}" inputmode="decimal" value="${v ? String(v.toFixed(2)).replace('.', ',') : ''}" placeholder="0,00">${x.descMan ? '<span class="tag amb" style="font-size:10px">informado</span>' : ''}</div>
        <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="linkbtn" data-dcdes="${x.n}" style="color:var(--red)">Desligar</button></div>`
      : `<div class="pctx sem" data-dcliga="${x.n}">${ti('link', 15)}<span class="m">Sem lançamento ligado</span><b style="color:var(--acc2)">Ligar ao lançamento</b></div><div id="dcl-${x.n}"></div>`}</div>`; };
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button><b>${esc(c.nome)}</b><button class="iconbtn" id="dc-edit" aria-label="Editar" style="box-shadow:none;background:var(--soft)">${ti('pencil', 18)}</button></div>
    <div class="card" style="margin:0"><div class="row between"><div class="row">${icone}<div><div style="font-weight:700">${esc(c.nome)}</div><div class="small muted">${donoTag(c.dono)} ${P0.length} parcelas</div></div></div><div style="text-align:right"><b>${esc(brl(resta))}</b><div class="tiny">falta</div></div></div>
      <div class="bar" style="margin:12px 0 6px"><i style="width:${P0.length ? pagas.length / P0.length * 100 : 0}%;background:var(--amb)"></i></div>
      <div class="tiny">${pagas.length} de ${P0.length} pagas${pend[0] ? ' · próxima ' + esc(dshort(pend[0].venc)) : c.quitado ? ' · quitada em ' + esc(dshort(c.quitado)) : ''}</div>
      <div id="dc-eco"></div>
      ${ehMC(c) ? `<div class="small" style="margin-top:10px">${ti('shopping-bag', 14, 'style="vertical-align:-2px"')} Mercado Crédito · <b>${esc(MODOS_MC[c.modo] || 'Crédito')}</b>${c.modo === 'produto' && c.produto && c.produto.cat ? ' · ' + esc(c.produto.cat + (c.produto.sub ? ' › ' + c.produto.sub : '')) : ''}</div>
        ${c.modo === 'produto' && c.liberado ? `<div class="small" style="margin-top:4px">Produto <b>${esc(brl((c.vista || 0) + c.liberado))}</b>${c.vista ? `: ${esc(brl(c.vista))} pago na hora + ${esc(brl(c.liberado))} financiados` : ''}${c.iof ? ` · IOF ${esc(brl(c.iof))}` : ''}</div>` : ''}` : ''}
      ${jurosC > 0 ? `<div class="small" style="margin-top:10px">${ehMC(c) && c.modo === 'produto' ? 'Financiou' : 'Pegou'} <b>${esc(brl(c.liberado))}</b> e vai pagar <b>${esc(brl(c.totalPagar))}</b>: <b style="color:var(--red)">${esc(brl(jurosC))} de juros</b>${c.juros ? ` (${String(c.juros).replace('.', ',')}% ao mês)` : ''}.</div>` : ''}
      ${c.entrada ? `<div class="small" style="margin-top:6px">Entrada de <b>${esc(brl(c.entrada.valor))}</b> ${c.entrada.pago ? '<span style="color:var(--grn)">paga</span>' : `<span style="color:var(--amb)">a pagar${c.entrada.data ? ' em ' + dshort(c.entrada.data) : ''}</span>`}</div>` : ''}
      ${jrC > 0.009 ? `<div class="small" style="margin-top:6px">Juros por atraso já pagos: <b style="color:var(--red)">${esc(brl(jrC))}</b></div>` : ''}
      ${c.tipo === 'fgts' ? '<div class="tiny" style="margin-top:6px">Descontado direto do FGTS: não sai da conta e não entra nas despesas.</div>' : ''}</div>
    ${atrC.length ? `<div class="banner red" style="margin:0 0 10px">${ti('alert-triangle', 18)} <span>${atrC.length} parcela(s) atrasada(s): <b>${esc(brl(atrC.reduce((a, x) => a + x.valor, 0)))}</b>. Atrasar cobra juros.</span></div>` : ''}
    ${qs ? `<div class="banner amb" style="margin:0 0 10px">${ti('help-circle', 18)} <span>O pagamento de <b>${esc(brl(-qs.t.valor))}</b> em ${esc(dshort(qs.t.data))} quitou esta dívida? Faltavam ${esc(brl(qs.soma))}.</span><button class="btn sm" data-quitar="${c.id}" data-qtx="${esc(qs.t.id)}">Ver</button></div>` : ''}
    ${pagas.length ? `<div class="grupo-t">Parcelas pagas</div><div class="card" style="padding:4px 14px">${pagas.map(linha).join('')}</div>` : ''}
    ${pend.length ? `<div class="grupo-t">Faltam</div><div class="card" style="padding:4px 14px">${pend.slice(0, 6).map(x => `<div class="pcl"><div class="row between"><span class="small">Parcela ${x.n} · venc. ${esc(dshort(x.venc))}</span><b class="small">${esc(brl(x.valor))}</b></div>${JP && JP[x.n] > 0.004 ? `<div class="tiny">${esc(brl(x.valor - JP[x.n] - (IP[x.n] || 0)))} ${c.modo === 'produto' ? 'do produto' : 'do empréstimo'} + <span style="color:var(--red)">${esc(brl(JP[x.n]))} de juros</span>${IP[x.n] > 0.004 ? ` + ${esc(brl(IP[x.n]))} de IOF` : ''}</div>` : ''}</div>`).join('')}${pend.length > 6 ? `<div class="tiny" style="padding:8px 0">e mais ${pend.length - 6}</div>` : ''}</div>` : ''}
    ${pend.length ? `<div class="grid2" style="margin-top:12px"><button class="btn" data-quitar="${c.id}">Quitar</button><button class="btn" id="dc-mais1">${ti('plus', 15)} 1 paga</button></div>` : ''}
    <button class="btn pri full" id="dc-ok" style="margin-top:10px">Salvar</button>`);
  if (s.querySelector('#dc-mais1')) s.querySelector('#dc-mais1').onclick = () => { const x = (c.parcelas || []).find(y => !y.pago); if (x) { x.pago = true; x.pagoEm = today(); x.manual = true; } ajustaContrato(c); c.upd = Date.now(); save(); s.remove(); render(); detalheContrato(c); toast('Parcela ' + c.pagas + '/' + c.total + ' marcada como paga'); };
  const pintaEco = () => { const e = eco(), j = jur(); s.querySelector('#dc-eco').innerHTML = (e > 0.009 ? `<div class="tiny" style="margin-top:6px;color:var(--grn)">${ti('discount', 13, 'style="vertical-align:-2px"')} Economizou ${esc(brl(e))} com desconto por pagar adiantado</div>` : '') + (j > 0.009 ? `<div class="tiny" style="margin-top:4px;color:var(--red)">${ti('alert-triangle', 13, 'style="vertical-align:-2px"')} Pagou ${esc(brl(j))} de juros por atraso</div>` : ''); };
  pintaEco();
  const mexidos = new Set();
  s.querySelectorAll('[data-dcn]').forEach(inp => inp.oninput = () => { const x = P0.find(y => y.n === +inp.dataset.dcn), v = Math.round((P.money(inp.value) || 0) * 100) / 100; x[inp.dataset.dck] = v; if (!v) delete x[inp.dataset.dck]; x.descMan = true; mexidos.add(x); pintaEco(); });
  s.querySelectorAll('[data-dctx]').forEach(el => el.onclick = () => { const t = S.tx.find(y => y.id === el.dataset.dctx); if (t) { s.remove(); editarTx(t); } });
  s.querySelectorAll('[data-dcdes]').forEach(b => b.onclick = () => confirma('Desligar o pagamento desta parcela? A parcela continua paga.', () => {
    const x = P0.find(y => y.n === +b.dataset.dcdes), t = S.tx.find(y => y.id === x.pagoTx), ag = Date.now(); for (const id of (x.pagoTxs || [])) { const o = S.tx.find(y => y.id === id); if (o && o !== t) { delete o.contrato; o.desligado = true; o.upd = ag; } } delete x.pagoTx; delete x.pagoTxs; delete x.desc; delete x.jur; delete x.descMan; x.manual = true;
    if (t) { const ainda = S.contratos.some(k => (k.parcelas || []).some(y => y.pagoTx === t.id)); if (!ainda) { delete t.contrato; delete t.contratos; t.desligado = true; } somaDescontoTx(t); t.upd = ag; }
    c.upd = ag; save(); s.remove(); detalheContrato(c); }, 'Desligar'));
  s.querySelectorAll('[data-dcliga]').forEach(b => b.onclick = () => {
    const x = P0.find(y => y.n === +b.dataset.dcliga), ref = x.pagoEm || x.venc, ok = new Set(S.contas.filter(k => k.tipo === 'conta').map(k => k.id));
    const L = live().filter(t => t.valor < 0 && ok.has(t.conta) && Math.abs(P.diffDias(t.data, ref)) <= 10 && t.tipo !== 'transf').sort((a, b) => Math.abs(-a.valor - x.valor) - Math.abs(-b.valor - x.valor)).slice(0, 6);
    s.querySelector('#dcl-' + x.n).innerHTML = L.length ? `<div class="tiny" style="margin:8px 0 4px">Pagamentos perto de ${esc(dshort(ref))}:</div>` + L.map(t => `<div class="pctx" data-dcpick="${esc(t.id)}"><span class="m">${esc(t.nome || t.desc)} · ${esc(conta(t.conta).nome)} · ${esc(dshort(t.data))}</span><b>${esc(brl(-t.valor))}</b></div>`).join('') : '<div class="tiny" style="margin-top:6px">Nenhum pagamento perto dessa data.</div>';
    s.querySelectorAll('[data-dcpick]').forEach(el => el.onclick = () => { const t = S.tx.find(y => y.id === el.dataset.dcpick), ag = Date.now();
      x.pagoTx = t.id; x.pagoEm = t.data; delete x.manual;
      const ja = [...new Set(S.contratos.filter(k => (k.parcelas || []).some(y => y.pagoTx === t.id)).map(k => k.id))];
      if (ja.length === 1 && (c.parcelas || []).filter(y => y.pagoTx === t.id).length === 1) acertoParcela(c, x, -t.valor, t.data);
      t.contrato = ja[0]; if (ja.length > 1) t.contratos = ja; else delete t.contratos; delete t.desligado;
      if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); somaDescontoTx(t); t.upd = ag; c.upd = ag; ajustaContrato(c); save(); s.remove(); detalheContrato(c); });
  });
  s.querySelector('#dc-edit').onclick = () => { s.remove(); editarContrato(c); };
  s.querySelector('#dc-ok').onclick = () => { const ag = Date.now(); for (const x of mexidos) { const t = x.pagoTx && S.tx.find(y => y.id === x.pagoTx); if (t) { somaDescontoTx(t); t.upd = ag; } } c.upd = ag; save(); s.remove(); render(); if (mexidos.size) toast('Desconto salvo'); };
}
const parcAtrasadas = c => (c.parcelas || []).filter(x => !x.pago && x.venc < today());
const restoContrato = c => (c.entrada && !c.entrada.pago ? c.entrada.valor || 0 : 0) + (c.parcelas && c.parcelas.length ? c.parcelas.filter(x => !x.pago).reduce((a, x) => a + x.valor - (x.parcial || 0), 0) : c.parcela * Math.max(0, c.total - c.pagas));
// um pagamento que quita parcelas de várias dívidas (ex.: dois tratamentos pagos juntos); pago em dia com valor menor = desconto
function pagaParcelas(t, quita, agora) {
  agora = agora || Date.now(); const A = Math.round(-t.valor * 100) / 100, soma = Math.round(quita.reduce((a, q) => a + q.x.valor, 0) * 100) / 100;
  const ultV = quita.reduce((m, q) => q.x.venc > m ? q.x.venc : m, ''), emDia = t.data <= P.addDays(ultV, 3), dif = Math.round((soma - A) * 100) / 100;
  for (const q of quita) { q.x.pago = true; q.x.pagoEm = t.data; q.x.pagoTx = t.id; if (!q.x.descMan) delete q.x.desc;
    if (dif > 0.009) q.x.desc = Math.round(dif * q.x.valor / soma * 100) / 100; q.c.upd = agora; }
  const ids = [...new Set(quita.map(q => q.c.id))]; t.contrato = ids[0]; if (ids.length > 1) t.contratos = ids; else delete t.contratos;
  delete t.desconto; if (dif > 0.009) t.desconto = dif;
  if (dif < -0.009 && !emDia) { // pago a mais com atraso: o que passou é juros
    if (t.valorOrig == null) t.valorOrig = t.valor; t.valor = -soma; const jid = 'jr|' + t.id, nm = 'Juros por atraso - ' + quita[0].c.nome;
    if (!S.tx.some(x => x.id === jid && !x.del)) S.tx.push({ id: jid, conta: t.conta, data: t.data, desc: nm, nome: nm, valor: dif, tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', jurosDe: quita[0].c.id, criado: agora, upd: agora }); }
  if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' });
  t.upd = agora; for (const c of new Set(quita.map(q => q.c))) ajustaContrato(c);
  return { soma, A, dif, emDia };
}
// parcela de cada dívida que um pagamento de uma data deve quitar: a mais antiga em aberto, se vence até 40 dias depois
const parcelaPara = (c, data) => (c.parcelas || []).filter(x => !x.pago && x.venc <= P.addDays(data, 40)).sort((a, b) => a.venc.localeCompare(b.venc))[0] || null;
function baixaVariasDividas(agora) {
  let n = 0; const C = S.contratos.filter(c => c.parcelas && c.tipo !== 'fgts' && (c.chaves || []).some(k => P.norm(k).length >= 3)); if (C.length < 2) return 0;
  const contasC = new Set(S.contas.filter(x => x.tipo === 'conta').map(x => x.id));
  for (const t of live()) {
    if (t.contrato || t.desligado || t.valor >= 0 || !contasC.has(t.conta) || t.tipo === 'transf') continue;
    const N = P.norm((t.desc || '') + ' ' + (t.nome || ''));
    const cs = C.filter(c => c.chaves.some(k => { k = P.norm(k); return k.length >= 3 && N.includes(k); })); if (cs.length < 2) continue;
    const quita = cs.map(c => ({ c, x: parcelaPara(c, t.data) })).filter(q => q.x && t.data >= P.addDays(q.x.venc, -40)); if (quita.length < 2) continue;
    const soma = quita.reduce((a, q) => a + q.x.valor, 0), A = -t.valor;
    if (A > soma + 0.01 || A < soma * 0.8) continue; // até 20% de desconto
    pagaParcelas(t, quita, agora); n += quita.length;
  }
  return n;
}
// Mercado Crédito: um débito só paga as parcelas de todas as compras e empréstimos da linha que vencem no dia
function baixaMercadoCredito(agora) {
  let n = 0; const C = (S.contratos || []).filter(c => ehMC(c) && (c.parcelas || []).some(x => !x.pago)); if (!C.length) return 0;
  const porDono = new Map(); for (const c of C) { if (!porDono.has(c.dono)) porDono.set(c.dono, []); porDono.get(c.dono).push(c); }
  for (const [dono, cs] of porDono) {
    if (cs.length < 2) continue; // uma dívida só: o caminho normal resolve
    const contasC = new Set(S.contas.filter(x => x.tipo === 'conta' && ehMPbanco(x.banco) && (dono === 'casa' || x.dono === dono)).map(x => x.id));
    const cands = live().filter(t => contasC.has(t.conta) && t.valor < 0 && !t.contrato && !t.desligado && t.tipo !== 'transf'
      && /EMPREST|CREDITO|PARCELA/.test(P.norm((t.desc || '') + ' ' + (t.nome || '')))).sort((a, b) => a.data.localeCompare(b.data));
    for (const t of cands) {
      const A = -t.valor;
      // parcelas em aberto que vencem perto do pagamento (de 40 dias antes até 10 dias depois), agrupadas pelo vencimento
      const quita = cs.map(c => ({ c, x: (c.parcelas || []).filter(x => !x.pago && t.data >= P.addDays(x.venc, -40) && t.data <= P.addDays(x.venc, 10)).sort((a, b) => a.venc.localeCompare(b.venc))[0] })).filter(q => q.x);
      if (quita.length < 2) continue;
      const soma = quita.reduce((a, q) => a + q.x.valor, 0), jq = quita.reduce((a, q) => a + ((jurosParcelas(q.c) || {})[q.x.n] || 0), 0);
      if (A > soma + 0.01 || A < soma - Math.min(jq || soma * 0.1, soma * 0.1) - 0.01) continue; // antecipado: o desconto não passa dos juros nem de 10%
      pagaParcelas(t, quita, agora); n += quita.length;
    }
  }
  if (n) PAGOS_MC = null;
  return n;
}
// compra do Mercado Livre em que parte saiu na hora (o limite não cobriu tudo): esse débito vai para a categoria do produto
function vinculaVistaMC(agora) {
  let n = 0;
  for (const c of (S.contratos || []).filter(c => ehMC(c) && c.modo === 'produto' && c.vista > 0.004)) {
    let t = c.vistaTx && S.tx.find(x => x.id === c.vistaTx && !x.del);
    if (!t) { const d0 = c.contratado || ((c.parcelas || [])[0] || {}).venc; if (!d0) continue;
      const contas = new Set(S.contas.filter(x => c.dono === 'casa' || x.dono === c.dono).map(x => x.id));
      t = live().filter(x => contas.has(x.conta) && Math.abs(-x.valor - c.vista) < 0.011 && Math.abs(P.diffDias(x.data, d0)) <= 3 && !x.contrato && (!x.vistaDe || x.vistaDe === c.id))
        .sort((a, b) => Math.abs(P.diffDias(a.data, d0)) - Math.abs(P.diffDias(b.data, d0)))[0];
      if (!t) continue; c.vistaTx = t.id; c.upd = agora; n++; }
    const cat = c.produto && c.produto.cat ? c.produto.cat : '', sub = cat ? c.produto.sub || '' : '';
    if (t.vistaDe !== c.id || (cat && (t.tipo !== 'despesa' || t.cat !== cat || (t.sub || '') !== sub))) {
      t.vistaDe = c.id; if (cat) Object.assign(t, { tipo: 'despesa', cat, sub }); if (!t.nome || t.nome === t.desc) t.nome = (c.nome || 'Compra') + ' – pago na hora'; t.upd = agora; n++; }
  }
  return n;
}
// liga pagamentos do extrato às parcelas (valor parecido, perto do vencimento, na conta do mesmo banco)
// v69.5: parcela paga em partes (ex.: metade para cada pessoa): soma os pagamentos para os nomes do contrato na janela da parcela
function somaPartes(c, cands, agora) {
  let n = 0; const tol = c.variavel ? 0.3 : 0.12;
  for (const x of (c.parcelas || []).filter(y => !y.pago).sort((a, b) => a.venc.localeCompare(b.venc))) {
    const antes = (x.parcialTxs || []).map(id => S.tx.find(t => t.id === id && !t.del)).filter(Boolean);
    const novos = cands.filter(t => !t.contrato && !t.desligado && t.data >= P.addDays(x.venc, -40) && t.data <= P.addDays(x.venc, 10) && -t.valor < x.valor * (1 - tol));
    if (!novos.length && antes.length === (x.parcialTxs || []).length) continue;
    const L = [...antes, ...novos].sort((a, b) => a.data.localeCompare(b.data)); let soma = 0; const usa = [];
    for (const t of L) { if (soma - t.valor > x.valor * (1 + tol) + 0.01) break; soma -= t.valor; usa.push(t); }
    if (!usa.length) continue;
    for (const t of usa) { t.contrato = c.id; if (!t.travado && t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); t.upd = agora; }
    if (Math.abs(soma - x.valor) <= x.valor * tol) { const ult = usa[usa.length - 1]; x.pago = true; x.pagoEm = ult.data; x.pagoTx = usa[0].id; x.pagoTxs = usa.map(t => t.id); delete x.parcial; delete x.parcialTxs; acertoParcela(c, x, r2(soma), ult.data); n++; }
    else { x.parcial = r2(soma); x.parcialTxs = usa.map(t => t.id); }
    c.upd = agora;
  }
  return n;
}
function baixaContratos() {
  let n = 0; const agora = Date.now();
  // parcela paga por um lançamento que foi apagado (extrato importado duas vezes, conta excluída): liga no mesmo pagamento que ficou
  { const vivo = new Map(live().map(t => [t.id, t])), suf = id => String(id || '').replace(/^[^|]*\|/, '');
    const porSuf = new Map(); for (const t of vivo.values()) if (t.valor < 0 && /\|/.test(t.id)) porSuf.set(suf(t.id), t);
    for (const c of S.contratos || []) for (const x of c.parcelas || []) if (x.pago && x.pagoTx && !vivo.has(x.pagoTx)) { const t = porSuf.get(suf(x.pagoTx)); if (t) { x.pagoTx = t.id; c.upd = agora; n++; } } }
  n += vinculaVistaMC(agora);
  n += vinculaParcelasPagas(agora);
  n += baixaVariasDividas(agora);
  n += baixaMercadoCredito(agora);
  for (const c of S.contratos) {
    const chaves = (c.chaves || []).map(P.norm).filter(k => k.length >= 3);
    if (!c.parcelas || (!c.banco && !chaves.length)) continue;
    const usados = new Set(live().filter(t => t.contrato).map(t => t.id));
    let cands;
    if (chaves.length) { const contasC = S.contas.filter(x => x.tipo === 'conta').map(x => x.id); // o nome no extrato já identifica; vale pagar da conta de qualquer um
      cands = live().filter(t => contasC.includes(t.conta) && t.valor < 0 && !usados.has(t.id) && chaves.some(k => P.norm(t.desc + ' ' + (t.nome || '')).includes(k))); }
    else { const contasC = S.contas.filter(x => x.tipo === 'conta' && x.dono === c.dono && P.norm(x.banco) === P.norm(c.banco)).map(x => x.id);
      cands = live().filter(t => contasC.includes(t.conta) && t.valor < 0 && !usados.has(t.id) && /EMPREST|CREDITO|PARCELA|MERCADO CREDITO|EMPRESTIMO/.test(P.norm(t.desc + ' ' + (t.nome || '')))); }
    cands.sort((a, b) => a.data.localeCompare(b.data));
    const antes = n;
    const tol = c.variavel ? 0.3 : ehMC(c) ? 0.08 : 0.12, pend = () => c.parcelas.filter(x => !x.pago);
    for (const t of cands) {
      if (t.contrato || t.desligado || !pend().length) continue;
      const A = -t.valor;
      // 1) parcela do mês, paga em dia (ou até 10 dias depois) com valor parecido
      const emDia = pend().filter(x => t.data >= P.addDays(x.venc, -40) && t.data <= P.addDays(x.venc, 10) && Math.abs(A - x.valor) <= x.valor * tol && !(t.data < P.addDays(x.venc, -10) && A > x.valor + 0.009)) // v69.5: adiantado não paga a mais
        .sort((a, b) => Math.abs(P.diffDias(t.data, a.venc)) - Math.abs(P.diffDias(t.data, b.venc)))[0];
      let quita = [], atrasou = false;
      if (emDia) { quita = [emDia]; atrasou = t.data > P.addDays(emDia.venc, 3) && A > emDia.valor + 0.009 && !c.variavel;
        if (!c.variavel && t.data <= P.addDays(emDia.venc, 3)) { acertoParcela(c, emDia, A, t.data); if (emDia.desc) t.desconto = emDia.desc; else delete t.desconto; } }
      else {
        // 2) atrasadas: quita da mais antiga para a mais nova; o que sobrar é juros
        const venc = pend().filter(x => x.venc < P.addDays(t.data, -3));
        const devidas = venc.reduce((a, x) => a + x.valor, 0);
        if (!venc.length || A < venc[0].valor * 0.95 || A > devidas * 1.6 + 0.01) continue;
        let soma = 0; for (const x of venc) { if (quita.length && soma + x.valor > A + 0.01) break; quita.push(x); soma += x.valor; }
        atrasou = true;
      }
      const soma = quita.reduce((a, x) => a + x.valor, 0);
      for (const x of quita) { x.pago = true; x.pagoEm = t.data; x.pagoTx = t.id; }
      t.contrato = c.id; t.upd = agora; n += quita.length;
      const resto = Math.round((A - soma) * 100) / 100;
      if (resto > 0.009 && atrasou) {
        // separa o juros do pagamento: a parcela fica como pagamento de dívida e o juros entra como despesa
        if (t.valorOrig == null) t.valorOrig = t.valor; t.valor = -Math.round(soma * 100) / 100;
        const jid = 'jr|' + t.id;
        if (!S.tx.some(x => x.id === jid)) S.tx.push({ id: jid, conta: t.conta, data: t.data, desc: 'Juros por atraso - ' + c.nome, nome: 'Juros por atraso - ' + c.nome, valor: -resto, tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', jurosDe: c.id, criado: agora, upd: agora });
      } else if (Math.abs(resto) > 0.009 && c.variavel && quita.length === 1) { const p = quita[0], v = Math.round(A * 100) / 100; p.valor = v; for (const x of c.parcelas) if (!x.pago && x.venc > p.venc) x.valor = v; }
      if (!t.travado && t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' });
    }
    if (chaves.length) n += somaPartes(c, cands, agora); // v69.5
    if (c.entrada && !c.entrada.pago && chaves.length && c.entrada.data) { const t = cands.find(t => !t.contrato && Math.abs(-t.valor - c.entrada.valor) <= c.entrada.valor * 0.05 && Math.abs(P.diffDias(t.data, c.entrada.data)) <= 10);
      if (t) { c.entrada.pago = true; c.entrada.pagoEm = t.data; t.contrato = c.id; t.upd = agora; n++; if (!t.travado && t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); } }
    ajustaContrato(c); if (n > antes) c.upd = agora;
  }
  return n;
}
function previaContrato(d, nomeArq) {
  const id = 'ct:' + P.norm(d.banco || '').replace(/\s/g, '') + ':' + (d.numero || uid());
  const ex = S.contratos.find(x => x.id === id);
  const dono = (ex && ex.dono) || achaDono(d.cliente) || S.eu;
  const pagas = d.parcelas.filter(x => x.pago).length, resta = d.parcelas.filter(x => !x.pago).reduce((a, x) => a + x.valor, 0);
  const juros = d.totalPagar && d.liberado ? d.totalPagar - d.liberado : null;
  const mc0 = { modo: (ex && ex.modo) || d.modo || 'dinheiro', produto: ex && ex.produto };
  const s = sheet(`<div class="row" style="gap:12px">${logoBanco({ banco: d.banco })}<div><h2 style="margin:0">${esc(d.nome)}</h2><div class="small muted">${esc(nomeArq)}</div></div></div>
  <div class="card" style="margin-top:12px;padding:12px 14px"><div class="list small">
    ${d.liberado ? `<div class="row between" style="padding:4px 0"><span class="muted">${d.mc ? 'Valor do crédito' : 'Valor que caiu na conta'}</span><b>${esc(brl(d.liberado))}${d.iof ? ' + IOF ' + esc(brl(d.iof)) : ''}</b></div>` : ''}
    ${d.totalPagar ? `<div class="row between" style="padding:4px 0"><span class="muted">Total a pagar</span><b>${esc(brl(d.totalPagar))}</b></div>` : ''}
    ${juros ? `<div class="row between" style="padding:4px 0"><span class="muted">Juros e IOF</span><b style="color:var(--red)">${esc(brl(juros))}${d.juros ? ` (${String(d.juros).replace('.', ',')}% ao mês)` : ''}</b></div>` : ''}
    <div class="row between" style="padding:4px 0"><span class="muted">Parcelas</span><b>${d.parcelas.length} · ${pagas} paga(s)</b></div>
    <div class="row between" style="padding:4px 0"><span class="muted">Falta pagar</span><b>${esc(brl(resta))}</b></div>
  </div></div>
  ${d.mc ? `<label class="l">Para que foi?</label><div class="seg" id="ctp-modos">${Object.entries(MODOS_MC).map(([k, n]) => `<button type="button" class="${k === mc0.modo ? 'on' : ''}" data-modo="${k}">${esc(n.replace('Compra no Mercado Livre', 'Compra no ML'))}</button>`).join('')}</div>
  ${d.modo ? `<div class="tiny" style="margin-top:4px">O PDF diz “${esc(d.nome.replace(/ Mercado Pago$/, ''))}”, então já veio marcado.</div>` : ''}
  <div id="ctp-prod"><label class="l">O que comprou</label><input class="f" id="ctp-nome" value="${esc(ex && ex.modo === 'produto' ? ex.nome : '')}" placeholder="ex.: Secador">
  <label class="l">Categoria</label><select class="f" id="ctp-cat">${opcoesDesp(mc0.produto ? mc0.produto.cat + '|' + (mc0.produto.sub || '') : '')}</select></div>` : ''}
  <div class="row" style="gap:10px;align-items:flex-end"><div style="flex:1"><label class="l">De quem é</label><select class="f" id="ctp-dono">${[...S.pessoas.map(p => [p.id, p.nome]), ['casa', 'Casa (os dois)']].map(([k, n]) => `<option value="${k}" ${k === dono ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>${d.mc ? `<div style="flex:1" id="ctp-vw"><label class="l">Pago na hora</label><input class="f" id="ctp-vista" inputmode="decimal" value="${ex && ex.vista ? String(ex.vista).replace('.', ',') : ''}" placeholder="R$ 0,00"></div>` : ''}</div>
  ${d.mc ? '<div class="tiny" id="ctp-vt" style="margin-top:4px">Se uma parte saiu do saldo, Pix ou cartão porque o limite não cobriu tudo.</div><p class="tiny">Vai para Dívidas › Mercado Crédito. Cada parcela entra nos gastos do mês em que for paga, com os juros separados, e o débito do extrato dá baixa sozinho.</p>' : ''}
  ${ex ? '<p class="tiny">Esse contrato já está em Dívidas: atualizo as parcelas pagas.</p>' : d.mc ? '' : '<p class="tiny">Vai para Dívidas, com o vencimento de cada parcela. Os pagamentos que aparecerem no extrato dão baixa sozinhos.</p>'}
  <div class="grid2"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="ctp-ok">${ex ? 'Atualizar' : 'Adicionar dívida'}</button></div>`);
  let modo = mc0.modo;
  const mcUI = () => { if (!d.mc) return; s.querySelector('#ctp-prod').style.display = modo === 'produto' ? '' : 'none'; s.querySelector('#ctp-vw').style.visibility = modo === 'produto' ? '' : 'hidden'; s.querySelector('#ctp-vt').style.display = modo === 'produto' ? '' : 'none'; };
  s.querySelectorAll('#ctp-modos [data-modo]').forEach(x => x.onclick = () => { modo = x.dataset.modo; s.querySelectorAll('#ctp-modos [data-modo]').forEach(y => y.classList.toggle('on', y === x)); mcUI(); });
  mcUI(); campoCatDesp(s.querySelector('#ctp-cat'), () => (s.querySelector('#ctp-nome') || {}).value || '');
  s.querySelector('#ctp-ok').onclick = () => {
    const agora = Date.now();
    const c = ex || { id, tipo: 'emprestimo' };
    if (d.mc) { c.mc = true; c.modo = modo; c.iof = d.iof || undefined; c.financiado = d.financiado || undefined;
      if (modo === 'produto') { const [cat, sub] = s.querySelector('#ctp-cat').value.split('|'); c.produto = cat ? { cat, sub: sub || '' } : undefined;
        const v = Math.abs(P.money(s.querySelector('#ctp-vista').value) || 0); c.vista = v > 0.004 ? Math.round(v * 100) / 100 : undefined;
        const nm = s.querySelector('#ctp-nome').value.trim(); if (nm) c.nome = nm; }
      else { delete c.produto; delete c.vista; }
      if (c.contratado || d.contratado) { const dd = +(d.parcelas[0] || {}).venc?.slice(8); if (modo !== 'extra' && dd && utilMC(d.parcelas[0].venc)) { c.diaLinha = c.diaLinha || dd; guardaDiaMC(s.querySelector('#ctp-dono').value, c.diaLinha); } }
      PAGOS_MC = null; }
    const pagosAntes = new Map(((ex && ex.parcelas) || []).map(x => [x.n, x]));
    Object.assign(c, { numero: d.numero, banco: d.banco, nome: c.nome || (ex && ex.nome) || d.nome, dono: s.querySelector('#ctp-dono').value, liberado: d.liberado, totalPagar: d.totalPagar, juros: d.juros, contratado: d.contratado,
      parcelas: d.parcelas.map(x => { const a = pagosAntes.get(x.n); return a && a.pago && !x.pago ? Object.assign({}, x, { pago: true, pagoEm: a.pagoEm }) : x; }), upd: agora });
    ajustaContrato(c); if (!ex) S.contratos.push(c);
    const n = baixaContratos(); save(); s.remove();
    toast(ex ? 'Dívida atualizada' : 'Dívida adicionada' + (n ? ` · ${n} pagamento(s) encontrados no extrato` : ''));
    V.imp = null; if (V.fila && V.fila.length) return proximoDaFila(); V.tab = 'dividas'; render();
  };
}

// ---- leitura de print (Shopee e outras faturas sem arquivo): o texto da imagem vira lançamentos para conferir
let ocrPronto = null;
function ocr() { if (!ocrPronto) ocrPronto = carregaScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js').then(() => window.Tesseract); return ocrPronto; }
async function prepImagem(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.max(1, Math.min(3.2, 2400 / bmp.width)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  // margem branca em volta: o texto colado na borda do print perdia a primeira letra ("acacão", "bacate", "ueca")
  const M = Math.round(w * 0.04), W2 = w + 2 * M, H2 = h + 2 * M;
  const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W2, H2); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, M, M, w, h);
  const im = g.getImageData(0, 0, W2, H2), d = im.data; let mn = 255, mx = 0;
  for (let i = 0; i < d.length; i += 4) { const y = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; d[i] = y; if (y < mn) mn = y; if (y > mx) mx = y; }
  const esc = 255 / Math.max(1, mx - mn);
  for (let i = 0; i < d.length; i += 4) { const y = (d[i] - mn) * esc; d[i] = d[i + 1] = d[i + 2] = y; }
  g.putImageData(im, 0, 0); return cv;
}
let ocrWorker = null;
async function lerPrint(file, aviso) {
  const T = await ocr();
  if (!ocrWorker) { ocrWorker = await T.createWorker('por', 1, { logger: m => { if (m.status === 'recognizing text' && window.__ocrAviso) window.__ocrAviso(Math.round(m.progress * 100)); } }); await ocrWorker.setParameters({ preserve_interword_spaces: '1' }); }
  window.__ocrAviso = aviso;
  const cv = await prepImagem(file); lerPrint.ultimo = cv;
  const { data } = await ocrWorker.recognize(cv); return data.text || '';
}
// segunda leitura, palavra por palavra com a posição de cada uma (tabelas largas, como o site da BônusCred)
let ocrWorker11 = null;
async function lerPrintPalavras(cv) {
  const T = await ocr();
  if (!ocrWorker11) { ocrWorker11 = await T.createWorker('por', 1); await ocrWorker11.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' }); }
  const { data } = await ocrWorker11.recognize(cv, {}, { text: true, tsv: true }); return data.tsv || '';
}
// dia em que o print foi tirado (para "Hoje" e "Ontem" no print)
const diaDoArquivo = f => { const t = f && f.lastModified; if (!t || t > Date.now() + 864e5) return today(); const d = new Date(t); const x = P.iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); return x > today() ? today() : x; };
const ehImagem = f => /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name || '') || /^image\//.test(f.type || '');
// lê todos os prints antes, para juntar os da mesma fatura (Shopee) e não duplicar
async function preparaPrints(files) {
  const imgs = files.filter(ehImagem); if (!imgs.length) return files;
  const lidos = [];
  for (let i = 0; i < imgs.length; i++) {
    $('#app').innerHTML = cabecalho('Importar', false, false) + `<div class="card empty"><div class="e">${ti('hourglass', 40)}</div>Lendo o print ${i + 1} de ${imgs.length}: <b id="ocr-prog">0%</b><br><span class="small">Na primeira vez demora mais, porque o app baixa o leitor de imagens.</span></div>`;
    try { const txt = await lerPrint(imgs[i], p => { const x = document.querySelector('#ocr-prog'); if (x) x.textContent = p + '%'; }); let res = P.parsePrint(txt, new Date().getFullYear(), imgs[i].name, diaDoArquivo(imgs[i]));
      if (res.banco === 'BônusCred' && lerPrint.ultimo) { const x = document.querySelector('#ocr-prog'); if (x) x.textContent = 'conferindo os valores…';
        try { const r2 = P.parsePrintBonusTsv(await lerPrintPalavras(lerPrint.ultimo)); const bons = R => R.rows.filter(r => !r.semValor && !r.ilegivel).length; if (r2.rows.length && bons(r2) >= bons(res)) res = r2; } catch (e) { } }
      lidos.push({ name: imgs[i].name, res, cv: lerPrint.ultimo }); }
    catch (e) { toast('Não consegui ler ' + imgs[i].name); }
  }
  if (ocrWorker11) { try { await ocrWorker11.terminate(); } catch (e) { } ocrWorker11 = null; }
  const sh = lidos.filter(x => x.res.shopee), outros = lidos.filter(x => !x.res.shopee);
  const juntos = sh.length ? P.juntaShopee(sh.map(x => x.res)).map((res, i) => ({ name: 'Fatura Shopee' + (res.rows[0] ? ' até ' + dshort(res.rows[0].data) : ''), res })) : [];
  for (const j of juntos) { const r = j.res.rows.find(x => /\|falta\|/.test(x.fitid || '')); if (!r) continue;
    const x = document.querySelector('#ocr-prog'); if (x) x.textContent = 'procurando a compra que faltou…';
    const ach = await recuperaShopee(sh.map(y => y.cv).filter(Boolean), Math.abs(r.valor), j.res.rows.map(y => y.desc));
    if (ach) { r.desc = ach.nome + (ach.parc ? ' ' + ach.parc : ''); j.res.aviso = `A compra de ${brl(Math.abs(r.valor))} estava difícil de ler; li como “${ach.nome}”${ach.parc ? ' (' + ach.parc + ')' : ''}. Confira o nome e a parcela.`; } }
  // prints do mesmo lugar (Caju, BônusCred): junta numa importação só
  const grupos = new Map(); for (const x of outros) { const k = x.res.banco + '|' + x.res.tipo; if (!grupos.has(k)) grupos.set(k, { name: x.name, res: Object.assign({}, x.res, { rows: [] }), n: 0 }); const g = grupos.get(k); g.n++; const ids = new Set(g.res.rows.map(r => r.fitid));
    for (const r of x.res.rows) { if (ids.has(r.fitid)) continue;
      // mesmo documento em dois prints (num o valor ficou escondido): fica o que tem valor
      const j = r.doc ? g.res.rows.findIndex(o => o.doc === r.doc) : -1;
      if (j >= 0) { if (g.res.rows[j].semValor && !r.semValor) g.res.rows[j] = r; continue; }
      g.res.rows.push(r); } }
  for (const g of grupos.values()) if (g.res.cofrinho) g.res.rows.sort((a, b) => b.data.localeCompare(a.data));
  const prontos = [...juntos, ...[...grupos.values()].map(g => ({ name: g.n > 1 ? g.n + ' prints · ' + (g.res.banco || 'imagem') : g.name, res: g.res }))];
  return [...files.filter(f => !ehImagem(f)), ...prontos];
}
// valores lidos de imagem: a vírgula às vezes some ("R$4561" = 45,61)
P.moneyOCR = function (s) {
  const m = String(s).replace(/\s+/g, '').match(/(-?)R?[\$S5]?(-?)(\d[\d.]*)(?:[,:](\d{1,2}))?/); if (!m) return null;
  const neg = !!(m[1] || m[2]);
  if (m[4] != null) return { v: P.money(m[3] + ',' + m[4]) * (neg ? -1 : 1), certo: true };
  const dg = m[3].replace(/\D/g, ''); const pm = m[3].match(/^(\d+)\.(\d{2})$/);
  if (pm) return { v: +(pm[1] + '.' + pm[2]) * (neg ? -1 : 1), certo: true };
  return { raw: dg, neg, certo: false, v: (dg.length > 2 ? +dg / 100 : +dg) * (neg ? -1 : 1) };
};
const MESES_LONGOS = { JANEIRO: 1, FEVEREIRO: 2, MARCO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12 };
const anoPara = (mo, refYear) => { const hoje = new Date(); return mo > hoje.getMonth() + 2 && refYear === hoje.getFullYear() ? refYear - 1 : refYear; };
const RS = /-?\s*R\s?[\$S5]\s*-?\s*\d[\d.]*(?:[,:]\s?\d{1,2})?/;
P.parsePrintCaju = function (L, refYear) {
  const rows = [], seen = {}; let data = null, semData = 0;
  for (let i = 0; i < L.length; i++) {
    const N = P.norm(L[i]);
    const md = N.match(/(\d{1,2})\s*DE\s*([A-Z]{4,9})/); if (md && MESES_LONGOS[md[2]]) { data = P.iso(anoPara(MESES_LONGOS[md[2]], refYear), MESES_LONGOS[md[2]], +md[1]); continue; }
    const mm = L[i].match(RS); if (!mm) continue;
    if (!data) { if (/CAIU|^\s*-/.test(N) || /-\s*R\s?[\$S5]/.test(L[i])) semData++; continue; }
    const mv = P.moneyOCR(mm[0]); if (!mv || !mv.v) continue;
    const credito = /CAIU\s*(SALDO|BENEFICIO)|SALDO\s*CAJU/.test(N);
    let nome = '';
    if (!credito) for (const j of [i, i - 1, i + 1]) { const x = (L[j] || '').replace(RS, '').replace(/\.{2,}.*$/, '').replace(/^[^A-Za-zÀ-ú]*(?:\S{1,2}\s+)*/, '').trim(); if (x && !/PIX|ENVIADO|CAIU|SALDO|DE\s+[A-Z]+$/i.test(P.norm(x)) && x.length > 3) { nome = x; break; } }
    const valor = Math.abs(mv.v) * (credito ? 1 : -1);
    const desc = credito ? 'Caiu saldo Caju' : 'Pix enviado - ' + (nome || 'Pix');
    const k = data + '|' + (credito ? 'c' : 'd') + '|' + Math.round(Math.abs(valor) * 100); seen[k] = (seen[k] || 0) + 1;
    rows.push({ data, valor, desc, fitid: 'cj:' + k + '|' + seen[k] });
  }
  // v69.8: avisos (o app do Caju corta nomes longos com "…" e o print pode começar no meio de um dia)
  const avisos = [];
  if (L.some(x => /\.{2,}|…/.test(x) && RS.test(x))) avisos.push('Alguns nomes vieram cortados no app do Caju (terminam em "…"). Confira e complete se quiser.');
  if (semData) avisos.push(`${semData} valor(es) no topo do print ficaram sem data (o dia está acima do que aparece) e não foram importados. Role o print até aparecer a data e importe de novo.`);
  return { formato: 'Imagem', banco: 'Caju', tipo: 'beneficio', rows, aviso: avisos.join(' ') || undefined, confira: semData ? true : undefined };
};
P.parsePrintShopee = function (L, refYear) {
  const T = P.norm(L.join('\n')).replace(/\bO(\d)/g, '0$1');
  const mp = T.match(/(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\w*\s*-\s*(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)/);
  let fim = null; if (mp) { const mo = MESES[mp[4]]; fim = P.iso(anoPara(mo, refYear), mo, +mp[3]); }
  const linhaV = re => { const l = L.find(x => re.test(P.norm(x))); const m = l && l.match(RS); return m ? P.moneyOCR(m[0]) : null; };
  const total = linhaV(/VALOR DA FATURA/), desc = linhaV(/VALOR DESCONTADO/);
  const itens = []; let secP = false; // v69.4: compras na seção “Parcelado” do print
  for (let i = 0; i < L.length; i++) {
    const N = P.norm(L[i]); if (/^\W*PARCELADO\b/.test(N)) { secP = true; continue; } if (/^\W*(A VISTA|À VISTA|COMPRAS A VISTA)\b/.test(N)) { secP = false; continue; } if (/VALOR|TOTAL DE|REEMBOLS|PAGO|FATURA/.test(N)) continue;
    const m = L[i].match(/R\s?[\$S5]\s*\d[\d.]*(?:[,:]\s?\d{1,2})?/); if (!m) continue;
    const mv = P.moneyOCR(m[0]); if (!mv) continue;
    let d = L[i].slice(0, m.index).replace(/[+>]\s*$/, '').replace(/\.{2,}\s*$/, '').trim();
    // tira só sujeira do começo (ícone lido como "e", "@", "©"); palavras curtas como "Kit" e números ficam
    const m0 = d.match(/^(\S{1,3})\s+/); if (m0 && !/^([A-ZÀ-Ú][A-Za-zÀ-ú]{1,2}|\d{1,3})$/.test(m0[1])) d = d.slice(m0[0].length).trim();
    if (!d.replace(/[^A-Za-zÀ-ú]/g, '')) continue; // valor sem nome é o total grande do topo
    const reP = /[\[\(\{|]\s*(\d{1,2})\s*\/\s*(\d{1,2})|(\d{1,2})\s*\/\s*(\d{1,2})\s*[\]\)\}|]/, temV = x => /R\s?[\$S5]\s*\d/.test(x || '');
    let pc = L[i].slice(m.index + m[0].length).match(reP);
    for (let j = i + 1; !pc && j <= i + 3 && j < L.length; j++) { if (temV(L[j])) break; pc = (L[j] || '').match(reP); }
    if (pc && pc[3]) pc = [pc[0], pc[3], pc[4]];
    itens.push({ desc: d, mv, parc: pc ? +pc[1] + '/' + +pc[2] : '', semParc: secP && !pc });
  }
  return { formato: 'Imagem', banco: 'Shopee', tipo: 'loja', shopee: { fim, total: total && total.v, desconto: desc && Math.abs(desc.v), itens }, rows: [] };
};
// junta prints da mesma fatura Shopee e descobre as vírgulas pela soma do "Valor da fatura"
P.juntaShopee = function (lista) {
  const cents = it => it.mv.certo ? Math.round(Math.abs(it.mv.v) * 100) : null;
  const chaveD = x => P.norm(x.desc).replace(/[^A-Z]/g, '').slice(0, 14);
  const mesmo = (a, b) => (a.parc && a.parc === b.parc && chaveD(a).length >= 10 && chaveD(a) === chaveD(b)) || (!a.parc || !b.parc || a.parc === b.parc) && (a.mv.raw && b.mv.raw ? a.mv.raw === b.mv.raw : a.mv.raw ? +a.mv.raw === cents(b) || Math.round(+a.mv.raw * 10) === cents(b) : b.mv.raw ? +b.mv.raw === cents(a) || Math.round(+b.mv.raw * 10) === cents(a) : cents(a) === cents(b));
  const grupos = lista.map(r => ({ fim: r.shopee.fim, total: r.shopee.total, desconto: r.shopee.desconto, itens: r.shopee.itens.map(x => Object.assign({}, x)) }));
  const junta = (g, h) => { g.total = g.total || h.total; g.desconto = g.desconto || h.desconto; g.fim = g.fim || h.fim;
    for (const it of h.itens) { const ja = g.itens.find(x => mesmo(x, it)); if (ja) { if (it.mv.certo && !ja.mv.certo) ja.mv = it.mv; if (!ja.parc && it.parc) ja.parc = it.parc; if (it.semParc) ja.semParc = true; if (P.qualNome(it.desc) > P.qualNome(ja.desc)) ja.desc = it.desc; } else g.itens.push(it); } };
  // primeiro os prints da mesma fatura (mesmo período), depois os sem cabeçalho no grupo com que têm compras em comum
  const com = [], sem = [];
  for (const g of grupos) { if (!g.fim) { sem.push(g); continue; } const a = com.find(x => x.fim === g.fim); if (a) junta(a, g); else com.push(g); }
  for (const g of sem) { let alvo = null, best = 0; for (const a of com) { const n = g.itens.filter(it => a.itens.some(x => mesmo(x, it))).length; if (n > best) { best = n; alvo = a; } } if (alvo) junta(alvo, g); else com.push(g); }
  const out = [];
  for (const g of com) {
    // dentro do grupo, tira repetidos que sobraram
    const its = []; for (const it of g.itens) { const ja = its.find(x => mesmo(x, it)); if (ja) { if (it.mv.certo && !ja.mv.certo) ja.mv = it.mv; if (!ja.parc && it.parc) ja.parc = it.parc; if (P.qualNome(it.desc) > P.qualNome(ja.desc)) ja.desc = it.desc; } else its.push(it); } g.itens = its;
    const inc = g.itens.filter(x => !x.mv.certo && x.mv.raw.length >= 2), fixo = g.itens.filter(x => !inc.includes(x)).reduce((a, x) => a + Math.abs(x.mv.v), 0);
    let bateu = false, falta = null;
    if (g.total && inc.length <= 14) {
      let melhor = null;
      for (let m = 0; m < (1 << inc.length); m++) {
        let s = fixo; inc.forEach((x, i) => s += +x.mv.raw / ((m >> i) & 1 ? 10 : 100));
        if (Math.abs(s - g.total) < 0.006) { melhor = { m, s }; bateu = true; break; }
        if (s <= g.total + 0.005 && (!melhor || s > melhor.s)) melhor = { m, s };
      }
      if (melhor) { inc.forEach((x, i) => x.mv = { v: +x.mv.raw / ((melhor.m >> i) & 1 ? 10 : 100), certo: true }); if (!bateu) falta = g.total - melhor.s; }
      else { const s = g.itens.reduce((a, x) => a + (x.mv.certo ? Math.abs(x.mv.v) : +x.mv.raw / 100), 0); falta = g.total - s; }
    }
    const fimDt = g.fim || null;
    const rows = g.itens.map(x => { const v = Math.abs(x.mv.v); return { data: fimDt, valor: -v, desc: (x.desc || 'Compra Shopee') + (x.parc ? ' ' + x.parc : ''), fitid: 'sh:' + fimDt + '|' + x.parc + '|' + Math.round(v * 100), semParc: x.semParc && !x.parc || undefined }; });
    if (falta > 0.009) rows.push({ data: fimDt, valor: -Math.round(falta * 100) / 100, desc: 'Compra Shopee não lida no print', fitid: 'sh:' + fimDt + '|falta|' + Math.round(falta * 100) });
    if (g.desconto) rows.push({ data: fimDt, valor: g.desconto, desc: 'Desconto por pagar adiantado - Shopee', fitid: 'sh:' + fimDt + '|desconto' });
    out.push({ formato: 'Imagem', banco: 'Shopee', tipo: 'loja', rows, confira: !bateu,
      aviso: bateu ? `Valores conferidos: a soma bate com o total da fatura (${BRL.format(g.total)}).` : falta > 0.009 ? `Uma compra de ${BRL.format(falta)} não deu para ler no print (o total da fatura é ${BRL.format(g.total)}). Coloquei como "Compra Shopee não lida": toque em Corrigir para dar o nome.` : falta < -0.009 ? `A soma ficou ${BRL.format(-falta)} acima do total da fatura (${BRL.format(g.total)}): algum valor foi lido errado. Confira e corrija.` : !fimDt ? 'Não achei o período da fatura no print: confira as datas.' : 'Não consegui conferir com o total da fatura: confira os valores.' });
  }
  return out;
};
P.nomeBonus = s => { const N = P.norm(s); return /METEOR|MERCAD|VENTAN|VENTA\b|MENTA|SUPERM|ERMERC/.test(N) ? 'METEORO SUPERMERCADOS VENTANIA' : /RECARGA|CELU|CELH|\bTIM\b|VEGARG/.test(N) ? 'RECARGA DE CELULAR TIM' : /BONUS|SORTE|PREMIO/.test(N) ? 'BONUS DA SORTE - PREMIOS' : ''; };
// BônusCred pela posição das palavras: cada linha tem vencimento e "pago em" lado a lado; o valor é o número com centavos mais perto daquela altura
P.parsePrintBonusTsv = function (tsv) {
  const W = []; for (const ln of String(tsv).split(/\n/)) { const c = ln.split('\t'); if (c.length < 12 || c[0] !== '5' || !c[11].trim()) continue; W.push({ x: +c[6], y: +c[7], w: +c[8], h: +c[9], t: c[11].trim() }); }
  const D = W.filter(w => /^\d{2}\/\d{2}\/20\d{2}$/.test(w.t)).sort((a, b) => a.y - b.y || a.x - b.x);
  const L = []; for (const d of D) { const l = L.find(r => Math.abs(r.y - d.y) < d.h * 0.8); if (l) l.d.push(d); else L.push({ y: d.y, h: d.h, d: [d] }); }
  for (const l of L) { l.d.sort((a, b) => a.x - b.x); l.cy = l.y + l.h / 2; }
  const gaps = L.slice(1).map((l, i) => l.cy - L[i].cy).sort((a, b) => a - b), passo = gaps.length ? gaps[gaps.length >> 1] : (L[0] ? L[0].h * 4 : 100);
  const rows = [], seen = {};
  for (const l of L) {
    const venc = P.date(l.d[0].t), pago = l.d[1] ? P.date(l.d[1].t) : undefined, xd = l.d[0].x, xf = l.d[l.d.length - 1].x + l.d[l.d.length - 1].w;
    const perto = w => Math.abs(w.y + w.h / 2 - l.cy) < passo * 0.45;
    const cand = W.filter(w => w.x > xf && perto(w) && w.h < l.h * 1.8 && /^(R\$?)?\d{1,3}(\.\d{3})*,\d{2}$/.test(w.t)).sort((a, b) => Math.abs(a.y + a.h / 2 - l.cy) - Math.abs(b.y + b.h / 2 - l.cy));
    const v = cand[0] ? P.money(cand[0].t.replace(/^R\$?/, '')) : 0;
    const txt = W.filter(w => w.x + w.w <= xd && perto(w)).sort((a, b) => a.y - b.y || a.x - b.x).map(w => w.t).join(' ');
    const doc = (txt.match(/\d{6,}-?\d?/) || [])[0];
    const nome = P.nomeBonus(txt) || 'Compra BônusCred';
    const k = v > 0 ? venc + '|' + Math.round(v * 100) : venc + '|' + (doc || 'y' + Math.round(l.cy / 10)); seen[k] = (seen[k] || 0) + 1;
    rows.push({ data: P.addDays(venc, -30), venc, valor: v > 0 ? -v : -0, desc: nome, pagoEm: pago, fitid: 'bcp:' + k + '|' + seen[k], doc: doc || undefined, semValor: v > 0 ? undefined : true });
  }
  return { formato: 'Imagem', banco: 'BônusCred', tipo: 'loja', prazo: 30, rows };
};
P.parsePrintBonus = function (L) {
  const rows = [], seen = {};
  const nomeDe = s => { const N = P.norm(s); return /METEOR|MERCAD|VENTAN|VENTA\b|MENTA|SUPERM|ERMERC/.test(N) ? 'METEORO SUPERMERCADOS VENTANIA' : /RECARGA|CELU|\bTIM\b/.test(N) ? 'RECARGA DE CELULAR TIM' : /BONUS|SORTE|PREMIO/.test(N) ? 'BONUS DA SORTE - PREMIOS' : ''; };
  for (let i = 0; i < L.length; i++) {
    if (!/(\d{2})\/(\d{2})\/(20\d{2})/.test(L[i])) continue;
    const mm = L[i].match(/R\s?[\$S5]\s*\d[\d.]*(?:[,:]\s?\d{2})?/); if (!mm) continue;
    let mv = P.moneyOCR(mm[0]); if (!mv) continue; const v = mv.certo ? Math.abs(mv.v) : +mv.raw / 100; if (!v) continue;
    const all = [...L[i].matchAll(/(\d{2})\/(\d{2})\/(20\d{2})/g)].map(m => P.date(m[0]));
    const venc = all[0] || null, pago = all[1] || undefined;
    const nome = nomeDe(L[i].slice(0, L[i].search(/\d{2}\/\d{2}\/20\d{2}/))) || nomeDe(L[i - 1] || '') || 'Compra BônusCred';
    const k = (venc || 'sem-data') + '|' + Math.round(v * 100); seen[k] = (seen[k] || 0) + 1;
    rows.push({ data: venc ? P.addDays(venc, -30) : '', venc: venc || undefined, valor: -v, desc: nome, pagoEm: pago || undefined, fitid: 'bcp:' + k + '|' + seen[k], ilegivel: !venc || undefined });
  }
  return { formato: 'Imagem', banco: 'BônusCred', tipo: 'loja', prazo: 30, rows };
};
P.diffDias = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
// feriados nacionais (bancos fechados), com Carnaval, Sexta-feira Santa e Corpus Christi, que mudam de data todo ano
const FERIADOS = {};
function feriadosDo(y) {
  if (FERIADOS[y]) return FERIADOS[y];
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const pascoa = P.iso(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
  const F = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(x => y + '-' + x));
  for (const n of [-48, -47, -2, 60]) F.add(P.addDays(pascoa, n)); // Carnaval (seg e ter), Sexta-feira Santa, Corpus Christi
  return FERIADOS[y] = F;
}
const diaUtil = iso => { const w = new Date(iso + 'T12:00:00Z').getUTCDay(); return w !== 0 && w !== 6 && !feriadosDo(+iso.slice(0, 4)).has(iso); };
const proxUtil = iso => { let d = P.addDays(iso, 1); for (let n = 0; n < 10 && !diaUtil(d); n++) d = P.addDays(d, 1); return d; };
// mesma movimentação em dois bancos: até 1 dia de diferença, ou o banco jogou para o próximo dia útil
// (Sicredi e outros lançam o que foi feito no sábado, domingo, feriado ou sexta à noite só no dia útil seguinte)
const pertoBanco = (a, b) => { if (a > b) [a, b] = [b, a]; return P.diffDias(b, a) <= 1 || b <= proxUtil(a); };
// ---- leitor geral: datas soltas, entrada ou saída pelo texto
// "Hoje", "Ontem", "26 de novembro", "26 nov", "26/11", "26/11/2026"
P.dataSolta = function (N, refYear, hoje) {
  hoje = hoje || today();
  if (/^\W{0,3}HOJE\b/.test(N)) return hoje;
  if (/^\W{0,3}ONTEM\b/.test(N)) return P.addDays(hoje, -1);
  let m = N.match(/\b(\d{1,2})\s*(?:DE\s*)?(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO|JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\b\.?(?:\s*(?:DE\s*)?(20\d{2}))?/);
  if (m) { const mo = MESES_LONGOS[m[2]] || MESES[m[2]]; const d = P.iso(m[3] ? +m[3] : anoPara(mo, refYear), mo, +m[1]); return P.dataOk(d) ? d : null; }
  m = N.match(/(?:^|[^\d])(\d{2}\/\d{2}(?:\/\d{2,4})?)(?![\d,])/); if (m) return P.date(m[1], refYear);
  return null;
};
// sinal escrito junto do valor: "+ R$ 10,00", "-10,00", "10,00 D", "10,00 C", "(10,00)"
P.sinalValor = function (txt, depois) {
  const t = String(txt || '').trim(), a = String(depois || '').trim();
  if (/^[-−–]/.test(t) || /R\$\s*[-−–]/.test(t) || /^\(.*\)$/.test(t)) return -1;
  if (/^\+/.test(t)) return 1;
  if (/^D\b/.test(a) || /^[-−–](\s|$)/.test(a)) return -1;
  if (/^C\b/.test(a)) return 1;
  return 0;
};
// entrada ou saída pelas palavras (0 = não dá para saber)
P.sinalTexto = function (N) {
  if (/RECEBID|RENDIMENTO|ESTORN|CASHBACK|DEVOLU|DEPOSITO|SALARIO|REEMBOLSO|RESGATE|CREDITO EM CONTA|PIX RECEBIDO|TRANSFERENCIA RECEBIDA|\bTED RECEBIDA|\bCAIU\b/.test(N)) return 1;
  if (/COMPRA|PAGAMENTO|\bPAGO\b|ENVIAD|SAQUE|TARIFA|DEBITO|BOLETO|APLICACAO|PIX ENVIADO|TRANSFERENCIA ENVIADA|ANUIDADE|\bIOF\b/.test(N)) return -1;
  return 0;
};
// print do cofrinho do Mercado Pago ("Movimentações do cofrinho")
P.parsePrintCofrinho = function (L, refYear, hoje) {
  const rows = [], seen = {}; let data = null;
  for (let i = 0; i < L.length; i++) {
    const N = P.norm(L[i]);
    const mm = L[i].match(RS);
    if (!mm) { const d = P.dataSolta(N, refYear, hoje); if (d) data = d; continue; }
    if (!data) continue;
    const mv = P.moneyOCR(mm[0]); if (!mv || !mv.v) continue;
    let k, desc, s;
    if (/RENDIMENTO/.test(N)) { k = 'r'; desc = 'Rendimentos'; s = 1; }
    else if (/RETIRAD|RESGAT/.test(N)) { k = 's'; desc = 'Dinheiro retirado'; s = -1; }
    else if (/RESERVAD|GUARDAD|DEPOSIT/.test(N)) { k = 'g'; desc = 'Dinheiro reservado'; s = 1; }
    else { s = /[-−–]\s*R/.test(mm[0]) || /^[-−–]/.test(mm[0].trim()) ? -1 : 1; k = s > 0 ? 'e' : 's'; desc = L[i].replace(RS, '').replace(/[+−–-]\s*$/, '').replace(/^[^A-Za-zÀ-ú]*(?:\S{1,2}\s+)*/, '').trim() || 'Movimento do cofrinho'; }
    const valor = Math.round(Math.abs(mv.v) * 100) / 100 * s;
    const key = data + '|' + k + '|' + Math.round(Math.abs(valor) * 100); seen[key] = (seen[key] || 0) + 1;
    rows.push({ data, valor, desc, fitid: 'cf:' + key + '|' + seen[key] });
  }
  return { formato: 'Imagem', banco: 'Mercado Pago', tipo: 'invest', cofrinho: true, rows };
};
P.parsePrint = function (texto, refYear, nomeArq, hoje) {
  const LL = texto.split(/\n/).map(s => s.replace(/[|]/g, ' ').trim()).filter(Boolean);
  const TT = P.norm(texto + ' ' + (nomeArq || ''));
  if (/EXTRATO SALDO CAJU|CAIU ?(SALDO|BENEFICIO)/.test(TT)) return P.parsePrintCaju(LL, refYear);
  if (/DETALHES DA FATURA/.test(TT) && /TRANSA|PARCELADO|\[\d\/\d\]/.test(TT) || /SHOPEE/.test(TT) && /PARCELADO/.test(TT)) return P.parsePrintShopee(LL, refYear);
  // BônusCred: pelo cabeçalho, pelo endereço do site, ou por várias linhas com vencimento e "pago em" lado a lado / "DOC 0000-0" (print rolado, sem cabeçalho)
  if (/COFRINHO|CAIXINHA/.test(TT) && /RENDIMENTO|DINHEIRO RESERVADO|DINHEIRO RETIRADO/.test(TT)) return P.parsePrintCofrinho(LL, refYear, hoje);
  if (/BONUS ?CRED|EXTRATO DE COMPRAS|PAGO EM/.test(TT) && /VENCIMENTO/.test(TT) || /BONUSCRED/.test(TT.replace(/\s/g, '')) || (texto.match(/\d{2}\/\d{2}\/20\d{2}\s*\|?\s*\d{2}\/\d{2}\/20\d{2}/g) || []).length >= 2 || (TT.match(/\bDOC \d{4,}-\d/g) || []).length >= 2) return P.parsePrintBonus(LL);
  const linhas = texto.split(/\n/).map(s => s.replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const T = P.norm(texto + ' ' + (nomeArq || ''));
  const MONEY = /-?\s*R\$\s*-?\s*\d{1,3}(?:\.\d{3})*,\d{2}|-?\d{1,3}(?:\.\d{3})*,\d{2}/g;
  const venc = (T.match(/VENC[A-Z]*[^0-9]{0,15}(\d{2}\/\d{2}(?:\/\d{2,4})?)/) || [])[1];
  const vencISO = venc ? P.date(venc, refYear) : null;
  // fatura (tem vencimento): compra é saída; extrato de conta: o sinal vem do "+/−" ou das palavras
  const fatura = !!vencISO || /FATURA|CARTAO DE CREDITO/.test(T);
  const rows = [], seen = {}; let ultData = null;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], N = P.norm(l);
    const vals = l.match(MONEY);
    const data = P.dataSolta(N, refYear, hoje);
    if (data) ultData = data;
    if (!vals) continue;
    if (/TOTAL|SALDO|LIMITE|FATURA ATUAL|PAGAMENTO MINIMO|DISPONIVEL/.test(N)) continue;
    let desc = l.replace(MONEY, '').replace(/(\d{2}\/\d{2}(?:\/\d{2,4})?)/, '').replace(/\b\d{1,2}\s*(de\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\b/i, '').replace(/^\s*(hoje|ontem)\b/i, '').replace(/\s[+−–-]\s*$/, '').replace(/\s{2,}/g, ' ').trim();
    desc = desc.replace(/^[^A-Za-zÀ-ú0-9]*(?:[A-Za-z]{1,2}[,.]?\s+)?(?=[A-Za-zÀ-ú]{3})/, '').trim();
    if (desc.length < 3 && i > 0) desc = linhas[i - 1].replace(MONEY, '').trim();
    const d = data || ultData; if (!d || desc.length < 2) continue;
    const vt = vals[vals.length - 1], v = Math.abs(P.money(vt)); if (isNaN(v) || !v) continue;
    const pos = l.indexOf(vt), antes = l.slice(Math.max(0, pos - 3), pos), depois = l.slice(pos + vt.length);
    let s = P.sinalValor(antes.trim().endsWith('+') ? '+' + vt : vt, depois), confira = false;
    if (fatura) { if (!s) s = /ESTORN|PAGAMENTO RECEBIDO|CREDITO/.test(P.norm(desc)) ? 1 : -1; else s = -s; }
    else if (!s) { s = P.sinalTexto(P.norm(desc)); if (!s) { s = -1; confira = true; } }
    const valor = s * v;
    const k = d + '|' + (-v) + '|' + P.norm(desc); seen[k] = (seen[k] || 0) + 1;
    rows.push({ data: d, valor, desc, fitid: 'img:' + k + '|' + seen[k], venc: vencISO || undefined, geral: true, confira: confira || undefined });
  }
  return { formato: 'Imagem', banco: /SHOPEE/.test(T) ? 'Shopee' : '', tipo: fatura ? 'loja' : 'conta', venc: vencISO, rows, generico: true };
};

// extrato sem movimento: o mês conta como importado (com o saldo do extrato)
function extratoVazio(res, nome) {
  if (!res.inicio || res.formato !== 'OFX') return false;
  const c = conta((adivinhaConta(res, nome) || (V.impConta && conta(V.impConta) ? V.impConta : null))); if (!c || !['conta', 'beneficio', 'invest'].includes(c.tipo)) return false;
  if (!c.desde || res.inicio < c.desde) c.desde = res.inicio;
  if (res.saldo != null && !isNaN(res.saldo) && res.saldoData && (!c.saldoRef || res.saldoData >= c.saldoRef.data)) c.saldoRef = { valor: res.saldo, data: res.saldoData };
  c.upd = Date.now(); save(); toast(`${nome}: sem movimento no período. Mês registrado em ${c.nome}.`); return true;
}
// v67.6: extrato zerado de conta que ainda não está no app: abre a prévia vazia para escolher ou cadastrar a conta e guardar o saldo
function extratoVazioPrevia(res, nome) {
  const temSaldo = res.saldo != null && !isNaN(res.saldo);
  if (res.tipo === 'cartao' || !(temSaldo || (res.formato === 'OFX' && res.inicio))) return false;
  V.imp = montaPrevia(res, (adivinhaConta(res, nome) || (V.impConta && conta(V.impConta) ? V.impConta : null)), nome); V.imp.vazio = true; rImportar(); window.scrollTo(0, 0); return true;
}
async function proximoDaFila() {
  const f = V.fila.shift(); if (!f) return;
  V.tab = 'importar';
  if (f.res) { for (const r of f.res.rows) if (!r.data && !r.ilegivel) r.data = today(); if (!f.res.rows.length && extratoVazioPrevia(f.res, f.name)) return; if (!f.res.rows.length) { toast('Sem lançamentos em ' + f.name + '. Se o extrato estava zerado, está certo; se tinha movimento, o formato não foi reconhecido.'); return V.fila.length ? proximoDaFila() : rImportar(); } V.imp = montaPrevia(f.res, adivinhaConta(f.res, f.name), f.name); rImportar(); window.scrollTo(0, 0); return; }
  const img = /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name) || /^image\//.test(f.type || '');
  $('#app').innerHTML = cabecalho('Importar', false, false) + `<div class="card empty"><div class="e">${ti('hourglass', 40)}</div>Lendo ${esc(f.name)}…${img ? '<br><span class="small">Lendo o texto da imagem: <b id="ocr-prog">0%</b>. Na primeira vez demora mais, porque baixa o leitor.</span>' : ''}</div>`; renderNav();
  try {
    const res = await lerArquivo(f);
    if (res.needMap) return mapearCSV(f, res);
    if (res.contrato) { rImportar(); return previaContrato(res.contrato, f.name); }
    if (!res.rows.length && extratoVazio(res, f.name)) { V.imp = null; return V.fila.length ? proximoDaFila() : rImportar(); }
    if (!res.rows.length && extratoVazioPrevia(res, f.name)) return;
    if (!res.rows.length) { toast('Sem lançamentos em ' + f.name + '. Se o extrato estava zerado, está certo; se tinha movimento, o formato não foi reconhecido.'); V.imp = null; return V.fila.length ? proximoDaFila() : rImportar(); }
    V.imp = montaPrevia(res, (adivinhaConta(res, f.name) || (V.impConta && conta(V.impConta) ? V.impConta : null)), f.name);
  } catch (e) { console.error(e); toast('Não consegui ler ' + f.name + ': ' + (e.message || e)); V.imp = null; }
  rImportar(); window.scrollTo(0, 0);
}
function mapearCSV(f, res) {
  const cols = res.preview.find(r => r.length > 2) || res.preview[0] || [];
  const hi = res.preview.indexOf(cols);
  const op = sel => cols.map((c, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(c || 'Coluna ' + (i + 1))}</option>`).join('');
  const s = sheet(`<h2>Quais colunas são quais?</h2><p class="small muted">Não reconheci o formato de ${esc(f.name)}. Escolha uma vez; nas próximas eu já sei.</p>
    <label class="l">Data</label><select class="f" id="mc-d">${op(0)}</select><label class="l">Descrição</label><select class="f" id="mc-s">${op(1)}</select><label class="l">Valor (ou entrada, se o banco separa)</label><select class="f" id="mc-v">${op(2)}</select>
    <label class="l">Saída, se vem numa coluna separada</label><select class="f" id="mc-sai"><option value="-1">Não tem</option>${op(-1)}</select>
    <label class="l">Coluna com C ou D (crédito/débito)</label><select class="f" id="mc-dc"><option value="-1">Não tem</option>${op(-1)}</select>
    <label class="row small" style="margin-top:10px"><input type="checkbox" class="chk" id="mc-inv"> Compras aparecem positivas (fatura)</label>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="mc-ok">Continuar</button></div>`);
  s.querySelector('#mc-ok').onclick = async () => {
    const v = +s.querySelector('#mc-v').value, sai = +s.querySelector('#mc-sai').value, dc = +s.querySelector('#mc-dc').value;
    const map = { header: hi, data: +s.querySelector('#mc-d').value, desc: +s.querySelector('#mc-s').value, valor: sai > -1 ? -1 : v, ent: sai > -1 ? v : -1, sai, dc, id: -1, hist: -1, saldo: -1, inverter: s.querySelector('#mc-inv').checked };
    s.remove();
    const sig = P.sigCSV(cols); aprendeLeitor('csv:' + sig, { csv: map, sig });
    const text = await f.text(); const r2 = P.parseCSV(text, map);
    V.imp = montaPrevia(r2, (adivinhaConta(r2, f.name) || (V.impConta && conta(V.impConta) ? V.impConta : null)), f.name); rImportar();
  };
}
$('#fileIn').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; V.tab = 'importar'; renderNav(); V.fila = await preparaPrints(fs); proximoDaFila(); };

// ================= DÍVIDAS =================
const BENS = { casa: 'Casa', carro: 'Carro', moto: 'Moto', outro: 'Outro' };
// ícone da dívida: a foto/logo que vocês puseram, a logo do banco, ou o ícone da categoria (Financiamentos › Casa, Empréstimos…)
function iconeDivida(c, size = 40) {
  if (c.icone) return logoBanco({ icone: c.icone, banco: c.banco }, size);
  if (c.logo) return logoBanco({ logo: c.logo, banco: c.banco }, size);
  if (c.icn) return icBox(c.icn, c.icCor || '#607D8B', size);
  if (ehMC(c)) return logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' }, size);
  if (c.banco && bancoDe({ banco: c.banco })) return logoBanco({ banco: c.banco }, size);
  if (ehFinanc(c)) return catIc('despesa', cn('div'), size, '', c.bem && c.bem !== 'casa' ? 'home-dollar' : 'home-dollar');
  return catIc('despesa', cn('div'), size, c.tipo === 'emprestimo' || c.tipo === 'outro' ? 'Empréstimos' : '', c.tipo === 'fgts' ? 'file-dollar' : c.tipo === 'pessoa' ? 'user' : '');
}
const ehFinanc = c => c && (c.tipo === 'financ' || c.tipo === 'casa' || c.tipo === 'vendedor');
const TIPOS_CONTRATO = { emprestimo: 'Empréstimo', financ: 'Financiamento', fgts: 'Saque-aniversário FGTS', pessoa: 'Dívida com alguém', outro: 'Outro', casa: 'Financiamento', vendedor: 'Financiamento' };
// próximas faturas: o que já foi lançado e ainda vai vencer + as parcelas futuras das compras parceladas
function proximasFaturas(nMeses = 6) {
  const hoje = today(), hojeMk = mkey(hoje), meses = []; for (let i = 0; i < nMeses; i++) meses.push(addMonth(hojeMk, i));
  const R = Object.fromEntries(meses.map(m => [m, { total: 0, porCartao: {} }]));
  const add = (m, c, v) => { const r = R[m]; if (!r) return; r.total += v; r.porCartao[c.id] = (r.porCartao[c.id] || 0) + v; };
  const ult = new Map();
  for (const t of live()) {
    const c = conta(t.conta); if (!ehCart(c) || !naFatura(t) || (V.quem !== 'all' && c.dono !== V.quem)) continue;
    if (abertoT(t)) add(mesDe(t) < hojeMk ? hojeMk : mesDe(t), c, -t.valor);
    const p = /^(\d+)\/(\d+)$/.exec(t.parc || ''); if (!p || t.valor >= 0) continue;
    const k = c.id + '|' + P.norm(t.nome || t.desc || '') + '|' + p[2] + '|' + Math.round(t.valor * 100);
    const o = ult.get(k); if (!o || +p[1] > o.n) ult.set(k, { t, c, n: +p[1], de: +p[2] });
  }
  for (const { t, c, n, de } of ult.values()) { const v0 = t.venc || vencDe(c, t.data) || t.data; for (let k = n + 1; k <= de; k++) { const vk = vencParcFutura(c, v0, n, k); if (vk >= hoje) add(mkey(vk), c, -t.valor); } }
  return meses.map(m => ({ m, ...R[m] })).filter(x => x.total > 0.004);
}
function rDividas() {
  const hoje = today();
  const contas = ordemContas(S.contas.filter(c => !c.arquivada && (c.tipo === 'cartao' || c.tipo === 'loja') && (V.quem === 'all' || c.dono === V.quem)));
  let totalAberto = 0;
  const blocos = contas.map(blocoCartao).filter(b => b.n || b.c.tipo === 'cartao');
  for (const b of blocos) totalAberto += b.tot;
  const ct = S.contratos.filter(c => V.quem === 'all' || c.dono === V.quem);
  const restoMC = ct.filter(c => ehMC(c)).reduce((a, c) => a + restoContrato(c), 0); totalAberto += restoMC;
  const restoContr = ct.filter(c => c.tipo !== 'fgts' && !ehMC(c)).reduce((a, c) => a + restoContrato(c), 0);
  const restoFgts = ct.filter(c => c.tipo === 'fgts').reduce((a, c) => a + restoContrato(c), 0);
  // grupos: empréstimos (bancos e FGTS), com pessoas e lojas, financiamentos e quitados; abertos/fechados ficam guardados no aparelho
  const quit = c => c.total > 0 && c.pagas >= c.total;
  const comAlguem = c => c.tipo === 'pessoa' || c.tipo === 'outro';
  const G = { emp: ct.filter(c => !quit(c) && !ehFinanc(c) && !ehMC(c) && !comAlguem(c)), out: ct.filter(c => !quit(c) && comAlguem(c)), fin: ct.filter(c => !quit(c) && ehFinanc(c)), quit: ct.filter(quit) };
  const iconeContr = c => iconeDivida(c);
  const econ = c => (c.parcelas || []).reduce((s, x) => s + (x.pago && x.desc > 0 ? x.desc : 0), 0);
  const linhaContr = c => {
    const resta = restoContrato(c), prox = c.parcelas && c.parcelas.find(x => !x.pago), atr = parcAtrasadas(c), pct = c.total ? c.pagas / c.total * 100 : 0, e = econ(c);
    const sub = quit(c) ? `${c.pagas} de ${c.total} · ${c.quitado ? 'quitada em ' + esc(dshort(c.quitado)) : 'quitada'}` : (atr.length ? `<span style="color:var(--red)">${atr.length} atrasada${atr.length > 1 ? 's' : ''}</span>` : `${c.pagas + 1} de ${c.total}`) + (c.tipo === 'fgts' ? ' · por ano' : prox ? ' · próx. ' + esc(dshort(prox.venc)) : '');
    const mcs = ehMC(c) ? mcSub(c) : '';
    return `<div class="dvl" data-contr="${c.id}"><div class="row" style="gap:10px">${iconeContr(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${mcs ? '' : donoTag(c.dono) + ' '}${mcs ? mcs.ln + ' · ' : ''}${sub}</div>${mcs && mcs.prod ? `<div class="s" style="color:var(--tx3)">${esc(mcs.prod)}</div>` : ''}</div>
      <div style="text-align:right"><b>${esc(brl(quit(c) ? 0 : resta))}</b><div class="tiny" ${quit(c) && e > 0.009 ? 'style="color:var(--grn)"' : ''}>${quit(c) ? (e > 0.009 ? 'economizou ' + esc(brl0(e)) : 'paga') : 'falta' + (c.variavel ? ' (estim.)' : '')}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3);flex:none"')}</div>
      <div class="bar" style="margin:8px 0 0 50px"><i style="width:${pct}%;background:var(--amb)"></i></div></div>`; };
  // Mercado Crédito: uma linha por pessoa; abre a tela própria (v69.6)
  const donosMC = [...new Set(ct.filter(c => ehMC(c) && !quit(c)).map(c => c.dono))];
  const PF = proximasFaturas();
  let h = `<div class="seg" style="margin-bottom:14px">${quemOpts().map(([k, n]) => `<button class="${V.quem === k ? 'on' : ''}" data-quem="${k}">${esc(n)}</button>`).join('')}</div>` + creditoSemContratoBanners() + `
  <div class="hero"><div class="lbl">Total em aberto</div><div class="big">${esc(brl(totalAberto + restoContr))}</div>
  <div class="row between" style="margin-top:10px;font-size:12px;opacity:.85"><div>Cartões e crédito<b style="display:block;font-size:15px">${esc(brl0(totalAberto))}</b></div><div style="text-align:right">Empréstimos e financ.<b style="display:block;font-size:15px">${esc(brl0(restoContr))}</b></div></div></div>
  <h2 style="margin:18px 2px 10px">Cartões e crédito</h2>`;
  if (!blocos.length && !donosMC.length) h += `<div class="card empty small">Nenhuma compra em cartão ou loja ainda.</div>`;
  else h += `<div class="card" style="padding:6px 14px">${PF.length ? `<div class="row wrap" style="gap:6px;padding:8px 0 6px">${PF.slice(0, 4).map(x => `<span class="tag amb">${esc(MESC[+x.m.slice(5) - 1])} ${esc(brl0(x.total))}</span>`).join('')}</div>` : ''}
    ${blocos.map(b => { const lim = b.c.limite ? usoLimite(b.c) : 0, pc = b.c.limite ? Math.min(100, lim / b.c.limite * 100) : 0;
      const sub = (b.nAtr ? `<span style="color:var(--red)">${b.nAtr} vencida${b.nAtr > 1 ? 's' : ''}</span>` : b.prox ? (cobraDe(b.c) === 'prazo' ? 'próx. ' : 'vence ') + esc(dshort(b.prox.venc)) : b.c.fech ? 'vence dia ' + b.c.venc : '<span class="tag amb">Configurar fechamento</span>') + (b.c.limite ? ' · livre ' + esc(brl0(b.c.limite - lim)) : '');
      return `<div class="dvl" data-cartaod="${b.c.id}"><div class="row" style="gap:10px">${logoBanco(b.c)}<div class="mid"><div class="t">${esc(b.c.nome)}</div><div class="s">${donoTag(b.c.dono)} ${sub}</div></div><div style="text-align:right"><b>${esc(brl(b.tot))}</b><div class="tiny">a vencer</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3);flex:none"')}</div>
        ${b.c.limite ? `<div class="limbar ${pc >= 100 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="margin:8px 0 0 50px"><i style="width:${pc.toFixed(1)}%"></i></div>` : ''}</div>`; }).join('')}
    ${donosMC.map(d => { const D = mcDados(d), pc = D.lim ? Math.min(100, D.usado / D.lim * 100) : 0;
      const sub = (D.prox ? 'vence ' + esc(dshort(D.prox)) : 'sem parcelas') + (D.lim ? (D.usado > D.lim ? ` · <span style="color:var(--red)">passou ${esc(brl0(D.usado - D.lim))}</span>` : ' · livre ' + esc(brl0(D.lim - D.usado))) : '');
      return `<div class="dvl" data-mcver="${d}"><div class="row" style="gap:10px">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' })}<div class="mid"><div class="t">Mercado Crédito</div><div class="s">${donoTag(d)} ${sub}</div></div><div style="text-align:right"><b>${esc(brl(D.usado))}</b><div class="tiny">a vencer</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3);flex:none"')}</div>
        ${D.lim ? `<div class="limbar ${pc >= 100 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="margin:8px 0 0 50px"><i style="width:${pc.toFixed(1)}%"></i></div>` : ''}</div>`; }).join('')}</div>`;
  h += `<h2 style="margin:18px 2px 10px">Empréstimos e financiamentos</h2>`;
  if (!ct.length) h += `<div class="card empty small"><div class="e">${ti('building-bank', 40)}</div>Cadastre empréstimos, financiamentos (casa, carro, moto) e o saque-aniversário.</div>`;
  // v69.5: um grupo só para tudo que tem parcela (banco, financiamento, pessoa); cada um abre a sua tela. Quitados ficam em Empréstimos.
  const abertosC = [...G.emp, ...G.out, ...G.fin];
  if (abertosC.length) h += `<div class="card" style="padding:4px 14px">${abertosC.map(linhaContr).join('')}</div>`;
  else if (ct.length) h += `<div class="card empty small">Nenhum empréstimo em aberto.</div>`;
  if (G.quit.length) h += `<button class="linkbtn" data-irmenu="g-emprest" style="margin:8px 2px">Quitados · ${G.quit.length} · ver em Empréstimos ${ti('chevron-right', 14, 'style="vertical-align:-2px"')}</button>`;
  if (restoFgts) h += `<p class="tiny">FGTS comprometido com o saque-aniversário: ${esc(brl(restoFgts))}.</p>`;
  $('#app').innerHTML = h;
}
// linha do Mercado Crédito: modalidade, categoria e preço do produto
function mcSub(c) {
  const ln = c.modo === 'produto' ? 'Compra' + (c.produto && c.produto.cat ? ' · ' + esc(c.produto.cat.replace(/ e .*$/, '')) + (c.produto.sub ? ' › ' + esc(c.produto.sub.replace(/ e .*$/, '')) : '') : ' · <span style="color:var(--amb)">escolha a categoria</span>') : MODOS_MC[c.modo] || 'Empréstimo';
  const prod = c.modo === 'produto' && c.vista > 0.004 && c.liberado ? `Produto ${brl(c.vista + c.liberado)}: ${brl(c.vista)} pago na hora${c.vistaTx ? '' : ' (ainda não achei no extrato)'} + ${brl(c.liberado)} financiados` : '';
  return { ln, prod };
}
// guarda o dia de vencimento da linha de uma pessoa (vale para as próximas compras)
function guardaDiaMC(dono, dia) { if (!(dia >= 1 && dia <= 31)) return; S.mcLimite = S.mcLimite || {}; const a = S.mcLimite[dono] || {}; if (a.dia === dia) return; S.mcLimite[dono] = Object.assign({}, a, { dia, upd: Date.now() }); }
// meses que faltam (iguais seguidos viram "jun–dez"), juros de todas e o limite anotado
function resumoMC(L, dono) {
  const pm = {}; for (const c of L) for (const x of c.parcelas || []) if (!x.pago) { const m = x.venc.slice(0, 7); pm[m] = (pm[m] || 0) + x.valor; }
  const ms = Object.keys(pm).sort(), meses = [];
  for (const m of ms) { const v = r2(pm[m]), u = meses[meses.length - 1]; if (u && Math.abs(u.v - v) < 0.005 && addMonth(u.fim, 1) === m && meses.length > 0 && u.ini !== ms[0]) { u.fim = m; } else meses.push({ ini: m, fim: m, v }); }
  // o 1º mês fica sozinho (é a próxima fatura); os iguais depois dele se juntam
  meses.forEach(x => { const a = MESC[+x.ini.slice(5) - 1], b = MESC[+x.fim.slice(5) - 1]; x.rot = x.ini === x.fim ? a : a + '–' + b; });
  let juros = 0; const jm = {}; for (const c of L) { const J = jurosParcelas(c); if (!J) continue; const I = iofParcelas(c) || {}; for (const x of c.parcelas || []) { const j = (J[x.n] || 0) + (I[x.n] || 0); juros += j; if (!x.pago) { const m = x.venc.slice(0, 7); jm[m] = (jm[m] || 0) + j; } } }
  const prox = ms[0] ? { m: ms[0], v: r2(pm[ms[0]]), j: r2(jm[ms[0]] || 0) } : null;
  return { meses, juros: r2(juros), prox, lim: (S.mcLimite || {})[dono] || null, pm, jm, ms };
}
// Mercado Crédito de uma pessoa: o limite total desconta as parcelas com juros (por isso pode passar do limite)
function mcDados(dono) {
  const L = S.contratos.filter(c => ehMC(c) && c.dono === dono && restoContrato(c) > 0.009), R = resumoMC(L, dono), lm = (S.mcLimite || {})[dono] || {};
  const usado = r2(L.filter(c => c.modo !== 'extra').reduce((a, c) => a + restoContrato(c), 0)), usadoExtra = r2(L.filter(c => c.modo === 'extra').reduce((a, c) => a + (+c.liberado || restoContrato(c)), 0)), jurAb = r2(Object.values(R.jm).reduce((a, v) => a + v, 0)), dia = lm.dia || diaLinhaDe({ dono }) || null;
  const pv = L.map(c => (c.parcelas || []).find(x => !x.pago)).filter(Boolean).map(x => x.venc).sort()[0] || null;
  return { L, R, usado, jurAb, lim: lm.lim || 0, extra: lm.extra || 0, usadoExtra, dia, em: lm.em, prox: pv };
}
const donosMCtodos = () => [...new Set((S.contratos || []).filter(c => ehMC(c)).map(c => c.dono))];
const donosMCabertos = () => [...new Set(S.contratos.filter(c => ehMC(c) && restoContrato(c) > 0.009).map(c => c.dono))].filter(d => V.quem === 'all' || d === V.quem);
function limiteMC(dono) {
  const a = (S.mcLimite || {})[dono] || {}, v = x => x ? String(x.toFixed(2)).replace('.', ',') : '';
  const s = sheet(`<div class="row between"><h2 style="margin:0">Limite do Mercado Crédito</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <p class="small muted" style="margin-top:6px">Anote o limite total da linha (sem o Dinheiro Extra)${dono !== 'casa' ? ' de ' + esc(pnome(dono)) : ''} (ex.: R$ 1.100). O app desconta as parcelas que faltam, com juros, para mostrar o que está livre.</p>
    <div class="grid2"><div><label class="l">Limite total</label><input class="f" id="ml-l" inputmode="decimal" value="${v(a.lim)}" placeholder="R$ 0,00"></div><div><label class="l">Limite do Dinheiro Extra</label><input class="f" id="ml-e" inputmode="decimal" value="${v(a.extra)}" placeholder="não tem"></div></div>
    <div class="tiny" style="margin-top:4px">O Dinheiro Extra tem limite próprio: ele não desconta do limite total. Cada Dinheiro Extra cadastrado desconta só deste limite.</div>
    <label class="l">Dia do vencimento da linha</label><input class="f" id="ml-d" inputmode="numeric" value="${a.dia || diaLinhaDe({ dono }) || ''}" placeholder="ex.: 6">
    <div class="tiny" style="margin-top:4px">Se mudar no app do Mercado Pago (“Alterar data”), mude aqui: vale para as próximas compras.</div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="ml-ok">Salvar</button></div>`);
  s.querySelector('#ml-ok').onclick = () => { const n = id => { const x = Math.abs(P.money(s.querySelector(id).value)); return isNaN(x) ? 0 : r2(x); };
    const dd = parseInt(s.querySelector('#ml-d').value, 10);
    S.mcLimite = S.mcLimite || {}; S.mcLimite[dono] = { lim: n('#ml-l'), extra: n('#ml-e') || undefined, dia: dd >= 1 && dd <= 31 ? dd : a.dia, em: today(), upd: Date.now() }; save(); s.remove(); render(); toast('Limite anotado'); };
}
// quitação: um pagamento que paga todas as parcelas que faltam (o desconto é a diferença)
function pendentesContrato(c) { return (c.parcelas || []).filter(x => !x.pago); }
function quitacaoSugerida(c) {
  const P0 = pendentesContrato(c); if (P0.length < 2) return null;
  const soma = P0.reduce((a, x) => a + x.valor, 0), maior = Math.max(...P0.map(x => x.valor));
  const chaves = (c.chaves || []).map(P.norm).filter(k => k.length >= 3), bk = P.norm(c.banco || '');
  const ok = new Set(S.contas.filter(k => k.tipo === 'conta' && (c.dono === 'casa' || k.dono === c.dono || chaves.length)).map(k => k.id));
  const t = live().filter(t => t.valor < 0 && ok.has(t.conta) && !t.contrato && !t.recusaQuita && t.data >= P.addDays(P0[0].venc, -60) && ['despesa', 'pagdivida'].includes(t.tipo)
    && -t.valor > maior * 1.5 && -t.valor <= soma + 0.01 && -t.valor >= soma * 0.5
    && (() => { const N = P.norm((t.desc || '') + ' ' + (t.nome || '')); return chaves.some(k => N.includes(k)) || (bk && (N.includes(bk) || (conta(t.conta) || {}).banco && P.norm(conta(t.conta).banco) === bk)) && /EMPREST|QUITA|LIQUID|ANTECIP|PARCELA|CREDITO|RESGATE/.test(N); })())
    .sort((a, b) => b.data.localeCompare(a.data))[0];
  return t ? { t, soma: Math.round(soma * 100) / 100 } : null;
}
function quitarSheet(c, txId) {
  const P0 = pendentesContrato(c), soma = Math.round(P0.reduce((a, x) => a + x.valor, 0) * 100) / 100;
  const ok = new Set(S.contas.filter(k => k.tipo === 'conta').map(k => k.id));
  const cands = live().filter(t => t.valor < 0 && ok.has(t.conta) && !t.contrato && ['despesa', 'pagdivida'].includes(t.tipo) && -t.valor <= soma + 0.01 && -t.valor >= Math.max(...P0.map(x => x.valor)) * 0.9 && t.data >= P.addDays(today(), -120)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12);
  let modo = txId ? 'ext' : cands.length ? 'ext' : 'mao', sel = txId || (cands[0] && cands[0].id);
  const s = sheet(`<div class="row between"><h2 style="margin:0">Quitar ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="card" style="margin:10px 0;padding:12px 14px"><div class="row between small"><span>Faltam ${P0.length} parcela(s)</span><b>${esc(brl(soma))}</b></div><div class="tiny">${esc(dshort(P0[0].venc))} a ${esc(dshort(P0[P0.length - 1].venc))}</div></div>
    <div class="seg" style="margin-bottom:10px"><button data-qm="ext">Está no extrato</button><button data-qm="mao">Lançar à mão</button></div>
    <div id="q-ext"><div class="menu">${cands.map(t => `<div class="linha" data-qt="${esc(t.id)}" style="cursor:pointer">${logoMini(conta(t.conta), 28)}<div class="mid"><div class="t" style="font-weight:500">${esc(t.nome || t.desc)}</div><div class="s">${esc(dshort(t.data))} · ${esc(conta(t.conta).nome)} · ${esc(pnome(conta(t.conta).dono))}</div></div><b class="small">${esc(brl(-t.valor))}</b></div>`).join('') || '<div class="linha small muted">Nenhum pagamento parecido nos últimos 4 meses.</div>'}</div></div>
    <div id="q-mao"><div class="grid2"><div><label class="l">Valor pago (R$)</label><input class="f" id="q-v" inputmode="decimal" placeholder="${esc(String(soma.toFixed(2)).replace('.', ','))}"></div><div><label class="l">Data</label><input class="f" type="date" id="q-d" value="${today()}"></div></div>
      <label class="l">De qual conta saiu</label><select class="f" id="q-c">${opcoesContas((ativas().find(k => k.tipo === 'conta' && (c.dono === 'casa' || k.dono === c.dono) && c.banco && P.norm(k.banco || '') === P.norm(c.banco)) || ativas().find(k => k.tipo === 'conta' && k.dono === c.dono) || {}).id || contaPadrao())}</select>
      <div class="tiny" style="margin-top:4px">Quando você importar o extrato, o app reconhece este lançamento e não duplica.</div></div>
    <div id="q-res" class="small" style="margin-top:12px"></div>
    <button class="btn pri full" id="q-ok" style="margin-top:12px">Quitar dívida</button>
    ${txId ? '<button class="btn full" id="q-nao" style="margin-top:8px;background:none">Não foi quitação</button>' : ''}`);
  const q = x => s.querySelector(x);
  const valor = () => modo === 'ext' ? (S.tx.find(t => t.id === sel) ? -S.tx.find(t => t.id === sel).valor : 0) : P.money(q('#q-v').value) || 0;
  const pinta = () => { s.querySelectorAll('[data-qm]').forEach(b => b.classList.toggle('on', b.dataset.qm === modo)); q('#q-ext').style.display = modo === 'ext' ? '' : 'none'; q('#q-mao').style.display = modo === 'mao' ? '' : 'none';
    s.querySelectorAll('[data-qt]').forEach(x => x.classList.toggle('on', x.dataset.qt === sel));
    const v = valor(), d = Math.round((soma - v) * 100) / 100;
    q('#q-res').innerHTML = !v ? '' : d > 0.009 ? `<div class="row between" style="color:var(--grn)"><span>Desconto por quitar antes</span><b>${esc(brl(d))}</b></div>` : d < -0.009 ? `<div class="row between" style="color:var(--red)"><span>Pagou a mais (juros)</span><b>${esc(brl(-d))}</b></div>` : '<div class="tiny">Sem desconto: pagou o total que faltava.</div>'; };
  s.querySelectorAll('[data-qm]').forEach(b => b.onclick = () => { modo = b.dataset.qm; pinta(); });
  s.querySelectorAll('[data-qt]').forEach(x => x.onclick = () => { sel = x.dataset.qt; pinta(); });
  q('#q-v').oninput = pinta; pinta();
  if (q('#q-nao')) q('#q-nao').onclick = () => { const t = S.tx.find(y => y.id === txId); if (t) { t.recusaQuita = true; t.upd = Date.now(); save(); } s.remove(); render(); };
  q('#q-ok').onclick = () => {
    const ag = Date.now(); let t;
    if (modo === 'ext') { t = S.tx.find(y => y.id === sel); if (!t) { toast('Escolha o pagamento'); return; } }
    else { const v = P.money(q('#q-v').value), d = q('#q-d').value; if (!(v > 0) || !d) { toast('Informe o valor e a data'); return; }
      t = { id: 'm:' + uid(), conta: q('#q-c').value, data: d, desc: 'Quitação ' + c.nome, nome: 'Quitação ' + c.nome, valor: -Math.round(v * 100) / 100, tipo: 'pagdivida', cat: '', sub: '', criado: ag, upd: ag }; S.tx.push(t); }
    const A = -t.valor, d = Math.round((soma - A) * 100) / 100;
    for (const x of P0) { x.pago = true; x.pagoEm = t.data; x.pagoTx = t.id; delete x.desc; delete x.jur; }
    if (d > 0.009) { const last = P0[P0.length - 1]; last.desc = d; t.desconto = d; } else delete t.desconto;
    Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '', contrato: c.id, quitacao: true, upd: ag }); delete t.contratos;
    c.quitado = t.data; c.upd = ag; ajustaContrato(c); save(); s.remove(); render();
    toast('Dívida quitada' + (d > 0.009 ? ' · desconto ' + brl(d) : ''));
  };
}
document.addEventListener('click', e => {
  const qb = e.target.closest('[data-quitar]'); if (qb) { e.stopPropagation(); quitarSheet(S.contratos.find(x => x.id === qb.dataset.quitar), qb.dataset.qtx); return; }
  const p = e.target.closest('[data-pagou]'); if (p) { e.stopPropagation(); const c = S.contratos.find(x => x.id === p.dataset.pagou);
    if (c.parcelas && c.parcelas.length) { const x = c.parcelas.find(y => !y.pago); if (x) { x.pago = true; x.pagoEm = today(); x.manual = true; } ajustaContrato(c); } else c.pagas = Math.min(c.total, c.pagas + 1);
    c.upd = Date.now(); save(); render(); toast('Parcela ' + c.pagas + '/' + c.total + ' marcada como paga'); return; }
  const k = e.target.closest('[data-contr]'); if (k) { const c = S.contratos.find(x => x.id === k.dataset.contr); if (c && (c.parcelas || []).length) abreEmprest(c.id); else editarContrato(c); }
  const ec = e.target.closest('[data-editconta]'); if (ec) editarConta(conta(ec.dataset.editconta));
});
// + Adicionar dívida: primeiro o que é; depois só os campos daquele tipo
function novaDividaSheet() {
  const op = (k, ic, cor, t, sub) => `<div class="opdv" data-ndv="${k}">${icBox(ic, cor, 40)}<div class="mid"><div class="t">${t}</div><div class="s">${sub}</div></div>${ti('chevron-right', 16)}</div>`;
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Nova dívida</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <p class="small muted" style="margin:0 0 12px">O que vocês pegaram?</p>
    ${op('emprestimo', 'building-bank', '#B26B00', 'Empréstimo', 'Banco, crédito pessoal, consignado, crediário')}
    ${op('financ', 'home', '#6D5FD9', 'Financiamento', 'Casa, carro, moto, com entrada')}
    ${op('outra', 'dots', '#607D8B', 'Outra', 'Saque-aniversário FGTS, dívida com alguém')}
    <div class="opdv pdf" data-ndv="pdf">${ti('file-upload', 26)}<div class="mid"><div class="t">Tem o contrato em PDF?</div><div class="s">Mande o arquivo: o app lê banco, parcelas, valores e juros sozinho.</div></div></div>`);
  s.querySelectorAll('[data-ndv]').forEach(x => x.onclick = () => { const k = x.dataset.ndv; s.remove();
    if (k === 'pdf') { V.tab = 'importar'; V.imp = null; render(); const f = $('#fileIn'); if (f) f.click(); return; }
    if (k === 'outra') { const o = sheet(`<div class="row between" style="margin-bottom:10px"><button class="iconbtn" data-volta aria-label="Voltar">${ti('chevron-left', 18)}</button><h2 style="margin:0;flex:1;margin-left:8px">Outra dívida</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
        ${op('fgts', 'file-dollar', '#2F7BE5', 'Saque-aniversário FGTS', 'Adiantamento descontado do FGTS')}${op('pessoa', 'user', '#D2487A', 'Dívida com alguém', 'Parente, amigo, quem emprestou')}${op('outro', 'package', '#607D8B', 'Outro', 'Qualquer outra dívida parcelada')}`);
      o.querySelector('[data-volta]').onclick = () => { o.remove(); novaDividaSheet(); };
      o.querySelectorAll('[data-ndv]').forEach(y => y.onclick = () => { o.remove(); editarContrato(null, { tipo: y.dataset.ndv }); }); return; }
    editarContrato(null, { tipo: k, bem: k === 'financ' ? 'casa' : undefined }); });
}
// juros ao mês de um empréstimo: pegou PV e paga n parcelas de PMT (taxa que fecha a conta)
function taxaMes(pv, pmt, n) { if (!(pv > 0 && pmt > 0 && n > 0) || pmt * n <= pv) return 0; let lo = 0, hi = 1; for (let k = 0; k < 80; k++) { const i = (lo + hi) / 2, v = pmt * (1 - Math.pow(1 + i, -n)) / i; if (v > pv) lo = i; else hi = i; } return (lo + hi) / 2 * 100; }
function editarContrato(c, pre) {
  HIST_ALVO = c && c.id ? ['contratos', c.id] : null;
  const novo = !c, doPdf = c && c.parcelas && c.parcelas.length && !c.manual;
  const b = c || Object.assign({ id: 'ct:' + uid(), nome: '', dono: (pre && pre.tipo === 'emprestimo') ? S.eu : 'casa', tipo: 'emprestimo', manual: true, chaves: [] }, pre || {});
  if (b.tipo === 'casa' || b.tipo === 'vendedor') { b.tipo = 'financ'; b.bem = b.bem || 'casa'; }
  const fin = () => b.tipo === 'financ', emp = () => b.tipo === 'emprestimo' || b.tipo === 'pessoa' || b.tipo === 'outro';
  const TIT = { emprestimo: 'Novo empréstimo', financ: 'Novo financiamento', fgts: 'Saque-aniversário FGTS', pessoa: 'Dívida com alguém', outro: 'Nova dívida' };
  const BANCOS = ['nubank', 'mercado-pago', 'inter', 'sicredi'];
  let nomeAuto = novo;
  // dívida antiga cadastrada só com "valor, total, pagas, dia": monta as parcelas para editar
  const P0 = b.parcelas && b.parcelas.length ? b.parcelas : null;
  const hoje = today(), base = P0 ? null : (() => { const x = P.iso(+hoje.slice(0, 4), +hoje.slice(5, 7), Math.min(b.dia || 10, new Date(+hoje.slice(0, 4), +hoje.slice(5, 7), 0).getDate())); return addMeses(x >= hoje ? x : addMeses(x, 1), -(b.pagas || 0)); })();
  const normais = P0 ? P0.filter(x => !x.final) : [], finais = P0 ? P0.filter(x => x.final) : [];
  const ini = { qtd: P0 ? (b.valorTotal ? normais.length : P0.length) : (b.total || ''), valor: P0 ? (normais.find(x => !x.reaj) || normais[0] || P0[0]).valor : (b.parcela || ''), venc: P0 ? P0[0].venc : (b.total ? base : ''), pagas: P0 ? P0.filter(x => x.pago).length : (b.pagas || 0) };
  const n2 = v => v === '' || v == null ? '' : String(v).replace('.', ',');
  const s = sheet(`<div class="row between" style="margin-bottom:6px">${novo ? `<button class="iconbtn" id="ct-volta" aria-label="Voltar" style="box-shadow:none;background:var(--soft)">${ti('chevron-left', 18)}</button>` : ''}<h2 style="margin:0;flex:1${novo ? ';margin-left:10px' : ''}">${b.mc ? (novo ? 'Mercado Crédito' : 'Editar compra') : novo ? TIT[b.tipo] || 'Nova dívida' : 'Editar dívida'}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
  ${novo ? `<input type="hidden" id="ct-tipo" value="${b.tipo}">` : `<label class="l">Tipo</label><select class="f" id="ct-tipo">${['emprestimo', 'financ', 'fgts', 'pessoa', 'outro'].map(k => `<option value="${k}" ${k === b.tipo ? 'selected' : ''}>${TIPOS_CONTRATO[k]}</option>`).join('')}</select>`}
  <div id="ct-bemw" ${fin() ? '' : 'style="display:none"'}><label class="l">O que é</label><div class="row wrap" style="gap:8px">${Object.entries(BENS).map(([k, n]) => `<button type="button" class="chip${(b.bem || 'casa') === k ? ' on' : ''}" data-bem="${k}">${k !== 'outro' ? ti(({ casa: 'home', carro: 'car', moto: 'motorbike' })[k], 16) + ' ' : ''}${n}</button>`).join('')}</div>
    <label class="l">Quanto vale hoje (opcional)</label><input class="f" id="ct-bemv" inputmode="decimal" value="${b.bemValor ? String(b.bemValor.toFixed(2)).replace('.', ',') : ''}" placeholder="ex.: 180.000,00"><div class="tiny" style="margin-top:4px">Entra no patrimônio do lado do que vocês têm. Atualize quando quiser; o app guarda o histórico.</div></div>
  <div id="ct-bcw" ${b.tipo === 'fgts' ? 'style="display:none"' : ''}><label class="l" id="ct-bcl">${fin() ? 'Banco ou de quem' : b.tipo === 'pessoa' ? 'De quem' : 'Banco'}</label>
    <div class="row wrap" id="ct-bcs" style="gap:8px;margin-bottom:8px;${fin() || b.tipo === 'pessoa' ? 'display:none' : ''}">${BANCOS.map(k => `<button type="button" class="chip lgchip${P.norm(b.banco || '') === P.norm(LOGO_NOME[k]) ? ' on' : ''}" data-bco="${k}">${logoBanco({ banco: LOGO_NOME[k] }, 24)} ${LOGO_NOME[k]}</button>`).join('')}<button type="button" class="chip${b.banco && !BANCOS.some(k => P.norm(b.banco) === P.norm(LOGO_NOME[k])) ? ' on' : ''}" data-bco="">+ Outro</button></div>
    <input class="f" id="ct-banco" value="${esc(b.banco || '')}" placeholder="${fin() ? 'ex.: COHAPAR, Caixa, quem vendeu' : b.tipo === 'pessoa' ? 'ex.: nome de quem emprestou' : 'nome do banco ou loja'}" ${!fin() && b.tipo !== 'pessoa' && (!b.banco || BANCOS.some(k => P.norm(b.banco) === P.norm(LOGO_NOME[k]))) ? 'style="display:none"' : ''}></div>
  <div class="campo" id="ct-fl" style="cursor:pointer;margin-top:10px"><span id="ct-flv">${iconeDivida(b, 36)}</span><div class="v"><div class="l">Foto ou logo</div><div id="ct-flt">${b.icone ? 'Foto' : b.logo ? esc(LOGO_NOME[b.logo] || 'Mercado Crédito') : b.icn ? 'Ícone' : 'Automático'}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div>
  <input type="file" accept="image/*" id="ct-foto-in" class="hide">
  ${b.appConta && novo ? `<label class="l">Em qual conta caiu o dinheiro?</label><select class="f" id="ct-caiu"><option value="">Não lançar agora (o extrato do banco traz)</option>${ativas().filter(x => x.tipo === 'conta').map(x => `<option value="${x.id}">${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select><div class="tiny" style="margin-top:4px">Escolhendo a conta, o app já lança a entrada como dívida (não é receita).</div>` : ''}
  <label class="l">Nome</label><input class="f" id="ct-nome" value="${esc(b.nome)}" placeholder=""${fin() ? 'Financiamento da casa' : b.mc ? 'Mercado Crédito' : 'Empréstimo'}">
  <label class="l">De quem</label><div class="seg" id="ct-donos">${[...S.pessoas.map(p => [p.id, pnome(p.id)]), ['casa', 'Casa']].map(([k, n]) => `<button type="button" class="${k === b.dono ? 'on' : ''}" data-dono="${k}">${esc(n)}</button>`).join('')}</div><input type="hidden" id="ct-dono" value="${esc(b.dono)}">
  <div id="ct-mcw" style="display:none">
    <label class="row small" style="gap:8px;margin-top:12px"><input type="checkbox" class="chk" id="ct-mc" ${b.mc !== false ? 'checked' : ''}> Saiu do Mercado Crédito</label>
    <div id="ct-mcb">
      <label class="l">Para que foi?</label><div class="seg" id="ct-modos">${Object.entries(MODOS_MC).map(([k, n]) => `<button type="button" class="${k === (b.modo || 'dinheiro') ? 'on' : ''}" data-modo="${k}">${esc(n.replace('Compra no Mercado Livre', 'Compra no ML'))}</button>`).join('')}</div>
      <div id="ct-prodw"><label class="l">Categoria do produto</label><select class="f" id="ct-pcat">${opcoesDesp(b.produto ? b.produto.cat + '|' + (b.produto.sub || '') : '')}</select>
        <label class="l">Pago na hora (saldo, Pix ou cartão)</label><input class="f" id="ct-vista" inputmode="decimal" value="${n2(b.vista)}" placeholder="R$ 0,00">
        <div class="tiny" style="margin-top:4px">Quando o limite não cobre tudo e uma parte sai na hora. O app soma com o financiado para mostrar o preço do produto.</div></div>
      <div id="ct-mcdt" ${doPdf ? 'style="display:none"' : ''}>
        <div class="grid2"><div><label class="l" id="ct-dtl">Data da compra</label><input class="f" id="ct-dt" type="date" value="${b.contratado || (novo ? today() : '')}"></div><div id="ct-diaw"><label class="l">Dia do vencimento</label><input class="f" id="ct-dia" inputmode="numeric" value="${b.diaLinha || diaLinhaDe(b) || ''}" placeholder="ex.: 6"></div></div>
        <div id="ct-pzw"><label class="l">Prazo para pagar</label><div class="row wrap" style="gap:8px">${[7, 14, 21, 28].map(d => `<button type="button" class="chip${(b.prazo || 28) === d ? ' on' : ''}" data-pz="${d}">${d} dias</button>`).join('')}</div>
          <div class="tiny" style="margin-top:4px">O valor muda a cada vez: use o que o app do Mercado Pago mostrou. Em "Valor de cada", ponha o total a pagar.</div></div>
        <button type="button" class="btn sm full" id="ct-ocr" style="margin-top:10px">${ti('photo', 16)} Ler print do Detalhe das parcelas</button><input type="file" id="ct-ocrf" accept="image/*" style="display:none">
      </div>
    </div>
  </div>
  <div id="ct-man" ${doPdf ? 'style="display:none"' : ''}>
    <div id="ct-libw" ${emp() ? '' : 'style="display:none"'}><label class="l" id="ct-libl">Quanto pegou</label><input class="f" id="ct-lib" inputmode="decimal" value="${n2(b.liberado)}" placeholder="R$ 0,00"></div>
    <div id="ct-finw" ${fin() ? '' : 'style="display:none"'}>
    <label class="l">Valor total (opcional)</label><input class="f" id="ct-total" inputmode="decimal" value="${n2(b.valorTotal)}" placeholder="ex.: 80.000,00">
    <div class="tiny" style="margin-top:4px">Com o total, o app calcula sozinho a última parcela para fechar a conta.</div>
    <div class="tiny" style="font-weight:700;margin:16px 0 0;text-transform:uppercase;letter-spacing:.05em">Entrada</div>
    <div class="grid2"><div><label class="l">Valor (R$)</label><input class="f" id="ct-ev" inputmode="decimal" value="${n2(b.entrada && b.entrada.valor)}" placeholder="sem entrada"></div><div><label class="l">Data</label><input class="f" id="ct-ed" type="date" value="${(b.entrada && b.entrada.data) || ''}"></div></div>
    <label class="row small" style="gap:8px;margin-top:8px"><input type="checkbox" class="chk" id="ct-ep" ${!b.entrada || b.entrada.pago ? 'checked' : ''}> Entrada já paga</label>
    </div>
    <div class="tiny" style="font-weight:700;margin:16px 0 0;text-transform:uppercase;letter-spacing:.05em">Parcelas</div>
    <div class="grid2"><div><label class="l">Quantidade</label><input class="f" id="ct-qtd" inputmode="numeric" value="${ini.qtd}"></div><div><label class="l">Valor de cada (R$)</label><input class="f" id="ct-pv" inputmode="decimal" value="${n2(ini.valor)}"></div></div>
    <div class="grid2"><div><label class="l">1º vencimento</label><input class="f" id="ct-pd" type="date" value="${ini.venc || ''}"></div><div><label class="l">Já pagas</label><div class="stp"><button type="button" data-stp="-1" aria-label="Menos">−</button><input id="ct-pag" inputmode="numeric" value="${ini.pagas}"><button type="button" data-stp="1" aria-label="Mais">+</button></div></div></div>
    <div id="ct-varw" ${fin() ? '' : 'style="display:none"'}><label class="row small" style="gap:8px;margin-top:10px"><input type="checkbox" class="chk" id="ct-var" ${b.variavel ? 'checked' : ''}> A parcela muda com o tempo (reajuste)</label>
    <div class="tiny" style="margin:2px 0 0 28px">O app usa o valor pago de verdade e passa para as próximas.</div></div>
    <div class="card" id="ct-resumo" style="margin:12px 0 0;padding:10px 12px;font-size:13px"></div>
  </div>
  <details id="ct-mais" style="margin-top:12px" ${!novo && (b.chaves || []).length ? 'open' : ''}><summary class="small" style="cursor:pointer;font-weight:600;color:var(--acc2)">${ti('chevron-down', 14, 'style="vertical-align:-2px"')} Mais opções <span class="muted" style="font-weight:500">(nome no extrato${fin() ? '' : ', parcela com reajuste'})</span></summary>
  <label class="l">Como o pagamento aparece no extrato</label><input class="f" id="ct-ch" value="${esc((b.chaves || []).join(', '))}" placeholder="ex.: COHAPAR, nome de quem recebe o Pix">
  <div class="tiny" style="margin-top:4px">Com isso, o app marca as parcelas como pagas sozinho quando encontra o pagamento no extrato.</div>
  <div id="ct-var2w" ${fin() ? 'style="display:none"' : ''}><label class="row small" style="gap:8px;margin-top:10px"><input type="checkbox" class="chk" id="ct-var2" ${b.variavel ? 'checked' : ''}> A parcela muda com o tempo (reajuste)</label></div></details>
  ${!novo && P0 ? `<details style="margin-top:14px"><summary class="small" style="cursor:pointer;font-weight:600">Ver parcelas (toque para marcar como paga ou não)</summary><div class="card" style="padding:4px 14px;margin:8px 0 0;max-height:40vh;overflow:auto">${b.entrada ? `<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span>Entrada${b.entrada.data ? ' · ' + dshort(b.entrada.data) + '/' + b.entrada.data.slice(2, 4) : ''}</span><span>${esc(brl(b.entrada.valor))} <span class="tag ${b.entrada.pago ? 'acc' : 'amb'}" style="margin-left:6px">${b.entrada.pago ? 'paga' : 'a pagar'}</span></span></div>` : ''}${b.parcelas.map((x, i) => `<div class="row between" data-ptog="${i}" style="padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer"><span>${x.n}ª · ${dshort(x.venc)}/${x.venc.slice(2, 4)}</span><span>${esc(brl(x.valor))} <span class="tag ${x.pago ? 'acc' : x.venc < today() ? 'red' : 'amb'}" style="margin-left:6px">${x.pago ? 'paga' + (x.pagoEm ? ' ' + dshort(x.pagoEm) : '') : x.venc < today() ? 'atrasada' : 'a pagar'}</span></span></div>`).join('')}</div></details>` : ''}
  ${!novo && P0 ? `<button class="btn full" id="ct-reaj" style="margin-top:14px">${ti('percentage', 16)} Mudar o valor da parcela a partir de uma data</button>` : ''}
  <div class="grid2" style="margin-top:18px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="ct-del">Excluir</button>'}<button class="btn pri" id="ct-ok">Salvar</button></div>`);
  campoCatDesp(s.querySelector('#ct-pcat'), () => (s.querySelector('#ct-nome') || {}).value || '');
  const q = id => s.querySelector(id), num = id => { const t = String(q(id).value || '').trim(); const v = P.money(/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t); return isNaN(v) ? 0 : Math.abs(v); }, int = id => Math.max(0, parseInt(q(id).value) || 0);
  // monta a lista de parcelas a partir do formulário (mantém o "pago" das que já existiam)
  const monta = () => {
    const qtd = int('#ct-qtd'), pv = num('#ct-pv'), d0 = q('#ct-pd').value, tot = fin() ? num('#ct-total') : 0, ev = fin() ? num('#ct-ev') : 0;
    if (!qtd || !pv || !d0) return null;
    const dl = mcOn() && modo !== 'extra' ? Math.min(31, int('#ct-dia')) : 0, vk = k => dl ? (k ? vencLinha(d0, dl, k) : d0) : utilOuProx(addMeses(d0, k)); // v69.5: fim de semana ou feriado vai para o próximo dia útil
    const L = []; for (let k = 0; k < qtd; k++) L.push({ n: k + 1, venc: vk(k), valor: P0 && P0[k] && !P0[k].final && (P0[k].reaj || (b.variavel && P0[k].pago)) ? P0[k].valor : pv });
    // última parcela calculada para fechar o total
    monta.aviso = '';
    if (tot) { const dif = Math.round((tot - ev - L.reduce((a, x) => a + x.valor, 0)) * 100) / 100;
      if (dif > 0.009 && dif < pv - 0.009) L.push({ n: qtd + 1, venc: utilOuProx(addMeses(d0, qtd)), valor: dif, final: true });
      else if (dif < -0.009 && -dif < pv - 0.009) { const u = L[L.length - 1]; u.valor = Math.round((u.valor + dif) * 100) / 100; u.final = true; }
      else if (Math.abs(dif) > 0.009) monta.aviso = dif > 0 ? `Faltam ${brl(dif)} para chegar no total: confira a quantidade ou o valor das parcelas.` : `As parcelas passam do total em ${brl(-dif)}: confira.`; }
    const pag = Math.min(L.length, int('#ct-pag'));
    const mesmo = P0 && int('#ct-pag') === ini.pagas;
    L.forEach((x, k) => { const old = P0 && P0[k]; x.pago = mesmo ? !!(old && old.pago) : k < pag; if (x.pago) x.pagoEm = (old && old.pago && old.pagoEm) || x.venc; if (old && old.manual) x.manual = true; });
    return L;
  };
  const resumo = () => { if (doPdf) return; const L = monta(), ev = num('#ct-ev'), tot = num('#ct-total'), el = q('#ct-resumo');
    if (!L) { el.innerHTML = '<span class="muted">Preencha quantidade, valor e 1º vencimento das parcelas.</span>'; return; }
    const falta = L.filter(x => !x.pago), fl = falta.reduce((a, x) => a + x.valor, 0), lib = emp() ? num('#ct-lib') : 0, totP = L.reduce((a, x) => a + x.valor, 0);
    if (!fin()) { const tx = lib ? taxaMes(lib, L[0].valor, L.length) : 0;
      el.innerHTML = `${lib ? `<div class="row between" style="padding:2px 0"><span>Vai pagar no total</span><b>${esc(brl(totP))}</b></div><div class="row between" style="padding:2px 0"><span>Juros</span><b style="color:var(--red)">${esc(brl(Math.max(0, totP - lib)))}${tx > 0.005 ? ' · ' + String(tx.toFixed(2)).replace('.', ',') + '% ao mês' : ''}</b></div>` : ''}<div class="row between" style="padding:2px 0"><span>Falta</span><b>${esc(brl(fl))} · ${falta.length} parcela${falta.length !== 1 ? 's' : ''}</b></div>${monta.aviso ? `<div class="tiny" style="color:var(--amb)">${esc(monta.aviso)}</div>` : ''}`; return; }
    const soma = ev + L.reduce((a, x) => a + x.valor, 0), ult = L[L.length - 1];
    el.innerHTML = `${L.length} parcela(s), a última em ${dshort(ult.venc)}/${ult.venc.slice(0, 4)}${ult.final ? ` de <b>${esc(brl(ult.valor))}</b>, para fechar o total` : ''}. Soma com a entrada: <b>${esc(brl(soma))}</b>${tot && Math.abs(tot - soma) < 0.01 ? ' <span style="color:var(--grn)">· confere com o total</span>' : ''}.${monta.aviso ? ` <span style="color:var(--amb)">${esc(monta.aviso)}</span>` : ''}`; };
  s.querySelectorAll('input').forEach(x => x.addEventListener('input', resumo));
  // ---- Mercado Crédito
  let modo = b.modo || 'dinheiro', pdMan = !novo;
  // foto ou logo: automático (logo do banco ou ícone da categoria), uma logo da biblioteca, um ícone do app ou uma foto
  let esc_ = { icone: b.icone, logo: b.logo, icn: b.icn, icCor: b.icCor };
  const atual = () => Object.assign({}, b, { tipo: q('#ct-tipo').value || b.tipo, banco: q('#ct-banco').value.trim(), icone: esc_.icone, logo: esc_.logo, icn: esc_.icn, icCor: esc_.icCor });
  const pintaFoto = () => { const v = q('#ct-flv'); if (!v) return; v.innerHTML = iconeDivida(atual(), 36); q('#ct-flt').textContent = esc_.icone ? 'Foto' : esc_.logo ? (LOGO_NOME[esc_.logo] || 'Mercado Crédito') : esc_.icn ? 'Ícone' : 'Automático'; };
  s.addEventListener('input', e => { if (e.target.id === 'ct-banco') pintaFoto(); }); s.addEventListener('change', () => setTimeout(pintaFoto, 0)); s.addEventListener('click', e => { if (!e.target.closest('#ct-fl')) setTimeout(pintaFoto, 0); });
  q('#ct-foto-in').onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { esc_ = { icone: await iconeDeImagem(f) }; pintaFoto(); } catch (e) { toast('Não consegui usar essa imagem'); } ev.target.value = ''; };
  q('#ct-fl').onclick = () => {
    const at = atual(), auto = iconeDivida(Object.assign({}, at, { icone: undefined, logo: undefined, icn: undefined }), 44), k0 = esc_.icone ? '@foto' : esc_.logo || (esc_.icn ? '@icone' : '');
    const f = sheet(`<div class="row between" style="margin-bottom:10px"><h2 style="margin:0">Foto ou logo</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
      <div class="logolib"><button type="button" data-fl="" class="${!k0 ? 'on' : ''}"><span class="up" style="border-style:solid">${auto}</span><span>Automático</span></button>
        <button type="button" data-fl="@icone" class="${k0 === '@icone' ? 'on' : ''}"><span class="up" style="border-style:solid">${esc_.icn ? icBox(esc_.icn, esc_.icCor || '#607D8B', 44) : ti('category', 20)}</span><span>Ícone</span></button>
        <button type="button" data-fl="@foto" class="${k0 === '@foto' ? 'on' : ''}"><span class="up">${esc_.icone ? `<img src="${esc_.icone}" alt="">` : ti('photo-plus', 20)}</span><span>Outra foto</span></button></div>
      <div class="tiny" style="margin:6px 2px 0">Automático: a logo do banco ou o ícone da categoria (Casa, Carro, Empréstimos…).</div>
      <div class="grupo-t">Logos</div>
      <div class="logolib">${LOGOS.concat(['mercado-credito']).map(l => `<button type="button" data-fl="${l}" class="${k0 === l ? 'on' : ''}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l] || 'Mercado Crédito')}</span></button>`).join('')}</div>`);
    f.querySelectorAll('[data-fl]').forEach(x => x.onclick = () => { const k = x.dataset.fl;
      if (k === '@foto') { f.remove(); q('#ct-foto-in').click(); return; }
      if (k === '@icone') { f.remove(); escolheIcone(esc_.icn || ({ carro: 'car', moto: 'motorbike' })[b.bem] || 'building-store', esc_.icCor || CORES_IC[1], (ic, co) => { esc_ = { icn: ic, icCor: co }; pintaFoto(); }); return; }
      esc_ = k ? { logo: k } : {}; f.remove(); pintaFoto(); });
  };
  const mcVis = () => b.tipo === 'emprestimo' && ehMPbanco(q('#ct-banco').value);
  const mcOn = () => mcVis() && q('#ct-mc').checked;
  const mcUI = () => { const v = mcVis(), on = mcOn();
    q('#ct-mcw').style.display = v ? '' : 'none'; q('#ct-mcb').style.display = on ? '' : 'none';
    q('#ct-prodw').style.display = on && modo === 'produto' ? '' : 'none';
    q('#ct-pzw').style.display = on && modo === 'extra' ? '' : 'none'; q('#ct-diaw').style.display = on && modo !== 'extra' ? '' : 'none';
    q('#ct-dtl').textContent = modo === 'produto' ? 'Data da compra' : 'Quando pegou';
    q('#ct-libl').textContent = on && modo === 'produto' ? 'Valor financiado (o que o Mercado Crédito pagou)' : 'Quanto pegou';
    if (nomeAuto && on) q('#ct-nome').placeholder = modo === 'produto' ? 'O que comprou' : modo === 'extra' ? 'Dinheiro Extra' : 'Empréstimo Mercado Pago'; };
  const mcVenc = () => { if (!mcOn() || doPdf || pdMan) return; const dt = q('#ct-dt').value; if (!dt) return;
    if (modo === 'extra') { const pz = +(s.querySelector('[data-pz].on') || {}).dataset?.pz || 28; q('#ct-pd').value = P.addDays(dt, pz); q('#ct-qtd').value = 1; }
    else { const dia = int('#ct-dia'); if (dia >= 1 && dia <= 31) q('#ct-pd').value = primeiraLinha(dt, dia); }
    resumo(); };
  q('#ct-pd').addEventListener('input', () => { pdMan = true; });
  ['#ct-dt', '#ct-dia'].forEach(id => q(id).addEventListener('input', () => { pdMan = false; mcVenc(); }));
  q('#ct-mc').onchange = () => { mcUI(); resumo(); };
  s.querySelectorAll('[data-modo]').forEach(x => x.onclick = () => { modo = x.dataset.modo; s.querySelectorAll('[data-modo]').forEach(y => y.classList.toggle('on', y === x)); if (!doPdf) pdMan = false; mcUI(); autoNome(); mcVenc(); });
  s.querySelectorAll('[data-pz]').forEach(x => x.onclick = () => { s.querySelectorAll('[data-pz]').forEach(y => y.classList.toggle('on', y === x)); pdMan = false; mcVenc(); });
  q('#ct-ocr').onclick = () => q('#ct-ocrf').click();
  q('#ct-ocrf').onchange = async () => { const f = q('#ct-ocrf').files[0]; if (!f) return; const bt = q('#ct-ocr'), tx0 = bt.innerHTML; bt.disabled = true; bt.textContent = 'Lendo o print…';
    try { const r = leDetalheParcelas(await lerPrint(f, p => { bt.textContent = 'Lendo o print… ' + p + '%'; }), q('#ct-dt').value || today());
      if (!r) toast('Não achei as parcelas no print. Preencha à mão.');
      else { if (r.qtd) q('#ct-qtd').value = r.qtd; if (r.valor) q('#ct-pv').value = n2(r.valor); if (r.venc) { q('#ct-pd').value = r.venc; pdMan = true; } resumo(); toast('Li ' + (r.qtd || '?') + ' parcela(s) de ' + (r.valor ? brl(r.valor) : '?') + '. Confira.'); }
    } catch (e) { toast('Não consegui ler o print'); }
    bt.disabled = false; bt.innerHTML = tx0; q('#ct-ocrf').value = ''; };
  // tipo, bem, banco e dono por botões; o nome se preenche sozinho enquanto vocês não mexem nele
  const autoNome = () => { if (!nomeAuto) return; const bc = q('#ct-banco').value.trim(); q('#ct-nome').value = fin() ? (bc ? 'Financiamento ' + bc : 'Financiamento ' + (BENS[b.bem || 'casa'] || '').toLowerCase()).trim() : b.tipo === 'fgts' ? 'Saque-aniversário FGTS' : b.tipo === 'pessoa' ? (bc ? 'Dívida com ' + bc : '') : mcOn() && modo !== 'dinheiro' ? (modo === 'extra' ? 'Dinheiro Extra' : '') : bc ? 'Empréstimo ' + bc : ''; };
  q('#ct-nome').addEventListener('input', () => { nomeAuto = false; });
  s.querySelectorAll('[data-bem]').forEach(x => x.onclick = () => { b.bem = x.dataset.bem; s.querySelectorAll('[data-bem]').forEach(y => y.classList.toggle('on', y === x)); autoNome(); });
  s.querySelectorAll('[data-bco]').forEach(x => x.onclick = () => { s.querySelectorAll('[data-bco]').forEach(y => y.classList.toggle('on', y === x)); const k = x.dataset.bco; q('#ct-banco').style.display = k ? 'none' : ''; q('#ct-banco').value = k ? LOGO_NOME[k] : ''; if (!k) q('#ct-banco').focus(); autoNome(); mcUI(); mcVenc(); resumo(); });
  q('#ct-banco').addEventListener('input', () => { autoNome(); mcUI(); });
  s.querySelectorAll('[data-dono]').forEach(x => x.onclick = () => { q('#ct-dono').value = x.dataset.dono; s.querySelectorAll('[data-dono]').forEach(y => y.classList.toggle('on', y === x));
    if (!doPdf && !(b.diaLinha > 0)) { const d = diaLinhaDe(Object.assign({}, b, { dono: x.dataset.dono })); q('#ct-dia').value = d || ''; if (!pdMan) mcVenc(); } });
  s.querySelectorAll('[data-stp]').forEach(x => x.onclick = () => { q('#ct-pag').value = Math.max(0, int('#ct-pag') + +x.dataset.stp); resumo(); });
  if (q('#ct-volta')) q('#ct-volta').onclick = () => { s.remove(); novaDividaSheet(); };
  if (q('select#ct-tipo')) q('select#ct-tipo').onchange = () => { b.tipo = q('#ct-tipo').value; if (fin()) b.bem = b.bem || 'casa';
    q('#ct-bemw').style.display = fin() ? '' : 'none'; q('#ct-finw').style.display = fin() ? '' : 'none'; q('#ct-varw').style.display = fin() ? '' : 'none'; q('#ct-var2w').style.display = fin() ? 'none' : ''; q('#ct-libw').style.display = emp() ? '' : 'none'; q('#ct-bcw').style.display = b.tipo === 'fgts' ? 'none' : ''; mcUI(); resumo(); };
  autoNome(); mcUI(); mcVenc(); resumo();
  if (q('#ct-reaj')) q('#ct-reaj').onclick = () => {
    const r = sheet(`<h2>Mudar o valor da parcela</h2><p class="small muted" style="margin-top:-4px">Vale para as parcelas ainda não pagas que vencem a partir da data.</p>
      <div class="grid2"><div><label class="l">A partir de</label><input class="f" id="rj-d" type="date" value="${(b.parcelas.find(x => !x.pago) || {}).venc || today()}"></div><div><label class="l">Novo valor (R$)</label><input class="f" id="rj-v" inputmode="decimal"></div></div>
      <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="rj-ok">Aplicar</button></div>`);
    r.querySelector('#rj-ok').onclick = () => { const d = r.querySelector('#rj-d').value, v = Math.abs(P.money(r.querySelector('#rj-v').value)); if (!d || !v) { toast('Preencha a data e o valor'); return; }
      let n = 0; for (const x of b.parcelas) if (!x.pago && x.venc >= d && !x.final) { x.valor = v; x.reaj = true; n++; }
      ajustaContrato(b); b.upd = Date.now(); save(); r.remove(); s.remove(); render(); toast(n + ' parcela(s) com o valor novo'); };
  };
  s.querySelectorAll('[data-ptog]').forEach(r => r.onclick = () => { const x = b.parcelas[+r.dataset.ptog]; x.pago = !x.pago; x.pagoEm = x.pago ? (x.pagoEm || today()) : undefined; x.manual = true; ajustaContrato(b); b.upd = Date.now(); save(); s.remove(); render(); editarContrato(b); });
  if (!novo) q('#ct-del').onclick = () => confirma('Excluir esta dívida?', () => { S.contratos = S.contratos.filter(x => x !== c); marcaApagado('contratos', c.id); save(); s.remove(); render(); }, 'Excluir');
  q('#ct-ok').onclick = () => {
    const tipo = q('#ct-tipo').value, nome = q('#ct-nome').value.trim() || (q('#ct-mc') && q('#ct-mc').checked ? 'Mercado Crédito' : TIPOS_CONTRATO[tipo]);
    for (const k of ['icone', 'logo', 'icn', 'icCor']) { if (esc_[k]) b[k] = esc_[k]; else delete b[k]; }
    Object.assign(b, { tipo, nome, dono: q('#ct-dono').value, banco: q('#ct-banco').value.trim() || undefined, chaves: q('#ct-ch').value.split(',').map(x => x.trim()).filter(Boolean), upd: Date.now() });
    if (tipo !== 'financ') delete b.bem; else b.bem = b.bem || 'casa';
    if (!doPdf) {
      if (mcOn() && modo !== 'extra' && !(int('#ct-dia') >= 1) && !q('#ct-pd').value) { toast('Informe o dia do vencimento do Mercado Crédito'); q('#ct-dia').focus(); return; }
      const L = monta(); if (!L) { toast('Preencha quantidade, valor e 1º vencimento das parcelas'); return; }
      const ev = num('#ct-ev');
      b.entrada = ev ? { valor: ev, data: q('#ct-ed').value || '', pago: q('#ct-ep').checked, pagoEm: q('#ct-ep').checked ? (b.entrada && b.entrada.pagoEm) || q('#ct-ed').value || undefined : undefined } : undefined;
      b.valorTotal = fin() ? num('#ct-total') || undefined : undefined; b.parcelas = L; b.manual = true; b.variavel = (fin() ? q('#ct-var') : q('#ct-var2')).checked || undefined;
      if (!fin()) b.entrada = undefined;
      if (emp() && num('#ct-lib')) { b.liberado = num('#ct-lib'); b.totalPagar = Math.round(L.reduce((a, x) => a + x.valor, 0) * 100) / 100; const tx = taxaMes(b.liberado, L[0].valor, L.length); b.juros = tx > 0.005 ? Math.round(tx * 100) / 100 : undefined; }
      // parcelas novas: o juros de cada uma (do PDF) não vale mais
      if (P0) L.forEach((x, k) => { if (P0[k] && P0[k].jp != null && Math.abs(P0[k].valor - x.valor) < 0.005) x.jp = P0[k].jp; });
      ajustaContrato(b);
    }
    if (mcVis()) {
      b.mc = q('#ct-mc').checked;
      if (b.mc) { b.modo = modo;
        if (modo === 'produto') { const [cat, sub] = q('#ct-pcat').value.split('|'); b.produto = cat ? { cat, sub: sub || '' } : undefined; const v = num('#ct-vista'); b.vista = v || undefined; }
        else { delete b.produto; delete b.vista; }
        if (!doPdf) { if (q('#ct-dt').value) b.contratado = q('#ct-dt').value; const dia = int('#ct-dia'); b.diaLinha = modo !== 'extra' && dia >= 1 && dia <= 31 ? dia : undefined; if (b.diaLinha) guardaDiaMC(q('#ct-dono').value, b.diaLinha);
          b.prazo = modo === 'extra' ? +(s.querySelector('[data-pz].on') || {}).dataset?.pz || undefined : undefined; } }
      else { delete b.modo; delete b.produto; delete b.vista; }
      PAGOS_MC = null;
    } else if (b.mc) { delete b.mc; delete b.modo; delete b.produto; delete b.vista; PAGOS_MC = null; }
    { const bv = q('#ct-bemv'); if (bv && fin()) { const t = bv.value.trim(), v = Math.abs(P.money(t)); if (t && v > 0) { if (v !== b.bemValor) { b.bemHist = (b.bemHist || []).filter(h => h.data !== today()).concat([{ data: today(), valor: v }]); b.bemValor = v; } } else if (!t) { delete b.bemValor; delete b.bemHist; } } }
    if (novo) S.contratos.push(b);
    { const cx = q('#ct-caiu'); if (novo && cx && cx.value && b.liberado > 0) { const dt = b.contratado || today(); S.tx.push({ id: 'm:' + uid(), conta: cx.value, data: dt, desc: 'Dinheiro ' + (b.banco || 'do app'), nome: 'Dinheiro ' + (b.banco || 'do app'), valor: b.liberado, tipo: 'entdivida', cat: 'Empréstimo', sub: '', contrato: b.id, manual: true, criado: Date.now(), upd: Date.now() }); } }
    baixaContratos(); save(); s.remove();
    // compra nova do Mercado Crédito: leva para Menu › Crédito em app e loja, com o cartão dela aberto
    const mcNovo = novo && b.mc; if (mcNovo) { V.tab = 'ajustes'; V.maisSec = 'mc:' + b.dono; }
    render(); toast(mcNovo ? 'Salvo em Crédito em app e loja › Mercado Crédito' : 'Dívida salva'); if (mcNovo) window.scrollTo(0, 0);
  };
}

// ================= AJUSTES =================
function rAjustes() {
  const eu = pessoa(S.eu);
  const lastB = S.ultimoBackup ? new Date(S.ultimoBackup).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca';
  const SEC = {
    backup: `  <div class="card"><h2>${ti('device-floppy', 18, 'style="vertical-align:-3px"')} Backup em arquivo</h2>
    <p class="small muted" style="margin-top:-4px">Último backup: <b>${esc(lastB)}</b>${S.mud ? ` · ${S.mud} alteração(ões) depois dele` : ''}. Ao salvar, toque em “Salvar em Arquivos” → Drive → “Controle Financeiro”.</p>
    <button class="btn pri full" id="bk-salvar">Salvar backup</button>
    <div class="grid2" style="margin-top:8px"><button class="btn" id="bk-juntar">Juntar backup</button><button class="btn" id="bk-abrir">Abrir backup</button></div>
    <p class="tiny" style="margin-bottom:0"><b>Juntar</b> traz os lançamentos do backup de ${esc(pnome((S.pessoas.find(p => p.id !== S.eu) || {}).id))} sem apagar os seus. <b>Abrir</b> substitui tudo deste celular pelo backup.</p>
  </div>
`,
    sou: `  <div class="card"><h2>Este celular é de</h2><div class="seg">${S.pessoas.map(p => `<button class="${p.id === S.eu ? 'on' : ''}" data-souu="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>
`,
    contas: `  <div class="card"><div class="row between"><h2 style="margin:0">Contas e cartões</h2><button class="btn sm" id="nova-conta">${ic('plus', 'width="16" height="16"')} Nova</button></div>
  ${S.pessoas.map(p => `<div class="dayh">${esc(p.nome)}</div>${listaContas(S.contas.filter(c => c.dono === p.id))}`).join('')}
  ${S.contas.some(c => c.dono === 'casa') ? `<div class="dayh">Casa</div><div class="list">${S.contas.filter(c => c.dono === 'casa').map(itemConta).join('')}</div>` : ''}</div>
`,
    cats: secCats(),
    regras: secRegras(),
    pessoas: `  <div class="card" id="aj-pessoas"><h2>Pessoas</h2><p class="small muted" style="margin-top:-4px">O nome completo como aparece no Pix serve para o app saber que um Pix entre vocês é transferência, e não entrada ou despesa. O e-mail é o do login: com ele, o app reconhece quem é em qualquer celular.</p>
  ${S.pessoas.map((p, k) => `<div style="${k ? 'border-top:1px solid var(--line);margin-top:12px;padding-top:4px' : ''}"><div class="grid2"><div><label class="l">Como chamar</label><input class="f" data-pnome="${p.id}" value="${esc(p.nome)}" placeholder="Pessoa ${k + 1}"></div><div><label class="l">E-mail do login</label><input class="f" data-pemail="${p.id}" type="email" value="${esc(p.email || '')}" placeholder="opcional"></div></div>
    <label class="l">Nome completo no Pix (pode pôr mais de um, separados por vírgula)</label><input class="f" data-alias="${p.id}" value="${esc((p.aliases || []).join(', '))}" placeholder="Ex.: ANA MARIA DA SILVA">
    ${p.id !== S.eu && S.pessoas.length > 1 ? `<button class="btn sm" data-delpessoa="${p.id}" style="margin-top:10px;color:var(--red)">${ti('trash', 15)} Excluir ${esc(p.nome || 'pessoa')}</button>` : ''}</div>`).join('')}
  <button class="btn sm" id="pes-add" style="margin-top:12px">${ti('user-plus', 15)} Adicionar pessoa</button>
  <div class="tiny" style="margin-top:12px">O MEI ou outro negócio fica em Menu › Transferências.</div></div>
`,
    tema: `  <div class="card"><h2>Aparência</h2><div class="seg">${[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Automático']].map(([k, n]) => `<button class="${temaAtual() === k ? 'on' : ''}" data-tema="${k}">${n}</button>`).join('')}</div><div class="tiny" style="margin-top:6px">Vale só para este celular. Automático segue o modo do iPhone.</div></div>
`,
    perigo: `  <div class="card"><h2>Zona de perigo</h2><button class="btn danger full" id="zerar">${ti('trash', 18)} Apagar dados</button>${SYNC.on ? '<p class="tiny" style="margin-bottom:0">Com a sincronização ligada, apaga nos dois celulares e na nuvem.</p>' : ''}</div>
`,
    rodape: `  <p class="tiny" style="text-align:center">${SYNC.on ? 'Os dados ficam neste celular e sincronizados com o outro celular.' : 'Os dados ficam só neste celular.'} ${storageOk ? '' : 'Atenção: o navegador não está guardando: salve backups com frequência.'}</p>`,
  };
  const TIT = { 'g-conta': 'Contas', 'g-cartao': 'Cartões de crédito', 'g-credito': 'Crédito em app e loja', 'g-emprest': 'Empréstimos e financiamentos', arquivadas: 'Arquivadas', sync: 'Família', contas: 'Contas e cartões', cats: 'Categorias e ícones', regras: 'Regras automáticas', transf: 'Transferências', backup: 'Backup em arquivo', pessoas: 'Pessoas', tema: 'Tema', saude: 'Saúde dos dados', hist: 'Histórico' };
  const sec = V.maisSec;
  let h;
  if (!sec) h = menuMais(lastB);
  else if (/^mc:/.test(sec)) { const d = sec.slice(3), volta = V.voltaConta && V.voltaConta !== sec && !/^(emprest|mc):/.test(V.voltaConta) ? V.voltaConta : 'g-credito';
    h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${/^g-/.test(volta) ? `data-maissec="${volta}"` : `data-tab="${volta}"`} aria-label="Voltar">${ti('chevron-left')}</button><h1 style="flex:1">Mercado Crédito</h1></div>` + telaMC(d); }
  else if (/^emprest:/.test(sec)) { const c = S.contratos.find(k => k.id === sec.slice(8)), volta = V.voltaConta && V.voltaConta !== sec && !/^emprest:/.test(V.voltaConta) ? V.voltaConta : c && ehMC(c) ? 'mc:' + c.dono : 'g-emprest';
    h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${/^(g-|mc:)/.test(volta) ? `data-maissec="${volta}"` : `data-tab="${volta}"`} aria-label="Voltar">${ti('chevron-left')}</button><h1 style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c ? c.nome : 'Empréstimo')}</h1>${c ? `<button class="iconbtn" data-emedit="${c.id}" aria-label="Editar" style="background:var(--acc);color:var(--acc-tx, #1B2412)">${ti('pencil', 18)}</button>` : ''}</div>` + telaEmprestimo(c); }
  else if (/^credito:/.test(sec)) { const c = conta(sec.slice(8)), volta = V.voltaConta && V.voltaConta !== sec && !/^(conta|cartao):/.test(V.voltaConta) ? V.voltaConta : 'g-credito';
    h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${/^(g-|credito:)/.test(volta) ? `data-maissec="${volta}"` : `data-tab="${volta}"`} aria-label="Voltar">${ti('chevron-left')}</button><h1 style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c ? c.nome : 'Crédito')}</h1>${c ? `<button class="iconbtn" data-editconta="${c.id}" aria-label="Editar" style="background:var(--acc);color:#1B2412">${ti('pencil', 18)}</button>` : ''}</div>` + telaCredito(c); }
  else if (/^cartao:/.test(sec)) { const c = conta(sec.slice(7)), volta = V.voltaConta && V.voltaConta !== sec && !/^conta:/.test(V.voltaConta) ? V.voltaConta : 'g-cartao';
    h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${/^(g-|cartao:)/.test(volta) ? `data-maissec="${volta}"` : `data-tab="${volta}"`} aria-label="Voltar">${ti('chevron-left')}</button><h1 style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c ? c.nome : 'Cartão')}</h1>${c ? `<button class="iconbtn" data-editconta="${c.id}" aria-label="Editar cartão" style="background:var(--acc);color:#1B2412">${ti('pencil', 18)}</button>` : ''}</div>` + telaCartao(c); }
  else if (/^conta:/.test(sec)) { const c = conta(sec.slice(6)), volta = V.voltaConta && V.voltaConta !== sec ? V.voltaConta : 'g-conta';
    h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" ${/^(g-|conta:)/.test(volta) ? `data-maissec="${volta}"` : `data-tab="${volta}"`} aria-label="Voltar">${ti('chevron-left')}</button><h1 style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c ? c.nome : 'Conta')}</h1>${c ? `<button class="iconbtn" data-editconta="${c.id}" aria-label="Editar conta" style="background:var(--acc);color:#1B2412">${ti('pencil', 18)}</button>` : ''}</div>` + telaConta(c); }
  else h = `<div class="row" style="gap:10px;margin:2px 0 14px"><button class="voltar" data-menu aria-label="Voltar ao menu">${ti('chevron-left')}</button><h1>${esc(TIT[sec] || 'Mais')}</h1></div>` + ({
    'g-conta': () => secGrupo('conta'), 'g-cartao': () => secGrupo('cartao'), 'g-credito': () => secGrupo('credito'), 'g-emprest': secEmprestimos, arquivadas: () => secGrupo('arquivadas'),
    saude: secSaude, hist: secHist, sync: () => secFamilia(), contas: () => SEC.contas, cats: () => SEC.cats, regras: () => SEC.regras, transf: () => cardTransfAjustes(), backup: () => SEC.backup, pessoas: () => SEC.pessoas, tema: () => SEC.tema,
  }[sec] || (() => ''))() + (sec === 'backup' ? SEC.perigo : '');
  $('#app').innerHTML = h;
  if (FB_CFG && window.firebase && V.maisSec === 'sync') { ligaCardSync(); ligaFamilia(); }
  ligaMais(); if (/^g-/.test(sec || '') && sec !== 'g-emprest') ligaGrupo(sec.slice(2)); else V.ordenar = false;
  if ($('#bk-salvar')) $('#bk-salvar').onclick = salvarBackup;
  if ($('#bk-abrir')) $('#bk-abrir').onclick = () => { V.bkModo = 'abrir'; $('#bkIn').click(); };
  if ($('#bk-juntar')) $('#bk-juntar').onclick = () => { V.bkModo = 'juntar'; $('#bkIn').click(); };
  if ($('#nova-conta')) $('#nova-conta').onclick = () => novoPorBancoSheet();
  if ($('#nova-cat')) $('#nova-cat').onclick = () => editarCat(-1, V.catAba || 'despesa');
  document.querySelectorAll('[data-cataba]').forEach(x => x.onclick = () => { V.catAba = x.dataset.cataba; V.ordenarCat = false; render(); });
  if ($('#cat-ord')) $('#cat-ord').onclick = () => { V.ordenarCat = !V.ordenarCat; render(); };
  document.querySelectorAll('[data-cord]').forEach(x => x.onclick = () => { const [k, d] = x.dataset.cord.split('|').map(Number), L = S.cats[V.catAba || 'despesa'], j = k + d; if (j < 0 || j >= L.length) return; [L[k], L[j]] = [L[j], L[k]]; S.catsUpd = Date.now(); save(false); render(); });
  if ($('#zerar')) $('#zerar').onclick = apagarDados;
  if ($('#pes-add')) $('#pes-add').onclick = () => { const id = novaPessoaId(); S.pessoas.push({ id, nome: 'Pessoa ' + (S.pessoas.length + 1), aliases: [] }); S.pessoasUpd = Date.now(); save(false); render(); setTimeout(() => { const x = document.querySelector(`[data-pnome="${id}"]`); if (x) { x.select(); x.focus(); } }, 50); };
  document.querySelectorAll('[data-delpessoa]').forEach(b => b.onclick = () => excluirPessoa(b.dataset.delpessoa));
  document.querySelectorAll('[data-pnome]').forEach(i => i.onchange = () => { const v = i.value.trim(); if (!v) { i.value = pessoa(i.dataset.pnome).nome; return; } const p = pessoa(i.dataset.pnome); p.nome = v; if (!p.aliases.length) p.aliases = [v]; S.pessoasUpd = Date.now(); save(false); render(); toast('Salvo'); });
  document.querySelectorAll('[data-pemail]').forEach(i => i.onchange = () => { const v = i.value.trim().toLowerCase(), p = pessoa(i.dataset.pemail); if (v && S.pessoas.some(o => o !== p && String(o.email || '').toLowerCase() === v)) { toast('Esse e-mail já está com a outra pessoa'); i.value = p.email || ''; return; } if (v) p.email = v; else delete p.email; S.pessoasUpd = Date.now(); save(false); toast('Salvo'); });
  if ($('#mei')) $('#mei').onchange = e => { S.meiChaves = e.target.value.split(',').map(x => x.trim()).filter(Boolean); P.meiChaves = S.meiChaves; S.cfgUpd = Object.assign(S.cfgUpd || {}, { mei: Date.now() }); save(false); toast('Salvo'); };
  document.querySelectorAll('[data-alias]').forEach(i => i.onchange = () => { pessoa(i.dataset.alias).aliases = i.value.split(',').map(x => x.trim()).filter(Boolean); S.pessoasUpd = Date.now(); save(false); toast('Salvo'); });
}

// excluir pessoa: o que for dela (contas, fixas, dívidas, metas) passa para outra pessoa ou para a Casa antes
function excluirPessoa(id) {
  const p = pessoa(id); if (!p || id === S.eu || S.pessoas.length < 2) return;
  const dela = L => (L || []).filter(x => x.dono === id);
  const C = dela(S.contas), F = dela(S.fixas), K = dela(S.contratos), M = dela(S.metas);
  const ids = new Set(C.map(c => c.id)), nTx = live().filter(t => ids.has(t.conta)).length;
  const partes = [[C.length, 'conta(s) e cartão(ões)'], [nTx, 'lançamento(s)'], [F.length, 'conta(s) fixa(s)'], [K.length, 'dívida(s)'], [M.length, 'meta(s)']].filter(([n]) => n).map(([n, t]) => n + ' ' + t);
  const tira = () => { S.pessoas = S.pessoas.filter(o => o.id !== id); S.pessoasUpd = Date.now(); if (V.quem === id) V.quem = 'all'; };
  const passar = destino => { const ag = Date.now(); for (const x of [...C, ...F, ...K, ...M]) { x.dono = destino; x.upd = ag; } tira(); save(false); render(); toast(p.nome + ' excluída. Os dados passaram para ' + donoNome(destino)); };
  const apagarJunto = () => {
    const ag = Date.now();
    for (const c of C) marcaApagado('contas', c.id);
    S.contas = S.contas.filter(c => !ids.has(c.id));
    for (const c of S.contas) { if (ids.has(c.pagaPor)) { delete c.pagaPor; c.upd = ag; } if (ids.has(c.daConta)) { delete c.daConta; c.upd = ag; } }
    for (const t of S.tx) if (!t.del && ids.has(t.conta)) { t.del = true; t.upd = ag; }
    for (const x of F) marcaApagado('fixas', x.id); for (const x of K) marcaApagado('contratos', x.id); for (const x of M) marcaApagado('metas', x.id);
    S.fixas = (S.fixas || []).filter(x => !F.includes(x)); S.contratos = (S.contratos || []).filter(x => !K.includes(x)); S.metas = (S.metas || []).filter(x => !M.includes(x));
    tira(); IDX = null; save(); render(); toast(p.nome + ' e os dados dela foram excluídos');
  };
  if (!partes.length) { confirma(`Excluir ${p.nome}?`, () => { tira(); save(false); render(); toast(p.nome + ' excluída'); }, 'Excluir'); return; }
  const outras = S.pessoas.filter(o => o.id !== id);
  const s = sheet(`<h2>Excluir ${esc(p.nome)}?</h2><p class="small" style="margin-top:4px">${esc(p.nome)} tem ${esc(partes.join(', '))}. O que fazer com esses dados?</p>
    <div class="seg" id="dp-modo" style="margin-top:10px"><button class="on" data-dpm="passar">Passar para alguém</button><button data-dpm="junto">Excluir junto</button></div>
    <div id="dp-passar"><label class="l">Passar para</label><select class="f" id="dp-dest">${outras.map(o => `<option value="${o.id}">${esc(o.nome)}</option>`).join('')}<option value="casa">Casa (da família)</option></select></div>
    <p class="small" id="dp-junto" style="display:none;margin-top:10px;color:var(--red)">Apaga ${esc(partes.join(', '))}${SYNC.on ? ' nos dois celulares' : ''}. Não dá para desfazer. Se quiser, salve um backup antes em Mais.</p>
    ${p.email ? `<p class="tiny" style="margin-top:8px">O login ${esc(p.email)} deixa de ser reconhecido como ${esc(p.nome)}.</p>` : ''}
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn danger" id="dp-ok">Excluir</button></div>`);
  let modo = 'passar';
  s.querySelectorAll('[data-dpm]').forEach(b => b.onclick = () => { modo = b.dataset.dpm; s.querySelectorAll('[data-dpm]').forEach(x => x.classList.toggle('on', x === b)); s.querySelector('#dp-passar').style.display = modo === 'passar' ? '' : 'none'; s.querySelector('#dp-junto').style.display = modo === 'junto' ? '' : 'none'; s.querySelector('#dp-ok').textContent = modo === 'junto' ? 'Excluir tudo' : 'Excluir'; });
  s.querySelector('#dp-ok').onclick = () => { const d = s.querySelector('#dp-dest').value; s.remove(); if (modo === 'junto') apagarJunto(); else passar(d); };
}
// ---- Menu › Contas / Cartões / Crédito em app: lista por pessoa, adicionar e ordenar
function resumoGrupo(g) {
  const L = ativas().filter(c => grupoDe(c) === g && (V.quem === 'all' || c.dono === V.quem));
  if (g === 'credito') { const M = donosMCabertos(), ab = L.reduce((a, c) => a + blocoCartao(c).tot, 0) + M.reduce((a, d) => a + mcDados(d).usado, 0), n = L.length + M.length; if (!n) return 'Nenhum ainda · toque para adicionar'; return n + ' · ' + brl0(ab) + ' a pagar'; }
  if (!L.length) return 'Nenhum ainda · toque para adicionar';
  if (g === 'conta') { const tot = L.filter(c => !c.foraTotal && c.tipo !== 'invest').reduce((a, c) => a + (saldoConta(c) || 0), 0); return L.length + (L.length > 1 ? ' contas' : ' conta') + ' · ' + brl0(tot); }
  const ab = L.reduce((a, c) => a + blocoCartao(c).tot, 0);
  return L.length + (g === 'cartao' ? (L.length > 1 ? ' cartões' : ' cartão') : '') + ' · ' + brl0(ab) + ' a pagar';
}
function secGrupo(g) {
  const arq = g === 'arquivadas';
  if (g === 'conta' && !V.ordenar) return secContasMes();
  if (g === 'cartao' && !V.ordenar) return secCartoesMes();
  if (g === 'credito' && !V.ordenar) return secCreditoMes();
  const L = ordemContas(S.contas.filter(c => arq ? c.arquivada : ativa(c) && grupoDe(c) === g && !(c.tipo === 'invest' && c.daConta && conta(c.daConta))));
  const donos = [...S.pessoas.map(p => p.id), 'casa'].filter(d => L.some(c => c.dono === d));
  const linha = c => V.ordenar && !arq ? `<div class="it"><span style="width:40px">${logoMini(c, 32)}</span><div class="mid"><div class="t">${esc(c.nome)}</div></div><button class="iconbtn" data-ord="${c.id}|-1" aria-label="Subir">${ti('chevron-up', 18)}</button><button class="iconbtn" data-ord="${c.id}|1" aria-label="Descer">${ti('chevron-down', 18)}</button></div>`
    : itemConta(c) + (g === 'conta' && !arq ? cofrinhosDe(c).map(x => itemConta(x, true)).join('') : '');
  // total no topo: saldo e guardado (contas) ou a pagar e próximo vencimento (cartões e crédito)
  let topo = '';
  if (!arq && L.length && !V.ordenar) {
    const vis = L.filter(c => V.quem === 'all' || c.dono === V.quem);
    if (g === 'conta') { const sd = vis.filter(c => !c.foraTotal && c.tipo !== 'invest').reduce((a, c) => a + (saldoConta(c) || 0), 0), gu = S.contas.filter(c => ativa(c) && c.tipo === 'invest' && (V.quem === 'all' || c.dono === V.quem)).reduce((a, c) => a + (saldoConta(c) || 0), 0);
      topo = `<div class="hero" style="padding:14px 16px;margin-bottom:12px"><div class="row between"><div><div class="lbl">Saldo nas contas</div><b style="font-size:20px">${esc(brl(sd))}</b></div>${gu > 0.004 ? `<div style="text-align:right"><div class="lbl">Guardado</div><b style="font-size:20px">${esc(brl(gu))}</b></div>` : ''}</div></div>`; { const n = semConferir().length; topo += `<button class="btn full" data-conferir style="margin:0 0 12px">${ti('scale', 16)} Conferir saldos${n ? ` <span class="tag amb" style="margin-left:4px">${n} para conferir</span>` : ''}</button>`; } const X = extratosAtrasados(); if (X.length) topo += `<div class="card avisos" style="margin-bottom:12px"><div class="avl" data-atrasados><span class="avi" style="background:var(--ambbg);color:var(--amb)">${ti('file-upload', 17)}</span><span class="tx">${X.length === 1 ? `${esc(X[0].c.nome)} (${esc(pnome(X[0].c.dono))}) sem extrato há ${P.diffDias(today(), X[0].u)} dias` : `${X.length} contas sem extrato há mais de 15 dias`}</span><b class="ac">Ver</b></div></div>`; }
    else { const B = vis.map(blocoCartao), M = g === 'credito' ? donosMCabertos().map(mcDados) : [], tot = B.reduce((a, b) => a + b.tot, 0) + M.reduce((a, D) => a + D.usado, 0), px = B.map(b => b.prox && b.prox.venc).concat(M.map(D => D.prox)).filter(Boolean).sort()[0];
      topo = `<div class="hero" style="padding:14px 16px;margin-bottom:12px"><div class="row between"><div><div class="lbl">A pagar${g === 'cartao' ? ' nos cartões' : ''}</div><b style="font-size:20px">${esc(brl(tot))}</b></div>${px ? `<div style="text-align:right"><div class="lbl">Próximo vencimento</div><b style="font-size:20px">${esc(dshort(px))}</b></div>` : ''}</div></div>`; }
  }
  // contas do mesmo banco ficam juntas (a ordem manual continua valendo entre bancos)
  const agrupaBanco = X => { if (V.ordenar) return X; const ch = c => { const b = bancoDe(c); return b ? b[1] : P.norm(c.banco || c.nome || ''); }, ordem = []; X.forEach(c => { const k = ch(c); if (!ordem.includes(k)) ordem.push(k); }); return X.slice().sort((a, b) => ordem.indexOf(ch(a)) - ordem.indexOf(ch(b))); };
  const blocosL0 = g === 'conta' ? [...donos.map(d => [pnome(d), L.filter(c => c.dono === d && c.tipo !== 'beneficio')]), ['Benefícios', L.filter(c => c.tipo === 'beneficio')]].filter(([, X]) => X.length) : donos.map(d => [pnome(d), L.filter(c => c.dono === d)]);
  const blocosL = blocosL0.map(([n, X]) => [n, agrupaBanco(X)]);
  return `${arq ? '<p class="small muted" style="margin:-6px 2px 10px">Não aparecem nas telas nem nas somas. Os lançamentos continuam no histórico. Toque para voltar.</p>' : `<div class="row" style="gap:8px;margin:-4px 0 12px"><button class="btn pri" id="g-add" style="flex:1">${ti('plus', 16)} Adicionar ${esc(GRUPOS[g].um)}</button>${L.length ? `<button class="btn" id="g-lanc">${ti('plus', 16)} Lançar</button>` : ''}${L.length > 1 ? `<button class="btn" id="g-ord">${ti(V.ordenar ? 'check' : 'arrows-sort', 16)} ${V.ordenar ? 'Pronto' : 'Ordenar'}</button>` : ''}</div>`}
  ${topo}
  ${g === 'credito' && !arq && !V.ordenar ? listaCredito(L) : L.length ? blocosL.map(([nm, X]) => `<div class="dayh">${esc(nm)}</div><div class="card" style="padding:4px 14px"><div class="list">${X.map(linha).join('')}</div></div>`).join('')
    : `<div class="card empty"><div class="e">${ti(GRUPOS[g].ic, 40)}</div>${g === 'conta' ? 'Cadastre a primeira conta: banco, benefício ou cofrinho.' : g === 'cartao' ? 'Cadastre os cartões de crédito do banco.' : 'Shopee, BônusCred, Riachuelo, crediário de loja…'}</div>`}`;
}
// ---- V68.5 · Menu › Contas: o mês de cada conta (saldo inicial, entradas, transferências, saídas e saldo), como no extrato do banco.
// Conta sem movimento no mês fica numa linha só. Tocar abre o detalhe; editar só pelo lápis do detalhe.
function contaAvisos(c) {
  const A = [], dsx = difSaldo(c), ue = ultimoExtrato(c), d = ue ? P.diffDias(today(), ue) : 0;
  if (dsx) A.push(`<div class="cav red" data-difsaldo="${c.id}"><span>Saldo não bate com o extrato de ${esc(dshort(dsx.h.data))}: diferença de ${esc(brl(Math.abs(dsx.dif)))}</span><b>Resolver</b></div>`);
  else if (ue && d > 15) A.push(`<div class="cav amb" data-tab="importar"><span>Último extrato há ${d} dias</span><b>Importar</b></div>`);
  return A.join('');
}
function contaStatus(c) {
  if (fechadaAte(c) && !difSaldo(c)) return `<span style="color:var(--grn)">${ti('lock', 12, 'style="vertical-align:-1px"')} fechada até ${esc(dshort(c.fechadoAte))}</span>`;
  const cf = conferido(c), dc = cf && cf.data ? P.diffDias(today(), cf.data) : 999;
  return !cf ? '' : cf.dif ? '<span style="color:var(--red)">não bate com o banco</span>' : dc <= 7 ? 'conferido ' + esc(dshort(cf.data)) : `<span style="color:var(--amb)">${dc >= 999 ? 'sem conferir' : 'sem conferir há ' + dc + ' dias'}</span>`;
}
function linhasMov(m, mk) {
  const nm = MES[+mk.slice(5) - 1].toLowerCase(), L = (r, v, cls, sn) => `<div class="cmr"><span>${r}</span><span class="${cls || ''}">${sn || ''}${esc(brl(Math.abs(v)))}</span></div>`;
  return (m.ini == null ? `<div class="cmr"><span>Saldo no início do mês</span><span style="color:var(--amb)">não informado</span></div>` : L('Saldo no início do mês', m.ini, m.ini < 0 ? 'neg' : '', m.ini < 0 ? '− ' : ''))
    + L('Entradas', m.rec, 'pos', '+ ') + L('Transferências recebidas', m.tc, 'blu', '+ ') + L('Transferências enviadas', m.td, 'blu', '− ') + L('Saídas', m.desp, 'neg', '− ')
    + (Math.abs(m.aj) > 0.004 ? L('Outros (estornos, devoluções)', m.aj, '', m.aj < 0 ? '− ' : '+ ') : '');
}
const mexeuNoMes = m => m && [m.rec, m.tc, m.td, m.desp, m.aj].some(v => Math.abs(v || 0) > 0.004);
function cardContaMes(x, mk) {
  const c = x.c, m = x.m, hoje = mk === mkey(today()), nm = MES[+mk.slice(5) - 1].toLowerCase();
  const cof = cofrinhosDe(c).filter(ativa).map(k => `<div class="cguard" data-contapg="${k.id}">${ti(k.capital ? 'coins' : 'pig-money', 16)}<span>Guardado aqui: ${esc(k.nome)}</span><b>${esc(brl(saldoConta(k) || 0))}</b></div>`).join('');
  const pai = c.daConta && conta(c.daConta);
  const sub = [esc(nomeCategoria(c)), c.tipo === 'beneficio' ? esc(pnome(c.dono)) : '', pai ? 'agrupada em ' + esc(pai.nome) : '', contaStatus(c)].filter(Boolean).join(' · ');
  return `<div class="card ccm" data-contapg="${c.id}"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1;min-width:0"><div class="t">${esc(c.nome)}</div><div class="s">${sub}</div></div>
    <button class="iconbtn" data-clanc="${c.id}" aria-label="Lançar em ${esc(c.nome)}">${ti('plus', 18)}</button><button class="iconbtn" data-cext="${c.id}" aria-label="Extrato de ${esc(c.nome)}">${ti('list', 18)}</button></div>
    <div style="margin-top:10px">${linhasMov(m, mk)}</div>${cof}${contaAvisos(c)}
    <div class="cfim"><b>${hoje ? 'Saldo hoje' : 'Saldo no fim de ' + nm}</b><b class="${x.s != null && x.s < 0 ? 'neg' : ''}" style="font-size:17px">${x.s == null ? '—' : (x.s < 0 ? '− ' : '') + esc(brl(Math.abs(x.s)))}</b></div></div>`;
}
function linhaContaCurta(x, mk) {
  const c = x.c, nm = MES[+mk.slice(5) - 1].toLowerCase();
  const cof = cofrinhosDe(c).filter(ativa).map(k => k.nome + ' ' + brl(saldoConta(k) || 0));
  const pai = c.daConta && conta(c.daConta);
  const sub = [nomeCategoria(c), c.tipo === 'beneficio' ? pnome(c.dono) : '', pai ? 'agrupada em ' + pai.nome : '', x.semExtrato ? 'sem dados em ' + nm : 'sem movimento em ' + nm, cof.length ? 'guardado: ' + cof.join(', ') : ''].filter(Boolean).map(esc).join(' · ');
  return `<div class="it" data-contapg="${c.id}">${logoBanco(c, 34)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s" style="white-space:normal">${sub}${contaStatus(c) ? ' · ' + contaStatus(c) : ''}</div></div>${x.s != null ? `<div class="val small ${x.s < 0 ? 'neg' : ''}">${esc(brl(x.s))}</div>` : '<span class="tag amb">informar</span>'}</div>${contaAvisos(c)}`;
}
function secContasMes() {
  const mk = V.mes, hoje = mk === mkey(today()), nm = MES[+mk.slice(5) - 1].toLowerCase();
  const X = contasDoMes(mk).filter(x => x.c.tipo !== 'invest' && !(x.c.oculta));
  const tot = X.filter(x => x.s != null && !x.c.foraTotal).reduce((a, x) => a + x.s, 0), temTot = X.some(x => x.s != null && !x.c.foraTotal);
  const A = X.filter(x => x.m && x.m.ini != null && !x.c.foraTotal), ini = A.reduce((a, x) => a + x.m.ini, 0);
  const pv = hoje ? previsao(mk) : null;
  const gu = S.contas.filter(c => ativa(c) && c.tipo === 'invest' && (V.quem === 'all' || c.dono === V.quem)).reduce((a, c) => a + (hoje ? saldoConta(c) || 0 : saldoEm(c, ultDiaMes(mk)) || 0), 0);
  const nConf = semConferir().length;
  const quad = (r, v, cor) => `<div><span>${r}</span><b ${cor ? `style="color:${cor}"` : ''}>${v}</b></div>`;
  const topo = `<div class="hero cmhero"><div class="lbl">${hoje ? 'Saldo nas contas hoje' : 'Saldo nas contas no fim de ' + nm}</div><div class="big" style="font-size:28px">${temTot ? (tot < 0 ? '− ' : '') + brlC(Math.abs(tot)) : '—'}</div>
    <div class="cmq">${A.length ? quad('Início do mês', esc(brl(ini))) : ''}${pv && pv.contas != null ? quad('Previsto no fim', esc(brl(pv.contas))) : ''}${gu > 0.004 ? quad('Guardado', esc(brl(gu)), 'var(--hero2)') : ''}</div></div>`;
  const blocos = [...S.pessoas.map(p => [pnome(p.id), X.filter(x => x.c.dono === p.id && x.c.tipo === 'conta')]), ['Casa', X.filter(x => x.c.dono === 'casa' && x.c.tipo === 'conta')], ['Benefícios', X.filter(x => x.c.tipo === 'beneficio')]].filter(([, L]) => L.length);
  const agrupa = L => { const fora = L.filter(x => !(x.c.daConta && L.some(y => y.c.id === x.c.daConta))), out = []; for (const x of fora) { out.push(x); for (const y of L) if (y.c.daConta === x.c.id) out.push(y); } return out; };
  const bloco = ([nmB, L0]) => { const L = agrupa(L0), cheias = L.filter(x => mexeuNoMes(x.m) || difSaldo(x.c)), curtas = L.filter(x => !cheias.includes(x));
    return `<div class="dayh">${esc(nmB)}</div>${cheias.map(x => cardContaMes(x, mk)).join('')}${curtas.length ? `<div class="card" style="padding:4px 14px"><div class="list">${curtas.map(x => linhaContaCurta(x, mk)).join('')}</div></div>` : ''}`; };
  return `<div class="row" style="gap:8px;margin:-4px 0 12px"><button class="btn pri" id="g-add" style="flex:1">${ti('plus', 16)} Nova conta</button><button class="btn" data-conferir>${ti('scale', 16)} Conferir${nConf ? ` <span class="tag amb">${nConf}</span>` : ''}</button>${X.length > 1 ? `<button class="btn" id="g-ord" aria-label="Ordenar">${ti('arrows-sort', 16)}</button>` : ''}</div>
  ${navMes()}${topo}
  ${X.length ? blocos.map(bloco).join('') : `<div class="card empty"><div class="e">${ti('building-bank', 40)}</div>Cadastre a primeira conta: banco, benefício ou cofrinho.</div>`}`;
}
// ---- V68.8 · Menu › Cartões: limite, em aberto e disponível; fatura do mês com selo; conta que paga; tela própria do cartão
const BANDEIRAS = [['mastercard', 'Mastercard'], ['visa', 'Visa'], ['elo', 'Elo'], ['amex', 'American Express'], ['hipercard', 'Hipercard'], ['outra', 'Outra']];
const bandeiraNome = k => (BANDEIRAS.find(x => x[0] === k) || [, ''])[1];
function bandeiraMini(c) { if (!c.bandeira && !c.final) return ''; return `<span class="bdm">${c.bandeira ? `<i class="bd-${esc(c.bandeira)}"></i>${esc(bandeiraNome(c.bandeira))}` : ''}${c.final ? ` final ${esc(c.final)}` : ''}</span>`; }
const ROT_FAT = { paga: ['Paga', 'grn'], parcial: ['Parte paga', 'amb'], atrasada: ['Atrasada', 'red'], aberta: ['Em aberto', 'blu'] };
const seloFat = f => { const [t, k] = f.atrasoPago ? ['Paga com atraso', 'red'] : ROT_FAT[f.st] || ['', '']; return `<span class="selo ${k}">${t}</span>`; };
function dadosCartao(c, mk) {
  const A = abertoCartao(c), us = usoLimite(c, A), lim = c.limite || 0, F = resumoFaturas(c), f = F.find(x => x.mk === mk) || null;
  return { A, us, lim, disp: r2(lim - us), pc: lim ? Math.round(us / lim * 100) : 0, f, F, pag: c.pagaPor && conta(c.pagaPor), loja: c.tipo === 'loja' };
}
function quadroLimite(d) {
  const cor = d.pc >= 100 ? 'cheio' : d.pc >= 80 ? 'alto' : '';
  return `<div class="ctri"><div><span>Limite</span><b>${d.lim ? esc(brl(d.lim)) : '—'}</b></div><div style="text-align:center"><span>${d.loja ? 'Usado' : 'Em aberto'}</span><b>${esc(brl(d.loja ? d.us : d.A.total))}</b></div><div style="text-align:right"><span>Disponível</span><b class="${d.lim && d.disp < 0 ? 'neg' : 'pos'}">${d.lim ? (d.disp < 0 ? '− ' : '') + esc(brl(Math.abs(d.disp))) : '—'}</b></div></div>
    ${d.lim ? `<div class="limbar ${cor}" style="margin:8px 0 4px"><i style="width:${Math.min(100, d.pc)}%"></i></div><div class="row between tiny"><span>${d.pc}% usado</span><span>${d.pag ? 'pago pela conta ' + esc(d.pag.nome) : ''}</span></div>` : `<div class="tiny" style="margin-top:6px">Sem limite anotado${d.pag ? ' · pago pela conta ' + esc(d.pag.nome) : ''}</div>`}`;
}
function linhaFatura(c, d, mk) {
  const nm = MES[+mk.slice(5) - 1].toLowerCase(), f = d.f;
  if (!f) return `<div class="cfat"><div><div class="tiny">Fatura de ${nm}</div><b>R$ 0,00</b></div><span class="selo">Sem compras</span></div>`;
  const pago = r2(f.total - f.falta);
  return `<div class="cfat"><div><div class="tiny">Fatura de ${nm}${f.venc ? ' · vence ' + esc(dshort(f.venc)) : ''}</div><b>${esc(brl(f.total))}</b>${f.st === 'parcial' ? `<div class="tiny">pago ${esc(brl(pago))} · falta <b>${esc(brl(f.falta))}</b></div>` : ''}</div>${seloFat(f)}</div>`;
}
// v69.4: no crédito a conta que paga pode mudar: vale a do último pagamento
function ultPagConta(c) { const u = live().filter(t => t.cartao === c.id && t.valor < 0 && CONTA_TR.includes((conta(t.conta) || {}).tipo)).sort((a, b) => b.data.localeCompare(a.data))[0]; return u ? conta(u.conta) : null; }
function avisosCartao(c, d, naTela) {
  const A = [];
  if (d.lim && d.disp < -0.004) A.push(`<div class="cav red" ${naTela ? (c.tipo === 'loja' ? 'data-cr4="limite"' : 'data-ck4="limite"') : `data-contapg="${c.id}"`}><span>Passou ${esc(brl(-d.disp))} do limite</span><b>Ver</b></div>`);
  if (!d.pag && !(c.tipo === 'loja' && ultPagConta(c))) A.push(`<div class="cav amb" data-editconta="${c.id}"><span>Conta que paga: a definir</span><b>Escolher</b></div>`);
  return A.join('');
}
function cardCartaoMes(c, mk) {
  const d = dadosCartao(c, mk);
  return `<div class="card ccm" data-contapg="${c.id}"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1;min-width:0"><div class="t">${esc(c.nome)} <span class="muted" style="font-weight:500;font-size:13px">${esc(pnome(c.dono))}</span></div><div class="s">${bandeiraMini(c) || 'cartão de crédito'}</div></div>
    <button class="iconbtn" data-clanc="${c.id}" aria-label="Compra no ${esc(c.nome)}">${ti('plus', 18)}</button><button class="iconbtn" data-cext="${c.id}" aria-label="Extrato do ${esc(c.nome)}">${ti('list', 18)}</button></div>
    ${quadroLimite(d)}
    <div class="row" style="gap:8px;margin-top:10px"><div class="mini2" style="flex:1"><div class="k">Fecha</div><div class="v" style="font-size:14px">${c.fech ? 'dia ' + c.fech : '—'}</div></div><div class="mini2" style="flex:1"><div class="k">Vence</div><div class="v" style="font-size:14px">${c.venc ? 'dia ' + c.venc : '—'}</div></div></div>
    ${linhaFatura(c, d, mk)}${avisosCartao(c, d)}</div>`;
}
function secCartoesMes() {
  const mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), hoje = today();
  const L = ordemContas(ativas().filter(c => c.tipo === 'cartao' && !c.oculta && (V.quem === 'all' || c.dono === V.quem)));
  const D = L.map(c => [c, dadosCartao(c, mk)]), tot = D.reduce((a, [, d]) => a + (d.f ? d.f.total : 0), 0), falta = D.reduce((a, [, d]) => a + (d.f ? d.f.falta : 0), 0);
  const prox = D.flatMap(([, d]) => d.F.filter(f => f.st !== 'paga' && f.venc && f.venc >= hoje).map(f => f.venc)).sort()[0];
  const quad = (r, v, cor) => `<div><span>${r}</span><b ${cor ? `style="color:${cor}"` : ''}>${v}</b></div>`;
  const topo = `<div class="hero cmhero"><div class="lbl">Faturas de ${nm}</div><div class="big" style="font-size:28px">${brlC(tot)}</div><div class="cmq">${quad('Já pago', esc(brl(r2(tot - falta))), 'var(--hero2)')}${quad('Falta', esc(brl(falta)))}${prox ? quad('Próx. venc.', esc(dshort(prox))) : ''}</div></div>`;
  const donos = [...S.pessoas.map(p => p.id), 'casa'].filter(dn => L.some(c => c.dono === dn));
  return `<div class="row" style="gap:8px;margin:-4px 0 12px"><button class="btn pri" id="g-add" style="flex:1">${ti('plus', 16)} Novo cartão</button>${L.length ? `<button class="btn" id="g-lanc">${ti('plus', 16)} Compra</button>` : ''}${L.length > 1 ? `<button class="btn" id="g-ord" aria-label="Ordenar">${ti('arrows-sort', 16)}</button>` : ''}</div>
  ${navMes()}${L.length ? topo + donos.map(dn => `<div class="dayh">${esc(pnome(dn))}</div>${L.filter(c => c.dono === dn).map(c => cardCartaoMes(c, mk)).join('')}`).join('') : `<div class="card empty"><div class="e">${ti('credit-card', 40)}</div>Cadastre os cartões de crédito do banco.</div>`}`;
}
function telaCartao(c) {
  if (!c) return '<div class="card empty">Cartão não encontrado.</div>';
  const mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), d = dadosCartao(c, mk);
  const at = (k, ic, t) => `<button class="cat4" data-ck4="${k}">${ti(ic, 20)}<span>${t}</span></button>`;
  const compras = itensFatura(c, mk).sort((a, b) => b.data.localeCompare(a.data));
  const anos = [...new Set(d.F.map(f => f.mk.slice(0, 4)))].sort().reverse(), ano = V.cAno && anos.includes(V.cAno) ? V.cAno : anos[0];
  return `${navMes(false)}
  <div class="card" style="padding:16px"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1"><div class="t" style="font-weight:600">${esc(pnome(c.dono))}${c.final ? ' · final ' + esc(c.final) : ''}</div><div class="s">${bandeiraMini(c) || 'cartão de crédito'}${c.fech ? ' · fecha dia ' + c.fech : ''}${c.venc ? ' · vence dia ' + c.venc : ''}</div></div></div>
    ${quadroLimite(d)}${linhaFatura(c, d, mk)}</div>
  ${avisosCartao(c, d, true)}
  <div class="cat4s c5">${at('extrato', 'list', 'Extrato')}${at('pagar', 'credit-card-pay', 'Pagar')}${at('ligar', 'link', 'Ligar pagam.')}${at('limite', 'chart-donut-3', 'Limite')}${at('antec', 'bolt', 'Antecipar')}</div>
  ${d.A.parcelas.length ? `<div class="card" style="padding:12px 14px 6px"><b>Parcelas que vêm</b>${d.A.parcelas.slice(0, 6).map(g => `<div class="cmr" style="padding:8px 0;border-top:1px solid var(--line)"><span><span style="color:var(--tx);font-weight:500">${esc(g.nome)}</span><br><span class="tiny">${g.prox ? g.prox + ' de ' + g.de : ''}${g.proxVenc ? ' · próxima ' + esc(dshort(g.proxVenc)) : ''} · faltam ${g.faltam}</span></span><span style="text-align:right"><b>${esc(brl(g.valor))}</b><br><button class="linkbtn" data-antec="${esc(g.compra || 'u:' + g.maxT.id)}" style="font-size:12px">antecipar</button></span></div>`).join('')}
    <div class="tiny" style="padding:8px 0">Próximos meses: ${Object.entries(d.A.porMes).filter(([m]) => m > mkey(today())).sort().slice(0, 4).map(([m, v]) => MESC[+m.slice(5) - 1] + ' ' + brl(v)).join(' · ') || '—'}</div></div>` : ''}
  <div class="card" style="padding:12px 14px 6px"><div class="row between"><b>Compras de ${nm}</b><button class="linkbtn" data-ck4="extrato">Ver extrato</button></div>
    ${compras.length ? compras.slice(0, 8).map(t => itemTx(t)).join('') + (compras.length > 8 ? `<div class="tiny" style="padding:8px 0">e mais ${compras.length - 8} no extrato</div>` : '') : `<p class="small muted" style="margin:6px 0 10px">Nenhuma compra na fatura de ${nm}.</p>`}</div>
  ${anos.length ? `<div class="card" style="padding:12px 14px 6px"><div class="row between"><b>Faturas de ${ano}</b><div class="row" style="gap:6px">${anos.map(a => `<button class="chip ${a === ano ? 'on' : ''}" data-cano="${a}">${a}</button>`).join('')}</div></div>
    ${(j => j > 0.004 ? `<div class="tiny" style="padding:2px 0 6px">Juros e multa em ${ano}: <b style="color:var(--red)">${esc(brl(j))}</b></div>` : '')(r2(d.F.filter(f => f.mk.slice(0, 4) === ano).reduce((a, f) => a + f.jur, 0)))}
    ${d.F.filter(f => f.mk.slice(0, 4) === ano).map(f => `<button class="cfl" data-cfmk="${f.mk}"><span>${MES[+f.mk.slice(5) - 1]}</span><b>${esc(brl(f.total))}</b>${seloFat(f)}${ti('chevron-right', 16)}</button>`).join('')}
    <button class="linkbtn" data-ck4="refaz" style="padding:10px 0 8px">Refazer a situação (paga ou em aberto)</button></div>` : ''}
  <p class="tiny" style="text-align:center">Limite, datas, bandeira e conta que paga: no lápis.</p>`;
}
document.addEventListener('click', e => {
  const ca = e.target.closest('[data-cano]'); if (ca) { V.cAno = ca.dataset.cano; render(); return; }
  const fm = e.target.closest('[data-cfmk]'); if (fm && /^cartao:/.test(V.maisSec || '')) { const c = conta(V.maisSec.slice(7)); if (c) faturaMesSheet(c, fm.dataset.cfmk); return; }
  const b = e.target.closest('[data-ck4]'); if (!b || !/^cartao:/.test(V.maisSec || '') || V.tab !== 'ajustes') return;
  const c = conta(V.maisSec.slice(7)); if (!c) return; const k = b.dataset.ck4;
  if (k === 'extrato') { limpaFiltros(); V.voltaPg = { tab: 'ajustes', sec: V.maisSec, nome: c.nome }; V.fConta = c.id; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); }
  else if (k === 'pagar') lancarPagamento(c, null);
  else if (k === 'ligar') ligarPagSheet(c);
  else if (k === 'limite') limiteSheet(c);
  else if (k === 'refaz') refazSituacaoSheet(c);
  else if (k === 'antec') { const G = abertoCartao(c).parcelas.filter(g => g.faltam > 0); if (!G.length) { toast('Nenhuma compra parcelada com parcelas para vir'); return; } if (G.length === 1) antecipaSheet(c, G[0]); else escolheAntecipar(c, G); }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-antec]'); if (!b || !/^cartao:/.test(V.maisSec || '')) return; e.stopPropagation(); const c = conta(V.maisSec.slice(7)), k = b.dataset.antec; const g = abertoCartao(c).parcelas.find(g => (g.compra || 'u:' + g.maxT.id) === k); if (g) antecipaSheet(c, g); });
// v68.9: antecipar as parcelas que faltam de uma compra: entram na fatura aberta agora; o desconto do banco reduz o valor delas
function escolheAntecipar(c, G) {
  const sh = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Antecipar qual compra?</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="escopos">${G.map((g, i) => `<button class="escopo" data-ag="${i}"><b>${esc(g.nome)}</b><span>${g.faltam} parcela(s) de ${esc(brl(g.valor))} · ${g.prox}/${g.de} em diante</span></button>`).join('')}</div>`);
  sh.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { sh.remove(); antecipaSheet(c, G[+b.dataset.ag]); });
}
function antecipaSheet(c, g) {
  const hoje = today(), alvo = vencDe(c, hoje) || hoje, mkA = mkey(alvo), nmA = MES[+mkA.slice(5) - 1].toLowerCase();
  const membros = g.compra ? live().filter(t => t.compra === g.compra) : [g.maxT];
  const reais = membros.filter(t => !pagaT(t) && t.venc && t.venc > alvo), tem = new Set(membros.map(t => parcDe(t).k)), novos = []; for (let k = g.max + 1; k <= g.de; k++) if (!tem.has(k)) novos.push(k);
  const N = (parcDe(g.maxT) || {}).n || g.de;
  const n = reais.length + novos.length, cheio = r2(reais.reduce((a, t) => a - t.valor, 0) + novos.length * g.valor);
  if (!n) { toast('As parcelas que faltam já estão na fatura de ' + nmA); return; }
  const sh = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Antecipar · ${esc(g.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">${esc(c.nome)} · ${esc(pnome(c.dono))}</p>
    <div class="card" style="padding:12px 14px;margin:0">
      <div class="cmr"><span>Parcelas que faltam</span><b>${n} (${[...reais.map(t => parcDe(t).k), ...novos].sort((a, b) => a - b).join(', ')} de ${N})</b></div>
      <div class="cmr"><span>Valor cheio</span><b>${esc(brl(cheio))}</b></div>
      <div class="cmr" style="align-items:center"><span>Desconto do banco</span><input class="f" id="an-desc" inputmode="decimal" placeholder="R$ 0,00" style="width:110px;margin:0;height:36px;text-align:right"></div>
      <div class="cmr" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><b>Entra na fatura de ${nmA}</b><b id="an-tot">${esc(brl(cheio))}</b></div></div>
    <button class="btn pri full" id="an-ok" style="margin-top:12px;padding:14px">${ti('bolt', 16)} Antecipar para ${nmA}</button>
    <p class="tiny" style="text-align:center;margin:8px 0 0">As parcelas ficam na fatura que vence em ${esc(dshort(alvo))}. O valor cheio fica guardado em cada parcela.</p>`);
  const q = x => sh.querySelector(x), dsc = () => Math.min(cheio, Math.abs(P.money(q('#an-desc').value || '0')) || 0);
  q('#an-desc').oninput = () => { q('#an-tot').textContent = brl(r2(cheio - dsc())); };
  q('#an-ok').onclick = () => {
    const d = dsc(), fat = cheio ? (cheio - d) / cheio : 1, ag = Date.now(), compra = g.compra || 'cp:' + uid(), base = g.maxT;
    if (!g.compra) { base.compra = compra; base.upd = ag; }
    for (const t of reais) { t.valorCheio = t.valorCheio || -t.valor; t.valor = -r2(-t.valor * fat); t.venc = alvo; t.antecipada = hoje; t.upd = ag; }
    for (const k of novos) S.tx.push({ id: 'm:' + uid(), conta: c.id, data: hoje, venc: alvo, desc: base.desc || base.nome, nome: base.nome || base.desc, parc: k + '/' + N, compra, valor: -r2(g.valor * fat), valorCheio: g.valor, tipo: base.tipo, cat: base.cat, sub: base.sub, manual: true, travado: true, antecipada: hoje, criado: ag, upd: ag });
    IDX = null; conciliaFaturas(); save(); sh.remove(); render(); toast(n + ' parcela(s) antecipada(s) para ' + nmA + (d > 0.004 ? ' · desconto de ' + brl(d) : ''));
  };
}
// ---- cadastro do cartão em linhas (mesmo estilo da conta)
function editarCartaoNovo(c, pre = {}) {
  HIST_ALVO = c && c.id ? ['contas', c.id] : null;
  const novo = !c;
  const b = c || { id: uid(), nome: '', dono: pre.dono || (V.quem !== 'all' && pessoa(V.quem) ? V.quem : S.eu), tipo: 'cartao', banco: '', chaves: [] };
  let logo = b.icone ? '' : b.logo || (bancoDe(b) || [])[4] || '', icone = b.icone, cor = b.cor, nomePreset = '', fechAuto = !!b.fechAuto;
  const libOrd = LOGOS.filter(l => (CATALOGO[l] && CATALOGO[l].cartao) || l === logo);
  const contasP = S.contas.filter(x => x.tipo === 'conta' && ativa(x));
  const passo = pre.passo ? `<div class="tiny" style="margin:-2px 0 10px">Passo ${pre.passo.i} de ${pre.passo.n} · ${esc(pre.passo.atual)}${pre.passo.prox ? ' · depois: ' + esc(pre.passo.prox) : ''}</div>` : '';
  const aj = (k, t) => `<div class="fajuda" id="fa-${k}" hidden>${t}</div>`, qb = k => `<button type="button" class="ajuda" data-fq="${k}" aria-label="Ajuda">?</button>`;
  const bancoRow = () => logo || icone ? `${icone ? `<img src="${esc(icone)}" alt="" class="fl-logo">` : `<img src="logo-${logo}.png?v=55" alt="" class="fl-logo">`}<b style="flex:1">${esc(icone ? 'Foto própria' : LOGO_NOME[logo] || logo)}</b><span class="linkbtn">trocar</span>` : `<span class="fl-ic">${ti('building-bank', 18)}</span><span style="flex:1">Escolher banco</span>${ti('chevron-right', 16)}`;
  const vMoney = v => v ? String(v.toFixed(2)).replace('.', ',') : '';
  const s = sheet(`<div class="row" style="gap:10px;margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button><h2 style="margin:0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${novo ? 'Novo cartão' : esc(b.nome)}</h2><button class="btn pri sm" id="cc-ok" style="border-radius:99px;padding:8px 18px">Salvar</button></div>
  ${passo}
  ${!novo && b.arquivada ? `<div class="banner amb" style="margin:0 0 10px">${ti('archive', 18)} <span>Arquivado: não aparece nas telas. O histórico continua guardado.</span></div>` : ''}
  <div class="fcard">
    <button type="button" class="fl" id="cc-banco">${bancoRow()}</button>
    <div id="cc-libw" hidden><div class="logolib" style="padding:6px 0 10px">${libOrd.map(l => `<button type="button" data-logo="${l}" class="${l === logo && !icone ? 'on' : ''}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l])}</span></button>`).join('')}<button type="button" id="cc-ico" class="${icone ? 'on' : ''}"><span class="up">${ti('photo-plus', 20)}</span><span>Outra foto</span></button></div></div>
    <input type="file" accept="image/*" id="cc-ico-in" class="hide">
    <label class="fl"><span class="fl-ic">${ti('pencil', 18)}</span><span style="flex:1">Nome</span><input id="cc-nome" class="fl-in" value="${esc(b.nome)}" placeholder="ex.: Cartão Nubank" autocomplete="off"></label>
    <div class="fl"><span class="fl-ic">${ti('credit-card', 18)}</span><span style="flex:1">Bandeira e final</span><select id="cc-band" class="fl-sel" style="max-width:120px"><option value="">—</option>${BANDEIRAS.map(([k, n]) => `<option value="${k}" ${k === b.bandeira ? 'selected' : ''}>${n}</option>`).join('')}</select><input id="cc-final" class="fl-in fl-box" inputmode="numeric" maxlength="4" style="width:58px" value="${esc(b.final || '')}" placeholder="0000"></div>
    <div class="fl"><span class="fl-ic">${ti('user', 18)}</span><span style="flex:1">De quem</span><div class="seg mini" style="width:auto">${[...S.pessoas.map(p => [p.id, p.nome.split(' ')[0]]), ['casa', 'Casa']].map(([k, n]) => `<button type="button" data-dn="${k}" class="${k === b.dono ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
    <label class="fl"><span class="fl-ic">${ti('scale', 18)}</span><span style="flex:1">Limite</span><input id="cc-lim" class="fl-in" inputmode="decimal" style="width:120px" value="${vMoney(b.limite)}" placeholder="R$ 0,00"></label>
    ${novo ? `<div class="fl"><span class="fl-ic">${ti('file-invoice', 18)}</span><span style="flex:1">Fatura atual<br><span class="tiny">o que já está na fatura aberta</span></span><input id="cc-fatini" class="fl-in" inputmode="decimal" style="width:110px" placeholder="R$ 0,00">${qb('fatini')}</div>
    ${aj('fatini', 'Se você está começando agora, informe o valor que já está na fatura aberta no app do banco. O app cria um lançamento “Saldo anterior da fatura” nela, para o limite e o total baterem desde o primeiro dia. Não precisa se você vai importar a fatura.')}` : ''}
    <div class="fl"><span class="fl-ic">${ti('calendar-event', 18)}</span><span style="flex:1">Fecha dia<br><span class="tiny" id="cc-fdica"></span></span><input id="cc-fech" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.fech || ''}" placeholder="—">${qb('fech')}</div>
    ${aj('fech', 'Dia em que a fatura fecha. Compras depois desse dia vão para a fatura do mês seguinte. O dia de fechamento é o “melhor dia de compra”.')}
    <label class="fl"><span class="fl-ic">${ti('calendar', 18)}</span><span style="flex:1">Vence dia</span><input id="cc-venc" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.venc || ''}" placeholder="—"></label>
    <div class="fl"><span class="fl-ic">${ti('building-bank', 18)}</span><span style="flex:1">Conta que paga</span><select id="cc-pagapor" class="fl-sel"><option value="">Definir depois</option>${contasP.map(x => `<option value="${x.id}" ${x.id === b.pagaPor ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>${qb('pag')}</div>
    ${aj('pag', 'O pagamento da fatura nessa conta não conta como despesa (as compras do cartão já contam). Pode deixar para definir depois: o app avisa no cartão.')}
  </div>
  <div id="cc-preset"></div>
  <details class="fcard" id="cc-maisc" ${!novo && ((b.pagChaves || []).length || b.cor) ? 'open' : ''}><summary class="fl" style="font-weight:600;color:var(--acc2)"><span style="flex:1">Mais opções</span>${ti('chevron-down', 16)}</summary>
    <div class="fl"><span style="flex:1">Pagamento no extrato</span><input id="cc-pagch" class="fl-in" style="width:150px" value="${esc((b.pagChaves || []).join(', '))}" placeholder="ex.: NU PAGAMENTOS">${qb('pagch')}</div>
    ${aj('pagch', 'Como o pagamento da fatura aparece no extrato da conta (nome de quem recebe o Pix ou o boleto). Vale para qualquer banco de onde vocês pagarem. Separe por vírgula.')}
    <div class="fl"><span style="flex:1">Cor na tela</span><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:210px">${CORES_BANCO.map(k => `<button type="button" data-ccor="${k}" aria-label="Cor" style="width:22px;height:22px;border-radius:50%;border:0;background:${k};cursor:pointer;${(cor || '') === k ? 'outline:2px solid var(--tx);outline-offset:2px' : ''}"></button>`).join('')}</div></div>
  </details>
  ${novo ? '' : `<button class="btn full" id="cc-arq" style="margin-top:12px">${ti(b.arquivada ? 'archive-off' : 'archive', 16)} ${b.arquivada ? 'Voltar para as telas' : 'Arquivar'}</button>`}
  <div class="grid2" style="margin-top:10px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="cc-del">Excluir</button>'}<button class="btn pri" id="cc-ok2">Salvar</button></div>`);
  s.classList.add('fsheet');
  const q = x => s.querySelector(x);
  s.querySelectorAll('[data-fq]').forEach(x => x.onclick = e => { e.preventDefault(); const a = q('#fa-' + x.dataset.fq); if (a) a.hidden = !a.hidden; });
  const dica = () => { const nu = ehNubank({ nome: q('#cc-nome').value, banco: LOGO_NOME[logo] || b.banco }), ve = parseInt(q('#cc-venc').value);
    if (nu && ve >= 1 && ve <= 31 && (fechAuto || !q('#cc-fech').value.trim())) { q('#cc-fech').value = fechNubank(ve); fechAuto = true; }
    q('#cc-fdica').textContent = nu ? 'Nubank: 7 dias antes do vencimento' + (fechAuto ? ' · auto' : '') : ''; };
  q('#cc-venc').oninput = dica; q('#cc-nome').addEventListener('input', dica); q('#cc-fech').oninput = () => { fechAuto = false; dica(); };
  const preenche = fez => { q('#cc-preset').innerHTML = fez.length ? `<div class="preencheu" style="margin-top:10px">${ti('sparkles', 15)} <span><b>O app já preencheu:</b> ${esc(fez.join(', '))}.</span></div>` : ''; };
  const pintaBanco = () => { q('#cc-banco').innerHTML = bancoRow(); s.querySelectorAll('[data-logo]').forEach(x => x.classList.toggle('on', !icone && x.dataset.logo === logo)); q('#cc-ico').classList.toggle('on', !!icone); };
  q('#cc-banco').onclick = () => { q('#cc-libw').hidden = !q('#cc-libw').hidden; };
  s.querySelectorAll('[data-logo]').forEach(x => x.onclick = () => {
    logo = x.dataset.logo; icone = undefined; const P0 = (CATALOGO[logo] || {}).cartao || {}, nm = q('#cc-nome'), nn = P0.nome || LOGO_NOME[logo], fez = ['logo' + (cor ? '' : ' e cor') + ' do ' + LOGO_NOME[logo], 'nome'];
    if (!nm.value.trim() || nm.value === nomePreset) { nm.value = nn; nomePreset = nn; }
    if (P0.venc && !q('#cc-venc').value) { q('#cc-venc').value = P0.venc; q('#cc-fech').value = P0.fech || ''; fez.push('vencimento dia ' + P0.venc); }
    if (P0.fechNu) fez.push('fechamento 7 dias antes do vencimento');
    if (P0.pagChaves) { const at = q('#cc-pagch').value.split(',').map(z => z.trim()).filter(Boolean); q('#cc-pagch').value = [...new Set([...at, ...P0.pagChaves])].join(', '); fez.push('como o pagamento aparece no extrato'); }
    q('#cc-libw').hidden = true; pintaBanco(); dica(); preenche(fez); });
  q('#cc-ico').onclick = () => q('#cc-ico-in').click();
  q('#cc-ico-in').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => {
    const S2 = 128, cv = document.createElement('canvas'); cv.width = cv.height = S2; const g = cv.getContext('2d'); const k = Math.max(S2 / img.width, S2 / img.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(img, (S2 - img.width * k) / 2, (S2 - img.height * k) / 2, img.width * k, img.height * k); icone = cv.toDataURL('image/png'); if (icone.length > 30000) icone = cv.toDataURL('image/jpeg', .88); URL.revokeObjectURL(img.src); q('#cc-libw').hidden = true; pintaBanco(); };
    img.src = URL.createObjectURL(f); };
  if (novo && pre.logo) { const lb = s.querySelector(`[data-logo="${pre.logo}"]`); if (lb) lb.click(); }
  if (novo && !logo && !icone) q('#cc-libw').hidden = false;
  if (ehShopee(b) && !b.venc && !b.fech) { q('#cc-venc').value = 6; q('#cc-fech').value = 26; }
  dica();
  s.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => { b._dn = x.dataset.dn; s.querySelectorAll('[data-dn]').forEach(y => y.classList.toggle('on', y === x)); });
  s.querySelectorAll('[data-ccor]').forEach(x => x.onclick = () => { cor = x.dataset.ccor; s.querySelectorAll('[data-ccor]').forEach(y => y.style.outline = y === x ? '2px solid var(--tx)' : ''); });
  if (s.querySelector('#cc-arq')) q('#cc-arq').onclick = () => { b.arquivada = !b.arquivada; if (!b.arquivada) delete b.arquivada; b.upd = Date.now(); save(); s.remove(); render(); toast(b.arquivada ? 'Arquivado. Está em Menu › Arquivadas.' : 'Voltou para as telas'); };
  if (!novo) q('#cc-del').onclick = () => {
    const n = live().filter(t => t.conta === b.id).length;
    confirma(n ? `Excluir ${b.nome} e os ${n} lançamentos dele?` : `Excluir ${b.nome}?`, () => { S.contas = S.contas.filter(x => x !== c); marcaApagado('contas', c.id); S.tx.forEach(t => { if (t.conta === b.id) { t.del = true; t.upd = Date.now(); } }); save(); s.remove(); render(); }, 'Excluir');
  };
  const salvar = () => {
    const nome = q('#cc-nome').value.trim(); if (!nome) { toast('Dê um nome para o cartão'); return; }
    const num = id => { const v = parseInt(q(id).value); return v >= 1 && v <= 31 ? v : null; };
    const fin = q('#cc-final').value.replace(/\D/g, '').slice(-4); if (fin && fin.length !== 4) { toast('O final do cartão tem 4 números'); return; }
    Object.assign(b, { nome, dono: b._dn || b.dono, tipo: 'cartao', fech: num('#cc-fech'), venc: num('#cc-venc'), prazo: null, upd: Date.now() }); delete b._dn;
    b.cobra = 'fatura'; delete b.diaParc; if (fechAuto) b.fechAuto = true; else delete b.fechAuto;
    const lv = P.money(q('#cc-lim').value); if (lv > 0) b.limite = Math.round(lv * 100) / 100; else delete b.limite;
    b.pagaPor = q('#cc-pagapor').value || undefined; if (!b.pagaPor) delete b.pagaPor;
    b.pagChaves = q('#cc-pagch').value.split(',').map(x => x.trim()).filter(Boolean);
    const bd = q('#cc-band').value; if (bd) b.bandeira = bd; else delete b.bandeira; if (fin) b.final = fin; else delete b.final;
    if (cor) b.cor = cor;
    if (!icone && !logo) { const bk = BANCOS.find(([re]) => re.test(P.norm(nome))); if (bk && bk[4]) logo = bk[4]; }
    if (icone) { b.icone = icone; delete b.logo; } else { delete b.icone; if (logo) { b.logo = logo; b.banco = LOGO_NOME[logo]; } }
    if (novo) b.ordem = Math.max(0, ...S.contas.filter(x => grupoDe(x) === 'cartao').map(x => x.ordem ?? 0)) + 1;
    if (!b.banco) b.banco = nome;
    if (novo) S.contas.push(b);
    // fatura atual informada no cadastro: um lançamento na fatura aberta
    const fi = novo && q('#cc-fatini') ? Math.abs(P.money(q('#cc-fatini').value)) : 0;
    if (fi > 0.004) { const ag = Date.now(), d = today(), v = vencDe(b, d); S.tx.push({ id: b.id + '|saldoant', conta: b.id, data: d, venc: v || undefined, desc: 'Saldo anterior da fatura', nome: 'Saldo anterior da fatura', valor: -Math.round(fi * 100) / 100, tipo: 'despesa', cat: cn('outros'), sub: '', manual: true, travado: true, saldoAnt: true, criado: ag, upd: ag }); }
    conciliaFaturas();
    for (const t of live()) if (t.conta === b.id && !t.venc && naFatura(t)) { const v = vencDe(b, t.data); if (v) { t.venc = v; t.upd = Date.now(); } }
    save(); s.remove(); if (pre.aoSalvar) pre.aoSalvar(b.id); else render(); toast(novo ? 'Cartão cadastrado' : 'Salvo');
  };
  q('#cc-ok').onclick = salvar; q('#cc-ok2').onclick = salvar;
}
// ---- V69.0 · Menu › Crédito em app e loja: mesmo formato dos cartões (limite, usado, disponível; o que vence no mês com selo), tela própria e cadastro em linhas
const textoCobra = c => { const k = cobraDe(c); return k === 'prazo' ? 'cada compra vence em ' + (c.prazo || 30) + ' dias' : k === 'parcelas' ? 'parcelas mensais' + (c.diaParc ? ' · vence dia ' + c.diaParc : '') : 'fatura' + (c.fech ? ' · fecha ' + c.fech : '') + (c.venc ? ' · vence ' + c.venc : ''); };
function extrasCredito(c, d) {
  const J = jurosLojas().contas[c.id], e = usoEmpApp(c), out = [];
  if (c.limiteEmp > 0) out.push(`<div class="cxt"><span>Dinheiro emprestado</span><span><b>${esc(brl(e))}</b> de ${esc(brl(c.limiteEmp))}</span></div>`);
  else if (e > 0.004) out.push(`<div class="cxt"><span>Inclui dinheiro emprestado</span><b>${esc(brl(e))}</b></div>`);
  if (J && J.jurAb > 0.009) out.push(`<div class="cxt"><span>A pagar com juros e IOF</span><b>${esc(brl(d.A.total))}</b></div>`); // v69.4: o limite usa só o valor das compras
  return out.join('');
}
const limConf = c => c.limDisp && c.limDisp.data ? (() => { const n = P.diffDias(today(), c.limDisp.data); return n === 0 ? 'limite conferido hoje' : 'limite conferido há ' + n + (n === 1 ? ' dia' : ' dias'); })() : 'limite não conferido no app';
function cardCreditoMes(c, mk) {
  const d = dadosCartao(c, mk);
  return `<div class="card ccm" data-contapg="${c.id}"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1;min-width:0"><div class="t">${esc(c.nome)} <span class="muted" style="font-weight:500;font-size:13px">${esc(pnome(c.dono))}</span></div><div class="s">${esc(textoCobra(c))}</div></div>
    <button class="iconbtn" data-clanc="${c.id}" aria-label="Compra no ${esc(c.nome)}">${ti('plus', 18)}</button><button class="iconbtn" data-cext="${c.id}" aria-label="Compras no ${esc(c.nome)}">${ti('list', 18)}</button></div>
    ${quadroLimite(d).replace('% usado</span>', '% usado · ' + esc(limConf(c)) + '</span>')}${extrasCredito(c, d)}
    ${linhaFatura(c, d, mk).replace('Fatura de ', cobraDe(c) === 'fatura' ? 'Fatura de ' : 'A pagar em ')}${avisosCartao(c, d)}</div>`;
}
function cardMC(dono, mk) {
  const D = mcDados(dono), nm = MES[+mk.slice(5) - 1].toLowerCase(), disp = r2(D.lim - D.usado), pc = D.lim ? Math.round(D.usado / D.lim * 100) : 0;
  const P2 = D.L.flatMap(k => (k.parcelas || []).filter(x => x.venc && mkey(x.venc) === mk)), tot = r2(P2.reduce((a, x) => a + (+x.valor || 0), 0)), pago = r2(P2.filter(x => x.pago).reduce((a, x) => a + (+x.valor || 0), 0));
  const st = !P2.length ? null : pago >= tot - 0.009 ? ['Paga', 'grn'] : pago > 0.009 ? ['Parte paga', 'amb'] : P2.some(x => !x.pago && x.venc < today()) ? ['Atrasada', 'red'] : ['Em aberto', 'blu'];
  return `<div class="card ccm" data-mcver="${dono}"><div class="row" style="gap:12px">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' })}<div class="mid" style="flex:1;min-width:0"><div class="t">Mercado Crédito <span class="muted" style="font-weight:500;font-size:13px">${esc(pnome(dono))}</span></div><div class="s">parcelas mensais${D.dia ? ' · vence dia ' + D.dia : ''}</div></div>
    <button class="iconbtn" data-mcnovo="${dono}" aria-label="Nova compra no Mercado Crédito">${ti('plus', 18)}</button></div>
    <div class="ctri"><div><span>Limite</span><b>${D.lim ? esc(brl(D.lim)) : '—'}</b></div><div style="text-align:center"><span>Usado</span><b>${esc(brl(D.usado))}</b></div><div style="text-align:right"><span>Disponível</span><b class="${D.lim && disp < 0 ? 'neg' : 'pos'}">${D.lim ? (disp < 0 ? '− ' : '') + esc(brl(Math.abs(disp))) : '—'}</b></div></div>
    ${D.lim ? `<div class="limbar ${pc >= 100 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="margin:8px 0 4px"><i style="width:${Math.min(100, pc)}%"></i></div><div class="tiny">${pc}% usado${D.em ? ' · limite anotado em ' + esc(dshort(D.em)) : ''}</div>` : `<div class="tiny" style="margin-top:6px"><button class="linkbtn" data-mclim="${dono}">Anotar o limite</button></div>`}
    ${D.jurAb > 0.009 ? `<div class="cxt red"><span>Juros e IOF nas parcelas</span><b>${esc(brl(D.jurAb))}</b></div>` : ''}
    <div class="cfat"><div><div class="tiny">A pagar em ${nm}</div><b>${esc(brl(tot))}</b>${st && st[0] === 'Parte paga' ? `<div class="tiny">pago ${esc(brl(pago))} · falta <b>${esc(brl(r2(tot - pago)))}</b></div>` : ''}</div>${st ? `<span class="selo ${st[1]}">${st[0]}</span>` : '<span class="selo">Nada a pagar</span>'}</div></div>`;
}
function secCreditoMes() {
  const mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), hoje = today();
  const L = ordemContas(ativas().filter(c => c.tipo === 'loja' && !c.oculta && (V.quem === 'all' || c.dono === V.quem))), M = donosMCabertos();
  const D = L.map(c => dadosCartao(c, mk)), tot = D.reduce((a, d) => a + (d.f ? d.f.total : 0), 0), falta = D.reduce((a, d) => a + (d.f ? d.f.falta : 0), 0);
  const prox = D.flatMap(d => d.F.filter(f => f.st !== 'paga' && f.venc && f.venc >= hoje).map(f => f.venc)).sort()[0];
  const quad = (r, v, cor) => `<div><span>${r}</span><b ${cor ? `style="color:${cor}"` : ''}>${v}</b></div>`;
  const topo = `<div class="hero cmhero"><div class="lbl">A pagar em ${nm}</div><div class="big" style="font-size:28px">${brlC(tot)}</div><div class="cmq">${quad('Já pago', esc(brl(r2(tot - falta))), 'var(--hero2)')}${quad('Falta', esc(brl(falta)))}${prox ? quad('Próx. venc.', esc(dshort(prox))) : ''}</div>${M.length ? '<div class="tiny" style="color:var(--herotx);opacity:.75;margin-top:8px">O Mercado Crédito aparece abaixo, com as parcelas dele.</div>' : ''}</div>`;
  const donos = [...S.pessoas.map(p => p.id), 'casa'].filter(dn => L.some(c => c.dono === dn) || M.includes(dn));
  return `<div class="row" style="gap:8px;margin:-4px 0 12px"><button class="btn pri" id="g-add" style="flex:1">${ti('plus', 16)} Novo crédito</button>${L.length || M.length ? `<button class="btn" id="g-lanc">${ti('plus', 16)} Compra</button>` : ''}${L.length > 1 ? `<button class="btn" id="g-ord" aria-label="Ordenar">${ti('arrows-sort', 16)}</button>` : ''}</div>
  ${navMes()}${L.length || M.length ? topo + donos.map(dn => `<div class="dayh">${esc(pnome(dn))}</div>${L.filter(c => c.dono === dn).map(c => cardCreditoMes(c, mk)).join('')}${M.includes(dn) ? cardMC(dn, mk) : ''}`).join('') : `<div class="card empty"><div class="e">${ti('shopping-bag', 40)}</div>Shopee, BônusCred, Riachuelo, Mercado Crédito, crediário de loja…</div>`}`;
}
function telaCredito(c) {
  if (!c) return '<div class="card empty">Crédito não encontrado.</div>';
  const mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), d = dadosCartao(c, mk), pag = d.pag;
  const at = (k, ic, t) => `<button class="cat4" data-cr4="${k}">${ti(ic, 20)}<span>${t}</span></button>`;
  const abertos = live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && abertoT(t)).sort((a, b) => (a.venc || '').localeCompare(b.venc || ''));
  const porDia = new Map(); for (const t of abertos) { const g = porDia.get(t.venc) || []; g.push(t); porDia.set(t.venc, g); }
  const emp = (S.contratos || []).filter(k => k.appConta === c.id && restoContrato(k) > 0.009);
  return `${navMes(false)}
  <div class="card" style="padding:16px"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1"><div class="t" style="font-weight:600">${esc(pnome(c.dono))} · ${esc(textoCobra(c))}</div><div class="s">${pag ? 'pago pela conta ' + esc(pag.nome) : ultPagConta(c) ? 'último pagamento pela conta ' + esc(ultPagConta(c).nome) : '<span style="color:var(--amb)">conta que paga: a definir</span>'}</div></div></div>
    ${quadroLimite(d).replace('% usado</span>', '% usado · ' + esc(limConf(c)) + '</span>')}${extrasCredito(c, d)}${linhaFatura(c, d, mk).replace('Fatura de ', cobraDe(c) === 'fatura' ? 'Fatura de ' : 'A pagar em ')}</div>
  ${avisosCartao(c, d, true)}
  <div class="cat4s c5">${at('compras', 'list', 'Compras')}${at('pagar', 'credit-card-pay', 'Pagar')}${at('ligar', 'link', 'Ligar pagam.')}${at('limite', 'chart-donut-3', 'Limite')}${at('venc', 'calendar-event', 'Vencim.')}</div>
  <div class="card" style="padding:12px 14px 6px" id="cr-venc"><b>Próximos vencimentos</b>
    ${porDia.size ? [...porDia.entries()].slice(0, 8).map(([v, L]) => `<div class="cmr" style="padding:8px 0;border-top:1px solid var(--line)"><span><span style="color:var(--tx);font-weight:500">${v ? esc(dshort(v)) : 'sem data'}${v && v < today() ? ' <span style="color:var(--red)">· atrasada</span>' : ''}</span><br><span class="tiny">${L.length === 1 ? esc(L[0].nome || L[0].desc) + (L[0].parc ? ' ' + L[0].parc : '') + ' · compra de ' + esc(dshort(dataCompra(L[0]))) : L.length + ' compras'}</span></span><b>${esc(brl(L.reduce((a, t) => a - t.valor, 0)))}</b></div>`).join('')
      + `<div class="tiny" style="padding:8px 0">${Object.entries(d.A.porMes).sort().slice(0, 4).map(([m, v]) => MES[+m.slice(5) - 1] + ' ' + brl(v)).join(' · ')}</div>` : '<p class="small muted" style="margin:6px 0 10px">Nada a pagar.</p>'}</div>
  ${emp.length ? `<div class="card" style="padding:12px 14px 6px"><b>Empréstimo no app</b>${emp.map(k => { const px = (k.parcelas || []).find(x => !x.pago); return `<div class="cmr" style="padding:8px 0;border-top:1px solid var(--line);cursor:pointer" data-mcc="${k.id}"><span><span style="color:var(--tx);font-weight:500">${esc(k.nome)} · ${(k.pagas || 0) + 1} de ${k.total || '?'}</span><br><span class="tiny">${px && px.venc ? 'próxima ' + esc(dshort(px.venc)) : ''} · falta ${esc(brl(restoContrato(k)))}</span></span><b>${esc(brl(k.parcela || 0))}</b></div>`; }).join('')}</div>` : ''}
  <p class="tiny" style="text-align:center">Como cobra, limite, vencimento e conta que paga: no lápis.</p>`;
}
// v69.3: data em que a compra foi feita (a parcela 2/3 lançada pelo app tem a data do mês dela)
function dataCompra(t) { if (!t.compra) return t.data; return live().filter(x => x.compra === t.compra).reduce((a, x) => x.data < a ? x.data : a, t.data); }
function vencimentosSheet(c) {
  const L = live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && t.venc), hoje = today();
  const M = new Map(); for (const t of L) { const m = mesDe(t), g = M.get(m) || { m, tot: 0, pago: 0, L: [] }; g.tot -= t.valor; if (pagaT(t)) g.pago -= t.valor; g.L.push(t); M.set(m, g); }
  const st = g => g.pago >= g.tot - 0.009 ? ['Paga', 'grn'] : g.pago > 0.009 ? ['Parte paga', 'amb'] : g.L.some(t => !pagaT(t) && t.venc < hoje) ? ['Atrasada', 'red'] : ['Em aberto', 'blu'];
  const G = [...M.values()], aPagar = G.filter(g => g.pago < g.tot - 0.009).sort((a, b) => a.m.localeCompare(b.m)), pagos = G.filter(g => g.pago >= g.tot - 0.009).sort((a, b) => b.m.localeCompare(a.m));
  const nm = m => MES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const mes = (g, aberto) => { const x = st(g); return `<details class="card" style="padding:10px 14px;margin:0 0 8px" ${aberto ? 'open' : ''}><summary class="row between" style="list-style:none;cursor:pointer"><b>${nm(g.m)}</b><span class="row" style="gap:8px"><b>${esc(brl(g.tot))}</b><span class="selo ${x[1]}">${x[0]}</span></span></summary>
    ${g.L.sort((a, b) => a.venc.localeCompare(b.venc)).map(t => `<div class="cmr" style="padding:6px 0;border-top:1px solid var(--line)"><span>${esc(dshort(t.venc))} · ${esc(t.nome || t.desc)}${t.parc ? ' ' + t.parc : ''}${pagaT(t) ? ' <span style="color:var(--grn)">· paga</span>' : ''}</span><b>${esc(brl(-t.valor))}</b></div>`).join('')}
    <div class="row" style="gap:8px;margin:8px 0 2px">${g.pago < g.tot - 0.009 ? `<button class="btn sm pri" data-vpag="${g.m}">${ti('credit-card-pay', 14)} Pagar</button>` : ''}<button class="btn sm" data-vfat="${g.m}">Ver fatura</button></div></details>`; };
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Vencimentos · ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    ${aPagar.length ? `<div class="grupo-t">A pagar</div>${aPagar.map((g, i) => mes(g, i === 0)).join('')}` : ''}
    ${pagos.length ? `<div class="grupo-t">Pagos</div>${pagos.map(g => mes(g, false)).join('')}` : ''}
    ${G.length ? '' : '<p class="small muted">Nenhum vencimento.</p>'}`);
  s.querySelectorAll('[data-vpag]').forEach(b => b.onclick = () => { s.remove(); lancarPagamento(c, b.dataset.vpag); });
  s.querySelectorAll('[data-vfat]').forEach(b => b.onclick = () => { s.remove(); faturaMesSheet(c, b.dataset.vfat); });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cr4]'); if (!b || !/^credito:/.test(V.maisSec || '') || V.tab !== 'ajustes') return;
  const c = conta(V.maisSec.slice(8)); if (!c) return; const k = b.dataset.cr4;
  if (k === 'compras') { limpaFiltros(); V.voltaPg = { tab: 'ajustes', sec: V.maisSec, nome: c.nome }; V.fConta = c.id; V.fFat = true; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); }
  else if (k === 'pagar') lancarPagamento(c, null);
  else if (k === 'ligar') ligarPagSheet(c);
  else if (k === 'limite') limiteSheet(c);
  else if (k === 'venc') vencimentosSheet(c);
});
// ---- cadastro do crédito em app/loja em linhas
function editarCreditoNovo(c, pre = {}) {
  HIST_ALVO = c && c.id ? ['contas', c.id] : null;
  const novo = !c;
  const b = c || { id: uid(), nome: '', dono: pre.dono || (V.quem !== 'all' && pessoa(V.quem) ? V.quem : S.eu), tipo: 'loja', banco: '', chaves: [] };
  let logo = b.icone ? '' : b.logo || (bancoDe(b) || [])[4] || '', icone = b.icone, cor = b.cor, nomePreset = '', cobra = cobraDe(b);
  const libOrd = LOGOS.filter(l => (CATALOGO[l] && CATALOGO[l].credito) || l === logo);
  const contasP = S.contas.filter(x => x.tipo === 'conta' && ativa(x));
  const passo = pre.passo ? `<div class="tiny" style="margin:-2px 0 10px">Passo ${pre.passo.i} de ${pre.passo.n} · ${esc(pre.passo.atual)}${pre.passo.prox ? ' · depois: ' + esc(pre.passo.prox) : ''}</div>` : '';
  const aj = (k, t) => `<div class="fajuda" id="fa-${k}" hidden>${t}</div>`, qb = k => `<button type="button" class="ajuda" data-fq="${k}" aria-label="Ajuda">?</button>`;
  const bancoRow = () => logo || icone ? `${icone ? `<img src="${esc(icone)}" alt="" class="fl-logo">` : `<img src="logo-${logo}.png?v=55" alt="" class="fl-logo">`}<b style="flex:1">${esc(icone ? 'Foto própria' : LOGO_NOME[logo] || logo)}</b><span class="linkbtn">trocar</span>` : `<span class="fl-ic">${ti('shopping-bag', 18)}</span><span style="flex:1">Escolher loja ou app</span>${ti('chevron-right', 16)}`;
  const vMoney = v => v ? String(v.toFixed(2)).replace('.', ',') : '';
  const s = sheet(`<div class="row" style="gap:10px;margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button><h2 style="margin:0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${novo ? 'Novo crédito' : esc(b.nome)}</h2><button class="btn pri sm" id="cc-ok" style="border-radius:99px;padding:8px 18px">Salvar</button></div>
  ${passo}
  ${!novo && b.arquivada ? `<div class="banner amb" style="margin:0 0 10px">${ti('archive', 18)} <span>Arquivado: não aparece nas telas. O histórico continua guardado.</span></div>` : ''}
  <div class="fcard">
    <button type="button" class="fl" id="cc-banco">${bancoRow()}</button>
    <div id="cc-libw" hidden><div class="logolib" style="padding:6px 0 10px">${libOrd.map(l => `<button type="button" data-logo="${l}" class="${l === logo && !icone ? 'on' : ''}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l])}</span></button>`).join('')}${novo ? `<button type="button" id="cc-mcnovo"><img src="logo-mercado-credito.png?v=55" alt=""><span>Mercado Crédito</span></button>` : ''}<button type="button" id="cc-ico" class="${icone ? 'on' : ''}"><span class="up">${ti('photo-plus', 20)}</span><span>Outra foto</span></button></div></div>
    <input type="file" accept="image/*" id="cc-ico-in" class="hide">
    <label class="fl"><span class="fl-ic">${ti('pencil', 18)}</span><span style="flex:1">Nome</span><input id="cc-nome" class="fl-in" value="${esc(b.nome)}" placeholder="ex.: Shopee" autocomplete="off"></label>
    <div class="fl"><span class="fl-ic">${ti('user', 18)}</span><span style="flex:1">De quem</span><div class="seg mini" style="width:auto">${[...S.pessoas.map(p => [p.id, p.nome.split(' ')[0]]), ['casa', 'Casa']].map(([k, n]) => `<button type="button" data-dn="${k}" class="${k === b.dono ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
    <label class="fl"><span class="fl-ic">${ti('calendar-event', 18)}</span><span style="flex:1">Como cobra</span><select id="cc-cobra" class="fl-sel">${Object.entries(COBRA).filter(([k]) => k !== 'parcelas' || cobra === 'parcelas').map(([k, n]) => `<option value="${k}" ${k === cobra ? 'selected' : ''}>${n}</option>`).join('')}</select>${qb('cobra')}</label>
    ${aj('cobra', 'Fatura mensal: as compras do mês vão para uma fatura que fecha e vence num dia fixo (Shopee). Cada compra vence em X dias: cada compra tem o próprio vencimento (BônusCred: 30 dias).')}
    <div id="cc-w-fatura"><div class="fl"><span class="fl-ic">${ti('calendar', 18)}</span><span style="flex:1">Fecha dia</span><input id="cc-fech" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.fech || ''}" placeholder="—"></div>
      <div class="fl"><span class="fl-ic">${ti('calendar', 18)}</span><span style="flex:1">Vence dia</span><input id="cc-venc" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.venc || ''}" placeholder="—"></div></div>
    <div id="cc-w-prazo" class="fl"><span class="fl-ic">${ti('calendar', 18)}</span><span style="flex:1">Cada compra vence em (dias)</span><input id="cc-prazo" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.prazo || ''}" placeholder="30"></div>
    <div id="cc-w-parcelas" class="fl"><span class="fl-ic">${ti('calendar', 18)}</span><span style="flex:1">Parcelas vencem dia</span><input id="cc-dpar" class="fl-in fl-box" inputmode="numeric" style="width:52px" value="${b.diaParc || ''}" placeholder="—"></div>
    <label class="fl"><span class="fl-ic">${ti('scale', 18)}</span><span style="flex:1">Limite</span><input id="cc-lim" class="fl-in" inputmode="decimal" style="width:120px" value="${vMoney(b.limite)}" placeholder="R$ 0,00"></label>
    <div class="fl"><span class="fl-ic">${ti('cash', 18)}</span><span style="flex:1">Limite do empréstimo<br><span class="tiny">só se for separado das compras</span></span><input id="cc-limemp" class="fl-in" inputmode="decimal" style="width:110px" value="${vMoney(b.limiteEmp)}" placeholder="—">${qb('emp')}</div>
    ${aj('emp', 'Shopee: deixe vazio (compras e dinheiro usam o mesmo limite). BônusCred: informe o limite do empréstimo, que é separado.')}
    <div class="fl"><span class="fl-ic">${ti('building-bank', 18)}</span><span style="flex:1">Conta que paga</span><select id="cc-pagapor" class="fl-sel"><option value="">Definir depois</option>${contasP.map(x => `<option value="${x.id}" ${x.id === b.pagaPor ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>${qb('pag')}</div>
    ${aj('pag', 'O pagamento nessa conta não conta como despesa (as compras já contam). Pode deixar para definir depois: o app avisa.')}
  </div>
  <div id="cc-preset"></div>
  <details class="fcard" id="cc-maisc" ${!novo && ((b.pagChaves || []).length || b.cor) ? 'open' : ''}><summary class="fl" style="font-weight:600;color:var(--acc2)"><span style="flex:1">Mais opções</span>${ti('chevron-down', 16)}</summary>
    <div class="fl"><span style="flex:1">Pagamento no extrato</span><input id="cc-pagch" class="fl-in" style="width:150px" value="${esc((b.pagChaves || []).join(', '))}" placeholder="ex.: BNC CADASTROS">${qb('pagch')}</div>
    ${aj('pagch', 'Como o pagamento aparece no extrato da conta (nome de quem recebe o Pix ou o boleto). Separe por vírgula.')}
    <div class="fl"><span style="flex:1">Cor na tela</span><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:210px">${CORES_BANCO.map(k => `<button type="button" data-ccor="${k}" aria-label="Cor" style="width:22px;height:22px;border-radius:50%;border:0;background:${k};cursor:pointer;${(cor || '') === k ? 'outline:2px solid var(--tx);outline-offset:2px' : ''}"></button>`).join('')}</div></div>
  </details>
  ${novo ? '' : `<button class="btn full" id="cc-arq" style="margin-top:12px">${ti(b.arquivada ? 'archive-off' : 'archive', 16)} ${b.arquivada ? 'Voltar para as telas' : 'Arquivar'}</button>`}
  <div class="grid2" style="margin-top:10px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="cc-del">Excluir</button>'}<button class="btn pri" id="cc-ok2">Salvar</button></div>`);
  s.classList.add('fsheet');
  const q = x => s.querySelector(x);
  s.querySelectorAll('[data-fq]').forEach(x => x.onclick = e => { e.preventDefault(); const a = q('#fa-' + x.dataset.fq); if (a) a.hidden = !a.hidden; });
  const cobraVis = () => { cobra = q('#cc-cobra').value; q('#cc-w-fatura').style.display = cobra === 'fatura' ? '' : 'none'; q('#cc-w-prazo').style.display = cobra === 'prazo' ? '' : 'none'; q('#cc-w-parcelas').style.display = cobra === 'parcelas' ? '' : 'none'; };
  q('#cc-cobra').onchange = cobraVis;
  const preenche = fez => { q('#cc-preset').innerHTML = fez.length ? `<div class="preencheu" style="margin-top:10px">${ti('sparkles', 15)} <span><b>O app já preencheu:</b> ${esc(fez.join(', '))}.</span></div>` : ''; };
  const pintaBanco = () => { q('#cc-banco').innerHTML = bancoRow(); s.querySelectorAll('[data-logo]').forEach(x => x.classList.toggle('on', !icone && x.dataset.logo === logo)); q('#cc-ico').classList.toggle('on', !!icone); };
  q('#cc-banco').onclick = () => { q('#cc-libw').hidden = !q('#cc-libw').hidden; };
  s.querySelectorAll('[data-logo]').forEach(x => x.onclick = () => {
    logo = x.dataset.logo; icone = undefined; const P0 = (CATALOGO[logo] || {}).credito || {}, nm = q('#cc-nome'), nn = P0.nome || LOGO_NOME[logo], fez = ['logo' + (cor ? '' : ' e cor') + ' do ' + LOGO_NOME[logo], 'nome'];
    if (!nm.value.trim() || nm.value === nomePreset) { nm.value = nn; nomePreset = nn; }
    if (P0.cobra && q(`#cc-cobra option[value="${P0.cobra}"]`)) { q('#cc-cobra').value = P0.cobra; cobraVis(); fez.push(COBRA[P0.cobra].toLowerCase()); }
    if (P0.prazo) { q('#cc-prazo').value = P0.prazo; fez.push('vence em ' + P0.prazo + ' dias'); }
    if (P0.venc && !q('#cc-venc').value) { q('#cc-venc').value = P0.venc; q('#cc-fech').value = P0.fech || ''; fez.push('vencimento dia ' + P0.venc); }
    if (P0.pagChaves) { const at = q('#cc-pagch').value.split(',').map(z => z.trim()).filter(Boolean); q('#cc-pagch').value = [...new Set([...at, ...P0.pagChaves])].join(', '); fez.push('como o pagamento aparece no extrato'); }
    q('#cc-libw').hidden = true; pintaBanco(); preenche(fez); });
  if (q('#cc-mcnovo')) q('#cc-mcnovo').onclick = () => { const dono = b._dn || b.dono; s.remove(); editarContrato(null, { tipo: 'emprestimo', banco: 'Mercado Pago', mc: true, modo: 'produto', dono }); };
  q('#cc-ico').onclick = () => q('#cc-ico-in').click();
  q('#cc-ico-in').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => {
    const S2 = 128, cv = document.createElement('canvas'); cv.width = cv.height = S2; const g = cv.getContext('2d'); const k = Math.max(S2 / img.width, S2 / img.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(img, (S2 - img.width * k) / 2, (S2 - img.height * k) / 2, img.width * k, img.height * k); icone = cv.toDataURL('image/png'); if (icone.length > 30000) icone = cv.toDataURL('image/jpeg', .88); URL.revokeObjectURL(img.src); q('#cc-libw').hidden = true; pintaBanco(); };
    img.src = URL.createObjectURL(f); };
  if (novo && pre.logo) { const lb = s.querySelector(`[data-logo="${pre.logo}"]`); if (lb) lb.click(); }
  if (novo && !logo && !icone) q('#cc-libw').hidden = false;
  if (ehShopee(b) && !b.venc && !b.fech && cobra === 'fatura') { q('#cc-venc').value = 6; q('#cc-fech').value = 26; }
  cobraVis();
  s.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => { b._dn = x.dataset.dn; s.querySelectorAll('[data-dn]').forEach(y => y.classList.toggle('on', y === x)); });
  s.querySelectorAll('[data-ccor]').forEach(x => x.onclick = () => { cor = x.dataset.ccor; s.querySelectorAll('[data-ccor]').forEach(y => y.style.outline = y === x ? '2px solid var(--tx)' : ''); });
  if (s.querySelector('#cc-arq')) q('#cc-arq').onclick = () => { b.arquivada = !b.arquivada; if (!b.arquivada) delete b.arquivada; b.upd = Date.now(); save(); s.remove(); render(); toast(b.arquivada ? 'Arquivado. Está em Menu › Arquivadas.' : 'Voltou para as telas'); };
  if (!novo) q('#cc-del').onclick = () => {
    const n = live().filter(t => t.conta === b.id).length;
    confirma(n ? `Excluir ${b.nome} e os ${n} lançamentos dele?` : `Excluir ${b.nome}?`, () => { S.contas = S.contas.filter(x => x !== c); marcaApagado('contas', c.id); S.tx.forEach(t => { if (t.conta === b.id) { t.del = true; t.upd = Date.now(); } }); save(); s.remove(); render(); }, 'Excluir');
  };
  const salvar = () => {
    const nome = q('#cc-nome').value.trim(); if (!nome) { toast('Dê um nome para o crédito'); return; }
    const num = id => { const v = parseInt(q(id).value); return v >= 1 && v <= 31 ? v : null; };
    Object.assign(b, { nome, dono: b._dn || b.dono, tipo: 'loja', fech: num('#cc-fech'), venc: num('#cc-venc'), prazo: parseInt(q('#cc-prazo').value) || null, upd: Date.now() }); delete b._dn;
    if (cobra === 'fatura' && parseInt(q('#cc-prazo').value) > 0 && !num('#cc-venc') && q('#cc-w-fatura').style.display === 'none') cobra = 'prazo';
    b.cobra = cobra; if (cobra !== 'prazo') b.prazo = null;
    if (cobra === 'parcelas') b.diaParc = num('#cc-dpar'); else delete b.diaParc;
    delete b.fechAuto;
    const lv = P.money(q('#cc-lim').value); if (lv > 0) b.limite = Math.round(lv * 100) / 100; else delete b.limite;
    { const v = P.money(q('#cc-limemp').value || ''); if (v > 0) b.limiteEmp = Math.round(v * 100) / 100; else delete b.limiteEmp; }
    b.pagaPor = q('#cc-pagapor').value || undefined; if (!b.pagaPor) delete b.pagaPor;
    b.pagChaves = q('#cc-pagch').value.split(',').map(x => x.trim()).filter(Boolean);
    if (cor) b.cor = cor;
    if (!icone && !logo) { const bk = BANCOS.find(([re]) => re.test(P.norm(nome))); if (bk && bk[4]) logo = bk[4]; }
    if (icone) { b.icone = icone; delete b.logo; } else { delete b.icone; if (logo) { b.logo = logo; b.banco = LOGO_NOME[logo]; } }
    if (novo) b.ordem = Math.max(0, ...S.contas.filter(x => grupoDe(x) === 'credito').map(x => x.ordem ?? 0)) + 1;
    if (!b.banco) b.banco = nome;
    if (novo) S.contas.push(b);
    conciliaFaturas();
    for (const t of live()) if (t.conta === b.id && !t.venc && naFatura(t)) { const v = vencDe(b, t.data); if (v) { t.venc = v; t.upd = Date.now(); } }
    save(); s.remove(); if (pre.aoSalvar) pre.aoSalvar(b.id); else render(); toast(novo ? 'Crédito cadastrado' : 'Salvo');
  };
  q('#cc-ok').onclick = salvar; q('#cc-ok2').onclick = salvar;
}
// ---- detalhe da conta (tela própria): saldo e mês, atalhos, guardados e últimos lançamentos
function telaConta(c) {
  if (!c) return '<div class="card empty">Conta não encontrada.</div>';
  const mk = V.mes, hoje = mk === mkey(today()), nm = MES[+mk.slice(5) - 1].toLowerCase(), inv = c.tipo === 'invest';
  const ini0 = inicioDados(c), antes = ini0 && ultDiaMes(mk) < ini0, m = antes ? null : movMes(c, mk), sd = antes ? null : hoje ? saldoConta(c) : m.fim;
  const cf = conferido(c), cof = cofrinhosDe(c).filter(ativa);
  const at = (k, ic, t) => `<button class="cat4" data-cat4="${k}">${ti(ic, 20)}<span>${t}</span></button>`;
  const ult = live().filter(t => t.conta === c.id && (hoje || mkey(t.data) === mk)).sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0)).slice(0, 5);
  return `${navMes(false)}
  <div class="card" style="padding:16px"><div class="row" style="gap:12px">${logoBanco(c)}<div class="mid" style="flex:1"><div class="t" style="font-weight:600">${esc(nomeCategoria(c) + ' · ' + pnome(c.dono))}</div><div class="s">${contaStatus(c) || (cf && cf.data ? '' : '')}</div></div></div>
    <div style="font-size:30px;font-weight:700;letter-spacing:-.03em;margin:10px 0 4px">${sd == null ? '—' : (sd < 0 ? '− ' : '') + brlC(Math.abs(sd))}</div><div class="tiny" style="margin-bottom:6px">${hoje ? 'Saldo hoje' : 'Saldo no fim de ' + nm}</div>
    ${m ? linhasMov(m, mk) : `<p class="small muted" style="margin:0">Sem dados de ${nm}: o primeiro extrato ou saldo é de ${esc(dshort(ini0))}.</p>`}
    ${c.saldoRef ? `<div class="tiny" style="margin-top:8px">Saldo inicial: ${esc(brl(c.saldoRef.valor))} em ${esc(dshort(c.saldoRef.data))}, ${c.saldoRef.manual ? 'informado por você' : 'vindo do extrato'}</div>` : ''}</div>
  ${contaAvisos(c)}
  ${fechadaAte(c) ? `<div class="cav fech"><span>${ti('lock', 14, 'style="vertical-align:-2px"')} Conferida e fechada até ${esc(dshort(c.fechadoAte))}</span><button class="linkbtn" data-reabre="${c.id}">Reabrir</button></div>` : ''}
  <div class="cat4s">${inv ? at('guardar', 'pig-money', 'Guardar') + at('resgatar', 'arrow-up-right', 'Resgatar') + at('extrato', 'list', 'Extrato') + at('conferir', 'scale', 'Conferir') : at('extrato', 'list', 'Extrato') + at('conferir', 'scale', 'Conferir') + at('transf', 'arrows-left-right', 'Transferir') + at('guardar', 'pig-money', 'Guardar')}</div>
  ${cof.length ? `<div class="card" style="padding:4px 14px"><div class="grupo-t" style="margin:10px 0 2px">Guardado nesta conta</div><div class="list">${cof.map(k => `<div class="it" data-contapg="${k.id}">${icBox(k.capital ? 'coins' : 'pig-money', '#6D5FD9', 34)}<div class="mid"><div class="t">${esc(k.nome)}</div><div class="s">${esc(nomeCofre(k))}</div></div><div class="val small">${esc(brl(saldoConta(k) || 0))}</div></div>`).join('')}</div></div>` : ''}
  <div class="card" style="padding:12px 14px 6px"><div class="row between" style="margin-bottom:4px"><b>${hoje ? 'Últimos lançamentos' : 'Lançamentos de ' + nm}</b><button class="linkbtn" data-cat4="extrato">Ver extrato</button></div>
    ${ult.length ? ult.map(t => itemTx(t)).join('') : `<p class="small muted" style="margin:6px 0 10px">Nenhum lançamento${hoje ? '' : ' em ' + nm}.</p>`}</div>
  <p class="tiny" style="text-align:center">Agência, conta, cor, logo e saldo inicial: no lápis.</p>`;
}
function abreContaPg(id) { const c = conta(id); if (!c) return; if (ehCart(c) && c.tipo !== 'cartao' && c.tipo !== 'loja') { detalheCartaoSheet(c); return; } document.querySelectorAll('.sheetbg').forEach(x => x.remove()); V.voltaConta = V.tab === 'ajustes' && V.maisSec ? V.maisSec : V.tab; V.tab = 'ajustes'; V.maisSec = (c.tipo === 'cartao' ? 'cartao:' : c.tipo === 'loja' ? 'credito:' : 'conta:') + id; render(); window.scrollTo(0, 0); }
document.addEventListener('click', e => {
  const l = e.target.closest('[data-clanc]'); if (l) { e.stopPropagation(); editarTx(null, { sinal: -1, conta: l.dataset.clanc }); return; }
  const x = e.target.closest('[data-cext]'); if (x) { e.stopPropagation(); limpaFiltros(); V.voltaPg = V.tab === 'ajustes' && V.maisSec ? { tab: 'ajustes', sec: V.maisSec, nome: /^g-/.test(V.maisSec) ? ({ 'g-conta': 'Contas', 'g-cartao': 'Cartões', 'g-credito': 'Crédito em app e loja' })[V.maisSec] || 'Menu' : (conta(x.dataset.cext) || {}).nome } : null; V.fConta = x.dataset.cext; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  if (e.target.closest('[data-difsaldo],[data-tab],[data-tx],button,a')) return;
  const pg = e.target.closest('[data-contapg]'); if (pg) abreContaPg(pg.dataset.contapg);
});
document.addEventListener('click', e => { const r = e.target.closest('[data-reabre]'); if (!r) return; const c = conta(r.dataset.reabre); confirma(`Reabrir ${c.nome}? Os lançamentos até ${dshort(c.fechadoAte)} voltam a poder ser mudados sem pergunta.`, () => { delete c.fechadoAte; c.upd = Date.now(); save(); render(); toast('Conta reaberta'); }, 'Reabrir', false); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cat4]'); if (!b || !/^conta:/.test(V.maisSec || '') || V.tab !== 'ajustes') return;
  const c = conta(V.maisSec.slice(6)); if (!c) return; const k = b.dataset.cat4, cof = cofrinhosDe(c).filter(ativa);
  if (k === 'extrato') { limpaFiltros(); V.voltaPg = { tab: 'ajustes', sec: V.maisSec, nome: c.nome }; V.fConta = c.id; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); }
  else if (k === 'conferir') baterSaldoSheet(c);
  else if (k === 'transf') editarTx(null, { sinal: 0, conta: c.id });
  else if (k === 'resgatar') guardarSheet(c.id, true, c.daConta || undefined);
  else if (k === 'guardar') { if (c.tipo === 'invest') guardarSheet(c.id, false, c.daConta || undefined); else if (cof.length) guardarSheet(cof[0].id, false, c.id); else confirma(`${c.nome} (${pnome(c.dono)}) ainda não tem onde guardar. Abrir um guardado (poupança, cofrinho, investimento) nesta conta?`, () => editarConta(null, 'conta', { tipo: 'invest', daConta: c.id, dono: c.dono }), 'Abrir guardado', false); }
});
// ---- Menu › Crédito em app e loja: um cartão para cada crédito (o Mercado Crédito entra aqui); tocar abre limite, vencimento, melhor dia, juros e próximos vencimentos
function listaCredito(L) {
  const donos = [...S.pessoas.map(p => p.id), 'casa'], M = donosMCabertos();
  const blocos = donos.map(d => [d, L.filter(c => c.dono === d), M.includes(d)]).filter(([, X, m]) => X.length || m);
  if (!blocos.length) return `<div class="card empty"><div class="e">${ti('shopping-bag', 40)}</div>Shopee, BônusCred, Riachuelo, crediário de loja…</div>`;
  const quad = (a, b) => `<div style="background:var(--soft);border-radius:12px;padding:9px 11px;flex:1;min-width:0"><div class="tiny">${a}</div><b class="small">${b}</b></div>`;
  const barra = (us, lim) => { const pc = lim ? Math.min(100, us / lim * 100) : 0; return `<div class="limbar ${pc >= 95 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="margin:8px 0 0;height:7px"><i style="width:${pc.toFixed(1)}%"></i></div>`; };
  const split = (falta, jur, cor) => jur > 0.009 ? `<div class="row between small" style="margin-top:12px;gap:8px;flex-wrap:wrap"><span>Falta pagar <b>${esc(brl(falta))}</b></span><span class="tiny">produto ${esc(brl(falta - jur))} · <span style="color:var(--red)">juros e IOF ${esc(brl(jur))}</span></span></div>
    <div style="display:flex;height:7px;border-radius:99px;overflow:hidden;background:var(--soft);margin-top:6px"><i style="width:${((falta - jur) / falta * 100).toFixed(1)}%;background:${cor}"></i><i style="flex:1;background:${catInfo('despesa', cn('div')).cor}"></i></div>` : `<div class="row between small" style="margin-top:12px"><span>Falta pagar</span><b>${esc(brl(falta))}</b></div>`;
  const proxL = rows => rows.length ? `<div class="grupo-t" style="margin-top:12px">Próximos vencimentos</div>${rows.map(([d, v, j]) => `<div class="row between small" style="padding:5px 0;gap:8px"><span><b>${esc(d)}</b>${j > 0.009 ? ` <span class="muted">juros e IOF ${esc(brl(j))}</span>` : ''}</span><b>${esc(brl(v))}</b></div>`).join('')}` : '';
  const painel = c => {
    const A = abertoCartao(c), J = jurosLojas().contas[c.id], us = usoLimite(c, A), lim = c.limite || 0, cb = cobraDe(c), falta = A.total;
    const ref = c.limDisp ? `<div class="tiny" style="margin-top:4px">${ti('check', 12, 'style="vertical-align:-1px"')} conferido com o app em ${esc(dshort(c.limDisp.data))}: ${esc(brl(c.limDisp.valor))} livre${J && J.ajustado ? ' (juros ajustados)' : ''}</div>${J && J.naoBate ? `<div class="tiny" style="margin-top:4px;color:var(--amb)">O limite que você digitou não bate com as compras do app${jurosLojas().dif && jurosLojas().dif[c.id] ? ' (diferença de ' + esc(brl(Math.abs(jurosLojas().dif[c.id]))) + ')' : ''}: importe a fatura mais recente e confira se alguma compra parcelada entrou sem o [1/3].</div>` : ''}` : '';
    const rows = Object.entries(A.porMes).sort().slice(0, 3).map(([m, v]) => [cb === 'fatura' && c.venc ? dshort(m + '-' + String(Math.min(c.venc, 28)).padStart(2, '0')) : MES[+m.slice(5) - 1], v, J ? J.jm[m] || 0 : 0]);
    return `<div style="background:var(--bg);border-radius:14px;padding:12px;margin:2px 0 10px">
      ${lim ? `<div class="row between small" style="gap:8px;flex-wrap:wrap"><span class="muted">Usado ${esc(brl(us))}${J ? ' (só produto)' : ''}</span><span><b style="color:var(--${lim - us < 0.01 ? 'red' : 'grn'})">Livre ${esc(brl(Math.max(0, lim - us)))}</b> <span class="muted">de ${esc(brl(lim))}</span></span></div>${barra(us, lim)}${ref}` : `<div class="small muted">Sem limite anotado.</div>`}
      ${c.limiteEmp > 0 ? (() => { const e = usoEmpApp(c); return `<div class="row between small" style="gap:8px;flex-wrap:wrap;margin-top:12px"><span class="muted">Dinheiro emprestado ${esc(brl(e))}</span><span><b style="color:var(--${c.limiteEmp - e < 0.01 ? 'red' : 'grn'})">Livre ${esc(brl(Math.max(0, c.limiteEmp - e)))}</b> <span class="muted">de ${esc(brl(c.limiteEmp))}</span></span></div>${barra(e, c.limiteEmp)}`; })() : usoEmpApp(c) > 0.004 ? `<div class="tiny" style="margin-top:8px">Inclui ${esc(brl(usoEmpApp(c)))} de dinheiro emprestado (mesmo limite das compras).</div>` : ''}
      <div class="row" style="gap:8px;margin-top:10px">${quad('Vencimento', cb === 'prazo' ? 'cada compra em ' + (c.prazo || 30) + ' dias' : c.venc ? 'todo dia ' + c.venc : '—')}${quad('Melhor dia de compra', cb === 'prazo' ? 'qualquer dia' : c.fech ? 'dia ' + c.fech : '—')}</div>
      ${falta > 0.009 ? split(falta, J ? J.jurAb : 0, corLogo(c)) : '<div class="small muted" style="margin-top:12px">Nada a pagar.</div>'}
      ${proxL(rows)}
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn sm" data-credver="${c.id}" style="flex:1">${ti('list', 15)} Compras</button><button class="btn sm" data-credlim="${c.id}" style="flex:1">${ti('refresh', 15)} Atualizar limite</button><button class="iconbtn" data-cartaod="${c.id}" aria-label="Detalhes" style="box-shadow:none">${ti('dots', 18)}</button></div></div>`;
  };
  const linhaMC = d => { const D = mcDados(d), pc = D.lim ? Math.min(100, D.usado / D.lim * 100) : 0, R = D.R;
    const s2 = [R.prox ? 'parcelas de ' + esc(MESC[+R.prox.m.slice(5) - 1]) + (D.prox ? ' · vence ' + esc(dshort(D.prox)) : '') : '', D.lim ? (D.usado > D.lim ? `<span style="color:var(--red)">passou ${esc(brl0(D.usado - D.lim))}</span> do limite de ${esc(brl0(D.lim))}` : 'livre ' + esc(brl0(D.lim - D.usado)) + ' de ' + esc(brl0(D.lim))) : '<span style="color:var(--amb)">anotar o limite</span>', D.extra ? 'extra livre ' + esc(brl0(Math.max(0, D.extra - D.usadoExtra))) : ''].filter(Boolean).join(' · ');
    return `<div class="it" data-credab="mc:${d}" style="flex-wrap:wrap">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' })}<div class="mid"><div class="t">Mercado Crédito</div><div class="s" style="white-space:normal">${s2}</div></div><div style="text-align:right"><div class="val small">${esc(brl(R.prox ? R.prox.v : 0))}</div><div class="tiny">a pagar</div></div>
      ${D.lim ? `<div class="limbar ${pc >= 95 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="flex-basis:100%;margin:8px 0 0 52px;height:5px"><i style="width:${pc.toFixed(1)}%"></i></div>` : ''}</div>`; };
  const painelMC = d => { const D = mcDados(d), R = D.R, melhor = D.dia ? (D.dia - 10 + 30) % 30 + 1 : null;
    const rows = R.ms.slice(0, 3).map(m => [D.dia ? dshort(m + '-' + String(Math.min(D.dia, 28)).padStart(2, '0')) : MES[+m.slice(5) - 1], r2(R.pm[m]), r2(R.jm[m] || 0)]);
    return `<div style="background:var(--bg);border-radius:14px;padding:12px;margin:2px 0 10px">
      ${D.lim ? `<div class="row between small" style="gap:8px;flex-wrap:wrap"><span class="muted">Usado ${esc(brl(D.usado))} (com juros)</span><span>${D.usado > D.lim ? `<b style="color:var(--red)">Passou ${esc(brl(D.usado - D.lim))}</b>` : `<b style="color:var(--grn)">Livre ${esc(brl(D.lim - D.usado))}</b>`} <span class="muted">de ${esc(brl(D.lim))}</span></span></div>${barra(D.usado, D.lim)}${D.em ? `<div class="tiny" style="margin-top:4px">limite anotado em ${esc(dshort(D.em))}</div>` : ''}` : `<div class="small" style="color:var(--amb)">Anote o limite total da linha (o do app do Mercado Pago).</div>`}
      ${D.extra ? `<div class="row between small" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--ambbg)"><span>${ti('bolt', 14, 'style="vertical-align:-2px;color:var(--amb)"')} Dinheiro Extra${D.usadoExtra > 0.009 ? ' · usado ' + esc(brl(D.usadoExtra)) : ''}</span><b>${D.usadoExtra > D.extra ? `<span style="color:var(--red)">passou ${esc(brl(D.usadoExtra - D.extra))}</span>` : 'livre ' + esc(brl(D.extra - D.usadoExtra))} <span class="muted" style="font-weight:500">de ${esc(brl(D.extra))}</span></b></div>` : ''}
      <div class="row" style="gap:8px;margin-top:10px">${quad('Vencimento', D.dia ? 'todo dia ' + D.dia : '—')}${quad('Melhor dia de compra', melhor ? 'dia ' + melhor : '—')}</div>
      ${D.usado > 0.009 ? split(D.usado, D.jurAb, '#3FA34D') : ''}
      ${proxL(rows)}
      ${D.L.length ? `<div class="grupo-t" style="margin-top:12px">${D.L.length} ${D.L.length > 1 ? 'compras e empréstimos' : 'compra ou empréstimo'}</div><div class="menu">${D.L.slice().sort((a, b) => ((a.parcelas || []).find(x => !x.pago) || {}).venc > ((b.parcelas || []).find(x => !x.pago) || {}).venc ? 1 : -1).map(c => { const p = (c.parcelas || []).find(x => !x.pago), n = (c.parcelas || []).length, ok = (c.parcelas || []).filter(x => x.pago).length, atr = p && p.venc < today(); return `<div class="linha" data-mcc="${c.id}" style="cursor:pointer;padding:8px 0"><div class="mid"><div class="t small">${esc(c.nome)}</div><div class="s tiny" style="${atr ? 'color:var(--red)' : ''}">${esc(MODOS_MC[c.modo] || 'Crédito')} · ${n > 1 ? ok + '/' + n + ' pagas' : '1 pagamento'}${p ? ' · ' + (atr ? 'venceu ' : 'vence ') + esc(dshort(p.venc)) : ''}</div></div><b class="small">${esc(brl(restoContrato(c)))}</b></div>`; }).join('')}</div>` : ''}
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn sm" data-mcnovo="${d}" style="flex:1">${ti('plus', 15)} Lançar</button><button class="btn sm" data-mclim="${d}" style="flex:1">${ti('refresh', 15)} Atualizar limite</button></div></div>`; };
  return blocos.map(([d, X, m]) => `<div class="dayh">${esc(d === 'casa' ? 'Casa' : pnome(d))}</div>` + (m ? [`<div class="card" style="padding:4px 14px"><div class="list">${linhaMC(d)}</div>${V.credAb === 'mc:' + d ? painelMC(d) : ''}</div>`] : []).concat(X.map(c => `<div class="card" style="padding:4px 14px"><div class="list">${itemConta(c).replace('data-cartaod="', 'data-credab="')}</div>${V.credAb === c.id ? painel(c) : ''}</div>`)).join('')).join('');
}
const corLogo = c => ({ shopee: '#E8520A', bonuscred: '#003365', riachuelo: '#333', 'mercado-pago': '#00B1EA' })[c.logo || (bancoDe(c) || [])[4]] || 'var(--acc)';
// atualizar o limite de um crédito em loja: limite total e o disponível que aparece no app da loja
function limiteLoja(c) {
  const v = x => x != null ? String((+x).toFixed(2)).replace('.', ',') : '', tx = taxaLoja(c);
  const s = sheet(`<div class="row between"><h2 style="margin:0">Limite ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <p class="small muted" style="margin-top:6px">Abra o app da loja e copie o que aparece.${tx ? ' O app usa o “limite disponível” para acertar quanto de cada parcela é produto e quanto é juros.' : ''}</p>
    <div class="grid2"><div><label class="l">Limite total</label><input class="f" id="ll-t" inputmode="decimal" value="${v(c.limite)}" placeholder="R$ 0,00"></div><div><label class="l">Limite disponível hoje</label><input class="f" id="ll-d" inputmode="decimal" value="" placeholder="${c.limDisp ? v(c.limDisp.valor) : 'R$ 0,00'}"></div></div>
    ${c.limiteEmp > 0 ? `<label class="l">Limite do dinheiro emprestado</label><input class="f" id="ll-e" inputmode="decimal" value="${v(c.limiteEmp)}" placeholder="R$ 0,00">` : ''}
    ${tx ? `<details style="margin-top:10px"><summary class="small" style="cursor:pointer;color:var(--acc2);font-weight:600;list-style:none">${ti('chevron-down', 14, 'style="vertical-align:-2px"')} Juros ao mês</summary><input class="f" id="ll-x" inputmode="decimal" value="${String(tx).replace('.', ',')}" style="margin-top:6px"><div class="tiny" style="margin-top:4px">Está no contrato de cada compra (Shopee: 11,25%).</div></details>` : ''}
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="ll-ok">Salvar</button></div>`);
  s.querySelector('#ll-ok').onclick = () => { const n = id => { const e = s.querySelector(id); if (!e || !e.value.trim()) return null; const x = Math.abs(P.money(e.value)); return isNaN(x) ? null : r2(x); };
    const t = n('#ll-t'), d = n('#ll-d'), x = n('#ll-x'), le = n('#ll-e'); if (le != null && le > 0) c.limiteEmp = le; if (t != null) c.limite = t; if (d != null) c.limDisp = { valor: d, data: today() };
    if (x != null && s.querySelector('#ll-x') && Math.abs(x - tx) > 0.001) c.taxa = x;
    c.upd = Date.now(); save(); s.remove(); render(); toast('Limite atualizado'); };
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-credab]'); if (a && V.tab === 'ajustes') { V.credAb = V.credAb === a.dataset.credab ? null : a.dataset.credab; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const l = e.target.closest('[data-credlim]'); if (l) { limiteLoja(conta(l.dataset.credlim)); return; }
  const m = e.target.closest('[data-mclim]'); if (m && V.tab === 'ajustes') { limiteMC(m.dataset.mclim); return; }
  const mn = e.target.closest('[data-mcnovo]'); if (mn) { e.stopPropagation(); mcTipoSheet(mn.dataset.mcnovo); return; }
  const mcc = e.target.closest('[data-mcc]'); if (mcc) { e.stopPropagation(); const c = S.contratos.find(x => x.id === mcc.dataset.mcc); if (c) detalheContrato(c); return; }
  const v = e.target.closest('[data-credver]'); if (v) { limpaFiltros(); V.fConta = v.dataset.credver; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
  const mv = e.target.closest('[data-mcver]'); if (mv) { e.stopPropagation(); abreMC(mv.dataset.mcver); return; }
});
function ligaGrupo(g) {
  if ($('#g-add')) $('#g-add').onclick = () => (g === 'conta' || g === 'cartao') ? novoPorBancoSheet() : editarConta(null, g);
  if ($('#g-lanc')) $('#g-lanc').onclick = () => g === 'cartao' ? compraCartao() : g === 'credito' ? credAppSheet() : editarTx(null, { sinal: -1 });
  if ($('#g-ord')) $('#g-ord').onclick = () => { V.ordenar = !V.ordenar; render(); };
  document.querySelectorAll('[data-ord]').forEach(x => x.onclick = () => {
    const [id, d] = x.dataset.ord.split('|'), c = conta(id), irmas = ordemContas(ativas().filter(o => grupoDe(o) === grupoDe(c) && o.dono === c.dono));
    irmas.forEach((o, i) => o.ordem = i); const i = irmas.indexOf(c), j = i + +d; if (j < 0 || j >= irmas.length) return;
    [irmas[i].ordem, irmas[j].ordem] = [irmas[j].ordem, irmas[i].ordem]; const ag = Date.now(); irmas.forEach(o => o.upd = ag); save(false); render();
  });
}
// ---- Menu › Categorias: gastos e entradas, com gasto do mês, limite, ordem e arquivadas
function secCats() {
  const tipo = V.catAba || 'despesa', L = S.cats[tipo], mk = mkey(today());
  const tot = {}; for (const t of live()) if (t.tipo === tipo && t.cat && mesDe(t) === mk && filtraQuem(t)) tot[t.cat] = (tot[t.cat] || 0) + Math.abs(t.valor);
  const ativos = L.map((c, i) => [c, i]).filter(([c]) => !c.arq), arq = L.map((c, i) => [c, i]).filter(([c]) => c.arq);
  const linha = ([c, i]) => { const g = tot[c.nome] || 0, lim = tipo === 'despesa' && S.orc[c.nome], pc = lim ? Math.min(100, g / lim * 100) : 0;
    return V.ordenarCat ? `<div class="it" style="cursor:default">${catIc(tipo, c.nome, 36)}<div class="mid"><div class="t">${esc(c.nome)}</div></div><button class="iconbtn" data-cord="${i}|-1" aria-label="Subir">${ti('chevron-up', 18)}</button><button class="iconbtn" data-cord="${i}|1" aria-label="Descer">${ti('chevron-down', 18)}</button></div>`
    : `<div class="it" data-ecat="${i}">${catIc(tipo, c.nome, 40)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${tipo === 'despesa' ? esc(c.subs.length ? c.subs.length + (c.subs.length > 1 ? ' subcategorias' : ' subcategoria') : 'Sem subcategorias') : ''}</div></div><div class="val small">${g ? esc(brl0(g)) : '<span class="tiny">—</span>'}<div class="tiny">${MESC[+mk.slice(5) - 1]}</div></div></div>`; };
  return `<div class="seg" style="margin-bottom:12px">${[['despesa', 'Gastos'], ['receita', 'Entradas'], ['entdivida', 'Dívidas']].map(([k, n]) => `<button class="${tipo === k ? 'on' : ''}" data-cataba="${k}">${n}</button>`).join('')}</div>
    <div class="row" style="gap:8px;margin-bottom:12px"><button class="btn pri" id="nova-cat" style="flex:1">${ti('plus', 16)} Nova categoria</button><button class="btn" id="cat-ord">${ti(V.ordenarCat ? 'check' : 'arrows-sort', 16)} ${V.ordenarCat ? 'Pronto' : 'Ordenar'}</button></div>
    <div class="card" style="padding:4px 14px"><div class="list">${ativos.map(linha).join('')}</div></div>
    ${!V.ordenarCat ? '<p class="tiny" style="margin:6px 2px">A ordem daqui é a ordem da grade na hora de escolher.</p>' : ''}
    ${arq.length ? `<div class="dayh">Arquivadas</div><div class="card" style="padding:4px 14px"><div class="list">${arq.map(linha).join('')}</div></div>` : ''}`;
}
// ---- Menu › Família: quem tem acesso, convites e sincronização
function secFamilia() {
  if (!logadoOk() || !S.fam) return `<div class="card"><h2>${ti('users', 18, 'style="vertical-align:-3px"')} Família</h2><p class="small muted" style="margin-top:-4px">Os dados estão só neste celular. Entre com o seu e-mail para criar a família na nuvem ou entrar numa com código de convite.</p></div>` + (window.firebase ? cardSync() : '');
  const F = SYNC.fam || { membros: {} }, admin = F.admin === meuUid(), M = Object.entries(F.membros || {}), CV = SYNC.convites || [];
  const av = (pid, email) => { const cl = corPessoa(pid) || 'p1'; return `<div class="avatar" style="width:36px;height:36px;flex:none;background:var(--${cl}bg);color:var(--${cl})">${esc((pnome(pid) || email || '?')[0].toUpperCase())}</div>`; };
  return `<div class="card"><div class="row between"><div><h2 style="margin:0">${esc(F.nome || 'Família')}</h2><div class="tiny">${M.length} ${M.length > 1 ? 'pessoas com acesso' : 'pessoa com acesso'}</div></div>${admin ? `<button class="btn pri sm" id="fm-conv">${ti('user-plus', 16)} Convidar</button>` : ''}</div>
    <div class="list" style="margin-top:8px">${M.map(([u, m]) => `<div class="it" style="cursor:default">${av(m.pessoa, m.email)}<div class="mid"><div class="t">${esc(m.pessoa ? pnome(m.pessoa) : m.email)}${u === F.admin ? ' <span class="tag acc">admin</span>' : ''}</div><div class="s">${esc(m.email || '')}${u === meuUid() ? ' · este celular' : ''}</div></div>${admin && u !== meuUid() ? `<button class="linkbtn" data-fmrem="${u}" style="color:var(--red)">Tirar</button>` : ''}</div>`).join('')}
    ${CV.map(c => `<div class="it" style="cursor:default">${av(c.pessoa, '')}<div class="mid"><div class="t">${esc(c.pessoaNome || pnome(c.pessoa))}</div><div class="s">Convite ${esc(c.id)} · vale até ${new Date(c.expira).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div></div><button class="linkbtn" data-fmcv="${c.id}">Enviar</button>${admin ? `<button class="linkbtn" data-fmcanc="${c.id}" style="color:var(--red)">Cancelar</button>` : ''}</div>`).join('')}</div></div>
  ${SEC_SOU()}
  ${cardSync()}
  ${!admin ? `<button class="btn full" id="fm-sair" style="color:var(--red)">${ti('door-exit', 16)} Sair da família neste login</button>` : ''}`;
}
const SEC_SOU = () => S.pessoas.length > 1 ? `<div class="card"><h2>Este celular é de</h2><div class="seg">${S.pessoas.map(p => `<button class="${p.id === S.eu ? 'on' : ''}" data-souu="${p.id}">${esc(pnome(p.id))}</button>`).join('')}</div></div>` : '';
async function carregaConvites() {
  if (!SYNC.db || !S.fam || !logadoOk()) return;
  try { const q = await SYNC.db.collection('convites').where('fam', '==', S.fam).where('usado', '==', false).get(); const ag = Date.now();
    SYNC.convites = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(c => c.expira > ag); if (V.maisSec === 'sync') renderSuave(true); } catch (e) {}
}
function linkConvite(cod) { return location.origin + location.pathname + '?convite=' + cod; }
function enviaConvite(c) {
  const link = linkConvite(c.id), msg = `Oi! Te convidei para a ${c.nomeFam || 'nossa família'} no GeMa, o app de finanças da família.\n\n1. Abra: ${link}\n2. Crie o seu login com e-mail e senha\n3. Use o código GEMA-${c.id}\n\nO código vale por 48 horas.`;
  const s = sheet(`<h2>Convite para ${esc(c.pessoaNome || 'a família')}</h2><div class="codigo-grande">GEMA-${esc(c.id)}</div><p class="tiny" style="text-align:center;margin-top:0">Vale por 48 horas · só pode ser usado uma vez</p>
    <a class="btn pri full" id="cv-wa" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ti('brand-whatsapp', 18)} Enviar pelo WhatsApp</a>
    <button class="btn full" id="cv-copia" style="margin-top:8px">${ti('copy', 16)} Copiar mensagem</button>
    <button class="btn full" data-fechar style="margin-top:8px;background:none">Fechar</button>`);
  s.querySelector('#cv-copia').onclick = async () => { try { await navigator.clipboard.writeText(msg); toast('Mensagem copiada'); } catch (e) { toast('Não deu para copiar. Use o WhatsApp.'); } };
}
function convidarSheet() {
  const naoEntraram = S.pessoas.filter(p => !Object.values((SYNC.fam || {}).membros || {}).some(m => m.pessoa === p.id));
  let quem = naoEntraram[0] ? naoEntraram[0].id : 'nova';
  const s = sheet(`<h2>Convidar para a família</h2><label class="l">Quem vai entrar</label>
    <div class="seg st" id="cv-quem">${naoEntraram.map(p => `<button data-cq="${p.id}" class="${p.id === quem ? 'on' : ''}">${esc(pnome(p.id))}</button>`).join('')}<button data-cq="nova" class="${quem === 'nova' ? 'on' : ''}">Outra pessoa</button></div>
    <div id="cv-nw" style="${quem === 'nova' ? '' : 'display:none'}"><label class="l">Nome</label><input class="f" id="cv-nome" placeholder="Como chamar"></div>
    <p class="tiny">O app cria um código de 6 letras e números que vale por 48 horas. A pessoa cria o login dela e usa o código.</p>
    <div class="grid2" style="margin-top:10px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="cv-ok">Gerar convite</button></div>`);
  s.querySelectorAll('[data-cq]').forEach(x => x.onclick = () => { quem = x.dataset.cq; s.querySelectorAll('[data-cq]').forEach(y => y.classList.toggle('on', y === x)); s.querySelector('#cv-nw').style.display = quem === 'nova' ? '' : 'none'; });
  s.querySelector('#cv-ok').onclick = async () => {
    let pid = quem;
    if (quem === 'nova') { const n = s.querySelector('#cv-nome').value.trim(); if (!n) { toast('Escreva o nome'); return; } pid = novaPessoaId(); S.pessoas.push({ id: pid, nome: n, aliases: [n] }); S.pessoasUpd = Date.now(); save(false); }
    const cod = codigoConvite(), agora = Date.now();
    const d = { fam: S.fam, nomeFam: (SYNC.fam || {}).nome || 'família', pessoa: pid, pessoaNome: pnome(pid), por: meuUid(), criado: agora, expira: agora + 48 * 3600e3, usado: false };
    try { await SYNC.db.collection('convites').doc(cod).set(d); s.remove(); SYNC.convites = (SYNC.convites || []).concat([Object.assign({ id: cod }, d)]); render(); enviaConvite(Object.assign({ id: cod }, d)); }
    catch (e) { toast(e && e.code === 'permission-denied' ? 'Sem permissão para convidar' : 'Sem internet agora'); }
  };
}
function ligaFamilia() {
  if (!S.fam || !logadoOk()) return;
  if (!SYNC.convitesLidos) { SYNC.convitesLidos = true; carregaConvites(); }
  if ($('#fm-conv')) $('#fm-conv').onclick = convidarSheet;
  document.querySelectorAll('[data-fmcv]').forEach(x => x.onclick = () => enviaConvite((SYNC.convites || []).find(c => c.id === x.dataset.fmcv)));
  document.querySelectorAll('[data-fmcanc]').forEach(x => x.onclick = () => confirma('Cancelar este convite?', async () => { try { await SYNC.db.collection('convites').doc(x.dataset.fmcanc).delete(); SYNC.convites = (SYNC.convites || []).filter(c => c.id !== x.dataset.fmcanc); render(); toast('Convite cancelado'); } catch (e) { toast('Não deu certo agora'); } }, 'Cancelar convite'));
  document.querySelectorAll('[data-fmrem]').forEach(x => x.onclick = () => { const m = ((SYNC.fam || {}).membros || {})[x.dataset.fmrem] || {};
    confirma(`Tirar o acesso de ${m.pessoa ? pnome(m.pessoa) : m.email}? Os lançamentos que essa pessoa fez continuam.`, async () => { try { await famRef().update({ ['membros.' + x.dataset.fmrem]: firebase.firestore.FieldValue.delete() }); toast('Acesso tirado'); } catch (e) { toast('Não deu certo agora'); } }, 'Tirar acesso'); });
  if ($('#fm-sair')) $('#fm-sair').onclick = () => confirma('Sair da família? Este celular para de sincronizar e os dados ficam só aqui.', async () => {
    try { await famRef().update({ ['membros.' + meuUid()]: firebase.firestore.FieldValue.delete() }); await SYNC.db.collection('users').doc(meuUid()).set({ fam: null }); } catch (e) {}
    paraSync(); S.fam = null; SYNC.famOk = false; salvaLocal(); await firebase.auth().signOut(); render(); }, 'Sair');
}
// ---- Mais: menu principal
// Menu › Regras automáticas: categoria por nome (busca, filtro, tocar para trocar) e nomes dos estabelecimentos
function secRegras() {
  const aba = V.regAba || 'cats', R = S.regras.filter(r => r.user).sort((a, b) => (b.upd || 0) - (a.upd || 0));
  const grp = r => r.tipo === 'despesa' ? 'desp' : r.tipo === 'receita' ? 'rec' : 'out', ft = V.regTipo || '';
  const N = { desp: R.filter(r => grp(r) === 'desp').length, rec: R.filter(r => grp(r) === 'rec').length, out: R.filter(r => grp(r) === 'out').length };
  const AP = Object.entries(S.apelidos || {}).filter(([, a]) => a && a.nome).sort((a, b) => b[1].upd - a[1].upd);
  const valR = r => r.tipo === 'pagdivida' || r.tipo === 'transf' || r.tipo === 'neutro' ? `${r.tipo}|${r.tipo === 'neutro' ? r.cat || '' : ''}|` : `${r.tipo}|${r.cat || ''}|${r.tipo === 'despesa' ? r.sub || '' : ''}`;
  let h = `<div class="seg" style="margin-bottom:10px"><button class="${aba === 'cats' ? 'on' : ''}" data-regaba="cats">Categorias ${R.length}</button><button class="${aba === 'nomes' ? 'on' : ''}" data-regaba="nomes">Nomes ${AP.length}</button></div>
    <div class="busca" style="margin-bottom:10px"><span>${ti('search', 17)}</span><input id="rg-q" placeholder="${aba === 'cats' ? 'Buscar estabelecimento ou categoria' : 'Buscar nome'}" autocomplete="off"></div>`;
  if (aba === 'cats') {
    h += `<div class="chips" style="margin-bottom:10px">${[['', 'Todas', R.length], ['desp', 'Gastos', N.desp], ['rec', 'Entradas', N.rec], ['out', 'Outras', N.out]].filter(([k, , n]) => !k || n).map(([k, n, q]) => `<button class="chip ${ft === k ? 'on' : ''}" data-regtipo="${k}">${n} ${q}</button>`).join('')}</div>`;
    const L = R.filter(r => !ft || grp(r) === ft);
    h += L.length ? `<div class="menu" id="rg-lista">${L.map(r => { const v = valR(r); return `<div class="linha" data-eregra="${esc(r.k)}" data-q="${esc(P.norm(r.k + ' ' + rotuloClass(v)))}" style="cursor:pointer">${iconeClass(v, 32)}<div class="mid"><div class="t" style="font-weight:500">${esc(r.k)}</div><div class="s">${esc(rotuloClass(v))}</div></div>${ti('pencil', 16, 'style="color:var(--tx3)"')}</div>`; }).join('')}</div>` : '<div class="card empty small">Nenhuma regra ainda. Elas aparecem quando você corrige a categoria de um lançamento.</div>';
    h += `<p class="tiny" style="margin:8px 4px 0">Toque para trocar a categoria (vale para os próximos lançamentos) ou apagar a regra. Mais ${S.regras.filter(r => !r.user).length} regras prontas (Copel, Sanepar, posto, padaria…).</p>`;
  } else {
    h += AP.length ? `<div class="menu" id="rg-lista">${AP.map(([k, a]) => `<div class="linha" data-dapel="${esc(k)}" data-q="${esc(P.norm(a.nome + ' ' + k))}" style="cursor:pointer">${icBox('pencil', '#6D5FD9', 32)}<div class="mid"><div class="t" style="font-weight:500">${esc(a.nome)}</div><div class="s">No extrato: ${esc(k)}</div></div>${ti('trash', 16, 'style="color:var(--tx3)"')}</div>`).join('')}</div>` : '<div class="card empty small">Nenhum ainda.</div>';
    h += `<p class="tiny" style="margin:8px 4px 0">Criados quando você troca o nome de um lançamento e escolhe “sempre chamar assim”. Toque para apagar (os lançamentos já renomeados ficam como estão).</p>`;
  }
  return h;
}
function editarRegra(k) {
  const r = S.regras.find(x => x.user && x.k === k); if (!r) return;
  const v = r.tipo === 'pagdivida' || r.tipo === 'transf' ? `${r.tipo}||` : `${r.tipo}|${r.cat || ''}|${r.tipo === 'despesa' ? r.sub || '' : ''}`;
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><h2 style="margin:0">${esc(k)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <div class="menu"><div class="linha">${iconeClass(v, 34)}<div class="mid"><div class="tiny">Categoria</div><div class="t" style="font-weight:500">${esc(rotuloClass(v))}</div></div></div></div>
    <div class="grid2" style="margin-top:14px"><button class="btn danger" id="rg-del">${ti('trash', 16)} Apagar regra</button><button class="btn pri" id="rg-troca">Trocar categoria</button></div>`);
  s.querySelector('#rg-troca').onclick = () => { s.remove(); escolheClass(v, { nome: k, sugestao: null, aoEscolher: nv => { aprendeRegra(k, nv); save(); render(); toast('Regra atualizada'); } }); };
  s.querySelector('#rg-del').onclick = () => { s.remove(); S.regras = S.regras.filter(x => !(x.user && x.k === k)); marcaApagado('regras', P.norm(k)); save(); render(); toast('Regra apagada'); };
}
document.addEventListener('click', e => {
  const ra = e.target.closest('[data-regaba]'); if (ra) { V.regAba = ra.dataset.regaba; render(); return; }
  const rt = e.target.closest('[data-regtipo]'); if (rt) { V.regTipo = rt.dataset.regtipo; render(); return; }
  const er = e.target.closest('[data-eregra]'); if (er) { editarRegra(er.dataset.eregra); return; }
});
document.addEventListener('input', e => { if (e.target.id !== 'rg-q') return; const Q = P.norm(e.target.value); document.querySelectorAll('#rg-lista [data-q]').forEach(x => x.style.display = !Q || x.dataset.q.includes(Q) ? '' : 'none'); });
// V68.4: o Menu (botão da barra) abre de baixo com tudo que não é diário, em grupos. A mesma lista serve de página (Mais) se alguém chegar nela.
function menuCorpo(lastB) {
  const cor = !SYNC.on ? 'var(--tx3)' : SYNC.estado === 'erro' ? 'var(--red)' : 'var(--grn)';
  const quando = SYNC.ultimo ? Math.max(0, Math.round((Date.now() - SYNC.ultimo) / 60000)) : null;
  const it = (ir, ic, cor2, t, sub, dir = '') => `<div class="linha" data-menuir="${ir}" style="cursor:pointer">${icBox(ic, cor2, 32)}<div class="mid"><div class="t" style="font-weight:500${ir === 'act:zerar' ? ';color:var(--red)' : ''}">${t}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>${dir}${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div>`;
  const av = (p, bg, fg) => `<div class="avatar" style="width:38px;height:38px;background:${bg};color:${fg};border:2px solid var(--card)">${esc((p.nome || '?')[0].toUpperCase())}</div>`;
  const gt = t => `<div class="grupo-t">${t}</div>`;
  const acima = cartoesAcimaLimite(), acC = acima.filter(x => x.c.tipo === 'cartao').length, acL = acima.length - acC;
  const alerta = n => n ? `<span class="tag red" style="margin-right:6px">${n} acima do limite</span>` : '';
  const ctE = (S.contratos || []).filter(c => (V.quem === 'all' || c.dono === V.quem) && !ehMC(c) && c.tipo !== 'fgts' && !(c.total > 0 && c.pagas >= c.total));
  const restaE = ctE.reduce((a, c) => a + (restoContrato(c) || 0), 0);
  const nA = saudeItens().A.length;
  return `<div class="menu" style="padding:12px 13px" data-menuir="sec:sync"><div class="row" style="gap:12px;cursor:pointer"><div class="row" style="gap:0">${S.pessoas.slice(0, 3).map((p, i) => `<div style="${i ? 'margin-left:-10px' : ''}">${av(p, `var(--${corPessoa(p.id) || 'p1'}bg)`, `var(--${corPessoa(p.id) || 'p1'})`)}</div>`).join('')}</div>
    <div style="flex:1"><div style="font-weight:600">${esc((SYNC.fam && SYNC.fam.nome) || 'Família')}</div><div class="tiny" style="color:${cor}">${SYNC.on ? (SYNC.estado === 'erro' ? 'Erro na sincronização' : quando != null ? 'Sincronizado há ' + (quando < 1 ? 'menos de 1 min' : quando + ' min') : 'Sincronizando…') + ' · convidar e acessos' : 'Dados só neste celular · toque para entrar'}</div></div>${ti('chevron-right', 16, 'style="color:var(--tx3)"')}</div></div>
  ${gt('Contas e crédito')}<div class="menu">
    ${it('sec:g-conta', 'building-bank', GRUPOS.conta.cor, 'Contas', resumoGrupo('conta'))}
    ${it('sec:g-cartao', 'credit-card', GRUPOS.cartao.cor, 'Cartões de crédito', resumoGrupo('cartao'), alerta(acC))}
    ${it('sec:g-credito', 'shopping-bag', GRUPOS.credito.cor, 'Crédito em app e loja', resumoGrupo('credito'), alerta(acL))}
    ${it('sec:g-emprest', 'home-dollar', '#8D6E63', 'Empréstimos e financiamentos', ctE.length ? ctE.length + (ctE.length > 1 ? ' contratos' : ' contrato') + ' · ' + brl0(restaE) + ' a pagar' : 'Bancos, financiamentos e pessoas')}
    ${S.contas.some(c => c.arquivada) ? it('sec:arquivadas', 'archive', '#8D9584', 'Arquivadas', S.contas.filter(c => c.arquivada).length + ' · histórico guardado') : ''}</div>
  ${gt('Planejar')}<div class="menu">
    ${it('tab:contas', 'calendar-dollar', '#2F6DB5', 'Contas do mês', 'O que vence e o que entra, contas fixas')}
    ${it('tab:dividas', 'file-invoice', '#D2487A', 'O que devemos', 'Total de cartões, crédito e empréstimos')}
    ${it('tab:metas', 'target', '#D2487A', 'Metas e orçamento', 'Metas, limites e envelopes')}
    ${it('tab:ano', 'chart-bar', '#6D5FD9', 'Ano', 'Mês a mês, entradas e saídas')}</div>
  ${gt('Organizar')}<div class="menu">
    ${it('sec:cats', 'category', '#3F8A14', 'Categorias e ícones', 'Subcategorias, ícones e cores')}
    ${it('sec:regras', 'wand', '#6D5FD9', 'Regras automáticas', S.regras.filter(r => r.user).length + ' nomes aprendidos')}
    ${it('sec:transf', 'arrows-left-right', '#2F6DB5', 'Transferências', 'CPF, MEI e reclassificar')}
    ${it('sec:pessoas', 'users', '#D2487A', 'Pessoas', 'Nomes no Pix e e-mail do login')}</div>
  ${gt('Dados')}<div class="menu">
    ${it('tab:importar', 'file-upload', '#3F8A14', 'Importar extrato ou fatura', 'OFX, CSV, PDF ou print')}
    ${it('sec:saude', 'heartbeat', nA ? '#C98A00' : '#3F8A14', 'Saúde dos dados', nA ? nA + (nA > 1 ? ' itens' : ' item') + ' para olhar' : 'Tudo certo', nA ? `<span class="tag amb" style="margin-right:6px">${nA}</span>` : '')}
    ${it('sec:hist', 'history', '#6D5FD9', 'Histórico', 'Quem mudou o quê e desfazer')}
    ${it('sec:backup', 'cloud-download', '#5E6656', 'Backup em arquivo', 'Último: ' + esc(lastB))}
    <div class="linha">${icBox('moon', '#5E6656', 32)}<div class="mid"><div class="t" style="font-weight:500">Tema</div></div><div class="seg mini" style="margin:0;width:auto">${[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Auto']].map(([k, n]) => `<button class="${temaAtual() === k ? 'on' : ''}" data-tema="${k}">${n}</button>`).join('')}</div></div>
    ${it('act:recomecar', 'sparkles', '#3F6B12', 'Recomeçar do zero', 'Backup, apagar, conferir e configurar')}
    ${it('act:zerar', 'trash', '#D6404A', 'Apagar dados', SYNC.on ? 'Apaga nos dois celulares' : '')}</div>
  <p class="tiny" style="text-align:center;margin-top:16px">GeMa · versão ${typeof VERSAO === 'undefined' ? '?' : VERSAO}</p>`;
}
const ultimoBk = () => S.ultimoBackup ? new Date(S.ultimoBackup).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca';
function menuMais(lastB) { return marcaTopo() + `<div class="topo"><div class="ola">Menu</div></div>` + menuCorpo(lastB); }
function menuSheet() {
  document.querySelectorAll('.sheetbg').forEach(x => x.remove());
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><b style="font-size:16px">Menu</b><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button></div>` + menuCorpo(ultimoBk()));
  s.classList.add('menusheet');
  // tema: troca na hora e reabre o menu já com a escolha marcada
  s.querySelectorAll('[data-tema]').forEach(b => b.addEventListener('click', () => setTimeout(menuSheet, 0)));
}
// ir para uma tela a partir do Menu (ou de um aviso do Início): sec = seção do Mais; tab = tela; act = ação
function menuIr(ir) {
  const [k, v] = ir.split(':'); V.voltaPg = null;
  document.querySelectorAll('.sheetbg').forEach(x => x.remove());
  if (k === 'act') { if (v === 'zerar') apagarDados(); else if (v === 'recomecar') recomecarSheet(); return; }
  if (k === 'sec') { V.tab = 'ajustes'; V.maisSec = v; }
  else { V.tab = v; V.maisSec = null; }
  render(); window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-menuir]'); if (m) { e.stopPropagation(); menuIr(m.dataset.menuir); return; }
  if (e.target.closest('[data-menu]')) menuSheet();
});
// ---- Menu › Transferências: CPF de cada um, MEI e reclassificar
function cardTransfAjustes() {
  return `<div class="card"><h2>CPF de cada um</h2><p class="small muted" style="margin-top:-4px">Só os 6 dígitos do meio, como o Nubank e o Mercado Pago mostram no extrato (•••.<b>456.789</b>-••). Com eles, o Pix entre vocês vira transferência mesmo quando o nome não aparece.</p>
    ${S.pessoas.map(p => `<label class="l">${esc(p.nome || 'Pessoa')}</label><input class="f" data-cpf6="${p.id}" inputmode="numeric" maxlength="7" placeholder="456789" value="${esc(p.cpf6 || '')}">`).join('')}</div>
  <div class="card"><h2>MEI ou outro negócio</h2><p class="small muted" style="margin-top:-4px">Textos que aparecem no extrato, como o CNPJ. O MEI fica de fora da família: o que vem dele é receita (“Retirada do MEI”) e o que vai para ele é despesa (“MEI › Aporte”).</p>
    <input class="f" id="mei" value="${esc((S.meiChaves || []).join(', '))}" placeholder="ex.: 12345678, 12.345.678"></div>
  <div class="card"><h2>Reclassificar transferências</h2><p class="small muted" style="margin-top:-4px">Refaz a ligação entre as contas de vocês em todos os lançamentos, usando os dados das contas, o CPF e o nome. Mostra o que muda antes de aplicar.</p>
    <button class="btn full" id="reclass">${ti('refresh', 16)} Ver o que muda</button></div>`;
}
function ligaMais() {
  document.querySelectorAll('[data-cpf6]').forEach(i => i.onchange = () => { const v = i.value.replace(/\D/g, ''); if (v && v.length !== 6) { toast('Use os 6 dígitos do meio'); return; } pessoa(i.dataset.cpf6).cpf6 = v; S.pessoasUpd = Date.now(); IDX = null; pareiaTransf(); save(false); toast('Salvo'); });
  if ($('#reclass')) $('#reclass').onclick = reclassificarTransf;
}
function reclassificarTransf() {
  const antes = JSON.stringify(S.tx), pares = t => t.par || '';
  const snap = new Map(live().map(t => [t.id, t.tipo + '|' + pares(t) + '|' + (t.cat || '')]));
  const agora = Date.now();
  for (const t of S.tx) { if (t.del || t.travado || t.manual) continue; if (t.espTransf && t.palpite) { t.del = true; t.upd = agora; continue; }
    if (t.tipo === 'transf' || ((t.tipo === 'receita' || t.tipo === 'despesa') && !t.cat)) { const c = conta(t.conta); if (!c || ehCart(c)) continue; const cl = P.classify({ desc: t.desc, valor: t.valor, fitid: String(t.id).split('|').slice(1).join('|') }, c, S.regras, S.pessoas);
      if (cl.tipo === 'transf' || t.tipo === 'transf') { if (t.par && !(S.tx.find(x => x.id === t.par) || {}).manual) { delete t.par; delete t.paraConta; delete t.palpite; } if (cl.tipo !== t.tipo && !t.maq) Object.assign(t, { tipo: cl.tipo, cat: cl.cat || '', sub: cl.sub || '' }); } } }
  pareiaTransf();
  const mud = live().filter(t => snap.has(t.id) && snap.get(t.id) !== t.tipo + '|' + pares(t) + '|' + (t.cat || '')), novas = live().filter(t => !snap.has(t.id));
  const virou = mud.filter(t => t.tipo === 'transf').length, saiu = mud.filter(t => t.tipo !== 'transf').length, ligadas = mud.filter(t => t.par).length;
  const s = sheet(`<h2>Reclassificar transferências</h2>${mud.length || novas.length ? `<div class="small" style="margin:4px 0 10px"><div>• ${virou} lançamento(s) passam a ser transferência</div><div>• ${saiu} deixam de ser transferência</div><div>• ${ligadas} ficam ligados à conta certa</div></div>
    <div class="menu" style="max-height:40vh;overflow:auto">${mud.slice(0, 40).map(t => `<div class="linha"><div class="mid"><div class="t" style="font-weight:500">${esc(t.nome || t.desc)}</div><div class="s">${dshort(t.data)} · ${esc((conta(t.conta) || {}).nome || '')} → ${t.tipo === 'transf' ? (t.par && S.tx.find(x => x.id === t.par) ? 'transferência ' + esc((conta(S.tx.find(x => x.id === t.par).conta) || {}).nome || '') : 'transferência sem a outra conta') : esc(TIPOS[t.tipo] || t.tipo)}</div></div><span class="small">${esc(brl(t.valor))}</span></div>`).join('')}</div>`
    : '<p class="small muted">Nada muda: as transferências já estão certas.</p>'}<div class="grid2" style="margin-top:14px"><button class="btn" id="rc-nao">Cancelar</button><button class="btn pri" id="rc-sim" ${mud.length || novas.length ? '' : 'disabled'}>Aplicar</button></div>`);
  let aplicado = false;
  const desfaz = () => { if (!aplicado) { S.tx = JSON.parse(antes); IDX = null; } };
  s.querySelector('#rc-nao').onclick = () => { desfaz(); s.remove(); };
  s.addEventListener('click', e => { if (e.target === s) desfaz(); });
  s.querySelector('#rc-sim').onclick = () => { aplicado = true; const ag = Date.now(); for (const t of S.tx) if (mud.some(m => m.id === t.id) || novas.some(n => n.id === t.id)) t.upd = ag; save(); s.remove(); render(); toast('Transferências reclassificadas'); };
}
document.addEventListener('click', e => { const m = e.target.closest('[data-maissec]'); if (!m || V.tab !== 'ajustes') return; const k = m.dataset.maissec; if (k === 'zerar') { apagarDados(); return; } if (k === 'recomecar') { recomecarSheet(); return; } V.maisSec = k || null; render(); window.scrollTo(0, 0); });
function listaContas(L) {
  const G = [['conta', 'Contas'], ['cartao', 'Cartões de crédito'], ['loja', 'Crédito em lojas e apps'], ['beneficio', 'Benefícios'], ['invest', 'Investimentos']];
  return G.map(([tp, nm]) => { const X = L.filter(c => c.tipo === tp && !(tp === 'invest' && c.daConta && conta(c.daConta))); if (!X.length) return '';
    return `<div class="tiny" style="font-weight:600;text-transform:uppercase;letter-spacing:.05em;margin:10px 0 0">${nm}</div><div class="list">${X.map(c => itemConta(c) + (tp === 'conta' ? cofrinhosDe(c).map(x => itemConta(x, true)).join('') : '')).join('')}</div>`; }).join('');
}
function itemConta(c, dentro) {
  const pp = c.pagaPor && conta(c.pagaPor);
  const sub = dentro ? (c.capital || /^COTAS CAPITAL/.test(P.norm(c.nome)) ? 'Cotas capital' : 'Cofrinho') : (TIPOS_CONTA[c.tipo] || '') + (pp ? ' · paga pela conta ' + pp.nome : '') + (ehCart(c) ? (cobraDe(c) === 'fatura' ? (c.fech ? (+today().slice(8) === c.fech ? ' · hoje é o melhor dia de compra' : ' · melhor dia ' + c.fech) : c.tipo === 'cartao' ? ' · configurar fechamento' : '') : ' · ' + COBRA[cobraDe(c)].toLowerCase()) + (c.limite ? ' · limite ' + brl0(c.limite) : '') : '');
  if (dentro) { const s = saldoConta(c); return `<div class="it" data-editconta="${c.id}" style="padding-left:22px"><div class="ic" style="width:32px;height:32px;background:var(--accbg);color:var(--acc)">${ti(c.capital || /^COTAS CAPITAL/.test(P.norm(c.nome)) ? 'coins' : 'pig', 18)}</div><div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${esc(sub)}</div></div>${s != null ? `<div class="val small">${esc(brl(s))}</div>` : '<span class="tag amb">informar</span>'}</div>`; }
  if (ehCart(c)) {
    const b = blocoCartao(c), A = c.limite ? abertoCartao(c) : null, lim = A ? usoLimite(c, A) : 0, pc = c.limite ? Math.min(100, lim / c.limite * 100) : 0, cb = cobraDe(c);
    const pv = b.prox && b.prox.venc, s2 = [b.nAtr ? `<span style="color:var(--red)">${b.nAtr} vencida${b.nAtr > 1 ? 's' : ''}</span>` : cb === 'prazo' ? `cada compra vence em ${c.prazo || 30} dias${pv ? ' · próx. ' + esc(dshort(pv)) : ''}` : pv ? `${cb === 'fatura' ? 'fatura de ' + esc(MESC[+pv.slice(5, 7) - 1]) + ' · ' : ''}vence ${esc(dshort(pv))}` : c.venc ? 'vence dia ' + c.venc : c.tipo === 'cartao' ? '<span style="color:var(--amb)">configurar vencimento</span>' : '',
      c.limite ? 'livre ' + esc(brl0(c.limite - lim)) + (c.tipo === 'cartao' ? ' de ' + esc(brl0(c.limite)) : '') : ''].filter(Boolean).join(' · ');
    return `<div class="it" data-cartaod="${c.id}" style="flex-wrap:wrap">${logoBanco(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s" style="white-space:normal">${s2}</div></div><div style="text-align:right"><div class="val small">${esc(brl(b.tot))}</div><div class="tiny">${b.tot > 0.004 ? 'a pagar' : 'nada a pagar'}</div></div>
      ${c.limite ? `<div class="limbar ${pc >= 95 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="flex-basis:100%;margin:8px 0 0 52px;height:5px"><i style="width:${pc.toFixed(1)}%"></i></div>` : ''}</div>`;
  }
  const s = ['conta', 'invest', 'beneficio'].includes(c.tipo) ? saldoConta(c) : null, ue = ['conta', 'beneficio'].includes(c.tipo) ? ultimoExtrato(c) : null, velho = ue && P.diffDias(today(), ue) > 15;
  const sub2 = c.tipo === 'beneficio' ? pnome(c.dono) : c.tipo === 'conta' ? '' : sub;
  const cf = s != null && !c.oculta ? conferido(c) : null, dc = cf && cf.data ? P.diffDias(today(), cf.data) : 999;
  const conf = !cf ? '' : cf.dif ? '<span style="color:var(--red);font-weight:600">não bate</span>' : dc <= 7 ? `conferido ${esc(dshort(cf.data))}` : `<span style="color:var(--amb);font-weight:600">${dc >= 999 ? 'sem conferir' : 'sem conferir há ' + dc + ' dias'}</span>`;
  return `<div class="it" data-editconta="${c.id}">${logoBanco(c)}<div class="mid"><div class="t">${esc(c.nome)}</div><div class="s">${[esc(sub2), conf, ue && velho ? `<span style="color:var(--amb);font-weight:600">último extrato ${esc(dshort(ue))}</span>` : ''].filter(Boolean).join(' · ')}</div></div>${s != null ? `<div class="val small ${s < 0 ? 'neg' : ''}">${esc(brl(s))}</div>` : `<span style="color:var(--tx3)">${ic('right', 'width="18" height="18"')}</span>`}</div>`;
}
document.addEventListener('click', e => {
  const s = e.target.closest('[data-souu]'); if (s) { S.eu = s.dataset.souu; save(false); render(); }
  const da = e.target.closest('[data-dapel]'); if (da) { const k = da.dataset.dapel; confirma('Parar de renomear “' + k + '”?', () => { S.apelidos[k] = { nome: '', upd: Date.now() }; save(false); render(); }, 'Apagar'); return; }
  const r = e.target.closest('[data-dregra]'); if (r) confirma('Apagar a regra “' + r.dataset.dregra + '”?', () => { S.regras = S.regras.filter(x => !(x.user && x.k === r.dataset.dregra)); marcaApagado('regras', P.norm(r.dataset.dregra)); save(false); render(); }, 'Apagar');
  const c = e.target.closest('[data-ecat]'); if (c) editarCat(+c.dataset.ecat, V.catAba || 'despesa');
});

function iconeDeImagem(f) { return new Promise((ok, err) => { const img = new Image(); img.onerror = err; img.onload = () => {
  const S2 = 128, cv = document.createElement('canvas'); cv.width = cv.height = S2; const g = cv.getContext('2d'); const k = Math.max(S2 / img.width, S2 / img.height);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, (S2 - img.width * k) / 2, (S2 - img.height * k) / 2, img.width * k, img.height * k); let u = cv.toDataURL('image/png'); if (u.length > 30000) u = cv.toDataURL('image/jpeg', .88); URL.revokeObjectURL(img.src); ok(u); };
  img.src = URL.createObjectURL(f); }); }
// detalhe de uma conta (cartão colorido, cofrinhos, dados para reconhecer Pix, aparência)
const CORES_BANCO = ['#820AD1', '#3E8E2F', '#009EE3', '#FF7A00', '#1F4E9C', '#E3262E', '#EE4D2D', '#F2416B', '#E6007E', '#2B2B2B', '#0E9AA7', '#607D8B'];
// detalhe de cartão / crédito em loja: limite, fatura ou parcelas da vez, melhor dia e próximos meses
// pagar a fatura à mão: o pagamento sai da conta, as compras do mês ficam pagas e o que passou do valor da fatura vira juros e multa
const tolDesc = T => Math.max(5, r2(T * 0.03));
function pagarFaturaSheet(c, mk0) {
  const hoje = today(), abertas = m => live().filter(t => t.conta === c.id && naFatura(t) && mesDe(t) === m && !t.pagoEm && !t.juros && t.valor < 0 && (t.aberto || (t.venc && t.venc >= hoje) || (t.venc && t.venc < hoje)));
  const meses = [...new Set(live().filter(t => t.conta === c.id && naFatura(t) && !t.pagoEm && !t.juros && t.valor < 0 && t.venc).map(mesDe))].sort().filter(m => abertas(m).length);
  if (!meses.length) { toast('Nada em aberto em ' + c.nome); return; }
  // v69.3: sem mês escolhido, abre na mais antiga em aberto (a atrasada primeiro)
  let mk = mk0 && meses.includes(mk0) ? mk0 : (meses.find(m => m < mkey(hoje)) || meses.find(m => m >= mkey(hoje)) || meses[0]);
  const ult = live().filter(t => t.cartao === c.id && t.valor < 0 && CONTA_TR.includes((conta(t.conta) || {}).tipo)).sort((a, b) => b.data.localeCompare(a.data))[0]; // v69.4: a conta que paga pode mudar: vem a do último pagamento
  const contas = ativas().filter(x => x.tipo === 'conta').sort((a, z) => (a.dono === c.dono ? 0 : 1) - (z.dono === c.dono ? 0 : 1)), pad = (c.pagaPor && contas.find(x => x.id === c.pagaPor)) || (ult && contas.find(x => x.id === ult.conta)) || contas.find(x => x.dono === c.dono) || contas[0];
  const tot = m => r2(abertas(m).reduce((a, t) => a - t.valor, 0)), dI = m => somaDI(descImport(c, m)), venc = m => abertas(m).reduce((v, t) => !v || (t.venc && t.venc < v) ? t.venc : v, '');
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Pagar fatura · ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <label class="l">Fatura</label><select class="f" id="pf-mes">${meses.map(m => `<option value="${m}" ${m === mk ? 'selected' : ''}>${esc(MES[+m.slice(5) - 1])}${m.slice(0, 4) !== hoje.slice(0, 4) ? ' ' + m.slice(0, 4) : ''} · ${esc(brl(tot(m)))}</option>`).join('')}</select>
    <div class="grid2"><div><label class="l">Valor pago (R$)</label><input class="f" id="pf-v" inputmode="decimal"></div><div><label class="l">Data</label><input class="f" id="pf-d" type="date" value="${hoje}"></div></div>
    <label class="l">Pago com</label><select class="f" id="pf-c"><option value="">Não lançar a saída da conta</option>${contas.map(x => `<option value="${x.id}" ${pad && x.id === pad.id ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
    <div class="card" id="pf-res" style="margin:10px 0 0;padding:10px 12px"></div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="pf-ok">Confirmar</button></div>`);
  const q = x => s.querySelector(x), val = () => Math.abs(P.money(q('#pf-v').value)) || 0;
  let difTipo = ''; // '', 'juros' ou 'falta': o que fazer com o que o pagamento tem a mais que as compras do app
  const banco = m => (c.confere || {})[m], tipoDif = () => difTipo || 'juros';
  const descOk = (T, dif, D, m) => dif < -0.009 && (-dif <= tolDesc(T) || difTipo === 'desc' || !difTipo && D <= venc(m) && -dif <= T * 0.15); // v69.4: além da tolerância, pergunta (antes do vencimento e até 15% já vem marcado como desconto)
  const calc = () => { const m0 = q('#pf-mes').value, T = tot(m0), DI0 = dI(m0), V = val(), dif = r2(V + DI0 - T), atraso = q('#pf-d').value > venc(m0), dt = tipoDif(m0, V, T), bk = banco(m0), alem = dif < -0.009 && -dif > tolDesc(T);
    q('#pf-res').innerHTML = `<div class="row between small"><span>Compras da fatura</span><b>${esc(brl(T))}</b></div>${DI0 > 0.009 ? `<div class="row between small" style="color:var(--grn)"><span>Desconto da fatura (já lançado)</span><b>− ${esc(brl(DI0))}</b></div>` : ''}<div class="row between small"><span>Pago</span><b>${esc(brl(V))}</b></div>` +
      (alem ? `<div class="tiny" style="margin:6px 0 4px">Pagou ${esc(brl(-dif))} a menos. O que foi essa diferença?</div><div class="seg" style="margin:0 0 8px"><button type="button" data-pf-dt="desc" class="${descOk(T, dif, q('#pf-d').value, m0) ? 'on' : ''}">Desconto por adiantar</button><button type="button" data-pf-dt="parcial" class="${descOk(T, dif, q('#pf-d').value, m0) ? '' : 'on'}">Falta pagar</button></div>` : '') +
      (descOk(T, dif, q('#pf-d').value, m0) ? `<div class="row between small" style="color:var(--grn)"><span>Desconto</span><b>${esc(brl(-dif))}</b></div><div class="tiny">Fatura inteira paga. A diferença vira desconto e não conta como entrada.</div>` : dif > 0.009 ? `<div class="seg" style="margin:4px 0 8px"><button type="button" data-pf-dt="juros" class="${dt === 'juros' ? 'on' : ''}">É juros e multa</button><button type="button" data-pf-dt="falta" class="${dt === 'falta' ? 'on' : ''}">Falta lançar compra</button></div>${dt === 'juros' ? `<div class="row between small" style="color:var(--red)"><span>${atraso ? 'Juros e multa por atraso' : 'Juros e multa'}</span><b>${esc(brl(dif))}</b></div><div class="tiny">Vira gasto em ${esc(cn('div'))} › Juros.${bk != null && Math.abs(bk - V) < 0.01 ? ' O total do banco (' + esc(brl(bk)) + ') bate com o valor pago.' : ''}</div>` : `<div class="row between small" style="color:var(--amb)"><span>Compras que faltam no app</span><b>${esc(brl(dif))}</b></div><div class="tiny">Nada é lançado como juros. Importe a fatura ou lance a compra depois; o pagamento fica registrado inteiro.</div>`}` : dif < -0.009 ? `<div class="row between small" style="color:var(--amb)"><span>Pagamento parcial</span><b>faltam ${esc(brl(-dif))}</b></div><div class="tiny">As compras mais antigas ficam pagas; o resto continua em aberto.</div>` : '<div class="tiny">Pagamento exato.</div>'); };
  s.addEventListener('click', e => { const b = e.target.closest('[data-pf-dt]'); if (b) { difTipo = b.dataset.pfDt; calc(); } });
  const poe = () => { difTipo = ''; q('#pf-v').value = r2(tot(q('#pf-mes').value) - dI(q('#pf-mes').value)).toFixed(2).replace('.', ','); calc(); };
  poe(); q('#pf-mes').onchange = poe; q('#pf-v').oninput = calc; q('#pf-d').oninput = calc;
  q('#pf-ok').onclick = () => { const m = q('#pf-mes').value, V = val(), D = q('#pf-d').value || hoje; if (!(V > 0)) { toast('Informe o valor pago'); return; }
    if (q('#pf-c').value && !q('#pf-ok').dataset.dup) { const cid0 = q('#pf-c').value, dup = live().find(x => x.tipo === 'pagdivida' && x.valor < 0 && x.conta === cid0 && !x.contrato && !S.tx.some(y => !y.del && y.pagoPor === x.id) && Math.abs(-x.valor - V) <= Math.max(0.01, tolDesc(V)) && Math.abs((new Date(x.data) - new Date(D)) / 864e5) <= 5);
      if (dup) { q('#pf-ok').dataset.dup = '1'; q('#pf-ok').textContent = 'Lançar mesmo assim'; toast('Já existe no extrato um pagamento de ' + brl(-dup.valor) + ' em ' + dshort(dup.data) + '. Prefira ligá-lo em Ligar pagamentos.'); return; } }
    const ag = Date.now(), L = abertas(m).sort((a, b) => (a.venc || '').localeCompare(b.venc || '') || a.data.localeCompare(b.data)), T = tot(m), DIm = descImport(c, m), DT = somaDI(DIm), dif0 = r2(V + DT - T), faltaC = dif0 > 0.009 && tipoDif(m, V, T) === 'falta', dif = faltaC ? 0 : dif0, cid = q('#pf-c').value, pid = 'm:' + uid();
    let resta = V + DT; const baixa = [];
    const desc = descOk(T, dif, D, m) ? -dif : 0;
    for (const t of L) { if (!desc && resta + 0.005 < -t.valor && dif < -0.009) break; resta -= -t.valor; baixa.push(t); }
    for (const t of baixa) { t.pagoEm = D; t.pagoPor = pid; delete t.aberto; t.upd = ag; }
    for (const t of DIm) { t.pagoPor = pid; t.pagoEm = D; t.upd = ag; }
    if (cid) S.tx.push({ id: pid, conta: cid, data: D, desc: 'Fatura ' + c.nome, nome: 'Pagamento ' + c.nome, valor: -V, tipo: 'pagdivida', cat: '', sub: '', cartao: c.id, cartaoFixo: c.id, manual: true, travado: true, criado: ag, upd: ag });
    if (desc > 0.009) { const ja = live().find(x => x.conta === c.id && x.tipo === 'neutro' && x.valor > 0 && /DESCONTO/.test(P.norm(x.desc || '')) && !x.pagoPor && Math.abs(x.valor - desc) < 0.01); if (ja) { ja.pagoPor = pid; ja.pagoEm = D; ja.upd = ag; } else S.tx.push({ id: c.id + '|desc|' + pid, conta: c.id, data: D, pagoEm: D, pagoPor: pid, desc: 'Desconto por pagar adiantado – ' + c.nome, nome: 'Desconto por pagar adiantado', valor: r2(desc), tipo: 'neutro', cat: 'Descontos e cashback', sub: '', manual: true, criado: ag, upd: ag }); }
    if (dif > 0.009) { const atraso = D > venc(m); S.tx.push({ id: c.id + '|juros|' + pid, conta: c.id, data: D, pagoEm: D, desc: (atraso ? 'Juros e multa por atraso – ' : 'Juros e multa – ') + c.nome, nome: (atraso ? 'Juros e multa por atraso' : 'Juros e multa') + ' – fatura de ' + MES[+m.slice(5) - 1].toLowerCase(), valor: -dif, tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', juros: pid, pagoPor: pid, manual: true, criado: ag, upd: ag }); }
    save(); s.remove(); render(); toast(faltaC ? 'Fatura paga. Faltam ' + brl(dif0) + ' em compras no app: lance ou importe' : dif > 0.009 ? 'Fatura paga, com ' + brl(dif) + ' de juros e multa' : desc + DT > 0.009 ? 'Fatura paga, com ' + brl(desc + DT) + ' de desconto' : dif < -0.009 ? 'Pagamento parcial lançado' : 'Fatura paga'); };
}

// ===== faturas anteriores e ligar pagamentos (cartões e crédito em app, mesmo painel nos dois lugares) =====
function itensFatura(c, mk) { return live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && mesDe(t) === mk); }
function resumoFaturas(c) {
  const hoje = today(), meses = [...new Set(live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && t.venc).map(mesDe))].sort().reverse();
  const pagsAl = live().filter(t => t.fatAloc && t.fatAloc.al && (t.cartao === c.id || t.conta === c.id));
  return meses.map(mk => {
    const I = itensFatura(c, mk), total = r2(I.reduce((a, t) => a - t.valor, 0)), pagas = I.filter(pagaT), venc = I.reduce((v, t) => !v || (t.venc && t.venc < v) ? t.venc : v, '');
    const pagoCompras = r2(pagas.reduce((a, t) => a - t.valor, 0));
    const ids = [...new Set(I.map(t => t.pagoPor).filter(Boolean).concat(pagsAl.filter(p => p.fatAloc.al[mk] > 0).map(p => p.id)))];
    const pgs = ids.map(id => S.tx.find(x => x.id === id && !x.del)).filter(Boolean).sort((a, b) => a.data.localeCompare(b.data));
    const pv = {}; for (const x of pgs) pv[x.id] = x.fatAloc && x.fatAloc.al ? (x.fatAloc.al[mk] || 0) : r2(I.filter(t => t.pagoPor === x.id).reduce((a, t) => a - t.valor, 0) + live().filter(t => t.conta === c.id && t.juros === x.id && mesDe(t) === mk).reduce((a, t) => a - t.valor, 0));
    const pagoBanco = r2(Object.values(pv).reduce((a, v) => a + v, 0));
    // v68.3: pagamento que cobre várias faturas: o juros aparece só na última (não repete em cada mês)
    const ultMk = id => { const q = live().filter(t => t.conta === c.id && t.pagoPor === id && t.valor < 0 && !t.juros).map(mesDe), al = (S.tx.find(x => x.id === id) || {}).fatAloc; if (al && al.al) q.push(...Object.keys(al.al)); return q.sort().pop(); };
    const jur = r2(live().filter(t => t.conta === c.id && t.juros && ids.includes(t.pagoPor || t.juros) && (ultMk(t.pagoPor || t.juros) || mk) === mk).reduce((a, t) => a - t.valor, 0));
    const desc = r2(live().filter(t => t.conta === c.id && t.valor > 0 && !ehCredPag(t) && ids.includes(t.pagoPor)).reduce((a, t) => a + t.valor, 0));
    const semLanc = I.filter(t => t.quitada && !t.pagoPor).length;
    const st = pagas.length === I.length ? 'paga' : pagas.length || pagoBanco > 0.009 ? 'parcial' : venc && venc < hoje ? 'atrasada' : 'aberta';
    const ultPago = pgs.reduce((v, t) => !v || t.data > v ? t.data : v, '');
    return { mk, total, venc, st, pagoCompras, pagoBanco, pv, jur, desc, pgs, ultPago, semLanc, falta: st === 'paga' ? 0 : r2(Math.max(0, total - (st === 'parcial' ? Math.max(pagoCompras, pagoBanco) : pagoCompras))), n: I.length, atrasoPago: !!(ultPago && venc && ultPago > venc && st === 'paga') };
  });
}
// pagamentos de banco ainda sem fatura ligada e a fatura que combina (valor com folga e data perto do vencimento)
function sugestoesLigar(c) {
  const out = [], Fs = resumoFaturas(c).filter(f => f.st !== 'paga' || f.semLanc); // v68.3: fatura marcada como paga sem pagamento no app também aceita ligar o pagamento do extrato
  const pgs = live().filter(t => t.tipo === 'pagdivida' && t.valor < 0 && !t.contrato && (!t.cartao || t.cartao === c.id) && !S.tx.some(x => !x.del && x.pagoPor === t.id) && CONTA_TR.includes((conta(t.conta) || {}).tipo));
  for (const pg of pgs) {
    const V = -pg.valor; let best = null;
    for (const f of Fs) { const dif = Math.min(Math.abs(V - f.total), Math.abs(V - r2(f.total - somaDI(descImport(c, f.mk))))), tol = tolDesc(f.total), dd = Math.abs((new Date(pg.data) - new Date(f.venc || pg.data)) / 864e5);
      if (dd > 45) continue; if (dif <= 0.009 || dif <= tol || (V > f.total && V - f.total <= Math.max(f.total * 0.25, 20))) { const score = dif + dd * 0.1; if (!best || score < best.score) best = { f, score }; } }
    // v68.8: pagamento adiantado: menor que a fatura, feito até o vencimento dela (e no máximo 40 dias antes)
    if (!best) for (const f of Fs) { if (f.st === 'paga' || !f.venc || V >= f.total - 0.009 || pg.data > f.venc || P.diffDias(f.venc, pg.data) > 40) continue; const score = 1000 + P.diffDias(f.venc, pg.data); if (!best || score < best.score) best = { f, score, adiantado: true }; }
    if (!best && pg.cartao === c.id && Fs.length) { out.push({ pg, f: null }); continue; }
    if (best && (pg.cartao === c.id || !pg.cartao && (!pg.desc || /fatura|cart|shopee|nubank|riachuelo|midway|shpp|bonus|b[oô]nus/i.test(pg.desc + ' ' + (pg.nome || ''))) || best.adiantado && (c.pagChaves || []).some(k => P.norm(pg.desc + ' ' + (pg.nome || '')).includes(P.norm(k))))) out.push({ pg, f: best.f, adiantado: !!best.adiantado });
  }
  return out;
}
// v69.4: desconto que veio no print/fatura (ex.: Shopee “Valor descontado”) e ainda não está ligado a um pagamento
function descImport(c, mks) { const M = Array.isArray(mks) ? mks : [mks]; return live().filter(t => t.conta === c.id && t.valor > 0 && !t.pagoPor && !ehCredPag(t) && /DESCONTO/.test(P.norm((t.desc || '') + ' ' + (t.nome || ''))) && M.includes(mesDe(t))); }
const somaDI = L => r2(L.reduce((a, t) => a + t.valor, 0));
function ligaPagamento(pg, c, mk, opt = {}) {
  const mks = Array.isArray(mk) ? mk : [mk]; // v68.3: um pagamento pode cobrir várias faturas (ex.: Nov, Dez e Jan)
  const I = mks.flatMap(m => itensFatura(c, m)).filter(t => !t.pagoEm).sort((a, b) => (a.venc || '').localeCompare(b.venc || '') || a.data.localeCompare(b.data)), T = r2(I.reduce((a, t) => a - t.valor, 0)), V = -pg.valor, ag = Date.now();
  const DI = descImport(c, mks), DT = somaDI(DI), dif = r2(V + DT - T); // v69.4: o desconto do print conta como parte do pagamento
  const desc = dif < -0.009 && (-dif <= tolDesc(T) || opt.desconto) ? -dif : 0; let resta = V + DT; const baixa = [];
  for (const t of DI) { t.pagoPor = pg.id; t.pagoEm = pg.data; t.upd = ag; }
  for (const t of I) { if (!desc && resta + 0.005 < -t.valor && dif < -0.009) break; resta -= -t.valor; baixa.push(t); }
  for (const t of baixa) { t.pagoEm = pg.data; t.pagoPor = pg.id; delete t.aberto; t.upd = ag; }
  pg.cartao = c.id; pg.cartaoFixo = c.id; pg.travado = true; pg.upd = ag;
  const venc = I.reduce((v, t) => !v || (t.venc && t.venc < v) ? t.venc : v, '');
  if (desc > 0.009) S.tx.push({ id: c.id + '|desc|' + pg.id, conta: c.id, data: pg.data, pagoEm: pg.data, pagoPor: pg.id, desc: 'Desconto por pagar adiantado – ' + c.nome, nome: 'Desconto por pagar adiantado', valor: r2(desc), tipo: 'neutro', cat: 'Descontos e cashback', sub: '', criado: ag, upd: ag });
  const faltaC = 0;
  if (dif > 0.009 && !faltaC) { const atraso = pg.data > venc; S.tx.push({ id: c.id + '|juros|' + pg.id, conta: c.id, data: pg.data, pagoEm: pg.data, pagoPor: pg.id, desc: (atraso ? 'Juros e multa por atraso – ' : 'Juros e multa – ') + c.nome, nome: (atraso ? 'Juros e multa por atraso' : 'Juros e multa') + ' – fatura de ' + MES[+mks.slice().sort().pop().slice(5) - 1].toLowerCase(), valor: -dif, tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', juros: pg.id, criado: ag, upd: ag }); }
  // v68.8: pagamento parcial (ou adiantado): o valor inteiro abate as faturas, mesmo o que não cobre uma compra inteira
  if (dif < -0.009 && !desc) { let r = V; const al = {}; for (const m of mks.slice().sort()) { const tm = r2(itensFatura(c, m).filter(t => !t.pagoEm || t.pagoPor === pg.id).reduce((a, t) => a - t.valor, 0)), x = r2(Math.min(r, tm)); if (x > 0.009) { al[m] = x; r = r2(r - x); } } pg.fatAloc = { al, sobra: r > 0.009 ? r : 0, manual: true }; }
  else if (pg.fatAloc && pg.fatAloc.manual) delete pg.fatAloc;
  save(); return { desc, descImp: DT, juros: dif > 0.009 && !faltaC ? dif : 0, falta: faltaC, parcial: dif < -0.009 && !desc ? -dif : 0 };
}
// v68.2: "Calcular juros" de um pagamento ligado: compara o que saiu do banco com as compras ligadas a ele e com o total que o banco mostra
function jurosSheet(c, mk) {
  const f = resumoFaturas(c).find(x => x.mk === mk); if (!f || !f.pgs.length) { toast('Ligue um pagamento a esta fatura primeiro'); return; }
  const nmMes = m => MES[+m.slice(5) - 1] + (m.slice(0, 4) !== today().slice(0, 4) ? ' ' + m.slice(0, 4) : '');
  const calc = pg => {
    const V = r2(Math.abs(pg.valor)), itens = live().filter(t => t.conta === c.id && t.pagoPor === pg.id && t.valor < 0 && !t.juros), aloc = pg.fatAloc && pg.fatAloc.al ? r2(Object.values(pg.fatAloc.al).reduce((a, v) => a + v, 0)) : null;
    const JL = live().filter(t => t.conta === c.id && t.juros === pg.id || t.conta === c.id && t.juros && t.pagoPor === pg.id), DL = live().filter(t => t.conta === c.id && t.valor > 0 && t.pagoPor === pg.id && !ehCredPag(t));
    const comp = aloc != null ? aloc : r2(itens.reduce((a, t) => a - t.valor, 0)), jur = r2(JL.reduce((a, t) => a - t.valor, 0)), des = r2(DL.reduce((a, t) => a + t.valor, 0));
    const outra = pg.fatAloc && pg.fatAloc.sobra ? r2(pg.fatAloc.sobra) : 0;
    const meses = [...new Set(itens.map(mesDe))].sort();
    return { pg, V, comp, jur, des, outra, dif: r2(V - comp - jur + des - outra), JL, meses };
  };
  const L = f.pgs.map(calc), conf = c.confere || {};
  const lin = (k, v, cor) => `<div class="row between small" ${cor ? `style="color:${cor}"` : ''}><span>${k}</span><b>${esc(brl(v))}</b></div>`;
  const bloco = (x, i) => { const atraso = !!(f.venc && x.pg.data > f.venc), bancoTot = x.meses.length && x.meses.every(m => conf[m] != null) ? r2(x.meses.reduce((a, m) => a + conf[m], 0)) : null, faltaC = bancoTot != null ? r2(bancoTot - x.comp + x.des - x.jur) : null;
    return `<div class="card" style="margin:8px 0;padding:10px 12px"><div class="small"><b>Pagamento de ${esc(brl(x.V))}</b> em ${esc(dshort(x.pg.data))} · ${esc((conta(x.pg.conta) || {}).nome || '')}</div>
      ${lin('Compras ligadas' + (x.meses.length ? ' (' + x.meses.map(nmMes).join(', ') + ')' : ''), x.comp)}${x.outra > 0.004 ? lin('Parte de outra fatura', x.outra) : ''}${x.des > 0.004 ? lin('Desconto lançado', x.des, 'var(--grn)') : ''}${x.jur > 0.004 ? lin('Juros lançados', x.jur, 'var(--red)') : ''}${bancoTot != null ? lin('Total no app do banco (mesmos meses)', bancoTot) : ''}
      ${faltaC != null && faltaC > 0.009 ? `<div class="banner amb" style="margin:8px 0 0">O total do banco tem ${esc(brl(faltaC))} a mais que as compras do app mais os juros lançados.</div>` : ''}
      ${x.dif > 0.009 ? `<div class="row between small" style="margin-top:6px"><span>Diferença a mais no pagamento</span><b>${esc(brl(x.dif))}</b></div><button class="btn pri full" data-ju-j="${i}" style="margin-top:8px">Lançar ${esc(brl(x.dif))} como juros e multa${atraso ? ' por atraso' : ''}</button>` : x.dif < -0.009 ? `<div class="row between small" style="margin-top:6px"><span>Diferença a menos no pagamento</span><b>${esc(brl(-x.dif))}</b></div><button class="btn full" data-ju-d="${i}" style="margin-top:8px">Lançar ${esc(brl(-x.dif))} como desconto</button>` : '<div class="small" style="color:var(--grn);margin-top:6px">Pagamento e compras batem: sem juros nem desconto.</div>'}
      ${x.JL.length ? x.JL.map(t => `<div class="row between small" style="margin-top:6px"><span>${esc(t.nome || t.desc)}</span><button class="chip" data-ju-x="${esc(t.id)}">Apagar juros</button></div>`).join('') : ''}</div>`; };
  const sh = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Juros · ${esc(c.nome)} · ${esc(nmMes(mk))}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    ${L.map(bloco).join('')}<div class="tiny">O juros é a parte do pagamento que não corresponde a nenhuma compra. Nada é lançado sem você tocar.</div>
    <button class="btn full" data-fechar style="margin-top:12px">Fechar</button>`);
  const volta = () => { sh.remove(); save(); render(); faturaMesSheet(c, mk); };
  const novo = (x, tipo) => { const ag = Date.now(), pg = x.pg, atraso = !!(f.venc && pg.data > f.venc), nm = x.meses.length ? ' – fatura de ' + x.meses.map(m => nmMes(m).toLowerCase()).join(' e ') : '';
    S.tx.push(tipo === 'j' ? { id: c.id + '|juros|' + pg.id + '|' + uid(), conta: c.id, data: pg.data, pagoEm: pg.data, pagoPor: pg.id, desc: (atraso ? 'Juros e multa por atraso – ' : 'Juros e multa – ') + c.nome, nome: (atraso ? 'Juros e multa por atraso' : 'Juros e multa') + nm, valor: -x.dif, tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', juros: pg.id, manual: true, criado: ag, upd: ag }
      : { id: c.id + '|desc|' + pg.id + '|' + uid(), conta: c.id, data: pg.data, pagoEm: pg.data, pagoPor: pg.id, desc: 'Desconto por pagar adiantado – ' + c.nome, nome: 'Desconto por pagar adiantado', valor: -x.dif, tipo: 'neutro', cat: 'Descontos e cashback', sub: '', manual: true, criado: ag, upd: ag }); };
  sh.querySelectorAll('[data-ju-j]').forEach(b => b.onclick = () => { const x = L[+b.dataset.juJ]; novo(x, 'j'); volta(); toast('Juros lançados: ' + brl(x.dif)); });
  sh.querySelectorAll('[data-ju-d]').forEach(b => b.onclick = () => { const x = L[+b.dataset.juD]; novo(x, 'd'); volta(); toast('Desconto lançado: ' + brl(-x.dif)); });
  sh.querySelectorAll('[data-ju-x]').forEach(b => b.onclick = () => { const t = S.tx.find(x => x.id === b.dataset.juX); if (t) { t.del = true; t.upd = Date.now(); } volta(); toast('Juros apagados'); });
}

// v69.4: pagamento menor que a fatura além da tolerância, feito até o vencimento: pergunta se foi desconto por adiantar ou se falta pagar
function ligaPerguntando(pg, c, mk, feito) {
  const mks = Array.isArray(mk) ? mk : [mk], I = mks.flatMap(m => itensFatura(c, m)).filter(t => !t.pagoEm), T = r2(I.reduce((a, t) => a - t.valor, 0)), DT = somaDI(descImport(c, mks)), dif = r2(-pg.valor + DT - T);
  const venc = I.reduce((v, t) => !v || (t.venc && t.venc < v) ? t.venc : v, '');
  if (!(dif < -0.009 && -dif > tolDesc(T) && venc && pg.data <= venc)) { feito(ligaPagamento(pg, c, mk)); return; }
  const s = sheet(`<div class="row between" style="margin-bottom:6px"><h2 style="margin:0">Pagou ${esc(brl(-dif))} a menos</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 10px">${esc(brl(-pg.valor))} em ${esc(dshort(pg.data))}, ${P.diffDias(venc, pg.data)} dia(s) antes do vencimento. A fatura tem ${esc(brl(T))}${DT > 0.009 ? ' e ' + esc(brl(DT)) + ' de desconto já lançado' : ''}. O que foi essa diferença?</p>
    <div class="grid2"><button class="btn pri" id="lp-desc">Desconto por adiantar</button><button class="btn" id="lp-falta">Falta pagar</button></div>`);
  s.querySelector('#lp-desc').onclick = () => { s.remove(); feito(ligaPagamento(pg, c, mk, { desconto: true })); };
  s.querySelector('#lp-falta').onclick = () => { s.remove(); feito(ligaPagamento(pg, c, mk)); };
}
// v68.3: ligar um pagamento a várias faturas de uma vez; o que sobra vira juros e multa, o que falta (dentro da tolerância) vira desconto
function ligarVariasSheet(pg, c, mk0) {
  const nomeMes = m => MES[+m.slice(5) - 1] + (m.slice(0, 4) !== today().slice(0, 4) ? ' ' + m.slice(0, 4) : '');
  const F = resumoFaturas(c).filter(f => f.st !== 'paga').sort((a, b) => a.mk.localeCompare(b.mk)), V = r2(-pg.valor);
  if (!F.length) { toast('Nenhuma fatura em aberto neste cartão'); ligarPagSheet(c); return; }
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Ligar pagamento · ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="small"><b>${esc(brl(V))}</b> em ${esc(dshort(pg.data))} · ${esc((conta(pg.conta) || {}).nome || '')}</div>
    <p class="tiny">Marque todas as faturas que este pagamento cobre. Se sobrar, vira juros e multa; se faltar um pouco, vira desconto. Você confirma antes.</p>
    <div class="menu" style="margin-top:6px">${F.map(f => `<label class="linha" style="cursor:pointer"><input type="checkbox" class="chk" data-lvm="${f.mk}" data-lvt="${f.total - f.pagoCompras}" ${f.mk === mk0 ? 'checked' : ''}><span class="mid small">${esc(nomeMes(f.mk))}</span><b class="small">${esc(brl(r2(f.total - f.pagoCompras)))}</b></label>`).join('')}</div>
    <div class="card" id="lv-res" style="margin:10px 0 0;padding:10px 12px"></div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="lv-ok">Ligar</button></div>`);
  const sel = () => [...s.querySelectorAll('[data-lvm]')].filter(x => x.checked), tot = () => r2(sel().reduce((a, x) => a + (+x.dataset.lvt), 0));
  const calc = () => { const T = tot(), dif = r2(V - T), n = sel().length;
    s.querySelector('#lv-res').innerHTML = `<div class="row between small"><span>Faturas marcadas (${n})</span><b>${esc(brl(T))}</b></div><div class="row between small"><span>Pagamento</span><b>${esc(brl(V))}</b></div>` +
      (!n ? '<div class="tiny">Marque ao menos uma fatura.</div>' : dif > 0.009 ? `<div class="row between small" style="color:var(--red)"><span>Sobra: vira juros e multa</span><b>${esc(brl(dif))}</b></div>` : dif < -0.009 && -dif <= tolDesc(T) ? `<div class="row between small" style="color:var(--grn)"><span>Falta: vira desconto</span><b>${esc(brl(-dif))}</b></div>` : dif < -0.009 ? `<div class="row between small" style="color:var(--amb)"><span>Pagamento parcial, faltam</span><b>${esc(brl(-dif))}</b></div>` : '<div class="tiny" style="color:var(--grn)">Valor exato.</div>'); };
  s.addEventListener('change', calc); calc();
  s.querySelector('#lv-ok').onclick = () => { const m = sel().map(x => x.dataset.lvm); if (!m.length) { toast('Marque ao menos uma fatura'); return; }
    s.remove(); ligaPerguntando(pg, c, m, r => { render(); toast(avisoLigacao(r)); ligarPagSheet(c); }); };
}
// v68.3: "Lançar o pagamento" não cria um segundo pagamento quando o extrato já tem um que combina: leva para ligar o que já existe
function lancarPagamento(c, mk) {
  const cand = sugestoesLigar(c).find(x => x.f && x.f.mk === mk);
  if (cand) { toast('O extrato já tem esse pagamento de ' + brl(-cand.pg.valor) + ' (' + dshort(cand.pg.data) + '). Ligue-o em vez de lançar outro.'); ligarPagSheet(c); return; }
  pagarFaturaSheet(c, mk);
}
function desligaPagamento(pg) {
  const ag = Date.now();
  for (const t of S.tx) if (!t.del && t.pagoPor === pg.id) { if (t.juros || t.valor > 0) { t.del = true; t.upd = ag; } else { delete t.pagoEm; delete t.pagoPor; t.aberto = true; t.upd = ag; } }
  if (pg.fatAloc && pg.fatAloc.manual) { delete pg.fatAloc; pg.upd = ag; }
  save();
}
function avisoLigacao(r) { return (r.descImp > 0.009 ? 'Desconto de ' + brl(r.descImp) + ' da fatura entrou junto. ' : '') + (r.falta > 0.009 ? 'Ligado. O total do banco bate com o pagamento: faltam ' + brl(r.falta) + ' em compras no app (não foi lançado como juros).' : r.desc > 0.009 ? 'Ligado. Diferença de ' + brl(r.desc) + ' virou desconto. Se não foi, toque no pagamento para corrigir.' : r.juros > 0.009 ? 'Ligado. Diferença de ' + brl(r.juros) + ' virou juros e multa. Se não foi, toque no pagamento para corrigir.' : r.parcial > 0.009 ? 'Ligado como pagamento parcial: faltam ' + brl(r.parcial) + '.' : 'Pagamento ligado à fatura.'); }
// v69.2: a fatura de um mês (tocar no histórico da tela do cartão): o que antes ficava, de todos os meses, no botão Faturas
const nomeMesF = m => MES[+m.slice(5) - 1] + (m.slice(0, 4) !== today().slice(0, 4) ? ' ' + m.slice(0, 4) : '');
function faturaMesSheet(c, mk) {
  const F = resumoFaturas(c), f = F.find(x => x.mk === mk), nomeMes = nomeMesF;
  if (!f) { toast('Sem fatura em ' + nomeMes(mk).toLowerCase()); return; }
  const cor = { paga: 'var(--grn)', parcial: 'var(--amb)', atrasada: 'var(--red)', aberta: 'var(--tx3)' }, rot = { paga: 'Paga', parcial: 'Parcial', atrasada: 'Atrasada', aberta: 'Em aberto' };
  const conf = c.confere || {};
  const linha = f => { const cv = conf[f.mk], dc = cv != null ? r2(f.total - f.desc + f.jur - cv) : null;
    return `<div class="card" style="margin:8px 0;padding:10px 12px"><div class="row between"><b>${esc(nomeMes(f.mk))}</b><span class="small" style="font-weight:700;color:${cor[f.st]}">${rot[f.st]}</span></div>
      <div class="row between small" style="margin-top:4px"><span>Fatura</span><b>${esc(brl(f.total))}</b></div>
      ${f.pgs.map(p => { const v = f.pv[p.id] || 0, cp = conta(p.conta) || {}, tot = Math.abs(p.valor); return `<div class="row between small"><span>Pago em ${esc(dshort(p.data))} · ${esc(ehCart(cp) ? 'crédito na fatura' : cp.nome || '')}${f.venc && p.data < f.venc && f.pgs.length > 1 && p !== f.pgs[f.pgs.length - 1] ? ' (adiantado)' : ''}${tot - v > 0.009 ? ' · parte de ' + esc(brl(tot)) : ''}</span><b>${esc(brl(v))}</b></div>${p.fatura && p.fatura.compras > 0 && !p.fatura.juros && Math.abs(tot - p.fatura.compras) > 0.009 && live().filter(t => t.pagoPor === p.id).map(mesDe).sort().pop() === f.mk ? `<div class="tiny" style="color:var(--amb)">Do pagamento de ${esc(brl(tot))}, ${esc(brl(p.fatura.compras))} bate com compras; ${esc(brl(r2(tot - p.fatura.compras)))} sem compra correspondente (juros, tarifa ou compra que faltou importar?).</div>` : ''}`; }).join('')}
      ${f.st !== 'paga' && f.pagoBanco > 0.009 ? `<div class="row between small" style="color:var(--amb)"><span>Falta pagar</span><b>${esc(brl(Math.max(0, f.total - f.pagoBanco)))}</b></div>` : ''}
      ${f.semLanc ? `<div class="tiny" style="margin-top:4px">${f.semLanc === f.n ? 'Paga' : f.semLanc + ' compra(s) pagas'}, mas o pagamento não está no app (saiu antes dos extratos importados ou de conta não cadastrada).</div><button class="btn sm" data-flanc="${f.mk}" style="margin-top:6px">${ti('plus', 14)} Lançar o pagamento</button>` : ''}
      ${f.desc > 0.004 ? `<div class="row between small" style="color:var(--grn)"><span>Desconto</span><b>${esc(brl(f.desc))}</b></div>` : ''}
      ${f.jur > 0.004 ? `<div class="row between small" style="color:var(--red)"><span>Juros e multa${f.atrasoPago ? ' (atraso)' : ''}</span><b>${esc(brl(f.jur))}</b></div>` : ''}
      <div class="row" style="gap:8px;margin-top:8px;align-items:center"><span class="tiny" style="flex:1">Total no app do banco</span><input class="f" data-conf="${f.mk}" inputmode="decimal" placeholder="R$" value="${cv != null ? String(cv).replace('.', ',') : ''}" style="width:110px;padding:6px 8px;margin:0"></div>
      ${dc != null ? (Math.abs(dc) < 0.01 ? `<div class="tiny" style="color:var(--grn)">Bate com o banco.</div>` : `<div class="tiny" style="color:var(--red)">Diferença de ${esc(brl(Math.abs(dc)))}: ${dc > 0 ? 'o app tem a mais (compra repetida?)' : 'falta lançar compra'}.</div>`) : ''}
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">${f.pgs.length ? `<button class="btn sm" data-fjur="${f.mk}">${ti('adjustments-horizontal', 15)} Calcular juros</button>` : ''}<button class="btn sm" data-fver="${f.mk}">${ti('list-details', 15)} Ver compras</button>${f.pgs.length ? `<button class="btn sm" data-fdes="${f.pgs[0].id}">Desligar pagamento</button>` : ''}</div></div>`; };
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">${cobraDe(c) === 'fatura' ? 'Fatura de ' : 'A pagar em '}${esc(nomeMes(mk).toLowerCase())}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0">${esc(c.nome)} · ${esc(pnome(c.dono))}${f.venc ? ' · vence ' + esc(dshort(f.venc)) : ''}</p>
    ${linha(f)}
    ${f.st !== 'paga' && f.falta > 0.009 ? `<button class="btn pri full" id="fm-pagar" style="padding:14px">${ti('credit-card-pay', 16)} Pagar o que falta (${esc(brl(f.falta))})</button>` : ''}`);
  const reabre = () => { s.remove(); render(); faturaMesSheet(c, mk); };
  s.querySelectorAll('[data-conf]').forEach(i => i.onchange = () => { const v = i.value.trim() ? Math.abs(P.money(i.value)) : null; c.confere = Object.assign({}, c.confere || {}); if (v == null) delete c.confere[i.dataset.conf]; else c.confere[i.dataset.conf] = v; c.upd = Date.now(); save(); reabre(); });
  s.querySelectorAll('[data-fjur]').forEach(b => b.onclick = () => { s.remove(); jurosSheet(c, b.dataset.fjur); });
  s.querySelectorAll('[data-fdes]').forEach(b => b.onclick = () => { const pg = S.tx.find(x => x.id === b.dataset.fdes); if (pg) desligaPagamento(pg); reabre(); toast('Pagamento desligado da fatura'); });
  s.querySelectorAll('[data-flanc]').forEach(b => b.onclick = () => { s.remove(); lancarPagamento(c, b.dataset.flanc); });
  if (s.querySelector('#fm-pagar')) s.querySelector('#fm-pagar').onclick = () => { s.remove(); lancarPagamento(c, mk); };
  s.querySelectorAll('[data-fver]').forEach(b => b.onclick = () => { s.remove(); limpaFiltros(); V.voltaPg = V.tab === 'ajustes' && V.maisSec ? { tab: 'ajustes', sec: V.maisSec, nome: c.nome } : null; V.fConta = c.id; V.mes = mk; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); });
}
// v69.2: Ligar pagamentos (era Conciliar): os pagamentos dos extratos que faltam ligar, os já ligados e as faturas pagas sem pagamento no app
function ligarPagSheet(c) {
  const F = resumoFaturas(c), sug = sugestoesLigar(c), nomeMes = nomeMesF, lig = F.filter(f => f.pgs.length).sort((a, b) => b.mk.localeCompare(a.mk)), sem = F.filter(f => f.semLanc);
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Ligar pagamentos</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 4px">${esc(c.nome)} · ${esc(pnome(c.dono))}. Pagamentos dos extratos que ainda não estão ligados a uma fatura; o app sugere a fatura pelo valor e pela data.</p>
    <div class="grupo-t">Para ligar</div>${sug.length ? sug.map(({ pg, f }, i) => `<div class="card" style="margin:6px 0;padding:10px 12px"><div class="small"><b>${esc(brl(-pg.valor))}</b> em ${esc(dshort(pg.data))} · ${esc((conta(pg.conta) || {}).nome || '')}</div>${f ? `<div class="tiny">Sugestão: fatura de ${esc(nomeMes(f.mk).toLowerCase())} (${esc(brl(f.total))})</div>` : '<div class="tiny">Escolha a(s) fatura(s) que este pagamento cobre.</div>'}<div class="row" style="gap:8px;margin-top:6px">${f ? `<button class="btn sm pri" data-flig="${i}">${ti('link', 14)} Ligar a ${esc(nomeMes(f.mk).toLowerCase())}</button>` : ''}<button class="btn sm ${f ? '' : 'pri'}" data-fmult="${i}">${f ? 'Outra ou várias faturas' : 'Escolher faturas'}</button></div></div>`).join('') : '<div class="card empty small" style="margin:6px 0">Nenhum pagamento esperando para ligar.</div>'}
    ${lig.length ? `<div class="grupo-t">Já ligados</div><div class="menu">${lig.slice(0, 12).map(f => `<button class="linha" data-lpf="${f.mk}" style="width:100%;text-align:left"><div class="mid"><div class="t">${esc(nomeMes(f.mk))} · pago ${esc(f.pgs.map(p => dshort(p.data)).join(', '))}</div><div class="s">${esc([...new Set(f.pgs.map(p => { const cp = conta(p.conta) || {}; return ehCart(cp) ? 'crédito na fatura' : cp.nome || ''; }))].join(', '))}</div></div><b class="small">${esc(brl(r2(f.pgs.reduce((a, p) => a + (f.pv[p.id] || 0), 0))))}</b>${ti('chevron-right', 16)}</button>`).join('')}</div>` : ''}
    ${sem.length ? `<div class="grupo-t">Pagas sem pagamento no app</div>${sem.map(f => `<div class="card" style="margin:6px 0;padding:10px 12px"><div class="small">${esc(nomeMes(f.mk))} · ${esc(brl(f.total))}</div><div class="tiny">${f.semLanc === f.n ? 'Paga' : f.semLanc + ' compra(s) pagas'}, mas o pagamento saiu antes dos extratos importados ou de conta não cadastrada.</div><button class="btn sm" data-flanc="${f.mk}" style="margin-top:6px">${ti('plus', 14)} Lançar pagamento</button></div>`).join('')}` : ''}`);
  s.querySelectorAll('[data-flig]').forEach(b => b.onclick = () => { const { pg, f } = sug[+b.dataset.flig]; s.remove(); ligaPerguntando(pg, c, f.mk, r => { render(); toast(avisoLigacao(r)); ligarPagSheet(c); }); });
  s.querySelectorAll('[data-fmult]').forEach(b => b.onclick = () => { const { pg, f } = sug[+b.dataset.fmult]; s.remove(); ligarVariasSheet(pg, c, f && f.mk); });
  s.querySelectorAll('[data-lpf]').forEach(b => b.onclick = () => { s.remove(); faturaMesSheet(c, b.dataset.lpf); });
  s.querySelectorAll('[data-flanc]').forEach(b => b.onclick = () => { s.remove(); lancarPagamento(c, b.dataset.flanc); });
}
// v69.2: Limite (botão da tela do cartão e o aviso “Passou do limite”): quanto está usado e o que ocupa o limite
function limiteSheet(c) {
  const d = dadosCartao(c, V.mes), hm = mkey(today()), M = Object.entries(d.A.porMes).filter(([, v]) => Math.abs(v) > 0.004).sort(), aj = r2(d.us - d.A.total), loja = c.tipo === 'loja', J = jurosLojas().contas[c.id], jur = J ? J.jurAb : 0, emp = usoEmpApp(c);
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Limite</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 8px">${esc(c.nome)} · ${esc(pnome(c.dono))}</p>
    <div class="card" style="padding:14px 16px;margin:0"><div class="ctri"><div><span>Limite</span><b>${d.lim ? esc(brl(d.lim)) : '—'}</b></div><div style="text-align:center"><span>Usado</span><b>${esc(brl(d.us))}</b></div><div style="text-align:right"><span>Disponível</span><b class="${d.lim && d.disp < 0 ? 'neg' : 'pos'}">${d.lim ? (d.disp < 0 ? '− ' : '') + esc(brl(Math.abs(d.disp))) : '—'}</b></div></div>
      ${d.lim ? `<div class="limbar ${d.pc >= 100 ? 'cheio' : d.pc >= 80 ? 'alto' : ''}" style="margin:10px 0 4px"><i style="width:${Math.min(100, d.pc)}%"></i></div>` : '<div class="tiny" style="margin-top:6px">Sem limite anotado: anote no lápis para o app avisar quando passar.</div>'}
      ${loja ? `<div class="tiny" style="margin-top:6px">${c.limDisp ? 'Conferido no app da loja em ' + esc(dshort(c.limDisp.data)) + ': disponível ' + esc(brl(c.limDisp.valor)) + '.' : 'Limite ainda não conferido no app da loja.'}</div>` : ''}
      ${d.lim && d.disp < -0.004 ? `<div class="small" style="color:var(--red);margin-top:6px">Passou ${esc(brl(-d.disp))}. Compras novas podem ser recusadas até o pagamento entrar.</div>` : ''}</div>
    <div class="grupo-t">O que está ocupando o limite</div>
    <div class="menu">${M.length ? M.map(([m, v]) => { const f = d.F.find(x => x.mk === m); const atr = m === hm && live().some(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && abertoT(t) && t.venc && mesDe(t) < hm); return `<div class="linha"><div class="mid small">${m <= hm || (f && f.n) ? (f && f.st === 'parcial' ? 'Falta pagar da fatura de ' : cobraDe(c) === 'fatura' ? 'Fatura de ' : 'A pagar em ') : 'Parcelas de '}${esc(nomeMesF(m).toLowerCase())}${atr ? ' (com as atrasadas)' : ''}</div><b class="small">${esc(brl(v))}</b></div>`; }).join('') : '<div class="linha"><div class="mid small">Nada em aberto</div></div>'}
      ${jur > 0.009 ? `<div class="linha"><div class="mid small">Juros e IOF das parcelas (saem do limite quando cada parcela vence)</div><b class="small">− ${esc(brl(jur))}</b></div>` : ''}
      ${emp > 0.009 && !(c.limiteEmp > 0) ? `<div class="linha"><div class="mid small">Dinheiro emprestado pelo app</div><b class="small">${esc(brl(emp))}</b></div>` : ''}
      ${(r => Math.abs(r) > 0.004 ? `<div class="linha"><div class="mid small">Compras que não contam no limite</div><b class="small">${r < 0 ? '− ' : ''}${esc(brl(Math.abs(r)))}</b></div>` : '')(r2(aj + (jur > 0.009 ? jur : 0) - (emp > 0.009 && !(c.limiteEmp > 0) ? emp : 0)))}
      <div class="linha"><div class="mid small"><b>Total usado</b></div><b class="small">${esc(brl(d.us))}</b></div></div>
    <p class="tiny">O limite volta quando o pagamento da fatura entra. Parcelas futuras ocupam o limite desde a compra.</p>
    <div class="grid2"><button class="btn pri" id="lm-pagar">${ti('credit-card-pay', 16)} ${loja ? 'Pagar' : 'Pagar fatura'}</button><button class="btn" id="lm-mudar">${ti(loja ? 'refresh' : 'pencil', 16)} ${loja ? 'Atualizar pelo app' : 'Mudar limite'}</button></div>`);
  s.querySelector('#lm-pagar').onclick = () => { s.remove(); lancarPagamento(c, null); };
  s.querySelector('#lm-mudar').onclick = () => { s.remove(); loja ? limiteLoja(c) : editarConta(c); };
}
// v67.6: refazer a situação das compras já importadas: em aberto, tudo pago ou escolher mês a mês. Os pagamentos do banco são ligados de novo.
function aplicaSituacao(itens, modo, pagosMk) {
  const ag = Date.now();
  for (const t of itens) { if (t.pagoPor && S.tx.some(x => x.id === t.pagoPor && x.travado)) continue;
    const paga = modo === 'tudo' || (modo === 'parte' && pagosMk.has(mesDe(t)));
    if (paga) { t.quitada = true; delete t.aberto; } else { delete t.quitada; t.aberto = true; }
    delete t.semSit; t.upd = ag; }
  conciliaFaturas(); save();
}
function refazSituacaoSheet(c) {
  const F = resumoFaturas(c), nomeMes = m => MES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Situação · ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin-top:0">Escolha o que já foi pago. Depois o app procura os pagamentos nos extratos importados (valor e data) e liga cada um à sua fatura. O vencimento nunca vale como data de pagamento.</p>
    <div class="seg" id="rs-modo"><button data-rs="aberto">Em aberto</button><button data-rs="tudo">Já paguei tudo</button><button data-rs="parte" class="on">Parte paga</button></div>
    <div id="rs-meses" class="menu" style="margin-top:10px">${F.map(f => `<label class="linha" style="cursor:pointer"><input type="checkbox" class="chk" data-rsm="${f.mk}" ${f.st === 'paga' ? 'checked' : ''}><span class="mid small">${esc(nomeMes(f.mk))}</span><b class="small">${esc(brl(f.total))}</b></label>`).join('')}</div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="rs-ok">Aplicar</button></div>`);
  let modo = 'parte';
  s.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { modo = b.dataset.rs; s.querySelectorAll('[data-rs]').forEach(x => x.classList.toggle('on', x === b)); s.querySelector('#rs-meses').style.display = modo === 'parte' ? '' : 'none'; });
  s.querySelector('#rs-ok').onclick = () => {
    const pm = new Set([...s.querySelectorAll('[data-rsm]')].filter(x => x.checked).map(x => x.dataset.rsm));
    aplicaSituacao(live().filter(t => t.conta === c.id && naFatura(t) && t.valor < 0 && !t.juros && t.venc), modo, pm);
    s.remove(); render(); const sem = resumoFaturas(c).filter(f => f.semLanc).length;
    toast(sem ? 'Pronto. ' + sem + ' fatura(s) pagas sem o pagamento no app: dá para lançar em Ligar pagamentos.' : 'Pronto. Pagamentos ligados às faturas.'); ligarPagSheet(c); };
}
// ===== v69.6: Mercado Crédito com tela própria (como Shopee e BônusCred) =====
function abreMC(dono) { document.querySelectorAll('.sheetbg').forEach(x => x.remove()); V.voltaConta = V.tab === 'ajustes' && V.maisSec ? V.maisSec : V.tab; V.tab = 'ajustes'; V.maisSec = 'mc:' + dono; render(); window.scrollTo(0, 0); }
const contratosMC = dono => S.contratos.filter(c => ehMC(c) && c.dono === dono && (c.parcelas || []).length);
// parcelas do Mercado Crédito agrupadas pelo dia do vencimento (um débito paga todas as do dia)
function diasMC(dono) { const G = new Map(); for (const c of contratosMC(dono)) for (const x of c.parcelas) { const g = G.get(x.venc) || { venc: x.venc, L: [] }; g.L.push({ c, x }); G.set(x.venc, g); }
  return [...G.values()].map(g => Object.assign(g, { tot: r2(g.L.reduce((a, q) => a + q.x.valor, 0)), pago: r2(g.L.filter(q => q.x.pago).reduce((a, q) => a + q.x.valor, 0)) })); }
const stDia = g => g.pago >= g.tot - 0.009 ? ['Pago', 'grn'] : g.pago > 0.009 ? ['Parte paga', 'amb'] : g.venc < today() ? ['Atrasado', 'red'] : ['Em aberto', 'amb'];
function telaMC(dono) {
  const D = mcDados(dono), mk = V.mes, nm = MES[+mk.slice(5) - 1].toLowerCase(), disp = r2(D.lim - D.usado), pc = D.lim ? Math.round(D.usado / D.lim * 100) : 0;
  const doMes = diasMC(dono).filter(g => mkey(g.venc) === mk), tot = r2(doMes.reduce((a, g) => a + g.tot, 0)), pago = r2(doMes.reduce((a, g) => a + g.pago, 0)), jm = r2((D.R.jm || {})[mk] || 0);
  const st = !doMes.length ? null : pago >= tot - 0.009 ? ['Pago', 'grn'] : pago > 0.009 ? ['Parte paga', 'amb'] : doMes.some(g => g.venc < today()) ? ['Atrasado', 'red'] : ['Em aberto', 'amb'];
  const contaMP = S.contas.find(x => x.tipo === 'conta' && ehMPbanco(x.banco) && x.dono === dono);
  const at = (k, ic, t) => `<button class="cat4" data-mc4="${k}">${ti(ic, 20)}<span>${t}</span></button>`;
  const L = contratosMC(dono).sort((a, b) => (quitadoC(a) - quitadoC(b)) || ((a.parcelas.find(x => !x.pago) || {}).venc || '9').localeCompare((b.parcelas.find(x => !x.pago) || {}).venc || '9'));
  const card = c => { const prox = c.parcelas.find(x => !x.pago), pct = c.total ? c.pagas / c.total * 100 : 0, s = prox ? statusParc(prox) : ['Quitado', 'grn'];
    return `<div class="cmr" data-abreemp="${c.id}" style="padding:10px 0;border-top:1px solid var(--line);cursor:pointer;display:block"><div class="row between" style="gap:8px"><span><span style="color:var(--tx);font-weight:500">${esc(c.nome)}</span><br><span class="tiny">${mcSub(c).ln || ''}${prox ? ' · ' + (c.pagas + 1) + ' de ' + c.total + ' · próx. ' + esc(dshort(prox.venc)) : ' · quitado'}</span></span><span style="text-align:right"><b>${esc(brl(restoContrato(c)))}</b><br><span class="selo ${s[1]}">${s[0]}</span></span></div><div class="bar" style="margin:6px 0 0"><i style="width:${pct}%;background:var(--amb)"></i></div></div>`; };
  return `${navMes(false)}
  <div class="card" style="padding:16px"><div class="row" style="gap:12px">${logoBanco({ logo: 'mercado-credito', banco: 'Mercado Pago' })}<div class="mid" style="flex:1"><div class="t" style="font-weight:600">${esc(pnome(dono))}${contaMP ? ' · paga pela conta ' + esc(contaMP.nome) : ''}</div><div class="s">${D.dia ? 'vence todo dia ' + D.dia + ' · ' : ''}compras no Mercado Livre e dinheiro emprestado</div></div></div>
    <div class="ctri"><div><span>Limite</span><b>${D.lim ? esc(brl(D.lim)) : '—'}</b></div><div style="text-align:center"><span>Usado</span><b>${esc(brl(D.usado))}</b></div><div style="text-align:right"><span>Disponível</span><b class="${D.lim && disp < 0 ? 'neg' : 'pos'}">${D.lim ? (disp < 0 ? '− ' : '') + esc(brl(Math.abs(disp))) : '—'}</b></div></div>
    ${D.lim ? `<div class="limbar ${pc >= 100 ? 'cheio' : pc >= 80 ? 'alto' : ''}" style="margin:8px 0 4px"><i style="width:${Math.min(100, pc)}%"></i></div>` : ''}
    <div class="tiny">${D.lim ? pc + '% usado · ' : ''}${D.em ? 'limite anotado do app em ' + esc(dshort(D.em)) : 'limite não anotado'} · <button class="linkbtn" data-mc4="limite" style="padding:0">Atualizar</button></div>
    ${D.extra ? `<div class="cxt"><span>Dinheiro Extra</span><span><b>${esc(brl(D.usadoExtra))}</b> de ${esc(brl(D.extra))}</span></div>` : ''}
    ${D.jurAb > 0.009 ? `<div class="cxt red"><span>Juros e IOF nas parcelas</span><b>${esc(brl(D.jurAb))}</b></div>` : ''}
    <div class="cfat"><div><div class="tiny">Parcelas de ${nm}${doMes.length ? ' · vence' + (doMes.length > 1 ? 'm ' + doMes.map(g => dshort(g.venc)).join(', ') : ' ' + esc(dshort(doMes[0].venc))) : ''}</div><b>${esc(brl(tot))}</b>${pago > 0.009 && pago < tot - 0.009 ? `<div class="tiny">pago ${esc(brl(pago))} · falta <b>${esc(brl(r2(tot - pago)))}</b></div>` : jm > 0.009 && pago < 0.009 ? `<div class="tiny">${esc(brl(jm))} são juros</div>` : ''}</div>${st ? `<span class="selo ${st[1]}">${st[0]}</span>` : '<span class="selo">Sem parcelas</span>'}</div></div>
  <div class="cat4s">${at('compras', 'list', 'Compras')}${at('pagar', 'credit-card-pay', 'Pagar')}${at('limite', 'chart-donut-3', 'Limite')}${at('venc', 'calendar-event', 'Vencim.')}</div>
  <div class="card" style="padding:12px 14px 6px"><b>Compras e empréstimos</b>${L.length ? L.map(card).join('') : '<p class="small muted" style="margin:6px 0 10px">Nenhuma compra ou empréstimo.</p>'}</div>
  <p class="tiny" style="text-align:center">Tocar num contrato abre a tela dele: Pagar, Ligar, Antecipar e Parcelas.</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mc4]'); if (!b || !/^mc:/.test(V.maisSec || '') || V.tab !== 'ajustes') return;
  const d = V.maisSec.slice(3), k = b.dataset.mc4;
  if (k === 'compras') { limpaFiltros(); V.voltaPg = { tab: 'ajustes', sec: V.maisSec, nome: 'Mercado Crédito' }; V.fConta = 'mc:' + d; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); }
  else if (k === 'pagar') pagarMCSheet(d); else if (k === 'limite') limiteMC(d); else if (k === 'venc') vencMCSheet(d);
});
// vencimentos do Mercado Crédito, por dia: a pagar (o próximo aberto) e pagos
function vencMCSheet(dono) {
  const G = diasMC(dono), aP = G.filter(g => g.pago < g.tot - 0.009).sort((a, b) => a.venc.localeCompare(b.venc)), pg = G.filter(g => g.pago >= g.tot - 0.009).sort((a, b) => b.venc.localeCompare(a.venc));
  const dia = (g, ab) => { const s = stDia(g); return `<details class="card" style="padding:10px 14px;margin:0 0 8px" ${ab ? 'open' : ''}><summary class="row between" style="list-style:none;cursor:pointer"><b>${esc(MES[+g.venc.slice(5, 7) - 1])} ${g.venc.slice(0, 4)} · ${esc(dshort(g.venc))}</b><span class="row" style="gap:8px"><b>${esc(brl(g.tot))}</b><span class="selo ${s[1]}">${s[0]}</span></span></summary>
    ${g.L.map(q => `<div class="cmr" style="padding:6px 0;border-top:1px solid var(--line)"><span>${esc(q.c.nome)} ${q.x.n}/${q.c.parcelas.length}${q.x.pago ? ' <span style="color:var(--grn)">· paga</span>' : ''}</span><b>${esc(brl(q.x.valor))}</b></div>`).join('')}
    ${g.pago < g.tot - 0.009 ? `<div class="grid2" style="margin:8px 0 2px"><button class="btn sm pri" data-mvp="${g.venc}">${ti('credit-card-pay', 14)} Pagar</button><button class="btn sm" data-mvl="${g.venc}">${ti('link', 14)} Ligar pagamento</button></div><div class="tiny">O débito do extrato paga todas as parcelas do dia juntas.</div>` : ''}</details>`; };
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Vencimentos · Mercado Crédito</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    ${aP.length ? `<div class="grupo-t">A pagar</div>${aP.map((g, i) => dia(g, i === 0)).join('')}` : ''}${pg.length ? `<div class="grupo-t">Pagos</div>${pg.map(g => dia(g, false)).join('')}` : ''}${G.length ? '' : '<p class="small muted">Nenhum vencimento.</p>'}`);
  s.querySelectorAll('[data-mvp]').forEach(b => b.onclick = () => { s.remove(); pagarMCSheet(dono, b.dataset.mvp); });
  s.querySelectorAll('[data-mvl]').forEach(b => b.onclick = () => { s.remove(); ligarMCSheet(dono, b.dataset.mvl); });
}
// pagar as parcelas de um dia (a mais antiga em aberto, se nenhum dia foi escolhido)
function pagarMCSheet(dono, venc) {
  const aP = diasMC(dono).filter(g => g.pago < g.tot - 0.009).sort((a, b) => a.venc.localeCompare(b.venc)); if (!aP.length) { toast('Nada em aberto no Mercado Crédito'); return; }
  const g0 = aP.find(g => g.venc === venc) || aP[0], hoje = today(), contas = ativas().filter(x => x.tipo === 'conta').sort((a, z) => (ehMPbanco(z.banco) && z.dono === dono) - (ehMPbanco(a.banco) && a.dono === dono));
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Pagar · Mercado Crédito</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <label class="l">Vencimento</label><select class="f" id="pm-g">${aP.map((g, i) => `<option value="${i}" ${g === g0 ? 'selected' : ''}>${esc(dshort(g.venc))} · ${g.L.filter(q => !q.x.pago).length} parcela(s) · ${esc(brl(r2(g.tot - g.pago)))}</option>`).join('')}</select>
    <div class="grid2"><div><label class="l">Valor pago (R$)</label><input class="f" id="pm-v" inputmode="decimal"></div><div><label class="l">Data</label><input class="f" id="pm-d" type="date" value="${hoje}"></div></div>
    <label class="l">Pago com</label><select class="f" id="pm-c">${contas.map(x => `<option value="${x.id}">${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
    <p class="tiny">Pagou menos antes do vencimento (antecipou): a diferença vira desconto.</p>
    <div class="grid2" style="margin-top:10px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="pm-ok">Confirmar</button></div>`);
  const q = x => s.querySelector(x), poe = () => { const g = aP[+q('#pm-g').value]; q('#pm-v').value = r2(g.tot - g.pago).toFixed(2).replace('.', ','); }; poe(); q('#pm-g').onchange = poe;
  q('#pm-ok').onclick = () => { const g = aP[+q('#pm-g').value], V0 = Math.abs(P.money(q('#pm-v').value)) || 0, D0 = q('#pm-d').value || hoje, cid = q('#pm-c').value; if (!(V0 > 0) || !cid) { toast('Informe o valor e a conta'); return; }
    const ag = Date.now(), t = { id: 'm:' + uid(), conta: cid, data: D0, desc: 'Pagamento Mercado Crédito', nome: 'Pagamento Mercado Crédito', valor: -r2(V0), tipo: 'pagdivida', cat: '', sub: '', manual: true, travado: true, criado: ag, upd: ag };
    S.tx.push(t); IDX = null; const r = pagaParcelas(t, g.L.filter(q => !q.x.pago), ag); PAGOS_MC = null; save(); s.remove(); render();
    toast(r.dif > 0.009 ? 'Pago, com ' + brl(r.dif) + ' de desconto' : r.dif < -0.009 && !r.emDia ? 'Pago, com ' + brl(-r.dif) + ' de juros por atraso' : 'Parcelas pagas'); };
}
// ligar um débito do extrato às parcelas de um dia
function ligarMCSheet(dono, venc) {
  const g = diasMC(dono).find(x => x.venc === venc); if (!g) return; const falta = r2(g.tot - g.pago), ok = new Set(S.contas.filter(k => k.tipo === 'conta').map(k => k.id));
  const L = live().filter(t => t.valor < 0 && ok.has(t.conta) && !t.contrato && t.tipo !== 'transf' && t.data >= P.addDays(venc, -40) && t.data <= P.addDays(venc, 15)).sort((a, b) => Math.abs(-a.valor - falta) - Math.abs(-b.valor - falta)).slice(0, 8);
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Ligar pagamento</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 8px">Mercado Crédito · vence ${esc(dshort(venc))} · ${esc(brl(falta))}</p>
    ${L.length ? `<div class="menu">${L.map(t => `<button class="linha" data-mlg="${esc(t.id)}" style="width:100%;text-align:left"><div class="mid"><div class="t">${esc(t.nome || t.desc)}</div><div class="s">${esc(dshort(t.data))} · ${esc((conta(t.conta) || {}).nome || '')}</div></div><b class="small">${esc(brl(-t.valor))}</b></button>`).join('')}</div>` : '<div class="card empty small">Nenhum pagamento perto dessa data nas contas.</div>'}`);
  s.querySelectorAll('[data-mlg]').forEach(b => b.onclick = () => { const t = S.tx.find(y => y.id === b.dataset.mlg); pagaParcelas(t, g.L.filter(q => !q.x.pago), Date.now()); PAGOS_MC = null; save(); s.remove(); render(); toast('Pagamento ligado às parcelas de ' + dshort(venc)); });
}
// ===== v69.5: Empréstimos e financiamentos (tela própria no Menu) =====
const quitadoC = c => c.total > 0 && c.pagas >= c.total;
function abreEmprest(id) { const c = S.contratos.find(k => k.id === id); if (!c) return; document.querySelectorAll('.sheetbg').forEach(x => x.remove());
  V.voltaConta = V.tab === 'ajustes' && V.maisSec ? V.maisSec : V.tab; V.tab = 'ajustes'; V.maisSec = 'emprest:' + id; render(); window.scrollTo(0, 0); }
// o que falta numa parcela (descontando o que já foi pago em partes)
const faltaParc = x => x.pago ? 0 : r2(x.valor - (x.parcial || 0));
function statusParc(x) { const h = today(); return x.pago ? ['Paga', 'grn'] : x.parcial > 0.009 ? ['Parte paga', 'amb'] : x.venc < h ? ['Atrasada', 'red'] : ['A vencer', 'amb']; }
function secEmprestimos() {
  const mk = V.mes, ct = S.contratos.filter(c => (V.quem === 'all' || c.dono === V.quem) && !ehMC(c) && c.parcelas), ab = ct.filter(c => !quitadoC(c)), qt = ct.filter(quitadoC);
  const doMes = ab.flatMap(c => c.parcelas.filter(x => mkey(x.venc) === mk)), falta = ab.reduce((a, c) => a + restoContrato(c), 0);
  const sug = ab.map(c => { const q = quitacaoSugerida(c); return q ? { c, q } : null; }).filter(Boolean);
  const cardC = c => { const prox = c.parcelas.find(x => !x.pago), atr = parcAtrasadas(c), st = prox ? statusParc(atr[0] || prox) : ['Quitado', 'grn'], pct = c.total ? c.pagas / c.total * 100 : 0, xm = c.parcelas.find(x => mkey(x.venc) === mk) || prox;
    return `<div class="card ccm" data-abreemp="${c.id}" style="cursor:pointer"><div class="row" style="gap:12px">${iconeDivida(c, 40)}<div class="mid" style="flex:1;min-width:0"><div class="t">${esc(c.nome)}</div><div class="s">${esc(pnome(c.dono))}${c.taxa ? ' · ' + esc(String(c.taxa).replace('.', ',')) + '% ao mês' : ''}</div></div><div style="text-align:right"><b>${esc(brl(restoContrato(c)))}</b><div class="tiny">falta</div></div></div>
      <div class="bar" style="margin:10px 0 6px"><i style="width:${pct}%;background:var(--acc)"></i></div>
      <div class="row between small">${quitadoC(c) ? `<span>${c.pagas} de ${c.total} pagas${c.quitado ? ' · quitado em ' + esc(dshort(c.quitado)) : ''}</span>` : `<span>Parcela ${xm.n} de ${c.total} · ${esc(dshort(xm.venc))} · ${esc(brl(faltaParc(xm) || xm.valor))}</span>`}<span class="selo ${st[1]}">${atr.length > 1 ? atr.length + ' atrasadas' : st[0]}</span></div></div>`; };
  return `${navMes(true)}
    <div class="card" style="padding:16px"><div class="grid2"><div><div class="tiny">Falta pagar</div><b style="font-size:20px">${esc(brl(falta))}</b></div><div style="text-align:right"><div class="tiny">Parcelas de ${esc(MES[+mk.slice(5) - 1].toLowerCase())}</div><b style="font-size:20px">${esc(brl(doMes.reduce((a, x) => a + x.valor, 0)))}</b></div></div></div>
    ${sug.map(x => `<div class="banner amb" style="margin:0 0 10px">${ti('help-circle', 18)} <span>O pagamento de <b>${esc(brl(-x.q.t.valor))}</b> em ${esc(dshort(x.q.t.data))} quitou <b>${esc(x.c.nome)}</b>? Faltavam ${esc(brl(x.q.soma))}.</span><button class="btn sm" data-quitar="${x.c.id}" data-qtx="${esc(x.q.t.id)}">Sim</button></div>`).join('')}
    ${creditoSemContratoBanners()}
    ${ab.length ? ab.map(cardC).join('') : `<div class="card empty small"><div class="e">${ti('building-bank', 40)}</div>Nenhum empréstimo em aberto. Use o + para cadastrar ou importar o PDF do contrato.</div>`}
    ${qt.length ? `<div class="grupo-t">Quitados · ${qt.length}</div>${qt.map(cardC).join('')}` : ''}
    <p class="tiny" style="text-align:center">Mercado Crédito fica em Crédito em app e loja.</p>`;
}
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function telaEmprestimo(c) {
  if (!c) return '<div class="card empty">Empréstimo não encontrado.</div>';
  const P0 = c.parcelas || [], pagas = P0.filter(x => x.pago), pend = P0.filter(x => !x.pago), atr = parcAtrasadas(c), prox = pend[0], pct = P0.length ? pagas.length / P0.length * 100 : 0;
  const eco = P0.reduce((a, x) => a + (x.pago && x.desc > 0 ? x.desc : 0), 0), jur = c.totalPagar && c.liberado ? c.totalPagar - c.liberado : 0, qs = pend.length ? quitacaoSugerida(c) : null;
  const at = (k, ic, t) => `<button class="cat4" data-em4="${k}">${ti(ic, 20)}<span>${t}</span></button>`;
  const txDe = x => x.pagoTx && S.tx.find(y => y.id === x.pagoTx && !y.del);
  const ln = x => { const st = statusParc(x), t = txDe(x), ct = t && conta(t.conta);
    return `<div class="cmr" style="padding:9px 0;border-top:1px solid var(--line);align-items:center"><span><span style="color:var(--tx);font-weight:500">${x.n} · ${esc(dshort(x.venc))} <span class="tiny">(${DSEM[new Date(x.venc + 'T12:00:00').getDay()]})</span></span><br><span class="tiny">${x.pago ? 'paga ' + esc(dshort(x.pagoEm || x.venc)) + (t ? ' · ' + esc(ct ? ct.nome : '') + ((x.pagoTxs || []).length > 1 ? ' · em ' + x.pagoTxs.length + ' partes' : '') : '') : x.parcial > 0.009 ? 'pago ' + esc(brl(x.parcial)) + ' · falta ' + esc(brl(faltaParc(x))) : ''}</span></span><span style="text-align:right"><b>${esc(brl(x.pago && t && !((x.pagoTxs || []).length > 1) ? -(t.valorOrig != null ? t.valorOrig : t.valor) / Math.max(1, (S.contratos.flatMap(k => k.parcelas || []).filter(y => y.pagoTx === t.id).length)) : x.valor))}</b>${!x.pago ? `<br><span class="selo ${st[1]}">${st[0]}</span>` : ''}</span></div>`; };
  return `<div class="card" style="padding:16px"><div class="row" style="gap:12px">${iconeDivida(c, 40)}<div class="mid" style="flex:1"><div class="t" style="font-weight:600">${esc(pnome(c.dono))} · ${P0.length} parcelas${P0.length && !c.variavel ? ' de ' + esc(brl((prox || P0[0]).valor)) : ''}</div><div class="s">${c.liberado ? 'pegou ' + esc(brl(c.liberado)) + (c.contratado ? ' em ' + esc(dshort(c.contratado)) : '') : ''}${c.totalPagar ? ' · vai pagar ' + esc(brl(c.totalPagar)) : ''}</div></div></div>
      <div class="ctri"><div><span>Pagas</span><b>${pagas.length} de ${P0.length}</b></div><div style="text-align:center"><span>Falta</span><b>${esc(brl(restoContrato(c)))}</b></div><div style="text-align:right"><span>Juros</span><b>${c.taxa ? esc(String(c.taxa).replace('.', ',')) + '% a.m.' : jur > 0.009 ? esc(brl(jur)) : '—'}</b></div></div>
      <div class="bar" style="margin:8px 0 4px"><i style="width:${pct}%;background:var(--acc)"></i></div>
      ${prox ? `<div class="cfat"><div><div class="tiny">Parcela ${prox.n} · vence ${esc(dshort(prox.venc))}</div><b>${esc(brl(faltaParc(prox)))}</b>${prox.parcial > 0.009 ? `<div class="tiny">pago ${esc(brl(prox.parcial))} de ${esc(brl(prox.valor))}</div>` : ''}</div><span class="selo ${statusParc(prox)[1]}">${statusParc(prox)[0]}</span></div>` : `<div class="tiny" style="margin-top:6px">Quitado${c.quitado ? ' em ' + esc(dshort(c.quitado)) : ''}.</div>`}
      ${eco > 0.009 ? `<div class="tiny" style="margin-top:6px;color:var(--grn)">Economizou ${esc(brl(eco))} pagando adiantado.</div>` : ''}</div>
    ${atr.length ? `<div class="banner red" style="margin:0 0 10px">${ti('alert-triangle', 18)} <span>${atr.length} parcela(s) atrasada(s): <b>${esc(brl(atr.reduce((a, x) => a + faltaParc(x), 0)))}</b>. Atrasar cobra juros.</span></div>` : ''}
    ${qs ? `<div class="banner amb" style="margin:0 0 10px">${ti('help-circle', 18)} <span>O pagamento de <b>${esc(brl(-qs.t.valor))}</b> em ${esc(dshort(qs.t.data))} quitou esta dívida? Faltavam ${esc(brl(qs.soma))}.</span><button class="btn sm" data-quitar="${c.id}" data-qtx="${esc(qs.t.id)}">Sim</button></div>` : ''}
    <div class="cat4s">${at('pagar', 'credit-card-pay', 'Pagar')}${at('ligar', 'link', 'Ligar pagam.')}${at('antec', 'bolt', 'Antecipar')}${at('parcelas', 'calendar-event', 'Parcelas')}</div>
    ${pend.length ? `<div class="card" style="padding:12px 14px 6px"><b>Próximas parcelas</b>${pend.slice(0, 4).map(ln).join('')}${pend.length > 4 ? `<div class="tiny" style="padding:8px 0">e mais ${pend.length - 4} em Parcelas</div>` : ''}<div class="tiny" style="padding:8px 0">Vencimento em fim de semana ou feriado vale o próximo dia útil.</div></div>` : ''}
    ${pagas.length ? `<div class="card" style="padding:12px 14px 6px"><b>Pagas</b>${pagas.slice(-4).reverse().map(ln).join('')}</div>` : ''}
    <p class="tiny" style="text-align:center">Valores, datas, nomes no extrato e conta: no lápis.</p>`;
}
document.addEventListener('click', e => {
  const im = e.target.closest('[data-irmenu]'); if (im) { V.tab = 'ajustes'; V.maisSec = im.dataset.irmenu; render(); window.scrollTo(0, 0); return; }
  const a = e.target.closest('[data-abreemp]'); if (a) { e.stopPropagation(); abreEmprest(a.dataset.abreemp); return; }
  const ed = e.target.closest('[data-emedit]'); if (ed) { const c = S.contratos.find(k => k.id === ed.dataset.emedit); if (c) editarContrato(c); return; }
  const b = e.target.closest('[data-em4]'); if (!b || !/^emprest:/.test(V.maisSec || '') || V.tab !== 'ajustes') return;
  const c = S.contratos.find(k => k.id === V.maisSec.slice(8)); if (!c) return; const k = b.dataset.em4;
  if (k === 'pagar') pagarParcelaSheet(c); else if (k === 'ligar') ligarParcelaSheet(c); else if (k === 'parcelas') detalheContrato(c);
  else if (k === 'antec') { if (!(c.parcelas || []).some(x => !x.pago)) { toast('Já está quitado'); return; } quitarSheet(c); }
});
// Pagar: registra a saída da conta e dá baixa na parcela mais antiga em aberto
function pagarParcelaSheet(c0) {
  const L = c0 ? [c0] : S.contratos.filter(c => !ehMC(c) && (c.parcelas || []).some(x => !x.pago) && (V.quem === 'all' || c.dono === V.quem));
  const op = L.map(c => ({ c, x: c.parcelas.filter(x => !x.pago).sort((a, b) => a.venc.localeCompare(b.venc))[0] })).filter(o => o.x).sort((a, b) => a.x.venc.localeCompare(b.x.venc));
  if (!op.length) { toast('Nenhuma parcela em aberto'); return; }
  const hoje = today();
  const contaP = c => { const u = live().filter(t => t.contrato === c.id && t.valor < 0).sort((a, b) => b.data.localeCompare(a.data))[0]; return u ? u.conta : ((ativas().find(x => x.tipo === 'conta' && x.dono === c.dono) || ativas().find(x => x.tipo === 'conta') || {}).id); };
  const contas = ativas().filter(x => x.tipo === 'conta');
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Pagar parcela</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <label class="l">Parcela</label><select class="f" id="pp-q">${op.map((o, i) => `<option value="${i}">${esc(o.c.nome)} · ${o.x.n}/${o.c.parcelas.length} · ${esc(dshort(o.x.venc))} · ${esc(brl(faltaParc(o.x)))}</option>`).join('')}</select>
    <div class="grid2"><div><label class="l">Valor pago (R$)</label><input class="f" id="pp-v" inputmode="decimal"></div><div><label class="l">Data</label><input class="f" id="pp-d" type="date" value="${hoje}"></div></div>
    <label class="l">Pago com</label><select class="f" id="pp-c">${contas.map(x => `<option value="${x.id}">${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
    <p class="tiny">Pagou menos antes do vencimento: vira desconto. Pagou mais depois do vencimento: a diferença vira juros por atraso.</p>
    <div class="grid2" style="margin-top:10px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="pp-ok">Confirmar</button></div>`);
  const q = x => s.querySelector(x), poe = () => { const o = op[+q('#pp-q').value]; q('#pp-v').value = faltaParc(o.x).toFixed(2).replace('.', ','); q('#pp-c').value = contaP(o.c) || ''; };
  poe(); q('#pp-q').onchange = poe;
  q('#pp-ok').onclick = () => { const o = op[+q('#pp-q').value], V0 = Math.abs(P.money(q('#pp-v').value)) || 0, D = q('#pp-d').value || hoje, cid = q('#pp-c').value; if (!(V0 > 0) || !cid) { toast('Informe o valor e a conta'); return; }
    const ag = Date.now(), t = { id: 'm:' + uid(), conta: cid, data: D, desc: 'Parcela ' + o.c.nome, nome: 'Parcela ' + o.c.nome, valor: -r2(V0), tipo: 'pagdivida', cat: '', sub: '', manual: true, travado: true, criado: ag, upd: ag };
    S.tx.push(t); IDX = null;
    if (V0 + (o.x.parcial || 0) < o.x.valor * 0.8) { o.x.parcial = r2((o.x.parcial || 0) + V0); o.x.parcialTxs = [...(o.x.parcialTxs || []), t.id]; t.contrato = o.c.id; o.c.upd = ag; save(); s.remove(); render(); toast('Parte paga: faltam ' + brl(faltaParc(o.x))); return; }
    const r = pagaParcelas(t, [{ c: o.c, x: o.x }], ag); if ((o.x.parcialTxs || []).length) { o.x.pagoTxs = [...o.x.parcialTxs, t.id]; delete o.x.parcialTxs; delete o.x.parcial; }
    save(); s.remove(); render(); toast(r.dif > 0.009 ? 'Parcela paga, com ' + brl(r.dif) + ' de desconto' : r.dif < -0.009 && !r.emDia ? 'Parcela paga, com ' + brl(-r.dif) + ' de juros por atraso' : 'Parcela paga'); };
}
// Ligar pagamento: pagamentos do extrato perto do vencimento da próxima parcela (ou de uma paga sem lançamento)
function ligarParcelaSheet(c) {
  const alvo = (c.parcelas || []).find(x => x.pago && !x.pagoTx) || (c.parcelas || []).find(x => !x.pago); if (!alvo) { toast('Nenhuma parcela para ligar'); return; }
  const ok = new Set(S.contas.filter(k => k.tipo === 'conta').map(k => k.id)), ref = alvo.pagoEm || alvo.venc, ja = new Set(alvo.parcialTxs || []);
  const L = live().filter(t => t.valor < 0 && ok.has(t.conta) && !t.contrato && t.tipo !== 'transf' && t.data >= P.addDays(ref, -40) && t.data <= P.addDays(ref, 15)).sort((a, b) => Math.abs(-a.valor - faltaParc(alvo)) - Math.abs(-b.valor - faltaParc(alvo))).slice(0, 8);
  const s = sheet(`<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Ligar pagamento</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="small muted" style="margin:0 0 8px">${esc(c.nome)} · parcela ${alvo.n} · ${alvo.pago ? 'paga sem lançamento' : 'vence ' + esc(dshort(alvo.venc))} · ${esc(brl(alvo.pago ? alvo.valor : faltaParc(alvo)))}</p>
    ${L.length ? `<div class="menu">${L.map(t => `<button class="linha" data-lpg="${esc(t.id)}" style="width:100%;text-align:left"><div class="mid"><div class="t">${esc(t.nome || t.desc)}</div><div class="s">${esc(dshort(t.data))} · ${esc((conta(t.conta) || {}).nome || '')}</div></div><b class="small">${esc(brl(-t.valor))}</b></button>`).join('')}</div>` : '<div class="card empty small">Nenhum pagamento perto dessa data nas contas.</div>'}
    <p class="tiny">Se a parcela foi paga em partes (ex.: metade para cada pessoa), ligue cada pagamento: a parcela fica paga quando a soma bater.</p>`);
  s.querySelectorAll('[data-lpg]').forEach(b => b.onclick = () => { const t = S.tx.find(y => y.id === b.dataset.lpg), ag = Date.now(), A = -t.valor;
    if (!alvo.pago && A + (alvo.parcial || 0) < alvo.valor * 0.8) { alvo.parcial = r2((alvo.parcial || 0) + A); alvo.parcialTxs = [...(alvo.parcialTxs || []), t.id]; t.contrato = c.id; if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); t.upd = ag; c.upd = ag; save(); s.remove(); render(); toast('Parte ligada: faltam ' + brl(faltaParc(alvo))); return; }
    if (alvo.pago) { alvo.pagoTx = t.id; alvo.pagoEm = t.data; delete alvo.manual; t.contrato = c.id; acertoParcela(c, alvo, A, t.data); if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); somaDescontoTx(t); t.upd = ag; }
    else { const partes = alvo.parcialTxs || []; pagaParcelas(t, [{ c, x: alvo }], ag); if (partes.length) { alvo.pagoTxs = [...partes, t.id]; delete alvo.parcialTxs; delete alvo.parcial; } }
    c.upd = ag; ajustaContrato(c); save(); s.remove(); render(); toast('Pagamento ligado à parcela ' + alvo.n); });
}
// v69.5: crédito que caiu na conta sem contrato (ex.: “Crédito em Parcelas Fixas”) e foi quitado depois com um “Pagamento de parcela”
function creditosSemContrato() {
  const out = [], usados = new Set();
  const ents = live().filter(e => e.valor > 0 && e.tipo === 'entdivida' && !e.contrato && !e.semQuit);
  for (const e of ents) { const t = live().filter(t => t.conta === e.conta && t.valor < 0 && !t.contrato && !t.desligado && !t.semQuit && !usados.has(t.id) && t.data >= e.data && t.data <= P.addDays(e.data, 45) && -t.valor >= e.valor - 0.009 && -t.valor <= e.valor * 1.6 && /EMPREST|PARCELA|CREDITO/.test(P.norm((t.desc || '') + ' ' + (t.nome || '')))).sort((a, b) => a.data.localeCompare(b.data))[0];
    if (t) { usados.add(t.id); out.push({ e, t }); } }
  return out;
}
function creditoSemContratoBanners() {
  return creditosSemContrato().map(({ e, t }) => `<div class="banner amb" style="margin:0 0 10px;flex-wrap:wrap">${ti('help-circle', 18)} <span style="flex:1 1 100%">O pagamento de <b>${esc(brl(-t.valor))}</b> em ${esc(dshort(t.data))} parece a quitação do crédito de <b>${esc(brl(e.valor))}</b> que caiu em ${esc(dshort(e.data))} (${esc(e.nome || e.desc)}).</span><span class="row" style="gap:6px;margin:8px 0 0 26px"><button class="btn sm pri" data-csq="${esc(e.id)}~~${esc(t.id)}">É isso: quitado</button><button class="btn sm" data-csn="${esc(e.id)}~~${esc(t.id)}">Não</button></span></div>`).join('');
}
document.addEventListener('click', e => {
  const y = e.target.closest('[data-csq]'), n = e.target.closest('[data-csn]'); if (!y && !n) return; e.stopPropagation();
  const [eid, tid] = (y || n).dataset[y ? 'csq' : 'csn'].split('~~'), en = S.tx.find(x => x.id === eid), t = S.tx.find(x => x.id === tid), ag = Date.now(); if (!en || !t) return;
  if (n) { t.semQuit = true; en.semQuit = true; t.upd = en.upd = ag; save(); render(); return; }
  const ct = conta(t.conta) || {}, A = r2(-t.valor), id = 'ct:q' + uid();
  const c = { id, nome: (en.nome || en.desc || 'Crédito').replace(/^Valor creditado\s*/i, '') + ' · ' + (ct.nome || ''), tipo: 'emprestimo', dono: ct.dono || S.eu, banco: ct.banco || '', ...(ehMPbanco(ct.banco) ? { mc: true, modo: 'dinheiro' } : {}), // Mercado Pago fica com o Mercado Crédito
    liberado: r2(en.valor), totalPagar: A, contratado: en.data, quitado: t.data,
    parcelas: [{ n: 1, venc: t.data, valor: A, pago: true, pagoEm: t.data, pagoTx: t.id }], criado: ag, upd: ag };
  S.contratos.push(ajustaContrato(c)); t.contrato = id; en.contrato = id; if (t.tipo !== 'pagdivida') Object.assign(t, { tipo: 'pagdivida', cat: '', sub: '' }); t.upd = en.upd = ag;
  if (A - en.valor > 0.009) { const nm = 'Juros - ' + c.nome; S.tx.push({ id: 'jr|' + t.id, conta: t.conta, data: t.data, desc: nm, nome: nm, valor: -r2(A - en.valor), tipo: 'despesa', cat: cn('div'), sub: 'Juros e multas', jurosDe: id, criado: ag, upd: ag }); t.valorOrig = t.valor; t.valor = -r2(en.valor); }
  save(); render(); toast('Registrado como crédito quitado');
});
// v67.6: tela do cartão (resumo, mês a mês, Extrato / Conciliar / Faturas)
const ST_FAT = { paga: ['Paga', 'grn'], parcial: ['Parte paga', 'amb'], atrasada: ['Atrasada', 'red'], aberta: ['Em aberto', 'amb'] };
function detalheCartaoSheet(c, mk0, aba0) {
  if (!c) return;
  const k = cobraDe(c), A = abertoCartao(c), hoje = today(), hm = mkey(hoje);
  const lim = c.limite || 0, pct = lim ? Math.min(100, A.usoLim / lim * 100) : 0, livre = lim - A.usoLim;
  const F = resumoFaturas(c), fm = Object.fromEntries(F.map(f => [f.mk, f]));
  const meses = [...new Set(F.map(f => f.mk).concat([hm]))].sort();
  let mk = mk0 || (F.find(f => f.st !== 'paga') || {}).mk || hm; if (!meses.includes(mk)) mk = hm;
  let aba = aba0 || 'ext', ord = V.cOrd || 'data';
  const nomeMes = m => MES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const cab = k === 'fatura' ? (c.fech && c.venc ? 'Fecha dia ' + c.fech + ' · vence dia ' + c.venc : 'Configurar fechamento e vencimento') : k === 'prazo' ? 'Cada compra vence em ' + (c.prazo || '?') + ' dias' : 'Parcelas mensais' + (c.diaParc ? ' · vencem dia ' + c.diaParc : '');
  const cp = conta(c.pagaPor);
  const pinta = () => {
    const f = fm[mk], I = itensFatura(c, mk), tot = I.reduce((a, t) => a - t.valor, 0);
    const st = f ? ST_FAT[f.st] : null, i0 = meses.indexOf(mk);
    let L = I.slice(); const cmp = { data: (a, b) => b.data.localeCompare(a.data), antigas: (a, b) => a.data.localeCompare(b.data), valor: (a, b) => a.valor - b.valor, nome: (a, b) => (a.nome || a.desc || '').localeCompare(b.nome || b.desc || '') }[ord]; L.sort(cmp);
    const linha = t => { const aberta = abertoT(t), parc = t.parc ? ' [' + esc(t.parc) + ']' : '';
      return `<div class="linha" data-tx="${t.id}" style="cursor:pointer"><div class="mid"><div class="t">${esc(t.nome || t.desc)}${parc}</div><div class="s">${esc(dshort(t.data))}${t.venc ? ' · vence ' + esc(dshort(t.venc)) : ''} · ${pagaT(t) ? (t.pagoEm ? 'paga em ' + esc(dshort(t.pagoEm)) : 'paga') : aberta && t.venc < hoje ? '<b style="color:var(--red)">atrasada</b>' : 'em aberto'}</div></div><span class="v">${esc(brl(-t.valor))}</span></div>`; };
    const corpo = aba === 'ext' ? (L.length ? `<div class="row between" style="margin:12px 2px 6px"><span class="tiny">${L.length} compra(s) · ${esc(brl(tot))}</span><button class="chip" id="ck-ord">Ordenar: ${({ data: 'mais novas', antigas: 'mais antigas', valor: 'maior valor', nome: 'nome' })[ord]}</button></div><div class="menu">${L.map(linha).join('')}</div>` : `<div class="card empty small" style="margin-top:10px">Nenhuma compra em ${esc(nomeMes(mk))}.</div>`)
      : aba === 'con' ? (() => { const S2 = sugestoesLigar(c), P2 = f ? f.pgs : [];
          return `<div class="grupo-t">Pagamentos desta fatura</div>${P2.length ? `<div class="menu">${P2.map(x => `<div class="linha"><div class="mid"><div class="t">Pagamento · ${esc(dshort(x.data))}</div><div class="s">${esc((conta(x.conta) || {}).nome || '')}${x.pagoAuto ? ' · ligado pelo app' : ''}</div></div><span class="v">${esc(brl(f.pv[x.id] || -x.valor))}</span></div>`).join('')}</div>` : `<div class="card empty small">Nenhum pagamento do banco ligado a esta fatura.</div>`}
            ${f && f.semLanc ? `<div class="banner amb" style="margin-top:10px">${f.semLanc} compra(s) paga(s) sem o pagamento no app.<button class="btn sm" data-flanc="${mk}" style="margin-left:auto">Lançar pagamento</button></div>` : ''}
            ${S2.length ? `<div class="banner acc" style="margin-top:10px">${S2.length} pagamento(s) do banco podem pertencer a este cartão.</div>` : ''}
            <button class="btn full" id="ck-conc" style="margin-top:10px">${ti('link', 16)} Conciliar pagamentos agora</button><div class="tiny" style="margin-top:6px">O app liga cada pagamento do banco à fatura certa pelo valor e pela data. Nada é apagado.</div>`; })()
      : (() => { const anos = [...new Set(F.map(x => x.mk.slice(0, 4)))].sort().reverse(); return anos.length ? anos.map(a => { const X = F.filter(x => x.mk.slice(0, 4) === a); return `<div class="grupo-t">${a} · ${esc(brl(X.reduce((q, x) => q + x.total, 0)))}</div><div class="menu">${X.map(x => `<div class="linha" data-fmes="${x.mk}" style="cursor:pointer"><div class="mid"><div class="t">${esc(MES[+x.mk.slice(5) - 1])}</div><div class="s">${x.venc ? 'vence ' + esc(dshort(x.venc)) : ''} · ${ST_FAT[x.st][0]}${x.falta > 0.009 && x.st !== 'paga' ? ' · falta ' + esc(brl(x.falta)) : ''}</div></div><span class="v">${esc(brl(x.total))}</span></div>`).join('')}</div>`; }).join('') : `<div class="card empty small" style="margin-top:10px">Ainda sem faturas.</div>`; })();
    box.innerHTML = `<div class="card" style="margin:0"><div class="row between"><div class="row" style="gap:10px">${logoMini(c, 38)}<div><div style="font-weight:700">${esc(c.nome)} <span class="tiny">${esc(pnome(c.dono))}</span></div><div class="tiny">${esc(cab)}${cp ? ' · paga por ' + esc(cp.nome) : ''}</div></div></div></div>
      ${lim ? `<div class="limbar ${pct >= 100 ? 'cheio' : pct >= 80 ? 'alto' : ''}" style="margin-top:12px"><i style="width:${pct.toFixed(1)}%"></i></div>` : ''}
      <div class="grid2" style="margin-top:10px"><div class="mini2"><div class="k">Em aberto</div><div class="v">${esc(brl(A.total))}</div></div><div class="mini2 ${livre >= 0 && lim ? 'verde' : ''}"><div class="k">${lim ? 'Disponível' : 'Limite'}</div><div class="v">${lim ? esc(brl(livre)) : '<button class="btn sm" id="dk-lim">Informar</button>'}</div><div class="k">${lim ? 'de ' + esc(brl0(lim)) : ''}</div></div></div></div>
    <div class="row between" style="margin:14px 0 6px"><button class="iconbtn" id="ck-prev" ${i0 <= 0 ? 'disabled style="opacity:.3"' : ''} aria-label="Mês anterior">${ti('chevron-left', 18)}</button><div style="text-align:center"><b>${esc(nomeMes(mk))}</b><div class="tiny">${st ? `<span class="tag ${st[1]}">${st[0]}</span> ` : ''}${f && f.venc ? 'vence ' + esc(dshort(f.venc)) : ''}</div></div><button class="iconbtn" id="ck-next" ${i0 >= meses.length - 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Próximo mês">${ti('chevron-right', 18)}</button></div>
    <div class="grid2"><div class="mini2"><div class="k">Gastos do mês</div><div class="v">${esc(brl(tot))}</div></div><div class="mini2"><div class="k">Pagamentos feitos</div><div class="v">${esc(brl(f ? f.pagoBanco || f.pagoCompras : 0))}</div></div></div>
    <div class="seg" style="margin-top:12px">${[['ext', 'Extrato'], ['con', 'Conciliar'], ['fat', 'Faturas']].map(([a, n]) => `<button data-ca="${a}" class="${aba === a ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${corpo}
    <div class="grid2" style="margin-top:14px">${f && f.st !== 'paga' ? `<button class="btn pri" id="dk-pagar">${ti('credit-card-pay', 16)} Pagar fatura</button>` : `<button class="btn" id="dk-lanc">${ti('list-details', 16)} Lançamentos</button>`}<button class="btn" id="dk-reab">${ti('refresh', 16)} Reabrir</button></div>
    <div class="grid2" style="margin-top:10px"><button class="btn" id="dk-ed2">${ti('settings', 16)} Configurar</button><button class="btn" id="dk-fat">${ti('receipt', 16)} Pagamentos</button></div>`;
    const q = x => box.querySelector(x);
    box.querySelectorAll('[data-ca]').forEach(b => b.onclick = () => { aba = b.dataset.ca; pinta(); });
    box.querySelectorAll('[data-fmes]').forEach(b => b.onclick = () => { mk = b.dataset.fmes; aba = 'ext'; pinta(); });
    if (q('#ck-prev')) q('#ck-prev').onclick = () => { if (i0 > 0) { mk = meses[i0 - 1]; pinta(); } };
    if (q('#ck-next')) q('#ck-next').onclick = () => { if (i0 < meses.length - 1) { mk = meses[i0 + 1]; pinta(); } };
    if (q('#ck-ord')) q('#ck-ord').onclick = () => { const O = ['data', 'antigas', 'valor', 'nome']; ord = V.cOrd = O[(O.indexOf(ord) + 1) % 4]; pinta(); };
    if (q('#ck-conc')) q('#ck-conc').onclick = () => { conciliaFaturas(); save(); s.remove(); detalheCartaoSheet(c, mk, 'con'); toast('Pagamentos conferidos'); };
    box.querySelectorAll('[data-flanc]').forEach(b => b.onclick = () => { s.remove(); lancarPagamento(c, b.dataset.flanc); });
    if (q('#dk-pagar')) q('#dk-pagar').onclick = () => { s.remove(); pagarFaturaSheet(c, mk); };
    if (q('#dk-lanc')) q('#dk-lanc').onclick = () => { s.remove(); limpaFiltros(); V.fConta = c.id; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); };
    if (q('#dk-reab')) q('#dk-reab').onclick = () => { s.remove(); refazSituacaoSheet(c); };
    if (q('#dk-fat')) q('#dk-fat').onclick = () => { s.remove(); faturaMesSheet(c, mk); };
    const ed = () => { s.remove(); editarConta(c); };
    if (q('#dk-ed2')) q('#dk-ed2').onclick = ed; if (q('#dk-lim')) q('#dk-lim').onclick = ed;
  };
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button><b>${esc(c.nome)}</b><button class="iconbtn" id="dk-edit" aria-label="Editar" style="box-shadow:none;background:var(--soft)">${ti('pencil', 18)}</button></div><div id="ck-box"></div>`);
  const box = s.querySelector('#ck-box');
  s.querySelector('#dk-edit').onclick = () => { s.remove(); editarConta(c); };
  pinta();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-lfat]'); if (!b) return; const pg = S.tx.find(x => x.id === b.dataset.lfat); if (!pg) return; const sel = document.querySelector('#ed-lfat-c'), cid = (sel && sel.value) || pg.cartao; const c = conta(cid); if (!c) return; if (pg.cartao !== c.id) { pg.cartao = c.id; pg.cartaoFixo = c.id; pg.upd = Date.now(); save(); } document.querySelectorAll('.sheetbg').forEach(x => x.remove()); ligarPagSheet(c); }, true);
document.addEventListener('click', e => { const x = e.target.closest('[data-cartaod]'); if (!x) return; e.stopPropagation(); const c = conta(x.dataset.cartaod); if (c && (c.tipo === 'cartao' || c.tipo === 'loja') && !e.target.closest('.sheetbg')) abreContaPg(c.id); else detalheCartaoSheet(c); }, true);

// "Bate com o banco?": você informa o saldo que o banco mostra num dia; o app compara e deixa corrigir sem apagar nada
function baterSaldoSheet(c) {
  const hoje = today(), ini = inicioDados(c);
  const sh = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Bate com o banco? · ${esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <div class="grid2"><div><label class="l">Saldo no app do banco (R$)</label><input class="f" id="bs-v" inputmode="decimal" placeholder="R$"></div><div><label class="l">No fim do dia</label><input class="f" id="bs-d" type="date" value="${hoje}" max="${hoje}"></div></div>
    <div class="card" id="bs-res" style="margin:10px 0 0;padding:10px 12px"><div class="tiny">Informe o saldo para comparar.</div></div>
    <div id="bs-acoes"></div>
    <button class="btn full" data-fechar style="margin-top:10px">Fechar</button>`);
  const q = x => sh.querySelector(x);
  const calc = () => { const v = P.money(q('#bs-v').value), d = q('#bs-d').value || hoje, ac = q('#bs-acoes');
    if (q('#bs-v').value.trim() === '' || isNaN(v)) { q('#bs-res').innerHTML = '<div class="tiny">Informe o saldo para comparar.</div>'; ac.innerHTML = ''; return; }
    const app = saldoEm(c, d);
    if (app == null) { q('#bs-res').innerHTML = '<div class="tiny">Esta conta ainda não tem saldo de referência. Use o botão abaixo para definir o saldo desta data como ponto de partida.</div>'; ac.innerHTML = `<button class="btn pri full" id="bs-ref" style="margin-top:10px">Usar como saldo de ${esc(dshort(d))}</button>`; q('#bs-ref').onclick = () => { c.saldoRef = { valor: v, data: d, manual: true }; delete c.semSaldo; delete c.parcial; c.upd = Date.now(); save(); sh.remove(); render(); toast('Saldo definido'); }; return; }
    const dif = r2(v - app);
    q('#bs-res').innerHTML = `<div class="row between small"><span>No app GeMa</span><b>${esc(brl(app))}</b></div><div class="row between small"><span>No banco</span><b>${esc(brl(v))}</b></div>` + (Math.abs(dif) < 0.01 ? '<div class="small" style="color:var(--grn);margin-top:4px">Bate certinho.</div>' : `<div class="row between small" style="color:var(--red);margin-top:4px"><span>Diferença</span><b>${dif > 0 ? '+' : '−'} ${esc(brl(Math.abs(dif)))}</b></div><div class="tiny">${dif > 0 ? 'O banco tem mais: falta lançar uma entrada, ou há uma saída lançada a mais.' : 'O banco tem menos: falta lançar uma saída, ou há uma entrada lançada a mais.'}${ini && d < ini ? ' Esta data é anterior ao primeiro lançamento da conta.' : ''}</div>`);
    ac.innerHTML = Math.abs(dif) < 0.01 ? (fechadaAte(c) >= d ? `<div class="tiny" style="margin-top:10px">${ti('lock', 13, 'style="vertical-align:-2px"')} Já está fechada até ${esc(dshort(c.fechadoAte))}.</div>` : `<button class="btn pri full" id="bs-fecha" style="margin-top:10px">${ti('lock', 16)} Fechar a conta até ${esc(dshort(d))}</button><div class="tiny" style="margin-top:4px">Depois de fechada, mudar valor, data ou apagar lançamentos até essa data pede para reabrir.</div>`) : `<button class="btn full" id="bs-aj" style="margin-top:10px">${ti('adjustments-horizontal', 16)} Criar lançamento de ajuste de ${esc(brl(Math.abs(dif)))}</button><button class="btn full" id="bs-ref" style="margin-top:8px">${ti('map-pin', 16)} Usar o saldo do banco como referência de ${esc(dshort(d))}</button><button class="btn full" id="bs-ls" style="margin-top:8px">${ti('list-details', 16)} Ver lançamentos para achar a diferença</button>`;
    if (q('#bs-aj')) q('#bs-aj').onclick = () => { const ag = Date.now(); S.tx.push({ id: c.id + '|aj|' + uid(), conta: c.id, data: d, desc: 'Ajuste de saldo', nome: 'Ajuste de saldo', valor: dif, tipo: 'neutro', cat: '', sub: '', manual: true, criado: ag, upd: ag }); save(); sh.remove(); render(); toast('Ajuste lançado: ' + brl(Math.abs(dif))); };
    if (q('#bs-fecha')) q('#bs-fecha').onclick = () => { if (d === today()) registraConf(c, v); fechaConta(c, d); save(); sh.remove(); render(); toast(c.nome + ' fechada até ' + dshort(d)); };
    if (q('#bs-ref')) q('#bs-ref').onclick = () => { c.saldoRef = { valor: v, data: d, manual: true }; delete c.semSaldo; delete c.parcial; c.upd = Date.now(); save(); sh.remove(); render(); toast('Saldo de referência atualizado'); };
    if (q('#bs-ls')) q('#bs-ls').onclick = () => { sh.remove(); limpaFiltros(); V.fConta = c.id; V.busca = ''; V.mes = mkey(d); V.tab = 'lanc'; render(); window.scrollTo(0, 0); }; };
  q('#bs-v').oninput = calc; q('#bs-d').oninput = calc;
}
function detalheContaSheet(c) {
  if (!c) return; if (ehCart(c)) { detalheCartaoSheet(c); return; }
  const sd = saldoConta(c), ref = c.saldoRef, cof = S.contas.filter(x => x.tipo === 'invest' && x.daConta === c.id), mk = mkey(today());
  const dsx = difSaldo(c), ult = dsx ? dsx.h : (c.saldosHist || []).slice(-1)[0] || ref, bate = !dsx;
  const tipoNome = { conta: 'Conta', beneficio: 'Benefício', invest: nomeCofre(c), cartao: 'Cartão de crédito', loja: 'Crédito em loja' }[c.tipo] || '';
  const s = sheet(`<div class="row between" style="margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar" style="box-shadow:none;background:var(--soft)">${ti('x', 18)}</button><b>${esc(c.nome)}</b><button class="iconbtn" id="dc-edit" aria-label="Editar" style="box-shadow:none;background:var(--soft)">${ti('pencil', 18)}</button></div>
    <div class="acard" style="background:${corBanco(c)};width:100%;flex:none;cursor:default;padding:15px 16px;box-shadow:0 8px 20px rgba(0,0,0,.15)"><div class="t">${logoMini(c, 28)}<span>${esc(tipoNome)} · ${esc(pnome(c.dono))}</span></div>
      <div class="v" style="font-size:26px">${sd == null ? '—' : (sd < 0 ? '− ' : '') + brlC(Math.abs(sd))}</div>
      <div class="s">${sd != null && sd < 0 && c.tipo === 'invest' ? 'Saldo negativo: informe quanto tem guardado' : ult ? (bate ? (ref && ref.manual && ref.data >= ult.data ? 'Saldo informado por você em ' + dshort(ref.data) : (ult.ok ? 'Conferido com o extrato de ' : 'Bate com o extrato de ') + dshort(ult.data)) : 'Não bate com o extrato de ' + dshort(ult.data)) : sd == null ? 'Saldo ainda não informado' : 'Calculado pelos lançamentos'}</div></div>
    ${(ref && !ref.manual) || (!ref && c.saldoIni) ? `<div class="tiny" style="margin:8px 2px 0">Saldo inicial: ${ref ? `${esc(brl(ref.valor))} em ${esc(dshort(ref.data))}, ${ref.manual ? 'informado por você' : 'vindo do extrato'}` : `${esc(brl(c.saldoIni))}, informado por você`}. <a href="#" id="dc-sini" style="color:var(--acc);font-weight:600">Trocar</a></div>` : ''}
    ${dsx ? `<div class="aviso red" data-difsaldo="${c.id}" style="margin-top:10px">${ti('scale', 18)}<span class="tx">Diferença de ${esc(brl(Math.abs(dsx.dif)))} com o extrato de ${esc(dshort(dsx.h.data))}</span><b class="ac">Resolver</b></div>` : ''}
    ${sd != null && sd < 0 && c.tipo === 'invest' ? `<div class="aviso amb" id="dc-ajneg" style="margin-top:10px">${ti('alert-triangle', 18)}<span class="tx">Só tem resgates aqui. Informe o saldo que o cofrinho tem hoje.</span><b class="ac">Informar</b></div>` : ''}
    ${cof.map(x => { const v = saldoConta(x); return `<div class="card" style="margin:10px 0 0;padding:12px 14px"><div class="row" style="gap:10px">${icBox(x.capital ? 'coins' : 'pig-money', '#6D5FD9', 34)}<div style="flex:1"><div style="font-weight:600">${esc(x.nome)}</div><div class="tiny">${rendeuMes(x, mk) ? 'Rendeu ' + esc(brl(rendeuMes(x, mk))) + ' em ' + MES[+mk.slice(5) - 1].toLowerCase() : nomeCofre(x)}${x.parcial && !x.saldoRef ? ' · só o que entrou pelos extratos' : ''}</div></div><b>${v == null ? '—' : esc(brl(v))}</b></div>
      <div class="grid2" style="margin-top:10px"><button class="btn sm" data-gd="${x.id}" style="background:var(--viobg);color:var(--vio)">Guardar</button><button class="btn sm" data-rs="${x.id}">Resgatar</button></div>${v != null && v < 0 ? `<div class="tiny" style="color:var(--amb);margin-top:6px">Saldo negativo: <a href="#" data-ajc="${x.id}" style="color:inherit;font-weight:700">informe quanto tem</a></div>` : ''}</div>`; }).join('')}
    ${c.tipo === 'invest' ? `<div class="grid2" style="margin-top:10px"><button class="btn sm" data-gd="${c.id}" style="background:var(--viobg);color:var(--vio)">Guardar</button><button class="btn sm" data-rs="${c.id}">Resgatar</button></div>` : ''}
    ${(() => { const L = live().filter(t => t.conta === c.id && mesDe(t) === mk), en = L.filter(t => t.valor > 0).reduce((x, t) => x + t.valor, 0), sa = L.filter(t => t.valor < 0).reduce((x, t) => x - t.valor, 0), nm = MES[+mk.slice(5) - 1].toLowerCase();
      return en || sa ? `<div class="menu" style="margin-top:10px"><div class="linha"><span class="mid muted small">Entrou em ${nm}</span><b class="small" style="color:var(--grn)">+ ${esc(brl(en))}</b></div><div class="linha"><span class="mid muted small">Saiu em ${nm}</span><b class="small" style="color:var(--red)">− ${esc(brl(sa))}</b></div></div>` : ''; })()}
    <div class="grid2" style="margin-top:14px"><button class="btn" id="dc-lanc">${ti('list-details', 16)} Lançamentos</button><button class="btn" id="dc-aj">${ti('scale', 16)} Bate com o banco?</button></div>
    <p class="tiny" style="text-align:center;margin:10px 0 0">Logo, cor, agência e conta: no lápis de editar.</p>`);
  const reabre = () => { s.remove(); detalheContaSheet(conta(c.id)); };
  s.querySelector('#dc-edit').onclick = () => { s.remove(); editarConta(c); };
  s.querySelector('#dc-aj').onclick = () => { s.remove(); baterSaldoSheet(c); };
  if (s.querySelector('#dc-sini')) s.querySelector('#dc-sini').onclick = e => { e.preventDefault(); s.remove(); editarConta(c); setTimeout(() => { const f = document.querySelector('#cc-saldo'); if (f) f.scrollIntoView({ block: 'center' }); }, 150); };
  if (s.querySelector('#dc-ajneg')) s.querySelector('#dc-ajneg').onclick = () => { s.remove(); editarConta(c); };
  s.querySelectorAll('[data-ajc]').forEach(x => x.onclick = ev => { ev.preventDefault(); s.remove(); editarConta(conta(x.dataset.ajc)); });
  s.querySelector('#dc-lanc').onclick = () => { s.remove(); limpaFiltros(); V.fConta = c.id; V.busca = ''; V.tab = 'lanc'; render(); window.scrollTo(0, 0); };
  s.querySelectorAll('[data-gd]').forEach(x => x.onclick = () => { s.remove(); guardarSheet(x.dataset.gd); });
  s.querySelectorAll('[data-rs]').forEach(x => x.onclick = () => { s.remove(); guardarSheet(x.dataset.rs, true); });
  if (s.querySelector('#dc-pix')) s.querySelector('#dc-pix').onclick = () => {
    const q = sheet(`<h2>Dados para reconhecer Pix</h2><p class="small muted" style="margin:-4px 0 6px">Pix para esta agência e conta vira transferência na hora, mesmo sem o extrato desta conta.</p>
      <div class="grid2"><div><label class="l">Agência</label><input class="f" id="dp-a" inputmode="numeric" value="${esc(c.agencia || '')}"></div><div><label class="l">Conta</label><input class="f" id="dp-c" inputmode="numeric" value="${esc(c.numero || '')}"></div></div>
      <div class="grid2" style="margin-top:16px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="dp-ok">Salvar</button></div>`);
    q.querySelector('#dp-ok').onclick = () => { c.agencia = q.querySelector('#dp-a').value.replace(/\D/g, ''); c.numero = q.querySelector('#dp-c').value.trim(); c.dadosAuto = false; c.upd = Date.now(); pareiaTransf(); save(); q.remove(); render(); reabre(); toast('Salvo'); };
  };
}
// v68.3: cadastro começando pelo banco: escolhe o banco, marca o que tem lá (conta, guardado, cartão, crédito) e o app abre um cadastro por vez, já com a logo e o nome
function novoPorBancoSheet(aoFim) {
  const bancos = LOGOS.filter(l => CATALOGO[l]);
  const sh = sheet(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Novo cadastro pelo banco</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <label class="l">Qual banco ou loja?</label>
    <div class="logolib" id="nb-lib">${bancos.map(l => `<button type="button" data-nb="${l}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l])}</span></button>`).join('')}<button type="button" data-nb="outro"><span class="up">${ti('building-bank', 20)}</span><span>Outro</span></button></div>
    <div id="nb-opc"></div><div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="nb-ok" disabled>Continuar</button></div>`);
  let banco = null;
  const opcoes = b => { const k = CATALOGO[b] || {}, o = [];
    if (b === 'outro' || k.conta) o.push(['conta', 'conta', 'Conta corrente' + (k.conta && k.conta.tipo === 'beneficio' ? ' (benefício)' : ''), true]);
    if (b === 'outro' || (k.conta && k.conta.tipo !== 'beneficio')) o.push(['guardado', 'conta', 'Guardado (poupança, investimento, cofrinho)', false]);
    if (b === 'outro' || k.cartao) o.push(['cartao', 'cartao', 'Cartão de crédito', false]);
    if (b === 'outro' || k.credito) o.push(['credito', 'credito', 'Crédito em app ou loja', !!k.credito && !k.conta]);
    return o; };
  sh.querySelectorAll('[data-nb]').forEach(btn => btn.onclick = () => { banco = btn.dataset.nb;
    sh.querySelectorAll('[data-nb]').forEach(x => x.classList.toggle('on', x === btn));
    sh.querySelector('#nb-opc').innerHTML = `<label class="l">O que você tem aí?</label><div class="menu">${opcoes(banco).map(([k, , n, on]) => `<label class="linha" style="cursor:pointer"><input type="checkbox" class="chk" data-nbo="${k}" ${on ? 'checked' : ''}><span class="mid small">${esc(n)}</span></label>`).join('')}</div>`;
    sh.querySelector('#nb-ok').disabled = false; });
  sh.querySelector('#nb-ok').onclick = () => {
    const passos = opcoes(banco).filter(([k]) => { const x = sh.querySelector(`[data-nbo="${k}"]`); return x && x.checked; });
    if (!passos.length) { toast('Marque o que você tem nesse banco'); return; }
    sh.remove(); const logo = banco === 'outro' ? null : banco;
    const vai = i => { if (i >= passos.length) { if (aoFim) aoFim(); else render(); return; }
      const NP = { conta: 'Conta corrente', guardado: 'Guardado', cartao: 'Cartão de crédito', credito: 'Crédito em app' };
      const [k, grupo] = passos[i], pre = { aoSalvar: () => vai(i + 1), passo: passos.length > 1 ? { i: i + 1, n: passos.length, atual: NP[k], prox: passos[i + 1] ? NP[passos[i + 1][0]] : '' } : null }; if (logo) pre.logo = logo; if (k === 'guardado') pre.tipo = 'invest';
      editarConta(null, grupo, pre); if (k === 'guardado' && logo) { const n = document.querySelector('#cc-nome'); if (n && (!n.value.trim() || n.value.trim() === LOGO_NOME[logo])) n.value = 'Guardado ' + (LOGO_NOME[logo] || ''); } };
    vai(0); };
}
// ---- V68.6 · cadastro de conta em linhas (como no protótipo): banco, nome, categoria, de quem, agrupar em, saldo inicial; mais opções fechadas
const CATEG_CONTA = [['corrente', 'Conta corrente', 'conta'], ['digital', 'Conta digital', 'conta'], ['poupanca', 'Poupança', 'invest'], ['capital', 'Cotas de capital', 'invest'], ['investimento', 'Investimento', 'invest'], ['beneficio', 'Cartão benefício', 'beneficio']];
function categoriaDe(c) {
  if (c.categoria && CATEG_CONTA.some(x => x[0] === c.categoria)) return c.categoria;
  if (c.tipo === 'beneficio') return 'beneficio';
  if (c.tipo === 'invest') return c.capital || /^COTAS/.test(P.norm(c.nome || '')) ? 'capital' : /POUPAN|COFRINHO/.test(P.norm(c.nome || '')) ? 'poupanca' : 'investimento';
  return 'corrente';
}
const nomeCategoria = c => (CATEG_CONTA.find(x => x[0] === categoriaDe(c)) || [, 'Conta'])[1];
function editarContaNova(c, pre = {}) {
  HIST_ALVO = c && c.id ? ['contas', c.id] : null;
  const novo = !c;
  const b = c || { id: uid(), nome: '', dono: pre.dono || (V.quem !== 'all' && pessoa(V.quem) ? V.quem : S.eu), tipo: pre.tipo || 'conta', banco: '', chaves: [] };
  if (novo && pre.daConta) b.daConta = pre.daConta;
  if (novo && pre.daConta && !pre.logo) { const pai = conta(pre.daConta); if (pai && pai.logo) pre = Object.assign({}, pre, { logo: pai.logo }); }
  const saldoAtual = novo ? null : saldoConta(b), pp = S.pessoas.find(x => x.id === b.dono);
  let cat = novo ? (pre.tipo === 'invest' ? 'poupanca' : pre.tipo === 'beneficio' ? 'beneficio' : 'corrente') : categoriaDe(b);
  let logo = b.icone ? '' : b.logo || (bancoDe(b) || [])[4] || '', icone = b.icone, cor = b.cor, nomePreset = '';
  const libOrd = LOGOS.filter(l => (CATALOGO[l] && CATALOGO[l].conta) || l === logo);
  const sdata = (() => { const r = b.saldoRef, i0 = !novo ? inicioDados(b) : ''; return r && r.manual ? r.data : i0 && !r ? P.addDays(i0, -1) : today(); })();
  // o campo mostra o saldo NA data do campo (antes mostrava o de hoje: salvar sem mexer dobrava o saldo de cofrinhos e de contas com saldo informado)
  const saldoIniCampo = novo ? null : sdata === today() ? saldoAtual : (() => { const v = saldoEm(b, sdata); return v == null ? saldoAtual : Math.round(v * 100) / 100; })();
  const grupos = S.contas.filter(x => x.id !== b.id && ativa(x) && (x.tipo === 'conta' || x.tipo === 'beneficio') && !x.daConta);
  const passo = pre.passo ? `<div class="tiny" style="margin:-2px 0 10px">Passo ${pre.passo.i} de ${pre.passo.n} · ${esc(pre.passo.atual)}${pre.passo.prox ? ' · depois: ' + esc(pre.passo.prox) : ''}</div>` : '';
  const aj = (k, t) => `<div class="fajuda" id="fa-${k}" hidden>${t}</div>`;
  const qb = k => `<button type="button" class="ajuda" data-fq="${k}" aria-label="Ajuda">?</button>`;
  const bancoRow = () => logo || icone ? `${icone ? `<img src="${esc(icone)}" alt="" class="fl-logo">` : `<img src="logo-${logo}.png?v=55" alt="" class="fl-logo">`}<b style="flex:1">${esc(icone ? 'Foto própria' : LOGO_NOME[logo] || logo)}</b><span class="linkbtn">trocar</span>` : `<span class="fl-ic">${ti('building-bank', 18)}</span><span style="flex:1">Escolher banco</span>${ti('chevron-right', 16)}`;
  const mostraMais = !novo && (b.foraTotal || (pp && pp.contaPrincipal === b.id) || b.agencia || b.numero || b.cor);
  const s = sheet(`<div class="row" style="gap:10px;margin-bottom:8px"><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button><h2 style="margin:0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${novo ? 'Nova conta' : esc(b.nome)}</h2><button class="btn pri sm" id="cc-ok" style="border-radius:99px;padding:8px 18px">Salvar</button></div>
  ${passo}
  ${!novo && b.arquivada ? `<div class="banner amb" style="margin:0 0 10px">${ti('archive', 18)} <span>Arquivada: não aparece nas telas. O histórico continua guardado.</span></div>` : ''}
  <div class="fcard">
    <button type="button" class="fl" id="cc-banco">${bancoRow()}</button>
    <div id="cc-libw" hidden><div class="logolib" style="padding:6px 0 10px">${libOrd.map(l => `<button type="button" data-logo="${l}" class="${l === logo && !icone ? 'on' : ''}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l])}</span></button>`).join('')}<button type="button" id="cc-ico" class="${icone ? 'on' : ''}"><span class="up">${ti('photo-plus', 20)}</span><span>Outra foto</span></button></div></div>
    <input type="file" accept="image/*" id="cc-ico-in" class="hide">
    <label class="fl"><span class="fl-ic">${ti('pencil', 18)}</span><span style="flex:1">Nome</span><input id="cc-nome" class="fl-in" value="${esc(b.nome)}" placeholder="ex.: Nubank" autocomplete="off"></label>
    <label class="fl"><span class="fl-ic">${ti('category', 18)}</span><span style="flex:1">Categoria</span><select id="cc-cat" class="fl-sel">${CATEG_CONTA.map(([k, n]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="fl"><span class="fl-ic">${ti('user', 18)}</span><span style="flex:1">De quem</span><div class="seg mini" id="cc-donos" style="width:auto">${[...S.pessoas.map(p => [p.id, p.nome.split(' ')[0]]), ['casa', 'Casa']].map(([k, n]) => `<button type="button" data-dn="${k}" class="${k === b.dono ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
    <label class="fl"><span class="fl-ic">${ti('folder', 18)}</span><span style="flex:1">Agrupar em</span><select id="cc-daconta" class="fl-sel"><option value="">Nenhum</option>${grupos.map(x => `<option value="${x.id}" ${x.id === b.daConta ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>${qb('grupo')}</label>
    ${aj('grupo', 'Junta esta conta com outra na tela de Contas. Poupança, cotas e investimento ficam “guardados” dentro da conta escolhida, e Guardar e Resgatar mexem nas duas.')}
    <div class="fl"><span class="fl-ic">${ti('scale', 18)}</span><span style="flex:1">Saldo inicial<br><span class="tiny">em <input type="date" id="cc-sdata" class="fl-date" value="${sdata}" max="${today()}"></span></span><input id="cc-saldo" class="fl-in" inputmode="decimal" style="width:120px" value="${saldoIniCampo != null ? String(saldoIniCampo.toFixed(2)).replace('.', ',') : ''}" placeholder="R$ 0,00">${qb('saldo')}</div>
    ${aj('saldo', `${!novo && b.saldoRef ? `Saldo inicial usado: ${esc(brl(b.saldoRef.valor))} em ${esc(dshort(b.saldoRef.data))}, ${b.saldoRef.manual ? 'informado por você' : 'vindo do extrato'}.<br>` : ''}É quanto tinha na conta no dia antes do primeiro lançamento que você vai importar ou lançar. Ex.: começando em dezembro, informe o saldo de 30/11. Quando você importar o extrato, o app confere e ajusta sozinho.<span id="cc-rinv"><br>Poupança e investimento: se o saldo de hoje for maior que o calculado, a diferença entra como “Rendimento do cofrinho”.</span><div class="chips" style="margin:8px 0 0;padding:0"><button type="button" class="chip" id="cc-sd-ano">31/12 do ano passado</button><button type="button" class="chip" id="cc-sd-hoje">Hoje</button></div>`)}
  </div>
  <div id="cc-preset"></div>
  <details class="fcard" id="cc-maisc" ${mostraMais ? 'open' : ''}><summary class="fl" style="font-weight:600;color:var(--acc2)"><span style="flex:1">Mais opções</span>${ti('chevron-down', 16)}</summary>
    <div class="fl"><span style="flex:1">Entra no saldo total</span><button class="tg ${b.foraTotal ? '' : 'on'}" id="cc-total" type="button" aria-label="Entra no saldo total"></button>${qb('total')}</div>
    ${aj('total', 'Desligado, a conta aparece mas não soma no “Saldo nas contas”.')}
    <div class="fl"><span style="flex:1">Conta principal de <span id="cc-pnome">${esc(pnome(b.dono))}</span></span><button class="tg ${pp && pp.contaPrincipal === b.id ? 'on' : ''}" id="cc-princ" type="button" aria-label="Conta principal"></button>${qb('princ')}</div>
    ${aj('princ', 'Já vem escolhida quando você lança um gasto novo.')}
    <div class="fl" id="cc-pixw"><span style="flex:1">Agência e conta</span><input id="cc-ag" class="fl-in" inputmode="numeric" style="width:64px" value="${esc(b.agencia || '')}" placeholder="agência"><input id="cc-num" class="fl-in" inputmode="numeric" style="width:84px" value="${esc(b.numero || '')}" placeholder="o app aprende">${qb('pix')}</div>
    ${aj('pix', 'Pix para esta agência e conta vira transferência entre vocês. O app aprende sozinho no primeiro extrato.')}
    <div class="fl"><span style="flex:1">Cor na tela</span><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:210px">${CORES_BANCO.map(k => `<button type="button" data-ccor="${k}" aria-label="Cor" style="width:22px;height:22px;border-radius:50%;border:0;background:${k};cursor:pointer;${(cor || '') === k ? 'outline:2px solid var(--tx);outline-offset:2px' : ''}"></button>`).join('')}</div></div>
  </details>
  ${!novo && b.tipo === 'invest' ? `<div class="grid2" style="margin-top:12px"><button class="btn" id="cc-guardar">${ti('plus', 16)} Guardar</button><button class="btn" id="cc-resgatar">${ti('cash', 16)} Resgatar</button></div>` : ''}
  ${novo ? '' : `<button class="btn full" id="cc-arq" style="margin-top:12px">${ti(b.arquivada ? 'archive-off' : 'archive', 16)} ${b.arquivada ? 'Voltar para as telas' : 'Arquivar'}</button>`}
  <div class="grid2" style="margin-top:10px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="cc-del">Excluir</button>'}<button class="btn pri" id="cc-ok2">Salvar</button></div>`);
  s.classList.add('fsheet');
  const q = x => s.querySelector(x);
  s.querySelectorAll('[data-fq]').forEach(x => x.onclick = e => { e.preventDefault(); const a = q('#fa-' + x.dataset.fq); if (a) a.hidden = !a.hidden; });
  const ehInv = () => CATEG_CONTA.find(x => x[0] === q('#cc-cat').value)[2] === 'invest';
  const vis = () => { q('#cc-rinv').style.display = ehInv() ? '' : 'none'; q('#cc-pixw').style.display = ehInv() || q('#cc-cat').value === 'beneficio' ? 'none' : ''; };
  q('#cc-cat').onchange = () => { cat = q('#cc-cat').value; vis(); };
  const preenche = fez => { q('#cc-preset').innerHTML = fez ? `<div class="preencheu" style="margin-top:10px">${ti('sparkles', 15)} <span><b>O app já preencheu:</b> logo${cor ? '' : ' e cor'} do ${esc(LOGO_NOME[logo])}, nome${(CATALOGO[logo] || {}).conta && (CATALOGO[logo].conta.chaves || []).length ? ' e nome no extrato' : ''}. Agência e conta ele aprende quando você importar o primeiro extrato.</span></div>` : ''; };
  const pintaBanco = () => { q('#cc-banco').innerHTML = bancoRow(); s.querySelectorAll('[data-logo]').forEach(x => x.classList.toggle('on', !icone && x.dataset.logo === logo)); q('#cc-ico').classList.toggle('on', !!icone); };
  q('#cc-banco').onclick = () => { q('#cc-libw').hidden = !q('#cc-libw').hidden; };
  s.querySelectorAll('[data-logo]').forEach(x => x.onclick = () => {
    logo = x.dataset.logo; icone = undefined; const P0 = (CATALOGO[logo] || {}).conta || {}, nm = q('#cc-nome'), nn = P0.nome || LOGO_NOME[logo];
    if (!nm.value.trim() || nm.value === nomePreset) { nm.value = nn; nomePreset = nn; }
    if (P0.tipo === 'beneficio') { q('#cc-cat').value = 'beneficio'; cat = 'beneficio'; vis(); }
    q('#cc-libw').hidden = true; pintaBanco(); preenche(true); });
  q('#cc-ico').onclick = () => q('#cc-ico-in').click();
  q('#cc-ico-in').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => {
    const S2 = 128, cv = document.createElement('canvas'); cv.width = cv.height = S2; const g = cv.getContext('2d'); const k = Math.max(S2 / img.width, S2 / img.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(img, (S2 - img.width * k) / 2, (S2 - img.height * k) / 2, img.width * k, img.height * k); icone = cv.toDataURL('image/png'); if (icone.length > 30000) icone = cv.toDataURL('image/jpeg', .88); URL.revokeObjectURL(img.src); q('#cc-libw').hidden = true; pintaBanco(); };
    img.src = URL.createObjectURL(f); };
  if (novo && pre.logo) { const lb = s.querySelector(`[data-logo="${pre.logo}"]`); if (lb) lb.click(); }
  if (novo && !logo && !icone) q('#cc-libw').hidden = false;
  if (novo && pre.tipo === 'invest' && logo) { const nm = q('#cc-nome'); if (!nm.value.trim() || nm.value === nomePreset) { nm.value = 'Guardado ' + (LOGO_NOME[logo] || ''); nomePreset = nm.value; } }
  { const sa = q('#cc-sd-ano'), sh = q('#cc-sd-hoje'), sdt = q('#cc-sdata'); sa.onclick = () => { sdt.value = (new Date().getFullYear() - 1) + '-12-31'; }; sh.onclick = () => { sdt.value = today(); }; }
  s.querySelectorAll('#cc-total, #cc-princ').forEach(x => x.onclick = () => x.classList.toggle('on'));
  s.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => { b._dn = x.dataset.dn; s.querySelectorAll('[data-dn]').forEach(y => y.classList.toggle('on', y === x)); q('#cc-pnome').textContent = pnome(x.dataset.dn); });
  s.querySelectorAll('[data-ccor]').forEach(x => x.onclick = () => { cor = x.dataset.ccor; s.querySelectorAll('[data-ccor]').forEach(y => y.style.outline = y === x ? '2px solid var(--tx)' : ''); });
  vis();
  if (s.querySelector('#cc-arq')) q('#cc-arq').onclick = () => { b.arquivada = !b.arquivada; if (!b.arquivada) delete b.arquivada; b.upd = Date.now(); save(); s.remove(); render(); toast(b.arquivada ? 'Arquivada. Está em Menu › Arquivadas.' : 'Voltou para as telas'); };
  if (s.querySelector('#cc-guardar')) { q('#cc-guardar').onclick = () => { s.remove(); guardarSheet(b.id); }; q('#cc-resgatar').onclick = () => { s.remove(); guardarSheet(b.id, true); }; }
  if (!novo) q('#cc-del').onclick = () => {
    const n = live().filter(t => t.conta === b.id).length;
    confirma(n ? `Excluir ${b.nome} e os ${n} lançamentos dela?` : `Excluir ${b.nome}?`, () => { S.contas = S.contas.filter(x => x !== c); marcaApagado('contas', c.id); S.tx.forEach(t => { if (t.conta === b.id) { t.del = true; t.upd = Date.now(); } }); save(); s.remove(); render(); }, 'Excluir');
  };
  const saldoCampo0 = q('#cc-saldo').value.trim(), dataCampo0 = q('#cc-sdata').value;
  const salvar = ev => {
    if (!novo && fechadaAte(b) && !(ev && ev._fechOk) && (q('#cc-saldo').value.trim() !== saldoCampo0 || q('#cc-sdata').value !== dataCampo0)) { const d1 = [q('#cc-sdata').value, dataCampo0].filter(Boolean).sort()[0] || today(); if (emFechado(b.id, d1)) { guardaFechado([{ conta: b.id, data: d1 }], () => salvar({ _fechOk: true })); return; } }
    const nome = q('#cc-nome').value.trim(); if (!nome) { toast('Dê um nome para a conta'); return; }
    const k = q('#cc-cat').value, tp = CATEG_CONTA.find(x => x[0] === k)[2];
    Object.assign(b, { nome, dono: b._dn || b.dono, tipo: tp, categoria: k, upd: Date.now() }); delete b._dn;
    for (const x of ['fech', 'venc', 'prazo']) if (b[x] == null) delete b[x];
    if (k === 'capital') b.capital = true; else delete b.capital;
    b.daConta = q('#cc-daconta').value || undefined; if (!b.daConta) delete b.daConta;
    if (tp === 'invest') { const dc = b.daConta && conta(b.daConta); if (dc && !icone && !logo) { logo = dc.logo || logo; if (dc.icone) icone = dc.icone; b.banco = dc.banco || b.banco; } }
    if (tp === 'conta') { const ag = q('#cc-ag').value.replace(/\D/g, ''), nu = q('#cc-num').value.trim(); if (ag !== (b.agencia || '') || nu !== (b.numero || '')) { b.agencia = ag || undefined; b.numero = nu || undefined; if (!b.agencia) delete b.agencia; if (!b.numero) delete b.numero; b.dadosAuto = false; setTimeout(pareiaTransf, 0); } }
    if (cor) b.cor = cor;
    if (!icone && !logo) { const bk = BANCOS.find(([re]) => re.test(P.norm(nome))); if (bk && bk[4]) logo = bk[4]; }
    if (icone) { b.icone = icone; delete b.logo; } else { delete b.icone; if (logo) { b.logo = logo; b.banco = LOGO_NOME[logo]; } }
    if (q('#cc-total').classList.contains('on')) delete b.foraTotal; else b.foraTotal = true;
    { const on = q('#cc-princ').classList.contains('on'); for (const p of S.pessoas) { if (p.contaPrincipal === b.id && (!on || p.id !== b.dono)) { delete p.contaPrincipal; S.pessoasUpd = Date.now(); } } const pd = pessoa(b.dono); if (on && pd && pd.contaPrincipal !== b.id) { pd.contaPrincipal = b.id; S.pessoasUpd = Date.now(); } }
    if (novo) b.ordem = Math.max(0, ...S.contas.filter(x => grupoDe(x) === grupoDe(b)).map(x => x.ordem ?? 0)) + 1;
    const sv = q('#cc-saldo').value.trim(), sn = P.money(sv), sd0 = q('#cc-sdata').value, sd = /^\d{4}-\d{2}-\d{2}$/.test(sd0) && sd0 <= today() ? sd0 : today();
    const noDia = sd === today() ? saldoAtual : novo ? null : saldoEm(b, sd);
    if (sv && !isNaN(sn) && sd !== today()) { if (noDia == null || Math.abs(sn - noDia) > 0.004) { b.saldoRef = { valor: sn, data: sd, manual: true }; delete b.parcial; } }
    else if (sv && !isNaN(sn) && b.tipo === 'invest' && saldoAtual != null && sn - saldoAtual > 0.004 && !novo) {
      const d = today(), id = b.id + '|rend|' + d, ex = S.tx.find(x => x.id === id);
      if (ex) { ex.valor = Math.round((ex.valor + sn - saldoAtual) * 100) / 100; if (ex.del) ex.restaurado = Date.now(); delete ex.del; ex.upd = Date.now(); }
      else S.tx.push({ id, conta: b.id, data: d, desc: 'Rendimento do cofrinho ' + b.nome, nome: 'Rendimento do cofrinho', valor: Math.round((sn - saldoAtual) * 100) / 100, tipo: 'receita', cat: 'Rendimentos', sub: '', criado: Date.now(), upd: Date.now() });
    } else if (sv && !isNaN(sn) && (saldoAtual == null || Math.abs(sn - saldoAtual) > 0.004)) { b.saldoRef = { valor: sn, data: today(), manual: true }; delete b.parcial; }
    if (!sv && b.saldoRef) delete b.saldoRef;
    if (sv && !isNaN(sn)) delete b.semSaldo;
    if (!b.banco) b.banco = nome;
    if (novo) S.contas.push(b); save(); s.remove(); if (pre.aoSalvar) pre.aoSalvar(b.id); else render(); toast(novo ? 'Conta cadastrada' : 'Salvo');
  };
  q('#cc-ok').onclick = () => salvar(); q('#cc-ok2').onclick = () => salvar();
}
function editarConta(c, grupo, pre = {}) {
  if ((c ? grupoDe(c) : grupo || 'conta') === 'conta') return editarContaNova(c, pre);
  if ((c ? c.tipo : grupo === 'cartao' ? 'cartao' : '') === 'cartao') return editarCartaoNovo(c, pre);
  if ((c ? c.tipo : grupo === 'credito' ? 'loja' : '') === 'loja') return editarCreditoNovo(c, pre);
  HIST_ALVO = c && c.id ? ['contas', c.id] : null;
  const novo = !c; grupo = c ? grupoDe(c) : grupo || 'conta';
  const b = c || { id: uid(), nome: '', dono: pre.dono || (V.quem !== 'all' && pessoa(V.quem) ? V.quem : S.eu), tipo: grupo === 'cartao' ? 'cartao' : grupo === 'credito' ? 'loja' : 'conta', banco: '', chaves: [] };
  const saldoAtual = novo ? null : saldoConta(b);
  const TPS = grupo === 'conta' ? [['conta', 'Conta corrente'], ['beneficio', 'Benefício'], ['invest', 'Guardado (poupança, investimento, cofrinho)']] : [[b.tipo, TIPOS_CONTA[b.tipo]]];
  const logoAtual = b.icone ? '' : b.logo || (bancoDe(b) || [])[4] || '';
  // só as marcas do grupo (bancos em contas e cartões; lojas e apps em crédito); a logo atual sempre aparece
  let libOrd = LOGOS.filter(l => (CATALOGO[l] && CATALOGO[l][grupo]) || l === logoAtual); if (!libOrd.length) libOrd = LOGOS.slice();
  if (grupo === 'conta') libOrd.sort((x, y) => ((CATALOGO[x] || {}).conta || {}).tipo === 'beneficio' ? 1 : ((CATALOGO[y] || {}).conta || {}).tipo === 'beneficio' ? -1 : 0);
  const ehCotas = !!(b.capital || (b.tipo === 'invest' && /^COTAS/.test(P.norm(b.nome || ''))));
  const pp = S.pessoas.find(x => x.id === b.dono);
  const s = sheet(`<div class="row between"><h2 style="margin:0">${novo ? 'Novo ' + (grupo === 'conta' ? 'cadastro de conta' : GRUPOS[grupo].um) : esc(b.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ic('x')}</button></div>
  ${!novo && b.arquivada ? `<div class="banner amb" style="margin:10px 0 0">${ti('archive', 18)} <span>Arquivada: não aparece nas telas. O histórico continua guardado.</span></div>` : ''}
  ${TPS.length > 1 ? `<label class="l">Tipo</label><div class="seg" id="cc-tps">${[['conta', 'Conta corrente'], ['beneficio', 'Benefício'], ['invest', 'Guardado']].map(([k, n]) => `<button type="button" data-tp="${k}" class="${(k === 'invest' ? b.tipo === 'invest' : b.tipo === k) ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
  <div id="cc-inv"><label class="l">Fica dentro de qual conta</label><select class="f" id="cc-daconta"><option value="">Nenhuma</option>${S.contas.filter(x => x.tipo === 'conta').map(x => `<option value="${x.id}" ${x.id === b.daConta ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
    <div class="tiny" style="margin-top:4px">A logo vem da conta. Guardar e Resgatar mexem nas duas.</div></div>
  <div id="cc-libw"><label class="l">${grupo === 'credito' ? 'Loja ou app' : grupo === 'conta' ? 'Banco ou benefício' : 'Banco'}</label>
  <div class="logolib" id="cc-lib">${libOrd.map(l => `<button type="button" data-logo="${l}" class="${l === logoAtual ? 'on' : ''}"><img src="logo-${l}.png?v=55" alt=""><span>${esc(LOGO_NOME[l])}</span></button>`).join('')}
    ${novo && grupo === 'credito' ? `<button type="button" id="cc-mcnovo"><img src="logo-mercado-credito.png?v=55" alt=""><span>Mercado Crédito</span></button>` : ''}
    <button type="button" id="cc-ico" class="${b.icone ? 'on' : ''}"><span class="up" id="cc-ico-prev">${b.icone ? `<img src="${esc(b.icone)}" alt="">` : ti('photo-plus', 20)}</span><span>Outra foto</span></button></div>
  <div class="tiny" id="cc-preset" style="margin-top:6px"></div></div>
  <input type="file" accept="image/*" id="cc-ico-in" class="hide">
  <label class="l">Nome</label><input class="f" id="cc-nome" value="${esc(b.nome)}" placeholder="${grupo === 'cartao' ? 'Cartão Nubank' : grupo === 'credito' ? 'Shopee' : 'Nubank'}">
  <label class="l">De quem</label><div class="seg" id="cc-donos">${[...S.pessoas.map(p => [p.id, p.nome.split(' ')[0]]), ['casa', 'Casa']].map(([k, n]) => `<button type="button" data-dn="${k}" class="${k === b.dono ? 'on' : ''}">${esc(n)}</button>`).join('')}</div><input type="hidden" id="cc-dono" value="${esc(b.dono)}">
  <select class="hide" id="cc-tipo">${TPS.map(([k, n]) => `<option value="${k}" ${k === b.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select>
  ${grupo === 'conta' ? `<details id="cc-maisc" style="margin-top:12px"><summary class="small" style="cursor:pointer;font-weight:600;color:var(--acc2);list-style:none">${ti('chevron-down', 14, 'style="vertical-align:-2px"')} Mais opções <span class="muted" style="font-weight:500">(entra no saldo total, conta principal, cor, dados do Pix)</span></summary><div class="campo" style="margin-top:12px"><span class="k">${ti('sum', 18)}</span><div class="v"><div>Entra no saldo total</div><div class="tiny">Desligado, a conta aparece mas não soma no “Saldo nas contas”</div></div><button class="tg ${b.foraTotal ? '' : 'on'}" id="cc-total" type="button" aria-label="Entra no saldo total"></button></div>
  <div class="campo"><span class="k">${ti('star', 18)}</span><div class="v"><div>Conta principal de <span id="cc-pnome">${esc(pnome(b.dono))}</span></div><div class="tiny">Já vem escolhida no “Novo gasto”</div></div><button class="tg ${pp && pp.contaPrincipal === b.id ? 'on' : ''}" id="cc-princ" type="button" aria-label="Conta principal"></button></div>
  <div id="cc-pixw"><div class="grid2"><div><label class="l">Agência</label><input class="f" id="cc-ag" inputmode="numeric" value="${esc(b.agencia || '')}" placeholder="o app aprende do extrato"></div><div><label class="l">Conta</label><input class="f" id="cc-num" inputmode="numeric" value="${esc(b.numero || '')}"></div></div>
    <div class="tiny" style="margin-top:4px">Pix para esta agência e conta vira transferência entre vocês.</div></div>
  <label class="l">Cor do cartão na tela</label><div class="row" style="gap:8px;flex-wrap:wrap" id="cc-cores">${CORES_BANCO.map(k => `<button type="button" data-ccor="${k}" aria-label="Cor" style="width:26px;height:26px;border-radius:50%;border:0;background:${k};cursor:pointer;${(b.cor || '') === k ? 'outline:2px solid var(--tx);outline-offset:2px' : ''}"></button>`).join('')}</div></details>` : ''}
  <div id="cc-cart"><label class="l" ${grupo === 'cartao' ? 'style="display:none"' : ''}>Como cobra</label>
    <div class="seg cobra" id="cc-cobra" ${grupo === 'cartao' ? 'style="display:none"' : ''}>${Object.entries(COBRA).filter(([k]) => k !== 'parcelas' || cobraDe(b) === 'parcelas').map(([k, n]) => `<button type="button" data-cobra="${k}" class="${cobraDe(b) === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <label class="l">Limite (R$)</label><input class="f" id="cc-lim" inputmode="decimal" value="${b.limite ? String(b.limite.toFixed(2)).replace('.', ',') : ''}" placeholder="ex.: 2.000,00">
    ${grupo === 'credito' ? `<label class="l">Limite do dinheiro emprestado (só se for separado)</label><input class="f" id="cc-limemp" inputmode="decimal" value="${b.limiteEmp ? String(b.limiteEmp.toFixed(2)).replace('.', ',') : ''}" placeholder="vazio = usa o mesmo limite das compras"><div class="tiny" style="margin-top:4px">Shopee: deixe vazio, compras e dinheiro usam o mesmo limite. BônusCred: informe o limite do empréstimo.</div>` : ''}
    <div id="cc-w-fatura"><div class="grid2"><div><label class="l">Dia do vencimento</label><input class="f" id="cc-venc" inputmode="numeric" value="${b.venc || ''}" placeholder="ex.: 15"></div><div><label class="l">Dia do fechamento <span class="tag acc" id="cc-auto" style="display:none;padding:1px 6px">auto</span></label><input class="f" id="cc-fech" inputmode="numeric" value="${b.fech || ''}" placeholder="ex.: 8"></div></div>
      <div class="tiny" id="cc-fdica" style="margin-top:4px"></div>
      <div class="melhordia" id="cc-melhor" style="display:none">${ti('calendar-event', 17)}<span>Melhor dia de compra</span><b></b></div></div>
    <div id="cc-w-prazo"><label class="l">Cada compra vence em (dias)</label><input class="f" id="cc-prazo" inputmode="numeric" value="${b.prazo || ''}" placeholder="BônusCred: 30"></div>
    <div id="cc-w-parcelas"><label class="l">Dia em que as parcelas vencem</label><input class="f" id="cc-dpar" inputmode="numeric" value="${b.diaParc || ''}" placeholder="ex.: 5">
      <div class="tiny" style="margin-top:4px">Cada compra vira parcelas mensais. A 1ª vence nesse dia do mês seguinte à compra.</div></div>
    <label class="l">Pago pela conta</label><select class="f" id="cc-pagapor"><option value="">Nenhuma</option>${S.contas.filter(x => x.tipo === 'conta').map(x => `<option value="${x.id}" ${x.id === b.pagaPor ? 'selected' : ''}>${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
    <div class="tiny" style="margin-top:4px">O pagamento da fatura nessa conta não conta como despesa.</div>
    ${grupo === 'cartao' ? `<details style="margin-top:12px" ${(b.pagChaves || []).length ? 'open' : ''}><summary class="small" style="cursor:pointer;font-weight:600;color:var(--acc2);list-style:none">${ti('chevron-down', 14, 'style="vertical-align:-2px"')} Mais opções <span class="muted" style="font-weight:500">(nome no extrato)</span></summary>` : ''}
    <label class="l">Como o pagamento aparece no extrato</label><input class="f" id="cc-pagch" value="${esc((b.pagChaves || []).join(', '))}" placeholder="${grupo === 'credito' ? 'ex.: BNC CADASTROS, BONUSPAGO' : 'nome de quem recebe o Pix'}">
    <div class="tiny" style="margin-top:4px">Nome de quem recebe o Pix. Vale para qualquer banco de onde vocês pagarem.</div>${grupo === 'cartao' ? '</details>' : ''}</div>
  ${!novo && b.tipo === 'invest' ? `<div class="grid2" style="margin-top:14px"><button class="btn" id="cc-guardar">${ti('plus', 16)} Guardar</button><button class="btn" id="cc-resgatar">${ti('cash', 16)} Resgatar</button></div>` : ''}
  <div id="cc-ben"><div class="grid2" style="grid-template-columns:1.2fr 1fr;gap:8px"><div><label class="l">Saldo inicial (R$) <button type="button" class="ajuda" id="cc-sd-q" aria-label="O que é o saldo inicial?">?</button></label><input class="f" id="cc-saldo" inputmode="decimal" value="${saldoAtual != null ? String(saldoAtual.toFixed(2)).replace('.', ',') : ''}" placeholder="Confira no banco"></div>
    <div><label class="l">Em</label><input class="f" id="cc-sdata" type="date" value="${(() => { const r = b.saldoRef, i0 = !novo ? inicioDados(b) : ''; return r && r.manual ? r.data : i0 && !r ? P.addDays(i0, -1) : today(); })()}" max="${today()}"></div></div>
    <div class="chips" style="margin:6px 0 0;padding:0"><button type="button" class="chip" id="cc-sd-ano">31/12 do ano passado</button><button type="button" class="chip" id="cc-sd-hoje">Hoje</button></div>
    <div class="tiny" id="cc-sd-ajuda" style="margin-top:4px;display:none">${!novo && b.saldoRef ? `Saldo inicial usado: ${esc(brl(b.saldoRef.valor))} em ${esc(dshort(b.saldoRef.data))}, ${b.saldoRef.manual ? 'informado por você' : 'vindo do extrato'}. ` : ''}Informe o saldo do dia anterior ao primeiro lançamento que você vai lançar ou importar (por exemplo, 31/12 se começar em janeiro). Importar o extrato ajusta o saldo sozinho.</div>
    <div id="cc-rinv" class="tiny" style="margin-top:6px;color:var(--grn)">Poupança e investimento: se o saldo de hoje for maior que o calculado, a diferença entra como “Rendimento do cofrinho”.</div></div>
  ${novo ? '' : `<button class="btn full" id="cc-arq" style="margin-top:14px">${ti(b.arquivada ? 'archive-off' : 'archive', 16)} ${b.arquivada ? 'Voltar para as telas' : 'Arquivar'}</button>`}
  <div class="grid2" style="margin-top:10px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="cc-del">Excluir</button>'}<button class="btn pri" id="cc-ok">Salvar</button></div>`);
  let icone = b.icone, logo = logoAtual, nomePreset = '';
  const prevIco = () => { s.querySelectorAll('[data-logo]').forEach(x => x.classList.toggle('on', !icone && x.dataset.logo === logo)); s.querySelector('#cc-ico').classList.toggle('on', !!icone); s.querySelector('#cc-ico-prev').innerHTML = icone ? `<img src="${esc(icone)}" alt="">` : ti('photo-plus', 20); };
  s.querySelector('#cc-ico').onclick = () => s.querySelector('#cc-ico-in').click();
  // Mercado Crédito não é uma loja com fatura: abre o cadastro de compra/empréstimo já com Mercado Pago e a pessoa escolhida
  if (s.querySelector('#cc-mcnovo')) s.querySelector('#cc-mcnovo').onclick = () => { const dono = s.querySelector('#cc-dono').value || b.dono; s.remove(); editarContrato(null, { tipo: 'emprestimo', banco: 'Mercado Pago', mc: true, modo: 'produto', dono }); };
  { const q1 = s.querySelector('#cc-sd-q'), aj = s.querySelector('#cc-sd-ajuda'); if (q1 && aj) q1.onclick = () => { aj.style.display = aj.style.display === 'none' ? '' : 'none'; }; }
  { const sa = s.querySelector('#cc-sd-ano'), sh = s.querySelector('#cc-sd-hoje'), sdt = s.querySelector('#cc-sdata'); if (sa) { sa.onclick = () => { sdt.value = (new Date().getFullYear() - 1) + '-12-31'; }; sh.onclick = () => { sdt.value = today(); }; } }
  // escolher a logo da biblioteca preenche o que o app já sabe dessa instituição
  s.querySelectorAll('[data-logo]').forEach(x => x.onclick = () => {
    logo = x.dataset.logo; icone = undefined; prevIco();
    const P0 = (CATALOGO[logo] || {})[grupo] || {}, q = id => s.querySelector(id), nm = q('#cc-nome');
    const nomeNovo = P0.nome || LOGO_NOME[logo];
    if (!nm.value.trim() || nm.value === nomePreset) { nm.value = nomeNovo; nomePreset = nomeNovo; }
    if (P0.tipo && q('#cc-tipo').querySelector(`option[value="${P0.tipo}"]`)) { q('#cc-tipo').value = P0.tipo; q('#cc-tipo').dispatchEvent(new Event('change')); }
    const fez = grupo === 'conta' ? ['logo e nome'] : [];
    if (grupo !== 'conta') {
      if (P0.cobra && grupo === 'credito') { const bt = s.querySelector(`[data-cobra="${P0.cobra}"]`); if (bt) bt.click(); fez.push(COBRA[P0.cobra].toLowerCase()); }
      if (P0.prazo) { q('#cc-prazo').value = P0.prazo; fez.push('vence em ' + P0.prazo + ' dias'); }
      if (P0.venc && !q('#cc-venc').value) { q('#cc-venc').value = P0.venc; q('#cc-fech').value = P0.fech || ''; fez.push('vencimento dia ' + P0.venc); }
      if (P0.fechNu) fez.push('fechamento 7 dias antes do vencimento');
      if (P0.pagChaves) { const at = q('#cc-pagch').value.split(',').map(z => z.trim()).filter(Boolean); q('#cc-pagch').value = [...new Set([...at, ...P0.pagChaves])].join(', '); fez.push('pagamento no extrato'); }
      q('#cc-venc').dispatchEvent(new Event('input'));
    }
    q('#cc-preset').innerHTML = fez.length && grupo !== 'conta' ? `${ti('sparkles', 13, 'style="vertical-align:-2px;color:var(--acc2)"')} ${esc(LOGO_NOME[logo])} preenche: ${esc(fez.join(', '))}` : fez.length ? `<div class="preencheu">${ti('sparkles', 15)} <span><b>O app já preencheu</b> com o ${esc(LOGO_NOME[logo])}: ${esc(fez.join(', '))}. Agência e conta ele aprende no primeiro extrato.</span></div>` : '';
  });
  if (novo && pre.logo) { const lb = s.querySelector(`[data-logo="${pre.logo}"]`); if (lb) lb.click(); }
  if (novo && pre.logo && grupo === 'conta' && LOGO_NOME[pre.logo]) { const lib = s.querySelector('#cc-lib'); if (lib) { lib.style.display = 'none'; lib.insertAdjacentHTML('beforebegin', `<div class="bancoesc" id="cc-besc"><img src="logo-${pre.logo}.png?v=55" alt=""><b>${esc(LOGO_NOME[pre.logo])}</b><button type="button" class="linkbtn" id="cc-troca">trocar</button></div>`); s.querySelector('#cc-troca').onclick = () => { lib.style.display = ''; s.querySelector('#cc-besc').remove(); }; } }
  if (novo && pre.tipo && s.querySelector(`#cc-tipo option[value="${pre.tipo}"]`)) { s.querySelector('#cc-tipo').value = pre.tipo; s.querySelector('#cc-tipo').dispatchEvent(new Event('change')); }
  if (novo && pre.daConta) { const dc = s.querySelector('#cc-daconta'); if (dc) { dc.value = pre.daConta; dc.dispatchEvent(new Event('change')); } }
  s.querySelectorAll('#cc-total, #cc-princ').forEach(x => x.onclick = () => x.classList.toggle('on'));
  if (s.querySelector('#cc-arq')) s.querySelector('#cc-arq').onclick = () => { b.arquivada = !b.arquivada; if (!b.arquivada) delete b.arquivada; b.upd = Date.now(); save(); s.remove(); render(); toast(b.arquivada ? 'Arquivada. Está em Menu › Arquivadas.' : 'Voltou para as telas'); };
  s.querySelector('#cc-ico-in').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => {
    const S2 = 128, cv = document.createElement('canvas'); cv.width = cv.height = S2; const g = cv.getContext('2d'); const k = Math.max(S2 / img.width, S2 / img.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(img, (S2 - img.width * k) / 2, (S2 - img.height * k) / 2, img.width * k, img.height * k); icone = cv.toDataURL('image/png'); if (icone.length > 30000) icone = cv.toDataURL('image/jpeg', .88); URL.revokeObjectURL(img.src); prevIco(); };
    img.src = URL.createObjectURL(f); };
  let cotas = ehCotas, cor = b.cor;
  const vis = () => { const t = s.querySelector('#cc-tipo').value; s.querySelector('#cc-cart').style.display = t === 'cartao' || t === 'loja' ? '' : 'none'; s.querySelector('#cc-ben').style.display = t === 'beneficio' || t === 'conta' || t === 'invest' ? '' : 'none'; s.querySelector('#cc-inv').style.display = t === 'invest' ? '' : 'none';
    s.querySelector('#cc-rinv').style.display = t === 'invest' ? '' : 'none';
    s.querySelector('#cc-libw').style.display = t === 'invest' && s.querySelector('#cc-daconta').value ? 'none' : '';
    if (s.querySelector('#cc-pixw')) s.querySelector('#cc-pixw').style.display = t === 'conta' ? '' : 'none';
    if (s.querySelector('#cc-maisc')) s.querySelector('#cc-maisc').style.display = t === 'invest' ? 'none' : '';
    s.querySelectorAll('[data-tp]').forEach(x => x.classList.toggle('on', x.dataset.tp === (t === 'invest' ? (cotas ? 'cotas' : 'invest') : t))); };
  s.querySelector('#cc-tipo').onchange = vis;
  s.querySelectorAll('[data-tp]').forEach(x => x.onclick = () => { const k = x.dataset.tp; cotas = k === 'cotas'; const sel = s.querySelector('#cc-tipo'); if (!sel.querySelector(`option[value="${k === 'cotas' ? 'invest' : k}"]`)) return; sel.value = k === 'cotas' ? 'invest' : k; vis(); });
  s.querySelector('#cc-daconta').onchange = vis;
  s.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => { s.querySelector('#cc-dono').value = x.dataset.dn; s.querySelectorAll('[data-dn]').forEach(y => y.classList.toggle('on', y === x)); const z = s.querySelector('#cc-pnome'); if (z) z.textContent = pnome(x.dataset.dn); });
  s.querySelectorAll('[data-ccor]').forEach(x => x.onclick = () => { cor = x.dataset.ccor; s.querySelectorAll('[data-ccor]').forEach(y => y.style.outline = y === x ? '2px solid var(--tx)' : ''); });
  vis();
  // tipo de cobrança, fechamento automático (Nubank), sugestão da Shopee e melhor dia
  let cobra = cobraDe(b), fechAuto = !!b.fechAuto;
  const q = x => s.querySelector(x), nomeAgora = () => ({ nome: q('#cc-nome').value, banco: b.banco });
  const cobraVis = () => { for (const k of Object.keys(COBRA)) q('#cc-w-' + k).style.display = k === cobra ? '' : 'none'; s.querySelectorAll('[data-cobra]').forEach(x => x.classList.toggle('on', x.dataset.cobra === cobra)); fatVis(); };
  const fatVis = () => {
    const nu = ehNubank(nomeAgora()), sh = ehShopee(nomeAgora()), ve = parseInt(q('#cc-venc').value);
    if (nu && ve >= 1 && ve <= 31 && (fechAuto || !q('#cc-fech').value.trim())) { q('#cc-fech').value = fechNubank(ve); fechAuto = true; }
    q('#cc-auto').style.display = fechAuto ? '' : 'none';
    q('#cc-fdica').textContent = nu ? 'O Nubank fecha 7 dias antes do vencimento. Pode mudar se for diferente.' : sh ? 'Na Shopee (SParcelado), quem não escolheu o dia fica com vencimento dia 6 e fechamento dia 26.' : 'Veja as datas no app do cartão. Só precisa informar uma vez.';
    const f = parseInt(q('#cc-fech').value), mw = q('#cc-melhor');
    mw.style.display = cobra === 'fatura' && f >= 1 && f <= 31 ? '' : 'none'; if (f >= 1 && f <= 31) mw.querySelector('b').textContent = 'dia ' + f;
  };
  if (ehShopee(b) && !b.venc && !b.fech && cobra === 'fatura') { q('#cc-venc').value = 6; q('#cc-fech').value = 26; }
  s.querySelectorAll('[data-cobra]').forEach(x => x.onclick = () => { cobra = x.dataset.cobra; cobraVis(); });
  q('#cc-venc').oninput = fatVis; q('#cc-nome').addEventListener('input', fatVis);
  q('#cc-fech').oninput = () => { fechAuto = false; fatVis(); };
  cobraVis();
  const mov = guardar => {
    const contas = S.contas.filter(x => x.tipo === 'conta').sort((a, z) => (a.id === b.daConta ? -1 : z.id === b.daConta ? 1 : 0));
    const m = sheet(`<h2>${guardar ? 'Guardar em ' : 'Resgatar de '}${esc(b.nome)}</h2>
      <div class="grid2"><div><label class="l">Valor (R$)</label><input class="f" id="mv-v" inputmode="decimal" placeholder="0,00"></div><div><label class="l">Data</label><input class="f" id="mv-d" type="date" value="${today()}"></div></div>
      <label class="l">${guardar ? 'Saiu da conta' : 'Voltou para a conta'}</label><select class="f" id="mv-c">${contas.map(x => `<option value="${x.id}">${esc(x.nome)} · ${esc(pnome(x.dono))}</option>`).join('')}</select>
      <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="mv-ok">Salvar</button></div>`);
    m.querySelector('#mv-ok').onclick = () => { const v = Math.abs(P.money(m.querySelector('#mv-v').value)), d = m.querySelector('#mv-d').value, cid = m.querySelector('#mv-c').value, ct = conta(cid);
      if (!v || !d || !ct) { toast('Preencha o valor e a data'); return; }
      const agora = Date.now(), id = 'm:' + uid(), nome = (guardar ? 'Guardado em ' : 'Resgatado de ') + b.nome;
      S.tx.push({ id, conta: cid, data: d, desc: nome, nome, valor: guardar ? -v : v, tipo: 'transf', cat: 'Investimento', sub: '', cofre: b.id, manual: true, criado: agora, upd: agora });
      S.tx.push({ id: 'esp|' + id, conta: b.id, data: d, desc: (guardar ? 'Guardado de ' : 'Resgatado para ') + ct.nome, nome: (guardar ? 'Guardado de ' : 'Resgatado para ') + ct.nome, valor: guardar ? v : -v, tipo: 'transf', cat: 'Investimento', sub: '', criado: agora, upd: agora });
      if (!b.daConta) b.daConta = cid;
      save(); m.remove(); s.remove(); render(); toast(guardar ? 'Guardado' : 'Resgatado'); };
  };
  if (s.querySelector('#cc-guardar')) { s.querySelector('#cc-guardar').onclick = () => { s.remove(); guardarSheet(b.id); }; s.querySelector('#cc-resgatar').onclick = () => { s.remove(); guardarSheet(b.id, true); }; }
  if (!novo) s.querySelector('#cc-del').onclick = () => {
    const n = live().filter(t => t.conta === b.id).length;
    confirma(n ? `Excluir ${b.nome} e os ${n} lançamentos dela?` : `Excluir ${b.nome}?`, () => { S.contas = S.contas.filter(x => x !== c); marcaApagado('contas', c.id); S.tx.forEach(t => { if (t.conta === b.id) { t.del = true; t.upd = Date.now(); } }); save(); s.remove(); render(); }, 'Excluir');
  };
  s.querySelector('#cc-ok').onclick = () => {
    const nome = s.querySelector('#cc-nome').value.trim(); if (!nome) { toast('Dê um nome para a conta'); return; }
    const num = id => { const v = parseInt(s.querySelector(id).value); return v >= 1 && v <= 31 ? v : null; };
    Object.assign(b, { nome, dono: s.querySelector('#cc-dono').value, tipo: s.querySelector('#cc-tipo').value, fech: num('#cc-fech'), venc: num('#cc-venc'), prazo: parseInt(s.querySelector('#cc-prazo').value) || null, upd: Date.now() });
    if (b.tipo === 'cartao' || b.tipo === 'loja') {
      // v67.6: BônusCred e outros com "cada compra vence em X dias" preenchido pelo logo: o botão de "como cobra" ainda não estava ligado
      if (cobra === 'fatura' && grupo === 'credito' && parseInt(s.querySelector('#cc-prazo').value) > 0 && !num('#cc-venc')) cobra = 'prazo';
      b.cobra = cobra; if (cobra !== 'prazo') b.prazo = null;
      if (cobra === 'parcelas') b.diaParc = num('#cc-dpar'); else delete b.diaParc;
      if (cobra === 'fatura' && fechAuto) b.fechAuto = true; else delete b.fechAuto;
      const lv = P.money(s.querySelector('#cc-lim').value); if (lv > 0) b.limite = Math.round(lv * 100) / 100; else delete b.limite;
      { const le = s.querySelector('#cc-limemp'), v = le ? P.money(le.value) : 0; if (v > 0) b.limiteEmp = Math.round(v * 100) / 100; else delete b.limiteEmp; }
      b.pagaPor = s.querySelector('#cc-pagapor').value || undefined; b.pagChaves = s.querySelector('#cc-pagch').value.split(',').map(x => x.trim()).filter(Boolean); }
    if (b.tipo === 'invest') { b.daConta = s.querySelector('#cc-daconta').value || undefined; if (cotas) b.capital = true; else delete b.capital;
      const dc = b.daConta && conta(b.daConta); if (dc && !icone) { logo = dc.logo || logo; if (dc.icone) icone = dc.icone; b.banco = dc.banco || b.banco; } }
    if (s.querySelector('#cc-ag') && b.tipo === 'conta') { const ag = s.querySelector('#cc-ag').value.replace(/\D/g, ''), nu = s.querySelector('#cc-num').value.trim(); if (ag !== (b.agencia || '') || nu !== (b.numero || '')) { b.agencia = ag || undefined; b.numero = nu || undefined; b.dadosAuto = false; setTimeout(pareiaTransf, 0); } }
    if (cor) b.cor = cor;
    if (!icone && !logo) { const bk = BANCOS.find(([re]) => re.test(P.norm(nome))); if (bk && bk[4]) logo = bk[4]; }
    if (icone) { b.icone = icone; delete b.logo; } else { delete b.icone; if (logo) { b.logo = logo; b.banco = LOGO_NOME[logo]; } }
    if (b.tipo === 'conta' && ehBeneficio(b)) b.tipo = 'beneficio';
    if (s.querySelector('#cc-total')) { if (s.querySelector('#cc-total').classList.contains('on')) delete b.foraTotal; else b.foraTotal = true; }
    if (s.querySelector('#cc-princ')) { const on = s.querySelector('#cc-princ').classList.contains('on'); for (const p of S.pessoas) { if (p.contaPrincipal === b.id && (!on || p.id !== b.dono)) { delete p.contaPrincipal; S.pessoasUpd = Date.now(); } } const pd = pessoa(b.dono); if (on && pd && pd.contaPrincipal !== b.id) { pd.contaPrincipal = b.id; S.pessoasUpd = Date.now(); } }
    if (novo) b.ordem = Math.max(0, ...S.contas.filter(x => grupoDe(x) === grupoDe(b)).map(x => x.ordem ?? 0)) + 1;
    const sv = s.querySelector('#cc-saldo').value.trim(), sn = P.money(sv), sd0 = s.querySelector('#cc-sdata').value, sd = /^\d{4}-\d{2}-\d{2}$/.test(sd0) && sd0 <= today() ? sd0 : today();
    const noDia = sd === today() ? saldoAtual : novo ? null : saldoEm(b, sd);
    if (sv && !isNaN(sn) && sd !== today()) { if (noDia == null || Math.abs(sn - noDia) > 0.004) { b.saldoRef = { valor: sn, data: sd, manual: true }; delete b.parcial; } }
    else if (sv && !isNaN(sn) && b.tipo === 'invest' && saldoAtual != null && sn - saldoAtual > 0.004 && !novo) {
      // cofrinho: o que cresceu sem ninguém guardar é rendimento (separado do rendimento da conta)
      const d = today(), id = b.id + '|rend|' + d, ex = S.tx.find(x => x.id === id);
      if (ex) { ex.valor = Math.round((ex.valor + sn - saldoAtual) * 100) / 100; if (ex.del) ex.restaurado = Date.now(); delete ex.del; ex.upd = Date.now(); }
      else S.tx.push({ id, conta: b.id, data: d, desc: 'Rendimento do cofrinho ' + b.nome, nome: 'Rendimento do cofrinho', valor: Math.round((sn - saldoAtual) * 100) / 100, tipo: 'receita', cat: 'Rendimentos', sub: '', criado: Date.now(), upd: Date.now() });
    } else if (sv && !isNaN(sn) && (saldoAtual == null || Math.abs(sn - saldoAtual) > 0.004)) { b.saldoRef = { valor: sn, data: today(), manual: true }; delete b.parcial; }
    if (!sv && b.saldoRef) delete b.saldoRef;
    if (sv && !isNaN(sn)) delete b.semSaldo;
    if (!b.banco) b.banco = nome;
    conciliaFaturas();
    // recalcula vencimentos sem data
    for (const t of live()) if (t.conta === b.id && !t.venc && naFatura(t)) { const v = vencDe(b, t.data); if (v) { t.venc = v; t.upd = Date.now(); } }
    if (novo) S.contas.push(b); save(); s.remove(); if (pre.aoSalvar) pre.aoSalvar(b.id); else render(); toast(novo ? GRUPOS[grupo].um[0].toUpperCase() + GRUPOS[grupo].um.slice(1) + ' cadastrad' + (grupo === 'conta' ? 'a' : 'o') : 'Salvo');
  };
}
function escolheIcone(atual, cor, aoEscolher, comCor = true) {
  let ic = atual || 'tag', co = cor || CORES_IC[1];
  const grade = q => { const Q = P.norm(q || ''); const porTag = !Q || LIB_IC.some(([, L]) => L.some(([n, tg]) => P.norm(tg + ' ' + n.replace(/-/g, ' ')).includes(Q)));
    return LIB_IC.map(([g, L]) => { const X = L.filter(([n, tg]) => !Q || P.norm((porTag ? '' : g + ' ') + tg + ' ' + n.replace(/-/g, ' ')).includes(Q)); if (!X.length) return '';
    return `<div class="tiny" style="font-weight:600;margin:12px 0 6px">${esc(g)}</div><div class="row wrap" style="gap:8px">${X.map(([n]) => `<button class="icpick${n === ic ? ' on' : ''}" data-icp="${n}" aria-label="${esc(n)}" style="color:${co};background:${co}1f">${ti(n, 22)}</button>`).join('')}</div>`; }).join('') || '<div class="small muted" style="margin-top:12px">Nada com esse nome. Tente outra palavra.</div>'; };
  const s = sheet(`<div class="row between"><h2 style="margin:0">Escolher ícone</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <div class="row" style="gap:12px;margin-top:12px"><span id="icp-prev">${icBox(ic, co, 52)}</span><input class="f" id="icp-q" placeholder="Buscar: pet, carro, comida…" style="flex:1;margin:0"></div>
    ${comCor ? `<div class="row wrap" style="gap:8px;margin-top:12px">${CORES_IC.map(c => `<button class="corpick${c === co ? ' on' : ''}" data-cor="${c}" aria-label="Cor" style="background:${c}"></button>`).join('')}</div>` : ''}
    <div id="icp-g" style="max-height:46vh;overflow:auto;margin-top:4px">${grade('')}</div>
    <button class="btn pri full" id="icp-ok" style="margin-top:14px">Usar este ícone</button>`);
  const liga = () => { s.querySelector('#icp-prev').innerHTML = icBox(ic, co, 52); s.querySelectorAll('[data-icp]').forEach(b => { b.classList.toggle('on', b.dataset.icp === ic); b.style.color = co; b.style.background = co + '1f'; b.onclick = () => { ic = b.dataset.icp; liga(); }; }); };
  s.querySelector('#icp-q').oninput = e => { s.querySelector('#icp-g').innerHTML = grade(e.target.value); liga(); };
  s.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { co = b.dataset.cor; s.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('on', x === b)); liga(); });
  s.querySelector('#icp-ok').onclick = () => { s.remove(); aoEscolher(ic, co); };
  liga();
}
// troca o nome de uma categoria em tudo que a usa (lançamentos, partes, regras, contas fixas, limites, contratos)
function renomeiaCat(tipo, de, para) {
  const ag = Date.now();
  for (const t of S.tx) { let mud = false; if (t.cat === de && t.tipo === tipo) { t.cat = para; mud = true; } if (tipo === 'despesa' && Array.isArray(t.partes)) for (const q of t.partes) if (q.cat === de) { q.cat = para; mud = true; } if (mud) t.upd = ag; }
  for (const r of S.regras) if (r.cat === de && (r.tipo || 'despesa') === tipo) { r.cat = para; r.upd = ag; }
  for (const f of S.fixas || []) if (f.cat === de && (f.tipo || 'despesa') === tipo) { f.cat = para; f.upd = ag; }
  if (tipo === 'despesa') {
    if (S.orc && de in S.orc) { S.orc[para] = S.orc[de]; delete S.orc[de]; (S.orcUpd = S.orcUpd || {})[para] = ag; S.orcUpd[de] = ag; }
    for (const c of S.contratos || []) if (c.produto && c.produto.cat === de) { c.produto = Object.assign({}, c.produto, { cat: para }); c.upd = ag; }
  }
  S.catsUpd = ag;
}
function editarCat(i, tipo = 'despesa') {
  const LC = S.cats[tipo], comSubs = tipo === 'despesa';
  const novo = i < 0; const orig = novo ? null : LC[i];
  const c = novo ? { nome: '', e: '', cor: CORES_IC[LC.length % CORES_IC.length], subs: [], i: 'tag', si: {} } : orig;
  const podeRenomear = !novo && (tipo === 'despesa' || (tipo === 'receita' && !['Retirada do MEI', 'Outras entradas', 'Saque-aniversário FGTS'].includes(c.nome)));
  let ic = c.i || ICON_CAT[c.nome] || 'tag', cor = c.cor;
  let subs = c.subs.map(nm => ({ nome: nm, orig: nm, ic: (c.si || {})[nm] || '' }));
  const s = sheet(`<div class="row between"><h2 style="margin:0">${novo ? 'Nova categoria' : esc(c.nome)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
  <div class="row" style="gap:12px;margin-top:12px"><span id="ca-prev"></span><div style="flex:1">${novo || podeRenomear ? `<input class="f" id="ca-nome" placeholder="Nome da categoria" value="${esc(c.nome)}" style="margin:0 0 6px">` : ''}<button class="btn sm" id="ca-ic">${ti('palette', 16)} Trocar ícone e cor</button></div></div>
  <div ${comSubs ? '' : 'style="display:none"'}><label class="l">Subcategorias</label><div id="ca-subs"></div>
  <button class="btn sm" id="ca-addsub" style="margin-top:8px">${ti('plus', 16)} Adicionar subcategoria</button>
  <div class="tiny" style="margin-top:10px">${ti('target', 13, 'style="vertical-align:-2px"')} Limite por mês: em Menu › Metas e orçamento.</div></div>
  ${novo ? '' : `<div class="grid2" style="margin-top:14px"><button class="btn" id="ca-arq">${ti(c.arq ? 'archive-off' : 'archive', 16)} ${c.arq ? 'Desarquivar' : 'Arquivar'}</button><button class="btn" id="ca-junta">${ti('arrow-merge', 16)} Juntar com…</button></div><div class="tiny" style="margin-top:4px">Arquivada não aparece na hora de escolher; os lançamentos antigos continuam com ela.</div>`}
  <div class="grid2" style="margin-top:14px">${novo ? '<button class="btn" data-fechar>Cancelar</button>' : '<button class="btn danger" id="ca-del">Excluir</button>'}<button class="btn pri" id="ca-ok">Salvar</button></div>`);
  const icSubDe = x => x.ic || SUB_IC[c.nome + '|' + x.orig] || ic;
  const desenha = () => {
    s.querySelector('#ca-prev').innerHTML = icBox(ic, cor, 52);
    s.querySelector('#ca-subs').innerHTML = subs.map((x, k) => `<div class="subrow"><button class="icpick" data-sic="${k}" aria-label="Ícone da subcategoria" style="color:${cor};background:${cor}1f;width:40px;height:40px">${ti(icSubDe(x), 20)}</button><input class="f" data-snome="${k}" value="${esc(x.nome)}" placeholder="Nome"><button class="iconbtn" data-sdel="${k}" aria-label="Tirar subcategoria">${ti('trash', 18)}</button></div>`).join('') || '<div class="small muted" style="margin-top:6px">Nenhuma ainda.</div>';
    s.querySelectorAll('[data-snome]').forEach(inp => inp.oninput = () => { subs[+inp.dataset.snome].nome = inp.value; });
    s.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => { subs.splice(+b.dataset.sdel, 1); desenha(); });
    s.querySelectorAll('[data-sic]').forEach(b => b.onclick = () => { const x = subs[+b.dataset.sic]; escolheIcone(icSubDe(x), cor, n => { x.ic = n; desenha(); }, false); });
  };
  desenha();
  s.querySelector('#ca-ic').onclick = () => escolheIcone(ic, cor, (n, co) => { ic = n; cor = co; desenha(); });
  s.querySelector('#ca-addsub').onclick = () => { subs.push({ nome: '', orig: '', ic: '' }); desenha(); const L = s.querySelectorAll('[data-snome]'); if (L.length) L[L.length - 1].focus(); };
  if (!novo) { s.querySelector('#ca-arq').onclick = () => { if (c.arq) delete c.arq; else c.arq = true; S.catsUpd = Date.now(); save(false); s.remove(); render(); toast(c.arq ? 'Categoria arquivada' : 'Categoria de volta'); };
    s.querySelector('#ca-junta').onclick = () => { const outras = LC.filter(x => x !== c && !x.arq); const q = sheet(`<h2>Juntar ${esc(c.nome)} com…</h2><p class="small muted" style="margin-top:-4px">Todos os lançamentos, regras e contas fixas de ${esc(c.nome)} passam para a categoria escolhida, e ${esc(c.nome)} deixa de existir.</p><div class="menu">${outras.map((x, k) => `<div class="linha" data-jt="${k}" style="cursor:pointer">${catIc(tipo, x.nome, 32)}<span class="mid" style="font-weight:500">${esc(x.nome)}</span></div>`).join('')}</div><button class="btn full" data-fechar style="margin-top:10px">Cancelar</button>`);
      q.querySelectorAll('[data-jt]').forEach(x => x.onclick = () => { const alvo = outras[+x.dataset.jt]; confirma(`Juntar ${c.nome} com ${alvo.nome}? Não tem como desfazer.`, () => { const ag = Date.now();
        for (const t of S.tx) if (t.tipo === tipo && t.cat === c.nome) { t.cat = alvo.nome; if (t.sub && !alvo.subs.includes(t.sub)) { if (comSubs) alvo.subs.push(t.sub); else t.sub = ''; } t.upd = ag; }
        for (const r of S.regras) if (r.user && r.cat === c.nome && (r.tipo || 'despesa') === tipo) { r.cat = alvo.nome; r.upd = ag; }
        for (const f of S.fixas || []) if (f.cat === c.nome) { f.cat = alvo.nome; f.upd = ag; }
        if (S.orc[c.nome] && !S.orc[alvo.nome]) { S.orc[alvo.nome] = S.orc[c.nome]; (S.orcUpd = S.orcUpd || {})[alvo.nome] = ag; } delete S.orc[c.nome]; (S.orcUpd = S.orcUpd || {})[c.nome] = ag;
        LC.splice(LC.indexOf(c), 1); S.catsUpd = ag; save(); q.remove(); s.remove(); render(); toast('Juntadas em ' + alvo.nome); }, 'Juntar'); }); }; }
  if (!novo) s.querySelector('#ca-del').onclick = () => confirma('Excluir a categoria ' + c.nome + '? Os lançamentos ficam sem categoria.', () => { LC.splice(i, 1); S.catsUpd = Date.now(); live().forEach(t => { if (t.tipo === tipo && t.cat === c.nome) { t.cat = ''; t.sub = ''; t.upd = Date.now(); } }); save(); s.remove(); render(); }, 'Excluir');
  s.querySelector('#ca-ok').onclick = () => {
    const agora = Date.now();
    if (novo) { c.nome = s.querySelector('#ca-nome').value.trim(); if (!c.nome) { toast('Dê um nome'); return; } if (LC.some(x => P.norm(x.nome) === P.norm(c.nome))) { toast('Já existe uma categoria com esse nome'); return; } }
    let nomeNovo = c.nome;
    if (!novo && podeRenomear) { nomeNovo = s.querySelector('#ca-nome').value.trim(); if (!nomeNovo) { toast('Dê um nome'); return; } if (nomeNovo !== c.nome && LC.some(x => x !== c && P.norm(x.nome) === P.norm(nomeNovo))) { toast('Já existe uma categoria com esse nome'); return; } }
    const L = subs.map(x => Object.assign(x, { nome: x.nome.trim() })).filter(x => x.nome);
    if (new Set(L.map(x => P.norm(x.nome))).size !== L.length) { toast('Há subcategorias com o mesmo nome'); return; }
    // subcategoria renomeada ou tirada: ajusta os lançamentos
    for (const x of L) if (x.orig && x.orig !== x.nome) for (const t of S.tx) if (t.cat === c.nome && t.sub === x.orig) { t.sub = x.nome; t.upd = agora; }
    for (const o of c.subs) if (!L.some(x => x.orig === o)) for (const t of S.tx) if (t.cat === c.nome && t.sub === o) { t.sub = ''; t.upd = agora; }
    c.subs = L.map(x => x.nome); c.si = {}; for (const x of L) if (x.ic && x.ic !== SUB_IC[c.nome + '|' + x.nome]) c.si[x.nome] = x.ic;
    if (nomeNovo !== c.nome) { const antigo = c.nome; for (const x of L) if (!c.si[x.nome]) { const d = SUB_IC[antigo + '|' + x.orig] || SUB_IC[antigo + '|' + x.nome]; if (d) c.si[x.nome] = d; } if (!c.k && tipo === 'despesa') { const d = CATS_DESP.find(y => y[0] === antigo); if (d) c.k = d[5]; } renomeiaCat(tipo, antigo, nomeNovo); c.nome = nomeNovo; }
    c.i = ic; c.cor = cor; c.e = '';
    if (novo) LC.push(c);
    S.catsUpd = agora; save(); s.remove(); render(); toast('Categoria salva');
  };
}

// ================= BACKUP (xlsx) =================
async function salvarBackup() {
  const btn = $('#bk-salvar'); btn.textContent = 'Preparando…';
  try {
    const X = await xlsx();
    const wb = X.utils.book_new();
    const add = (nome, rows) => X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows.length ? rows : [{}]), nome);
    add('Lançamentos', S.tx.slice().sort((a, b) => a.data.localeCompare(b.data)).map(t => { const c = conta(t.conta) || {}; return {
      Data: t.data, Descrição: t.nome || t.desc, Valor: t.valor, Tipo: TIPOS[t.tipo] || t.tipo, Categoria: t.cat || '', Subcategoria: t.sub || '', Conta: c.nome || '', De: donoNome(c.dono),
      Vencimento: t.venc || '', 'No extrato': t.desc || '', id: t.id, conta_id: t.conta, tipo_id: t.tipo, meio: t.meio || '', criado: t.criado || 0, upd: t.upd || 0, excluido: t.del ? 1 : 0, travado: t.travado ? 1 : 0, parc: t.parc || '', contrato: t.contrato || '', pagoEm: t.pagoEm || '', aberto: t.aberto ? 1 : 0, _dados: JSON.stringify(t) }; }));
    add('Contas', S.contas.map(c => ({ _dados: JSON.stringify(c), id: c.id, Nome: c.nome, De: c.dono, Tipo: c.tipo, Banco: c.banco || '', Fechamento: c.fech || '', Vencimento: c.venc || '', PrazoDias: c.prazo || '', SaldoInicial: c.saldoIni || 0, SaldoRef: c.saldoRef ? c.saldoRef.valor : '', SaldoRefData: c.saldoRef ? c.saldoRef.data : '', chaves: (c.chaves || []).join(' | '), icone: c.icone || '', pagaPor: c.pagaPor || '', pagChaves: (c.pagChaves || []).join(' | '), daConta: c.daConta || '', upd: c.upd || 0 })));
    add('Dívidas', S.contratos.map(c => ({ _dados: JSON.stringify(Object.assign({}, c, { parcelas: undefined })), id: c.id, Nome: c.nome, De: c.dono, Tipo: c.tipo, Parcela: c.parcela, Total: c.total, Pagas: c.pagas, Dia: c.dia, Banco: c.banco || '', Numero: c.numero || '', Liberado: c.liberado || '', TotalPagar: c.totalPagar || '', Juros: c.juros || '', Contratado: c.contratado || '', parcelas: c.parcelas ? JSON.stringify(c.parcelas) : '', upd: c.upd || 0 })));
    add('Fixas', (S.fixas || []).map(f => ({ _dados: JSON.stringify(f), id: f.id, Nome: f.nome, Tipo: f.tipo, Valor: f.valor, Dia: f.dia, Categoria: f.cat || '', Subcategoria: f.sub || '', De: f.dono, Texto: f.chave || '', upd: f.upd || 0 })));
    add('Categorias', ['despesa', 'receita', 'entdivida'].flatMap(tp => S.cats[tp].map(c => ({ tipo: tp, Nome: c.nome, Emoji: c.e, Cor: c.cor, Subcategorias: c.subs.join(' | '), icone: c.i || '', icones_sub: JSON.stringify(c.si || {}), Orçamento: S.orc[c.nome] || '', orc_upd: (S.orcUpd || {})[c.nome] || 0 }))));
    add('Regras', S.regras.filter(r => r.user).map(r => ({ Texto: r.k, Tipo: r.tipo, Categoria: r.cat || '', Subcategoria: r.sub || '', upd: r.upd || 0 })));
    add('Metas', (S.metas || []).map(m => ({ _dados: JSON.stringify(m), id: m.id, Nome: m.nome, Alvo: m.alvo, Ate: m.prazo || '', upd: m.upd || 0 })));
    add('Pessoas', S.pessoas.map(p => ({ id: p.id, Nome: p.nome, Nomes_no_extrato: p.aliases.join(' | '), Email: p.email || '', _dados: JSON.stringify(p) })));
    add('Info', [{ app: 'GeMa', versao: 4, catsUpd: S.catsUpd || 0, pessoasUpd: S.pessoasUpd || 0, salvo_por: S.eu, salvo_em: new Date().toISOString(), mei: (S.meiChaves || []).join(' | '), apagados: JSON.stringify(S.apagados || {}), leitores: JSON.stringify(S.leitores || {}) }]);
    const out = X.write(wb, { type: 'array', bookType: 'xlsx' });
    const nome = 'gema-' + P.norm(donoNome(S.eu).split(' ')[0]).toLowerCase() + '-' + today() + '.xlsx';
    const file = new File([out], nome, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Backup Finanças' });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nome; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }
    S.ultimoBackup = Date.now(); S.mud = 0; save(false); render(); toast('Backup salvo');
  } catch (e) {
    const code = e && e.code;
    toast(e && e.name === 'AbortError' ? 'Backup cancelado' : 'Não consegui salvar o backup' + (e && e.message ? ': ' + e.message : ''));
  } finally { const b = $('#bk-salvar'); if (b) b.textContent = 'Salvar backup'; }
}
async function lerBackup(file) {
  const X = await xlsx();
  const wb = X.read(await file.arrayBuffer(), { type: 'array' });
  const sh = n => wb.Sheets[n] ? X.utils.sheet_to_json(wb.Sheets[n], { defval: '' }) : [];
  if (!wb.Sheets['Lançamentos'] || !wb.Sheets['Contas']) throw new Error('Esse arquivo não é um backup deste app');
  const str = v => v == null ? '' : String(v);
  const cheio = (r, base) => { if (!r._dados) return base; try { const o = JSON.parse(r._dados); return Object.assign(base, o); } catch (e) { return base; } };
  const tx = sh('Lançamentos').filter(r => r.id).map(r => cheio(r, { id: str(r.id), conta: str(r.conta_id), data: str(r.Data).slice(0, 10), nome: str(r['Descrição']), desc: str(r['No extrato']) || str(r['Descrição']), valor: +r.Valor || 0, tipo: str(r.tipo_id) || 'despesa', cat: str(r.Categoria), sub: str(r.Subcategoria), venc: str(r.Vencimento) || undefined, meio: str(r.meio), criado: +r.criado || 0, upd: +r.upd || 0, del: +r.excluido === 1 || undefined, travado: +r.travado === 1 || undefined, parc: str(r.parc) || undefined, contrato: str(r.contrato) || undefined, pagoEm: str(r.pagoEm) || undefined, aberto: +r.aberto === 1 || undefined }));
  const contas = sh('Contas').filter(r => r.id).map(r => cheio(r, { id: str(r.id), nome: str(r.Nome), dono: str(r.De), tipo: str(r.Tipo), banco: str(r.Banco), fech: +r.Fechamento || null, venc: +r.Vencimento || null, prazo: +r.PrazoDias || null, saldoIni: +r.SaldoInicial || 0, saldoRef: r.SaldoRefData !== '' && r.SaldoRefData != null && r.SaldoRef !== '' ? { valor: +r.SaldoRef || 0, data: str(r.SaldoRefData).slice(0, 10) } : undefined, chaves: str(r.chaves).split(' | ').filter(Boolean), icone: str(r.icone) || undefined, pagaPor: str(r.pagaPor) || undefined, pagChaves: r.pagChaves != null ? str(r.pagChaves).split(' | ').filter(Boolean) : undefined, daConta: str(r.daConta) || undefined, upd: +r.upd || 0 }));
  const json = v => { try { return v ? JSON.parse(v) : undefined; } catch (e) { return undefined; } };
  const contratos = sh('Dívidas').filter(r => r.id).map(r => cheio(r, { id: str(r.id), nome: str(r.Nome), dono: str(r.De), tipo: str(r.Tipo), parcela: +r.Parcela || 0, total: +r.Total || 0, pagas: +r.Pagas || 0, dia: +r.Dia || 1,
    banco: str(r.Banco) || undefined, numero: str(r.Numero) || undefined, liberado: +r.Liberado || undefined, totalPagar: +r.TotalPagar || undefined, juros: +r.Juros || undefined, contratado: str(r.Contratado) || undefined, parcelas: json(str(r.parcelas)), upd: +r.upd || 0 }));
  const fixas = sh('Fixas').filter(r => r.id).map(r => cheio(r, { id: str(r.id), nome: str(r.Nome), tipo: str(r.Tipo) || 'despesa', valor: +r.Valor || 0, dia: +r.Dia || 1, cat: str(r.Categoria), sub: str(r.Subcategoria), dono: str(r.De), chave: str(r.Texto), upd: +r.upd || 0 }));
  const cats = { despesa: [], receita: [], entdivida: [] }, orc = {}, orcUpd = {};
  for (const r of sh('Categorias')) { if (!cats[r.tipo]) continue; cats[r.tipo].push({ nome: str(r.Nome), e: '', cor: str(r.Cor), subs: str(r.Subcategorias).split(' | ').filter(Boolean), i: str(r.icone) || ICON_CAT[str(r.Nome)] || 'tag', si: (() => { try { return JSON.parse(str(r.icones_sub) || '{}'); } catch (e) { return {}; } })() }); if (+r['Orçamento']) orc[str(r.Nome)] = +r['Orçamento']; if (+r.orc_upd) orcUpd[str(r.Nome)] = +r.orc_upd; }
  const regras = sh('Regras').filter(r => r.Texto).map(r => ({ k: str(r.Texto), tipo: str(r.Tipo), cat: str(r.Categoria), sub: str(r.Subcategoria), user: true, upd: +r.upd || 0 }));
  const pessoas = sh('Pessoas').filter(r => r.id).map(r => cheio(r, { id: str(r.id), nome: str(r.Nome), aliases: str(r.Nomes_no_extrato).split(' | ').filter(Boolean) }));
  const info = sh('Info')[0] || {};
  const metas = sh('Metas').filter(r => r.id).map(r => cheio(r, { id: str(r.id), nome: str(r.Nome), alvo: +r.Alvo || 0, prazo: str(r.Ate), upd: +r.upd || 0 }));
  return { tx, contas, contratos, fixas, metas, cats, orc, orcUpd, regras, pessoas, de: str(info.salvo_por), mei: str(info.mei).split(' | ').filter(Boolean), apagados: json(str(info.apagados)) || {}, leitores: json(str(info.leitores)) || {} };
}
$('#bkIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const B = await lerBackup(f);
    if (V.bkModo === 'abrir') {
      confirma(`Substituir tudo deste celular pelo backup (${B.tx.filter(t => !t.del).length} lançamentos)?`, () => {
        const eu = S.eu; const base = seed();
        S = Object.assign(base, { tx: B.tx, contas: B.contas.length ? B.contas : base.contas, contratos: B.contratos, fixas: B.fixas, metas: B.metas || [], meiChaves: B.mei, apagados: B.apagados, orc: B.orc, orcUpd: B.orcUpd, pessoas: B.pessoas.length ? B.pessoas : base.pessoas, eu, ultimoBackup: Date.now(), mud: 0 });
        if (B.cats.despesa.length) S.cats = B.cats;
        S.regras = base.regras.concat(B.regras);
        S.mig = 1; migra(); P.meiChaves = S.meiChaves || [];
        HMOT = 'abriu um backup'; save(false); render(); toast('Backup aberto');
      }, 'Substituir');
    } else {
      // juntar: o mais recente vence; nada é apagado sem marca de exclusão
      let novos = 0, atual = 0;
      const mapa = new Map(S.tx.map(t => [t.id, t]));
      for (const t of B.tx) { const a = mapa.get(t.id); if (!a) { if (!t.del && contaMorta(t.conta)) t.del = true; S.tx.push(t); if (!t.del) novos++; } else if ((t.upd || 0) > (a.upd || 0) && !mantemApagado(a, t)) { Object.assign(a, t); atual++; } }
      for (const c of B.contas) { const a = conta(c.id); if (!a) S.contas.push(c); else { if ((c.upd || 0) > (a.upd || 0)) Object.assign(a, c, { chaves: [...new Set([...(a.chaves || []), ...c.chaves])] }); else a.chaves = [...new Set([...(a.chaves || []), ...c.chaves])]; } }
      const ap = Object.assign({}, B.apagados || {}); for (const k in S.apagados || {}) ap[k] = Object.assign({}, ap[k] || {}, S.apagados[k]); S.apagados = ap;
      const vivo = (lista, x) => !((ap[lista] || {})[x.id] >= (x.upd || 0));
      for (const c of B.contratos) { if (!vivo('contratos', c)) continue; const a = S.contratos.find(x => x.id === c.id); if (!a) S.contratos.push(c); else if ((c.upd || 0) > (a.upd || 0)) Object.assign(a, c); }
      S.fixas = S.fixas || []; for (const f of B.fixas) { if (!vivo('fixas', f)) continue; const a = S.fixas.find(x => x.id === f.id); if (!a) S.fixas.push(f); else if ((f.upd || 0) > (a.upd || 0)) Object.assign(a, f); }
      S.metas = S.metas || []; for (const m of B.metas || []) { if (!vivo('metas', m)) continue; const a = S.metas.find(x => x.id === m.id); if (!a) S.metas.push(m); else if ((m.upd || 0) > (a.upd || 0)) Object.assign(a, m); }
      S.contratos = S.contratos.filter(x => vivo('contratos', x)); S.fixas = S.fixas.filter(x => vivo('fixas', x));
      try { baixaContratos(); } catch (e) { console.warn(e); }
      if (!(S.meiChaves || []).length && B.mei.length) { S.meiChaves = B.mei; P.meiChaves = B.mei; }
      { S.leitores = S.leitores || {}; for (const k in B.leitores || {}) { const r = B.leitores[k]; if (r && ((r.upd || 0) > ((S.leitores[k] || {}).upd || 0) || ((r.upd || 0) === ((S.leitores[k] || {}).upd || 0) && S.leitores[k] && ganhaEmpate(r, S.leitores[k])))) S.leitores[k] = r; } P.leitores = S.leitores; }
      for (const r of B.regras) { const a = S.regras.find(x => x.user && P.norm(x.k) === P.norm(r.k)); if (!a) S.regras.push(r); else if ((r.upd || 0) > (a.upd || 0)) Object.assign(a, r); }
      for (const tp of ['despesa', 'receita', 'entdivida']) for (const c of B.cats[tp]) { const a = S.cats[tp].find(x => x.nome === c.nome); if (!a) S.cats[tp].push(c); else a.subs = [...new Set([...a.subs, ...c.subs])]; }
      // orçamentos: vale o alterado por último (backups antigos, sem data, só preenchem o que falta)
      S.orcUpd = S.orcUpd || {};
      for (const k in B.orcUpd) if (B.orcUpd[k] > (S.orcUpd[k] || 0)) { if (B.orc[k] > 0) S.orc[k] = B.orc[k]; else delete S.orc[k]; S.orcUpd[k] = B.orcUpd[k]; }
      for (const k in B.orc) if (!B.orcUpd[k] && !S.orc[k]) S.orc[k] = B.orc[k];
      if ((S.mig || 0) >= 25) { const guarda = S.cats.despesa, cu = S.catsUpd; normalizaCats21(); S.cats.despesa = guarda; S.catsUpd = cu; if (catsAntigas(B.cats && B.cats.despesa)) normalizaCats67(false); if ((S.mig || 0) >= 27) { const m0 = S.mig; migra27(); S.mig = m0; } garanteSubs(); }
      else if ((S.mig || 0) >= 21) normalizaCats21();
      HMOT = 'juntou um backup'; save(); render();
      sheet(`<div style="text-align:center"><div style="color:var(--acc2);display:flex;justify-content:center">${ti('circle-check', 44)}</div><h2>Backup juntado</h2><p class="muted">${novos} lançamento(s) novo(s) de ${esc(donoNome(B.de) || 'outro celular')}${atual ? ` e ${atual} atualizado(s)` : ''}.</p><button class="btn pri full" data-fechar>Ok</button></div>`);
    }
  } catch (err) { toast(err.message || 'Não consegui abrir o backup'); }
};

// ================= início =================

// parte de outra versão (cache misturado): não inicia, pede para atualizar
if (!['leitores', 'icones', 'dados', 'contas', 'telas', 'telas-mais'].every(k => (window.GEMA_PARTES || {})[k] === VERSAO)) {
  document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;z-index:99999;background:#fff;color:#222;padding:32px;font:16px sans-serif">Os arquivos do GeMa estão em versões diferentes. Feche e abra o app de novo; se continuar, limpe os dados do site e entre outra vez.</div>');
  throw new Error('GeMa: partes em versões diferentes');
}
migra();
render();
// "O que há de novo": uma vez depois de cada atualização (primeira instalação só guarda o número)
try {
  if (typeof VERSAO !== 'undefined') {
    const vv = localStorage.getItem('gema-ver'); localStorage.setItem('gema-ver', VERSAO);
    const nv = typeof NOVIDADES !== 'undefined' && NOVIDADES[VERSAO];
    if (vv && vv !== VERSAO && nv) setTimeout(() => sheet(`<div class="row between"><h2 style="margin:0">Novidades da versão ${esc(VERSAO)}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div><ul style="padding-left:18px;margin:12px 0">${nv.map(x => `<li class="small" style="margin-bottom:8px">${esc(x)}</li>`).join('')}</ul><button class="btn pri full" data-fechar>Entendi</button>`), 900);
  }
} catch (e) {}
setTimeout(() => { const sp = document.getElementById('splash'); if (sp) { sp.style.opacity = '0'; setTimeout(() => sp.remove(), 380); } }, 450);
syncInit();
if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(ok => ok || navigator.storage.persist()).catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) avisoVersao(); });
  navigator.serviceWorker.register('sw.js').then(reg => { const ve = () => reg.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ve(); }); setInterval(ve, 30 * 60e3); }).catch(() => {});
}
