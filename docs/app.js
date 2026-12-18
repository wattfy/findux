import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const APP_URL = location.origin + location.pathname.replace(/index\.html$/, '');

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const ymOf = s => String(s).slice(0, 7);
const addM = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++ } while (m < 1) { m += 12; y-- } return y + '-' + pad(m) };
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const mLabel = ym => { const [y, m] = ym.split('-'); return MES[m - 1] + ' ' + y };
const pdate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) };
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = v => brl.format(v || 0);
const r2 = v => Math.round(v * 100) / 100;
const parseNum = s => { s = String(s ?? '').replace(/[R$\s]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = parseFloat(s); return isFinite(n) ? n : NaN };
const toISO = s => { s = String(s || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[1] + '-' + m[2] + '-' + m[3]; m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s); if (m) { const y = m[3].length == 2 ? '20' + m[3] : m[3]; return y + '-' + pad(m[2]) + '-' + pad(m[1]) } return '' };
const ls = { get: k => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch { } } };

const OUT = ['Mercado', 'Restaurantes', 'Transporte', 'Moradia', 'Contas', 'Saúde', 'Lazer', 'Assinaturas', 'Educação', 'Compras', 'Pets', 'Outros'];
const IN = ['Salário', 'Extra', 'Rendimentos', 'Reembolso', 'Outros'];
const PAG = ['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Boleto'];
const KW = [['Restaurantes', /ifood|restaurante|lanche|almo[cç]o|jantar|pizza|burger|rappi|caf[eé]|padoca|sushi|bar\b/i], ['Mercado', /mercado|supermerc|atacad|hortifruti|padaria|a[cç]ougue|carrefour|assa[ií]|feira/i], ['Transporte', /uber|\b99\b|gasolina|combust|posto|estaciona|[oô]nibus|metr[oô]|ped[aá]gio|t[aá]xi/i], ['Moradia', /aluguel|condom[ií]nio|iptu|reforma/i], ['Contas', /\bluz\b|energia|[aá]gua|internet|telefone|celular|\bg[aá]s\b|enel|sabesp|vivo|claro|\btim\b/i], ['Saúde', /farm[aá]cia|drogaria|m[eé]dic|consulta|exame|plano de sa|academia|dentista/i], ['Assinaturas', /netflix|spotify|prime|disney|hbo|\bmax\b|youtube|icloud|assinatura|globoplay|deezer/i], ['Lazer', /cinema|show|viagem|hotel|ingresso|passeio|parque/i], ['Educação', /escola|curso|faculdade|livro|mensalidade/i], ['Compras', /roupa|loja|amazon|mercado ?livre|shopee|magalu|shein|presente/i], ['Pets', /pet|ra[cç][aã]o|veterin/i]];
const KWIN = [['Salário', /sal[aá]rio|holerite|folha/i], ['Rendimentos', /rendimento|juros|dividend|cdb/i], ['Reembolso', /reembols|estorno|devolu/i], ['Extra', /freela|venda|b[oô]nus|extra|pix recebido/i]];
const guessCat = (d, tipo) => { for (const [c, r] of (tipo == 'entrada' ? KWIN : KW)) if (r.test(d || '')) return c; return 'Outros' };

const S = { user: null, ready: false, cart: null, carts: [], tx: [], rec: [], lim: {}, mem: [], perf: {}, conv: [], month: ymOf(today()), view: 'resumo', pv: [], imp: [], impPos: false, impPag: '', impMsg: '', aiOff: false, ch: null };

/* ---------- telas ---------- */
const show = id => { for (const s of ['load', 'auth', 'reset', 'app']) $('#s-' + s).classList.toggle('hid', s != id) };
const setSync = t => { $('#sync').textContent = t };
let tT, tFn;
function toast(m, undo) { $('#tmsg').textContent = m; tFn = undo; $('#tundo').classList.toggle('hid', !undo); $('#toast').classList.add('open'); clearTimeout(tT); tT = setTimeout(() => $('#toast').classList.remove('open'), undo ? 6000 : 3500) }
$('#tundo').addEventListener('click', () => { $('#toast').classList.remove('open'); tFn && tFn() });
const fail = (what, e) => { console.error(what, e); toast(what + ': ' + (e?.message || 'erro de conexão')) };

/* ---------- login ---------- */
let mode = 'entrar';
function setMode(m) {
  mode = m;
  $('#atitle').textContent = m == 'criar' ? 'Criar conta' : 'Entrar';
  $('#a-go').textContent = m == 'criar' ? 'Criar conta' : 'Entrar';
  $('#a-troca').textContent = m == 'criar' ? 'Já tenho conta' : 'Criar conta';
  $('#a-nome-w').classList.toggle('hid', m != 'criar');
  $('#a-senha').autocomplete = m == 'criar' ? 'new-password' : 'current-password';
  $('#amsg').textContent = '';
}
const AUTH_ERR = { invalid_credentials: 'E-mail ou senha incorretos.', email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos e tente de novo.', user_already_exists: 'Já existe uma conta com esse e-mail. Toque em "Já tenho conta".', weak_password: 'Senha fraca: use pelo menos 6 caracteres, misturando letras e números.', over_email_send_rate_limit: 'Muitos e-mails enviados. Espere alguns minutos e tente de novo.', email_address_invalid: 'Esse e-mail não parece válido.' };
const authMsg = e => AUTH_ERR[e?.code] || e?.message || 'Não deu certo. Verifique a conexão e tente de novo.';
$('#a-troca').addEventListener('click', () => setMode(mode == 'criar' ? 'entrar' : 'criar'));
$('#af').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#a-email').value.trim().toLowerCase(), password = $('#a-senha').value, nome = $('#a-nome').value.trim();
  if (!email || password.length < 6) { $('#amsg').textContent = 'Preencha o e-mail e uma senha com pelo menos 6 caracteres.'; return }
  $('#a-go').disabled = true; $('#amsg').textContent = mode == 'criar' ? 'Criando sua conta…' : 'Entrando…';
  try {
    if (mode == 'criar') {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nome }, emailRedirectTo: APP_URL } });
      if (error) throw error;
      if (!data.session) { $('#amsg').textContent = 'Pronto! Enviamos um link para ' + email + '. Abra o link para confirmar e depois entre aqui.'; setTimeout(() => { mode = 'entrar'; $('#atitle').textContent = 'Entrar'; $('#a-go').textContent = 'Entrar'; $('#a-troca').textContent = 'Criar conta'; $('#a-nome-w').classList.add('hid') }, 0) }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (err) { $('#amsg').textContent = authMsg(err) }
  $('#a-go').disabled = false;
});
$('#a-esqueci').addEventListener('click', async () => {
  const email = $('#a-email').value.trim().toLowerCase();
  if (!email) { $('#amsg').textContent = 'Digite seu e-mail acima e toque de novo em "Esqueci a senha".'; $('#a-email').focus(); return }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
  $('#amsg').textContent = error ? authMsg(error) : 'Se existir uma conta com ' + email + ', enviamos um link para criar uma nova senha.';
});
$('#rf').addEventListener('submit', async e => {
  e.preventDefault();
  const { error } = await sb.auth.updateUser({ password: $('#r-senha').value });
  if (error) { $('#rmsg').textContent = authMsg(error); return }
  $('#rmsg').textContent = 'Senha alterada.'; history.replaceState(null, '', APP_URL); S.ready = false;
  const { data } = await sb.auth.getSession(); onAuth('SIGNED_IN', data.session);
});
sb.auth.onAuthStateChange((ev, session) => setTimeout(() => onAuth(ev, session), 0));
async function onAuth(ev, session) {
  if (ev == 'PASSWORD_RECOVERY') { show('reset'); return }
  if (!session) { S.user = null; S.ready = false; if (S.ch) { sb.removeChannel(S.ch); S.ch = null } setMode('entrar'); show('auth'); return }
  if (S.ready && S.user?.id == session.user.id) return;
  if (!$('#s-reset').classList.contains('hid')) return;
  S.user = session.user; await boot();
}
$('#retry').addEventListener('click', () => boot());

/* ---------- dados ---------- */
async function all(q) { // busca paginada (o Supabase devolve no máximo 1000 linhas por vez)
  const out = []; for (let i = 0; ; i += 1000) { const { data, error } = await q().range(i, i + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out }
}
const num = r => ({ ...r, valor: +r.valor });
async function boot() {
  show('load'); $('#loadmsg').textContent = 'Carregando suas finanças…'; $('#retry').classList.add('hid');
  try {
    const before = +(ls.get('findux.n') || 0);
    const { data: cid, error } = await sb.rpc('iniciar'); if (error) throw error;
    await loadCarts();
    const saved = ls.get('findux.cart');
    const joined = before && S.carts.length > before;
    S.cart = !joined && S.carts.some(c => c.id == saved) ? saved : cid;
    ls.set('findux.n', String(S.carts.length));
    await openCart();
    S.ready = true; show('app'); render();
    if (joined) toast('Você entrou na carteira "' + (cartName()) + '"');
  } catch (e) {
    console.error(e); $('#loadmsg').textContent = 'Não consegui carregar seus dados (' + (e?.message || 'sem conexão') + ').'; $('#retry').classList.remove('hid');
  }
}
const cartName = () => S.carts.find(c => c.id == S.cart)?.nome || 'Minhas finanças';
async function loadCarts() { const { data, error } = await sb.from('carteiras').select('id,nome,dono').order('criado_em'); if (error) throw error; S.carts = data }
async function openCart() {
  ls.set('findux.cart', S.cart);
  await sb.rpc('gerar_recorrentes', { c: S.cart });
  await Promise.all([loadTx(), loadRec(), loadLim(), loadMem()]);
  subscribe();
}
async function loadTx() {
  const from = addM(S.month, -6) + '-01', to = addM(S.month, 1) + '-01';
  const rows = await all(() => sb.from('lancamentos').select('*').eq('carteira_id', S.cart).eq('apagado', false).gte('data', from).lt('data', to).order('data', { ascending: false }));
  S.tx = rows.map(num); S.txFor = S.month;
}
async function loadRec() { const { data, error } = await sb.from('recorrencias').select('*').eq('carteira_id', S.cart).order('dia'); if (error) throw error; S.rec = data.map(num) }
async function loadLim() { const { data, error } = await sb.from('orcamentos').select('categoria,limite').eq('carteira_id', S.cart); if (error) throw error; S.lim = Object.fromEntries(data.map(r => [r.categoria, +r.limite])) }
async function loadMem() {
  const [m, c] = await Promise.all([sb.from('membros').select('user_id,criado_em').eq('carteira_id', S.cart).order('criado_em'), sb.from('convites').select('id,email').eq('carteira_id', S.cart).order('criado_em')]);
  if (m.error) throw m.error; S.mem = m.data; S.conv = c.data || [];
  const ids = [...new Set([...S.mem.map(x => x.user_id), S.user.id])];
  const { data: p } = await sb.from('perfis').select('id,nome,email').in('id', ids);
  S.perf = Object.fromEntries((p || []).map(x => [x.id, x]));
}
let rt = {};
const later = (k, fn) => { clearTimeout(rt[k]); rt[k] = setTimeout(async () => { try { await fn(); render() } catch (e) { console.error(e) } }, 400) };
function subscribe() {
  if (S.ch) sb.removeChannel(S.ch);
  const f = 'carteira_id=eq.' + S.cart;
  S.ch = sb.channel('c-' + S.cart)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lancamentos', filter: f }, () => later('tx', loadTx))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'recorrencias', filter: f }, () => later('rec', loadRec))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orcamentos', filter: f }, () => later('lim', loadLim))
    .subscribe();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState == 'visible' && S.ready) later('vis', async () => { await sb.rpc('gerar_recorrentes', { c: S.cart }); await Promise.all([loadTx(), loadRec()]) });
});

/* ---------- gravação ---------- */
const row = o => ({ carteira_id: S.cart, tipo: o.tipo, valor: r2(o.valor), descricao: String(o.desc || '').slice(0, 80), categoria: o.cat, pagamento: o.pag || '', data: o.data });
function merge(rows) { const m = new Map(S.tx.map(t => [t.id, t])); for (const r of rows) { if (r.apagado) m.delete(r.id); else m.set(r.id, num(r)) } S.tx = [...m.values()]; render() }
async function insertTx(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += 200) { const { data, error } = await sb.from('lancamentos').insert(rows.slice(i, i + 200)).select(); if (error) throw error; out.push(...data) }
  merge(out); return out;
}
async function commit(o, rec) {
  if (rec) {
    const { data: r, error } = await sb.from('recorrencias').insert({ carteira_id: S.cart, tipo: o.tipo, valor: r2(o.valor), descricao: o.desc, categoria: o.cat, pagamento: o.pag || '', dia: +o.data.slice(8), inicio: o.data.slice(0, 8) + '01' }).select().single();
    if (error) throw error; S.rec.push(num(r));
    return insertTx([{ ...row(o), recorrencia_id: r.id }]);
  }
  const n = Math.max(1, Math.min(24, o.parc | 0 || 1));
  if (n > 1 && o.tipo == 'saida') {
    const grupo = crypto.randomUUID(), base = Math.floor(o.valor / n * 100) / 100, day = +o.data.slice(8), rows = [];
    for (let i = 0; i < n; i++) {
      const m = addM(ymOf(o.data), i), [y, mm] = m.split('-').map(Number), last = new Date(y, mm, 0).getDate();
      rows.push({ ...row(o), valor: i == n - 1 ? r2(o.valor - base * (n - 1)) : base, descricao: (o.desc + ' (' + (i + 1) + '/' + n + ')').slice(0, 80), data: m + '-' + pad(Math.min(day, last)), grupo });
    }
    return insertTx(rows);
  }
  return insertTx([row(o)]);
}
async function updateTx(id, o) {
  const p = row(o); delete p.carteira_id;
  const { data, error } = await sb.from('lancamentos').update(p).eq('id', id).select().single(); if (error) throw error; merge([data]);
}
async function removeTx(id) {
  const t = S.tx.find(x => x.id == id); if (!t) return;
  try {
    if (t.recorrencia_id) { const { error } = await sb.from('lancamentos').update({ apagado: true }).eq('id', id); if (error) throw error }
    else { const { error } = await sb.from('lancamentos').delete().eq('id', id); if (error) throw error }
    S.tx = S.tx.filter(x => x.id != id); render();
    toast('Lançamento apagado', async () => {
      try {
        if (t.recorrencia_id) { const { data, error } = await sb.from('lancamentos').update({ apagado: false }).eq('id', id).select().single(); if (error) throw error; merge([data]) }
        else { const { valor, ...rest } = t; await insertTx([{ ...rest, valor }]) }
      } catch (e) { fail('Não foi possível desfazer', e) }
    });
  } catch (e) { fail('Não foi possível apagar', e) }
}
let limT = {};
function saveLim(cat) {
  clearTimeout(limT[cat]); limT[cat] = setTimeout(async () => {
    const v = S.lim[cat];
    const { error } = v > 0 ? await sb.from('orcamentos').upsert({ carteira_id: S.cart, categoria: cat, limite: v }) : await sb.from('orcamentos').delete().eq('carteira_id', S.cart).eq('categoria', cat);
    if (error) fail('Orçamento não salvo', error);
  }, 500);
}

/* ---------- cálculos ---------- */
const ofMonth = m => S.tx.filter(t => ymOf(t.data) == m);
const sum = (a, tipo) => a.filter(t => t.tipo == tipo).reduce((s, t) => s + t.valor, 0);
const byCat = a => { const o = {}; for (const t of a) if (t.tipo == 'saida') o[t.categoria] = (o[t.categoria] || 0) + t.valor; return o };
const who = id => S.perf[id]?.nome || S.perf[id]?.email || 'Alguém';

/* ---------- interpretação (IA no servidor, com leitura simples de reserva) ---------- */
async function callAI(body) {
  if (S.aiOff) return null;
  const { data, error } = await sb.functions.invoke('interpretar', { body });
  if (!error) return data;
  let code = ''; try { code = (await error.context?.json())?.erro || '' } catch { }
  if (code == 'sem_chave' || code == 'chave_invalida') S.aiOff = code;
  throw Object.assign(new Error(code || 'ia'), { code });
}
function simpleParse(t) {
  return t.split(/[;\n]|\s+e\s+(?=(?:mais\s+)?(?:\d|r\$|gastei|paguei|comprei|recebi|ganhei))/i).map(p => {
    let parc = 1; p = p.replace(/(\d+)\s*(?:x|vezes)\b/i, (_, n) => { parc = +n; return '' });
    const m = /(?:r\$\s*)?(\d+(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)/i.exec(p); if (!m) return null;
    const tipo = /recebi|ganhei|sal[aá]rio|entrou|caiu|reembols/i.test(p) ? 'entrada' : 'saida';
    let d = new Date(); if (/anteontem/i.test(p)) d.setDate(d.getDate() - 2); else if (/ontem/i.test(p)) d.setDate(d.getDate() - 1);
    const dm = /dia\s+(\d{1,2})/i.exec(p); if (dm) d = new Date(d.getFullYear(), d.getMonth(), +dm[1]);
    const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const pag = PAG.find(x => new RegExp(plain(x).slice(0, 4), 'i').test(plain(p))) || '';
    const desc = p.replace(m[0], '').replace(/\b(gastei|paguei|comprei|recebi|ganhei|reais|real|conto|pila|no|na|nos|nas|de|do|da|em|com|um|uma|hoje|ontem|anteontem|pix|d[eé]bito|cr[eé]dito|dinheiro|boleto|cart[aã]o|dia\s+\d+)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    return { tipo, valor: m[1], descricao: desc ? desc[0].toUpperCase() + desc.slice(1) : '', data: dstr(d), pagamento: pag, parcelas: parc };
  }).filter(Boolean);
}
function norm(x) {
  if (!x) return null;
  const tipo = x.tipo == 'entrada' ? 'entrada' : 'saida', valor = Math.abs(typeof x.valor == 'number' ? x.valor : parseNum(x.valor));
  if (!(valor > 0)) return null;
  const cats = tipo == 'entrada' ? IN : OUT, desc = String(x.descricao || '').slice(0, 80);
  return { tipo, valor: r2(valor), desc: desc || 'Sem descrição', cat: cats.includes(x.categoria) ? x.categoria : guessCat(desc, tipo), data: /^\d{4}-\d{2}-\d{2}$/.test(x.data || '') ? x.data : today(), pag: PAG.includes(x.pagamento) ? x.pagamento : '', parc: Math.max(1, Math.min(24, parseInt(x.parcelas) || 1)) };
}
const sayMsg = t => { $('#saymsg').textContent = t };
let busy = false;
async function interpret() {
  const t = $('#say').value.trim(); if (!t || busy) return; busy = true; $('#go').disabled = true;
  let items = null, note = '';
  if (!S.aiOff) {
    sayMsg('Interpretando…');
    try { const r = await callAI({ texto: t, hoje: today(), diaSemana: DIA[new Date().getDay()] }); items = r?.itens }
    catch (e) { note = S.aiOff ? 'IA desligada (falta configurar a chave); usei a leitura simples.' : 'A IA não respondeu agora; usei a leitura simples.' }
  }
  if (!Array.isArray(items)) items = simpleParse(t);
  const got = items.map(norm).filter(Boolean);
  busy = false; $('#go').disabled = false;
  if (!got.length) { sayMsg('Não encontrei um valor. Tente: "gastei 32 reais de uber hoje".'); return }
  sayMsg(note || (got.length > 1 ? 'Confira os ' + got.length + ' lançamentos:' : 'Confira antes de salvar:'));
  S.pv = got; $('#say').value = ''; renderPv();
}
function renderPv() {
  $('#pv').innerHTML = S.pv.map((o, i) => `<div class="card"><div class="t"><span class="v ${o.tipo == 'entrada' ? 'in' : 'out'}">${o.tipo == 'entrada' ? '+' : '−'} ${esc(money(o.valor))}</span><span class="meta">${esc(pdate(o.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }))}</span></div>
  <div>${esc(o.desc)}</div><div class="meta">${esc(o.cat)}${o.pag ? ' · ' + esc(o.pag) : ''}${o.parc > 1 ? ' · ' + o.parc + 'x de ' + esc(money(o.valor / o.parc)) : ''}</div>
  <div class="acts"><button class="primary" data-pv="ok" data-i="${i}">Salvar</button><button data-pv="ed" data-i="${i}">Editar</button><button data-pv="no" data-i="${i}">Descartar</button></div></div>`).join('')
    + (S.pv.length > 1 ? '<button class="primary" data-pv="all">Salvar todos</button>' : '');
}
$('#pv').addEventListener('click', async e => {
  const b = e.target.closest('[data-pv]'); if (!b) return; const i = +b.dataset.i, k = b.dataset.pv;
  try {
    if (k == 'all') { const a = S.pv; S.pv = []; renderPv(); for (const o of a) await commit(o); sayMsg(a.length + ' lançamentos salvos.'); return }
    const o = S.pv[i]; S.pv.splice(i, 1); renderPv();
    if (k == 'ok') { await commit(o); sayMsg('Salvo: ' + o.desc + ', ' + money(o.valor) + '.') }
    if (k == 'ed') openForm(o);
    if (!S.pv.length && k == 'no') sayMsg('');
  } catch (err) { fail('Não foi possível salvar', err) }
});

/* ---------- voz (reconhecimento do próprio navegador) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const b = $('#mic'); b.classList.remove('hid');
  let rec = null, base = '', heard = '';
  b.addEventListener('click', () => {
    if (rec) { rec.stop(); return }
    rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false;
    base = $('#say').value.trim(); heard = '';
    rec.onresult = ev => { let fin = '', tmp = ''; for (const r of ev.results) (r.isFinal ? (fin += r[0].transcript + ' ') : (tmp += r[0].transcript)); heard = fin.trim(); $('#say').value = (base + ' ' + fin + tmp).trim() };
    rec.onerror = ev => { sayMsg(ev.error == 'not-allowed' || ev.error == 'service-not-allowed' ? 'Microfone bloqueado: libere nas configurações do navegador ou use o microfone do teclado.' : 'Não consegui ouvir. Tente de novo.') };
    rec.onend = () => { rec = null; b.classList.remove('on'); b.setAttribute('aria-label', 'Falar'); if (heard || $('#say').value.trim() != base) { sayMsg(''); interpret() } else if (/Ouvindo/.test($('#saymsg').textContent)) sayMsg('') };
    try { rec.start(); b.classList.add('on'); b.setAttribute('aria-label', 'Parar de ouvir'); sayMsg('Ouvindo… fale e espere um instante.') } catch (e) { rec = null; sayMsg('Não consegui ligar o microfone.') }
  });
}

/* ---------- formulário ---------- */
const fill = (sel, arr, v) => { $(sel).innerHTML = arr.map(x => `<option${x == v ? ' selected' : ''}>${esc(x)}</option>`).join('') };
function syncForm() {
  const tipo = $('#f-in').checked ? 'entrada' : 'saida', cur = $('#f-cat').value, cats = tipo == 'entrada' ? IN : OUT;
  fill('#f-cat', cats, cats.includes(cur) ? cur : cats[0]);
  $('#f-extra').classList.toggle('hid', !!$('#f-id').value);
  $('#f-parc').closest('label').classList.toggle('hid', tipo == 'entrada');
  $('#f-vl').textContent = (+$('#f-parc').value > 1 && tipo == 'saida') ? 'Valor total' : 'Valor';
}
function openForm(o = {}) {
  $('#f-id').value = o.id || '';
  (o.tipo == 'entrada' ? $('#f-in') : $('#f-out')).checked = true;
  $('#f-valor').value = o.valor ? String(o.valor).replace('.', ',') : '';
  $('#f-data').value = o.data || today(); $('#f-desc').value = o.desc ?? o.descricao ?? '';
  fill('#f-cat', o.tipo == 'entrada' ? IN : OUT, o.cat ?? o.categoria); fill('#f-pag', ['', ...PAG], o.pag ?? o.pagamento ?? '');
  $('#f-parc').value = o.parc || 1; $('#f-rec').checked = false;
  $('#fmt').textContent = o.id ? 'Editar lançamento' : 'Novo lançamento';
  syncForm(); $('#ov').classList.add('open'); setTimeout(() => $('#f-valor').focus(), 50);
}
const closeForm = () => $('#ov').classList.remove('open');
$('#fm').addEventListener('change', e => { if (/f-(in|out|parc)/.test(e.target.id)) syncForm() });
$('#f-parc').addEventListener('input', syncForm);
$('#f-cancel').addEventListener('click', closeForm);
$('#ov').addEventListener('click', e => { if (e.target.id == 'ov') closeForm() });
addEventListener('keydown', e => { if (e.key == 'Escape') closeForm() });
$('#fm').addEventListener('submit', async e => {
  e.preventDefault();
  const valor = Math.abs(parseNum($('#f-valor').value)); if (!(valor > 0)) { $('#f-valor').focus(); return }
  const id = $('#f-id').value;
  const o = { tipo: $('#f-in').checked ? 'entrada' : 'saida', valor: r2(valor), data: $('#f-data').value || today(), desc: $('#f-desc').value.trim() || $('#f-cat').value, cat: $('#f-cat').value, pag: $('#f-pag').value, parc: +$('#f-parc').value || 1 };
  const rec = $('#f-rec').checked; closeForm(); $('#fm').reset();
  try { if (id) await updateTx(id, o); else await commit(o, rec); toast(id ? 'Lançamento atualizado' : 'Lançamento salvo') } catch (err) { fail('Não foi possível salvar', err) }
});

/* ---------- telas do app ---------- */
const views = {
  resumo() {
    const m = S.month, a = ofMonth(m), cats = byCat(a), tot = sum(a, 'saida');
    const rows = Object.entries(cats).sort((x, y) => y[1] - x[1]), max = rows[0]?.[1] || 1;
    const alerts = OUT.filter(c => S.lim[c] > 0 && (cats[c] || 0) >= S.lim[c] * .8).map(c => `<p class="alert">${esc(c)}: ${Math.round((cats[c] || 0) / S.lim[c] * 100)}% do orçamento usado (${esc(money(cats[c]))} de ${esc(money(S.lim[c]))}).</p>`).join('');
    const ms = [...Array(6)].map((_, i) => addM(m, i - 5)), data = ms.map(x => { const b = ofMonth(x); return { x, i: sum(b, 'entrada'), o: sum(b, 'saida') } }), mx = Math.max(1, ...data.flatMap(d => [d.i, d.o]));
    const top = a.filter(t => t.tipo == 'saida').sort((x, y) => y.valor - x.valor).slice(0, 5);
    const recs = S.rec.filter(r => r.ativo);
    return `${alerts}<h2>Para onde foi o dinheiro</h2>${rows.length ? `<div class="bars">${rows.map(([c, v]) => `<div class="bar"><span>${esc(c)}</span><span class="tr"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span><span>${esc(money(v))} <small class="note">${Math.round(v / tot * 100)}%</small></span></div>`).join('')}</div>` : '<p class="empty">Nenhuma saída em ' + esc(mLabel(m)) + '. Fale ou escreva seu primeiro gasto acima.</p>'}
  <h2>Últimos 6 meses</h2><div class="trend">${data.map(d => `<div class="m${d.x == m ? ' cur' : ''}"><span>${MES[+d.x.slice(5) - 1].slice(0, 3)}</span><span class="two"><i style="width:${(d.i / mx * 100).toFixed(1)}%"></i><i style="width:${(d.o / mx * 100).toFixed(1)}%"></i></span><span class="${d.i - d.o < 0 ? 'out' : ''}">${esc(money(d.i - d.o))}</span></div>`).join('')}</div>
  <p class="note">Barra verde: entradas. Barra laranja: saídas. À direita, o saldo do mês.</p>
  ${top.length ? `<h2>Maiores gastos do mês</h2><div class="list">${top.map(item).join('')}</div>` : ''}
  <h2>Contas que se repetem</h2>${recs.length ? `<div class="list">${recs.map(r => `<div class="it"><span class="d">${esc(r.descricao)}</span><span class="s">${esc(r.categoria)} · todo dia ${+r.dia}${r.pagamento ? ' · ' + esc(r.pagamento) : ''}</span><span class="a"><span class="${r.tipo == 'entrada' ? 'in' : 'out'}">${esc(money(r.valor))}</span><button data-stop="${esc(r.id)}">Parar</button></span></div>`).join('')}</div>` : '<p class="empty">Marque "Repetir todo mês" ao lançar aluguel, internet ou salário, e eles entram sozinhos todo mês.</p>'}`;
  },
  lanc() {
    return `<h2>Lançamentos de ${esc(mLabel(S.month))}</h2><div class="tools"><input id="q" type="search" placeholder="Buscar descrição ou categoria" aria-label="Buscar"><select id="qt" aria-label="Tipo"><option value="">Todos</option><option value="saida">Saídas</option><option value="entrada">Entradas</option></select></div><div id="txlist"></div>`;
  },
  orc() {
    const a = ofMonth(S.month), cats = byCat(a), totL = OUT.reduce((s, c) => s + (+S.lim[c] || 0), 0), totS = sum(a, 'saida');
    return `<h2>Orçamento de ${esc(mLabel(S.month))}</h2><p class="note">Defina quanto quer gastar por mês em cada categoria. O limite vale para todos os meses e para todos da carteira.</p>
  <div class="tools"><button id="avg">Preencher com a média dos últimos 3 meses</button></div>
  ${OUT.map((c, i) => { const s = cats[c] || 0, l = +S.lim[c] || 0, p = l ? Math.min(100, s / l * 100) : 0; return `<div class="lim"><label class="n" for="lim-${i}">${esc(c)}</label><input id="lim-${i}" data-c="${esc(c)}" inputmode="decimal" placeholder="Sem limite" value="${l ? esc(String(l).replace('.', ',')) : ''}"><span class="tr"><i class="${l && s >= l * .8 ? 'w' : ''}" style="width:${p.toFixed(1)}%"></i></span><span class="x"><span>Gasto ${esc(money(s))}</span><span>${l ? (s > l ? 'Passou ' + esc(money(s - l)) : 'Resta ' + esc(money(l - s))) : ''}</span></span></div>` }).join('')}
  <div class="tot"><span>Total gasto</span><span>${esc(money(totS))}${totL ? ' de ' + esc(money(totL)) : ''}</span></div>`;
  },
  mais() {
    const n = S.imp.filter(r => r.on).length, cart = S.carts.find(c => c.id == S.cart), dono = cart?.dono == S.user.id;
    return `<h2>Importar extrato</h2><div class="box"><p class="note">No app ou site do banco, exporte o extrato ou a fatura em CSV ou OFX e escolha o arquivo aqui. Nada é salvo até você tocar em Importar.</p>
  <label class="fg"><span>Arquivo do banco</span><input type="file" id="file" accept=".csv,.ofx,.txt,text/csv"></label>
  <label class="chk"><input type="checkbox" id="pos"${S.impPos ? ' checked' : ''}> Valores positivos são gastos (fatura de cartão)</label>
  <label class="fg"><span>Forma de pagamento desses lançamentos</span><select id="imppag">${['', ...PAG].map(p => `<option${p == S.impPag ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
  ${S.imp.length ? `<div class="tools">${S.aiOff ? '' : '<button id="aicat">Categorizar com IA</button>'}<button class="primary" id="doimp"${n ? '' : ' disabled'}>Importar ${n} selecionado${n == 1 ? '' : 's'}</button></div>` : ''}<p class="note" id="impmsg">${esc(S.impMsg)}</p></div>
  ${S.imp.map((r, i) => { const tipo = impTipo(r), cats = tipo == 'entrada' ? IN : OUT; return `<div class="imp${r.dup ? ' dup' : ''}"><input type="checkbox" data-ii="${i}" aria-label="Incluir"${r.on ? ' checked' : ''}><span>${esc(r.desc)}</span><span class="${tipo == 'entrada' ? 'in' : 'out'}">${tipo == 'entrada' ? '+' : '−'}${esc(money(Math.abs(r.amt)))}</span><span class="s">${esc(pdate(r.data).toLocaleDateString('pt-BR'))}${r.dup ? ' · já lançado' : ''}</span><select data-ic="${i}" aria-label="Categoria">${cats.map(c => `<option${c == r.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` }).join('')}

  <h2>Compartilhar</h2><div class="box">
  <h3>${esc(cartName())}</h3>
  ${S.mem.map(m => `<div class="mem"><span>${esc(who(m.user_id))}${m.user_id == S.user.id ? ' (você)' : ''}<small>${esc(S.perf[m.user_id]?.email || '')}${S.carts.find(c => c.id == S.cart)?.dono == m.user_id ? ' · dono' : ''}</small></span>${dono && m.user_id != S.user.id ? `<button data-rm="${esc(m.user_id)}">Remover</button>` : ''}</div>`).join('')}
  ${S.conv.map(c => `<div class="mem"><span>${esc(c.email)}<small>Convite pendente</small></span><button data-cc="${esc(c.id)}">Cancelar</button></div>`).join('')}
  <form id="invf" class="row"><input id="inv" type="email" inputmode="email" placeholder="E-mail da pessoa" aria-label="E-mail para convidar"><button class="primary">Convidar</button></form>
  <p class="note">A pessoa cria a conta no Findux com esse mesmo e-mail e já entra nesta carteira, vendo e lançando tudo junto com você.</p>
  ${!dono ? '<button id="sair-cart" class="danger">Sair desta carteira</button>' : ''}
  </div>
  ${S.carts.length > 1 ? `<h2>Carteira</h2><div class="box"><label class="fg"><span>Carteira em uso</span><select id="cartsel">${S.carts.map(c => `<option value="${esc(c.id)}"${c.id == S.cart ? ' selected' : ''}>${esc(c.nome)}${c.dono == S.user.id ? '' : ' (compartilhada)'}</option>`).join('')}</select></label></div>` : ''}
  ${dono ? `<div class="box"><label class="fg"><span>Nome da carteira</span><input id="cartnome" maxlength="60" value="${esc(cart?.nome || '')}"></label></div>` : ''}

  <h2>Seus dados</h2><div class="box">
  <button id="csv">Baixar todos os lançamentos (CSV para Excel)</button>
  <p class="note">${S.aiOff ? 'A IA ainda não está ligada: falta colocar a chave da API do Claude no Supabase. Enquanto isso, o app usa a leitura simples.' : 'A IA interpreta o que você fala e sugere categorias na importação.'}</p>
  </div>
  <h2>Conta</h2><div class="box">
  <label class="fg"><span>Seu nome</span><input id="meunome" maxlength="40" value="${esc(S.perf[S.user.id]?.nome || '')}"></label>
  <p class="note">${esc(S.user.email || '')}</p>
  <button id="sair" class="danger">Sair da conta</button></div>`;
  }
};
const impTipo = r => (S.impPos ? r.amt > 0 : r.amt < 0) ? 'saida' : 'entrada';
function item(t) {
  const many = S.mem.length > 1;
  return `<div class="it"><span class="d">${esc(t.descricao)}</span><span class="s">${esc(t.categoria)}${t.pagamento ? ' · ' + esc(t.pagamento) : ''}${t.recorrencia_id ? ' · mensal' : ''}${many && t.criado_por ? ' · ' + esc(who(t.criado_por)) : ''}</span><span class="a"><span class="${t.tipo == 'entrada' ? 'in' : 'out'}">${t.tipo == 'entrada' ? '+' : '−'}${esc(money(t.valor))}</span><button data-ed="${esc(t.id)}" aria-label="Editar">Editar</button><button data-del="${esc(t.id)}" aria-label="Apagar">✕</button></span></div>`;
}
function renderList() {
  const el = $('#txlist'); if (!el) return;
  const q = ($('#q')?.value || '').toLowerCase(), qt = $('#qt')?.value || '';
  const a = ofMonth(S.month).filter(t => (!qt || t.tipo == qt) && (!q || (t.descricao + ' ' + t.categoria + ' ' + t.pagamento).toLowerCase().includes(q))).sort((x, y) => y.data.localeCompare(x.data) || y.criado_em.localeCompare(x.criado_em));
  if (!a.length) { el.innerHTML = '<p class="empty">Nada por aqui' + (q || qt ? ' com esse filtro' : ' neste mês') + '.</p>'; return }
  let h = '', d = ''; for (const t of a) { if (t.data != d) { d = t.data; h += `<p class="day">${esc(pdate(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>` } h += item(t) }
  el.innerHTML = '<div class="list">' + h + '</div>';
}
function render() {
  if (!S.ready) return;
  const a = ofMonth(S.month), i = sum(a, 'entrada'), o = sum(a, 'saida');
  $('#mlabel').textContent = mLabel(S.month);
  $('#saldo').textContent = money(i - o); $('#saldo').classList.toggle('neg', i - o < 0);
  $('#saldolbl').textContent = 'Saldo de ' + mLabel(S.month) + (S.carts.length > 1 || S.mem.length > 1 ? ' · ' + cartName() : '');
  $('#tin').textContent = money(i); $('#tout').textContent = money(o);
  const f = document.activeElement;
  if (f && $('#view').contains(f) && /INPUT|SELECT|TEXTAREA/.test(f.tagName) && f.type != 'file') { if (S.view == 'lanc') renderList(); return }
  const q = $('#q')?.value, qt = $('#qt')?.value;
  $('#view').innerHTML = `<section class="v">${views[S.view]()}</section>`;
  if (S.view == 'lanc') { if (q) $('#q').value = q; if (qt) $('#qt').value = qt; renderList() }
  document.querySelectorAll('nav.tabs button').forEach(b => b.dataset.v == S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}
$('#view').addEventListener('focusout', () => setTimeout(() => { if (!$('#view').contains(document.activeElement)) render() }, 0));

/* ---------- eventos ---------- */
document.querySelector('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.view = b.dataset.v; document.activeElement?.blur?.(); render(); scrollTo({ top: $('#view').offsetTop - 60, behavior: 'smooth' }) });
async function goMonth(k) { S.month = addM(S.month, k); render(); try { await loadTx(); render() } catch (e) { fail('Não consegui carregar o mês', e) } }
$('#prev').addEventListener('click', () => goMonth(-1));
$('#next').addEventListener('click', () => goMonth(1));
$('#go').addEventListener('click', interpret);
$('#say').addEventListener('keydown', e => { if (e.key == 'Enter' && !e.shiftKey) { e.preventDefault(); interpret() } });
$('#manual').addEventListener('click', () => openForm({ data: S.month == ymOf(today()) ? today() : S.month + '-01' }));
$('#view').addEventListener('input', e => { if (e.target.id == 'q') renderList() });
$('#view').addEventListener('change', async e => {
  const t = e.target;
  if (t.id == 'qt') renderList();
  if (t.dataset.c) { const v = parseNum(t.value), c = t.dataset.c; if (v > 0) S.lim[c] = r2(v); else delete S.lim[c]; saveLim(c) }
  if (t.id == 'file' && t.files[0]) readFile(t.files[0]);
  if (t.id == 'pos') { S.impPos = t.checked; S.imp.forEach(r => r.cat = guessCat(r.desc, impTipo(r))); render() }
  if (t.id == 'imppag') S.impPag = t.value;
  if (t.dataset.ii) { S.imp[+t.dataset.ii].on = t.checked; const n = S.imp.filter(r => r.on).length, b = $('#doimp'); if (b) { b.textContent = 'Importar ' + n + ' selecionado' + (n == 1 ? '' : 's'); b.disabled = !n } }
  if (t.dataset.ic) S.imp[+t.dataset.ic].cat = t.value;
  if (t.id == 'cartsel') { S.cart = t.value; S.imp = []; t.blur(); setSync('Trocando de carteira…'); try { await openCart(); setSync('') } catch (err) { fail('Não consegui abrir a carteira', err) } render() }
  if (t.id == 'cartnome' && t.value.trim()) { const { error } = await sb.from('carteiras').update({ nome: t.value.trim() }).eq('id', S.cart); if (error) fail('Nome não salvo', error); else { S.carts.find(c => c.id == S.cart).nome = t.value.trim(); toast('Nome da carteira salvo') } }
  if (t.id == 'meunome') { const { error } = await sb.from('perfis').update({ nome: t.value.trim() }).eq('id', S.user.id); if (error) fail('Nome não salvo', error); else { S.perf[S.user.id] = { ...S.perf[S.user.id], nome: t.value.trim() }; toast('Nome salvo') } }
});
$('#view').addEventListener('submit', async e => {
  if (e.target.id != 'invf') return; e.preventDefault();
  const email = $('#inv').value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Digite um e-mail válido'); return }
  const { error } = await sb.from('convites').insert({ carteira_id: S.cart, email });
  if (error) { fail(error.code == '23505' ? 'Esse e-mail já foi convidado' : 'Convite não enviado', error); return }
  await loadMem(); render(); toast('Convite criado para ' + email);
});
$('#view').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.dataset.ed) { const t = S.tx.find(x => x.id == b.dataset.ed); if (t) openForm(t) }
    if (b.dataset.del) removeTx(b.dataset.del);
    if (b.dataset.stop) {
      const id = b.dataset.stop, r = S.rec.find(x => x.id == id); if (!r) return;
      const { error } = await sb.from('recorrencias').update({ ativo: false }).eq('id', id); if (error) throw error;
      r.ativo = false; render();
      toast('"' + r.descricao + '" não será mais lançado sozinho', async () => { const { error } = await sb.from('recorrencias').update({ ativo: true }).eq('id', id); if (!error) { r.ativo = true; render() } });
    }
    if (b.id == 'avg') {
      const tot = {}; for (const m of [1, 2, 3].map(k => addM(S.month, -k))) { const c = byCat(ofMonth(m)); for (const k in c) tot[k] = (tot[k] || 0) + c[k] }
      const cats = Object.keys(tot).filter(k => tot[k] > 0); if (!cats.length) { toast('Ainda não há gastos nos 3 meses anteriores'); return }
      for (const k of cats) { S.lim[k] = Math.ceil(tot[k] / 3 / 10) * 10; saveLim(k) } render(); toast('Limites preenchidos com a média, arredondada para cima');
    }
    if (b.id == 'aicat') aiCat();
    if (b.id == 'doimp') doImport();
    if (b.dataset.cc) { const { error } = await sb.from('convites').delete().eq('id', b.dataset.cc); if (error) throw error; await loadMem(); render() }
    if (b.dataset.rm) { const { error } = await sb.from('membros').delete().eq('carteira_id', S.cart).eq('user_id', b.dataset.rm); if (error) throw error; await loadMem(); render(); toast('Pessoa removida da carteira') }
    if (b.id == 'sair-cart') {
      if (b.dataset.ok != '1') { b.dataset.ok = '1'; b.textContent = 'Toque de novo para sair'; return }
      const { error } = await sb.from('membros').delete().eq('carteira_id', S.cart).eq('user_id', S.user.id); if (error) throw error;
      S.ready = false; ls.set('findux.cart', ''); await boot();
    }
    if (b.id == 'sair') { await sb.auth.signOut() }
    if (b.id == 'csv') exportCSV();
  } catch (err) { fail('Não deu certo', err) }
});

/* ---------- importação ---------- */
function parseOFX(t) {
  const out = [], re = /<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi; let m;
  while ((m = re.exec(t))) {
    const b = m[1], g = k => { const x = new RegExp('<' + k + '>([^<\\r\\n]*)', 'i').exec(b); return x ? x[1].trim() : '' };
    const d = g('DTPOSTED'), amt = parseFloat(g('TRNAMT').replace(',', '.'));
    if (d.length >= 8 && isFinite(amt) && amt) out.push({ data: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), amt, desc: g('MEMO') || g('NAME') || 'Sem descrição' });
  }
  return out;
}
function parseCSV(t) {
  const lines = t.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()); if (!lines.length) return [];
  const dl = lines[0].split(';').length > lines[0].split(',').length ? ';' : ',';
  const split = l => { const r = []; let c = '', q = false; for (const ch of l) { if (ch == '"') q = !q; else if (ch == dl && !q) { r.push(c); c = '' } else c += ch } r.push(c); return r.map(s => s.trim()) };
  const h = split(lines[0]).map(s => s.toLowerCase()), fi = re => h.findIndex(x => re.test(x));
  let iD = fi(/^data|date/), iV = fi(/valor|amount|quantia|montante/), iT = fi(/descri|hist|title|lan[cç]amento|estabelec|memo|nome/), start = 1;
  if (iD < 0 || iV < 0) { start = 0; const r = split(lines[0]); iD = r.findIndex(x => toISO(x)); iV = r.findIndex((x, i) => i != iD && /\d/.test(x) && isFinite(parseNum(x))); iT = r.findIndex((x, i) => i != iD && i != iV && /[a-z]/i.test(x)) }
  if (iD < 0 || iV < 0) return [];
  const out = []; for (const l of lines.slice(start)) { const r = split(l), data = toISO(r[iD]), amt = parseNum(r[iV]); if (data && isFinite(amt) && amt) out.push({ data, amt, desc: (iT >= 0 && r[iT]) || 'Sem descrição' }) }
  return out;
}
function readFile(f) {
  const fr = new FileReader();
  fr.onload = async () => {
    const t = String(fr.result || ''), rows = /<STMTTRN>/i.test(t) ? parseOFX(t) : parseCSV(t);
    if (/nubank/i.test(f.name) && /title/i.test(t.slice(0, 200))) S.impPos = true;
    let have = new Set();
    if (rows.length) {
      const ds = rows.map(r => r.data).sort();
      try { const ex = await all(() => sb.from('lancamentos').select('data,valor,descricao').eq('carteira_id', S.cart).eq('apagado', false).gte('data', ds[0]).lte('data', ds[ds.length - 1])); have = new Set(ex.map(x => x.data + '|' + (+x.valor).toFixed(2) + '|' + x.descricao.toLowerCase())) } catch (e) { console.error(e) }
    }
    S.imp = rows.slice(0, 2000).map(r => { const o = { ...r, desc: r.desc.slice(0, 80) }; o.cat = guessCat(o.desc, impTipo(o)); o.dup = have.has(o.data + '|' + Math.abs(o.amt).toFixed(2) + '|' + o.desc.toLowerCase()); o.on = !o.dup; return o });
    S.impMsg = rows.length ? rows.length + ' movimentações encontradas em ' + f.name + '. Confira as categorias e desmarque o que não quer.' : 'Não reconheci movimentações nesse arquivo. Ele precisa ter colunas de data, descrição e valor.';
    render();
  };
  fr.readAsText(f, /\.ofx$/i.test(f.name) ? 'windows-1252' : 'utf-8');
}
async function aiCat() {
  const b = $('#aicat'); if (!b) return; b.disabled = true; b.textContent = 'Categorizando…';
  try {
    for (let s = 0; s < S.imp.length; s += 150) {
      const part = S.imp.slice(s, s + 150);
      const r = await callAI({ modo: 'categorizar', itens: part.map(x => ({ t: impTipo(x), d: x.desc })) });
      (r?.c || []).forEach((c, i) => { const x = part[i]; if (x && (impTipo(x) == 'entrada' ? IN : OUT).includes(c)) x.cat = c });
    }
    S.impMsg = 'Categorias sugeridas pela IA. Ajuste o que precisar.';
  } catch (e) { S.impMsg = S.aiOff ? 'A IA ainda não está ligada; mantive as categorias automáticas.' : 'A IA não respondeu agora; mantive as categorias automáticas.' }
  render();
}
async function doImport() {
  const sel = S.imp.filter(r => r.on); if (!sel.length) return; const b = $('#doimp'); b.disabled = true; b.textContent = 'Importando…';
  try {
    await insertTx(sel.map(r => ({ carteira_id: S.cart, tipo: impTipo(r), valor: r2(Math.abs(r.amt)), descricao: r.desc, categoria: r.cat, data: r.data, pagamento: S.impPag || '', importado: true })));
    S.imp = []; S.impMsg = sel.length + ' lançamentos importados.';
  } catch (e) { S.impMsg = 'Não consegui importar: ' + (e?.message || 'erro de conexão'); }
  render();
}
async function exportCSV() {
  toast('Preparando o arquivo…');
  const rows = await all(() => sb.from('lancamentos').select('data,tipo,descricao,categoria,pagamento,valor,criado_por').eq('carteira_id', S.cart).eq('apagado', false).order('data'));
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + ['Data;Tipo;Descrição;Categoria;Pagamento;Valor;Lançado por', ...rows.map(r => [r.data.split('-').reverse().join('/'), r.tipo == 'entrada' ? 'Entrada' : 'Saída', r.descricao, r.categoria, r.pagamento, (r.tipo == 'entrada' ? '' : '-') + (+r.valor).toFixed(2).replace('.', ','), who(r.criado_por)].map(q).join(';'))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'findux-' + today() + '.csv'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- modo app instalado ---------- */
if ('serviceWorker' in navigator && location.protocol == 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
