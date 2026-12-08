'use strict';
(window.GEMA_PARTES = window.GEMA_PARTES || {}).contas = VERSAO;
// ================= tema (claro, escuro ou automático; vale para este celular) =================
const TEMA_KEY = 'financas-tema';
const temaAtual = () => { try { return localStorage.getItem(TEMA_KEY) || 'auto'; } catch (e) { return 'auto'; } };
function aplicaTema(v) {
  if (v) try { localStorage.setItem(TEMA_KEY, v); } catch (e) {}
  const tm = temaAtual(); document.documentElement.dataset.tema = tm === 'auto' ? '' : tm;
  const escuro = tm === 'escuro' || (tm === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = escuro ? '#10130C' : '#F4F6EF';
}
aplicaTema();
document.addEventListener('click', e => { const b = e.target.closest('[data-tema]'); if (b && b.tagName === 'BUTTON') { aplicaTema(b.dataset.tema); render(); } });
const addMeses = (iso, n) => { let [y, m, d] = iso.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return P.iso(y, m, Math.min(d, new Date(y, m, 0).getDate())); };

// ================= estado da tela =================
const V = { tab: 'resumo', mes: mkey(today()), quem: 'all', busca: '', fConta: '', fCat: '', fSub: '', fRec: '', fSt: '', revisar: false, imp: null };
function limpaFiltros() { V.fConta = ''; V.fCat = ''; V.fSub = ''; V.fRec = ''; V.fSt = ''; V.fFat = false; V.revisar = false; }
function filtraQuem(t) { if (V.quem === 'all') return true; const c = conta(t.conta); return c && c.dono === V.quem; }

// ===== como o mês é contado (igual à Mobills) =====
// · compra no cartão conta no mês da fatura (vencimento); o pagamento da fatura não conta de novo
// · pagamento de crediário/empréstimo cujas compras não estão no app vira despesa (Crediários / Empréstimos e juros)
// · Pix entre vocês não é receita nem despesa na visão Família
const CAT_CALC = { 'Crediários': { e: '', cor: '#B26B00', i: 'shopping-bag', grupo: 'Financeiro' }, 'Empréstimos e juros': { e: '', cor: '#8D6E63', i: 'building-bank', grupo: 'Financeiro' }, 'Pix e transferências': { e: '', cor: '#2F6DB5', i: 'arrows-left-right' } };
const ehCart = c => !!c && (c.tipo === 'cartao' || c.tipo === 'loja');
const mesDe = t => (ehCart(conta(t.conta)) && t.venc ? t.venc : t.data).slice(0, 7);
let IDX = null;
function idx() {
  let up = 0; for (const t of S.tx) if ((t.upd || 0) > up) up = t.upd || 0;
  const sig = S.tx.length + ':' + up + ':' + S.contas.map(c => c.id + c.tipo + c.dono).join() + ':' + (S.contratos || []).length + ':' + S.pessoas.map(p => p.nome + (p.aliases || []).join()).join();
  if (IDX && IDX.sig === sig) return IDX;
  const compras = new Map(); // cartão → meses de fatura que têm compras lançadas
  for (const t of live()) { const c = conta(t.conta); if (ehCart(c) && t.tipo === 'despesa' && t.valor < 0) { if (!compras.has(c.id)) compras.set(c.id, new Set()); compras.get(c.id).add(mesDe(t)); } }
  return IDX = { sig, compras, fam: new WeakMap() };
}
const temCompras = (cid, m) => { const M = idx().compras.get(cid); return !!M && (M.has(m) || M.has(addMonth(m, -1)) || M.has(addMonth(m, 1))); };
// Pix entre vocês (pelo nome no extrato): 'eu' = da própria pessoa, 'outro' = do outro da família
function pixFamilia(t) {
  const I = idx(); let r = I.fam.get(t); if (r !== undefined) return r; r = '';
  const c = conta(t.conta);
  if (c && !ehCart(c) && !t.travado && (t.tipo === 'receita' || t.tipo === 'despesa') && ['', 'Outras entradas', 'Outros'].includes(t.cat || '')
    && /\bPIX\b|TRANSF|\bTED\b|\bDOC\b/.test(P.norm((t.desc || '') + ' ' + (t.nome || '') + ' ' + (t.meio || '')))) {
    const p = pistaPix(t); if (p.dono && !p.mei) r = p.dono === c.dono ? 'eu' : 'outro'; }
  I.fam.set(t, r); return r;
}
const interno = t => { const r = pixFamilia(t); return r === 'eu' || (r === 'outro' && V.quem === 'all'); };
// a categoria em que o lançamento entra nas despesas do mês (null = não é despesa)
const valorGasto = t => reembAtivo(t) && t.valor < 0 ? Math.min(0, r2(t.valor + t.reemb.valor)) : t.valor;
function gasto(t) {
  if (t.tipo === 'transf') return t.valor < 0 && transfFora(t) ? { cat: 'Pix e transferências', sub: t.par === 'fora' ? 'Para outras pessoas' : 'Sem a outra conta' } : null;
  if (t.tipo === 'despesa') return interno(t) ? null : { cat: t.cat || '', sub: t.sub || '' };
  if (t.tipo !== 'pagdivida' || t.valor >= 0) return null;
  const c = conta(t.conta); if (!c) return null;
  const N = P.norm((t.desc || '') + ' ' + (t.nome || ''));
  if (ehCart(c)) return { cat: cn('div'), sub: t.cat === 'Limite do cartão' || /LIMITE/.test(N) ? 'Limite do cartão' : /\bPIX\b/.test(N) || pistaPix(t).dono ? 'Pix no crédito' : (t.nome || 'Parcelas na fatura') };
  if (t.contrato) { const k = (S.contratos || []).find(x => x.id === t.contrato); if (!k || k.tipo === 'fgts') return null;
    if (ehFinanc(k)) return (k.bem || 'casa') === 'casa' ? { cat: cn('moradia'), sub: 'Financiamento / aluguel' } : { cat: cn('div'), sub: 'Financiamentos' };
    return { cat: cn('div'), sub: k.nome || 'Empréstimo' }; }
  const m = t.data.slice(0, 7), cc = (t.cartao && conta(t.cartao)) || cartaoDoCrediario(t, c);
  if (cc) return temCompras(cc.id, m) ? null : { cat: 'Crediários', sub: cc.nome };
  if (t.cat === 'Limite do cartão') return { cat: cn('div'), sub: 'Limite do cartão' };
  if (/FINANCIAMENTO/.test(N)) return { cat: cn('moradia'), sub: 'Financiamento / aluguel' };
  if (t.cat === 'Empréstimo' || /EMPRESTIMO/.test(N)) return { cat: cn('div'), sub: 'Empréstimos' };
  if (/FATURA/.test(N) && S.contas.some(x => ehCart(x) && temCompras(x.id, m))) return null; // fatura de cartão que já tem as compras
  return { cat: 'Crediários', sub: t.nome || 'Outros pagamentos' };
}
// v67.6: pagamento de crediário (Shopee, Riachuelo/Midway…) sem cartão ligado: acha o cartão/loja de mesmo nome do mesmo dono,
// para não contar duas vezes quando as compras forem importadas
function cartaoDoCrediario(t, c) {
  const k = P.norm(t.cat || ''); if (!k || !c) return null;
  const X = S.contas.filter(x => ehCart(x) && !x.arquivada && x.dono === c.dono && [x.nome, x.banco].some(n => n && (P.norm(n) === k || P.norm(n).includes(k))));
  return X.length === 1 ? X[0] : null;
}
// gasto dividido em várias categorias: cada parte entra na sua (se a soma não fecha com o valor, conta inteiro na categoria principal)
const temPartes = t => t.tipo === 'despesa' && Array.isArray(t.partes) && t.partes.length > 1 && Math.abs(t.partes.reduce((a, p) => a + (+p.valor || 0), 0) - t.valor) < 0.011;
const JUROS_PIX = 'Juros e multas';
// ===== crédito em loja com juros por compra (Shopee: cada compra parcelada é um empréstimo da Maree, a 11,25% ao mês) =====
// a fatura só traz o valor da parcela: o app separa produto e juros pela taxa e pela data da compra (estimada pelo mês da 1ª parcela).
// O limite da loja desconta só o produto; quando você digita o "limite disponível", o app ajusta a estimativa para bater.
const taxaLoja = c => !c || c.tipo !== 'loja' ? 0 : c.taxa != null ? +c.taxa || 0 : /SHOPEE/.test(P.norm((c.banco || '') + ' ' + (c.nome || ''))) ? 11.25 : 0;
let JLC = null;
function jurosLojas() {
  if (JLC) return JLC;
  const out = { tx: {}, contas: {} }, hoje = today(), L = live();
  for (const c of S.contas) {
    const i = taxaLoja(c) / 100; if (!(i > 0)) continue;
    const G = new Map(), avulsos = [];
    for (const t of L) {
      if (t.conta !== c.id || t.valor >= 0) continue;
      const pm = /^(\d+)\/(\d+)$/.exec(t.parc || ''); if (!pm || +pm[2] < 2) { avulsos.push(t); continue; }
      // mesma compra = mesmo nº de parcelas, mesmo mês da 1ª e mesmo valor (o nome lido no print às vezes vem cortado)
      const v0 = t.venc || vencDe(c, t.data) || t.data, k = pm[2] + '|' + mkey(addMeses(v0, -(+pm[1] - 1))) + '|' + Math.round(-t.valor * 10);
      let g = G.get(k); if (!g) G.set(k, g = { N: +pm[2], P: {}, t, kt: +pm[1] });
      g.P[+pm[1]] = t; if (+pm[1] >= g.kt) { g.t = t; g.kt = +pm[1]; }
    }
    const grupos = [];
    for (const g of G.values()) {
      const ks = Object.keys(g.P).map(Number).sort((a, b) => a - b), t0 = g.P[ks[0]];
      const v0 = t0.venc || vencDe(c, t0.data) || t0.data, v1 = addMeses(v0, -(ks[0] - 1)), dc = addMeses(v1, -1).slice(0, 8) + '20';
      const par = []; for (let k = 1; k <= g.N; k++) { const tk = g.P[k], kn = ks.reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a); par.push({ k, v: tk ? -tk.valor : -g.P[kn].valor, venc: tk && tk.venc || addMeses(v1, k - 1), t: tk || null }); }
      const pv = par.reduce((a, x) => a + x.v / Math.pow(1 + i, Math.max(0, P.diffDias(x.venc, dc)) / 30), 0);
      grupos.push({ nome: g.t.nome || g.t.desc, cat: g.t.cat, sub: g.t.sub, N: g.N, dc, par, pv, conta: c.id });
    }
    const sched = (g, pv) => { let sd = pv, prev = g.dc; g.prod = r2(pv); g.par.forEach((x, j) => { let jr = sd * (Math.pow(1 + i, Math.max(0, P.diffDias(x.venc, prev)) / 30) - 1); if (j === g.par.length - 1) jr = x.v - sd; jr = Math.max(0, Math.min(x.v, jr)); x.j = r2(jr); x.p = r2(x.v - jr); sd -= x.p; prev = x.venc; }); };
    grupos.forEach(g => sched(g, g.pv));
    // ajuste pelo limite disponível digitado (o limite da loja desconta só o produto)
    let f = 1; const ref = c.limDisp;
    if (ref && ref.data && c.limite > 0 && grupos.length) {
      const est = grupos.reduce((a, g) => a + g.par.filter(x => x.venc > ref.data).reduce((b, x) => b + x.p, 0), 0);
      const outros = avulsos.filter(t => t.venc && t.venc > ref.data && !pagaT(t)).reduce((a, t) => a - t.valor, 0);
      const alvo = c.limite - ref.valor - outros;
      // a taxa estimada só erra uns poucos %: diferença maior quer dizer fatura ainda não importada, aí não ajusta
      if (est > 1 && alvo > 0 && Math.abs(alvo / est - 1) <= 0.06) { f = alvo / est; if (Math.abs(f - 1) > 0.001) for (const g of grupos) for (const x of g.par) { x.p = r2(Math.min(x.v, x.p * f)); x.j = r2(x.v - x.p); } }
      else if (est > 1) { f = NaN; out.dif = out.dif || {}; out.dif[c.id] = r2(alvo - est); }
    }
    let jurAb = 0, prodAb = 0; const jm = {}, pmF = {};
    for (const g of grupos) for (const x of g.par) {
      if (x.t) out.tx[x.t.id] = x.j;
      const aberto = x.t ? abertoT(x.t) : x.venc >= hoje;
      if (aberto) { jurAb += x.j; prodAb += x.p; const m = mkey(x.venc); jm[m] = (jm[m] || 0) + x.j; pmF[m] = (pmF[m] || 0) + x.v; }
    }
    out.contas[c.id] = { grupos, f, jurAb: r2(jurAb), prodAb: r2(prodAb), jm, ajustado: !!(ref && Math.abs(f - 1) > 0.001 && !isNaN(f)), naoBate: !!(ref && isNaN(f)) };
  }
  return JLC = out;
}
function partesGasto(t, g) {
  if (temPartes(t)) return t.partes.map(p => ({ cat: p.cat || '', sub: p.sub || '', v: +p.valor || 0 }));
  const pc = t.contrato && t.tipo === 'pagdivida' ? partesContr(t, g) : null; if (pc) return pc;
  const jl = t.parc && t.valor < 0 && t.tipo === 'despesa' ? jurosLojas().tx[t.id] || 0 : 0;
  if (jl > 0.004) return [{ cat: g.cat, sub: g.sub, v: r2(valorGasto(t) + jl) }, { cat: cn('div'), sub: 'Juros de empréstimo e parcelamento', v: -jl }];
  if (t.pixJuros > 0.004 && t.valor < 0) return [{ cat: g.cat, sub: g.sub, v: Math.round((valorGasto(t) + t.pixJuros) * 100) / 100 }, { cat: cn('div'), sub: JUROS_PIX, v: -t.pixJuros }];
  const vg = valorGasto(t); return reembAtivo(t) && vg > -0.004 ? [] : [{ cat: g.cat, sub: g.sub, v: vg }];
}
// ===================== Mercado Crédito =====================
// três modalidades: compra parcelada no Mercado Livre (o empréstimo paga a loja), dinheiro na conta e Dinheiro Extra (paga de uma vez em até 28 dias)
const MODOS_MC = { produto: 'Compra no Mercado Livre', dinheiro: 'Dinheiro na conta', extra: 'Dinheiro Extra' };
const SUB_JUROS_EMP = 'Juros de empréstimo e parcelamento';
const ehMPbanco = b => /MERCADO ?PAGO|MERCADO ?CREDITO|MERCADO ?LIVRE/.test(P.norm(b || ''));
const ehMC = c => !!(c && c.mc);
const r2 = v => Math.round(v * 100) / 100;
// dia útil para o Mercado Pago: Carnaval conta como dia útil (o PDF venceu em 8/fev/2027, segunda de Carnaval)
const utilMC = iso => { const w = new Date(iso + 'T12:00:00Z').getUTCDay(); if (w === 0 || w === 6) return false; return diaUtil(iso) || ((w === 1 || w === 2) && /-0[23]-/.test(iso)); };
const utilOuProx = iso => { let d = iso; for (let n = 0; n < 10 && !utilMC(d); n++) d = P.addDays(d, 1); return d; };
// vencimento da linha: dia fixo do mês (no fim de semana ou feriado, vai para o próximo dia útil)
// v69.5: vencimento da parcela k de uma compra a partir de outra (n0): no cartão por fatura usa o dia de vencimento do cartão (31 não vira 28)
const vencParcFutura = (c, v0, n0, k) => { if (c && c.venc && cobraDe(c) === 'fatura') { const b = addMeses(v0.slice(0, 8) + '01', k - n0), [y, m] = b.split('-').map(Number); return P.iso(y, m, Math.min(c.venc, new Date(y, m, 0).getDate())); } return addMeses(v0, k - n0); };
const vencLinha = (d0, dia, k) => { const b = addMeses(d0.slice(0, 8) + '01', k); const [y, m] = b.split('-').map(Number); return utilOuProx(P.iso(y, m, Math.min(dia, new Date(y, m, 0).getDate()))); };
// 1ª parcela: o primeiro vencimento com pelo menos 10 dias depois da compra
const primeiraLinha = (data, dia) => { for (let k = 0; k < 4; k++) { const v = vencLinha(data, dia, k); if (P.diffDias(v, data) >= 10) return v; } return vencLinha(data, dia, 2); };
// juros de cada parcela (n → R$). Do PDF quando tem; senão pela tabela Price a partir do valor pego. O IOF conta como juros.
function jurosParcelas(c) {
  const L = (c.parcelas || []).slice().sort((a, b) => a.n - b.n); if (!L.length) return null;
  const pv = +c.liberado || 0, tot = L.reduce((a, x) => a + x.valor, 0); const J = {};
  if (L.every(x => x.jp != null)) { L.forEach(x => J[x.n] = r2(Math.max(0, x.jp))); return J; } // juros de cada parcela exatamente como no PDF
  if (!(pv > 0) || tot <= pv + 0.009) return null;
  const pmt = tot / L.length, i = taxaMes(pv, pmt, L.length) / 100; let saldo = pv;
  L.forEach((x, k) => { let j = k === L.length - 1 ? x.valor - saldo : saldo * i; j = Math.max(0, Math.min(x.valor, j)); J[x.n] = r2(j); saldo -= x.valor - j; });
  return J;
}
// IOF dentro de cada parcela (n → R$): o PDF soma o IOF ao valor financiado; a parte da parcela que é IOF fica separada do produto
function iofParcelas(c) {
  const L = (c.parcelas || []).slice().sort((a, b) => a.n - b.n), pv = +c.liberado || 0; if (!L.length || !(pv > 0) || !L.every(x => x.jp != null)) return null;
  const pr = L.map(x => Math.max(0, x.valor - x.jp)), sp = pr.reduce((a, v) => a + v, 0), iof = r2(sp - pv); if (!(iof > 0.009)) return null;
  const I = {}; let acc = 0; L.forEach((x, i) => { const v = i === L.length - 1 ? r2(iof - acc) : r2(pr[i] * iof / sp); I[x.n] = v; acc = r2(acc + v); }); return I;
}
// categoria da parte "produto" (ou do empréstimo) de uma parcela
const catContr = c => c.modo === 'produto' && c.produto && c.produto.cat ? { cat: c.produto.cat, sub: c.produto.sub || '' } : { cat: cn('div'), sub: ehMC(c) ? 'Mercado Crédito' : c.nome || 'Empréstimo' };
// categorias de despesa (para o produto comprado no Mercado Livre): valor "cat|sub"
function opcoesDesp(sel) {
  const o = (v, t) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`;
  let h = o('', 'Escolha a categoria'); for (const c of S.cats.despesa) { h += o(c.nome + '|', c.nome); for (const x of c.subs || []) h += o(c.nome + '|' + x, '      ' + c.nome + ' › ' + x); }
  return h;
}
// select "cat|sub" (gasto) vira o botão com a tela de categorias (busca, mais usadas, grupos)
function campoCatDesp(sel, nome) {
  if (!sel || sel.dataset.ccd) return; sel.dataset.ccd = 1; sel.style.display = 'none';
  const px = document.createElement('select'); px.className = 'hide'; px.innerHTML = `<option value="${esc(sel.value ? 'despesa|' + sel.value : '')}" selected></option>`; sel.insertAdjacentElement('afterend', px);
  campoClass(px, { vazio: 'Escolher categoria', nome: nome || (() => ''), valor: () => -1 });
  px.addEventListener('change', () => { const [tp, c, sb] = px.value.split('|'); if (tp !== 'despesa' || !c) { toast('Escolha uma categoria de gasto'); return; }
    const v = c + '|' + (sb || ''); if (![...sel.options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); } sel.value = v; sel.dispatchEvent(new Event('change')); });
}
// dia do vencimento da linha: o das outras dívidas do Mercado Crédito da mesma pessoa
function diaLinhaDe(b) {
  const cm = S.contas.find(c => c.tipo === 'mc' && c.dono === b.dono), dp = cm && cm.venc; if (dp) return dp; // um dia só por pessoa (muda no app do Mercado Pago em "Alterar data")
  const C = (S.contratos || []).filter(k => ehMC(k) && k !== b && k.dono === b.dono && k.modo !== 'extra');
  const d = C.map(k => k.diaLinha).find(Boolean); if (d) return d;
  const n = {}; for (const k of C) for (const x of k.parcelas || []) if (x.venc) { const dd = +x.venc.slice(8); n[dd] = (n[dd] || 0) + 1; }
  const best = Object.entries(n).sort((a, z) => z[1] - a[1] || a[0] - z[0])[0]; return best ? +best[0] : 0;
}
// print do "Detalhe das parcelas" do Mercado Pago: quantidade, valor e 1º vencimento
function leDetalheParcelas(txt, ref) {
  const T = P.norm(txt || ''); if (!T) return null;
  const MS = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
  const datas = []; const re = /(\d{1,2})\s*(?:\/|DE)\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\.?(?:\s*(?:\/|DE)\s*(\d{4}))?/g; let m;
  while ((m = re.exec(T))) { const d = +m[1], mm = MS[m[2]]; if (d < 1 || d > 31) continue; let y = m[3] ? +m[3] : +ref.slice(0, 4); let iso = P.iso(y, mm, d); if (!m[3] && iso < ref) iso = P.iso(y + 1, mm, d); datas.push(iso); }
  const vals = [...T.matchAll(/R\$\s*([\d.]+,\d{2})/g)].map(x => P.money(x[1])).filter(v => v > 0);
  const de = [...T.matchAll(/\b(\d{1,2})\s*(?:DE|\/)\s*(\d{1,2})\b(?!\s*(?:\/|DE)?\s*(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ))/g)].map(x => [+x[1], +x[2]]).filter(([a, b]) => a >= 1 && b >= a && b <= 48);
  if (!datas.length && !vals.length) return null;
  const cnt = {}; for (const v of vals) cnt[v] = (cnt[v] || 0) + 1;
  const valor = vals.length ? +Object.entries(cnt).sort((a, z) => z[1] - a[1] || z[0] - a[0])[0][0] : 0;
  const qtd = de.length ? Math.max(...de.map(x => x[1])) : datas.length || 0;
  const venc = datas.filter(d => d >= ref).sort()[0] || datas.sort()[0] || '';
  return { qtd, valor, venc };
}
let PAGOS_MC = null;
function pagosMC() {
  const C = (S.contratos || []).filter(ehMC); let sig = C.length + '';
  for (const c of C) { sig += '|' + c.id + ':' + (c.upd || 0) + ':' + (c.liberado || 0); for (const x of c.parcelas || []) if (x.pagoTx) sig += ',' + x.n + x.pagoTx; }
  if (PAGOS_MC && PAGOS_MC.sig === sig) return PAGOS_MC.m;
  const m = new Map();
  for (const c of C) { const J = jurosParcelas(c) || {}, I = iofParcelas(c) || {}; for (const x of c.parcelas || []) if (x.pago && x.pagoTx) { if (!m.has(x.pagoTx)) m.set(x.pagoTx, []); m.get(x.pagoTx).push({ c, x, J: J[x.n] || 0, I: I[x.n] || 0 }); } }
  PAGOS_MC = { sig, m }; return m;
}
// pagamento de parcela(s) do Mercado Crédito: a parte do produto vai para a categoria do produto (ou Empréstimos), os juros para Juros e tarifas
function partesContr(t, g) {
  const Q = pagosMC().get(t.id); if (!Q || !Q.length) return null;
  const A = r2(-valorGasto(t)); if (!(A > 0)) return null;
  const outros = (S.contratos || []).some(k => !ehMC(k) && (k.parcelas || []).some(y => y.pagoTx === t.id));
  const por = new Map(); let jur = 0, iof = 0, soma = 0;
  for (const q of Q) { const cc = catContr(q.c), k = cc.cat + '\u0001' + cc.sub; por.set(k, Object.assign(por.get(k) || { cat: cc.cat, sub: cc.sub, a: 0 }, {})); por.get(k).a += q.x.valor - q.J - (q.I || 0); jur += q.J; iof += q.I || 0; soma += q.x.valor; }
  const P2 = [...por.values()]; let dif = r2(A - soma), atraso = 0, fora = 0;
  if (dif < 0) { const cut = Math.min(jur, -dif); jur -= cut; dif += cut; if (dif < 0) { const c2 = Math.min(iof, -dif); iof -= c2; dif += c2; } if (dif < 0) { const tp = P2.reduce((a, p) => a + p.a, 0) || 1; P2.forEach(p => p.a += dif * p.a / tp); } }
  else if (dif > 0) { if (outros) fora = dif; else atraso = dif; }
  const out = P2.map(p => ({ cat: p.cat, sub: p.sub, v: -r2(p.a) }));
  if (jur > 0.004) out.push({ cat: cn('div'), sub: SUB_JUROS_EMP, v: -r2(jur) });
  if (iof > 0.004) out.push({ cat: cn('div'), sub: 'IOF', v: -r2(iof) });
  if (atraso > 0.004) out.push({ cat: cn('div'), sub: 'Juros e multas', v: -r2(atraso) });
  if (fora > 0.004) out.push({ cat: g.cat, sub: g.sub, v: -r2(fora) });
  const res = r2(-A - out.reduce((a, p) => a + p.v, 0)); if (Math.abs(res) > 0.0001) { const mx = out.reduce((m, p) => Math.abs(p.v) > Math.abs(m.v) ? p : m, out[0]); mx.v = r2(mx.v + res); }
  return out.filter(p => Math.abs(p.v) > 0.0049);
}
const ehReceita = t => (t.tipo === 'receita' && !interno(t)) || (t.tipo === 'transf' && t.valor > 0 && transfFora(t));
// transferência que não é entre contas de vocês (Pix para outra pessoa/empresa, ou ainda sem a outra conta): conta como despesa/receita
function transfFora(t) {
  if (t.tipo !== 'transf' || !ehTransfConta(t) || (t.par && t.par !== 'fora')) return false;
  if (t.par !== 'fora') { const p = pistaPix(t), c = conta(t.conta) || {}; if (p.dono && !p.mei && (p.dono === c.dono || V.quem === 'all')) return false; }
  return true;
}
// desconto e cashback: dinheiro que deixou de sair, não é entrada
const ehJuros = t => t.tipo === 'despesa' && (t.sub === 'Juros' || (t.cat === cn('div') && /^(Juros|IOF)/.test(t.sub || '')));
const ehEconomia = t => (t.tipo === 'neutro' || t.tipo === 'receita') && t.cat === 'Descontos e cashback' && t.valor > 0;
function economiaMes(mk) {
  const I = []; let jur = 0;
  for (const t of live()) { if (mesDe(t) !== mk || !filtraQuem(t)) continue;
    if (ehEconomia(t)) I.push({ ic: /CASHBACK/.test(P.norm(t.desc || t.nome)) ? 'coins' : 'discount', nome: t.nome || t.desc, sub: (conta(t.conta) || {}).nome || '', v: t.valor, t });
    else if (t.desconto > 0.004) { const k = (t.contratos || [t.contrato]).map(id => (S.contratos.find(c => c.id === id) || {}).nome).filter(Boolean); I.push({ ic: 'building-bank', nome: t.quitacao ? 'Desconto por quitar antes' : 'Desconto por pagar adiantado', sub: (k.join(' + ') || t.nome || t.desc) + ' · ' + dshort(t.data), v: t.desconto, t }); }
    if (ehJuros(t)) jur -= t.valor; else if (typeof t.juros === 'number' && t.juros > 0) jur += t.juros; }
  for (const c of S.contratos || []) for (const x of c.parcelas || []) if (x.pago && x.jur > 0 && x.pagoEm && mkey(x.pagoEm) === mk && !S.tx.some(t => t.id === 'jr|' + x.pagoTx && !t.del)) jur += x.jur;
  const tot = I.reduce((a, x) => a + x.v, 0);
  return { I, tot: Math.round(tot * 100) / 100, jur: Math.round(jur * 100) / 100 };
}
function economiaSheet(mk) {
  const E = economiaMes(mk), nm = MES[+mk.slice(5) - 1].toLowerCase();
  sheet(`<div class="row between"><h2 style="margin:0">Economia de ${nm}</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x', 18)}</button></div>
    <p class="tiny" style="margin:4px 0 8px">Descontos e cashback não contam como entrada: é dinheiro que deixou de sair.</p>
    <div class="card" style="padding:4px 14px;margin:0">${E.I.map(x => `<div class="linha">${icBox(x.ic, x.ic === 'coins' ? '#B07F00' : '#3F8A14', 32)}<div class="mid"><div class="t" style="font-weight:500">${esc(x.nome)}</div><div class="s">${esc(x.sub)}</div></div><b class="small" style="color:var(--grn)">${esc(brl(x.v))}</b></div>`).join('') || '<div class="linha small muted">Nenhum desconto neste mês.</div>'}
      ${E.jur > 0.009 ? `<div class="linha">${icBox('alert-triangle', '#D6404A', 32)}<div class="mid"><div class="t" style="font-weight:500">Juros pagos</div><div class="s">Atrasos e créditos</div></div><b class="small" style="color:var(--red)">− ${esc(brl(E.jur))}</b></div>` : ''}
      <div class="row between" style="border-top:1px solid var(--line);padding:10px 0"><b>Saldo de economia</b><b style="color:${E.tot - E.jur >= 0 ? 'var(--grn)' : 'var(--red)'}">${E.tot - E.jur < 0 ? '− ' : ''}${esc(brl(Math.abs(E.tot - E.jur)))}</b></div></div>`);
}
document.addEventListener('click', e => { if (e.target.closest('[data-eco]')) economiaSheet(V.mes); });
// v68.3: gasto de cartão conta no mês em que o dinheiro saiu (data do pagamento ligado); sem pagamento ligado fica no mês da fatura
const mesGasto = t => (t.pagoEm && t.pagoPor && ehCart(conta(t.conta)) && t.valor < 0 ? t.pagoEm : (ehCart(conta(t.conta)) && t.venc ? t.venc : t.data)).slice(0, 7);
function totaisMes(mk) {
  let ent = 0, desp = 0, entDiv = 0, pagDiv = 0; const porCat = {}, porSub = {}, porRec = {};
  for (const t of live()) {
    if (!filtraQuem(t) || mesGasto(t) !== mk) continue;
    if (t.tipo === 'receita') { if (interno(t) || ehEconomia(t)) continue; ent += t.valor; const k = t.cat || ''; porRec[k] = (porRec[k] || 0) + t.valor; continue; }
    if (t.tipo === 'transf' && t.valor > 0 && transfFora(t)) { ent += t.valor; porRec['Transferências recebidas'] = (porRec['Transferências recebidas'] || 0) + t.valor; continue; }
    if (t.tipo === 'entdivida') { if (t.valor <= 0) continue; entDiv += t.valor; ent += t.valor; porRec['Empréstimos recebidos'] = (porRec['Empréstimos recebidos'] || 0) + t.valor; continue; }
    if (t.tipo === 'pagdivida' && t.valor < 0 && !ehCart(conta(t.conta))) pagDiv -= t.valor;
    const g = gasto(t); if (!g) continue;
    for (const p of partesGasto(t, g)) { desp -= p.v; porCat[p.cat] = (porCat[p.cat] || 0) - p.v; const ss = (porSub[p.cat] = porSub[p.cat] || {}); ss[p.sub] = (ss[p.sub] || 0) - p.v; }
  }
  return { ent, desp, entDiv, pagDiv, saldo: ent - desp, porCat, porSub, porRec };
}

