'use strict';
(window.GEMA_PARTES = window.GEMA_PARTES || {}).dados = VERSAO;
// ================= utilidades =================
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let PRIV = false; try { PRIV = localStorage.getItem('gema-priv') === '1'; } catch (e) {}
let SEM_MASCARA = 0; // exportações e planilhas sempre com os valores
const brl = v => PRIV && !SEM_MASCARA ? 'R$ •••' : BRL.format(Math.round((v || 0) * 100) / 100);
const brl0 = v => PRIV && !SEM_MASCARA ? 'R$ •••' : 'R$ ' + Math.round(v || 0).toLocaleString('pt-BR');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => { const d = new Date(); return P.iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MESC = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mkey = iso => iso.slice(0, 7);
const addMonth = (mk, n) => { let [y, m] = String(mk).split('-').map(Number); if (!y || !m) { const d = new Date(); y = d.getFullYear(); m = d.getMonth() + 1; } m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + P.pad(m); };
const mlabel = mk => MES[+mk.slice(5) - 1] + ' ' + mk.slice(0, 4);
const dlabel = iso => { const d = new Date(iso + 'T12:00:00'); const w = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()]; return w + ', ' + d.getDate() + ' ' + MESC[d.getMonth()]; };
const dshort = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';

// ícones Phosphor (duotone; até 16 px fica só o traço, sem o fundo). 'ph:nome' = ícone do catálogo completo (icones-todos.js)
const tiD = n => TI[n] || (/^ph:/.test(n || '') && icCat(n.slice(3))) || TI['help-circle'];
// símbolos simples (mais, fechar, setas, pontos…) ficam só no traço: o fundo do duotone parecia uma sombra
const TI_LINHA = new Set(['plus', 'x', 'check', 'checks', 'minus', 'dots', 'dots-vertical', 'chevron-left', 'chevron-right', 'chevron-down', 'chevron-up', 'arrow-right', 'arrow-left', 'arrow-up', 'arrow-down', 'arrow-back-up', 'menu-2', 'arrows-sort', 'arrows-up-down', 'arrows-exchange', 'arrows-left-right', 'arrows-split', 'arrow-merge', 'refresh', 'list', 'list-details', 'list-check', 'sum', 'equal']);
const ti = (n, size = 20, extra = '') => { let d = tiD(n); if (size <= 16 || TI_LINHA.has(n)) d = d.replace(/<[^>]*opacity="0\.2"[^>]*\/>/g, ''); return `<svg width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" ${extra}>${d}</svg>`; };
const tiF = (n, size = 20, extra = '') => TIF[n] ? `<svg width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" ${extra}>${TIF[n]}</svg>` : ti(n, size, extra);
// catálogo completo: baixado na primeira vez que precisa (Escolher ícone ou um ícone dele salvo numa categoria); os usados ficam guardados no celular
let ICX = null; try { ICX = JSON.parse(localStorage.getItem('gema-icx') || '{}'); } catch (e) { ICX = {}; }
let _catP = null;
function carregaCatalogo() { if (window.PHCAT) return Promise.resolve(window.PHCAT); if (_catP) return _catP;
  _catP = new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'icones-todos.js?v=' + VERSAO; s.onload = () => ok(window.PHCAT); s.onerror = () => { _catP = null; erro(new Error('sem catálogo')); }; document.head.appendChild(s); });
  return _catP; }
function icCat(n) { if (ICX[n]) return ICX[n]; const L = window.PHCAT; if (L) { const x = L.icons.find(i => i[0] === n); if (x) { if (icUsado('ph:' + n)) guardaIcx(n, x[2]); return x[2]; } return ''; }
  carregaCatalogo().then(() => { if (typeof render === 'function') render(); }).catch(() => {}); return ''; }
// só guarda no celular os ícones do catálogo que estão em uso (categorias, contas, dívidas)
function icUsado(id) { try { return Object.values(S.cats || {}).some(L => (L || []).some(c => c.i === id || Object.values(c.si || {}).includes(id))) || (S.contas || []).some(c => c.icn === id) || (S.contratos || []).some(c => c.icn === id); } catch (e) { return false; } }
function guardaIcx(n, d) { ICX[n] = d; try { localStorage.setItem('gema-icx', JSON.stringify(ICX)); } catch (e) {} }
const ICON_CAT = { 'Moradia': 'home', 'Transporte': 'car', 'Celular e assinaturas': 'device-mobile', 'Roupas e calçados': 'hanger', 'Beleza e cuidados': 'sparkles', 'Pets': 'paw', 'Presentes': 'gift', 'Empréstimos': 'building-bank', 'Financiamentos': 'home-dollar', 'Juros e tarifas': 'percentage', 'MEI': 'building-store', '13º e férias': 'gift', 'Vendas': 'shopping-bag', 'Educação': 'school', 'Casa': 'home', 'Contas da casa': 'bulb', 'Mercado e padaria': 'shopping-cart', 'Comer fora': 'tools-kitchen-2', 'Carro': 'car', 'Saúde': 'heartbeat', 'Vestuário': 'hanger', 'Beleza': 'sparkles', 'Casa e eletro': 'armchair', 'Variedades': 'shopping-bag', 'Eletrônicos': 'device-laptop', 'Assinaturas': 'calendar-repeat', 'Impostos e taxas': 'receipt-tax', 'Banco': 'building-bank', 'Dívidas': 'trending-down', 'Lazer': 'beach', 'Aporte no MEI': 'building-store', 'Outros': 'package', 'Salário': 'briefcase', '13º salário': 'gift', 'Rendimentos': 'trending-up', 'Outras entradas': 'coin', 'Saque-aniversário FGTS': 'pig-money', 'Retirada do MEI': 'building-store', 'Benefícios': 'ticket', 'Descontos e cashback': 'discount', 'Empréstimo': 'cash', 'Limite do cartão': 'credit-card', 'Adiantamento do FGTS': 'file-dollar', 'Investimento': 'pig-money' };
const icSub = (c, nome, sub) => sub && ((c && c.si && c.si[sub]) || SUB_IC[nome + '|' + sub]) || '';
function catIc(tipo, nome, size = 40, sub, forca) {
  const ci = catInfo(tipo, nome);
  const n = forca || icSub(ci, nome, sub) || ci.i || ICON_CAT[nome] || ({ transf: 'arrows-exchange', pagdivida: 'credit-card-pay', neutro: 'player-pause' })[tipo] || (tipo === 'receita' ? 'coin' : nome ? 'tag' : 'help-circle');
  return `<div class="ic" style="width:${size}px;height:${size}px;background:${ci.cor}1f;color:${ci.cor}">${ti(n, Math.round(size * .5))}</div>`;
}
const icBox = (n, cor, size = 40) => `<div class="ic" style="width:${size}px;height:${size}px;background:${cor}1f;color:${cor}">${ti(n, Math.round(size * .5))}</div>`;
const IC_PH = { home: 'home', list: 'list', up: 'file-upload', card: 'credit-card', gear: 'settings', plus: 'plus', left: 'chevron-left', right: 'chevron-right', x: 'x', search: 'search', file: 'file' };
const ic = (n, extra = '') => { const m = /width="(\d+)"/.exec(extra); return ti(IC_PH[n] || n, m ? +m[1] : 20, extra.replace(/(width|height)="\d+"/g, '')); };

// ================= dados =================
const KEY = 'financas-familia-v1';
let storageOk = true;
// categorias de gasto em 3 grupos: [nome, emoji, cor, subcategorias, grupo]
const GRUPOS_CAT = ['Essenciais', 'Estilo de vida', 'Financeiro'];
const CATS_V48 = [
  ['Moradia', '', '#6D5FD9', ['Luz', 'Água', 'Gás de cozinha', 'Internet', 'Manutenção e reforma', 'IPTU'], 'Essenciais'],
  ['Mercado e padaria', '', '#11935A', ['Mercado', 'Padaria', 'Açougue', 'Produtos de limpeza'], 'Essenciais'],
  ['Transporte', '', '#2F7BE5', ['Combustível', 'Manutenção', 'Pneus', 'Lavagem', 'IPVA e licenciamento', 'Seguro', 'Estacionamento e pedágio', 'Uber e ônibus'], 'Essenciais'],
  ['Saúde', '', '#D6404A', ['Farmácia', 'Consultas e exames', 'Dentista', 'Plano de saúde'], 'Essenciais'],
  ['Celular e assinaturas', '', '#C2185B', ['Recarga e plano', 'Streaming', 'Apps'], 'Essenciais'],
  ['Educação', '', '#00695C', ['Cursos online', 'Escola', 'Livros'], 'Essenciais'],
  ['Comer fora', '', '#E36A2E', ['Restaurante', 'Lanches e sorvete', 'Delivery', 'Bebidas', 'Marmita'], 'Estilo de vida'],
  ['Roupas e calçados', '', '#9B51E0', ['Roupas', 'Calçados', 'Roupas íntimas'], 'Estilo de vida'],
  ['Beleza e cuidados', '', '#EC6FA6', ['Perfumes', 'Maquiagem', 'Cremes', 'Cabelo e barba', 'Manicure'], 'Estilo de vida'],
  ['Casa e eletro', '', '#0E9AA7', ['Eletrodomésticos', 'Móveis', 'Utensílios', 'Limpeza', 'Decoração'], 'Estilo de vida'],
  ['Eletrônicos', '', '#4A5568', ['Aparelho de celular', 'Acessórios', 'Consertos', 'Computador', 'TV e games'], 'Estilo de vida'],
  ['Pets', '', '#A0662B', ['Ração', 'Veterinário', 'Brinquedos e acessórios'], 'Estilo de vida'],
  ['Lazer', '', '#7FAE3A', ['Passeios', 'Viagens', 'Eventos'], 'Estilo de vida'],
  ['Presentes', '', '#F2B705', ['Presentes', 'Doações'], 'Estilo de vida'],
  ['Empréstimos', '', '#8D6E63', ['Limite do cartão', 'Pix no crédito', 'Outros empréstimos'], 'Financeiro'],
  ['Financiamentos', '', '#7B3F5E', ['Casa', 'Carro', 'Moto'], 'Financeiro'],
  ['Juros e tarifas', '', '#9E9D24', ['Juros e multas', 'Juros do Pix no crédito', 'Juros de empréstimo e parcelamento', 'Juros de empréstimo e parcelamento', 'Tarifas', 'Tarifas e seguros', 'IOF', 'Tarifas e seguros'], 'Financeiro'],
  ['MEI', '', '#2E3A8C', ['Aporte', 'DAS'], 'Financeiro'],
  ['Outros', '', '#9196A1', [], 'Financeiro'],
];
const grupoCat = c => (c && (c.grupo || ((typeof CATS_D70 !== 'undefined' && CATS_D70.find(x => x[0] === c.nome)) || CATS_DESP.find(x => x[0] === c.nome) || CATS_V48.find(x => x[0] === c.nome) || [])[4])) || 'Estilo de vida';
// de-para das categorias antigas (antes da versão 48): [categoria nova, subcategoria nova]; '*' = qualquer outra sub (mantém o nome)
const MAPA_CAT = {
  'Casa': { '*': ['Financiamentos', 'Casa'] },
  'Contas da casa': { 'Celular': ['Celular e assinaturas', 'Recarga e plano'], '*': ['Moradia'] },
  'Carro': { 'Gasolina': ['Transporte', 'Combustível'], 'Troca de óleo': ['Transporte', 'Manutenção'], 'Consertos': ['Transporte', 'Manutenção'], 'Limpeza do carro': ['Transporte', 'Lavagem'], '*': ['Transporte'] },
  'Vestuário': { '*': ['Roupas e calçados'] },
  'Beleza': { 'Cremes e cuidados': ['Beleza e cuidados', 'Cremes'], 'Corte de cabelo': ['Beleza e cuidados', 'Cabelo e barba'], 'Barba': ['Beleza e cuidados', 'Cabelo e barba'], '*': ['Beleza e cuidados'] },
  'Casa e eletro': { 'Ferramentas e reforma': ['Moradia', 'Manutenção e reforma'], 'Manutenção externa': ['Moradia', 'Manutenção externa'], 'Utensílios de cozinha': ['Casa e eletro', 'Utensílios'], 'Utensílios para casa': ['Casa e eletro', 'Utensílios'], 'Equipamentos de limpeza': ['Casa e eletro', 'Limpeza'] },
  'Variedades': { '*': ['Outros', ''] },
  'Eletrônicos': { 'Celular': ['Eletrônicos', 'Aparelho de celular'], 'TV e acessórios': ['Eletrônicos', 'TV e games'], 'Games': ['Eletrônicos', 'TV e games'] },
  'Assinaturas': { '*': ['Celular e assinaturas'] },
  'Impostos e taxas': { 'IPTU': ['Moradia', 'IPTU'], 'IPVA': ['Transporte', 'IPVA e licenciamento'], 'Licenciamento': ['Transporte', 'IPVA e licenciamento'], 'Seguro': ['Juros e tarifas', 'Tarifas e seguros'], '*': ['Outros', ''] },
  'Banco': { 'Juros': ['Juros e tarifas', 'Juros e multas'], '*': ['Juros e tarifas'] },
  'Aporte no MEI': { '*': ['MEI', 'Aporte'] },
  'Dívidas': { '*': ['Empréstimos', 'Outros empréstimos'] },
  'Outros': { 'Presentes': ['Presentes', 'Presentes'] },
  'Comer fora': { 'Bebidas (Cervejas, drinks)': ['Comer fora', 'Bebidas'] },
};
const MAPA_REC = { '13º salário': '13º e férias' };
// tipo, categoria e sub antigos -> novos (k = texto da regra, para separar seguro do cartão de seguro do carro)
function mapeiaCat(tipo, cat, sub, k) {
  cat = cat || ''; sub = sub || '';
  if (tipo === 'receita' && cat === 'Descontos e cashback') return ['neutro', cat, ''];
  if (tipo === 'receita') return ['receita', MAPA_REC[cat] || cat, sub];
  if (tipo !== 'despesa' || !MAPA_CAT[cat]) return [tipo, cat, sub];
  const m = MAPA_CAT[cat], r = m[sub] || m['*'];
  if (!r) return [tipo, cat, sub];
  if (cat === 'Impostos e taxas' && sub === 'Seguro' && k && !/MAIS PROTECAO|PROTECAO|CARTAO/.test(P.norm(k))) return ['despesa', 'Transporte', 'Seguro'];
  if (cat === 'Banco' && k && /\bIOF\b/.test(P.norm(k))) return ['despesa', 'Juros e tarifas', 'IOF'];
  return ['despesa', r[0], r.length > 1 ? r[1] : sub];
}
P.SEED_RULES = P.SEED_RULES.map(r => { const [tipo, cat, sub] = mapeiaCat(r.tipo, r.cat, r.sub, r.k); return Object.assign({}, r, { tipo, cat, sub }); });

// ===== versão 67.2: 16 categorias + Outros (k = chave fixa: o nome pode mudar, a lógica do app segue achando a categoria) =====
const CATS_DESP = [
  ['Moradia', '', '#6D5FD9', ['Aluguel', 'Impostos e taxas', 'Móveis', 'Utensílios domésticos', 'Eletrodomésticos', 'Decoração', 'Reparos e consertos', 'Jardinagem e terreno'], 'Essenciais', 'moradia'],
  ['Contas e serviços', '', '#F08C00', ['Energia elétrica', 'Água e esgoto', 'Gás', 'Internet', 'Telefonia', 'Assinaturas'], 'Essenciais', 'contas'],
  ['Alimentação e supermercado', '', '#11935A', ['Supermercado', 'Açougue', 'Padaria', 'Alimentação fora', 'Delivery'], 'Essenciais', 'alim'],
  ['Saúde', '', '#D6404A', ['Consultas', 'Dentista', 'Exames', 'Medicamentos', 'Tratamentos', 'Plano de saúde'], 'Essenciais', 'saude'],
  ['Veículos e transporte', '', '#2F7BE5', ['Combustível', 'Manutenção', 'Documentação', 'Seguro', 'Limpeza', 'Acessórios', 'Pneus', 'Estacionamento e pedágios', 'Uber e ônibus'], 'Essenciais', 'veic'],
  ['Educação', '', '#00695C', ['Mensalidades', 'Materiais', 'Cursos e capacitação'], 'Essenciais', 'educ'],
  ['Limpeza e organização', '', '#0E9AA7', ['Produtos de limpeza', 'Lavanderia', 'Equipamentos e acessórios', 'Organização'], 'Essenciais', 'limp'],
  ['Cuidados pessoais e beleza', '', '#EC6FA6', ['Cosméticos e perfumes', 'Cabelo', 'Barbear e depilação', 'Estética'], 'Estilo de vida', 'beleza'],
  ['Vestuário', '', '#9B51E0', ['Roupas', 'Roupas íntimas', 'Calçados', 'Acessórios', 'Ajustes e consertos'], 'Estilo de vida', 'vest'],
  ['Eletrônicos e tecnologia', '', '#4A5568', ['Televisores', 'Celulares', 'Computadores', 'Áudio', 'Acessórios eletrônicos'], 'Estilo de vida', 'eletro'],
  ['Presentes e comemorações', '', '#F2B705', ['Presentes', 'Natal', 'Datas especiais', 'Festas e comemorações', 'Doações'], 'Estilo de vida', 'pres'],
  ['Lazer e entretenimento', '', '#7FAE3A', ['Cinema e eventos', 'Passeios', 'Viagens', 'Hobbies'], 'Estilo de vida', 'lazer'],
  ['Animais de estimação', '', '#A0662B', ['Alimentação', 'Higiene', 'Veterinário', 'Medicamentos', 'Acessórios'], 'Estilo de vida', 'pets'],
  ['Dívidas e compromissos financeiros', '', '#8D6E63', ['Empréstimos', 'Financiamentos', 'Acordos e negociações', 'Juros e multas', 'Juros de empréstimo e parcelamento', 'IOF', 'Tarifas e seguros', 'Limite do cartão', 'Pix no crédito', 'Outras dívidas'], 'Financeiro', 'div'],
  ['Reservas e investimentos', '', '#0B8A6F', ['Reserva de emergência', 'Poupança', 'Investimentos', 'Objetivos familiares'], 'Financeiro', 'res'],
  ['MEI', '', '#2E3A8C', ['Aporte', 'DAS'], 'Financeiro', 'mei'],
  ['Outros', '', '#9196A1', [], 'Financeiro', 'outros'],
];
const CN_DEF = Object.fromEntries(CATS_DESP.map(x => [x[5], x[0]]));
const CN_DEF70 = () => Object.fromEntries(CATS_D70.map(x => [x[5], x[0]]));
// nome atual da categoria pela chave (a pessoa pode ter renomeado)
const cn = k => (((S && S.cats && S.cats.despesa) || []).find(c => c.k === k) || {}).nome || CN_DEF70()[k] || CN_DEF[k] || k;
const mkCat = ([nome, e, cor, subs, grupo, k]) => ({ nome, e, cor, subs: subs.slice(), i: ICON_CAT[nome], grupo, k, si: {} });
// de-para das categorias da versão 48 para as novas: [categoria, subcategoria nova]; sem subcategoria = mantém a antiga
const MAPA_V67 = (() => {
  const M = 'Moradia', CS = 'Contas e serviços', AL = 'Alimentação e supermercado', VE = 'Veículos e transporte', LI = 'Limpeza e organização', BE = 'Cuidados pessoais e beleza', VS = 'Vestuário', EL = 'Eletrônicos e tecnologia', PR = 'Presentes e comemorações', LZ = 'Lazer e entretenimento', AN = 'Animais de estimação', DV = 'Dívidas e compromissos financeiros';
  return {
    'Moradia': { 'Luz': [CS, 'Energia elétrica'], 'Água': [CS, 'Água e esgoto'], 'Gás de cozinha': [CS, 'Gás'], 'Internet': [CS, 'Internet'], 'Manutenção e reforma': [M, 'Reparos e consertos'], 'Manutenção externa': [M, 'Jardinagem e terreno'], 'IPTU': [M, 'Impostos e taxas'], '*': [M] },
    'Mercado e padaria': { 'Mercado': [AL, 'Supermercado'], 'Padaria': [AL, 'Padaria'], 'Açougue': [AL, 'Açougue'], 'Produtos de limpeza': [LI, 'Produtos de limpeza'], '*': [AL] },
    'Transporte': { 'Lavagem': [VE, 'Limpeza'], 'IPVA e licenciamento': [VE, 'Documentação'], 'Estacionamento e pedágio': [VE, 'Estacionamento e pedágios'], '*': [VE] },
    'Saúde': { 'Farmácia': ['Saúde', 'Medicamentos'], 'Consultas e exames': ['Saúde', 'Consultas'], '*': ['Saúde'] },
    'Celular e assinaturas': { 'Recarga e plano': [CS, 'Telefonia'], 'Streaming': [CS, 'Assinaturas'], 'Apps': [CS, 'Assinaturas'], '*': [CS, 'Assinaturas'] },
    'Educação': { 'Cursos online': ['Educação', 'Cursos'], 'Escola': ['Educação', 'Mensalidades'], 'Livros': ['Educação', 'Materiais'], '*': ['Educação'] },
    'Comer fora': { 'Delivery': [AL, 'Delivery'], '*': [AL, 'Alimentação fora'] },
    'Roupas e calçados': { '*': [VS] },
    'Beleza e cuidados': { 'Maquiagem': [BE, 'Cosméticos'], 'Cremes': [BE, 'Cremes e hidratantes'], 'Cabelo e barba': [BE, 'Cabelo'], 'Manicure': [BE, 'Estética'], '*': [BE] },
    'Casa e eletro': { 'Utensílios': [M, 'Utensílios domésticos'], 'Limpeza': [LI, 'Equipamentos de limpeza'], '*': [M] },
    'Eletrônicos': { 'Aparelho de celular': [EL, 'Celulares'], 'Acessórios': [EL, 'Acessórios eletrônicos'], 'Consertos': [EL, 'Acessórios eletrônicos'], 'Computador': [EL, 'Computadores'], 'TV e games': [EL, 'Televisores'], '*': [EL] },
    'Pets': { 'Ração': [AN, 'Alimentação'], 'Brinquedos e acessórios': [AN, 'Acessórios'], '*': [AN] },
    'Lazer': { 'Eventos': [LZ, 'Cinema e eventos'], '*': [LZ] },
    'Presentes': { '*': [PR] },
    'Empréstimos': { 'Outros empréstimos': [DV, 'Empréstimos'], '*': [DV] },
    'Financiamentos': { 'Casa': [DV, 'Financiamentos'], 'Carro': [DV, 'Financiamentos'], 'Moto': [DV, 'Financiamentos'], '*': [DV, 'Financiamentos'] },
    'Juros e tarifas': { '*': [DV] },
  };
})();
// ===== v67.5: subcategorias repetidas viram uma só (juros e multas, tarifas e seguros, cabelo, cursos…) =====
const FUSAO_SUB = {
  'Moradia': { 'Financiamento / aluguel': 'Aluguel' },
  'Dívidas e compromissos financeiros': { 'Juros por atraso': 'Juros e multas', 'Juros do Pix no crédito': 'Juros e multas', 'Juros de empréstimo': 'Juros de empréstimo e parcelamento', 'Juros de parcelamento': 'Juros de empréstimo e parcelamento', 'Tarifas': 'Tarifas e seguros', 'Seguro do cartão': 'Tarifas e seguros', 'Taxa da maquininha': 'Tarifas e seguros' },
  'Cuidados pessoais e beleza': { 'Cabeleireiro': 'Cabelo', 'Perfumes': 'Cosméticos e perfumes', 'Cosméticos': 'Cosméticos e perfumes', 'Cremes e hidratantes': 'Cosméticos e perfumes' },
  'Educação': { 'Cursos': 'Cursos e capacitação', 'Capacitação': 'Cursos e capacitação' },
  'Limpeza e organização': { 'Acessórios de limpeza': 'Equipamentos e acessórios', 'Equipamentos de limpeza': 'Equipamentos e acessórios' },
};
const MOVE_SUB = { 'Lazer e entretenimento|Restaurantes': ['Alimentação e supermercado', 'Alimentação fora'], 'Eletrônicos e tecnologia|Streaming e acessórios': ['Contas e serviços', 'Assinaturas'] };
function fundeSub(cat, sub) {
  cat = cat || ''; sub = sub || '';
  const mv = MOVE_SUB[cat + '|' + sub]; if (mv) return mv.slice();
  const f = FUSAO_SUB[cat]; return [cat, f && f[sub] ? f[sub] : sub];
}
function mapeiaCat67(tipo, cat, sub) {
  cat = cat || ''; sub = sub || '';
  if (tipo !== 'despesa') return [tipo, cat, sub];
  if (!MAPA_V67[cat]) { const [c2, s2] = fundeSub(cat, sub); return [tipo, c2, s2]; }
  const m = MAPA_V67[cat], r = m[sub] || m['*'];
  const [c3, s3] = fundeSub(r[0], r.length > 1 ? r[1] : sub);
  return ['despesa', c3, s3];
}
P.SEED_RULES = P.SEED_RULES.map(r => { const [tipo, cat, sub] = mapeiaCat67(r.tipo, r.cat, r.sub); return Object.assign({}, r, { tipo, cat, sub }); });
const CATS_REC = [['Salário', '', '#3F8A14'], ['13º e férias', '', '#0B8A6F'], ['Benefícios', '', '#F2416B'], ['Rendimentos', '', '#0B8A6F'], ['Retirada do MEI', '', '#6D5FD9'], ['Vendas', '', '#E36A2E'], ['Saque-aniversário FGTS', '', '#2F7BE5'], ['Outras entradas', '', '#2F7BE5']];
const CATS_ENTDIV = [['Empréstimo', '', '#B26B00'], ['Limite do cartão', '', '#B26B00'], ['Adiantamento do FGTS', '', '#B26B00']];
// ===== v70: categorias revisadas (22 de gasto em 3 grupos, 13 de receita), ícones Phosphor. k = chave fixa (a lógica acha a categoria mesmo renomeada) =====
const CATS_D70 = [["Casa", "", "#6D5FD9", ["Aluguel", "Condomínio", "IPTU", "Móveis", "Decoração", "Eletrodomésticos", "Utensílios domésticos", "Reparos e manutenção", "Reforma e construção", "Jardim e terreno", "Diarista, babá e serviços", "Produtos de limpeza", "Lavanderia", "Financiamento"], "Essenciais", "moradia", "house", {"Aluguel": "key", "Condomínio": "building-apartment", "IPTU": "receipt", "Móveis": "couch", "Decoração": "frame-corners", "Eletrodomésticos": "washing-machine", "Utensílios domésticos": "cooking-pot", "Reparos e manutenção": "wrench", "Reforma e construção": "paint-roller", "Jardim e terreno": "plant", "Diarista, babá e serviços": "broom", "Produtos de limpeza": "spray-bottle", "Lavanderia": "t-shirt", "Financiamento": "house-line"}], ["Contas da casa", "", "#F08C00", ["Energia elétrica", "Água e esgoto", "Gás", "Internet", "Celular e telefone"], "Essenciais", "contas", "plug-charging", {"Energia elétrica": "lightning", "Água e esgoto": "drop", "Gás": "fire-simple", "Internet": "wifi-high", "Celular e telefone": "device-mobile"}], ["Mercado", "", "#11935A", ["Supermercado", "Açougue", "Padaria", "Feira e hortifrúti", "Bebidas", "Fraldas e bebê"], "Essenciais", "alim", "shopping-cart", {"Supermercado": "shopping-cart", "Açougue": "cow", "Padaria": "bread", "Feira e hortifrúti": "carrot", "Bebidas": "wine", "Fraldas e bebê": "baby"}], ["Saúde", "", "#D6404A", ["Plano de saúde", "Consultas", "Dentista", "Exames", "Farmácia e remédios", "Terapia e psicólogo", "Tratamentos", "Óculos e lentes"], "Essenciais", "saude", "heartbeat", {"Plano de saúde": "first-aid", "Consultas": "stethoscope", "Dentista": "tooth", "Exames": "test-tube", "Farmácia e remédios": "pill", "Terapia e psicólogo": "brain", "Tratamentos": "bandaids", "Óculos e lentes": "eyeglasses"}], ["Transporte", "", "#2F7BE5", ["Combustível", "Manutenção e revisão", "Pneus", "IPVA e licenciamento", "Multas", "Lavagem", "Estacionamento e pedágio", "Uber e táxi", "Ônibus e metrô", "Acessórios do veículo"], "Essenciais", "veic", "car", {"Combustível": "gas-pump", "Manutenção e revisão": "wrench", "Pneus": "tire", "IPVA e licenciamento": "identification-card", "Multas": "warning", "Lavagem": "drop", "Estacionamento e pedágio": "road-horizon", "Uber e táxi": "taxi", "Ônibus e metrô": "bus", "Acessórios do veículo": "steering-wheel"}], ["Educação", "", "#00695C", ["Creche", "Escola", "Faculdade", "Cursos", "Idiomas", "Material escolar", "Livros"], "Essenciais", "educ", "graduation-cap", {"Creche": "baby", "Escola": "backpack", "Faculdade": "graduation-cap", "Cursos": "chalkboard-teacher", "Idiomas": "translate", "Material escolar": "pencil-simple", "Livros": "book-open"}], ["Restaurantes e delivery", "", "#E36A2E", ["Restaurante", "Lanche e café", "Delivery", "Bar"], "Estilo de vida", "rest", "fork-knife", {"Restaurante": "fork-knife", "Lanche e café": "coffee", "Delivery": "moped", "Bar": "beer-stein"}], ["Lazer", "", "#7FAE3A", ["Passeios", "Cinema, shows e eventos", "Hobbies", "Jogos", "Brinquedos", "Esporte e academia"], "Estilo de vida", "lazer", "film-slate", {"Passeios": "tree", "Cinema, shows e eventos": "ticket", "Hobbies": "palette", "Jogos": "game-controller", "Brinquedos": "puzzle-piece", "Esporte e academia": "barbell"}], ["Viagens", "", "#0E9AA7", ["Passagens", "Hospedagem", "Passeios e ingressos", "Gastos na viagem"], "Estilo de vida", "viag", "airplane-tilt", {"Passagens": "airplane-takeoff", "Hospedagem": "bed", "Passeios e ingressos": "map-trifold", "Gastos na viagem": "suitcase-rolling"}], ["Assinaturas", "", "#4A5568", ["Streaming", "Música", "Apps e programas", "Nuvem e armazenamento", "Clubes e associações"], "Estilo de vida", "assin", "television", {"Streaming": "monitor-play", "Música": "music-notes", "Apps e programas": "app-window", "Nuvem e armazenamento": "cloud", "Clubes e associações": "users-three"}], ["Vestuário", "", "#9B51E0", ["Roupas", "Roupa íntima", "Calçados", "Bolsas e acessórios", "Ajustes e consertos"], "Estilo de vida", "vest", "t-shirt", {"Roupas": "t-shirt", "Roupa íntima": "sock", "Calçados": "sneaker", "Bolsas e acessórios": "handbag", "Ajustes e consertos": "needle"}], ["Beleza e cuidados", "", "#EC6FA6", ["Cabelo e barbearia", "Manicure", "Cosméticos e perfumes", "Depilação e estética", "Higiene pessoal"], "Estilo de vida", "beleza", "sparkle", {"Cabelo e barbearia": "scissors", "Manicure": "hand", "Cosméticos e perfumes": "drop-simple", "Depilação e estética": "flower-lotus", "Higiene pessoal": "hand-soap"}], ["Eletrônicos", "", "#5B6B7F", ["Celular", "Computador", "TV e áudio", "Videogame", "Acessórios", "Consertos"], "Estilo de vida", "eletro", "desktop", {"Celular": "device-mobile", "Computador": "laptop", "TV e áudio": "speaker-hifi", "Videogame": "game-controller", "Acessórios": "headphones", "Consertos": "wrench"}], ["Presentes e festas", "", "#F2B705", ["Presentes", "Aniversários e festas", "Natal", "Casamentos e eventos"], "Estilo de vida", "pres", "gift", {"Presentes": "gift", "Aniversários e festas": "cake", "Natal": "tree-evergreen", "Casamentos e eventos": "champagne"}], ["Pets", "", "#A0662B", ["Ração", "Petiscos e brinquedos", "Banho e tosa", "Veterinário", "Remédios do pet", "Acessórios do pet"], "Estilo de vida", "pets", "paw-print", {"Ração": "bowl-food", "Petiscos e brinquedos": "bone", "Banho e tosa": "bathtub", "Veterinário": "stethoscope", "Remédios do pet": "pill", "Acessórios do pet": "dog"}], ["Doações e ajuda", "", "#C2185B", ["Dízimo e ofertas", "Doações", "Ajuda a parentes", "Mesada", "Vaquinhas"], "Estilo de vida", "doa", "hand-heart", {"Dízimo e ofertas": "church", "Doações": "hand-heart", "Ajuda a parentes": "users", "Mesada": "coins", "Vaquinhas": "piggy-bank"}], ["Dívidas e juros", "", "#8D6E63", ["Empréstimos", "Financiamentos", "Cartão e Pix no crédito", "Juros e multas", "IOF", "Tarifas bancárias", "Anuidade do cartão", "Acordos e renegociações"], "Financeiro", "div", "percent", {"Empréstimos": "bank", "Financiamentos": "house-line", "Cartão e Pix no crédito": "credit-card", "Juros e multas": "percent", "IOF": "receipt", "Tarifas bancárias": "bank", "Anuidade do cartão": "credit-card", "Acordos e renegociações": "handshake"}], ["Seguros", "", "#3949AB", ["Vida", "Residencial", "Veículo", "Celular e eletrônicos", "Viagem"], "Financeiro", "seg", "shield-check", {"Vida": "heart", "Residencial": "house", "Veículo": "car", "Celular e eletrônicos": "device-mobile", "Viagem": "airplane-tilt"}], ["Impostos e taxas", "", "#6D4C41", ["Imposto de renda", "Taxas e documentos", "Cartório"], "Financeiro", "imp", "receipt", {"Imposto de renda": "file-text", "Taxas e documentos": "identification-card", "Cartório": "stamp"}], ["Guardar e investir", "", "#0B8A6F", ["Reserva de emergência", "Poupança", "Investimentos", "Previdência privada", "Objetivos da família"], "Financeiro", "res", "piggy-bank", {"Reserva de emergência": "lifebuoy", "Poupança": "piggy-bank", "Investimentos": "chart-line-up", "Previdência privada": "umbrella", "Objetivos da família": "target"}], ["MEI", "", "#2E3A8C", ["DAS", "Aporte", "Despesas do negócio", "Contador"], "Financeiro", "mei", "storefront", {"DAS": "receipt", "Aporte": "arrow-circle-down", "Despesas do negócio": "briefcase", "Contador": "calculator"}], ["Outros", "", "#9196A1", ["Saque em dinheiro", "Não identificado"], "Financeiro", "outros", "package", {"Saque em dinheiro": "money-wavy", "Não identificado": "question"}]];
const CATS_R70 = [["Salário", "", "#3F8A14", ["Salário", "Adiantamento", "Horas extras", "Comissão", "Bônus e PLR"], "briefcase", {"Salário": "briefcase", "Adiantamento": "calendar-check", "Horas extras": "clock", "Comissão": "percent", "Bônus e PLR": "trophy"}], ["13º, férias e rescisão", "", "#0B8A6F", ["13º salário", "Férias", "Rescisão"], "calendar-star", {"13º salário": "calendar-star", "Férias": "umbrella-simple", "Rescisão": "file-text"}], ["Benefícios", "", "#F2416B", ["Vale-alimentação", "Vale-refeição", "Vale-transporte", "Auxílios"], "ticket", {"Vale-alimentação": "shopping-cart", "Vale-refeição": "fork-knife", "Vale-transporte": "bus", "Auxílios": "hand-coins"}], ["Renda extra", "", "#E5A100", ["Freelas e bicos", "Aluguel recebido"], "lightning", {"Freelas e bicos": "hammer", "Aluguel recebido": "key"}], ["Vendas", "", "#E36A2E", ["Produtos", "Serviços", "Usados"], "hand-coins", {"Produtos": "package", "Serviços": "wrench", "Usados": "recycle"}], ["Retirada do MEI", "", "#6D5FD9", [], "storefront", {}], ["Rendimentos", "", "#0B8A6F", ["Poupança", "Juros e dividendos"], "trend-up", {"Poupança": "piggy-bank", "Juros e dividendos": "chart-line-up"}], ["Reembolsos", "", "#2F7BE5", ["Reembolso", "Estorno", "Rateio de conta"], "arrow-u-up-left", {"Reembolso": "arrow-u-up-left", "Estorno": "arrow-counter-clockwise", "Rateio de conta": "users"}], ["Presentes recebidos", "", "#F2B705", [], "gift", {}], ["Restituição do IR", "", "#6D4C41", [], "receipt", {}], ["Saque-aniversário FGTS", "", "#2F7BE5", [], "coins", {}], ["Pensão e ajuda recebida", "", "#C2185B", [], "users-three", {}], ["Outras entradas", "", "#9196A1", [], "money", {}]];

// de-para das categorias da v67 para a v70: [categoria nova, subcategoria nova]; sem subcategoria = mantém a antiga; '*' = qualquer outra
const MAPA_V70 = (() => {
  const CA = 'Casa', CC = 'Contas da casa', ME = 'Mercado', RE = 'Restaurantes e delivery', TR = 'Transporte', ED = 'Educação', LZ = 'Lazer', VI = 'Viagens', AS = 'Assinaturas', BE = 'Beleza e cuidados', EL = 'Eletrônicos', PR = 'Presentes e festas', PE = 'Pets', DO = 'Doações e ajuda', DV = 'Dívidas e juros', SE = 'Seguros', GI = 'Guardar e investir';
  return {
    'Moradia': { 'Impostos e taxas': [CA, 'IPTU'], 'Reparos e consertos': [CA, 'Reparos e manutenção'], 'Reparos e concertos': [CA, 'Reparos e manutenção'], 'Jardinagem e terreno': [CA, 'Jardim e terreno'], 'Financiamento / aluguel': [CA, 'Financiamento'], '*': [CA] },
    'Contas e serviços': { 'Telefonia': [CC, 'Celular e telefone'], 'Assinaturas': [AS, ''], '*': [CC] },
    'Alimentação e supermercado': { 'Alimentação fora': [RE, 'Restaurante'], 'Delivery': [RE, 'Delivery'], '*': [ME] },
    'Saúde': { 'Medicamentos': ['Saúde', 'Farmácia e remédios'], '*': ['Saúde'] },
    'Veículos e transporte': { 'Manutenção': [TR, 'Manutenção e revisão'], 'Documentação': [TR, 'IPVA e licenciamento'], 'Seguro': [SE, 'Veículo'], 'Limpeza': [TR, 'Lavagem'], 'Acessórios': [TR, 'Acessórios do veículo'], 'Estacionamento e pedágios': [TR, 'Estacionamento e pedágio'], 'Uber e ônibus': [TR, 'Uber e táxi'], '*': [TR] },
    'Educação': { 'Mensalidades': [ED, 'Escola'], 'Mensalidade': [ED, 'Escola'], 'Materiais': [ED, 'Material escolar'], 'Cursos e capacitação': [ED, 'Cursos'], '*': [ED] },
    'Limpeza e organização': { 'Lavanderia': [CA, 'Lavanderia'], 'Organização': [CA, 'Utensílios domésticos'], '*': [CA, 'Produtos de limpeza'] },
    'Cuidados pessoais e beleza': { 'Cabelo': [BE, 'Cabelo e barbearia'], 'Barbear e depilação': [BE, 'Cabelo e barbearia'], 'Estética': [BE, 'Depilação e estética'], '*': [BE] },
    'Vestuário': { 'Roupas íntimas': ['Vestuário', 'Roupa íntima'], 'Acessórios': ['Vestuário', 'Bolsas e acessórios'], '*': ['Vestuário'] },
    'Eletrônicos e tecnologia': { 'Televisores': [EL, 'TV e áudio'], 'Áudio': [EL, 'TV e áudio'], 'Celulares': [EL, 'Celular'], 'Computadores': [EL, 'Computador'], 'Acessórios eletrônicos': [EL, 'Acessórios'], '*': [EL] },
    'Presentes e comemorações': { 'Datas especiais': [PR, 'Aniversários e festas'], 'Festas e comemorações': [PR, 'Aniversários e festas'], 'Doações': [DO, 'Doações'], '*': [PR] },
    'Lazer e entretenimento': { 'Cinema e eventos': [LZ, 'Cinema, shows e eventos'], 'Viagens': [VI, ''], '*': [LZ] },
    'Animais de estimação': { 'Alimentação': [PE, 'Ração'], 'Higiene': [PE, 'Banho e tosa'], 'Medicamentos': [PE, 'Remédios do pet'], 'Acessórios': [PE, 'Acessórios do pet'], '*': [PE] },
    'Dívidas e compromissos financeiros': { 'Juros de empréstimo e parcelamento': [DV, 'Juros e multas'], 'Tarifas e seguros': [DV, 'Tarifas bancárias'], 'Limite do cartão': [DV, 'Cartão e Pix no crédito'], 'Pix no crédito': [DV, 'Cartão e Pix no crédito'], 'Acordos e negociações': [DV, 'Acordos e renegociações'], 'Outras dívidas': [DV, 'Acordos e renegociações'], '*': [DV] },
    'Reservas e investimentos': { 'Objetivos familiares': [GI, 'Objetivos da família'], '*': [GI] },
  };
})();
const MAPA_R70 = { '13º e férias': '13º, férias e rescisão' };
function mapeiaCat70(tipo, cat, sub) {
  cat = cat || ''; sub = sub || '';
  if (tipo === 'receita') return ['receita', MAPA_R70[cat] || cat, sub];
  if (tipo !== 'despesa' && tipo !== 'pagdivida') return [tipo, cat, sub];
  const m = MAPA_V70[cat]; if (!m) return [tipo, cat, sub];
  const r = m[sub] || m['*'], c2 = r[0], s2 = r.length > 1 ? r[1] : sub;
  // subcategoria que ficou em outra categoria (ex.: regra antiga "Moradia › Energia elétrica"): vai para a única categoria nova que tem esse nome
  const def = CATS_D70.find(x => x[0] === c2);
  if (s2 && def && !def[3].includes(s2)) { const outra = CATS_D70.filter(x => x[3].includes(s2)); if (outra.length === 1) return [tipo, outra[0][0], s2]; }
  return [tipo, c2, s2];
}
P.SEED_RULES = P.SEED_RULES.map(r => { const [tipo, cat, sub] = mapeiaCat70(r.tipo, r.cat, r.sub); return Object.assign({}, r, { tipo, cat, sub }); });
const mkCat70 = ([nome, e, cor, subs, grupo, k, i, si]) => ({ nome, e, cor, subs: subs.slice(), i, grupo, k, si: Object.assign({}, si) });
const mkRec70 = ([nome, e, cor, subs, i, si]) => ({ nome, e, cor, subs: subs.slice(), i, si: Object.assign({}, si) });
const SUB_IC = {"Moradia|Luz": "bolt", "Moradia|Água": "droplet", "Moradia|Gás de cozinha": "flame", "Moradia|Internet": "wifi", "Moradia|Manutenção e reforma": "hammer", "Moradia|Manutenção externa": "hammer", "Moradia|IPTU": "building", "Transporte|Combustível": "gas-station", "Transporte|Manutenção": "tool", "Transporte|Pneus": "steering-wheel", "Transporte|Lavagem": "droplets", "Transporte|IPVA e licenciamento": "license", "Transporte|Seguro": "shield-check", "Transporte|Estacionamento e pedágio": "parking", "Transporte|Uber e ônibus": "bus", "Saúde|Plano de saúde": "shield-heart", "Celular e assinaturas|Recarga e plano": "device-mobile", "Celular e assinaturas|Streaming": "player-play", "Celular e assinaturas|Apps": "apps", "Comer fora|Bebidas": "beer", "Roupas e calçados|Roupas": "shirt", "Roupas e calçados|Calçados": "shoe", "Roupas e calçados|Roupas íntimas": "sock", "Beleza e cuidados|Perfumes": "perfume", "Beleza e cuidados|Maquiagem": "brush", "Beleza e cuidados|Cremes": "bottle", "Beleza e cuidados|Cabelo e barba": "scissors", "Beleza e cuidados|Manicure": "hand-finger", "Casa e eletro|Utensílios": "cooker", "Casa e eletro|Limpeza": "vacuum-cleaner", "Casa e eletro|Decoração": "lamp", "Eletrônicos|Aparelho de celular": "device-mobile", "Eletrônicos|TV e games": "device-tv", "Pets|Ração": "bone", "Pets|Veterinário": "stethoscope", "Pets|Brinquedos e acessórios": "paw", "Presentes|Presentes": "gift", "Presentes|Doações": "heart-handshake", "Empréstimos|Limite do cartão": "credit-card", "Empréstimos|Pix no crédito": "credit-card-pay", "Empréstimos|Outros empréstimos": "building-bank", "Financiamentos|Casa": "home-dollar", "Financiamentos|Carro": "car", "Financiamentos|Moto": "motorbike", "Juros e tarifas|Juros por atraso": "alert-triangle", "Juros e tarifas|Juros do Pix no crédito": "percentage", "Juros e tarifas|Tarifas": "receipt", "Juros e tarifas|Seguro do cartão": "shield-check", "Juros e tarifas|IOF": "receipt-tax", "Juros e tarifas|Taxa da maquininha": "receipt", "MEI|Aporte": "building-store", "MEI|DAS": "receipt-tax", "Lazer|Passeios": "trees", "Lazer|Viagens": "plane", "Lazer|Eventos": "ticket", "Contas da casa|Gás de cozinha": "flame", "Banco|Taxa da maquininha": "receipt", "Casa|Financiamento": "home-dollar", "Casa|Parcela do vendedor": "file-dollar", "Contas da casa|Água": "droplet", "Contas da casa|Luz": "bolt", "Contas da casa|Internet": "wifi", "Contas da casa|Celular": "device-mobile", "Mercado e padaria|Mercado": "basket", "Mercado e padaria|Padaria": "bread", "Mercado e padaria|Açougue": "meat", "Mercado e padaria|Produtos de limpeza": "spray", "Comer fora|Restaurante": "chef-hat", "Comer fora|Delivery": "moped", "Comer fora|Lanches e sorvete": "burger", "Comer fora|Marmita": "bowl-spoon", "Carro|Gasolina": "gas-station", "Carro|Troca de óleo": "engine", "Carro|Pneus": "steering-wheel", "Carro|Consertos": "tool", "Carro|Limpeza do carro": "droplets", "Saúde|Farmácia": "pill", "Saúde|Consultas e exames": "stethoscope", "Saúde|Dentista": "dental", "Vestuário|Roupas": "shirt", "Vestuário|Calçados": "shoe", "Vestuário|Roupas íntimas": "sock", "Beleza|Perfumes": "perfume", "Beleza|Maquiagem": "brush", "Beleza|Cremes e cuidados": "bottle", "Beleza|Corte de cabelo": "scissors", "Beleza|Barba": "razor", "Beleza|Manicure": "hand-finger", "Casa e eletro|Eletrodomésticos": "fridge", "Casa e eletro|Utensílios de cozinha": "cooker", "Casa e eletro|Móveis": "sofa", "Casa e eletro|Ferramentas e reforma": "hammer", "Casa e eletro|Equipamentos de limpeza": "vacuum-cleaner", "Eletrônicos|Celular": "device-mobile", "Eletrônicos|Acessórios": "headphones", "Eletrônicos|Consertos": "tool", "Eletrônicos|TV e acessórios": "device-tv", "Eletrônicos|Games": "device-gamepad-2", "Eletrônicos|Computador": "device-desktop", "Assinaturas|Streaming": "player-play", "Assinaturas|Apps": "apps", "Impostos e taxas|IPTU": "building", "Impostos e taxas|IPVA": "car", "Impostos e taxas|Licenciamento": "license", "Impostos e taxas|Seguro": "shield-check", "Banco|Tarifas": "receipt", "Banco|Juros": "percentage", "Dívidas|Parcela de empréstimo": "calendar-dollar"};

Object.assign(ICON_CAT, {"Contas e serviços":"bulb","Alimentação e supermercado":"shopping-cart","Veículos e transporte":"car","Limpeza e organização":"spray","Cuidados pessoais e beleza":"sparkles","Eletrônicos e tecnologia":"device-laptop","Presentes e comemorações":"gift","Lazer e entretenimento":"movie","Animais de estimação":"paw","Dívidas e compromissos financeiros":"building-bank","Reservas e investimentos":"lifebuoy"}, {'Reservas e investimentos':'lifebuoy','Eletrônicos e tecnologia':'device-laptop'});
Object.assign(SUB_IC, {"Moradia|Financiamento / aluguel":"home-dollar","Moradia|Impostos e taxas":"receipt-tax","Moradia|Móveis":"sofa","Moradia|Utensílios domésticos":"tools-kitchen","Moradia|Eletrodomésticos":"plug","Moradia|Decoração":"lamp","Moradia|Reparos e consertos":"hammer","Moradia|Jardinagem e terreno":"plant-2","Contas e serviços|Energia elétrica":"bolt","Contas e serviços|Água e esgoto":"droplet","Contas e serviços|Gás":"flame","Contas e serviços|Internet":"wifi","Contas e serviços|Telefonia":"phone-call","Contas e serviços|Assinaturas":"tv-play","Alimentação e supermercado|Supermercado":"shopping-cart","Alimentação e supermercado|Açougue":"meat","Alimentação e supermercado|Padaria":"bread","Alimentação e supermercado|Alimentação fora":"burger","Alimentação e supermercado|Delivery":"moped","Saúde|Consultas":"stethoscope","Saúde|Dentista":"dental","Saúde|Exames":"microscope","Saúde|Medicamentos":"pill","Saúde|Tratamentos":"first-aid-kit","Saúde|Plano de saúde":"heartbeat","Veículos e transporte|Combustível":"gas-station","Veículos e transporte|Manutenção":"tool","Veículos e transporte|Documentação":"license","Veículos e transporte|Seguro":"shield-check","Veículos e transporte|Limpeza":"droplets","Veículos e transporte|Acessórios":"headphones","Veículos e transporte|Pneus":"tire","Veículos e transporte|Estacionamento e pedágios":"parking","Veículos e transporte|Uber e ônibus":"bus","Educação|Mensalidades":"school","Educação|Materiais":"book","Educação|Cursos":"certificate","Educação|Capacitação":"brain","Limpeza e organização|Produtos de limpeza":"spray","Limpeza e organização|Lavanderia":"wash-machine","Limpeza e organização|Acessórios de limpeza":"brush","Limpeza e organização|Organização":"folder","Limpeza e organização|Equipamentos de limpeza":"vacuum-cleaner","Cuidados pessoais e beleza|Perfumes":"perfume","Cuidados pessoais e beleza|Cremes e hidratantes":"droplets","Cuidados pessoais e beleza|Cabelo":"scissors","Cuidados pessoais e beleza|Cosméticos":"brush","Cuidados pessoais e beleza|Barbear e depilação":"razor","Cuidados pessoais e beleza|Estética":"massage","Cuidados pessoais e beleza|Cabeleireiro":"scissors","Vestuário|Roupas":"shirt","Vestuário|Roupas íntimas":"sock","Vestuário|Calçados":"shoe","Vestuário|Acessórios":"diamond","Vestuário|Ajustes e consertos":"scissors","Eletrônicos e tecnologia|Televisores":"device-tv","Eletrônicos e tecnologia|Streaming e acessórios":"apps","Eletrônicos e tecnologia|Celulares":"device-mobile","Eletrônicos e tecnologia|Computadores":"device-desktop","Eletrônicos e tecnologia|Áudio":"headphones","Eletrônicos e tecnologia|Acessórios eletrônicos":"plug","Presentes e comemorações|Presentes":"gift","Presentes e comemorações|Natal":"christmas-tree","Presentes e comemorações|Datas especiais":"heart","Presentes e comemorações|Festas e comemorações":"confetti","Presentes e comemorações|Doações":"heart-handshake","Lazer e entretenimento|Cinema e eventos":"ticket","Lazer e entretenimento|Passeios":"map-pin","Lazer e entretenimento|Viagens":"plane","Lazer e entretenimento|Hobbies":"palette","Lazer e entretenimento|Restaurantes":"tools-kitchen-2","Animais de estimação|Alimentação":"bone","Animais de estimação|Higiene":"bath","Animais de estimação|Veterinário":"stethoscope","Animais de estimação|Medicamentos":"pill","Animais de estimação|Acessórios":"paw","Dívidas e compromissos financeiros|Empréstimos":"building-bank","Dívidas e compromissos financeiros|Financiamentos":"home-dollar","Dívidas e compromissos financeiros|Acordos e negociações":"heart-handshake","Dívidas e compromissos financeiros|Juros e multas":"percentage","Dívidas e compromissos financeiros|Outras dívidas":"credit-card","Dívidas e compromissos financeiros|Limite do cartão":"credit-card","Dívidas e compromissos financeiros|Pix no crédito":"arrows-exchange","Dívidas e compromissos financeiros|Juros por atraso":"percentage","Dívidas e compromissos financeiros|Juros do Pix no crédito":"percentage","Dívidas e compromissos financeiros|Juros de empréstimo":"percentage","Dívidas e compromissos financeiros|Juros de parcelamento":"percentage","Dívidas e compromissos financeiros|IOF":"percentage","Dívidas e compromissos financeiros|Tarifas":"receipt","Dívidas e compromissos financeiros|Seguro do cartão":"shield-check","Dívidas e compromissos financeiros|Taxa da maquininha":"percentage","Reservas e investimentos|Reserva de emergência":"lifebuoy","Reservas e investimentos|Poupança":"pig","Reservas e investimentos|Investimentos":"trending-up","Reservas e investimentos|Objetivos familiares":"flag","MEI|Aporte":"arrow-up-right","MEI|DAS":"receipt-tax"});
const LIB_IC = [["Casa",[["home","casa lar"],["sofa","sofa movel moveis sala"],["bed","cama quarto dormir"],["bath","banho banheira banheiro"],["bulb","luz lampada energia"],["bolt","luz energia eletricidade raio"],["droplet","agua gota"],["flame","gas fogo"],["wifi","internet wifi"],["fridge","geladeira eletrodomestico"],["wash-machine","maquina lavar roupa lavanderia"],["vacuum-cleaner","aspirador limpeza"],["cooker","fogao panela cozinha"],["tools-kitchen","utensilios cozinha talher"],["hammer","ferramenta reforma martelo"],["paint","tinta pintura reforma"],["plant-2","planta jardim"],["key","chave aluguel"],["armchair","poltrona cadeira sofa"],["building","predio apartamento edificio"],["plug","tomada plug eletrodomestico energia"],["door","porta entrada"],["window","janela vidro esquadria"],["lamp","luminaria abajur luz"],["bucket","balde limpeza"],["garage","garagem portao"],["stairs","escada degrau"],["paint-roller","rolo tinta pintura reforma"],["ladder","escada reforma obra"],["drill","furadeira ferramenta obra"],["saw","serra serrote ferramenta"],["toolbox","caixa ferramentas conserto"],["solar-panel","painel solar energia"],["air-conditioning","ar condicionado clima"],["thermometer","termometro temperatura febre"],["faucet","torneira agua encanamento"],["shower","chuveiro banho"],["toilet","vaso sanitario banheiro"],["towel","toalha banho"],["microwave","microondas eletrodomestico"],["blender","liquidificador batedeira"],["fan","ventilador ar clima"]]],["Comida",[["shopping-cart","mercado supermercado compras"],["basket","cesta mercado feira"],["bread","pao padaria"],["meat","carne acougue churrasco"],["egg","ovo"],["apple","fruta maca hortifruti"],["carrot","legume verdura feira"],["cheese","queijo frios"],["milk","leite"],["coffee","cafe cafeteria"],["pizza","pizza"],["burger","lanche hamburguer"],["ice-cream-2","sorvete"],["bowl-spoon","marmita comida prato"],["glass-full","bebida suco"],["beer","cerveja bar bebida"],["cake","bolo doce festa aniversario"],["chef-hat","restaurante cozinheiro"],["tools-kitchen-2","talher garfo faca restaurante"],["salad","salada verdura legumes"],["fries","batata frita lanche"],["wine","vinho taça bebida"],["water-bottle","garrafa agua bebida"],["cooking-pot","panela cozinha"],["pan","frigideira cozinha"],["croissant","croissant padaria pao"]]],["Transporte",[["car","carro veiculo"],["gas-station","gasolina combustivel posto"],["steering-wheel","pneu volante"],["engine","oleo motor mecanico"],["tool","conserto oficina ferramenta"],["droplets","lavagem lava jato limpeza"],["parking","estacionamento"],["road","pedagio estrada viagem"],["bus","onibus transporte"],["motorbike","moto"],["bike","bicicleta"],["train","trem metro"],["plane","aviao viagem passagem"],["map-pin","local lugar"],["moped","moto scooter entrega"],["taxi","taxi uber app corrida"],["car-wash","lavagem lava rapido limpeza carro"],["tire","pneu roda borracharia"],["car-key","chave carro documento"],["ambulance","ambulancia saude emergencia"],["truck","caminhao frete mudanca entrega"],["ship","navio barco balsa viagem"],["subway","metro trem"],["traffic-cone","cone obra transito"],["scooter","patinete scooter"],["gas-pump","bomba posto gasolina"],["battery-car","carro eletrico recarga"],["bus-stop","ponto onibus passagem"],["road-sign","placa transito multa"]]],["Saúde",[["heartbeat","saude coracao"],["pill","remedio farmacia"],["stethoscope","medico consulta exame"],["dental","dentista dente"],["vaccine","vacina injecao"],["eyeglass","oculos otica"],["first-aid-kit","primeiros socorros"],["brain","psicologo terapia"],["massage","massagem fisioterapia"],["dumbbell","academia musculacao"],["run","corrida esporte"],["yoga","yoga pilates"],["shield-check","protecao seguro"],["bandage","curativo band aid machucado"],["syringe","seringa injecao vacina"],["microscope","microscopio exame laboratorio"],["hospital","hospital clinica pronto socorro"],["scale","balanca peso nutricao dieta"],["eye","olho visao oculista"],["wheelchair","cadeira rodas acessibilidade"],["bottle-pill","remedio frasco farmacia"],["shield-heart","plano de saude convenio"]]],["Beleza e roupas",[["sparkles","beleza brilho"],["perfume","perfume"],["brush","maquiagem pincel"],["bottle","creme hidratante frasco"],["scissors","cabelo corte tesoura"],["razor","barba barbeador"],["hand-finger","unha manicure"],["shirt","roupa camiseta"],["hanger","roupa cabide vestuario"],["shoe","calcado tenis sapato"],["sock","meia roupa intima cueca lingerie"],["jacket","jaqueta casaco"],["diamond","joia acessorio"],["device-watch","relogio"],["dress","vestido roupa feminina"],["handbag","bolsa acessorio"],["sneaker","tenis calcado esporte"]]],["Lazer",[["device-tv","tv televisao"],["movie","cinema filme"],["music","musica show"],["device-gamepad-2","videogame game jogo"],["ticket","ingresso evento"],["confetti","festa"],["beach","praia ferias"],["tent","camping acampamento"],["ball-football","futebol esporte"],["swimming","natacao piscina"],["balloon","aniversario festa balao"],["camera","foto camera"],["photo","foto imagem"],["headphones","fone musica podcast"],["palette","tintas arte"],["popcorn","pipoca cinema"],["mountain","montanha trilha camping"],["video","video filmadora cinema"]]],["Família e pets",[["users","familia pessoas"],["baby-carriage","bebe filho"],["baby-bottle","bebe mamadeira"],["dog","cachorro pet"],["cat","gato pet"],["paw","pet animal"],["bone","cachorro racao pet"],["fish","peixe pet"],["gift","presente"],["heart","amor casal"],["friends","amigos"],["heart-handshake","doacao ajuda dizimo igreja"],["diaper","fralda bebe"],["family","familia casal pais filhos"]]],["Educação e trabalho",[["school","escola faculdade estudo"],["backpack","mochila material escolar"],["book","livro"],["books","livros curso"],["pencil","material escolar lapis"],["certificate","curso certificado"],["briefcase","trabalho salario"],["tie","trabalho roupa social"],["id","documento"],["printer","impressora xerox"],["device-laptop","notebook computador"],["device-desktop","computador pc"],["file","arquivo documento"],["folder","pasta arquivos"],["license","licenca cnh habilitacao"],["list-check","checklist tarefas"],["ruler","regua material escolar"],["notebook","caderno anotacoes material"],["graduation-cap","formatura faculdade curso"],["globe","idiomas mundo internet"],["id-badge","crachá identidade documento"],["clipboard","prancheta lista tarefa"],["presentation","apresentacao palestra curso"]]],["Dinheiro",[["coin","dinheiro moeda"],["coins","moedas troco"],["cash","dinheiro nota"],["wallet","carteira"],["credit-card","cartao credito"],["pig-money","cofrinho poupanca"],["home-dollar","financiamento casa"],["receipt","recibo conta boleto"],["receipt-tax","imposto taxa"],["percentage","juros porcentagem"],["calculator","calculadora"],["chart-pie","grafico"],["trending-up","rendimento investimento"],["trending-down","divida queda"],["building-bank","banco"],["report-money","relatorio dinheiro"],["chart-line","grafico linha evolucao"],["file-dollar","documento boleto cobranca"],["arrows-exchange","troca transferencia"],["credit-card-pay","pagamento cartao"],["chart-bar","grafico barras"],["pig","porquinho cofrinho"],["calendar-dollar","vencimento data conta"],["discount","desconto promocao"],["safe","cofre seguranca"],["shield-dollar","seguro protecao financeira"],["qr-code","qr pix pagamento"],["barcode","codigo barras boleto"],["atm","caixa eletronico saque banco"],["invoice","fatura boleto nota fiscal"],["chart-candle","bolsa acoes investimento grafico"],["chart-arrows","rentabilidade crescimento"],["bitcoin","cripto bitcoin"],["coin-stack","moedas economia poupanca"],["lifebuoy","reserva emergencia salva vidas"],["target","meta objetivo alvo"]]],["Outros",[["package","outros pacote encomenda"],["shopping-bag","compras sacola variedades"],["building-store","loja comercio"],["truck-delivery","entrega frete"],["phone","telefone"],["mail","correio"],["calendar","calendario data"],["clock","hora relogio"],["umbrella","seguro guarda chuva"],["lock","seguranca"],["star","favorito"],["flag","meta objetivo"],["recycle","reciclagem"],["trash","lixo"],["dots","outros"],["player-pause","pausar"],["help-circle","ajuda duvida"],["sun","sol dia calor"],["moon","lua noite"],["repeat","repetir recorrente"],["calendar-event","evento agenda"],["arrow-down-left","seta entrada recebido"],["arrow-up-right","seta saida enviado"],["upload","enviar subir"],["plus","mais adicionar"],["list","lista"],["settings","configuracao ajustes"],["chevron-left","seta esquerda voltar"],["chevron-right","seta direita avancar"],["x","fechar cancelar"],["search","buscar pesquisa lupa"],["cloud","nuvem"],["cloud-off","nuvem offline"],["refresh","atualizar sincronizar"],["logout","sair"],["user","pessoa usuario perfil"],["calendar-repeat","calendario recorrente mensal"],["download","baixar"],["alert-triangle","alerta atencao"],["check","certo confirmado"],["link","link ligacao"],["apps","apps aplicativos"],["circle-check","ok concluido"],["cloud-download","baixar nuvem"],["device-floppy","salvar disquete"],["hourglass","tempo espera prazo"],["player-play","play iniciar"],["tag","etiqueta preco"],["location-pin","local endereco mapa viagem"],["tools-wrench","chave inglesa conserto manutencao"],["calendar-heart","data especial aniversario evento"],["luggage","mala viagem bagagem"],["passport","passaporte documento viagem"],["hotel","hotel hospedagem viagem"],["archive","arquivar guardar"],["archive-off","desarquivar"]]],["Contas e serviços",[["device-mobile","celular telefone aparelho"],["device-mobile-message","mensagem celular sms"],["phone-call","telefone ligacao telefonia"],["satellite","antena tv assinatura parabolica"],["tv-play","streaming assinatura filme serie"],["music-note","musica assinatura spotify"],["newspaper","jornal revista assinatura"],["cloud-lock","nuvem armazenamento assinatura app"],["gas-cylinder","botijao gas cozinha"],["recycle-bin","lixo coleta taxa limpeza"]]],["Limpeza",[["spray","spray produto limpeza"]]],["Presentes",[["christmas-tree","natal arvore festa"],["gift-box","presente embrulho"],["fireworks","fogos ano novo festa comemoracao"],["cake-2","bolo aniversario festa"],["champagne","brinde champanhe festa"],["trophy","premio conquista trofeu"]]]];
const CORES_IC = ['#6D5FD9', '#2F7BE5', '#0E9AA7', '#11935A', '#7FAE3A', '#E0A100', '#F08C00', '#E36A2E', '#D6404A', '#D2487A', '#8D6E63', '#607D8B'];
const TIPOS = { despesa: 'Despesa', receita: 'Entrada', entdivida: 'Entrada que é dívida', transf: 'Transferência entre contas', pagdivida: 'Pagamento de fatura/dívida', neutro: 'Ignorar', };

function seed() {
  const A = (id, nome, dono, tipo, banco, extra = {}) => Object.assign({ id, nome, dono, tipo, banco, chaves: [], upd: 1 }, extra);
  return {
    v: 1, eu: null, criado: Date.now(),
    pessoas: [],
    contas: [],
    cats: {
      despesa: CATS_D70.map(mkCat70),
      receita: CATS_R70.map(mkRec70),
      entdivida: CATS_ENTDIV.map(([nome, e, cor]) => ({ nome, e, cor, subs: [], i: ICON_CAT[nome] })),
    },
    regras: P.SEED_RULES.map(r => Object.assign({ upd: 1 }, r)),
    mig: 12, orc: {}, orcUpd: {}, tx: [], contratos: [], fixas: [], metas: [], meiChaves: [], meis: [], ultimoBackup: null, mud: 0,
  };
}
function load() { try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch (e) { storageOk = false; return null; } }
let S = load() || seed();
// atualiza dados de versões anteriores sem mexer no que a pessoa já criou
function migra() {
  if ((S.mig || 1) < 2) migra2();
  if (S.mig < 3) migra3();
  if (S.mig < 4) migra4();
  if (S.mig < 5) { const temK = new Set(S.regras.map(r => P.norm(r.k))); for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
    for (const [nome, e, cor] of CATS_REC) if (!S.cats.receita.some(c => c.nome === nome)) S.cats.receita.splice(Math.max(0, S.cats.receita.length - 1), 0, { nome, e, cor, subs: [] }); S.mig = 5; salvaLocal(); }
  if (S.mig < 6) { const pad = seed().contas; for (const c of S.contas) { const o = pad.find(x => x.id === c.id); if (!o) continue; if (o.pagaPor && !c.pagaPor && conta(o.pagaPor)) c.pagaPor = o.pagaPor; if (o.pagChaves && !c.pagChaves) c.pagChaves = o.pagChaves; }
    for (const c of S.contas) if (c.tipo === 'invest' && !c.daConta) { const m = S.contas.find(x => x.tipo === 'conta' && x.dono === c.dono && P.norm(x.banco) === P.norm(c.banco)); if (m) c.daConta = m.id; }
    S.mig = 6; salvaLocal(); }
  if (S.mig < 7) migra7();
  if (S.mig < 8) migra8();
  if (S.mig < 9) { const seedK = new Set(S.regras.map(r => P.norm(r.k))); for (const r of P.SEED_RULES) if (!seedK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r)); reaplicaRegras(); S.mig = 9; salvaLocal(); }
  if (S.mig < 10) { const agora = Date.now(); { const seedK = new Set(S.regras.map(r => P.norm(r.k))); for (const r of P.SEED_RULES) if (!seedK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r)); }
    for (const t of S.tx.slice()) { if (t.del || t.travado || t.cofre || !ehCapital(t.desc) || /^esp\|/.test(t.id)) continue; const c = conta(t.conta); if (!c || c.tipo !== 'conta') continue;
      const cl = P.classify({ desc: t.desc, valor: t.valor }, c, S.regras, S.pessoas);
      if (cl.cat === 'Investimento') { Object.assign(t, { tipo: 'transf', cat: 'Investimento', sub: '', upd: agora }); espelhaInvest(t, c, agora); }
      else if (cl.cat === 'Rendimentos' && !t.cat) Object.assign(t, { tipo: 'receita', cat: 'Rendimentos', sub: '', upd: agora }); }
    S.mig = 10; salvaLocal(); }
  if (S.mig < 11) { const agora = Date.now(), byId = new Map(S.tx.map(t => [t.id, t]));
    for (const t of S.tx) { if (t.del) continue;
      if (t.espTransf && t.palpite) { t.del = true; t.upd = agora; const o = byId.get(t.espTransf); if (o && o.par === t.id) { delete o.par; delete o.palpite; o.upd = agora; } continue; }
      if (t.peloValor && !t.travado) { delete t.peloValor; const o = t.par && byId.get(t.par); if (o) { delete o.par; delete o.peloValor; if (!o.travado) Object.assign(o, { tipo: o.valor < 0 ? 'despesa' : 'receita', cat: '', sub: '' }); o.upd = agora; }
        delete t.par; Object.assign(t, { tipo: t.valor < 0 ? 'despesa' : 'receita', cat: '', sub: '', upd: agora }); continue; }
      if (t.par && t.par !== 'fora' && !t.paraConta && !t.manual) { const o = byId.get(t.par); if (o && !o.espTransf && !o.paraConta && !o.manual) { delete t.par; delete o.par; t.upd = o.upd = agora; } } }
    reaplicaRegras(); S.mig = 11; salvaLocal(); }
  meisSync(false);
  P.leitores = S.leitores || {};
  if (S.mig < 12) migra12();
  if (S.mig < 13) migra13();
  if (S.mig < 14) migra14();
  if (S.mig < 15) migra15();
  if (S.mig < 16) migra16();
  if (S.mig < 17) migra17();
  if (S.mig < 18) migra18();
  if (S.mig < 19) migra19();
  if (S.mig < 20) migra20();
  if (S.mig < 21) migra21();
  if (S.mig < 22) migra22();
  if (S.mig < 23) migra23();
  { const agora = Date.now(); let k = 0; for (const t of S.tx) if (!t.del && contaMorta(t.conta)) { t.del = true; t.upd = agora; k++; } if (k) { console.log('lançamentos de conta apagada:', k); salvaLocal(); } try { if (baixaContratos()) salvaLocal(); } catch (e) { console.warn(e); } }
  if (S.mig < 24) { const j = (S.cats.despesa || []).find(c => c.nome === 'Juros e tarifas'); if (j && !j.subs.includes('Juros de empréstimo e parcelamento')) j.subs.splice(3, 0, 'Juros de empréstimo e parcelamento'); S.mig = 24; salvaLocal(); }
  if (S.mig < 25) migra25();
  if (S.mig < 26) migra26();
  if (S.mig < 27) migra27();
  if (S.mig < 28) migra28();
  if (S.mig < 29) { try { ligaParcelas(); } catch (e) { console.warn(e); } S.mig = 29; salvaLocal(); }
  if (S.mig < 30) migra30(); // v68.9: parcelas da mesma compra ficam ligadas (código da compra)
  if (S.mig < 31) migra31(); // v70.3: regras prontas novas (juros do cheque especial) e MEIs em lista
  try { regrasNaCategoriaViva(); } catch (e) { console.warn(e); }
  try { JUNTOU = 0; const a = conciliaFaturas(), b = pareiaTransf(), j = jurosPixCredito(); if (a || b || j) salvaLocal(); if (JUNTOU) setTimeout(() => toast(JUNTOU + (JUNTOU > 1 ? ' transferências duplicadas foram juntadas' : ' transferência duplicada foi juntada') + ' (banco que lança no próximo dia útil)'), 1200); } catch (e) { console.warn(e); }
  try { if (!SNAP) snapTudo(); } catch (e) { console.warn(e); }
}
// v70.9: regra pronta que aponta para uma categoria padrão que vocês juntaram ou renomearam (ex.: Mercado → Compras)
// passa para a categoria que ficou com o mesmo papel; assim o app não volta a criar a categoria antiga
function regrasNaCategoriaViva() {
  const L = (S.cats && S.cats.despesa) || [], tem = new Set(L.map(c => c.nome)), ag = Date.now();
  for (const r of S.regras || []) { if (r.user || (r.tipo || 'despesa') !== 'despesa' || !r.cat || tem.has(r.cat)) continue;
    const d = CATS_D70.find(x => x[0] === r.cat), viva = d && L.find(c => c.k === d[5]); if (viva) { r.cat = viva.nome; r.upd = ag; } }
}
// regras sem sentido: "usar sempre" num gasto tinha marcado também o dinheiro que ENTRAVA com o mesmo nome (ex.: Pix do marido
// para a esposa virou "Aporte no MEI" e abatia o total gasto). Regras passam a valer só no mesmo sentido, e o que foi marcado errado volta
function migra16() {
  const ag = Date.now(), SIN = { despesa: -1, pagdivida: -1, receita: 1, entdivida: 1 };
  for (const r of S.regras) if (r.user && !r.sinal && SIN[r.tipo]) r.sinal = SIN[r.tipo];
  const n = corrigeEntradasComoGasto(ag);
  S.mig = 16; salvaLocal();
  if (n.n) setTimeout(() => toast(`Corrigi ${n.n} lançamento(s) de Pix entre vocês que estavam como gasto (${brl(n.v)})`), 1500);
}
// Pix no crédito para vocês (parcelas no cartão) que uma regra "usar sempre" tinha virado gasto: volta a ser dívida do limite
function pixCreditoFamilia(t) {
  if (t.del || t.valor >= 0 || t.tipo === 'pagdivida') return false;
  const c = conta(t.conta); if (!c || !ehCart(c)) return false;
  return P.classify({ desc: t.desc, valor: t.valor, fitid: '' }, c, [], S.pessoas).auto === 'limite';
}
// MEI pelo sentido (entrada do MEI que estava como gasto vira "Retirada do MEI") e parcelas pagas ligadas ao pagamento, com desconto ou juros
// categoria Educação (cursos online, escola, livros)
// versão 48: categorias em 3 grupos (Essenciais, Estilo de vida, Financeiro), nomes novos, Pets e Presentes; cashback sai das entradas;
// financiamentos (casa, vendedor) viram um tipo só, com o bem (casa, carro, moto)
function migra21() { normalizaCats21(); S.mig = 21; salvaLocal(); }
// versão 49: Mercado Crédito. Os juros das parcelas ganham subcategoria própria; as dívidas do Mercado Pago passam a ser do Mercado Crédito
// (a compra parcelada no Mercado Livre vira "Compra"). Não mexe em parcela paga nem em quitação.
function migra22() {
  const ag = Date.now(), jc = (S.cats.despesa || []).find(c => c.nome === 'Juros e tarifas');
  if (jc && !(jc.subs || []).includes(SUB_JUROS_EMP)) { jc.subs = jc.subs || []; const i = jc.subs.indexOf(JUROS_PIX); jc.subs.splice(i > -1 ? i + 1 : jc.subs.length, 0, SUB_JUROS_EMP); S.catsUpd = ag; }
  const ele = (S.cats.despesa || []).find(c => c.nome === 'Eletrônicos');
  for (const c of S.contratos || []) {
    if (c.mc != null || c.tipo !== 'emprestimo' || !ehMPbanco(c.banco || c.credor)) continue;
    const N = P.norm(c.nome || ''); c.mc = true;
    if (/LINHA DE CREDITO/.test(N)) { c.modo = 'produto';
      const todas = (c.parcelas || []).length && c.parcelas.every(x => x.pago);
      if (todas && ele) c.produto = { cat: 'Eletrônicos', sub: (ele.subs || []).includes('TV e games') ? 'TV e games' : '' }; }
    else c.modo = /DINHEIRO EXTRA/.test(N) ? 'extra' : 'dinheiro';
    c.upd = ag;
  }
  S.mig = 22; salvaLocal();
}
// versão 53: cores das categorias com menos azul (Moradia, Financiamentos e MEI tinham a mesma cor). Só troca quem ainda está com a cor antiga do app
function migra23() {
  const ANT = {"Educação": "#2F6DB5", "Financiamentos": "#6D5FD9", "MEI": "#6D5FD9", "Juros e tarifas": "#607D8B", "Lazer": "#0B8A6F", "Presentes": "#F2416B", "Beleza e cuidados": "#D2487A", "Pets": "#B26B00"};
  for (const c of S.cats.despesa || []) { const v = ANT[c.nome], n = (CATS_V48.find(x => x[0] === c.nome) || [])[2]; if (v && n && String(c.cor || '').toUpperCase() === v) c.cor = n; }
  S.mig = 23; salvaLocal();
}

// versão 67.2: as categorias novas. Mexe em lançamentos, regras, contas fixas, limites e contratos; a lista de categorias só é refeita
// quando refazLista (a migração); ao juntar backup antigo mantém o que a pessoa renomeou
function normalizaCats67(refazLista) {
  const ag = Date.now(), m = (tp, ct, sb) => mapeiaCat67(tp, ct, sb);
  for (const t of S.tx) {
    let mud = false;
    if (t.tipo === 'despesa') { const [, ct, sb] = m('despesa', t.cat, t.sub); if (ct !== (t.cat || '') || sb !== (t.sub || '')) { t.cat = ct; t.sub = sb; mud = true; } }
    if (Array.isArray(t.partes)) for (const q of t.partes) { const [, ct, sb] = m('despesa', q.cat, q.sub); if (ct !== (q.cat || '') || sb !== (q.sub || '')) { q.cat = ct; q.sub = sb; mud = true; } }
    if (mud) t.upd = ag;
  }
  for (const r of S.regras) if ((r.tipo || 'despesa') === 'despesa') { const [, ct, sb] = m('despesa', r.cat, r.sub); if (ct !== r.cat || sb !== (r.sub || '')) Object.assign(r, { cat: ct, sub: sb, upd: ag }); }
  for (const f of S.fixas || []) if (f.tipo === 'despesa') { const [, ct, sb] = m('despesa', f.cat, f.sub); if (ct !== f.cat || sb !== (f.sub || '')) Object.assign(f, { cat: ct, sub: sb, upd: ag }); }
  for (const c of S.contratos || []) if (c.produto && c.produto.cat) { const [, ct, sb] = m('despesa', c.produto.cat, c.produto.sub); if (ct !== c.produto.cat || sb !== (c.produto.sub || '')) { c.produto = Object.assign({}, c.produto, { cat: ct, sub: sb }); c.upd = ag; } }
  // limites de gasto: categorias que se juntaram ficam com o maior limite
  const orc = Object.assign({}, S.orc || {}), ou = Object.assign({}, S.orcUpd || {});
  for (const k of Object.keys(S.orc || {})) { const [, ct] = m('despesa', k, ''); if (ct === k) continue; if (!(orc[ct] > 0) || S.orc[k] > orc[ct]) orc[ct] = S.orc[k]; delete orc[k]; ou[ct] = ag; ou[k] = ag; }
  if (S.orc) { S.orc = orc; S.orcUpd = ou; }
  if (refazLista) {
    const velhas = S.cats.despesa || [], nova = CATS_DESP.map(mkCat);
    const antigas = new Set(CATS_V48.map(x => x[0]).concat(['Casa', 'Contas da casa', 'Carro', 'Vestuário', 'Beleza', 'Variedades', 'Assinaturas', 'Impostos e taxas', 'Banco', 'Aporte no MEI', 'Dívidas']));
    for (const c of velhas) {
      const alvoC = nova.find(x => x.nome === c.nome);
      if (!alvoC && !antigas.has(c.nome)) { nova.splice(nova.length - 1, 0, Object.assign({}, c, { grupo: c.grupo || 'Estilo de vida' })); continue; }
      for (const sb of c.subs || []) { const [, ct, s2] = m('despesa', c.nome, sb); const al = nova.find(x => x.nome === ct); if (al && s2 && !al.subs.includes(s2)) al.subs.push(s2); }
      if (alvoC && c.arq) alvoC.arq = true;
    }
    S.cats.despesa = nova; S.catsUpd = ag;
  }
}
// toda subcategoria usada num lançamento existe na lista da categoria
function garanteSubs() {
  const ag = Date.now(); let n = 0;
  for (const t of S.tx) { if (t.del || t.tipo !== 'despesa' || !t.cat || !t.sub) continue; const c = (S.cats.despesa || []).find(x => x.nome === t.cat); if (c && !(c.subs || []).includes(t.sub)) { (c.subs = c.subs || []).push(t.sub); n++; } }
  if (n) S.catsUpd = ag;
}
// v70: troca as categorias e subcategorias em tudo (lançamentos, partes, regras, fixas, contratos, limites); refazLista = refaz a lista (mantém as criadas por vocês)
const catsV67 = L => (L || []).some(c => MAPA_V70[c.nome] && !CATS_D70.some(x => x[0] === c.nome));
function normalizaCats70(refazLista) {
  const ag = Date.now(), m = mapeiaCat70, fx = (o, tipo) => { if (!o) return false; const [, ct, sb] = m(tipo, o.cat, o.sub); if (ct !== (o.cat || '') || sb !== (o.sub || '')) { o.cat = ct; o.sub = sb; return true; } return false; };
  for (const t of S.tx) { let mud = false; if (t.tipo === 'despesa' || t.tipo === 'receita') mud = fx(t, t.tipo); if (Array.isArray(t.partes)) for (const q of t.partes) if (fx(q, 'despesa')) mud = true; if (mud) t.upd = ag; }
  for (const r of S.regras) { const tp = r.tipo || 'despesa'; if ((tp === 'despesa' || tp === 'receita') && fx(r, tp)) r.upd = ag; }
  for (const f of S.fixas || []) if ((f.tipo === 'despesa' || f.tipo === 'receita') && fx(f, f.tipo)) f.upd = ag;
  for (const c of S.contratos || []) if (c.produto && c.produto.cat) { const p = Object.assign({}, c.produto); if (fx(p, 'despesa')) { c.produto = p; c.upd = ag; } }
  for (const mt of S.metas || []) if (mt.cat && MAPA_V70[mt.cat]) { mt.cat = mapeiaCat70('despesa', mt.cat, '')[1]; mt.upd = ag; }
  // limites: categorias que se juntaram ficam com o maior limite
  if (S.orc) { const orc = Object.assign({}, S.orc), ou = Object.assign({}, S.orcUpd || {});
    for (const k of Object.keys(S.orc)) { const [, ct] = m('despesa', k, ''); if (ct === k) continue; if (!(orc[ct] > 0) || S.orc[k] > orc[ct]) orc[ct] = S.orc[k]; delete orc[k]; ou[ct] = ag; ou[k] = ag; }
    S.orc = orc; S.orcUpd = ou; }
  if (refazLista) {
    const velhas = S.cats.despesa || [], nova = CATS_D70.map(mkCat70), antigas = new Set(CATS_DESP.map(x => x[0]));
    for (const c of velhas) {
      const alvo = nova.find(x => x.nome === c.nome || (c.k && x.k === c.k && !MAPA_V70[c.nome]));
      if (!alvo && !antigas.has(c.nome)) { nova.splice(nova.length - 1, 0, Object.assign({}, c, { grupo: c.grupo || 'Estilo de vida' })); continue; }
      if (alvo && alvo.nome !== c.nome && !MAPA_V70[c.nome]) { alvo.nome = c.nome; if (c.cor) alvo.cor = c.cor; } // categoria que vocês renomearam: fica o nome de vocês
      for (const sb of c.subs || []) { const [, ct, s2] = m('despesa', c.nome, sb); const al = nova.find(x => x.nome === ct); if (al && s2 && !al.subs.includes(s2)) al.subs.push(s2); }
      if (alvo && c.arq) alvo.arq = true;
    }
    S.cats.despesa = nova;
    const rv = S.cats.receita || [], nr = CATS_R70.map(mkRec70), velhasR = new Set(CATS_REC.map(x => x[0]));
    for (const c of rv) { const nm = MAPA_R70[c.nome] || c.nome, al = nr.find(x => x.nome === nm);
      if (!al) { if (!velhasR.has(c.nome)) nr.splice(nr.length - 1, 0, c); continue; }
      for (const sb of c.subs || []) if (!al.subs.includes(sb)) al.subs.push(sb); if (c.arq) al.arq = true; }
    S.cats.receita = nr; S.catsUpd = ag;
  }
}
function migra31() { const temK = new Set((S.regras || []).map(r => P.norm(r.k))); for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r)); meisSync(false); S.mig = 31; salvaLocal(); }
function migra30() { normalizaCats70(true); garanteSubs(); garanteSubsRec(); S.mig = 30; salvaLocal(); }
// toda subcategoria de receita usada num lançamento existe na lista
function garanteSubsRec() { let n = 0; for (const t of S.tx) { if (t.del || t.tipo !== 'receita' || !t.cat || !t.sub) continue; const c = (S.cats.receita || []).find(x => x.nome === t.cat); if (c && !(c.subs || []).includes(t.sub)) { (c.subs = c.subs || []).push(t.sub); n++; } } if (n) S.catsUpd = Date.now(); }
// Riachuelo é cartão de crédito (fatura mensal), não crédito em app
function migra26() { const ag = Date.now(); for (const c of S.contas || []) if (c.tipo === 'loja' && /RIACHUELO|MIDWAY/.test(P.norm((c.nome || '') + ' ' + (c.banco || '') + ' ' + (c.logo || '')))) { c.tipo = 'cartao'; c.upd = ag; } S.mig = 26; salvaLocal(); }
// v67.5: junta subcategorias repetidas em tudo que já existe (lançamentos, regras, fixas, contratos, lista de categorias)
// v67.6: antes, compra de cartão com vencimento passado contava como paga sem nada dizer isso. Agora fica "paga sem o pagamento no app" (quitada),
// e a conciliação liga os pagamentos do banco que existirem. O vencimento não vira data de pagamento.
function migra28() {
  const ag = Date.now(), hoje = today(); let n = 0;
  for (const t of S.tx || []) { if (t.del || !t.venc || t.pagoEm || t.aberto || t.quitada || t.valor >= 0) continue; const c = conta(t.conta); if (!c || !ehCart(c) || !naFatura(t)) continue;
    if (t.venc < hoje) { t.quitada = true; t.sitAuto = true; t.upd = ag; n++; } }
  // BônusCred e similares: "paga" que veio com a data do vencimento vira paga sem data
  for (const t of S.tx || []) if (!t.del && t.pagoEm && !t.pagoPor && t.venc && t.pagoEm === t.venc) { const c = conta(t.conta); if (c && c.prazo) { delete t.pagoEm; t.quitada = true; t.upd = ag; n++; } }
  { const temK = new Set((S.regras || []).map(r => P.norm(r.k))); for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r)); try { reaplicaRegras(); } catch (e) { console.warn(e); } }
  S.mig = 28; if (n) console.log('migra28:', n); salvaLocal();
}
function migra27() {
  const ag = Date.now(), fx = o => { if (!o || !o.cat) return false; const [c2, s2] = fundeSub(o.cat, o.sub); if (c2 !== o.cat || s2 !== (o.sub || '')) { o.cat = c2; o.sub = s2; return true; } return false; };
  for (const t of S.tx || []) { if (t.tipo !== 'despesa' && t.tipo !== 'pagdivida') continue; let m = fx(t); if (Array.isArray(t.partes)) for (const q of t.partes) if (fx(q)) m = true; if (m) t.upd = ag; }
  for (const r of S.regras || []) if ((r.tipo || 'despesa') === 'despesa' && fx(r)) r.upd = ag;
  for (const f of S.fixas || []) if (f.tipo === 'despesa' && fx(f)) f.upd = ag;
  for (const k of S.contratos || []) if (fx(k)) k.upd = ag;
  const lista = (S.cats.despesa || []);
  for (const c of lista) { const f = FUSAO_SUB[c.nome]; if (f) { const novas = []; for (const sb of c.subs || []) { const n = f[sb] || sb; if (!novas.includes(n)) novas.push(n); } c.subs = novas; } }
  for (const [k, [cn2, sn2]] of Object.entries(MOVE_SUB)) { const [cn1, sn1] = k.split('|'), a = lista.find(c => c.nome === cn1), b = lista.find(c => c.nome === cn2); if (a) a.subs = (a.subs || []).filter(x => x !== sn1); if (b && !(b.subs || []).includes(sn2)) b.subs.push(sn2); }
  S.catsUpd = ag; garanteSubs(); S.mig = 27; salvaLocal();
}
function migra25() { normalizaCats67(true); garanteSubs(); S.mig = 25; salvaLocal(); }
// também roda depois de juntar backup antigo: tudo que vier com nome velho passa para o novo
function normalizaCats21() {
  const ag = Date.now(), m3 = (tipo, cat, sub, k) => mapeiaCat(tipo, cat, sub, k);
  for (const t of S.tx) {
    let mud = false;
    if (t.tipo === 'despesa' || t.tipo === 'receita') { const [tp, ct, sb] = m3(t.tipo, t.cat, t.sub, (t.desc || '') + ' ' + (t.nome || '')); if (tp !== t.tipo || ct !== (t.cat || '') || sb !== (t.sub || '')) { t.tipo = tp; t.cat = ct; t.sub = sb; mud = true; } }
    if (Array.isArray(t.partes)) for (const q of t.partes) { const [, ct, sb] = m3('despesa', q.cat, q.sub); if (ct !== (q.cat || '') || sb !== (q.sub || '')) { q.cat = ct; q.sub = sb; mud = true; } }
    if (mud) t.upd = ag;
  }
  for (const r of S.regras) if (r.tipo === 'despesa' || r.tipo === 'receita' || !r.tipo) { const [tp, ct, sb] = m3(r.tipo || 'despesa', r.cat, r.sub, r.k); if (tp !== (r.tipo || 'despesa') || ct !== r.cat || sb !== (r.sub || '')) Object.assign(r, { tipo: tp, cat: ct, sub: sb, upd: ag }); }
  for (const f of S.fixas || []) if (f.tipo === 'despesa' || f.tipo === 'receita') { const [tp, ct, sb] = m3(f.tipo, f.cat, f.sub, f.nome); if (ct !== f.cat || sb !== (f.sub || '') || tp !== f.tipo) Object.assign(f, { tipo: tp, cat: ct, sub: sb, upd: ag }); }
  // limites de gasto por categoria
  const orc = {}, ou = {};
  for (const k in S.orc || {}) { const [, ct] = m3('despesa', k, ''), u = ((S.orcUpd || {})[k] || 0) + (ct === k ? 1 : 0); if (!(ct in orc) || u > (ou[ct] || 0)) { orc[ct] = S.orc[k]; ou[ct] = u; } }
  for (const k in ou) ou[k] = ou[k] || ag;
  if (S.orc) { for (const k in S.orcUpd || {}) if (!(k in orc)) { const [, ct] = m3('despesa', k, ''); if (!(ct in orc)) ou[k] = ag; } S.orc = orc; S.orcUpd = Object.assign({}, ou); }
  // lista de categorias: a nova, mais o que vocês criaram (categoria ou subcategoria que não existia no app)
  const velhas = S.cats.despesa || [], nova = CATS_V48.map(([nome, e, cor, subs, grupo]) => ({ nome, e, cor, subs: subs.slice(), i: ICON_CAT[nome], grupo, si: {} }));
  const padraoAntigo = new Set(['Casa', 'Contas da casa', 'Mercado e padaria', 'Comer fora', 'Carro', 'Saúde', 'Vestuário', 'Beleza', 'Casa e eletro', 'Variedades', 'Eletrônicos', 'Assinaturas', 'Educação', 'Impostos e taxas', 'Banco', 'Lazer', 'Aporte no MEI', 'Dívidas', 'Outros']);
  for (const c of velhas) {
    if (!padraoAntigo.has(c.nome) && !nova.some(x => x.nome === c.nome)) { nova.splice(nova.length - 1, 0, Object.assign({}, c, { grupo: c.grupo || 'Estilo de vida' })); continue; }
    for (const sb of c.subs || []) { const [, ct, s2] = m3('despesa', c.nome, sb); const alvo = nova.find(x => x.nome === ct); if (alvo && s2 && !alvo.subs.includes(s2)) alvo.subs.push(s2); }
  }
  S.cats.despesa = nova;
  S.cats.receita = (S.cats.receita || []).filter(c => c.nome !== 'Descontos e cashback').map(c => MAPA_REC[c.nome] ? Object.assign({}, c, { nome: MAPA_REC[c.nome], i: ICON_CAT[MAPA_REC[c.nome]] }) : c).filter((c, i, L) => L.findIndex(x => x.nome === c.nome) === i);
  for (const [nome, e, cor] of CATS_REC) if (!S.cats.receita.some(c => c.nome === nome)) S.cats.receita.splice(Math.max(0, S.cats.receita.findIndex(c => c.nome === 'Outras entradas')), 0, { nome, e, cor, subs: [], i: ICON_CAT[nome] });
  S.catsUpd = ag;
  for (const c of S.contratos || []) if (c.tipo === 'casa' || c.tipo === 'vendedor') { c.tipo = 'financ'; c.bem = 'casa'; c.upd = ag; }
}
function migra20() {
  if (!S.cats.despesa.some(c => c.nome === 'Educação')) { const i = S.cats.despesa.findIndex(c => c.nome === 'Outros'); S.cats.despesa.splice(i < 0 ? S.cats.despesa.length : i, 0, { nome: 'Educação', e: '', cor: '#2F6DB5', subs: ['Cursos online', 'Escola', 'Livros'], i: 'school', si: {} }); S.catsUpd = Date.now(); }
  S.mig = 20; salvaLocal();
}
function migra19() {
  const ag = Date.now(); let n = 0;
  for (const t of S.tx) { if (t.del) continue; const a = t.tipo + t.cat; meiPeloSentido(t); if (t.tipo + t.cat !== a) { t.upd = ag; n++; } }
  const k = vinculaParcelasPagas(ag);
  S.mig = 19; salvaLocal();
  if (n || k) setTimeout(() => toast([n ? n + ' entrada(s) do MEI corrigida(s)' : '', k ? k + ' parcela(s) ligada(s) ao pagamento' : ''].filter(Boolean).join(' · ')), 1800);
}
function migra18() {
  const ag = Date.now(); let n = 0;
  for (const t of S.tx) if (pixCreditoFamilia(t)) { const c = conta(t.conta); Object.assign(t, { tipo: 'pagdivida', cat: 'Limite do cartão', sub: '', upd: ag }); if (!t.venc && c.tipo === 'cartao') t.venc = vencDe(c, t.data) || undefined; n++; }
  if (n) IDX = null;
  try { jurosPixCredito(); } catch (e) { console.warn(e); }
  S.mig = 18; salvaLocal();
  if (n) setTimeout(() => toast(`Corrigi ${n} parcela(s) de Pix no crédito entre vocês: contam como dívida do cartão, não como gasto`), 2600);
}
// juros do Pix no crédito: a parcela no cartão = parte do valor do Pix + juros. O valor do Pix vem do "Valor adicionado na conta
// por cartão de crédito" (Nubank) ou é informado na parcela. Cada parcela guarda pixBase (valor do Pix por parcela) e pixJuros.
const ehPixCred = t => !!t && t.valor < 0 && /PIX NO CREDITO/.test(P.norm(t.desc || '')) && ehCart(conta(t.conta));
const nParc = t => { const m = /(\d+)\s*\/\s*(\d+)/.exec(t.parc || ''); return m ? [+m[1], +m[2]] : [1, 1]; };
// parcelas da mesma compra: mesmo cartão, mesmo nome, mesmo nº de parcelas e mesmo valor
function grupoPixCred(t) {
  const [, N] = nParc(t), k = P.norm(t.nome || P.clean(t.desc).nome);
  return live().filter(o => ehPixCred(o) && o.conta === t.conta && nParc(o)[1] === N && Math.abs(o.valor - t.valor) < 0.02 && P.norm(o.nome || P.clean(o.desc).nome) === k);
}
function poeJurosPix(G, total, origem, ag) {
  const N = nParc(G[0])[1], base = Math.round(total / N * 100) / 100; let mud = 0;
  for (const o of G) { const j = Math.round((-o.valor - base) * 100) / 100;
    const nv = { pixBase: base, pixTot: Math.round(total * 100) / 100, pixJuros: j > 0.004 ? j : 0, pixAdic: origem };
    if (o.pixJuros !== nv.pixJuros || o.pixAdic !== nv.pixAdic || o.pixBase !== nv.pixBase || o.pixTot !== nv.pixTot) { Object.assign(o, nv); o.upd = ag; mud++; } }
  return mud;
}
function jurosPixCredito() {
  const ag = Date.now(), usados = new Set(S.tx.filter(t => !t.del && t.pixAdic && t.pixAdic !== 'manual').map(t => t.pixAdic)), feitos = new Set(); let mud = 0;
  const adic = live().filter(t => t.valor > 0 && /VALOR ADICIONADO NA CONTA POR CARTAO/.test(P.norm(t.desc || '')));
  for (const t of live()) { if (!ehPixCred(t) || feitos.has(t)) continue;
    const G = grupoPixCred(t); G.forEach(o => feitos.add(o));
    if (G.some(o => o.pixAdic === 'manual')) { const m = G.find(o => o.pixAdic === 'manual'); mud += poeJurosPix(G, m.pixTot || m.pixBase * nParc(m)[1], 'manual', ag); continue; }
    const ja = G.find(o => o.pixAdic && S.tx.some(x => x.id === o.pixAdic && !x.del)); if (ja) { const a = S.tx.find(x => x.id === ja.pixAdic); mud += poeJurosPix(G, a.valor, a.id, ag); continue; }
    const c = conta(t.conta), [k, N] = nParc(t), tot = -t.valor * N;
    const est = addMonth(t.data.slice(0, 7), -(k - 1)) + '-' + P.pad(Math.min(28, +t.data.slice(8, 10))); // data aproximada da 1ª parcela
    let best = null, bd = 99;
    for (const a of adic) { if (usados.has(a.id)) continue; const ca = conta(a.conta); if (!ca || ca.dono !== c.dono) continue;
      if (a.valor > tot + 0.01 || a.valor < tot * 0.5) continue;
      const d = P.diffDias(est, a.data); if (d < -5 || d > 40) continue; // o dinheiro entra uns dias antes da 1ª parcela
      const dd = Math.abs(d - 3); if (dd < bd) { bd = dd; best = a; } }
    if (best) { usados.add(best.id); mud += poeJurosPix(G, best.valor, best.id, ag); }
    else if (G.some(o => o.pixAdic)) { for (const o of G) { delete o.pixAdic; delete o.pixBase; delete o.pixJuros; delete o.pixTot; o.upd = ag; } mud++; } }
  if (mud) IDX = null;
  return mud;
}
// cofrinhos e cotas criados sem saldo: passam a mostrar o que entrou por eles (marcados "parcial" até informar o total)
function migra17() {
  const ag = Date.now();
  for (const c of S.contas) if (c.tipo === 'invest' && c.semSaldo && !c.saldoRef) { const L = S.tx.filter(t => !t.del && t.conta === c.id); const v = L.reduce((a, t) => a + t.valor, 0);
    if (L.length && v >= -0.004) { delete c.semSaldo; c.parcial = true; c.saldoIni = c.saldoIni || 0; c.upd = ag; } }
  S.mig = 17; salvaLocal();
}
// entrada marcada como gasto que é Pix da família, ou "gasto" que é a outra ponta de uma transferência: volta a ser transferência
function gastoQueETransf(t, byId) {
  if (t.del || t.tipo !== 'despesa' || temPartes(t)) return false;
  const c = conta(t.conta); if (!c || ehCart(c) || !CONTA_TR.includes(c.tipo)) return false;
  const o = t.par && t.par !== 'fora' && (byId ? byId.get(t.par) : S.tx.find(x => x.id === t.par));
  if (o && !o.del && Math.abs(o.valor + t.valor) < 0.01) return true;
  if (t.valor > 0) { const p = pistaPix(t); return !!p.dono && !p.mei; }
  return false;
}
function corrigeEntradasComoGasto(ag) {
  const byId = new Map(S.tx.map(t => [t.id, t])); let n = 0, v = 0;
  for (const t of S.tx) if (gastoQueETransf(t, byId)) { Object.assign(t, { tipo: 'transf', cat: '', sub: '' }); t.travado = true; t.upd = ag || Date.now(); n++; v += Math.abs(t.valor); }
  if (n) IDX = null; return { n, v };
}
// benefício cadastrado como conta vira benefício; créditos do benefício sem categoria viram “Benefícios”
// tira a regra do Flash passado na maquininha e desfaz o que ela ligou; cofrinho sem saldo informado deixa de ficar negativo
function migra15() {
  const ag = Date.now(), K = 'LIBERACAO DE DINHEIRO';
  if (S.regras.some(r => r.user && P.norm(r.k) === K)) marcaApagado('regras', K);
  S.regras = S.regras.filter(r => P.norm(r.k) !== K);
  const byId = new Map(S.tx.filter(t => !t.del).map(t => [t.id, t]));
  for (const t of S.tx) {
    if (t.del) continue;
    if (/^esp\|/.test(t.id) && /^PASSADO NA MAQUININHA/.test(P.norm(t.desc || ''))) { t.del = true; t.upd = ag; continue; }
    const lib = /LIBERACAO DE DINHEIRO/.test(P.norm(t.desc || ''));
    if (!t.maq && !(lib && (t.cat === 'Flash → Mercado Pago' || t.tipo === 'transf'))) continue;
    if (t.maq && t.par === t.maq) delete t.par;
    delete t.maq; delete t.taxa;
    if (!t.travado) {
      if (t.par && t.par !== 'fora') { const o = byId.get(t.par); if (o && o.par === t.id) { if (o.espTransf) o.del = true; else delete o.par; o.upd = ag; } delete t.par; }
      const cl = P.classify({ desc: t.desc, valor: t.valor, fitid: String(t.id).split('|').slice(1).join('|') }, conta(t.conta), S.regras, S.pessoas);
      Object.assign(t, { tipo: cl.tipo, cat: cl.cat || '', sub: cl.sub || '' });
    }
    t.upd = ag;
  }
  for (const c of S.contas) if (c.tipo === 'invest' && !c.saldoRef && !c.saldoIni && !c.semSaldo) {
    const v = S.tx.filter(t => !t.del && t.conta === c.id).reduce((a, t) => a + t.valor, 0); if (v < -0.004) { c.semSaldo = true; c.upd = ag; } }
  IDX = null; S.mig = 15; salvaLocal();
}
function migra14() {
  const ag = Date.now();
  for (const c of S.contas) if (c.tipo === 'conta' && ehBeneficio(c)) { c.tipo = 'beneficio'; c.upd = ag; }
  for (const t of S.tx) { const c = conta(t.conta); if (!t.del && c && c.tipo === 'beneficio' && t.valor > 0 && t.tipo === 'receita' && !t.cat && !t.travado) { t.cat = 'Benefícios'; t.upd = ag; } }
  S.mig = 14; salvaLocal();
}
// cartões: tipo de cobrança, fechamento do Nubank e Mercado Crédito em parcelas
function migra13() {
  const agora = Date.now();
  for (const c of S.contas) {
    if (!ehCart(c) || c.cobra) continue;
    if (/MERCADO (PAGO )?CREDITO|LINHA DE CREDITO/.test(P.norm(c.nome)) && !c.fech && !c.venc) { c.cobra = 'parcelas'; c.upd = agora; continue; }
    if (ehNubank(c) && c.venc && !c.fech) { c.fech = fechNubank(c.venc); c.fechAuto = true; c.upd = agora; }
  }
  S.mig = 13; salvaLocal();
}
// versão nova: categorias (Lazer, Aporte no MEI, Gás, taxa da maquininha), MEI fora da família, empréstimos como entrada que é dívida, datas ilegíveis
function migra12() {
  const agora = Date.now();
  const ordem = CATS_V48.map(x => x[0]);
  for (const [nome, e, cor, subs] of CATS_V48) {
    let c = S.cats.despesa.find(x => x.nome === nome);
    if (!c) { c = { nome, e, cor, subs: subs.slice(), i: ICON_CAT[nome] }; const dep = S.cats.despesa.findIndex(x => ordem.indexOf(x.nome) > ordem.indexOf(nome)); S.cats.despesa.splice(dep < 0 ? S.cats.despesa.length : dep, 0, c); }
    for (const sb of subs) if (!c.subs.includes(sb)) c.subs.push(sb);
  }
  const seedK = new Map(P.SEED_RULES.map(r => [P.norm(r.k), r])), temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of S.regras) if (!r.user) { const sd = seedK.get(P.norm(r.k)); if (sd) Object.assign(r, { cat: sd.cat, sub: sd.sub, tipo: sd.tipo, sinal: sd.sinal, espelho: sd.espelho }); }
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  const byId = new Map(S.tx.map(t => [t.id, t]));
  for (const t of S.tx) {
    if (t.del) continue;
    if (!P.dataOk(t.data)) { if (P.dataOk(t.venc)) t.data = P.addDays(t.venc, -30); else t.del = true; t.upd = agora; continue; }
    if (t.travado) continue;
    const N = P.norm(t.desc || ''), c = conta(t.conta);
    if (/VALOR ADICIONADO NA CONTA POR CARTAO/.test(N) && t.tipo !== 'entdivida') {
      Object.assign(t, { tipo: 'entdivida', cat: 'Limite do cartão', sub: '', upd: agora });
      const base = String(t.id).replace(/:reversal$/i, ''), o = byId.get(base === t.id ? t.id + ':reversal' : base);
      if (o && !o.del && !o.travado && o.tipo === 'neutro') { const cl = P.classify({ desc: o.desc, valor: o.valor }, conta(o.conta), S.regras, S.pessoas); Object.assign(o, { tipo: cl.tipo, cat: cl.cat || '', sub: cl.sub || '', upd: agora }); }
      continue;
    }
    if (/VALOR CREDITADO EMPRESTIMO|EMPRESTIMO PESSOAL/.test(N) && t.valor > 0 && t.tipo === 'receita') { Object.assign(t, { tipo: 'entdivida', cat: 'Empréstimo', sub: '', upd: agora }); continue; }
    if (c && !ehCart(c) && (t.tipo === 'transf' || (t.tipo !== 'pagdivida' && !t.cat)) && pistaPix(t).mei) {
      for (const m of S.tx.filter(m => !m.del && (m.espTransf === t.id || m.id === t.par) && (m.espTransf || /^tr\|/.test(m.id)))) { m.del = true; m.upd = agora; }
      delete t.par; delete t.paraConta; delete t.palpite;
      Object.assign(t, t.valor < 0 ? { tipo: 'despesa', cat: 'Aporte no MEI', sub: '' } : { tipo: 'receita', cat: 'Retirada do MEI', sub: '' }, { upd: agora });
    }
  }
  reaplicaRegras();
  S.catsUpd = agora; S.mig = 12; salvaLocal();
}
// categorias novas e ícones (não mexe no que vocês já mudaram)
function migra7() {
  const agora = Date.now(), REN = { 'Casa e eletro': { 'Utensílios para casa': 'Utensílios de cozinha' }, 'Beleza': { 'Cosméticos': 'Maquiagem' } };
  for (const [nome, , , subs] of CATS_V48) {
    const c = S.cats.despesa.find(x => x.nome === nome); if (!c) continue;
    const ren = REN[nome] || {}; c.subs = [...new Set(c.subs.map(s => ren[s] || s))];
    for (const s of subs) if (!c.subs.includes(s)) c.subs.push(s);
    if (!c.i) c.i = ICON_CAT[nome];
  }
  for (const tp of ['despesa', 'receita', 'entdivida']) for (const c of S.cats[tp]) { if (!c.i) c.i = ICON_CAT[c.nome] || 'tag'; c.e = ''; }
  const renSub = x => { const r = REN[x.cat]; if (r && r[x.sub]) { x.sub = r[x.sub]; x.upd = agora; } };
  S.tx.forEach(renSub); (S.fixas || []).forEach(renSub); S.regras.forEach(r => { const q = REN[r.cat]; if (q && q[r.sub]) r.sub = q[r.sub]; });
  const seedK = new Map(P.SEED_RULES.map(r => [P.norm(r.k), r])), temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of S.regras) if (!r.user) { const sd = seedK.get(P.norm(r.k)); if (sd) Object.assign(r, { cat: sd.cat, sub: sd.sub, tipo: sd.tipo }); }
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  S.catsUpd = agora; S.mig = 7; salvaLocal();
}
function migra8() {
  for (const [nome, e, cor] of CATS_REC) if (!S.cats.receita.some(c => c.nome === nome)) S.cats.receita.splice(Math.max(0, S.cats.receita.length - 1), 0, { nome, e, cor, subs: [], i: ICON_CAT[nome] });
  const seedK = new Map(P.SEED_RULES.map(r => [P.norm(r.k), r])), temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of S.regras) if (!r.user) { const sd = seedK.get(P.norm(r.k)); if (sd) Object.assign(r, { cat: sd.cat, sub: sd.sub, tipo: sd.tipo, sinal: sd.sinal }); }
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  for (const t of S.tx) if (/^Desconto na fatura Shopee$/.test(t.desc || '')) { t.desc = 'Desconto por pagar adiantado - Shopee'; if ((t.nome || '').startsWith('Desconto')) t.nome = t.desc; }
  for (const t of S.tx) if (!t.travado && t.desc && (t.nome === t.desc || /^Pagamento com Pix /i.test(t.nome || '') || /\s\d{11,14}$/.test(t.nome || ''))) { const c = P.clean(t.desc); if (c.nome && c.nome !== t.nome) { t.nome = c.nome; t.meio = t.meio || c.meio; t.upd = Date.now(); } }
  reaplicaRegras(); S.catsUpd = Date.now(); S.mig = 8; salvaLocal();
}
// aplica as regras nos lançamentos que ainda estão sem categoria (não mexe no que vocês classificaram)
function reaplicaRegras(so) {
  let n = 0; const agora = Date.now();
  for (const t of S.tx) {
    if (t.del || t.travado || t.cat || !(t.tipo === 'despesa' || t.tipo === 'receita' || (t.tipo === 'neutro' && /DESCONTO/i.test(t.desc || '')))) continue;
    if (so && !so(t)) continue;
    const c = conta(t.conta); const cl = P.classify({ desc: t.desc, valor: t.valor, fitid: String(t.id).split('|').slice(1).join('|') }, c, S.regras, S.pessoas);
    if (cl.cat && cl.auto === 'regra') { t.tipo = cl.tipo; t.cat = cl.cat; t.sub = cl.sub || ''; t.upd = agora; n++; }
  }
  return n;
}
function migra4() {
  const seedK = new Map(P.SEED_RULES.map(r => [P.norm(r.k), r]));
  const temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  for (const r of S.regras) if (!r.user && seedK.has(P.norm(r.k))) r.sinal = seedK.get(P.norm(r.k)).sinal;
  for (const [nome, e, cor] of CATS_REC) if (!S.cats.receita.some(c => c.nome === nome)) S.cats.receita.splice(Math.max(0, S.cats.receita.length - 1), 0, { nome, e, cor, subs: [] });
  S.fixas = S.fixas || []; S.meiChaves = S.meiChaves || [];
  // salário vindo de uma "Loja Variedades" tinha virado despesa
  for (const t of S.tx) if (!t.del && !t.travado && t.tipo === 'despesa' && t.valor > 0 && ['Variedades', 'Casa e eletro'].includes(t.cat) && (conta(t.conta) || {}).tipo === 'conta') Object.assign(t, { tipo: 'receita', cat: '', sub: '', upd: Date.now() });
  S.mig = 4; save(false);
}
function migra3() {
  const temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  if (!S.cats.entdivida.some(c => c.nome === 'Limite do cartão')) S.cats.entdivida.splice(1, 0, { nome: 'Limite do cartão', e: '💳', cor: '#B26B00', subs: [] });
  const agora = Date.now(), ids = new Map(S.tx.map(t => [t.id, t]));
  for (const t of S.tx) {
    if (t.del) continue;
    // separa a parcela do nome
    const cl = P.clean(t.nome || t.desc);
    if (cl.parc && !t.parc) { t.parc = cl.parc; t.nome = cl.nome; t.upd = agora; }
    if (t.travado) continue;
    const c = conta(t.conta) || {};
    // limite do cartão que virou dinheiro
    const k = P.classify({ desc: t.desc, valor: t.valor, fitid: '' }, c, [], S.pessoas);
    if (k.auto === 'limite' && t.tipo !== 'pagdivida') { Object.assign(t, { tipo: 'pagdivida', cat: 'Limite do cartão', sub: '', upd: agora }); if (!t.venc && c.tipo === 'cartao') t.venc = vencDe(c, t.data) || undefined; }
    // Crédito em conta (Nubank) = empréstimo/limite
    if (/^CREDITO EM CONTA$/.test(P.norm(t.desc)) && t.tipo === 'receita' && !t.cat) Object.assign(t, { tipo: 'entdivida', cat: 'Empréstimo', sub: '', upd: agora });
    // estornos: o original também não conta
    const m = t.id.match(/^(.*):reversal$/i);
    if (m) { const o = ids.get(m[1]); if (o && !o.del && !o.travado && o.tipo !== 'neutro') Object.assign(o, { tipo: 'neutro', cat: '', sub: '', upd: agora }); }
  }
  S.mig = 3; save(false);
}
function migra2() {
  const temK = new Set(S.regras.map(r => P.norm(r.k)));
  for (const r of P.SEED_RULES) if (!temK.has(P.norm(r.k))) S.regras.push(Object.assign({ upd: 1 }, r));
  for (const r of S.regras) if (!r.user && r.cat === 'Investimento') r.espelho = 'invest';
  const addSubs = (nome, subs) => { const c = S.cats.despesa.find(x => x.nome === nome); if (c) for (const s of subs) if (!c.subs.includes(s)) c.subs.push(s); };
  addSubs('Beleza', ['Corte de cabelo', 'Barba', 'Manicure']); addSubs('Casa e eletro', ['Utensílios para casa']);
  if (!S.cats.despesa.some(c => c.nome === 'Variedades')) { const i = S.cats.despesa.findIndex(c => c.nome === 'Outros'); S.cats.despesa.splice(i < 0 ? S.cats.despesa.length : i, 0, { nome: 'Variedades', e: '🛍️', cor: '#F08C00', subs: [] }); }
  if (!S.cats.receita.some(c => c.nome === 'Rendimentos')) S.cats.receita.splice(Math.max(0, S.cats.receita.length - 1), 0, { nome: 'Rendimentos', e: '📈', cor: '#0B8A6F', subs: [] });
  marcaDevolucoes(S.tx.filter(t => !t.del));
  S.mig = 2;
}
// marca devoluções de Pix já importadas (não mexe no que a pessoa classificou à mão)
function marcaDevolucoes(lista) {
  const porConta = {}; for (const t of lista) (porConta[t.conta] = porConta[t.conta] || []).push(t);
  let n = 0;
  for (const L of Object.values(porConta)) {
    L.sort((a, b) => a.data.localeCompare(b.data));
    for (const d of L) {
      if (!P.isDevol(d.desc) || d.travado) continue;
      if (d.tipo !== 'neutro') { d.tipo = 'neutro'; d.cat = ''; d.sub = ''; d.upd = Date.now(); n++; }
      const o = P.achaOriginal(d, L.filter(x => !x.travado));
      if (o) { o._par = 1; if (o.tipo !== 'neutro') { o.tipo = 'neutro'; o.cat = ''; o.sub = ''; o.upd = Date.now(); n++; } }
    }
  }
  for (const t of lista) delete t._par;
  return n;
}
function salvaLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } }
function save(conta = true) {
  _fx.tx = null; JLC = null;
  if (conta) S.mud = (S.mud || 0) + 1;
  if (conta && S.tx && S.tx.length) try { pareiaTransf(); } catch (e) { console.warn(e); }
  try { histRegistra('local'); } catch (e) { console.warn(e); }
  if (conta && typeof garanteContasMC === 'function') try { garanteContasMC(); } catch (e) { console.warn(e); }
  salvaLocal(); agendaPush();
}
let _cm = null, _cmArr = null, _cmLen = -1;
const conta = id => { if (_cmArr !== S.contas || _cmLen !== S.contas.length) { _cm = new Map(S.contas.map(c => [c.id, c])); _cmArr = S.contas; _cmLen = S.contas.length; } return _cm.get(id); };
// saldo: parte de um saldo conhecido (do extrato OFX ou digitado) e soma o que veio depois
const rendeuMes = (c, mk) => live().filter(t => t.conta === c.id && t.tipo === 'receita' && t.cat === 'Rendimentos' && mkey(t.data) === mk).reduce((a, t) => a + t.valor, 0);
const cofrinhosDe = c => S.contas.filter(x => x.tipo === 'invest' && x.daConta === c.id);
function saldoConta(c) {
  const L = live().filter(t => t.conta === c.id);
  if (c.saldoRef) return c.saldoRef.valor + L.filter(t => t.data > c.saldoRef.data).reduce((a, t) => a + t.valor, 0);
  if (c.tipo === 'beneficio' || c.tipo === 'invest') return c.semSaldo ? null : (c.saldoIni || 0) + L.reduce((a, t) => a + t.valor, 0);
  return null;
}
// saldo da conta no fim do dia "iso" (null se nunca foi informado)
function saldoEm(c, iso) {
  const L = live().filter(t => t.conta === c.id);
  if (c.saldoRef) { const r = c.saldoRef.data; return c.saldoRef.valor + L.reduce((a, t) => a + (t.data > r && t.data <= iso ? t.valor : t.data <= r && t.data > iso ? -t.valor : 0), 0); }
  if (c.tipo === 'beneficio' || c.tipo === 'invest') return c.semSaldo ? null : (c.saldoIni || 0) + L.reduce((a, t) => a + (t.data <= iso ? t.valor : 0), 0);
  return null;
}
// movimento da conta no mês: saldo inicial + receitas + transf. creditadas − transf. debitadas − despesas (+ ajustes) = saldo final
function movMes(c, mk) {
  const ini = saldoEm(c, P.addDays(mk + '-01', -1));
  const m = { ini, rec: 0, tc: 0, td: 0, desp: 0, aj: 0, div: 0, pag: 0 };
  for (const t of live()) {
    if (t.conta !== c.id || mkey(t.data) !== mk) continue;
    const inter = (t.tipo === 'receita' || t.tipo === 'despesa') && interno(t), fora = t.tipo === 'transf' && transfFora(t);
    if (inter || (t.tipo === 'transf' && !fora)) { if (t.valor > 0) m.tc += t.valor; else m.td -= t.valor; } // entre contas de vocês
    else if (t.tipo === 'receita' || t.tipo === 'entdivida' || (fora && t.valor > 0)) { m.rec += t.valor; if (t.tipo === 'entdivida') m.div += t.valor; }
    else if (t.tipo === 'despesa' || t.tipo === 'pagdivida' || fora) { m.desp -= t.valor; if (t.tipo === 'pagdivida') m.pag -= t.valor; if (fora) m.fora = (m.fora || 0) - t.valor; }
    else m.aj += t.valor; // ignorados (estornos, Pix devolvido…), que quase sempre se anulam
  }
  m.fim = ini == null ? null : ini + m.rec + m.tc - m.td - m.desp + m.aj;
  return m;
}
// primeiro dia com dados da conta (extrato importado ou saldo informado)
function inicioDados(c) { let d = c.saldoRef ? c.saldoRef.data : ''; if (c.desde && (!d || c.desde < d)) d = c.desde; for (const t of live()) if (t.conta === c.id && (!d || t.data < d)) d = t.data; return d; }
const ultDiaMes = mk => P.iso(+mk.slice(0, 4), +mk.slice(5), new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate());
const contasDoMes = mk => ordemContas(S.contas.filter(c => !c.arquivada && ['conta', 'invest', 'beneficio'].includes(c.tipo) && (V.quem === 'all' || c.dono === V.quem))).map(c => {
  const ini = inicioDados(c); if (ini && ultDiaMes(mk) < ini) return { c, s: null, m: null, semExtrato: true }; // antes do primeiro extrato: não inventa saldo
  const m = movMes(c, mk); return { c, s: m.fim, m }; });
function totalContas(mk) { const L = contasDoMes(mk).filter(x => x.s != null && !x.c.foraTotal); return L.length ? L.reduce((a, x) => a + x.s, 0) : null; }
// ícone de cada banco: sigla nas cores do banco
const BANCOS = [
  [/NUBANK|^NU\b/, 'Nu', '#820AD1', null, 'nubank'], [/SICREDI/, 'Si', '#3FA110', null, 'sicredi'], [/INTER\b/, 'In', '#FF7A00', null, 'inter'], [/MERCADO ?PAGO/, 'MP', '#009EE3', null, 'mercado-pago'],
  [/CAJU/, 'Ca', '#F2416B', null, 'caju'], [/FLASH/, 'Fl', '#E6007E', null, 'flash'], [/BONUS ?CRED/, 'BC', '#1F4E9C', null, 'bonuscred'], [/SHOPEE/, 'Sh', '#EE4D2D', null, 'shopee'],
  [/RIACHUELO|MIDWAY/, 'Ri', '#2B2B2B', null, 'riachuelo'], [/ITAU/, 'It', '#EC7000'], [/BRADESCO/, 'Br', '#CC092F'], [/SANTANDER/, 'Sa', '#EC0000'],
  [/CAIXA/, 'Cx', '#005CA9'], [/BANCO DO BRASIL|^BB\b/, 'BB', '#F8D117', '#1B3D8F'], [/C6/, 'C6', '#242424'], [/PICPAY/, 'Pi', '#11C76F'],
  [/PAGBANK|PAGSEGURO/, 'Pg', '#1BB99A'], [/ALELO/, 'Al', '#007858'], [/SODEXO|PLUXEE/, 'Px', '#1E2A78'], [/VR\b/, 'VR', '#00953B'], [/TICKET/, 'Ti', '#E4002B'],
];
// biblioteca de logos (fotos que vêm com o app) e catálogo: o que cada instituição já preenche no cadastro
const LOGOS = ['nubank', 'inter', 'sicredi', 'mercado-pago', 'caju', 'flash', 'bonuscred', 'shopee', 'riachuelo'];
const LOGO_NOME = { nubank: 'Nubank', inter: 'Inter', sicredi: 'Sicredi', 'mercado-pago': 'Mercado Pago', caju: 'Caju', flash: 'Flash', bonuscred: 'BônusCred', shopee: 'Shopee', riachuelo: 'Riachuelo', 'mercado-credito': 'Mercado Crédito' };
const CATALOGO = {
  nubank: { conta: { tipo: 'conta' }, cartao: { nome: 'Cartão Nubank', fechNu: true } },
  inter: { conta: { tipo: 'conta' }, cartao: { nome: 'Cartão Inter' } },
  sicredi: { conta: { tipo: 'conta' }, cartao: { nome: 'Cartão Sicredi' } },
  'mercado-pago': { conta: { tipo: 'conta' }, cartao: { nome: 'Cartão Mercado Pago' } }, // Mercado Crédito fica em Dívidas (v49)
  caju: { conta: { tipo: 'beneficio' } }, flash: { conta: { tipo: 'beneficio' } },
  bonuscred: { credito: { nome: 'BônusCred', cobra: 'prazo', prazo: 30, pagChaves: ['BNC CADASTROS', 'BONUSPAGO'] } },
  shopee: { credito: { nome: 'Shopee', cobra: 'fatura', venc: 6, fech: 26, pagChaves: ['SHPP BRASIL', 'MAREE'] } },
  riachuelo: { credito: { nome: 'Riachuelo', cobra: 'fatura', pagChaves: ['MIDWAY'] }, cartao: { nome: 'Cartão Riachuelo', pagChaves: ['MIDWAY'] } },
};
// grupos: contas (conta, benefício, cofrinho), cartões de crédito e crédito em app e loja
const grupoDe = c => !c ? null : c.tipo === 'cartao' ? 'cartao' : c.tipo === 'loja' || c.tipo === 'mc' ? 'credito' : 'conta';
const GRUPOS = { conta: { nome: 'Contas', um: 'conta', ic: 'building-bank', cor: '#5E8A22' }, cartao: { nome: 'Cartões de crédito', um: 'cartão de crédito', ic: 'credit-card', cor: '#2F6DB5' }, credito: { nome: 'Crédito em app e loja', um: 'crédito em app ou loja', ic: 'shopping-bag', cor: '#B8860B' } };
const ativa = c => !!c && !c.arquivada;
const ativas = () => S.contas.filter(ativa);
const ordemContas = L => L.slice().sort((a, b) => (a.ordem ?? 999) - (b.ordem ?? 999));
function logoBanco(c, size = 40) {
  const N = P.norm((c && (c.banco || c.nome)) || '');
  const b = bancoDe(c);
  const sig = b ? b[1] : (N.replace(/[^A-Z0-9 ]/g, '').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2) || '?');
  const bg = b ? b[2] : '#6F7581', fg = b && b[3] ? b[3] : '#fff';
  const img = c && c.icone ? c.icone : c && c.logo ? 'logo-' + c.logo + '.png?v=55' : b && b[4] ? 'logo-' + b[4] + '.png?v=55' : '';
  return `<div class="ic bk" style="width:${size}px;height:${size}px;background:${bg};color:${fg};font-size:${Math.round(size * 0.34)}px;border-radius:${Math.round(size * .32)}px">${esc(sig)}${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</div>`;
}
const TIPOS_CONTA = { conta: 'Conta', cartao: 'Cartão de crédito', loja: 'Crédito em loja', beneficio: 'Benefício', invest: 'Guardado' };
const pessoa = id => S.pessoas.find(p => p.id === id);
const pnome = id => id === 'casa' ? 'Casa' : ((pessoa(id) || {}).nome || '').split(' ')[0] || 'Pessoa ' + (S.pessoas.findIndex(p => p.id === id) + 1 || '');
const quemOpts = () => [['all', 'Família'], ...S.pessoas.map(p => [p.id, pnome(p.id)])];
const corPessoa = id => { const i = S.pessoas.findIndex(p => p.id === id); return i % 2 === 0 ? 'p1' : i >= 0 ? 'p2' : ''; };
const novaPessoaId = () => { let n = 1; while (S.pessoas.some(p => p.id === 'p' + n)) n++; return 'p' + n; };
const donoNome = id => id === 'casa' ? 'Casa' : (pessoa(id) || {}).nome || '';
const donoTag = id => `<span class="tag ${corPessoa(id)}">${esc((donoNome(id) || '').split(' ')[0])}</span>`;
function catInfo(tipo, nome) {
  const list = S.cats[tipo] || [];
  const c = list.find(c => c.nome === nome);
  if (c) return c;
  if (tipo === 'despesa' && CAT_CALC[nome]) return CAT_CALC[nome];
  if (tipo === 'transf') return { e: '', cor: '#9196A1' };
  if (tipo === 'pagdivida') return { e: '', cor: '#B26B00' };
  if (tipo === 'neutro') return { e: '', cor: '#9196A1' };
  return { e: '', cor: '#9196A1' };
}
const live = () => S.tx.filter(t => !t.del);
// ================= SINCRONIZAÇÃO (Firebase) =================
// Os dados de cada celular continuam guardados nele; a nuvem só mantém os dois iguais.
const FB_CFG = { apiKey: 'AIzaSyD7M0CTZb1Q-e13tpMnOfR-wwkr5zITDM8', authDomain: 'financas-familia-1e543.firebaseapp.com', projectId: 'financas-familia-1e543', storageBucket: 'financas-familia-1e543.firebasestorage.app', messagingSenderId: '782083649136', appId: '1:782083649136:web:e4076979147f7981850eb5' };
const SYNC = { on: false, user: null, db: null, estado: 'off', ultimo: 0, unsub: [], erro: '' };
const limpa = o => JSON.parse(JSON.stringify(o));
const docId = id => String(id).replace(/\//g, '_').slice(0, 700);
function fbScripts() {
  const b = 'https://www.gstatic.com/firebasejs/10.12.2/';
  return carregaScript(b + 'firebase-app-compat.js').then(() => Promise.all([carregaScript(b + 'firebase-auth-compat.js'), carregaScript(b + 'firebase-firestore-compat.js')]));
}
async function syncInit() {
  if (!FB_CFG) return;
  try { await fbScripts(); } catch (e) { SYNC.estado = 'offline'; if (!S.eu) render(); return; }
  firebase.initializeApp(FB_CFG);
  SYNC.db = firebase.firestore();
  try { if (localStorage.getItem('gema-emu')) { firebase.auth().useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); SYNC.db.useEmulator('127.0.0.1', 8089); } } catch (e) {} // só para testes locais
  try { await SYNC.db.enablePersistence({ synchronizeTabs: true }); } catch (e) {}
  firebase.auth().onAuthStateChanged(u => { SYNC.user = u; if (u && u.emailVerified) resolveFamilia(); else { paraSync(); SYNC.famOk = false; } render(); });
}
// ===== família: cada família tem o seu espaço na nuvem; só os membros leem e escrevem =====
const famRef = (id = S.fam) => SYNC.db.collection('fam').doc(id);
const meuUid = () => SYNC.user && SYNC.user.uid;
async function resolveFamilia() {
  SYNC.famOk = false; SYNC.buscandoFam = true; render();
  try {
    if (!S.fam) { const u = await SYNC.db.collection('users').doc(meuUid()).get(); if (u.exists && u.data().fam) S.fam = u.data().fam; }
    if (S.fam) {
      const f = await famRef().get();
      const m = f.exists && (f.data().membros || {})[meuUid()];
      if (!m) { S.fam = null; salvaLocal(); }
      else { SYNC.fam = f.data(); if (m.pessoa) S.eu = m.pessoa; SYNC.famOk = true; salvaLocal(); iniciaSync(); }
    }
  } catch (e) { if (e && e.code === 'permission-denied') { S.fam = null; salvaLocal(); } else if (S.fam) { SYNC.famOk = true; iniciaSync(); } else { SYNC.estado = 'erro'; SYNC.erro = 'Sem internet agora para abrir a família.'; } }
  SYNC.buscandoFam = false; render();
}
const codigoConvite = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (const n of crypto.getRandomValues(new Uint32Array(6))) c += A[n % A.length]; return c; };
// criar: o celular vira a família nova (começando do zero ou levando o que já tem aqui)
async function criarFamilia(nomes, levarDados) {
  const uid = meuUid(), id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  if (!levarDados) zeraLocal();
  const agora = Date.now();
  S.pessoas = nomes.map((n, i) => Object.assign(S.pessoas[i] || {}, { id: (S.pessoas[i] || {}).id || 'p' + (i + 1), nome: n, aliases: (S.pessoas[i] || {}).aliases && S.pessoas[i].aliases.length ? S.pessoas[i].aliases : [n] }));
  S.pessoasUpd = agora; S.eu = S.pessoas[0].id;
  await famRef(id).set({ nome: 'Família de ' + nomes[0].split(' ')[0], admin: uid, criado: agora, membros: { [uid]: { email: emailDe(SYNC.user), pessoa: S.eu, desde: agora } } });
  await SYNC.db.collection('users').doc(uid).set({ fam: id });
  S.fam = id; S.sync = { tx: {}, cfg: {} }; save(false);
  SYNC.fam = (await famRef().get()).data(); SYNC.famOk = true; iniciaSync();
}
// entrar com o código do convite: o celular passa a mostrar os dados da família
async function entrarComCodigo(cod) {
  cod = String(cod || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GEMA/, '');
  if (cod.length !== 6) throw new Error('O código tem 6 letras e números.');
  const ref = SYNC.db.collection('convites').doc(cod), cv = await ref.get();
  if (!cv.exists) throw new Error('Código não encontrado. Confira as letras.');
  const d = cv.data(); if (d.usado) throw new Error('Esse convite já foi usado. Peça um novo.'); if (d.expira < Date.now()) throw new Error('Esse convite venceu. Peça um novo.');
  const uid = meuUid();
  await famRef(d.fam).update({ ['membros.' + uid]: { email: emailDe(SYNC.user), pessoa: d.pessoa || null, convite: cod, desde: Date.now() } });
  await ref.update({ usado: true, usadoPor: uid });
  await SYNC.db.collection('users').doc(uid).set({ fam: d.fam });
  paraSync(); zeraLocal(); S.pessoas = []; S.fam = d.fam; S.eu = d.pessoa || null; S.sync = { tx: {}, cfg: {} }; salvaLocal();
  SYNC.fam = (await famRef().get()).data(); SYNC.famOk = true; iniciaSync();
  return d;
}
// limpa este celular (a nuvem não é tocada)
function zeraLocal() { const pad = seed(); Object.assign(S, { tx: [], contas: [], contratos: [], fixas: [], metas: [], orc: {}, orcUpd: {}, apagados: {}, mud: 0, sync: { tx: {}, cfg: {} } }); S.regras = S.regras && S.regras.length ? S.regras : pad.regras; }
function iniciaSync() {
  if (SYNC.on || !S.fam) return;
  SYNC.on = true; SYNC.estado = 'conectando'; SYNC.erro = '';
  S.sync = S.sync && S.sync.tx ? S.sync : { tx: {}, cfg: {} };
  SYNC.unsub.push(famRef().collection('tx').onSnapshot(recebeTx, erroSync));
  SYNC.unsub.push(famRef().collection('cfg').onSnapshot(recebeCfg, erroSync));
  const fora = () => { paraSync(); S.fam = null; SYNC.famOk = false; salvaLocal(); render(); toast('Você não faz mais parte dessa família'); };
  SYNC.unsub.push(famRef().onSnapshot(f => { const d = f.data(); if (!d || !(d.membros || {})[meuUid()]) return fora(); const mud = JSON.stringify(Object.keys((SYNC.fam || {}).membros || {})) !== JSON.stringify(Object.keys(d.membros || {})); SYNC.fam = d; if (mud) carregaConvites(); if (V.tab === 'ajustes' && V.maisSec === 'sync') renderSuave(); }, e => { if (e && e.code === 'permission-denied') fora(); }));
  agendaPush(400);
}
function paraSync() { SYNC.unsub.forEach(f => f()); SYNC.unsub = []; SYNC.on = false; SYNC.estado = 'off'; }
function erroSync(e) {
  SYNC.estado = 'erro';
  SYNC.erro = e && e.code === 'permission-denied' ? 'Este login não tem acesso aos dados desta família.' : e && e.code === 'unavailable' ? 'Sem internet agora. Os dados ficam guardados e vão quando a conexão voltar.' : (e && e.message) || String(e);
  renderSuave(true);
}
let tRender = null;
function renderSuave(ja) {
  clearTimeout(tRender);
  tRender = setTimeout(() => {
    if (document.querySelector('.sheetbg') || (V.tab === 'importar' && V.imp) || document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return renderSuave();
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, ja ? 50 : 700);
}
// um lançamento apagado só volta se a outra cópia foi restaurada depois da exclusão (desfazer, importar de novo de propósito).
// Sem isso, um celular com a cópia velha "ressuscitava" o que o outro apagou só por ter mexido nele depois.
const mantemApagado = (a, d) => a && a.del && !d.del && !((d.restaurado || 0) >= (a.upd || 0));
const contaMorta = id => !!id && !conta(id) && !!(((S.apagados || {}).contas || {})[id]);
function recebeTx(snap) {
  if (!S.sync || !S.sync.tx) S.sync = { tx: {}, cfg: {} };
  let n = 0; const mapa = new Map(S.tx.map(t => [t.id, t]));
  for (const ch of snap.docChanges()) {
    if (ch.type === 'removed') continue;
    const d = ch.doc.data(); if (!d || !d.id) continue;
    if ((S.mig || 0) >= 21 && (d.tipo === 'despesa' || d.tipo === 'receita')) { const [tp, ct, sb] = mapeiaCat(d.tipo, d.cat, d.sub, (d.desc || '') + ' ' + (d.nome || '')); d.tipo = tp; d.cat = ct; d.sub = sb; if (Array.isArray(d.partes)) for (const q of d.partes) { const [, c2, s2] = mapeiaCat('despesa', q.cat, q.sub); q.cat = c2; q.sub = s2; } }
    const a = mapa.get(d.id);
    if (!d.del && contaMorta(d.conta)) d.del = true;
    if (!a) { S.tx.push(d); mapa.set(d.id, d); n++; }
    else if ((d.upd || 0) > (a.upd || 0)) { if (mantemApagado(a, d)) { a.upd = Math.max(a.upd || 0, d.upd || 0) + 1; n++; continue; } for (const k of Object.keys(a)) if (!(k in d)) delete a[k]; Object.assign(a, d); n++; }
    S.sync.tx[d.id] = Math.max(S.sync.tx[d.id] || 0, d.upd || 0);
  }
  SYNC.estado = 'ok'; SYNC.ultimo = Date.now();
  if (n) try { histRegistra('remoto'); } catch (e) { console.warn(e); }
  salvaLocal();
  if (n) { baixaContratos(); renderSuave(); }
  agendaPush();
}
// Forma canônica para comparar o que está na nuvem com o que está no celular: chaves em ordem e listas de itens ordenadas por id.
// Antes a comparação era pelo texto exato, e a ordem diferente das contas em cada celular (ou o Firestore devolvendo os campos
// em outra ordem) fazia um celular reenviar, o outro receber e reenviar de volta, sem parar, quando os dois estavam abertos.
function canonV(v) {
  if (Array.isArray(v)) { const a = v.map(canonV), k = v.length && v.every(x => x && typeof x === 'object' && !Array.isArray(x) && ('id' in x || 'k' in x)) ? ('id' in v[0] ? 'id' : 'k') : null;
    if (k) a.sort((x, y) => String(x[k]).localeCompare(String(y[k]))); return a; }
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort()) if (v[k] !== undefined && v[k] !== null) o[k] = canonV(v[k]); return o; }
  return v;
}
const canon = v => JSON.stringify(canonV(v));
// mesmo "upd" com conteúdo diferente: os dois celulares escolhem o mesmo lado (senão cada um fica com o seu e reenvia para sempre)
const ganhaEmpate = (r, a) => canon(r) > canon(a);
function substitui(a, r) { for (const k of Object.keys(a)) if (!(k in r)) delete a[k]; Object.assign(a, r); for (const k of Object.keys(a)) if (a[k] === null) delete a[k]; }
function juntaItens(local, remoto, apag, chave = 'id') {
  const m = new Map(local.map(x => [x[chave], x]));
  for (const r of remoto || []) {
    if ((apag || {})[r[chave]] >= (r.upd || 0)) continue;
    const a = m.get(r[chave]);
    if (!a) { local.push(r); m.set(r[chave], r); }
    else if ((r.upd || 0) > (a.upd || 0)) { const ch = [...new Set([...(a.chaves || []), ...(r.chaves || [])])].sort(); Object.assign(a, r); if (a.chaves) a.chaves = ch; for (const k of Object.keys(a)) if (a[k] === null) delete a[k]; }
    else if ((r.upd || 0) === (a.upd || 0) && ganhaEmpate(r, a)) substitui(a, r);
  }
  return local.filter(x => !((apag || {})[x[chave]] >= (x.upd || 0)));
}
const CFG = {
  contas: () => ({ itens: S.contas }),
  contratos: () => ({ itens: S.contratos }),
  fixas: () => ({ itens: S.fixas || [] }),
  metas: () => ({ itens: S.metas || [] }),
  regras: () => ({ itens: S.regras.filter(r => r.user) }),
  cats: () => ({ cats: S.cats, upd: S.catsUpd || 0 }),
  pessoas: () => ({ pessoas: S.pessoas, upd: S.pessoasUpd || 0 }),
  orc: () => ({ orc: S.orc || {}, orcUpd: S.orcUpd || {} }),
  apelidos: () => ({ itens: S.apelidos || {} }),
  leitores: () => ({ itens: S.leitores || {} }),
  recign: () => ({ itens: S.recIgn || [], upd: S.recIgnUpd || 0 }),
  saude: () => ({ itens: S.saudeOk || {}, upd: S.saudeOkUpd || 0 }),
  env: () => ({ itens: S.env || {} }),
  meta: () => Object.assign({ mei: S.meiChaves || [], meis: S.meis || [], meiUpd: (S.cfgUpd || {}).mei || 0, apagados: S.apagados || {} }, S.recomeco && S.recomeco.rid ? { recomeco: { rid: S.recomeco.rid, em: S.recomeco.em || 0, por: S.recomeco.por || '', conf: S.recomeco.conf || {}, lib: !!S.recomeco.lib } } : {}),
};
function recebeCfg(snap) {
  if (!S.sync || !S.sync.tx) S.sync = { tx: {}, cfg: {} };
  const docs = {}; snap.forEach(d => docs[d.id] = d.data());
  const ap = S.apagados = S.apagados || {};
  if (docs.meta) {
    if (docs.meta.recomeco) { try { recebeRecomeco(docs.meta.recomeco); } catch (e) { console.warn(e); } }
    for (const k in docs.meta.apagados || {}) { ap[k] = ap[k] || {}; for (const id in docs.meta.apagados[k]) ap[k][id] = Math.max(ap[k][id] || 0, docs.meta.apagados[k][id]); }
    if ((docs.meta.meiUpd || 0) > ((S.cfgUpd || {}).mei || 0)) { S.meis = Array.isArray(docs.meta.meis) ? docs.meta.meis : meisDaLista(docs.meta.mei || []); meisSync(false); S.cfgUpd = Object.assign(S.cfgUpd || {}, { mei: docs.meta.meiUpd }); }
  }
  if (docs.contas) S.contas = juntaItens(S.contas, docs.contas.itens, ap.contas);
  if (docs.contratos) S.contratos = juntaItens(S.contratos, docs.contratos.itens, ap.contratos);
  if (docs.fixas) S.fixas = juntaItens(S.fixas || [], docs.fixas.itens, ap.fixas);
  if (docs.metas) S.metas = juntaItens(S.metas || [], docs.metas.itens, ap.metas);
  if (docs.regras) {
    const m = new Map(S.regras.filter(r => r.user).map(r => [P.norm(r.k), r]));
    for (const r of docs.regras.itens || []) { if ((S.mig || 0) >= 21 && (r.tipo === 'despesa' || r.tipo === 'receita')) { const [tp, ct, sb] = mapeiaCat(r.tipo, r.cat, r.sub, r.k); r.tipo = tp; r.cat = ct; r.sub = sb; } const a = m.get(P.norm(r.k)); if (!a) S.regras.push(r); else if ((r.upd || 0) > (a.upd || 0)) Object.assign(a, r); else if ((r.upd || 0) === (a.upd || 0) && ganhaEmpate(r, a)) substitui(a, r); }
    const apR = ap.regras || {}; S.regras = S.regras.filter(r => !(r.user && apR[P.norm(r.k)] >= (r.upd || 0)));
  }
  if (docs.recign && ((docs.recign.upd || 0) > (S.recIgnUpd || 0) || ((docs.recign.upd || 0) === (S.recIgnUpd || 0) && ganhaEmpate(docs.recign.itens || [], S.recIgn || [])))) { S.recIgn = docs.recign.itens || []; S.recIgnUpd = docs.recign.upd; }
  if (docs.leitores) { S.leitores = S.leitores || {}; for (const k in docs.leitores.itens || {}) { const r = docs.leitores.itens[k]; if (r && ((r.upd || 0) > ((S.leitores[k] || {}).upd || 0) || ((r.upd || 0) === ((S.leitores[k] || {}).upd || 0) && S.leitores[k] && ganhaEmpate(r, S.leitores[k])))) S.leitores[k] = r; } P.leitores = S.leitores; }
  if (docs.apelidos) { S.apelidos = S.apelidos || {}; for (const k in docs.apelidos.itens || {}) { const r = docs.apelidos.itens[k]; if (r && ((r.upd || 0) > ((S.apelidos[k] || {}).upd || 0) || ((r.upd || 0) === ((S.apelidos[k] || {}).upd || 0) && S.apelidos[k] && ganhaEmpate(r, S.apelidos[k])))) S.apelidos[k] = r; } }
  if (docs.cats && ((docs.cats.upd || 0) > (S.catsUpd || 0) || ((docs.cats.upd || 0) === (S.catsUpd || 0) && ganhaEmpate(docs.cats.cats, S.cats)))) { S.cats = docs.cats.cats; S.catsUpd = docs.cats.upd; }
  if (docs.pessoas && ((docs.pessoas.upd || 0) > (S.pessoasUpd || 0) || ((docs.pessoas.upd || 0) === (S.pessoasUpd || 0) && ganhaEmpate(docs.pessoas.pessoas, S.pessoas)))) { S.pessoas = docs.pessoas.pessoas; S.pessoasUpd = docs.pessoas.upd; }
  if (docs.orc) { S.orcUpd = S.orcUpd || {}; for (const k in docs.orc.orcUpd || {}) if (docs.orc.orcUpd[k] > (S.orcUpd[k] || 0) || (docs.orc.orcUpd[k] === (S.orcUpd[k] || 0) && (docs.orc.orc || {})[k] > (S.orc[k] || 0))) { if (docs.orc.orc[k] > 0) S.orc[k] = docs.orc.orc[k]; else delete S.orc[k]; S.orcUpd[k] = docs.orc.orcUpd[k]; } }
  if (docs.env) { S.env = S.env || {}; for (const k in docs.env.itens || {}) { const r = docs.env.itens[k]; if (r && ((r.upd || 0) > ((S.env[k] || {}).upd || 0) || ((r.upd || 0) === ((S.env[k] || {}).upd || 0) && S.env[k] && ganhaEmpate(r, S.env[k])))) S.env[k] = r; } }
  if (docs.saude) { if ((docs.saude.upd || 0) > (S.saudeOkUpd || 0)) { S.saudeOk = {}; S.saudeOkUpd = docs.saude.upd; } S.saudeOk = S.saudeOk || {}; for (const k in docs.saude.itens || {}) if (docs.saude.itens[k] > (S.saudeOk[k] || 0) && docs.saude.itens[k] > (S.saudeOkUpd || 0)) S.saudeOk[k] = docs.saude.itens[k]; }
  try { histRegistra('remoto'); } catch (e) { console.warn(e); }
  for (const n in docs) S.sync.cfg[n] = canon(docs[n]);
  SYNC.estado = 'ok'; SYNC.ultimo = Date.now();
  salvaLocal(); renderSuave(); agendaPush();
}
let tPush = null, empurrando = false;
function agendaPush(ms = 900) { if (!SYNC.on) return; clearTimeout(tPush); tPush = setTimeout(empurra, ms); }
async function empurra() {
  if (!SYNC.on) return;
  if (!S.sync || !S.sync.tx) S.sync = { tx: {}, cfg: {} };
  if (empurrando) return agendaPush(1500);
  empurrando = true;
  try {
    const col = famRef().collection('tx');
    const pend = S.tx.filter(t => !(t.id in S.sync.tx) || (t.upd || 0) > S.sync.tx[t.id]);
    for (let i = 0; i < pend.length; i += 400) {
      const lote = pend.slice(i, i + 400), b = SYNC.db.batch();
      for (const t of lote) b.set(col.doc(docId(t.id)), limpa(t));
      await b.commit();
      for (const t of lote) S.sync.tx[t.id] = t.upd || 0;
      salvaLocal();
    }
    const ag = Date.now(); SYNC.envios = (SYNC.envios || []).filter(x => ag - x.em < 120e3);
    for (const [n, f] of Object.entries(CFG)) {
      const d = limpa(f()), j = canon(d);
      if (S.sync.cfg[n] === j) continue;
      // trava de segurança: o mesmo documento indo para a nuvem mais de 6 vezes em 2 minutos é sinal de vai-e-vem; espera e registra
      if (SYNC.envios.filter(x => x.n === n).length >= 6) { SYNC.loop = { n, em: ag }; console.warn('sync: vai-e-vem em', n); continue; }
      await famRef().collection('cfg').doc(n).set(d); S.sync.cfg[n] = j; SYNC.envios.push({ n, em: ag });
    }
    SYNC.estado = 'ok'; SYNC.ultimo = Date.now(); SYNC.erro = ''; salvaLocal();
  } catch (e) { erroSync(e); }
  finally { empurrando = false; }
}
const MSG_AUTH = { 'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Não há conta com esse e-mail. Toque em “Criar conta”.', 'auth/email-already-in-use': 'Esse e-mail já tem conta. Toque em “Entrar”.', 'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.', 'auth/invalid-email': 'Esse e-mail não parece certo.', 'auth/network-request-failed': 'Sem internet agora. Tente de novo.', 'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos.' };
function cardSync() {
  if (!FB_CFG) return '';
  const u = SYNC.user;
  if (!window.firebase) return `<div class="card"><h2>${ti('cloud', 18, 'style="vertical-align:-3px"')} Sincronização</h2><p class="small muted">Sem internet agora. Quando a conexão voltar, abra o app de novo para sincronizar.</p></div>`;
  if (!u) return `<div class="card" id="sync-card"><h2>${ti('cloud', 18, 'style="vertical-align:-3px"')} Sincronizar os dois celulares</h2>
    <p class="small muted" style="margin-top:-4px">Entre com o seu e-mail. O que um lança aparece no celular do outro. Na primeira vez, toque em “Criar conta”.</p>
    <label class="l">E-mail</label><input class="f" id="sy-email" type="email" autocomplete="username" placeholder="nome@gmail.com">
    <label class="l">Senha</label><input class="f" id="sy-senha" type="password" autocomplete="current-password" placeholder="mínimo 6 caracteres">
    <div class="grid2" style="margin-top:12px"><button class="btn" id="sy-criar">Criar conta</button><button class="btn pri" id="sy-entrar">Entrar</button></div>
    <button class="btn sm full" id="sy-esqueci" style="margin-top:8px;background:none">Esqueci a senha</button></div>`;
  if (!u.emailVerified) return `<div class="card"><h2>${ti('cloud', 18, 'style="vertical-align:-3px"')} Confirme o seu e-mail</h2>
    <p class="small muted" style="margin-top:-4px">Enviamos um link para <b>${esc(u.email)}</b>. Abra o e-mail (veja também o spam), toque no link e volte aqui.</p>
    <div class="grid2"><button class="btn" id="sy-reenviar">Reenviar</button><button class="btn pri" id="sy-confirmei">Já confirmei</button></div>
    <button class="btn sm full" id="sy-sair" style="margin-top:8px;background:none">Sair</button></div>`;
  const quando = SYNC.ultimo ? new Date(SYNC.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  return `<div class="card"><h2>${ti(SYNC.estado === 'erro' ? 'cloud-off' : 'cloud', 18, 'style="vertical-align:-3px"')} Sincronização ${SYNC.estado === 'ok' ? '<span class="tag acc">ligada</span>' : SYNC.estado === 'erro' ? '<span class="tag red">com problema</span>' : '<span class="tag">conectando…</span>'}</h2>
    <p class="small muted" style="margin-top:-4px">Conectado como <b>${esc(u.email)}</b>${quando ? ' · última sincronização às ' + quando : ''}.</p>
    ${SYNC.erro ? `<div class="banner red">${esc(SYNC.erro)}</div>` : ''}
    <div class="grid2"><button class="btn" id="sy-agora">${ti('refresh', 16)} Sincronizar</button><button class="btn" id="sy-sair">${ti('logout', 16)} Sair</button></div>
    <button class="btn sm full" id="sy-baixar" style="margin-top:8px;background:none">${ti('cloud-download', 16)} Baixar tudo de novo da nuvem</button></div>`;
}
function ligaCardSync() {
  const q = s => document.querySelector(s); const A = () => firebase.auth();
  const erro = e => toast(MSG_AUTH[e && e.code] || (e && e.message) || 'Não deu certo');
  const dados = () => { const e = q('#sy-email').value.trim(), s = q('#sy-senha').value; if (!e || !s) { toast('Preencha e-mail e senha'); return null; } return [e, s]; };
  if (q('#sy-entrar')) q('#sy-entrar').onclick = async () => { const d = dados(); if (!d) return; try { await A().signInWithEmailAndPassword(...d); toast('Conectado'); } catch (e) { erro(e); } };
  if (q('#sy-criar')) q('#sy-criar').onclick = async () => { const d = dados(); if (!d) return; try { const r = await A().createUserWithEmailAndPassword(...d); await r.user.sendEmailVerification(); toast('Conta criada. Confirme o seu e-mail.'); render(); } catch (e) { erro(e); } };
  if (q('#sy-esqueci')) q('#sy-esqueci').onclick = async () => { const e = q('#sy-email').value.trim(); if (!e) { toast('Escreva o seu e-mail primeiro'); return; } try { await A().sendPasswordResetEmail(e); toast('Enviamos um link para criar uma senha nova'); } catch (x) { erro(x); } };
  if (q('#sy-reenviar')) q('#sy-reenviar').onclick = async () => { try { await A().currentUser.sendEmailVerification(); toast('Link reenviado'); } catch (e) { erro(e); } };
  if (q('#sy-confirmei')) q('#sy-confirmei').onclick = async () => { const u = A().currentUser; await u.reload(); await u.getIdToken(true); SYNC.user = A().currentUser; if (SYNC.user.emailVerified) { iniciaSync(); toast('E-mail confirmado. Sincronizando…'); } else toast('Ainda não confirmado. Toque no link do e-mail.'); render(); };
  if (q('#sy-sair')) q('#sy-sair').onclick = () => confirma('Sair da sincronização neste celular? Os dados continuam aqui.', async () => { await A().signOut(); render(); }, 'Sair', false);
  if (q('#sy-baixar')) q('#sy-baixar').onclick = () => confirma('Refazer a cópia deste celular com o que está na nuvem? Nada é apagado da nuvem.', baixarDaNuvem, 'Baixar', false);
  if (q('#sy-agora')) q('#sy-agora').onclick = () => { for (const k in S.sync.cfg) S.sync.cfg[k] = ''; empurra().then(() => { toast('Sincronizado'); render(); }); };
}
// ---- apagar: vale para os dois celulares (o que é apagado vai para a nuvem como "apagado", e o outro celular apaga também)
// v70.3: MEIs em lista (nome, de quem é e textos do extrato). S.meiChaves continua gravado (lista simples) para celulares na 70.2.
function meisSync(mudou = true) {
  if (!Array.isArray(S.meis)) S.meis = (S.meiChaves || []).map((k, i) => ({ id: 'mei-' + (i + 1), nome: 'MEI ' + (i + 1), dono: '', chaves: [k], upd: 0 }));
  S.meiChaves = [...new Set(S.meis.flatMap(m => m.chaves || []))]; P.meiChaves = S.meiChaves;
  if (mudou) S.cfgUpd = Object.assign(S.cfgUpd || {}, { mei: Date.now() });
}
// lista simples vinda de um celular na 70.2: mantém nomes e donos do que já existe, tira o que saiu e cria MEI para texto novo
function meisDaLista(L) {
  const set = new Set((L || []).map(k => P.norm(k))), M = (S.meis || []).map(m => Object.assign({}, m, { chaves: (m.chaves || []).filter(k => set.has(P.norm(k))) })).filter(m => m.chaves.length);
  for (const k of L || []) if (!M.some(m => m.chaves.some(x => P.norm(x) === P.norm(k)))) M.push({ id: 'mei-' + uid(), nome: 'MEI ' + (M.length + 1), dono: '', chaves: [k], upd: Date.now() });
  return M;
}
// de qual MEI é o lançamento: o texto do MEI aparece na descrição (nome ou dígitos do CNPJ)
function meiDe(t) {
  const N = P.norm((t.desc || '') + ' ' + (t.nome || '')), D = N.replace(/\D/g, '');
  return (S.meis || []).find(m => (m.chaves || []).some(k => { const K = P.norm(k), Kd = K.replace(/\D/g, ''); return (K && N.includes(K)) || (Kd.length >= 6 && D.includes(Kd)); })) || null;
}
function apagarDados() {
  const ops = [['tx', 'Lançamentos', true], ['div', 'Dívidas e contas fixas', true], ['regras', 'Regras automáticas que vocês criaram', false], ['cats', 'Categorias e orçamentos (voltam ao padrão)', false], ['contas', 'Contas, cartões e crédito em app', false]];
  const s = sheet(`<div class="row between"><h2 style="margin:0">Apagar dados</h2><button class="iconbtn" data-fechar aria-label="Fechar">${ti('x')}</button></div>
    <p class="small muted" style="margin-top:6px">${SYNC.on ? 'Vai apagar <b>nos dois celulares e na nuvem</b>. ' : ''}Não tem como desfazer. Os nomes de vocês e o login continuam.</p>
    <button class="btn full" id="ap-bk" style="margin-bottom:8px">${ti('device-floppy', 16)} Salvar um backup antes</button>
    <button class="btn full" id="ap-zero" style="margin-bottom:10px;color:var(--acc2)">${ti('sparkles', 16)} Começar do zero (mantém regras e categorias)</button>
    ${ops.map(([k, n, on]) => `<label class="row small" style="gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" class="chk" data-ap="${k}" ${on ? 'checked' : ''}> ${n}</label>`).join('')}
    <div class="tiny" id="ap-obs" style="margin-top:6px"></div>
    <label class="l">Para confirmar, escreva APAGAR</label><input class="f" id="ap-conf" autocomplete="off" autocapitalize="characters" placeholder="APAGAR">
    <div class="grid2" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn danger" id="ap-ok">Apagar</button></div>`);
  const ck = k => s.querySelector(`[data-ap="${k}"]`);
  const ajusta = () => { if (ck('contas').checked) { ck('tx').checked = true; ck('tx').disabled = true; s.querySelector('#ap-obs').textContent = 'Ao apagar as contas, os lançamentos delas também são apagados.'; } else { ck('tx').disabled = false; s.querySelector('#ap-obs').textContent = ''; } };
  s.querySelectorAll('[data-ap]').forEach(x => x.onchange = ajusta);
  s.querySelector('#ap-bk').onclick = () => salvarBackup();
  s.querySelector('#ap-zero').onclick = () => { for (const [k] of ops) ck(k).checked = ['tx', 'div', 'contas'].includes(k); ajusta(); s.querySelector('#ap-conf').focus(); toast('Marcado: contas, lançamentos, dívidas, fixas e metas. Escreva APAGAR.'); };
  s.querySelector('#ap-ok').onclick = () => {
    if (P.norm(s.querySelector('#ap-conf').value) !== 'APAGAR') { toast('Escreva APAGAR para confirmar'); return; }
    const q = Object.fromEntries(ops.map(([k]) => [k, ck(k).checked])); if (!Object.values(q).some(Boolean)) { toast('Marque o que quer apagar'); return; }
    const agora = Date.now(), pad = seed();
    if (q.tx) for (const x of S.tx) if (!x.del || !x.zerado) { x.del = true; x.zerado = true; x.upd = agora; }
    if (q.div) { for (const c of S.contratos) marcaApagado('contratos', c.id); for (const f of S.fixas || []) marcaApagado('fixas', f.id); for (const m of S.metas || []) marcaApagado('metas', m.id); S.contratos = []; S.fixas = []; S.metas = []; }
    if (q.regras) { for (const r of S.regras.filter(r => r.user)) marcaApagado('regras', P.norm(r.k)); S.regras = S.regras.filter(r => !r.user); }
    if (q.cats) { S.cats = pad.cats; S.catsUpd = agora; S.orcUpd = S.orcUpd || {}; for (const k of Object.keys(S.orc || {})) S.orcUpd[k] = agora; S.orc = {}; }
    if (q.contas) {
      for (const c of S.contas) marcaApagado('contas', c.id);
      S.contas = []; for (const p of S.pessoas) delete p.contaPrincipal; S.pessoasUpd = agora;
    }
    if (q.contas && q.tx) iniciaRecomeco();
    save(); s.remove(); render(); toast(SYNC.on ? 'Apagado nos dois celulares' : 'Dados apagados');
  };
}
// baixa tudo de novo da nuvem (não apaga nada lá): primeiro envia o que falta, depois refaz a cópia deste celular
async function baixarDaNuvem() {
  if (!SYNC.on) return;
  toast('Enviando o que falta…');
  await empurra(); if (SYNC.estado === 'erro') { toast('Não deu para falar com a nuvem agora. Nada foi mudado.'); return; }
  paraSync();
  const eu = S.eu, pessoas = S.pessoas, pad = seed();
  Object.assign(S, { tx: [], contas: pad.contas, contratos: [], fixas: [], metas: [], regras: pad.regras, cats: pad.cats, catsUpd: 0, orc: {}, orcUpd: {}, apagados: {}, sync: { tx: {}, cfg: {} }, eu, pessoas, pessoasUpd: 0 });
  salvaLocal(); iniciaSync(); render(); toast('Baixando tudo de novo da nuvem…');
}
// itens apagados de listas (contas fixas, dívidas, contas): guardados para a sincronização não trazer de volta
function marcaApagado(lista, id) { S.apagados = S.apagados || {}; (S.apagados[lista] = S.apagados[lista] || {})[id] = Date.now(); }
// conta para a fatura: compras e também parcelas de dívida lançadas no cartão (Pix no crédito, limite convertido)
const naFatura = t => t.tipo === 'despesa' || (t.tipo === 'pagdivida' && t.valor < 0 && ['cartao', 'loja'].includes((conta(t.conta) || {}).tipo));
// v67.6: compra de cartão só é paga quando tem pagamento ligado (pagoEm) ou quando vocês marcaram que já pagaram (quitada). Vencimento passado não paga nada sozinho.
const pagaT = t => !!(t && (t.pagoEm || t.quitada));
const abertoT = t => !!(t && t.venc && !pagaT(t));

// vencimento de compra em cartão com fechamento/vencimento configurados
function vencCartao(c, data) {
  if (!c || !c.fech || !c.venc) return null;
  let [y, m, d] = data.split('-').map(Number);
  if (d >= c.fech) { m++; if (m > 12) { m = 1; y++; } }
  if (c.venc <= c.fech) { m++; if (m > 12) { m = 1; y++; } }
  const last = new Date(y, m, 0).getDate();
  return P.iso(y, m, Math.min(c.venc, last));
}
// como o cartão cobra: fatura mensal (fechamento/vencimento), cada compra vence em X dias (BônusCred) ou parcelas mensais por compra (Mercado Crédito)
const cobraDe = c => !c ? null : c.cobra || (c.prazo ? 'prazo' : 'fatura');
const COBRA = { fatura: 'Fatura mensal', prazo: 'Cada compra vence em X dias', parcelas: 'Parcelas por compra' };
const ehNubank = c => /NUBANK|NU PAGAMENTOS/.test(P.norm(((c && c.banco) || '') + ' ' + ((c && c.nome) || '')));
const ehShopee = c => /SHOPEE/.test(P.norm(((c && c.banco) || '') + ' ' + ((c && c.nome) || '')));
const fechNubank = venc => { let f = venc - 7; if (f < 1) f += 30; return f; }; // Nubank fecha 7 dias antes do vencimento
// 1ª parcela: no dia das parcelas do mês seguinte à compra (sem dia: 30 dias depois)
function vencParcela(c, data) {
  if (!c || !c.diaParc) return P.addDays(data, 30);
  let [y, m] = data.split('-').map(Number); m++; if (m > 12) { m = 1; y++; }
  return P.iso(y, m, Math.min(c.diaParc, new Date(y, m, 0).getDate()));
}
function vencDe(c, data) {
  if (!c || !data) return null; const k = cobraDe(c);
  if (k === 'prazo') return c.prazo ? P.addDays(data, c.prazo) : null;
  if (k === 'parcelas') return vencParcela(c, data);
  return vencCartao(c, data);
}
// compras feitas a partir do dia do fechamento já caem na fatura seguinte: é o dia com mais prazo para pagar
const melhorDia = c => cobraDe(c) === 'fatura' && c.fech ? c.fech : null;
// quanto do limite está ocupado: compras lançadas que ainda vão vencer + parcelas futuras ainda não lançadas
// cobranças que entram no valor a pagar mas não usam o limite (ex.: mensalidade "Bônus da Sorte" do BônusCred)
const SEM_LIMITE = { bonuscred: ['BONUS DA SORTE'] };
const semLimite = (c, t) => { const K = (c.semLimite || []).concat(SEM_LIMITE[c.logo] || SEM_LIMITE[(bancoDe(c) || [])[4]] || []).map(P.norm); const N = P.norm((t.desc || '') + ' ' + (t.nome || '')); return K.some(k => k && N.includes(k)); };
// resumo de um cartão ou crédito de loja: quanto falta pagar, próximo vencimento, vencidas e por mês
function blocoCartao(c) {
  const hoje = today();
    const itens = live().filter(t => t.conta === c.id && naFatura(t));
    const semVenc = itens.filter(t => !t.venc).length;
    const atrs = itens.filter(atrasada);
    const futuros = itens.filter(t => t.venc && t.venc >= hoje && !pagaT(t)).concat(atrs);
    let porMes = {}; for (const t of futuros) { const k = mkey(t.venc); porMes[k] = (porMes[k] || 0) - t.valor; }
    let tot = futuros.reduce((a, t) => a - t.valor, 0);
    let prox = futuros.sort((a, b) => a.venc.localeCompare(b.venc))[0];
    // cartão com fatura: soma também as parcelas futuras que o extrato ainda não trouxe (Pix no crédito, compras parceladas)
    if (cobraDe(c) === 'fatura' && !atrs.length) { const A = abertoCartao(c); if (A.total > tot + 0.004) { tot = A.total; porMes = A.porMes; const pv = A.parcelas.map(g => g.proxVenc).filter(Boolean).sort()[0]; if (pv && (!prox || pv < prox.venc)) prox = { venc: pv }; } }
    return { c, tot, porMes, prox, semVenc, n: itens.length, atr: atrs.reduce((a, t) => a - t.valor, 0), nAtr: atrs.length };
}
// quanto do limite está em uso: nas lojas com juros por compra (Shopee), só o produto que falta pagar
function usoLimite(c, A) { A = A || abertoCartao(c); const J = jurosLojas().contas[c.id]; return r2(Math.max(0, A.usoLim - (J ? J.jurAb : 0)) + (c.limiteEmp > 0 ? 0 : usoEmpApp(c))); }
// dinheiro emprestado pelo app (contrato com appConta): o que falta pagar do valor recebido, sem os juros futuros
function usoEmpApp(c) {
  return r2((S.contratos || []).filter(k => k.appConta === c.id).reduce((a, k) => { const r = restoContrato(k); if (!(r > 0.004)) return a; const raz = k.liberado > 0 && k.totalPagar > 0 ? Math.min(1, k.liberado / k.totalPagar) : 1; return a + r * raz; }, 0));
}
// ---- v68.9: parcelas da mesma compra ficam ligadas por um código (t.compra), guardado na parcela.
// Ligação: mesmo cartão, mesmo nº de parcelas, posição livre no grupo, mês da compra com folga de 1 mês, valor parecido (até R$ 1 ou 3%;
// a 1ª parcela pode ter centavos, juros ou IOF diferentes) e, havendo mais de uma compra possível, o nome desempata. Sem certeza, não liga (Saúde dos dados).
const parcDe = t => { const m = /^(\d+)\/(\d+)$/.exec(t.parc || ''); return m ? { k: +m[1], n: +m[2] } : null; };
function mesCompra(t, c) { const p = parcDe(t), v = t.venc || vencDe(c, t.data) || t.data; return mkey(addMeses(v, -(p.k - 1))); }
const palavras = x => new Set(P.norm(x || '').split(/[^A-Z0-9]+/).filter(w => w.length >= 4));
function ligaParcelas(contaId) {
  const ag = Date.now(); let n = 0;
  const contas = S.contas.filter(c => ehCart(c) && (!contaId || c.id === contaId));
  for (const c of contas) {
    const L = live().filter(t => t.conta === c.id && t.valor < 0 && parcDe(t));
    const G = new Map();
    const gr = id => { let g = G.get(id); if (!g) G.set(id, g = { id, n: 0, idx: new Set(), vals: [], v1: [], mes: [], nomes: new Set() }); return g; };
    const poe = (g, t) => { const p = parcDe(t); g.n = p.n; g.idx.add(p.k); (p.k === 1 ? g.v1 : g.vals).push(-t.valor); g.mes.push(mesCompra(t, c)); for (const w of palavras(t.nome || t.desc)) g.nomes.add(w); };
    for (const t of L) if (t.compra) poe(gr(t.compra), t);
    const soltos = L.filter(t => !t.compra).sort((a, b) => parcDe(a).k - parcDe(b).k || a.data.localeCompare(b.data) || String(a.id).localeCompare(String(b.id)));
    for (const t of soltos) {
      const p = parcDe(t), v = -t.valor, mc = mesCompra(t, c), dm = (a, b) => Math.abs((+a.slice(0, 4) * 12 + +a.slice(5)) - (+b.slice(0, 4) * 12 + +b.slice(5)));
      const perto = (ref, x, solta) => Math.abs(ref - x) <= Math.max(solta ? 2 : 1, ref * (solta ? 0.06 : 0.03));
      const cands = [...G.values()].filter(g => g.n === p.n && !g.idx.has(p.k) && g.mes.some(m => dm(m, mc) <= 1) && (
        g.vals.length && p.k !== 1 ? g.vals.some(x => perto(x, v)) : (g.vals.concat(g.v1)).some(x => perto(x, v, true))));
      let alvo = null;
      if (cands.length === 1) alvo = cands[0];
      else if (cands.length > 1) {
        const nm = palavras(t.nome || t.desc), pc = cands.map(g => [g, [...nm].filter(w => g.nomes.has(w)).length]), mx = Math.max(...pc.map(x => x[1])), top = pc.filter(x => x[1] === mx && mx > 0).map(x => x[0]);
        if (top.length === 1) alvo = top[0];
        else { const T = top.length ? top : cands, igual = T.every(g => [...g.nomes].sort().join() === [...T[0].nomes].sort().join() && g.mes.join() === T[0].mes.join()); if (igual) alvo = T[0]; } // compras gêmeas: tanto faz qual
      }
      if (!alvo && cands.length > 1) { if (!t.compraDuvida) { t.compraDuvida = true; t.upd = ag; n++; } continue; }
      if (!alvo) alvo = gr('cp:' + uid());
      t.compra = alvo.id; delete t.compraDuvida; t.upd = ag; poe(alvo, t); n++;
    }
  }
  if (n) IDX = null;
  return n;
}
function abertoCartao(c) {
  const hoje = today(), hojeMk = mkey(hoje), porMes = {}, grupos = new Map(); let total = 0, foraLim = 0;
  const add = (m, v) => { if (m < hojeMk) m = hojeMk; porMes[m] = (porMes[m] || 0) + v; total += v; };
  for (const t of live()) {
    if (t.conta !== c.id || !naFatura(t)) continue;
    const aberto = abertoT(t);
    if (aberto) { add(mkey(t.venc), -t.valor); if (semLimite(c, t)) foraLim -= t.valor; }
    const p = /^(\d+)\/(\d+)$/.exec(t.parc || ''); if (!p || t.valor >= 0) continue;
    // mesma compra: nº de parcelas, mês da 1ª e valor (o nome pode vir diferente de um extrato/print para outro)
    const k = t.compra ? 'c|' + t.compra : 'u|' + t.id; // v68.9: ligação guardada (antes: nº de parcelas + mês + valor, que quebrava com centavos, juros e antecipação)
    let g = grupos.get(k); if (!g) grupos.set(k, g = { compra: t.compra || null, nome: t.nome || t.desc, de: +p[2], valor: -t.valor, max: 0, maxT: t, prox: null, proxVenc: null });
    if (t.compraAte != null && t.compraAte < g.de) g.de = t.compraAte; // compra encerrada (apagou “esta e as próximas”)
    if (+p[1] > 1 && (g.max <= 1 || +p[1] > g.max)) g.valor = -t.valor; // valor das próximas: o de uma parcela que não é a 1ª
    if (+p[1] > g.max) { g.max = +p[1]; g.maxT = t; }
    if (aberto && (!g.prox || +p[1] < g.prox)) { g.prox = +p[1]; g.proxVenc = t.venc; }
  }
  for (const g of grupos.values()) {
    // parcelas que o extrato ainda não trouxe: as que já venceram foram cobradas em faturas passadas (já pagas), só contam as que vêm
    const v0 = g.maxT.venc || vencDe(c, g.maxT.data) || g.maxT.data, fat = cobraDe(c) === 'fatura'; let prim = null, nPrim = 0, nFut = 0;
    for (let k = g.max + 1; k <= g.de; k++) { const vk = vencParcFutura(c, v0, g.max, k); if (fat && vk < hoje && !g.prox) continue; add(mkey(vk), g.valor); nFut++; if (!prim) { prim = vk; nPrim = k; } }
    g.faltam = g.prox ? g.de - g.prox + 1 : nFut; if (!g.prox && nFut) { g.prox = nPrim; g.proxVenc = prim; }
  }
  return { total: Math.round(total * 100) / 100, usoLim: Math.round((total - foraLim) * 100) / 100, porMes, parcelas: [...grupos.values()].filter(g => g.faltam > 0).sort((a, b) => (a.proxVenc || '').localeCompare(b.proxVenc || '')) };
}

