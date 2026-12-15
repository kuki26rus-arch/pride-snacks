/* =========================================================================
   PRIDE (Russian Snack Company) — оптовый B2B-каталог. Клиентская логика (vanilla JS).
   Работает и как обычный сайт, и внутри Telegram Mini App.
   ========================================================================= */

/* ----------------------------- Конфигурация ----------------------------- */
const CONFIG = {
  // '' — значит тот же домен, что и страница (его отдаёт FastAPI).
  // Если открываете index.html как файл, укажите адрес бэкенда: 'http://127.0.0.1:8000'
  API_BASE: '',
  // @username менеджера — используется для резервной отправки, если бэкенд недоступен.
  MANAGER_USERNAME: 'beer_opt_manager',
  MIN_ORDER: 5000,
  STORAGE_KEY: 'pride_cart_v1'
};

/* ------------------------------- Категории ------------------------------ */
const CATEGORIES = [
  { id: 'fish',   name: 'Рыбные снеки' },
  { id: 'meat',   name: 'Мясные закуски' },
  { id: 'bread',  name: 'Гренки и орехи' },
  { id: 'cheese', name: 'Сырные снеки' },
  { id: 'kids',   name: 'Детские сладости (шоубоксы)' }
];

/* -------------------------------- Товары --------------------------------
   price  — оптовая цена за единицу фасовки, ₽
   weight — вес единицы фасовки, кг
   margin — наценка к опту, % (используется для бейджа и оценки розничной выручки)
   ------------------------------------------------------------------------ */
const PRODUCTS = [
  // Рыбные снеки
  { id: 'f1', cat: 'fish', name: 'Лещ вяленый «К пиву»', unit: 'Пакет 1 кг', price: 690, weight: 1, margin: 95, tag: 'Хит',
    img: 'assets/products/f1.jpg' },
  { id: 'f2', cat: 'fish', name: 'Анчоус сушёный солёный', unit: 'Пакет 0,5 кг', price: 420, weight: 0.5, margin: 110,
    img: 'assets/products/f2.jpg' },
  { id: 'f3', cat: 'fish', name: 'Филе сельди холодного копчения', unit: 'Пакет 1 кг', price: 850, weight: 1, margin: 80,
    img: 'assets/products/f3.jpg' },
  { id: 'f4', cat: 'fish', name: 'Кальмар сушёный, полоски', unit: 'Пакет 0,5 кг', price: 590, weight: 0.5, margin: 105,
    img: 'assets/products/f4.jpg' },

  // Мясные закуски
  { id: 'm1', cat: 'meat', name: 'Колбаски сыровяленые «Пивные»', unit: 'Пакет 1 кг', price: 1120, weight: 1, margin: 70, tag: 'Хит',
    img: 'https://images.unsplash.com/photo-1623334044303-241021148842?auto=format&fit=crop&w=600&q=80' },
  { id: 'm2', cat: 'meat', name: 'Крылышки куриные копчёные', unit: 'Пакет 1 кг', price: 480, weight: 1, margin: 130,
    img: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=600&q=80' },
  { id: 'm3', cat: 'meat', name: 'Свиные уши копчёные', unit: 'Пакет 0,5 кг', price: 390, weight: 0.5, margin: 125,
    img: 'https://images.unsplash.com/photo-1603048297172-c92544798d5e?auto=format&fit=crop&w=600&q=80' },
  { id: 'm4', cat: 'meat', name: 'Джерки из говядины Classic', unit: 'Пакет 0,3 кг', price: 990, weight: 0.3, margin: 90,
    img: 'https://images.unsplash.com/photo-1593504049359-74330189a345?auto=format&fit=crop&w=600&q=80' },

  // Гренки и орехи
  { id: 'b1', cat: 'bread', name: 'Гренки ржаные чесночные', unit: 'Пакет 1 кг', price: 240, weight: 1, margin: 160, tag: 'Хит',
    img: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=600&q=80' },
  { id: 'b2', cat: 'bread', name: 'Сухарики «Ассорти», 12 вкусов', unit: 'Пакет 1 кг', price: 190, weight: 1, margin: 180,
    img: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?auto=format&fit=crop&w=600&q=80' },
  { id: 'b3', cat: 'bread', name: 'Арахис солёный обжаренный', unit: 'Пакет 1 кг', price: 320, weight: 1, margin: 140,
    img: 'https://images.unsplash.com/photo-1527324688101-046659a0ecc6?auto=format&fit=crop&w=600&q=80' },
  { id: 'b4', cat: 'bread', name: 'Микс орехов к пиву', unit: 'Пакет 1 кг', price: 560, weight: 1, margin: 105,
    img: 'https://images.unsplash.com/photo-1536591376356-974442f41214?auto=format&fit=crop&w=600&q=80' },

  // Сырные снеки
  { id: 'c1', cat: 'cheese', name: 'Сыр «Косичка» копчёный', unit: 'Пакет 1 кг', price: 780, weight: 1, margin: 85, tag: 'Хит',
    img: 'https://images.unsplash.com/photo-1552767059-ce182ead6c1b?auto=format&fit=crop&w=600&q=80' },
  { id: 'c2', cat: 'cheese', name: 'Сырные шарики с паприкой', unit: 'Пакет 0,5 кг', price: 450, weight: 0.5, margin: 120,
    img: 'https://images.unsplash.com/photo-1566478431373-7821e93ee6b2?auto=format&fit=crop&w=600&q=80' },
  { id: 'c3', cat: 'cheese', name: 'Чипсы сырные с травами', unit: 'Пакет 0,8 кг', price: 520, weight: 0.8, margin: 115,
    img: 'https://images.unsplash.com/photo-1619531043551-33966969578b?auto=format&fit=crop&w=600&q=80' },
  { id: 'c4', cat: 'cheese', name: 'Сырная тарелка мини (набор)', unit: 'Набор 6×150 г', price: 640, weight: 0.9, margin: 95,
    img: 'https://images.unsplash.com/photo-1485962391905-dc37bb3ac4d4?auto=format&fit=crop&w=600&q=80' },

  // Детские сладости (шоубоксы)
  { id: 'k1', cat: 'kids', name: 'Шоубокс «Сладкая радуга», мармелад', unit: 'Шоубокс 24 шт.', price: 1440, weight: 0.6, margin: 100, tag: 'Новинка',
    img: 'https://images.unsplash.com/photo-1581798459219-318e76aecc7b?auto=format&fit=crop&w=600&q=80' },
  { id: 'k2', cat: 'kids', name: 'Шоубокс «Чупа-микс», леденцы', unit: 'Шоубокс 24 шт.', price: 1290, weight: 0.55, margin: 120,
    img: 'https://images.unsplash.com/photo-1575224300306-1b8da36134ec?auto=format&fit=crop&w=600&q=80' },
  { id: 'k3', cat: 'kids', name: 'Шоубокс «Шоколадные яйца»', unit: 'Шоубокс 20 шт.', price: 1680, weight: 0.8, margin: 90,
    img: 'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=600&q=80' },
  { id: 'k4', cat: 'kids', name: 'Шоубокс «Жевательные паучки»', unit: 'Шоубокс 24 шт.', price: 1350, weight: 0.6, margin: 110,
    img: 'https://images.unsplash.com/photo-1499195333224-3ce974eecfb4?auto=format&fit=crop&w=600&q=80' }
];

/* ------------------------------ Telegram WebApp ------------------------------ */
const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
const IS_TELEGRAM = !!tg;

if (IS_TELEGRAM) {
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#0B0C0F');
    tg.setBackgroundColor('#0B0C0F');
    tg.BackButton.onClick(closeCart);
  } catch (e) { /* старая версия клиента — игнорируем */ }
}

function haptic(style) {
  try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(style || 'light'); } catch (e) {}
}
function hapticOk() {
  try { tg && tg.HapticFeedback && tg.HapticFeedback.notificationOccurred('success'); } catch (e) {}
}

/* --------------------------------- Утилиты --------------------------------- */
const $ = (sel) => document.querySelector(sel);

const fmt = (n) => Math.round(n).toLocaleString('ru-RU');
const money = (n) => fmt(n) + ' ₽';
const kg = (n) => (Math.round(n * 100) / 100).toLocaleString('ru-RU') + ' кг';

function imageUrl(prompt, size) {
  if (prompt.startsWith('http') || prompt.startsWith('assets/')) return prompt;
  return '/api/ide/v1/text_to_image?prompt=' + encodeURIComponent(prompt) + '&image_size=' + (size || 'square');
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

/* --------------------------------- Состояние -------------------------------- */
const state = {
  category: 'all',
  query: '',
  cart: loadCart(),   // { productId: qty }
  lastOrderText: ''
};

let panelView = 'cart';   // 'cart' | 'success' — что показывать в панели корзины

function loadCart() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const clean = {};
    Object.keys(parsed).forEach((id) => {
      if (PRODUCTS.some((p) => p.id === id) && parsed[id] > 0) clean[id] = Math.min(parsed[id], 9999);
    });
    return clean;
  } catch (e) { return {}; }
}
function saveCart() {
  try { localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.cart)); } catch (e) {}
}

const findProduct = (id) => PRODUCTS.find((p) => p.id === id) || null;

function cartLines() {
  return Object.keys(state.cart).map((id) => {
    const p = findProduct(id);
    const qty = state.cart[id];
    return { p, qty, sum: p.price * qty, weight: p.weight * qty };
  }).filter((l) => l.p);
}

function cartTotals() {
  const lines = cartLines();
  let total = 0, weight = 0, retail = 0, units = 0;
  lines.forEach((l) => {
    total += l.sum;
    weight += l.weight;
    retail += l.sum * (1 + l.p.margin / 100);
    units += l.qty;
  });
  return { lines, total, weight, retail, positions: lines.length, units };
}

/* ---------------------------------- Рендер --------------------------------- */
function renderCategories() {
  const box = $('#categories');
  const items = [{ id: 'all', name: 'Все товары' }].concat(CATEGORIES);
  box.innerHTML = items.map((c) => {
    const count = c.id === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.cat === c.id).length;
    const active = state.category === c.id && !state.query;
    return '<button data-cat="' + c.id + '" class="shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-[13px] font-bold transition ' +
      (active ? 'chip-active' : 'border-ink-500 bg-ink-700/60 text-slate-300 hover:border-accent-500/50 hover:text-accent-300') + '">' +
      c.name + ' <span class="opacity-60">' + count + '</span></button>';
  }).join('');
}

function visibleProducts() {
  const q = state.query.trim().toLowerCase();
  if (q) {
    return PRODUCTS.filter((p) => (p.name + ' ' + p.unit).toLowerCase().includes(q));
  }
  return state.category === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.cat === state.category);
}

function qtyControlHTML(p) {
  const qty = state.cart[p.id] || 0;
  if (qty === 0) {
    return '<button data-act="add" data-id="' + p.id + '" class="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-accent-400 to-accent-600 text-[18px] font-black leading-none text-ink-900 shadow-glow transition hover:brightness-110 active:scale-95" aria-label="Добавить в корзину">+</button>';
  }
  return '<div class="flex items-center gap-1 rounded-lg border border-ink-500 bg-ink-700 p-1">' +
    '<button data-act="dec" data-id="' + p.id + '" class="step-btn grid h-7 w-7 place-items-center rounded-md bg-ink-600 text-[16px] font-black text-slate-200 hover:bg-ink-500" aria-label="Уменьшить">−</button>' +
    '<span class="min-w-[28px] text-center text-[13.5px] font-black text-slate-100">' + qty + '</span>' +
    '<button data-act="add" data-id="' + p.id + '" class="step-btn grid h-7 w-7 place-items-center rounded-md bg-accent-500 text-[16px] font-black text-ink-900 hover:brightness-110" aria-label="Увеличить">+</button>' +
    '</div>';
}

function productCardHTML(p) {
  const marginClass = p.margin >= 130 ? 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10'
    : p.margin >= 100 ? 'text-accent-300 border-accent-500/35 bg-accent-500/10'
      : 'text-slate-300 border-ink-400 bg-ink-900/80';
  const perKg = p.unit.indexOf('Шоубокс') === 0 || p.unit.indexOf('Набор') === 0
    ? '' : '<p class="text-[10.5px] text-slate-500">' + money(p.price / p.weight) + ' / кг</p>';

  return '<article class="fade-up group relative flex flex-col overflow-hidden rounded-2xl border border-ink-500/70 bg-ink-800/70 shadow-card transition hover:border-accent-500/40">' +
    '<div class="relative aspect-square overflow-hidden bg-ink-700">' +
      '<img class="card-img h-full w-full object-cover" loading="lazy" alt="' + p.name + '" data-fallback="' + p.name.slice(0, 1) + '" src="' + imageUrl(p.img, 'square') + '">' +
      '<span class="absolute left-2 top-2 rounded-lg border px-2 py-1 text-[10.5px] font-black backdrop-blur ' + marginClass + '">маржа +' + p.margin + '%</span>' +
      (p.tag ? '<span class="absolute right-2 top-2 rounded-lg bg-ink-900/85 px-2 py-1 text-[10.5px] font-black text-accent-400 backdrop-blur">' + p.tag + '</span>' : '') +
    '</div>' +
    '<div class="flex flex-1 flex-col p-3">' +
      '<h3 class="text-[13.5px] font-bold leading-snug">' + p.name + '</h3>' +
      '<p class="mt-1 text-[11.5px] text-slate-400">' + p.unit + '</p>' +
      '<div class="mt-auto flex items-end justify-between gap-2 pt-3">' +
        '<div>' +
          '<p class="text-[16px] font-black leading-none text-accent-400">' + money(p.price) + '</p>' +
          perKg +
        '</div>' +
        '<div data-qty="' + p.id + '">' + qtyControlHTML(p) + '</div>' +
      '</div>' +
    '</div>' +
  '</article>';
}

function bindImageFallbacks() {
  document.querySelectorAll('#products img[data-fallback]').forEach((img) => {
    img.addEventListener('error', function handler() {
      img.removeEventListener('error', handler);
      const box = img.parentElement;
      img.remove();
      box.style.background = 'linear-gradient(135deg,#1E222B,#2C333F)';
      const span = document.createElement('span');
      span.className = 'absolute inset-0 grid place-items-center text-[40px] font-black text-ink-500';
      span.textContent = img.getAttribute('data-fallback') || '?';
      box.appendChild(span);
    });
  });
}

function renderProducts() {
  const list = visibleProducts();
  const grid = $('#products');
  grid.innerHTML = list.map(productCardHTML).join('');
  bindImageFallbacks();

  $('#empty').classList.toggle('hidden', list.length > 0);

  const info = $('#resultInfo');
  if (state.query.trim()) {
    info.textContent = 'Найдено: ' + list.length + ' из ' + PRODUCTS.length;
  } else if (state.category !== 'all') {
    const c = CATEGORIES.find((x) => x.id === state.category);
    info.textContent = (c ? c.name : '') + ' · ' + list.length + ' позиций';
  } else {
    info.textContent = 'Всего ' + PRODUCTS.length + ' позиций';
  }
}

function refreshQty(id) {
  const holder = document.querySelector('[data-qty="' + id + '"]');
  if (holder) {
    const p = findProduct(id);
    holder.innerHTML = qtyControlHTML(p);
  }
}

function cartItemHTML(line) {
  const p = line.p;
  return '<div class="flex gap-3 rounded-xl border border-ink-500/70 bg-ink-700/40 p-2.5">' +
    '<img class="h-14 w-14 shrink-0 rounded-lg bg-ink-700 object-cover" loading="lazy" alt="" src="' + imageUrl(p.img, 'square') + '">' +
    '<div class="min-w-0 flex-1">' +
      '<div class="flex items-start justify-between gap-2">' +
        '<p class="text-[13px] font-bold leading-snug">' + p.name + '</p>' +
        '<button data-act="remove" data-id="' + p.id + '" class="shrink-0 text-[16px] leading-none text-slate-500 transition hover:text-red-400" aria-label="Удалить">×</button>' +
      '</div>' +
      '<p class="mt-0.5 text-[11.5px] text-slate-400">' + p.unit + ' · ' + money(p.price) + '</p>' +
      '<div class="mt-2 flex items-center justify-between gap-2">' +
        '<div class="flex items-center gap-1 rounded-lg border border-ink-500 bg-ink-800 p-1">' +
          '<button data-act="dec" data-id="' + p.id + '" class="step-btn grid h-7 w-7 place-items-center rounded-md bg-ink-600 text-[15px] font-black text-slate-200 hover:bg-ink-500">−</button>' +
          '<span class="min-w-[30px] text-center text-[13.5px] font-black">' + line.qty + '</span>' +
          '<button data-act="add" data-id="' + p.id + '" class="step-btn grid h-7 w-7 place-items-center rounded-md bg-accent-500 text-[15px] font-black text-ink-900">+</button>' +
        '</div>' +
        '<p class="text-[14px] font-black text-accent-400">' + money(line.sum) + '</p>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderCart() {
  const t = cartTotals();

  $('#cartItems').innerHTML = t.lines.map(cartItemHTML).join('');
  $('#cartEmpty').classList.toggle('hidden', t.positions > 0);
  $('#cartTotals').classList.toggle('hidden', t.positions === 0);

  // счётчики
  [$('#cartCountTop'), $('#cartCountBottom')].forEach((el) => {
    if (!el) return;
    el.textContent = String(t.units);
    el.classList.toggle('hidden', t.units === 0);
  });

  // нижняя панель
  const left = Math.max(0, CONFIG.MIN_ORDER - t.total);
  const progress = Math.min(100, (t.total / CONFIG.MIN_ORDER) * 100);
  $('#minProgress').style.width = progress + '%';

  if (t.positions === 0) {
    $('#barTitle').textContent = 'Корзина пуста';
    $('#barSub').textContent = 'Минимальный заказ от ' + money(CONFIG.MIN_ORDER);
  } else {
    $('#barTitle').textContent = t.positions + ' позиц. · ' + t.units + ' упак.';
    $('#barSub').textContent = left > 0
      ? 'До минимального заказа ' + money(left)
      : 'Минимальная сумма набрана · бесплатная доставка';
  }
  $('#barTotal').textContent = money(t.total);
  $('#barWeight').textContent = kg(t.weight);
  $('#checkoutBtn').disabled = t.positions === 0;
  $('#cartMeta').textContent = t.positions + ' позиц. · ' + kg(t.weight) + ' · ' + money(t.total);

  // итоги в панели
  $('#tPositions').textContent = t.positions + ' / ' + t.units;
  $('#tWeight').textContent = kg(t.weight);
  $('#tRetail').textContent = money(t.retail);
  $('#tTotal').textContent = money(t.total);

  const hint = $('#minHint');
  if (left > 0) {
    hint.className = 'mt-3 rounded-xl border border-accent-500/40 bg-accent-500/10 px-3 py-2.5 text-[12.5px] font-semibold text-accent-300';
    hint.textContent = 'До минимального заказа не хватает ' + money(left) + '.';
  } else {
    hint.className = 'mt-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2.5 text-[12.5px] font-semibold text-emerald-300';
    hint.textContent = 'Минимальная сумма заказа набрана. Доставка по региону — бесплатно.';
  }

  // в режиме «заказ отправлен» блоки итогов/пустой корзины не показываем
  if (panelView === 'success') {
    $('#cartEmpty').classList.add('hidden');
    $('#cartTotals').classList.add('hidden');
  }
}

function setPanelView(view) {
  panelView = view;
  const success = view === 'success';
  $('#cartSuccess').classList.toggle('hidden', !success);
  $('#orderForm').classList.toggle('hidden', success);
  if (success) {
    $('#cartEmpty').classList.add('hidden');
    $('#cartTotals').classList.add('hidden');
  } else {
    renderCart();
  }
}

/* ------------------------------ Корзина: действия ---------------------------- */
function addToCart(id, delta) {
  const p = findProduct(id);
  if (!p) return;
  const next = (state.cart[id] || 0) + (delta || 1);
  if (next <= 0) delete state.cart[id];
  else state.cart[id] = Math.min(next, 9999);
  saveCart();
  refreshQty(id);
  renderCart();
  haptic(state.cart[id] ? 'light' : 'soft');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (btn) {
    const id = btn.getAttribute('data-id');
    const act = btn.getAttribute('data-act');
    if (act === 'add') addToCart(id, 1);
    if (act === 'dec') addToCart(id, -1);
    if (act === 'remove') {
      delete state.cart[id];
      saveCart();
      refreshQty(id);
      renderCart();
    }
    return;
  }
  const chip = e.target.closest('[data-cat]');
  if (chip) {
    state.category = chip.getAttribute('data-cat');
    state.query = '';
    $('#search').value = '';
    $('#searchClear').classList.add('hidden');
    renderCategories();
    renderProducts();
    haptic('light');
  }
});

/* --------------------------- Панель корзины: открыть -------------------------- */
function openCart() {
  $('#cartPanel').classList.add('open');
  $('#overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  try { if (IS_TELEGRAM) { tg.BackButton.show(); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } } catch (e) {}
}
function closeCart() {
  $('#cartPanel').classList.remove('open');
  $('#overlay').classList.remove('open');
  document.body.style.overflow = '';
  try { if (IS_TELEGRAM) { tg.BackButton.hide(); tg.enableVerticalSwipes && tg.enableVerticalSwipes(); } } catch (e) {}
  setTimeout(() => { if (panelView === 'success') setPanelView('cart'); }, 360);
}

$('#cartBtnTop').addEventListener('click', openCart);
$('#cartBtnBottom').addEventListener('click', openCart);
$('#cartSummary').addEventListener('click', openCart);
$('#checkoutBtn').addEventListener('click', openCart);
$('#cartClose').addEventListener('click', closeCart);
$('#overlay').addEventListener('click', closeCart);
$('#cartEmptyGo').addEventListener('click', () => {
  closeCart();
  document.getElementById('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });

/* ---------------------------------- Поиск ---------------------------------- */
let searchTimer = null;
$('#search').addEventListener('input', (e) => {
  const val = e.target.value;
  $('#searchClear').classList.toggle('hidden', !val);
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = val;
    renderCategories();
    renderProducts();
  }, 160);
});
$('#searchClear').addEventListener('click', () => {
  $('#search').value = '';
  state.query = '';
  $('#searchClear').classList.add('hidden');
  renderCategories();
  renderProducts();
});
$('#emptyReset').addEventListener('click', () => {
  $('#search').value = '';
  state.query = '';
  state.category = 'all';
  $('#searchClear').classList.add('hidden');
  renderCategories();
  renderProducts();
});

/* ---------------------------------- Заказ ---------------------------------- */
function phoneDigits(v) { return (v || '').replace(/\D/g, ''); }

function formatPhone(v) {
  let d = phoneDigits(v);
  if (d.startsWith('8')) d = '7' + d.slice(1);
  if (!d.startsWith('7')) d = '7' + d;
  d = d.slice(0, 11);
  const a = d.slice(1, 4), b = d.slice(4, 7), c = d.slice(7, 9), e = d.slice(9, 11);
  let out = '+7';
  if (a) out += ' (' + a + (a.length === 3 ? ')' : '');
  if (b) out += ' ' + b;
  if (c) out += '-' + c;
  if (e) out += '-' + e;
  return out;
}
$('#fPhone').addEventListener('input', (e) => {
  if (!e.target.value) return;
  e.target.value = formatPhone(e.target.value);
});

function showFormError(msg) {
  const el = $('#formError');
  el.textContent = msg;
  el.classList.toggle('hidden', !msg);
}

function paymentValue() {
  const checked = document.querySelector('input[name="payment"]:checked');
  return checked ? checked.value : 'Наличные';
}

function buildOrderPayload() {
  const t = cartTotals();
  return {
    shop: $('#fShop').value.trim(),
    address: $('#fAddress').value.trim(),
    phone: $('#fPhone').value.trim(),
    payment: paymentValue(),
    comment: $('#fComment').value.trim(),
    items: t.lines.map((l) => ({ id: l.p.id, name: l.p.name, unit: l.p.unit, price: l.p.price, qty: l.qty, sum: l.sum })),
    total: t.total,
    weight: Math.round(t.weight * 1000) / 1000,
    positions: t.positions,
    units: t.units,
    initData: (IS_TELEGRAM && tg.initData) ? tg.initData : '',
    source: IS_TELEGRAM ? 'telegram' : 'web'
  };
}

function validateOrder(payload) {
  if (!payload.items.length) return 'Добавьте хотя бы одну позицию в корзину.';
  if (payload.shop.length < 2) return 'Укажите название точки или ИП.';
  if (payload.address.length < 5) return 'Укажите адрес доставки.';
  if (phoneDigits(payload.phone).length < 11) return 'Укажите телефон в формате +7 (___) ___-__-__';
  if (payload.total < CONFIG.MIN_ORDER) {
    return 'Минимальный заказ — ' + money(CONFIG.MIN_ORDER) + '. Не хватает ' + money(CONFIG.MIN_ORDER - payload.total) + '.';
  }
  return '';
}

function orderText(payload, orderNo) {
  const lines = [];
  lines.push('НАКЛАДНАЯ' + (orderNo ? ' № ' + orderNo : '') + ' — PRIDE · Russian Snack Company');
  lines.push('');
  lines.push('Точка / ИП: ' + payload.shop);
  lines.push('Адрес: ' + payload.address);
  lines.push('Телефон: ' + payload.phone);
  lines.push('Оплата: ' + payload.payment);
  if (payload.comment) lines.push('Комментарий: ' + payload.comment);
  lines.push('');
  lines.push('Позиции:');
  payload.items.forEach((it, i) => {
    lines.push((i + 1) + '. ' + it.name + ' — ' + it.unit + ' × ' + it.qty + ' = ' + money(it.sum));
  });
  lines.push('');
  lines.push('Позиций: ' + payload.positions + ' · Упаковок: ' + payload.units);
  lines.push('Вес: ' + kg(payload.weight));
  lines.push('ИТОГО: ' + money(payload.total));
  return lines.join('\n');
}

async function apiPost(path, body) {
  const res = await fetch(CONFIG.API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const detail = data && (data.detail || data.message);
    throw new Error(detail || ('HTTP ' + res.status));
  }
  return data || {};
}

$('#orderForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showFormError('');

  const payload = buildOrderPayload();
  const err = validateOrder(payload);
  if (err) { showFormError(err); haptic('heavy'); return; }

  const btn = $('#submitBtn');
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = 'Отправляем…';

  try {
    const data = await apiPost('/api/order', payload);
    const orderNo = data.order_no || ('OP-' + Date.now().toString().slice(-6));
    state.lastOrderText = orderText(payload, orderNo);
    finishOrder(orderNo);
  } catch (ex) {
    // Резервный сценарий: сервер недоступен — формируем текст вручную
    state.lastOrderText = orderText(payload, '');
    openManual(state.lastOrderText, 'Не удалось отправить автоматически (' + ex.message + '). Скопируйте текст и отправьте его менеджеру в Telegram.');
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
});

function finishOrder(orderNo) {
  state.cart = {};
  saveCart();
  renderProducts();
  renderCart();
  $('#orderNo').textContent = orderNo;
  setPanelView('success');
  hapticOk();
  toast('Заказ отправлен в Telegram');
}

$('#successClose').addEventListener('click', closeCart);
$('#successCopy').addEventListener('click', () => {
  copyText(state.lastOrderText).then(() => toast('Накладная скопирована'));
});

/* ---------------------------- Ручная отправка (fallback) ---------------------- */
function openManual(text, hint) {
  $('#manualText').value = text;
  $('#manualHint').textContent = hint || 'Скопируйте текст и отправьте его менеджеру в Telegram.';
  $('#manualModal').classList.add('open');
}
function closeManual() { $('#manualModal').classList.remove('open'); }

$('#manualClose').addEventListener('click', closeManual);
$('#manualCopy').addEventListener('click', () => {
  copyText($('#manualText').value).then(() => toast('Текст скопирован'));
});
$('#manualOpen').addEventListener('click', () => {
  const url = 'https://t.me/' + CONFIG.MANAGER_USERNAME;
  if (IS_TELEGRAM && tg.openTelegramLink) tg.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
});

/* ------------------------------- Прайс-лист -------------------------------- */
function openPrice() { $('#priceModal').classList.add('open'); }
function closePrice() { $('#priceModal').classList.remove('open'); }

$('#priceBtn').addEventListener('click', openPrice);
$('#priceBtnHero').addEventListener('click', openPrice);
$('#priceClose').addEventListener('click', closePrice);
$('#priceModal').addEventListener('click', (e) => { if (e.target.id === 'priceModal') closePrice(); });

$('#priceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const el = $('#priceError');
  const shop = $('#pShop').value.trim();
  const phone = $('#pPhone').value.trim();
  el.classList.add('hidden');

  if (shop.length < 2) { el.textContent = 'Укажите название точки или ИП.'; el.classList.remove('hidden'); return; }
  if (phone.length < 5) { el.textContent = 'Укажите телефон или @username.'; el.classList.remove('hidden'); return; }

  const body = {
    shop: shop,
    phone: phone,
    initData: (IS_TELEGRAM && tg.initData) ? tg.initData : '',
    source: IS_TELEGRAM ? 'telegram' : 'web'
  };

  try {
    await apiPost('/api/price', body);
    closePrice();
    toast('Заявка на прайс отправлена менеджеру');
    $('#pShop').value = '';
    $('#pPhone').value = '';
  } catch (ex) {
    const text = 'ЗАЯВКА НА ПРАЙС-ЛИСТ — PRIDE (Russian Snack Company)\n\nТочка / ИП: ' + shop + '\nКонтакт: ' + phone;
    openManual(text, 'Сервер недоступен — скопируйте заявку и отправьте менеджеру в Telegram.');
  }
});

/* ---------------------------------- Старт ---------------------------------- */
$('#heroImg').src = imageUrl(
  'https://images.unsplash.com/photo-1518013046774-42530d715d3b?auto=format&fit=crop&w=1200&q=80',
  'landscape_16_9'
);

renderCategories();
renderProducts();
renderCart();
