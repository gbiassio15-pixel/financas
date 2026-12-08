(window.GEMA_PARTES = window.GEMA_PARTES || {}).leitores = VERSAO;
// ===== Leitores de arquivos (OFX, CSV, PDF) e classificação =====
const P = {};

P.norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

P.money = function (raw) {
  if (raw == null) return NaN;
  let s = String(raw).trim();
  let neg = /^-|^\(|-\s*R\$|R\$\s*-|\s-$|\bD$/i.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return NaN;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc > -1 && ld > -1) {
    if (lc > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  } else if (lc > -1) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (ld > -1) {
    const parts = s.split('.');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3 && parts.length === 2 && /^\d{1,3}$/.test(parts[0]) && false)) s = s.replace(/\./g, '');
  }
  const v = parseFloat(s);
  return isNaN(v) ? NaN : (neg ? -v : v);
};

const MESES = { JAN: 1, FEV: 2, FEB: 2, MAR: 3, ABR: 4, APR: 4, MAI: 5, MAY: 5, JUN: 6, JUL: 7, AGO: 8, AUG: 8, SET: 9, SEP: 9, OUT: 10, OCT: 10, NOV: 11, DEZ: 12, DEC: 12 };
P.pad = n => String(n).padStart(2, '0');
P.iso = (y, m, d) => `${y}-${P.pad(m)}-${P.pad(d)}`;
P.dataOk = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return false; const y = +m[1], mo = +m[2], d = +m[3]; return y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate(); };
P.date = function (raw, refYear) { const r = P._date(raw, refYear); return r && P.dataOk(r) ? r : null; };
P._date = function (raw, refYear) {
  const s = String(raw || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return P.iso(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})/))) return P.iso(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) {
    let y = +m[3]; if (y < 100) y += 2000; return P.iso(y, +m[2], +m[1]);
  }
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})$/)) && refYear) return P.iso(refYear, +m[2], +m[1]);
  if ((m = P.norm(s).match(/^(\d{1,2})\s*(?:DE\s*)?([A-Z]{3})/)) && MESES[m[2]] && refYear) return P.iso(refYear, MESES[m[2]], +m[1]);
  return null;
};
P.addDays = function (iso, n) {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n);
  return P.iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
};

// --- descrição limpa (nome do estabelecimento / pessoa)
P.clean = function (desc) {
  let s = String(desc || '').replace(/\s+/g, ' ').trim();
  let meio = '';
  const pref = [
    [/^Transfer[êe]ncia enviada pelo Pix - /i, 'Pix enviado'],
    [/^Transfer[êe]ncia recebida pelo Pix - /i, 'Pix recebido'],
    [/^Transfer[êe]ncia recebida - /i, 'Pix recebido'],
    [/^Transfer[êe]ncia enviada - /i, 'Pix enviado'],
    [/^Estorno - Transfer[êe]ncia enviada pelo Pix - /i, 'Estorno'],
    [/^Estorno - /i, 'Estorno'],
    [/^Pix no Cr[ée]dito - /i, 'Pix no crédito'],
    [/^Compra no d[ée]bito - /i, 'Débito'],
    [/^Compra no cr[ée]dito - /i, 'Crédito'],
    [/^PAGAMENTO PIX - /i, 'Pix enviado'],
    [/^RECEBIMENTO PIX - /i, 'Pix recebido'],
    [/^CARTAO DEBITO - /i, 'Débito'],
    [/^Pix enviado:? - /i, 'Pix enviado'],
    [/^Pix recebido:? - /i, 'Pix recebido'],
    [/^Pix enviado /i, 'Pix enviado'],
    [/^Pix recebido /i, 'Pix recebido'],
    [/^Pagamento com Pix /i, 'Pix enviado'],
    [/^Pagamento efetuado - /i, 'Pagamento'],
    [/^Pagamento de boleto efetuado - /i, 'Boleto'],
    [/^PIX ENVIADO\s*-?\s*/i, 'Pix enviado'],
    [/^PIX RECEBIDO\s*-?\s*/i, 'Pix recebido'],
  ];
  for (const [re, t] of pref) if (re.test(s)) { s = s.replace(re, ''); meio = t; break; }
  s = s.replace(/^\d{8,14}\s+/, '');             // CPF/CNPJ no início (Sicredi, Inter)
  s = s.replace(/^\d{2}\.\d{3}\.\d{3}\s+/, '');   // CNPJ de MEI no nome
  s = s.replace(/\s+\d{11,14}$/, '');           // CPF/CNPJ no fim (Mercado Pago)
  s = s.split(/ - (?:•|\*|\d{2}\.\d{3}\.\d{3}\/|\d{3}\.\d{3}\.\d{3}-)/)[0];
  s = s.replace(/ - BR$/i, '').replace(/\s*-\s*$/, '').trim();
  // parcela no fim do nome: "MIDWAY - 3/4", "LOJA 03/10", "Parcela 2/5"
  let parc = '';
  const mp = s.match(/\s*(?:-\s*)?(?:PARCELA\s*)?(\d{1,2})\s*\/\s*(\d{1,2})$/i);
  if (mp && +mp[1] >= 1 && +mp[1] <= +mp[2] && +mp[2] > 1 && s.length > mp[0].length) { parc = +mp[1] + '/' + +mp[2]; s = s.slice(0, s.length - mp[0].length).replace(/\s*-\s*$/, '').trim(); }
  return { nome: s || String(desc || '').trim(), meio, parc };
};

// ===================== OFX =====================
P.parseOFX = function (text) {
  const tag = (blk, t) => { const m = blk.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
  const org = tag(text, 'ORG'), bankid = tag(text, 'BANKID');
  const isCard = /<CREDITCARDMSGSRSV1>|<CCACCTFROM>/i.test(text);
  const acct = tag(text, 'ACCTID');
  const rows = [];
  const re = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi;
  let m;
  while ((m = re.exec(text))) {
    const b = m[1];
    const valor = parseFloat(tag(b, 'TRNAMT').replace(',', '.'));
    const memo = tag(b, 'MEMO') || tag(b, 'NAME');
    const name = tag(b, 'NAME');
    let desc = memo && name && !memo.includes(name) ? name + ' - ' + memo : memo;
    // Inter: MEMO = 'Pix enviado: "Cp :1954-6924 Fulano"', NAME = 'Fulano' -> "Pix enviado - Fulano"
    const mi = memo.match(/^(Pix enviado|Pix recebido|Transfer[êe]ncia recebida|Transfer[êe]ncia enviada|Pagamento efetuado|Pagamento de boleto|Compra no d[ée]bito)[^:]*:/i);
    if (mi && name) desc = mi[1] + ' - ' + name;
    rows.push({ data: P.date(tag(b, 'DTPOSTED')), valor, desc, fitid: tag(b, 'FITID') });
  }
  const bal = tag(text, 'BALAMT'), balData = P.date(tag(text, 'DTASOF'));
  let banco = org || bankid;
  if (/NU PAGAMENTOS|^0?260$/i.test(banco) || bankid === '0260') banco = 'Nubank';
  else if (/SICREDI|^748$/i.test(banco) || bankid === '748' || bankid === '0748') banco = 'Sicredi';
  else if (/INTER|^077$/i.test(banco) || bankid === '077' || bankid === '0077') banco = 'Inter';
  else if (/MERCADO ?PAGO|^323$/i.test(banco) || bankid === '0323') banco = 'Mercado Pago';
  const br = tag(text, 'BRANCHID'), inicio = P.date(tag(text, 'DTSTART'));
  return { formato: 'OFX', banco, tipo: isCard ? 'cartao' : 'conta', acctKey: (banco || '') + ':' + acct, ag: !isCard && br ? br : '', cc: !isCard && acct ? acct : '', inicio, saldo: bal ? parseFloat(bal.replace(',', '.')) : null, saldoData: balData, rows };
};

// ===================== CSV =====================
P.splitCSV = function (text) {
  text = text.replace(/^﻿/, '');
  const lines = text.split(/\r?\n/);
  const sample = lines.slice(0, 15).join('\n');
  const sc = (sample.match(/;/g) || []).length, cc = (sample.match(/,/g) || []).length, tc = (sample.match(/\t/g) || []).length;
  const d = tc > sc && tc > cc ? '\t' : (sc >= cc * 0.5 && sc > 0 ? ';' : ',');
  const out = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === d) { cells.push(cur.trim()); cur = ''; } else cur += ch;
    }
    cells.push(cur.trim()); out.push(cells);
  }
  return out;
};

P.csvGuess = function (rows) {
  // procura a linha de cabeçalho e as colunas de data, descrição e valor
  for (let h = 0; h < Math.min(rows.length, 25); h++) {
    const H = rows[h].map(P.norm);
    const fi = re => H.findIndex(c => re.test(c));
    let data = fi(/^(DATA|DATE|DT)( |$|_)|^DATA LANCAMENTO|^RELEASE_DATE|^DATA DA COMPRA|^DATA DE LANCAMENTO/);
    let valor = fi(/^(VALOR|AMOUNT|TRANSACTION_NET_AMOUNT|VALOR \(R\$\)|VALOR EM R\$|VALOR R\$)$/);
    if (valor < 0) valor = fi(/VALOR|AMOUNT/);
    let desc = fi(/^(DESCRICAO|DESCRIPTION|TITLE|HISTORICO|TRANSACTION_TYPE|ESTABELECIMENTO|LANCAMENTO|MOVIMENTACAO)$/);
    if (desc < 0) desc = fi(/DESCRI|HISTOR|TITLE|ESTABELEC/);
    const id = fi(/^(IDENTIFICADOR|ID|REFERENCE_ID|ID DA OPERACAO|CODIGO)$/);
    const hist = fi(/^HISTORICO$/);
    let saldo = fi(/^(SALDO|SALDO \(R\$\)|SALDO EM R\$|SALDO R\$|SALDO DO DIA|BALANCE|PARTIAL_BALANCE)$/);
    if (saldo < 0) saldo = fi(/SALDO|BALANCE/);
    if (saldo === valor) saldo = -1;
    // entrada e saída em colunas separadas; coluna C/D com o sentido
    let ent = -1, sai = -1;
    if (valor < 0) { ent = fi(/^(ENTRADAS?|CREDITOS?|VALOR (DE )?CREDITO|CREDITO \(R\$\)|RECEBIDO)$/); sai = fi(/^(SAIDAS?|DEBITOS?|VALOR (DE )?DEBITO|DEBITO \(R\$\)|PAGO)$/); if (ent < 0 || sai < 0) ent = sai = -1; }
    const dc = fi(/^(D\/C|C\/D|DC|CD|NATUREZA|SINAL|DEBITO\/CREDITO|CREDITO\/DEBITO|TIPO)$/);
    if (data > -1 && (valor > -1 || ent > -1) && desc > -1) return { header: h, data, valor, desc, id, saldo, hist: hist !== desc ? hist : -1, ent, sai, dc, cols: rows[h] };
  }
  return null;
};

P.sigCSV = cols => (cols || []).map(c => P.norm(c || '')).join('|');
P.parseCSV = function (text, map) {
  const rows = P.splitCSV(text);
  // colunas que vocês já escolheram antes para um arquivo com este cabeçalho
  const salvo = !map && Object.values(P.leitores || {}).find(x => x && x.csv && rows[x.csv.header] && P.sigCSV(rows[x.csv.header]) === x.sig);
  const g = map || (salvo && salvo.csv) || P.csvGuess(rows);
  const H = g ? rows[g.header].map(P.norm).join('|') : '';
  let banco = '', tipo = 'conta', inv = false;
  if (/IDENTIFICADOR/.test(H) && /CODTRANSACAO/.test(H)) banco = 'Sicredi';
  else if (/^DATA\|VALOR\|IDENTIFICADOR\|DESCRICAO/.test(H)) banco = 'Nubank';
  else if (/^DATE\|TITLE\|AMOUNT/.test(H)) { banco = 'Nubank'; tipo = 'cartao'; inv = true; }
  else if (/RELEASE_DATE/.test(H)) banco = 'Mercado Pago';
  else if (/DATA LANCAMENTO/.test(H) && /HISTORICO/.test(H)) banco = 'Inter';
  else if (/MOVIMENTACAO/.test(H) && /MEIO DE PAGAMENTO/.test(H)) { banco = 'Flash'; tipo = 'beneficio'; }
  if (!g) return { formato: 'CSV', banco, tipo, rows: [], needMap: true, preview: rows.slice(0, 8) };
  const out = [];
  const seen = {};
  const saldos = []; // [data, saldo, ordem]
  for (let i = g.header + 1; i < rows.length; i++) {
    const r = rows[i];
    const data = P.date(r[g.data]);
    let valor = g.valor > -1 ? P.money(r[g.valor]) : NaN;
    if (isNaN(valor) && g.ent > -1 && g.sai > -1) { const e = Math.abs(P.money(r[g.ent] || '') || 0), sa = Math.abs(P.money(r[g.sai] || '') || 0); if (e || sa) valor = Math.round((e - sa) * 100) / 100; }
    if (g.dc > -1 && !isNaN(valor)) { const x = P.norm(r[g.dc] || ''); if (/^(D|DEBITO)$/.test(x)) valor = -Math.abs(valor); else if (/^(C|CREDITO)$/.test(x)) valor = Math.abs(valor); }
    if (!data || isNaN(valor)) continue;
    if (g.saldo > -1 && r[g.saldo] !== undefined && r[g.saldo] !== '') { const sv = P.money(r[g.saldo]); if (!isNaN(sv)) saldos.push([data, sv, i]); }
    if (inv || (map && map.inverter)) valor = -valor;
    let desc = r[g.desc] || '';
    if (g.hist > -1 && r[g.hist] && !desc.includes(r[g.hist])) desc = r[g.hist] + ' - ' + desc;
    let fitid = g.id > -1 ? r[g.id] : '';
    if (!fitid && banco === 'Flash') { const hi = rows[g.header].map(P.norm).indexOf('HORA'); if (hi > -1 && r[hi]) fitid = 'fl:' + data + 'T' + r[hi] + '|' + Math.round(valor * 100); }
    if (!fitid) { const k = data + '|' + valor + '|' + P.norm(desc); seen[k] = (seen[k] || 0) + 1; fitid = 'h:' + k + '|' + seen[k]; }
    out.push({ data, valor, desc, fitid });
  }
  let saldo = null, saldoData = null;
  if (saldos.length) {
    // o saldo mais recente: se o arquivo está do mais novo para o mais velho, é o primeiro do último dia
    const desc = saldos.length > 1 && saldos[0][0] > saldos[saldos.length - 1][0];
    const ult = saldos.reduce((m, s) => s[0] > m ? s[0] : m, '');
    const doDia = saldos.filter(s => s[0] === ult);
    const s = desc ? doDia[0] : doDia[doDia.length - 1]; saldo = s[1]; saldoData = s[0];
  } else {
    // Mercado Pago: linha FINAL_BALANCE no topo
    for (let i = 0; i < Math.min(rows.length - 1, 6); i++) { const k = rows[i].map(P.norm).indexOf('FINAL_BALANCE'); if (k > -1) { const sv = P.money(rows[i + 1][k]); if (!isNaN(sv)) { saldo = sv; saldoData = out.reduce((m, r) => r.data > m ? r.data : m, '') || null; } break; } }
  }
  return { formato: 'CSV', banco, tipo, rows: out, map: g, header: rows[g.header], saldo, saldoData };
};

// ===================== PDF =====================
// lines: [{y, text}] já montadas com espaços entre colunas (3+ espaços = coluna)
// Mercado Crédito: modalidade a partir do "Tipo da operação" do PDF
function modoDoTipoOp(t) { const n = P.norm(t || ''); return /DINHEIRO EXTRA/.test(n) ? 'extra' : /LINHA DE CREDITO|COMPRA|PARCELAD/.test(n) ? 'produto' : 'dinheiro'; }
P.parsePDF = function (lines, refYear) {
  // v69.7: extrato com a descrição quebrada em duas linhas (ex.: Sicredi): a data e o valor ficam numa linha do meio, sem texto.
  // Junta a linha de cima (e a continuação de baixo) à linha da data, para o lançamento não se perder.
  const ehData = t => /^\s*\d{2}\/\d{2}(?:\/\d{2,4})?\s/.test(t);
  const soDataValor = t => /^\s*\d{2}\/\d{2}\/\d{4}\s+[+\-−–]?\s*R\$\s*[\d.]+,\d{2}\s*$/.test(t);
  const naoTexto = t => /^\s*(SALDO|FIM DESSE|CHEQUE ESPECIAL|CENTRAL DE|LAN[CÇ]AMENTOS|MOVIMENTA)/i.test(t);
  const all = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].text, ant = all[all.length - 1];
    if (soDataValor(t) && ant !== undefined && !ehData(ant) && !naoTexto(ant) && !/R\$\s*[\d.]+,\d{2}/.test(ant) && ant.trim().length > 2) {
      let desc = all.pop(), j = i + 1;
      while (j < lines.length && j <= i + 2 && !ehData(lines[j].text) && !naoTexto(lines[j].text) && !/R\$\s*[\d.]+,\d{2}/.test(lines[j].text) && Math.abs(lines[j].y - lines[i].y) < 12) { desc += ' ' + lines[j].text.trim(); j++; }
      const m = t.match(/^(\s*\d{2}\/\d{2}\/\d{4})\s+(.*)$/);
      all.push(m[1] + '   ' + desc.trim() + '   ' + m[2]); i = j - 1;
    } else all.push(t);
  }
  const T = P.norm(all.join('\n'));
  const MONEY = /-?\s*R?\$?\s*-?\d{1,3}(?:\.\d{3})*,\d{2}/g;

  // --- Contrato de crédito (Mercado Pago "Documento Descritivo de Crédito" / Nubank "Contrato de Empréstimo")
  const MESN = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
  const dataExt = s => { const m = P.norm(s).match(/(\d{1,2})\s*(?:\/|DE)\s*([A-Z]{3})[A-Z]*\s*(?:\/|DE)\s*(\d{4})/); return m && MESN[m[2]] ? P.iso(+m[3], MESN[m[2]], +m[1]) : null; };
  const achaV = re => { const l = all.find(t => re.test(P.norm(t))); if (!l) return null; const v = P.norm(l).replace(/^.*?(?=R\$)/, '').match(/R\$\s*([\d.]+(?:,\d{2})?)/); return v ? P.money(v[1]) : null; };
  if (/DOCUMENTO DESCRITIVO DE CREDITO/.test(T)) {
    const parc = [];
    for (const t of all) {
      const m = t.match(/^\s*(\d{1,2})\s+(\d{1,2}\/[a-zç]{3}\/\d{4})\s+(\S+)\s+([\d.]+)\s+(?:([\d.]+)\s+([\d.]+)\s)?.*?(Paga|Programada|Atrasada|Vencida|Em aberto)/i);
      if (m) { const x = { n: +m[1], venc: dataExt(m[2]), valor: +m[4], pago: /PAGA/i.test(m[7]), pagoEm: dataExt(m[3]) || undefined }; if (m[6] && Math.abs(+m[5] + +m[6] - x.valor) < 0.05) x.jp = +m[6]; parc.push(x); }
    }
    const L = n => (all.find(t => P.norm(t).includes(n)) || '');
    const num = (L('CONTRATO #').match(/#\s*(\d+)/) || [])[1] || '';
    const tipoOp = (L('TIPO DA OPERACAO').split(':')[1] || '').trim();
    const cliente = ((L('CLIENTE:').match(/Cliente:\s*(.*?)(\s{2,}|$)/i) || [])[1] || '').trim();
    const jur = (P.norm(L('TAXA DE JUROS AO MES')).match(/AO MES\s+([\d,]+)%/) || [])[1];
    return { formato: 'PDF', banco: 'Mercado Pago', tipo: 'contrato', rows: [], contrato: {
      numero: num, banco: 'Mercado Pago', credor: 'Mercado Pago', nome: (tipoOp || 'Empréstimo') + ' Mercado Pago', cliente,
      contratado: dataExt(L('DATA DE CONTRATACAO')), liberado: achaV(/VALOR DO CREDITO CONCEDIDO/), totalPagar: achaV(/VALOR TOTAL A PAGAR/),
      juros: jur ? P.money(jur) : null, iof: achaV(/^\s*IOF\b/), financiado: achaV(/VALOR TOTAL FINANCIADO/),
      mc: true, modo: modoDoTipoOp(tipoOp), parcelas: parc } };
  }
  if (/CONTRATO DE EMPRESTIMO PESSOAL|QUADRO RESUMO/.test(T) && /NUBANK|NU FINANCEIRA|NU PAGAMENTOS/.test(T) && /VENCIMENTO DAS/.test(T)) {
    const parc = [];
    for (const t of all) { const m = t.match(/(\d{1,2})ª\s*-\s*(\d{2}\/\d{2}\/\d{4})(?:\s*\((\d{2}\/\d{2}\/\d{4})\))?\s*-\s*R\$\s*([\d.]+,\d{2})/); if (m) parc.push({ n: +m[1], venc: P.date(m[3] || m[2]), valor: P.money(m[4]), pago: false }); }
    const L = n => (all.find(t => P.norm(t).includes(n)) || '');
    const jur = (P.norm(L('JUROS MENSAL')).match(/([\d,]+)%/) || [])[1];
    const cliente = (L('NOME').replace(/^\s*Nome\s+/i, '') || '').trim();
    return { formato: 'PDF', banco: 'Nubank', tipo: 'contrato', rows: [], contrato: {
      numero: (L('NUMERO DO CONTRATO').match(/(\d{6,})/) || [])[1] || '', banco: 'Nubank', credor: 'Nubank', nome: 'Empréstimo Nubank', cliente,
      contratado: P.date((L('DATA E HORA DE').match(/(\d{2}\/\d{2}\/\d{4})/) || [])[1]), liberado: achaV(/VALOR LIBERADO AO/), totalPagar: achaV(/^TOTAL A PAGAR/),
      juros: jur ? P.money(jur) : null, parcelas: parc.sort((a, b) => a.n - b.n) } };
  }

  // --- Fatura do cartão Riachuelo (Midway)
  if (/MIDWAY|RIACHUELO|RCHLO/.test(T) && /HISTORICO DE DESPESAS/.test(T)) {
    const iv = all.findIndex(t => /^\s*VENCIMENTO\b/.test(P.norm(t)));
    const vencR = iv > -1 ? P.date((all.slice(iv + 1, iv + 4).join(' ').match(/(\d{2}\/\d{2}\/\d{4})/) || [])[1]) : null;
    const rows = [], seen = {};
    for (const t of all) {
      const m = t.match(/^\s*(\d{2}\/\d{2}\/\d{2,4})\s+(\d{3})\s+(.+?)\s{2,}(.*?)([+-])\s*([\d.]+,\d{2})\s*$/);
      if (!m) continue;
      const data = P.date(m[1]); if (!data) continue;
      let desc = m[3].trim(); const meio = m[4];
      const pm = meio.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/); if (pm && +pm[2] > 1) desc += ' ' + +pm[1] + '/' + +pm[2];
      const valor = (m[5] === '+' ? -1 : 1) * P.money(m[6]);
      const k = data + '|' + valor + '|' + P.norm(desc); seen[k] = (seen[k] || 0) + 1;
      rows.push({ data, valor, desc, fitid: 'ri:' + k + '|' + seen[k], venc: vencR || undefined });
    }
    return { formato: 'PDF', banco: 'Riachuelo', tipo: 'loja', venc: vencR, rows };
  }

  // --- BônusCred: compras com vencimento individual (30 dias após a compra)
  if (/BONUSCRED|BONUS ?CRED/.test(T) || (/DOCUMENTO/.test(T) && /VENCIMENTO/.test(T) && /A VENCER|VENCIDO|PAGO/.test(T))) {
    const rows = [];
    for (const t of all) {
      const m = t.match(/^\s*(\S+)\s{2,}(.+?)\s{2,}(\d{2}\/\d{2}\/\d{4})\s{2,}(.*?)\s{2,}(-?[\d.]+,\d{2})\s*$/);
      if (!m) continue;
      const venc = P.date(m[3]);
      rows.push({ data: P.addDays(venc, -30), venc, valor: -Math.abs(P.money(m[5])), desc: m[2].trim(), fitid: 'bc:' + m[1], obs: m[4].trim(), aberto: true });
    }
    // "Extrato do cliente" da central: DOCUMENTO+FORNECEDOR, vencimento com ano de 2 dígitos e valor; * = parcela já paga, # = recebida aguardando liberação, ! = ligada a boleto
    if (!rows.length) for (const t of all) {
      const m = t.match(/^\s*(\d{3,}-\d+)\s*(\D.*?)\s+(\d{2}\/\d{2}\/\d{2})\s+([\d.]+,\d{2})\s*([*#!]?)\s*$/);
      if (!m) continue;
      const venc = P.date(m[3].slice(0, 6) + '20' + m[3].slice(6)), r = { data: P.addDays(venc, -30), venc, valor: -Math.abs(P.money(m[4])), desc: m[2].trim(), fitid: 'bc:' + m[1] };
      if (m[5] === '*' || m[5] === '#') r.pago = true; else r.aberto = true;
      rows.push(r);
    }
    return { formato: 'PDF', banco: 'BônusCred', tipo: 'loja', prazo: 30, rows };
  }

  // --- Mercado Pago: extrato de conta (descrição pode quebrar em 2 linhas)
  if (/MERCADO PAGO/.test(T) && /DETALHE DOS MOVIMENTOS/.test(T)) {
    const start = all.findIndex(t => /DETALHE DOS MOVIMENTOS/i.test(P.norm(t)));
    let end = all.findIndex((t, i) => i > start && /DATA DE GERACAO|VOCE TEM ALGUMA DUVIDA/.test(P.norm(t)));
    if (end < 0) end = all.length;
    let pg = 0; const sec = [];
    for (const l of lines.slice(start + 1, end)) { const N = P.norm(l.text).trim();
      if (/^\d+\s*\/\s*\d+$/.test(N)) { pg++; continue; }
      if (/^DATA\s*(DATA)?\s*DESCRI|ID DA OPERACAO|DESCRICAO\s*DESCRICAO/.test(N)) continue;
      sec.push(Object.assign({}, l, { pg })); }
    const anchors = [];
    sec.forEach((l, i) => { if (/^\s*\d{2}-\d{2}-\d{4}/.test(l.text)) anchors.push(i); });
    const rows = anchors.map(i => {
      const l = sec[i];
      const m = l.text.match(/^\s*(\d{2}-\d{2}-\d{4})\s*(.*?)\s{2,}(\d{6,})\s+(R\$\s*-?[\d.]+,\d{2})/) || l.text.match(/^\s*(\d{2}-\d{2}-\d{4})\s*(.*?)\s*(\d{6,})\s+(R\$\s*-?[\d.]+,\d{2})/);
      if (!m) return null;
      const after = l.text.slice(l.text.indexOf(m[4]) + m[4].length).match(/R\$\s*-?[\d.]+,\d{2}/);
      return { y: l.y, data: P.date(m[1]), desc: m[2].trim(), fitid: 'mp:' + m[3], valor: P.money(m[4]), _saldo: after ? P.money(after[0]) : null };
    }).filter(Boolean);
    rows.forEach((r, k) => { r.pg = sec[anchors[k]].pg; });
    sec.forEach((l, i) => {
      if (anchors.includes(i) || !l.text.trim()) return;
      let best = null, bd = 1e9;
      for (const r of rows) { if (r.pg !== l.pg) continue; const d = Math.abs(r.y - l.y); if (d < bd) { bd = d; best = r; } }
      if (best && bd < 16) (best.extra = best.extra || []).push({ y: l.y, t: l.text.trim() });
      else { const prox = rows.find(r => r.pg === l.pg + 1); const ult = !rows.some(r => r.pg === l.pg && r.y > l.y); if (ult && prox) (prox.extra = prox.extra || []).push({ y: -1, t: l.text.trim() }); }
    });
    for (const r of rows) {
      const parts = [{ y: r.y, t: r.desc }].concat(r.extra || []).filter(p => p.t).sort((a, b) => a.y - b.y);
      r.desc = parts.map(p => p.t).join(' ').replace(/\s+/g, ' ').trim();
      delete r.extra; delete r.y; delete r.pg;
    }
    let saldo = null, saldoData = null;
    const sf = all.map(P.norm).find(t => /SALDO FINAL/.test(t));
    const per = all.map(P.norm).map(t => t.match(/PERIODO:? DE (\d{2})[\/-](\d{2})[\/-](\d{4}) A[LO]? (\d{2})[\/-](\d{2})[\/-](\d{4})/)).find(Boolean);
    const ultData = per ? P.iso(+per[6], +per[5], +per[4]) : rows.reduce((m, r) => r.data > m ? r.data : m, '') || null;
    const inicio = per ? P.iso(+per[3], +per[2], +per[1]) : null;
    if (sf && sf.match(MONEY)) { saldo = P.money(sf.match(MONEY).pop()); saldoData = ultData; }
    else { const comSaldo = rows.filter(r => r._saldo != null && !isNaN(r._saldo)); if (comSaldo.length) { const u = comSaldo.reduce((m, r) => r.data >= m.data ? r : m); saldo = u._saldo; saldoData = u.data; } }
    rows.forEach(r => delete r._saldo);
    return { formato: 'PDF', banco: 'Mercado Pago', tipo: 'conta', rows, saldo, saldoData, inicio };
  }

  // --- Fatura de cartão com datas "05 OUT" (Nubank e outras)
  const venc = (T.match(/VENCIMENTO[^0-9]{0,40}(\d{2}[\/ ](?:\d{2}|[A-Z]{3})[\/ ]?\d{0,4})/) || [])[1];
  let vencISO = venc ? P.date(venc.replace(/ /g, '/'), refYear) : null;
  if (!vencISO && venc) { const mm = P.norm(venc).match(/(\d{2}) ([A-Z]{3}) ?(\d{4})?/); if (mm && MESES[mm[2]]) vencISO = P.iso(+(mm[3] || refYear), MESES[mm[2]], +mm[1]); }
  const yRef = vencISO ? +vencISO.slice(0, 4) : refYear;
  const mRef = vencISO ? +vencISO.slice(5, 7) : 12;
  const rows = [];
  const seen = {};
  let ultSaldo = null, primSaldo = null;
  let futuro = false, saldoIni = null, fimPer = null, iniPer = null;
  for (const t of all) {
    const N = P.norm(t);
    let m, data = null, rest = '';
    // Sicredi e afins: pula "Lançamentos futuros"; lê "Saldo anterior" e o fim do período
    if (/LANCAMENTOS FUTUROS/.test(N)) { futuro = true; continue; }
    if ((m = N.match(/MOVIMENTACOES DE (\d{2}\/\d{2}\/\d{4}) A (\d{2}\/\d{2}\/\d{4})/))) { futuro = false; iniPer = P.date(m[1], refYear); fimPer = P.date(m[2], refYear); continue; }
    if (futuro) continue;
    if (/^\s*SALDO ANTERIOR\b/.test(N) && t.match(MONEY)) { saldoIni = P.money(t.match(MONEY).pop()); continue; }
    if ((m = N.match(/^\s*(\d{2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\b\s*(.*)$/))) {
      const mo = MESES[m[2]]; const y = mo > mRef ? yRef - 1 : yRef;
      data = P.iso(y, mo, +m[1]); rest = t.replace(/^\s*\d{2}\s+\S{3}\s*/, '');
    } else if ((m = t.match(/^\s*(\d{2}[\/\-]\d{2}(?:[\/\-]\d{2,4})?)\s+(.*)$/))) {
      data = P.date(m[1], yRef); rest = m[2];
      if (data && !/\d{4}$|\d{2}$/.test(m[1].slice(-4)) ) data = data;
      if (data && m[1].length <= 5) { const mo = +data.slice(5, 7); if (mo > mRef) data = P.iso(yRef - 1, mo, +data.slice(8, 10)); }
    }
    if (!data) continue;
    const vals = rest.match(MONEY);
    if (!vals) continue;
    const temSaldo = vals.length > 1 && /SALDO/.test(T);
    const vtxt = vals[temSaldo ? vals.length - 2 : vals.length - 1];
    if (temSaldo) ultSaldo = { data, v: P.money(vals[vals.length - 1]), ordem: rows.length };
    let valor = P.money(vtxt);
    let desc = rest.slice(0, rest.indexOf(vals[0])).replace(/•+\s*\d{4}/g, '').replace(/\s{2,}/g, ' ').trim().replace(/\s*[+\-]$/, '').trim();
    if (!desc || isNaN(valor)) continue;
    if (ultSaldo && ultSaldo.ordem === rows.length && !primSaldo) primSaldo = ultSaldo;
    const k = data + '|' + valor + '|' + P.norm(desc); seen[k] = (seen[k] || 0) + 1;
    rows.push({ data, valor, desc, fitid: 'p:' + k + '|' + seen[k], venc: vencISO || undefined, geral: true, _dc: P.sinalValor('', rest.slice(rest.lastIndexOf(vtxt) + vtxt.length)) });
  }
  let banco = /NU PAGAMENTOS|NUBANK/.test(T) ? 'Nubank' : /SHOPEE/.test(T) ? 'Shopee' : /RIACHUELO|MIDWAY/.test(T) ? 'Riachuelo' : /INTER/.test(T) ? 'Inter' : /SICREDI/.test(T) ? 'Sicredi' : /MERCADO PAGO/.test(T) ? 'Mercado Pago' : '';
  const fatura = /FATURA|CARTAO|LIMITE/.test(T);
  // em fatura, compra vem positiva: vira saída (negativa)
  if (fatura) for (const r of rows) r.valor = -r.valor;
  else if (rows.length) {
    // extrato de conta: com "D"/"C" depois do valor, vale ele; se nenhum valor tem sinal, decide pelas palavras (e pede para conferir)
    if (rows.some(r => r._dc)) for (const r of rows) { if (r._dc) r.valor = r._dc * Math.abs(r.valor); }
    else if (!rows.some(r => r.valor < 0)) for (const r of rows) { const sg = P.sinalTexto(P.norm(r.desc)); if (sg) r.valor = sg * Math.abs(r.valor); else { r.valor = -Math.abs(r.valor); r.confira = true; } }
  }
  for (const r of rows) delete r._dc;
  // saldo: "Saldo final/atual/disponível" no texto, ou a coluna de saldo da linha mais recente
  let saldo = null, saldoData = null;
  if (!fatura) {
    const sl = all.map(P.norm).filter(t => /SALDO (FINAL|ATUAL|DISPONIVEL|EM CONTA)/.test(t) && t.match(MONEY)).pop();
    const ultData = rows.reduce((m, r) => r.data > m ? r.data : m, '') || null;
    if (saldoIni != null && !isNaN(saldoIni)) { saldo = Math.round((saldoIni + rows.reduce((x, r) => x + r.valor, 0)) * 100) / 100 + 0; saldoData = fimPer || ultData; }
    else if (sl) { saldo = P.money(sl.match(MONEY).pop()); saldoData = ultData; }
    else if (ultSaldo && !isNaN(ultSaldo.v)) {
      const s = primSaldo && primSaldo.data > ultSaldo.data ? primSaldo : ultSaldo; // extrato do mais novo para o mais velho
      saldo = s.v; saldoData = s.data;
    }
  }
  return { formato: 'PDF', banco, tipo: fatura ? 'cartao' : 'conta', venc: vencISO, rows, generico: true, saldo, saldoData, saldoIni: fatura ? null : saldoIni, fimPer, inicio: fatura ? undefined : iniPer || undefined };
};

// ===================== Classificação =====================
P.SEED_RULES = [
  ...['COPEL', 'CEMIG', 'ENEL', 'CPFL', 'CELESC', 'LIGHT SA', 'NEOENERGIA', 'COELBA', 'CELPE', 'COSERN', 'EQUATORIAL', 'ENERGISA', 'RGE SUL', 'CEEE', 'EDP ', 'AMAZONAS ENERGIA'].map(k => [k, 'Contas da casa', 'Luz']),
  ...['SANEPAR', 'SABESP', 'COPASA', 'CEDAE', 'AGUAS DO RIO', 'CORSAN', 'CASAN', 'EMBASA', 'COMPESA', 'CAGECE', 'SANEAGO', 'CAESB', 'CAERN', 'CAGEPA', 'SAAE', 'SEMAE'].map(k => [k, 'Contas da casa', 'Água']),
  ...['VIVO FIBRA', 'CLARO NET', 'NET SERVICOS', 'OI FIBRA', 'TIM LIVE', 'BRISANET', 'DESKTOP SA', 'ALGAR', 'PROVEDOR'].map(k => [k, 'Contas da casa', 'Internet']),
  ['RECARGA DE CELULAR', 'Contas da casa', 'Celular'], ['RECARGA DE CEL', 'Contas da casa', 'Celular'],
  ['AUTO POSTO', 'Carro', 'Gasolina'], ['AUTO PECAS', 'Carro', 'Consertos'], ['PNEU', 'Carro', 'Pneus'], ['COMBUSTIV', 'Carro', 'Gasolina'],
  ['PANIFICADORA', 'Mercado e padaria', 'Padaria'], ['PADARIA', 'Mercado e padaria', 'Padaria'],
  ['SUPERMERCADO', 'Mercado e padaria', 'Mercado'], ['ATACAD', 'Mercado e padaria', 'Mercado'], ['METEORO', 'Mercado e padaria', 'Mercado'], ['SUPERM', 'Mercado e padaria', 'Mercado'],
  ['ODONTO', 'Saúde', 'Dentista'], ['CLINICA ODONTOLOGICA', 'Saúde', 'Dentista'], ['DENTISTA', 'Saúde', 'Dentista'], ['CLINICA', 'Saúde', 'Consultas e exames'], ['FARMACIA', 'Saúde', 'Farmácia'], ['DROGA', 'Saúde', 'Farmácia'],
  ['CALCADOS', 'Vestuário', 'Calçados'],
  ['BARBEARIA', 'Beleza', 'Barba'], ['BARBER', 'Beleza', 'Barba'], ['CABELEIREIR', 'Beleza', 'Corte de cabelo'], ['SALAO DE BELEZA', 'Beleza', 'Corte de cabelo'],
  ['MANICURE', 'Beleza', 'Manicure'], ['ESMALTERIA', 'Beleza', 'Manicure'],
  ['UTILIDADES', 'Casa e eletro', 'Utensílios de cozinha'], ['VARIEDADES', 'Variedades', ''], ['BAZAR', 'Variedades', ''],
  ['LANCHONETE', 'Comer fora', 'Lanches e sorvete'], ['LANCHES', 'Comer fora', 'Lanches e sorvete'], ['BURGUER', 'Comer fora', 'Lanches e sorvete'], ['BURGER', 'Comer fora', 'Lanches e sorvete'],
  ['SORVETERIA', 'Comer fora', 'Lanches e sorvete'], ['SORVETE', 'Comer fora', 'Lanches e sorvete'], ['MARMITA', 'Comer fora', 'Marmita'], ['MARMITEX', 'Comer fora', 'Marmita'], ['QUENTINHA', 'Comer fora', 'Marmita'], ['RESTAURANTE', 'Comer fora', 'Restaurante'], ['PIZZ', 'Comer fora', 'Restaurante'], ['IFOOD', 'Comer fora', 'Delivery'],
  ['NETFLIX', 'Assinaturas', 'Streaming'], ['SPOTIFY', 'Assinaturas', 'Streaming'], ['DISNEY', 'Assinaturas', 'Streaming'], ['PRIME VIDEO', 'Assinaturas', 'Streaming'],
  ['BONUS DA SORTE', 'Banco', 'Tarifas'], ['TARIFA', 'Banco', 'Tarifas'], ['IOF', 'Banco', 'Juros'], ['JUROS', 'Banco', 'Juros'], ['CHEQUE ESPECIAL', 'Banco', 'Juros'], ['ENCARGOS LIMITE', 'Banco', 'Juros'], ['ENCARGOS CONTA', 'Banco', 'Juros'],
  ['MAIS PROTECAO', 'Impostos e taxas', 'Seguro'], ['SEGURO', 'Impostos e taxas', 'Seguro'],
  ['IPVA', 'Impostos e taxas', 'IPVA'], ['IPTU', 'Impostos e taxas', 'IPTU'], ['LICENCIAMENTO', 'Impostos e taxas', 'Licenciamento'],
  ['TRANSFERENCIA CONTA SALARIO', 'Salário', '', 'receita'], ['SALARIO', 'Salário', '', 'receita'],
  ['PAGAMENTO DE FATURA', '', '', 'pagdivida'], ['PAGAMENTO RECEBIDO', '', '', 'neutro'],
  ['BNC CADASTROS', 'BônusCred', '', 'pagdivida'], ['BONUSPAGO', 'BônusCred', '', 'pagdivida'],
  ['MIDWAY', 'Riachuelo', '', 'pagdivida'], ['SHPP BRASIL', 'Shopee', '', 'pagdivida'], ['MAREE', 'Shopee', '', 'pagdivida'],
  ['RESGATE DE EMPRESTIMO', 'Empréstimo', '', 'pagdivida'],
  ['CREDITO EM CONTA', 'Empréstimo', '', 'entdivida'],
  ['VALOR ADICIONADO NA CONTA POR CARTAO DE CREDITO', 'Limite do cartão', '', 'entdivida', 1], ['VALOR CREDITADO EMPRESTIMO', 'Empréstimo', '', 'entdivida', 1], ['EMPRESTIMO PESSOAL', 'Empréstimo', '', 'entdivida', 1],
  ['PESQUEIRO', 'Lazer', 'Passeios'], ['KIWIFY', 'Educação', 'Cursos online'], ['HOTMART', 'Educação', 'Cursos online'], ['UDEMY', 'Educação', 'Cursos online'], ['ALURA', 'Educação', 'Cursos online'], ['DESCOMPLICA', 'Educação', 'Cursos online'], ['EDUZZ', 'Educação', 'Cursos online'], ['GAS DE COZINHA', 'Contas da casa', 'Gás de cozinha'], ['ULTRAGAZ', 'Contas da casa', 'Gás de cozinha'], ['LIQUIGAS', 'Contas da casa', 'Gás de cozinha'], ['SUPERGASBRAS', 'Contas da casa', 'Gás de cozinha'], ['COPAGAZ', 'Contas da casa', 'Gás de cozinha'], ['NACIONAL GAS', 'Contas da casa', 'Gás de cozinha'], ['GAS E AGUA', 'Contas da casa', 'Gás de cozinha'],
  ['DINHEIRO RESERVADO', 'Investimento', '', 'transf'], ['DINHEIRO RETIRADO', 'Investimento', '', 'transf'], ['COFRINHO', 'Investimento', '', 'transf'],
  ['DINHEIRO GUARDADO', 'Investimento', '', 'transf'], ['DINHEIRO RESGATADO', 'Investimento', '', 'transf'], ['APLICACAO RDB', 'Investimento', '', 'transf'], ['RESGATE RDB', 'Investimento', '', 'transf'],
  ['INTEGRALIZACAO DE CAPITAL', 'Investimento', '', 'transf'], ['INTEGRALIZACAO CAPITAL', 'Investimento', '', 'transf'], ['INTEGR CAPITAL', 'Investimento', '', 'transf'], ['INTEGR. CAPITAL', 'Investimento', '', 'transf'], ['INTEG.CAPITAL', 'Investimento', '', 'transf'], ['INTEG CAPITAL', 'Investimento', '', 'transf'],
  ['COTA CAPITAL', 'Investimento', '', 'transf'], ['COTAS CAPITAL', 'Investimento', '', 'transf'], ['COTAS DE CAPITAL', 'Investimento', '', 'transf'], ['CAPITAL SOCIAL', 'Investimento', '', 'transf'], ['DEVOLUCAO DE CAPITAL', 'Investimento', '', 'transf'], ['RESGATE DE CAPITAL', 'Investimento', '', 'transf'], ['RESGATE CAPITAL', 'Investimento', '', 'transf'],
  ['JUROS AO CAPITAL', 'Rendimentos', '', 'receita', 1], ['JUROS SOBRE CAPITAL', 'Rendimentos', '', 'receita', 1], ['JUROS CAPITAL', 'Rendimentos', '', 'receita', 1], ['DISTRIBUICAO DE SOBRAS', 'Rendimentos', '', 'receita', 1], ['SOBRAS', 'Rendimentos', '', 'receita', 1],
  ['RENDIMENTO', 'Rendimentos', '', 'receita'],
  ['CAIU SALDO', 'Benefícios', '', 'receita'], ['DESCONTO NA FATURA', 'Descontos e cashback', '', 'receita', 1], ['DESCONTO POR PAGAR ADIANTADO', 'Descontos e cashback', '', 'receita', 1], ['CASHBACK', 'Descontos e cashback', '', 'receita', 1],
  ['EMPRESTIMOS MERCADO PAGO', 'Empréstimo', '', 'pagdivida', -1], ['APROVACAO DO DINHEIRO', 'Empréstimo', '', 'entdivida', 1], ['DEBITO POR DIVIDA EMPRESTIMOS MERCADO PAGO', '', '', 'neutro', -1], ['DEBITO POR DIVIDA', '', '', 'neutro', -1], ['REEMBOLSO EMPRESTIMOS MERCADO PAGO', '', '', 'neutro', 1], ['REEMBOLSO EMPRESTIMOS', '', '', 'neutro', 1], ['PAGAMENTO DE PARCELA', 'Empréstimo', '', 'pagdivida', -1], ['CREDITO EM PARCELAS FIXAS', 'Empréstimo', '', 'entdivida', 1],
  ['REFEICOES', 'Comer fora', 'Restaurante'], ['BEBIDAS', 'Mercado e padaria', 'Mercado'], ['CELULARES', 'Eletrônicos', ''], ['INFORMATICA', 'Eletrônicos', ''],
  ['CAIXA ECONOMICA FEDERAL', 'Saque-aniversário FGTS', '', 'receita', 1], ['FGTS', 'Saque-aniversário FGTS', '', 'receita', 1],
  ['PAGAMENTO DE EMPRESTIMO', 'Empréstimo', '', 'pagdivida'], ['PARCELA DE EMPRESTIMO', 'Empréstimo', '', 'pagdivida'], ['MERCADO CREDITO', 'Empréstimo', '', 'pagdivida', -1],
  ['ANTECIPACAO SAQUE ANIVERSARIO', 'Adiantamento do FGTS', '', 'entdivida'], ['SAQUE ANIVERSARIO', 'Adiantamento do FGTS', '', 'entdivida'],
  ['PANELA', 'Casa e eletro', 'Utensílios de cozinha'], ['TALHER', 'Casa e eletro', 'Utensílios de cozinha'], ['FOGAO', 'Casa e eletro', 'Eletrodomésticos'], ['COOKTOP', 'Casa e eletro', 'Eletrodomésticos'], ['GELADEIRA', 'Casa e eletro', 'Eletrodomésticos'], ['REFRIGERADOR', 'Casa e eletro', 'Eletrodomésticos'], ['MICROONDAS', 'Casa e eletro', 'Eletrodomésticos'], ['MICRO-ONDAS', 'Casa e eletro', 'Eletrodomésticos'], ['MICRO ONDAS', 'Casa e eletro', 'Eletrodomésticos'], ['AIRFRYER', 'Casa e eletro', 'Eletrodomésticos'], ['AIR FRYER', 'Casa e eletro', 'Eletrodomésticos'], ['FRITADEIRA', 'Casa e eletro', 'Eletrodomésticos'], ['SANDUICHEIRA', 'Casa e eletro', 'Eletrodomésticos'], ['BALCAO', 'Casa e eletro', 'Móveis'], ['ARMARIO', 'Casa e eletro', 'Móveis'], ['GUARDA-ROUPA', 'Casa e eletro', 'Móveis'], ['ASPIRADOR', 'Casa e eletro', 'Equipamentos de limpeza'], ['ALTA PRESSAO', 'Casa e eletro', 'Equipamentos de limpeza'], ['LAVAJATO PORTATIL', 'Casa e eletro', 'Equipamentos de limpeza'], ['FERRAMENTA', 'Casa e eletro', 'Ferramentas e reforma'], ['FURADEIRA', 'Casa e eletro', 'Ferramentas e reforma'], ['PARAFUSADEIRA', 'Casa e eletro', 'Ferramentas e reforma'], ['TINTA ', 'Casa e eletro', 'Ferramentas e reforma'], ['TINTAS', 'Casa e eletro', 'Ferramentas e reforma'], ['MATERIAIS DE CONSTRUCAO', 'Casa e eletro', 'Ferramentas e reforma'], ['MATERIAL DE CONSTRUCAO', 'Casa e eletro', 'Ferramentas e reforma'], ['SMART TV', 'Eletrônicos', 'TV e acessórios'], ['TELEVISOR', 'Eletrônicos', 'TV e acessórios'], ['FIRE TV', 'Eletrônicos', 'TV e acessórios'], ['TV STICK', 'Eletrônicos', 'TV e acessórios'], ['CHROMECAST', 'Eletrônicos', 'TV e acessórios'], ['ROKU', 'Eletrônicos', 'TV e acessórios'], ['PLAYSTATION', 'Eletrônicos', 'Games'], ['XBOX', 'Eletrônicos', 'Games'], ['NINTENDO', 'Eletrônicos', 'Games'], ['VIDEO GAME', 'Eletrônicos', 'Games'], ['VIDEOGAME', 'Eletrônicos', 'Games'], ['NOTEBOOK', 'Eletrônicos', 'Computador'], ['COMPUTADOR', 'Eletrônicos', 'Computador'], ['CAPA PARA CELULAR', 'Eletrônicos', 'Acessórios'], ['CAPINHA', 'Eletrônicos', 'Acessórios'], ['PELICULA', 'Eletrônicos', 'Acessórios'], ['CARREGADOR', 'Eletrônicos', 'Acessórios'], ['FONE DE OUVIDO', 'Eletrônicos', 'Acessórios'], ['ASSISTENCIA TECNICA', 'Eletrônicos', 'Consertos'], ['LABORATORIO', 'Saúde', 'Consultas e exames'], ['MEDICO', 'Saúde', 'Consultas e exames'], ['DROGARIA', 'Saúde', 'Farmácia'], ['PERFUM', 'Beleza', 'Perfumes'], ['MAQUIAGEM', 'Beleza', 'Maquiagem'], ['BATOM', 'Beleza', 'Maquiagem'], ['RIMEL', 'Beleza', 'Maquiagem'], ['CREME', 'Beleza', 'Cremes e cuidados'], ['HIDRATANTE', 'Beleza', 'Cremes e cuidados'], ['PROTETOR SOLAR', 'Beleza', 'Cremes e cuidados'], ['LINGERIE', 'Vestuário', 'Roupas íntimas'], ['CUECA', 'Vestuário', 'Roupas íntimas'], ['CALCINHA', 'Vestuário', 'Roupas íntimas'], ['SUTIA', 'Vestuário', 'Roupas íntimas'], ['MEIAS', 'Vestuário', 'Roupas íntimas'], ['TENIS ', 'Vestuário', 'Calçados'], ['DETERGENTE', 'Mercado e padaria', 'Produtos de limpeza'], ['DESINFETANTE', 'Mercado e padaria', 'Produtos de limpeza'], ['AMACIANTE', 'Mercado e padaria', 'Produtos de limpeza'], ['SABAO EM PO', 'Mercado e padaria', 'Produtos de limpeza'], ['PRODUTOS DE LIMPEZA', 'Mercado e padaria', 'Produtos de limpeza'], ['LAVA JATO', 'Carro', 'Limpeza do carro'], ['LAVA RAPIDO', 'Carro', 'Limpeza do carro'], ['LAVACAR', 'Carro', 'Limpeza do carro'], ['CERA AUTOMOTIVA', 'Carro', 'Limpeza do carro'], ['SHAMPOO AUTOMOTIVO', 'Carro', 'Limpeza do carro'], ['LIMPEZA AUTOMOTIVA', 'Carro', 'Limpeza do carro'], ['ACOUGUE', 'Mercado e padaria', 'Açougue'], ['CASA DE CARNE', 'Mercado e padaria', 'Açougue'], ['CARNES', 'Mercado e padaria', 'Açougue'],
  ['YOUTUBE', 'Assinaturas', 'Streaming'], ['CRUNCHYROLL', 'Assinaturas', 'Streaming'], ['GLOBOPLAY', 'Assinaturas', 'Streaming'], ['PARAMOUNT', 'Assinaturas', 'Streaming'], ['HBO MAX', 'Assinaturas', 'Streaming'], ['HBOMAX', 'Assinaturas', 'Streaming'], ['MAX.COM', 'Assinaturas', 'Streaming'], ['APPLE TV', 'Assinaturas', 'Streaming'], ['DEEZER', 'Assinaturas', 'Streaming'], ['AMAZON PRIME', 'Assinaturas', 'Streaming'], ['PRIMEVIDEO', 'Assinaturas', 'Streaming'], ['TELECINE', 'Assinaturas', 'Streaming'], ['STAR+', 'Assinaturas', 'Streaming'], ['SKY TV', 'Assinaturas', 'Streaming'], ['SKY SERVICOS', 'Assinaturas', 'Streaming'], ['CLARO TV', 'Assinaturas', 'Streaming'], ['PLAYPLUS', 'Assinaturas', 'Streaming'], ['DAZN', 'Assinaturas', 'Streaming'], ['PREMIERE', 'Assinaturas', 'Streaming'], ['IPTV', 'Assinaturas', 'Streaming'], ['PLUTO TV', 'Assinaturas', 'Streaming'], ['GOOGLE ONE', 'Assinaturas', 'Apps'], ['ICLOUD', 'Assinaturas', 'Apps'], ['APPLE.COM', 'Assinaturas', 'Apps'], ['OPENAI', 'Assinaturas', 'Apps'], ['CHATGPT', 'Assinaturas', 'Apps'], ['CANVA', 'Assinaturas', 'Apps'], ['MICROSOFT 365', 'Assinaturas', 'Apps'], ['GAME PASS', 'Assinaturas', 'Apps'], ['PLAYSTATION PLUS', 'Assinaturas', 'Apps'], ['GOOGLE PLAY', 'Assinaturas', 'Apps'], ['MOLETOM', 'Vestuário', 'Roupas'], ['MOLETONS', 'Vestuário', 'Roupas'], ['CROPPED', 'Vestuário', 'Roupas'], ['BLUSA', 'Vestuário', 'Roupas'], ['CAMISETA', 'Vestuário', 'Roupas'], ['CAMISA ', 'Vestuário', 'Roupas'], ['CALCA ', 'Vestuário', 'Roupas'], ['VESTIDO', 'Vestuário', 'Roupas'], ['JAQUETA', 'Vestuário', 'Roupas'], ['MACACAO', 'Vestuário', 'Roupas'], ['PIJAMA', 'Vestuário', 'Roupas'], ['BERMUDA', 'Vestuário', 'Roupas'], ['SANDALIA', 'Vestuário', 'Calçados'], ['CHINELO', 'Vestuário', 'Calçados'], ['DEPILADOR', 'Beleza', 'Cremes e cuidados'], ['REMOVEDOR DE PELO', 'Beleza', 'Cremes e cuidados'], ['DEPILSAM', 'Beleza', 'Cremes e cuidados'], ['CERA CREMOSA', 'Beleza', 'Cremes e cuidados'], ['CERA DEPILATORIA', 'Beleza', 'Cremes e cuidados'], ['SKIN CARE', 'Beleza', 'Cremes e cuidados'], ['ANTIOLEOSIDADE', 'Beleza', 'Cremes e cuidados'], ['CLAREADOR', 'Beleza', 'Cremes e cuidados'], ['OLEO VEGETAL', 'Beleza', 'Cremes e cuidados'], ['ROSA MOSQUETA', 'Beleza', 'Cremes e cuidados'], ['SHAMPOO', 'Beleza', 'Cremes e cuidados'], ['CONDICIONADOR', 'Beleza', 'Cremes e cuidados'], ['SERUM', 'Beleza', 'Cremes e cuidados'], ['ROCADEIRA', 'Casa e eletro', 'Ferramentas e reforma'], ['DUCHA', 'Casa e eletro', 'Ferramentas e reforma'], ['CHUVEIRO', 'Casa e eletro', 'Ferramentas e reforma'], ['TORNEIRA', 'Casa e eletro', 'Ferramentas e reforma'], ['LAMPADA', 'Casa e eletro', 'Ferramentas e reforma'], ['NESCAFE', 'Mercado e padaria', 'Mercado'], ['DOLCE GUSTO', 'Mercado e padaria', 'Mercado'], ['CAPPUCCINO', 'Mercado e padaria', 'Mercado'], ['BRINQUEDO', 'Variedades', ''],
].map(([k, cat, sub, tipo, sinal]) => ({ k, cat, sub, tipo: tipo || 'despesa', sinal, espelho: cat === 'Investimento' ? 'invest' : undefined }));

// rules: [{k, cat, sub, tipo}]; pessoas: [{aliases:[...]}]
P.classify = function (row, conta, rules, pessoas) {
  const N = P.norm(row.desc);
  const nome = P.norm(P.clean(row.desc).nome);
  // reversão de Pix no crédito (Nubank)
  if (/:REVERSAL$/i.test(row.fitid || '')) return { tipo: 'neutro', cat: '', sub: '', auto: 'regra' };
  const ehCartao = conta && (conta.tipo === 'cartao' || conta.tipo === 'loja');
  // limite do cartão que virou dinheiro na conta (Pix no crédito para vocês, "Limite convertido em saldo"):
  // a parcela é dívida, não gasto; o gasto é o que se faz depois com o dinheiro
  if (ehCartao && row.valor < 0) {
    const praVoces = /PIX NO CREDITO/.test(N) && (pessoas || []).some(p => (p.aliases || []).some(a => P.norm(a) && nome.includes(P.norm(a))));
    if (praVoces || /LIMITE CONVERTIDO/.test(N)) return { tipo: 'pagdivida', cat: 'Limite do cartão', sub: '', auto: 'limite' };
  }
  let best = null;
  for (const r of rules) {
    const k = P.norm(r.k);
    if (!k || (r.sinal && Math.sign(row.valor) !== r.sinal)) continue;
    // regras prontas de gasto não valem para dinheiro que entra na conta (ex.: salário da "Loja Variedades")
    if (!r.user && r.tipo === 'despesa' && row.valor > 0 && !ehCartao) continue;
    if ((r.exato ? nome === k : (N.includes(k) || nome.includes(k))) && (!best || k.length > P.norm(best.k).length || r.user && !best.user)) best = r;
  }
  if (best && (best.user || best.tipo !== 'despesa')) return { tipo: best.tipo, cat: best.cat, sub: best.sub, auto: 'regra', espelho: best.espelho };
  // MEI (fica de fora da família): o que vem dele é receita, o que vai para ele é despesa
  for (const k of (P.meiChaves || [])) { const K = P.norm(k); if (K && N.includes(K)) return row.valor > 0 ? { tipo: 'receita', cat: 'Retirada do MEI', sub: '', auto: 'mei' } : { tipo: 'despesa', cat: 'MEI', sub: 'Aporte', auto: 'mei' }; }
  // transferência entre o casal
  for (const p of pessoas || []) for (const a of p.aliases || []) {
    const A = P.norm(a);
    if (A && (nome.startsWith(A) || nome.includes(A))) return { tipo: 'transf', cat: '', sub: '', auto: 'casal' };
  }
  if (best) return { tipo: best.tipo, cat: best.cat, sub: best.sub, auto: 'regra', espelho: best.espelho };
  if (conta && (conta.tipo === 'cartao' || conta.tipo === 'loja')) return { tipo: row.valor > 0 ? 'neutro' : 'despesa', cat: '', sub: '', auto: '' };
  // benefício (Flash, Caju, VR, VA): o que entra é o crédito do benefício
  if (conta && conta.tipo === 'beneficio' && row.valor > 0) return { tipo: 'receita', cat: 'Benefícios', sub: '', auto: 'regra' };
  return { tipo: row.valor >= 0 ? 'receita' : 'despesa', cat: '', sub: '', auto: '' };
};

// Pix devolvido: a devolução e o Pix original não contam como entrada nem gasto
P.isDevol = desc => /DEVOLU|PIX DEVOLVIDO|ESTORNO DE PIX|ESTORNO PIX|PIX ESTORNADO|^ESTORNO\b/.test(P.norm(desc));
// procura o lançamento original (valor oposto, até 30 dias antes) para uma devolução
P.achaOriginal = (dev, cands) => cands.find(o => o !== dev && !o._par && Math.abs(o.valor + dev.valor) < 0.005 && o.data <= dev.data && o.data >= P.addDays(dev.data, -30) && !P.isDevol(o.desc));

if (typeof module !== 'undefined') module.exports = P;

