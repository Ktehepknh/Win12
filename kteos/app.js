/* ==========================================================================
   KteOs 12 — Web Edition · app.js
   Ядро: утилиты, данные, хранилище. Загружается в <script> без модулей.
   ========================================================================== */
'use strict';

function lsGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
}
function lsSet(key, value) {
    try { localStorage.setItem(key, String(value)); return true; }
    catch (e) { return false; }
}
function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }
function lsJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        const val = JSON.parse(raw);
        return val === null || val === undefined ? fallback : val;
    } catch (e) { return fallback; }
}
function lsJsonSet(key, value) { return lsSet(key, JSON.stringify(value)); }
function deepCopy(obj) { return JSON.parse(JSON.stringify(obj)); }
function $(id) { return document.getElementById(id); }
function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}
function formatSize(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' Б';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' КБ';
    return (b / 1024 / 1024).toFixed(2) + ' МБ';
}
function formatDateTime(ts) {
    if (!ts) return '—';
    try {
        return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '—'; }
}
function hostnameOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return String(url || ''); }
}
function validItemName(name) {
    const s = String(name || '').trim();
    return !!s && s !== '.' && s !== '..' && !/[\\/:*?"<>|]/.test(s);
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function debounce(fn, ms) {
    let t = null;
    return function () { const args = arguments, ctx = this; clearTimeout(t); t = setTimeout(function () { fn.apply(ctx, args); }, ms); };
}

/* ---------- Глобальные данные приложений ---------- */
const APP_DEFS = {
    browser:  { id: 'browser',  win: 'wnBrowser',  title: 'KteBrowser',        icon: '🌐', desc: 'Интернет-браузер с вкладками и прокси' },
    explorer: { id: 'explorer', win: 'wnExplorer', title: 'Проводник',        icon: '📁', desc: 'Файлы и папки KteOs' },
    store:    { id: 'store',    win: 'wnStore',    title: 'KteStore',         icon: '🛒', desc: 'Игры, программы и обои' },
    notepad:  { id: 'notepad',  win: 'wnNotepad',  title: 'Блокнот',          icon: '📝', desc: 'Текстовый редактор' },
    calc:     { id: 'calc',     win: 'wnCalc',     title: 'Калькулятор',      icon: '🔢', desc: 'Быстрые вычисления' },
    calendar: { id: 'calendar', win: 'wnCalendar', title: 'Календарь',        icon: '📅', desc: 'Календарь и даты' },
    paint:    { id: 'paint',    win: 'wnPaint',    title: 'Paint',            icon: '🎨', desc: 'Рисование и экспорт PNG' },
    terminal: { id: 'terminal', win: 'wnTerminal', title: 'Терминал',         icon: '⬛', desc: 'Командная строка KteOs' },
    taskmgr:  { id: 'taskmgr',  win: 'wnTaskmgr',  title: 'Диспетчер задач',  icon: '📊', desc: 'Процессы и нагрузка' },
    settings: { id: 'settings', win: 'wnSettings', title: 'Настройки',        icon: '⚙️', desc: 'Параметры системы' },
    clicker:  { id: 'clicker',  win: 'wnClicker',  title: 'Dollar Clicker',   icon: '💵', desc: 'Заработок долларов для KteStore' }
};
const APP_ORDER = ['browser', 'explorer', 'store', 'notepad', 'calc', 'calendar', 'paint', 'terminal', 'taskmgr', 'settings', 'clicker'];
const PC_APPS = ['browser', 'explorer', 'store', 'notepad', 'paint', 'calc', 'calendar', 'terminal', 'settings', 'clicker'];
const TASKBAR_PINNED = ['browser', 'explorer', 'store', 'notepad', 'paint', 'terminal', 'settings'];
const GAME_APPS = ['neon_bird', 'slime_clicker', 'slime_farm_2d', 'slime_farm2'];

/* ---------- KteStore ---------- */
const STORE_DATA = {
    games: [
        { id: 'neon_bird', title: 'Neon Bird', icon: '🐦', desc: 'Неоновая аркада: пролети сквозь трубы в светящемся городе.', rating: 4.8, price: 0, path: 'daardos/neon_bird/index.html' },
        { id: 'slime_clicker', title: 'Slime Clicker', icon: '🟢', desc: 'Кликер про слизь: нажимай, улучшай, расти.', rating: 4.6, price: 0, path: 'Slime_Clicker/index.html' },
        { id: 'slime_farm_2d', title: 'Slime Farm 2D', icon: '🌱', desc: 'Выращивай и собирай слаймов на ферме.', rating: 4.7, price: 0, path: 'Slime_Farm_2D/index.html' },
        { id: 'slime_farm2', title: 'Slime Farm 2', icon: '🧪', desc: 'Продолжение фермы слаймов с новыми механиками.', rating: 4.5, price: 0, path: 'Slime_Farm2/index.html' }
    ],
    elberros: [
        { id: 'elberr_ch1', title: 'ELBERR OS: Глава 1', icon: '🖥', desc: 'Начало истории системы ELBERR OS.', rating: 4.9, price: 0, path: 'ELBERR_OS_REMAKE/Chapter1/index.html' },
        { id: 'elberr_ch2', title: 'ELBERR OS: Глава 2', icon: '📀', desc: 'Вторая глава приключения внутри ELBERR OS.', rating: 4.8, price: 0, path: 'ELBERR_OS_REMAKE/Chapter2/index.html' },
        { id: 'elberr_ch3', title: 'ELBERR OS: Глава 3', icon: '💾', desc: 'Третья глава: новые загадки системы.', rating: 4.8, price: 0, path: 'ELBERR_OS_REMAKE/Chapter3/index.html' },
        { id: 'elberr_ch4', title: 'ELBERR OS: Глава 4', icon: '🔐', desc: 'Четвёртая глава: секреты и головоломки.', rating: 4.7, price: 0, path: 'ELBERR_OS_REMAKE/Chapter4/index.html' },
        { id: 'elberr_ch5', title: 'ELBERR OS: Глава 5', icon: '⚡', desc: 'Пятая глава: напряжение растёт.', rating: 4.8, price: 0, path: 'ELBERR_OS_REMAKE/Chapter5/index.html' },
        { id: 'elberr_ch6', title: 'ELBERR OS: Глава 6', icon: '🏁', desc: 'Финальная глава основной истории.', rating: 4.9, price: 0, path: 'ELBERR_OS_REMAKE/Chapter6/index.html' },
        { id: 'elberr_rtap', title: 'ELBERR OS: RTAP', icon: '🧩', desc: 'Дополнительная глава RTAP.', rating: 4.6, price: 0, path: 'ELBERR_OS_REMAKE/RTAP/index.html' },
        { id: 'elberr_tad', title: 'ELBERR OS: TAD', icon: '🗝', desc: 'Дополнительная глава TAD.', rating: 4.6, price: 0, path: 'ELBERR_OS_REMAKE/TAD/index.html' },
        { id: 'elberr_tpd', title: 'ELBERR OS: TPD', icon: '📦', desc: 'Дополнительная глава TPD.', rating: 4.6, price: 0, path: 'ELBERR_OS_REMAKE/TPD/index.html' }
    ],
    apps: [
        { id: 'app_browser', title: 'KteBrowser', icon: '🌐', desc: 'Встроенный браузер с доступом в интернет.', rating: 5.0, price: 0, app: 'browser' },
        { id: 'app_notepad', title: 'Блокнот', icon: '📝', desc: 'Заметки с сохранением в файловую систему.', rating: 4.7, price: 0, app: 'notepad' },
        { id: 'app_paint', title: 'Paint', icon: '🎨', desc: 'Рисование с экспортом в PNG.', rating: 4.8, price: 0, app: 'paint' },
        { id: 'app_terminal', title: 'Терминал', icon: '⬛', desc: 'Команды, файлы и системные утилиты.', rating: 4.9, price: 0, app: 'terminal' },
        { id: 'app_calc', title: 'Калькулятор', icon: '🔢', desc: 'Арифметика и выражения.', rating: 4.5, price: 0, app: 'calc' },
        { id: 'app_calendar', title: 'Календарь', icon: '📅', desc: 'Месяцы, даты и сегодняшний день.', rating: 4.6, price: 0, app: 'calendar' },
        { id: 'app_clicker', title: 'Dollar Clicker', icon: '💵', desc: 'Зарабатывайте доллары для покупок.', rating: 4.4, price: 0, app: 'clicker' }
    ],
    wallpapers: [
        { id: 'wp_aurora', title: 'Aurora Glass', icon: '🌌', desc: 'Основные обои KteOs 12.', rating: 5.0, price: 0, css: 'linear-gradient(160deg, #08121f 0%, #0f2a3a 42%, #123c3a 72%, #0a1a24 100%)', accent: '#7c6cff' },
        { id: 'wp_sunset', title: 'Neon Sunset', icon: '🌇', desc: 'Тёплый закат с неоновыми акцентами.', rating: 4.9, price: 10, css: 'linear-gradient(150deg, #1b0b2e 0%, #4a1b4f 38%, #b23a48 72%, #f08a4b 100%)', accent: '#ff7a59' },
        { id: 'wp_ocean', title: 'Deep Ocean', icon: '🌊', desc: 'Глубокий синий градиент.', rating: 4.8, price: 8, css: 'linear-gradient(155deg, #031525 0%, #06304d 45%, #0a5570 75%, #031b2c 100%)', accent: '#38bdf8' },
        { id: 'wp_forest', title: 'Emerald Night', icon: '🌲', desc: 'Тёмная лесная зелень.', rating: 4.7, price: 8, css: 'linear-gradient(155deg, #04140f 0%, #0b3327 45%, #14503a 75%, #061a13 100%)', accent: '#3ddc97' },
        { id: 'wp_berry', title: 'Berry Glow', icon: '🫐', desc: 'Ягодный фиолетовый градиент.', rating: 4.8, price: 12, css: 'linear-gradient(150deg, #120726 0%, #32155c 42%, #6b2d8f 75%, #1a0b2e 100%)', accent: '#c084fc' },
        { id: 'wp_graphite', title: 'Graphite', icon: '🖤', desc: 'Минималистичный графит.', rating: 4.6, price: 6, css: 'linear-gradient(155deg, #0b0d12 0%, #1b202b 50%, #2a3140 80%, #0d1016 100%)', accent: '#94a3c8' }
    ]
};
const STORE_PRICES = { app_clicker: 0 };

/* ---------- Виртуальная файловая система ---------- */
const FS_KEY = 'kteos_fs';
function fsDefault() {
    const now = Date.now();
    const f = function (name, content, type, extra) {
        return Object.assign({ name: name, content: content, type: type || 'text', date: now }, extra || {});
    };
    const d = function (name, items) { return { name: name, type: 'folder', items: items || [], date: now }; };
    return d('C:', [
        d('Users', [
            d('User', [
                d('Desktop', [f('Читать меня.txt', 'Добро пожаловать в KteOs 12 — Web Edition!\n\nЧто нового:\n• KteBrowser — настоящий интернет с вкладками и локальным прокси\n• Погода в реальном времени\n• Улучшенные окна, проводник и KteStore\n• Терминал, Paint, Блокнот и Калькулятор\n\nПриятной работы!')]),
                d('Documents', [f('Список дел.txt', '1. Открыть KteBrowser\n2. Проверить погоду\n3. Сыграть в Neon Bird\n')]),
                d('Downloads', []),
                d('Pictures', [])
            ])
        ]),
        d('Programs', [d('KteBrowser', []), d('KteStore', [])]),
        d('Windows', [d('System32', [f('kernel32.dll', '', 'system'), f('user32.dll', '', 'system'), f('cmd.exe', '', 'system'), f('bsod.exe', '', 'system')]), d('Fonts', [])]),
        d('Games', [d('Neon Bird', []), d('Slime Clicker', []), d('ELBERR OS', [])]),
        d('System32', [f('kernel32.dll', '', 'system'), f('hal.dll', '', 'system'), f('ntoskrnl.exe', '', 'system'), f('bsod.exe', '', 'system'), f('config.sys', 'KteOs 12\nSYSTEM32=OK', 'text')])
    ]);
}
function fsLoad() {
    const data = lsJson(FS_KEY, null);
    if (!data || !Array.isArray(data.items)) return fsDefault();
    return data;
}
function fsSave() { lsJsonSet(FS_KEY, fsData); }
let fsData = fsLoad();

function fsSplitPath(path) {
    let p = String(path || 'C:\\').replace(/\//g, '\\').trim();
    p = p.replace(/^C:/i, '').replace(/^\\+/, '');
    if (!p) return [];
    return p.split('\\').filter(function (s) { return s && s !== '.'; });
}
function fsNormalize(path) {
    const parts = fsSplitPath(path);
    return parts.length ? 'C:\\' + parts.join('\\') : 'C:';
}
function fsGetNode(path) {
    const parts = fsSplitPath(path);
    let node = fsData;
    for (let i = 0; i < parts.length; i++) {
        if (!node || node.type !== 'folder') return null;
        const part = parts[i].toLowerCase();
        const next = (node.items || []).find(function (it) { return it.name.toLowerCase() === part; });
        if (!next) return null;
        node = next;
    }
    return node;
}
function fsGetParent(path) {
    const parts = fsSplitPath(path);
    if (!parts.length) return { parent: null, name: 'C:' };
    const parentPath = 'C:\\' + parts.slice(0, -1).join('\\');
    return { parent: fsGetNode(parentPath), name: parts[parts.length - 1] };
}
function fsUniqueName(folder, base, ext) {
    const names = (folder.items || []).map(function (it) { return it.name.toLowerCase(); });
    let n = base + (ext || '');
    let i = 2;
    while (names.indexOf(n.toLowerCase()) >= 0) { n = base + ' (' + i + ')' + (ext || ''); i++; }
    return n;
}
function fsCreate(path, item) {
    const parts = fsSplitPath(path);
    if (!parts.length) return null;
    const folder = fsGetNode('C:\\' + parts.slice(0, -1).join('\\'));
    if (!folder || folder.type !== 'folder') return null;
    if (!validItemName(item.name)) return null;
    if ((folder.items || []).some(function (it) { return it.name.toLowerCase() === item.name.toLowerCase(); })) return null;
    item.date = Date.now();
    if (item.type === 'folder' && !Array.isArray(item.items)) item.items = [];
    folder.items.push(item);
    fsSave();
    return item;
}
function fsCreateIn(folderPath, name, type, content, extra) {
    const folder = fsGetNode(folderPath);
    if (!folder || folder.type !== 'folder') return null;
    let desired;
    if (type === 'folder') desired = name || 'Новая папка';
    else if (extra && extra.name) desired = extra.name;
    else {
        let base = name || 'Новый файл';
        if ((type || 'text') === 'text' && /\.txt$/i.test(base)) base = base.slice(0, -4);
        desired = base + ((type || 'text') === 'text' ? '.txt' : '');
    }
    const dot = desired.lastIndexOf('.');
    const baseName = dot > 0 ? desired.slice(0, dot) : desired;
    const extName = dot > 0 ? desired.slice(dot) : '';
    const finalName = fsUniqueName(folder, baseName, extName);
    const item = Object.assign({ name: finalName, type: type || 'text', date: Date.now() }, type === 'folder' ? { items: [] } : { content: content || '' }, extra || {});
    item.name = finalName;
    folder.items.push(item);
    fsSave();
    return item;
}
function fsDelete(path) {
    const info = fsGetParent(path);
    if (!info.parent || !info.parent.items) return false;
    const idx = info.parent.items.findIndex(function (it) { return it.name.toLowerCase() === info.name.toLowerCase(); });
    if (idx < 0) return false;
    info.parent.items.splice(idx, 1);
    fsSave();
    return true;
}
function fsRename(path, newName) {
    if (!validItemName(newName)) return { ok: false, error: 'Недопустимое имя' };
    const info = fsGetParent(path);
    if (!info.parent) return { ok: false, error: 'Нельзя переименовать корень' };
    if (info.parent.items.some(function (it) { return it.name.toLowerCase() === newName.toLowerCase() && it.name.toLowerCase() !== info.name.toLowerCase(); })) return { ok: false, error: 'Такое имя уже существует' };
    const node = info.parent.items.find(function (it) { return it.name.toLowerCase() === info.name.toLowerCase(); });
    if (!node) return { ok: false, error: 'Объект не найден' };
    node.name = newName;
    fsSave();
    return { ok: true, node: node };
}
function fsMove(srcPath, destFolderPath) {
    const srcInfo = fsGetParent(srcPath);
    const dest = fsGetNode(destFolderPath);
    if (!srcInfo.parent || !dest || dest.type !== 'folder') return false;
    const idx = srcInfo.parent.items.findIndex(function (it) { return it.name.toLowerCase() === srcInfo.name.toLowerCase(); });
    if (idx < 0) return false;
    const node = srcInfo.parent.items[idx];
    const name = fsUniqueName(dest, node.name);
    node.name = name;
    srcInfo.parent.items.splice(idx, 1);
    dest.items.push(node);
    fsSave();
    return true;
}
function fsCopyNode(node) { return deepCopy(node); }
function fsAllFiles(path, result) {
    const node = fsGetNode(path);
    const out = result || [];
    if (!node || node.type !== 'folder') return out;
    (node.items || []).forEach(function (it) {
        const full = (path === 'C:' ? 'C:' : path) + '\\' + it.name;
        out.push({ path: full, item: it });
        if (it.type === 'folder') fsAllFiles(full, out);
    });
    return out;
}
function fsSize(node) {
    if (!node) return 0;
    if (node.type !== 'folder') return (node.content || '').length;
    return (node.items || []).reduce(function (s, it) { return s + fsSize(it); }, 0);
}
function fsTypeLabel(node) {
    if (!node) return '—';
    if (node.type === 'folder') return 'Папка';
    if (node.type === 'system') return 'Системный файл';
    if (node.type === 'image') return 'Изображение';
    if (node.type === 'shortcut') return 'Ярлык';
    return 'Текстовый документ';
}

/* ---------- Состояние сессии ---------- */
const state = {
    server: { available: false, proxyOrigin: '', online: false, version: '', lastCheck: 0, busy: false },
    booted: false,
    safeMode: false,
    focusedWin: null,
    clipboard: null,
    explorer: { path: 'C:', history: ['C:'], index: 0, selected: null },
    explorerCtx: null,
    browser: null,
    weather: { city: 'Москва', data: null, ts: 0, loading: false },
    sysLoad: { cpu: 6, ram: 18 },
    zTop: 80,
    clickerRunning: false,
    paint: null,
    calc: null,
    calendar: { year: 0, month: 0, selected: null }
};

/* localStorage-настройки с безопасными значениями по умолчанию */
function getAccent() { return lsGet('kteos_accent', '#7c6cff'); }
function setAccent(hex) {
    lsSet('kteos_accent', hex);
    document.documentElement.style.setProperty('--accent', hex);
    document.documentElement.style.setProperty('--accent-soft', hexToRgba(hex, 0.22));
}
function hexToRgba(hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    if (!m) return 'rgba(124,108,255,' + alpha + ')';
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + alpha + ')';
}

/* ==========================================================================
   Уведомления и звук
   ========================================================================== */
function toast(message, type, duration) {
    const stack = $('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    const icon = type === 'success' ? '✅' : type === 'error' ? '⚠️' : type === 'warn' ? '⏳' : 'ℹ️';
    el.innerHTML = '<span>' + icon + '</span><span>' + escapeHtml(message) + '</span>';
    stack.appendChild(el);
    const ttl = typeof duration === 'number' ? duration : 3400;
    setTimeout(function () {
        el.classList.add('out');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
    }, ttl);
}
let _audioCtx = null;
function isMuted() { return lsGet('kteos_mute', '0') === '1'; }
function getVolume() { const v = Number(lsGet('kteos_volume', '60')); return isFinite(v) ? clamp(v, 0, 100) : 60; }
function playTone(freq, dur, gain) {
    if (isMuted() || getVolume() <= 0) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!_audioCtx) _audioCtx = new Ctx();
        if (_audioCtx.state === 'suspended') _audioCtx.resume();
        const osc = _audioCtx.createOscillator();
        const g = _audioCtx.createGain();
        const vol = (getVolume() / 100) * (gain || 0.045);
        osc.type = 'sine';
        osc.frequency.value = freq || 660;
        g.gain.setValueAtTime(0.0001, _audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), _audioCtx.currentTime + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, _audioCtx.currentTime + (dur || 0.09));
        osc.connect(g); g.connect(_audioCtx.destination);
        osc.start(); osc.stop(_audioCtx.currentTime + (dur || 0.09) + 0.02);
    } catch (e) { /* звук не критичен */ }
}
function toggleMute() {
    const mute = !isMuted();
    lsSet('kteos_mute', mute ? '1' : '0');
    syncSoundUI();
    if (!mute) playTone(720, 0.09);
    toast(mute ? 'Звук выключен' : 'Звук включён', 'info', 1600);
}
function setVolume(val) {
    const v = clamp(Number(val) || 0, 0, 100);
    lsSet('kteos_volume', v);
    if (v > 0 && isMuted()) lsSet('kteos_mute', '0');
    if ($('qpVolume')) $('qpVolume').value = v;
    syncSoundUI();
    playTone(520 + v * 2, 0.05, 0.05);
}
function syncSoundUI() {
    const muted = isMuted();
    if ($('audStat')) $('audStat').textContent = muted ? '🔇' : '🔊';
    if ($('qpMuteBtn')) $('qpMuteBtn').textContent = muted ? '🔇' : '🔊';
    if ($('qpVolume')) $('qpVolume').value = getVolume();
}

/* ==========================================================================
   Загрузка, блокировка, питание, BSOD и восстановление
   ========================================================================== */
function fixLegacyKeys() {
    // Совместимость со старыми значениями: если булевы флаги сохранены как строки.
    if (lsGet('kteos_mute', '0') !== '0' && lsGet('kteos_mute', '0') !== '1') {
        lsSet('kteos_mute', lsGet('kteos_mute') === 'true' ? '1' : '0');
    }
}
let _bootTimer = null;
function runBootSequence(afterBoot) {
    state.booted = false;
    const boot = $('bootScreen');
    const statuses = ['Запуск рабочего стола…', 'Проверка System32…', 'Загрузка KteBrowser…'];
    if (boot) {
        boot.classList.add('op');
        let i = 0;
        if ($('bootStatus')) $('bootStatus').textContent = statuses[0];
        const int = setInterval(function () {
            i++;
            if ($('bootStatus') && statuses[i]) $('bootStatus').textContent = statuses[i];
            if (i >= statuses.length) clearInterval(int);
        }, 420);
        clearTimeout(_bootTimer);
        _bootTimer = setTimeout(function () {
            clearInterval(int);
            boot.classList.remove('op');
            finishBoot(afterBoot);
        }, 1350);
    } else {
        finishBoot(afterBoot);
    }
}
function skipBoot() {
    if (state.booted) return;
    clearTimeout(_bootTimer);
    if ($('bootScreen')) $('bootScreen').classList.remove('op');
    finishBoot();
}
function finishBoot(afterBoot) {
    state.booted = true;
    $('shutdownScreen') && $('shutdownScreen').classList.remove('op');
    $('postShutdownMenu') && $('postShutdownMenu').classList.remove('op');
    hideRecoveryOverlays();
    if ($('bsod')) $('bsod').classList.remove('op');
    if ($('bsodGlitch')) $('bsodGlitch').classList.remove('op');
    setupDesktopForSession();
    if (getLockPassword()) showLockScreen(); else hideLockScreen();
    if (typeof afterBoot === 'function') afterBoot();
    else {
        if (state.safeMode) {
            toast('Безопасный режим: загружены только проводник и терминал', 'warn', 4200);
            setTimeout(function () { explorerOpenPath('C:'); openApp('terminal'); }, 380);
        }
    }
}
function hideRecoveryOverlays() {
    ['recovery', 'recoveryMenu', 'recoveryCMD'].forEach(function (id) { if ($(id)) $(id).classList.remove('op'); });
}

/* ---------- Экран блокировки ---------- */
function getLockPassword() {
    let p = lsGet('kteos_lock', '');
    try { if (p && p.charAt(0) === '"') p = JSON.parse(p); } catch (e) {}
    return String(p || '');
}
function showLockScreen() {
    const scr = $('lockscr');
    if (!scr) return;
    const pass = getLockPassword();
    const user = (lsGet('kteos_account', 'User') || 'User');
    if ($('lockUser')) $('lockUser').textContent = user;
    const hint = scr.querySelector('.lock-hint');
    if (hint) hint.textContent = pass ? 'Введите пароль для входа' : 'Пароль не задан — просто нажмите «Войти»';
    if ($('lockIn')) $('lockIn').value = '';
    scr.classList.add('op');
    updateClocks();
    setTimeout(function () { if (pass && $('lockIn')) $('lockIn').focus(); }, 120);
}
function hideLockScreen() {
    if ($('lockscr')) $('lockscr').classList.remove('op');
    if ($('lockIn')) $('lockIn').value = '';
}
function lockScreen() {
    closeAllPopups();
    showLockScreen();
    playTone(420, 0.12);
}
function unlock() {
    closeAllPopups();
    const pass = getLockPassword();
    const input = $('lockIn') ? $('lockIn').value : '';
    if (pass && input !== pass) {
        const card = document.querySelector('.lock-card');
        if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
        if ($('lockIn')) { $('lockIn').value = ''; $('lockIn').focus(); }
        toast('Неверный пароль', 'error', 2000);
        return;
    }
    hideLockScreen();
    playTone(680, 0.1);
    setTimeout(function () { playTone(880, 0.12); }, 90);
}

/* ---------- Завершение работы ---------- */
function shutdown() {
    closeAllPopups();
    if ($('shutdownScreen')) $('shutdownScreen').classList.add('op');
    // Локальный сервер при этом не останавливаем: он завершится сам через 2 минуты после закрытия
    // окна приложения. Так кнопка «Включить снова» возвращает рабочий стол с работающими интернетом и погодой.
    setTimeout(function () {
        if ($('shutdownScreen')) $('shutdownScreen').classList.remove('op');
        if ($('postShutdownMenu')) $('postShutdownMenu').classList.add('op');
    }, 1700);
}
function bootSystem() {
    if ($('postShutdownMenu')) $('postShutdownMenu').classList.remove('op');
    if ($('shutdownScreen')) $('shutdownScreen').classList.remove('op');
    state.safeMode = false;
    runBootSequence();
}
function clearKteosKeys() {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.indexOf('kteos_') === 0) keys.push(k);
        }
        keys.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
}
function factoryReset() {
    if (!window.confirm('Сбросить KteOs 12 до заводских настроек? Все файлы, игры и настройки KteOs будут удалены.')) return;
    clearKteosKeys();
    location.reload();
}
function deleteAllData() {
    if (!window.confirm('Удалить ВСЕ данные KteOs (включая настройки и файлы)? Действие необратимо.')) return;
    try { localStorage.clear(); } catch (e) {}
    location.reload();
}

/* ---------- BSOD ---------- */
let _bsodRunning = false;
function blueScreen(code) {
    if (_bsodRunning) return;
    _bsodRunning = true;
    closeAllPopups();
    playTone(180, 0.5, 0.08);
    if ($('bsodGlitch')) $('bsodGlitch').classList.add('op');
    setTimeout(function () {
        if ($('bsodGlitch')) $('bsodGlitch').classList.remove('op');
        const bsod = $('bsod');
        if (!bsod) { _bsodRunning = false; return; }
        bsod.classList.add('op');
        const pct = $('bsodPct');
        const chk = $('activationCheck');
        let p = 0;
        if (chk) chk.textContent = 'Проверка активации…';
        const int = setInterval(function () {
            p += Math.floor(Math.random() * 7) + 3;
            if (p >= 100) {
                p = 100;
                clearInterval(int);
                if (chk) chk.textContent = 'KteOs 12 активирована ✓';
                _bsodRunning = false;
            }
            if (pct) pct.textContent = p + '% complete';
        }, 95);
    }, 420);
}
function showRecoveryMenu() {
    if ($('bsod')) $('bsod').classList.remove('op');
    if ($('recoveryMenu')) $('recoveryMenu').classList.add('op');
    _bsodRunning = false;
}
function recoveryTask(title, detail, duration, doneText, after) {
    hideRecoveryOverlays();
    const rec = $('recovery');
    if (!rec) { if (after) after(); return; }
    rec.classList.add('op');
    if ($('recDesc')) $('recDesc').textContent = title;
    if ($('recStat')) $('recStat').textContent = detail || 'Подготовка…';
    const fill = $('recProg');
    let p = 0;
    if (fill) fill.style.width = '0%';
    const total = duration || 3200;
    const start = Date.now();
    const stages = ['Сканирование секторов…', 'Проверка целостности System32…', 'Восстановление файлов…', 'Почти готово…'];
    const int = setInterval(function () {
        const elapsed = Date.now() - start;
        p = Math.min(100, Math.round(elapsed / total * 100));
        if (fill) fill.style.width = p + '%';
        const sIdx = Math.min(stages.length - 1, Math.floor(p / 26));
        if ($('recStat')) $('recStat').textContent = stages[sIdx] + ' ' + p + '%';
        if (p >= 100) {
            clearInterval(int);
            if ($('recStat')) $('recStat').textContent = doneText || 'Готово';
            setTimeout(function () {
                rec.classList.remove('op');
                if (after) after();
            }, 650);
        }
    }, 80);
}
function autoRepair() {
    recoveryTask('Автоматическое восстановление', 'Запуск средства восстановления…', 2800, 'Система восстановлена ✓', function () {
        if ($('bsod')) $('bsod').classList.remove('op');
        hideRecoveryOverlays();
        state.safeMode = false;
        toast('Автоматическое восстановление завершено', 'success');
        if (!state.booted) runBootSequence(); else setupDesktopForSession();
    });
}
function restoreSystem32() {
    recoveryTask('Восстановление System32', 'Поиск резервной копии…', 2600, 'System32 восстановлен ✓', function () {
        fsData = fsDefault();
        fsSave();
        hideRecoveryOverlays();
        state.safeMode = false;
        toast('Системные файлы System32 восстановлены из бэкапа', 'success', 3800);
        if (!state.booted) runBootSequence(); else setupDesktopForSession();
    });
}
function safeMode() {
    recoveryTask('Безопасный режим', 'Загрузка минимального набора служб…', 1800, 'Безопасный режим активен', function () {
        hideRecoveryOverlays();
        state.safeMode = true;
        runBootSequence(function () {
            toast('Безопасный режим: только проводник и терминал', 'warn', 4200);
            setTimeout(function () { explorerOpenPath('C:'); openApp('terminal'); }, 350);
        });
    });
}
function systemImageRecovery() {
    if (!window.confirm('Восстановить образ системы? Все данные KteOs будут сброшены к заводским.')) return;
    recoveryTask('Восстановление образа системы', 'Подготовка диска…', 3000, 'Образ применён ✓', function () {
        clearKteosKeys();
        location.reload();
    });
}

/* ---------- Командная строка восстановления ---------- */
function openRecoveryCMD() {
    if ($('recoveryMenu')) $('recoveryMenu').classList.remove('op');
    if ($('recoveryCMD')) $('recoveryCMD').classList.add('op');
    const out = $('recoveryCmdOutput');
    if (out) {
        out.innerHTML = '';
        recCmdPrint('KteOs Recovery Console 6.0');
        recCmdPrint('Введите help для списка команд.');
        recCmdPrint('');
    }
    setTimeout(function () { if ($('recoveryCmdInput')) $('recoveryCmdInput').focus(); }, 80);
}
function recCmdPrint(text, cls) {
    const out = $('recoveryCmdOutput');
    if (!out) return;
    const line = document.createElement('div');
    if (cls) line.style.color = cls;
    line.textContent = text;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
}
function runRecoveryCommand(raw) {
    const cmd = String(raw || '').trim();
    if (!cmd) return;
    recCmdPrint('X:\\Recovery> ' + cmd, '#ffffff');
    const low = cmd.toLowerCase();
    if (low === 'help') {
        recCmdPrint('Доступные команды:');
        recCmdPrint('  sfc /scannow          — проверить и восстановить системные файлы');
        recCmdPrint('  chkdsk                — проверить диск C:');
        recCmdPrint('  bootrec /fixmbr       — восстановить загрузочную запись');
        recCmdPrint('  dism /restorehealth   — восстановить образ системы');
        recCmdPrint('  exit                  — вернуться в меню восстановления');
    } else if (low.indexOf('sfc') === 0) {
        recCmdPrint('Начато сканирование системы. Ожидайте…');
        if ($('recoveryCMD')) $('recoveryCMD').classList.remove('op');
        autoRepair();
    } else if (low.indexOf('chkdsk') === 0) {
        recCmdPrint('Том C: состоит из 1 раздела. Проверка…');
        setTimeout(function () { recCmdPrint('Файловая система исправна. Ошибок не найдено.', '#7dffb2'); }, 600);
    } else if (low.indexOf('bootrec') === 0) {
        recCmdPrint('Операция успешно завершена.', '#7dffb2');
    } else if (low.indexOf('dism') === 0) {
        recCmdPrint('Восстановление образа системы…');
        if ($('recoveryCMD')) $('recoveryCMD').classList.remove('op');
        systemImageRecovery();
    } else if (low === 'cls' || low === 'clear') {
        if ($('recoveryCmdOutput')) $('recoveryCmdOutput').innerHTML = '';
    } else if (low === 'exit') {
        if ($('recoveryCMD')) $('recoveryCMD').classList.remove('op');
        if ($('recoveryMenu')) $('recoveryMenu').classList.add('op');
    } else if (low.indexOf('format') === 0) {
        recCmdPrint('Форматирование C:…');
        clearKteosKeys();
        setTimeout(function () { location.reload(); }, 900);
    } else {
        recCmdPrint('Неизвестная команда: ' + cmd + '. Введите help.', '#ff8f9f');
    }
    recCmdPrint('');
}

/* ==========================================================================
   Сервер, сеть, часы, погода, датчики
   ========================================================================== */
function serverGetJson(path, timeoutMs) {
    return new Promise(function (resolve, reject) {
        let ctrl = null, timer = null;
        try { if (typeof AbortController !== 'undefined') ctrl = new AbortController(); } catch (e) {}
        if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 4000);
        fetch(path, { method: 'GET', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
            .then(function (res) {
                if (timer) clearTimeout(timer);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(resolve)
            .catch(function (err) { if (timer) clearTimeout(timer); reject(err); });
    });
}
function serverPost(path, body, trusted) {
    const headers = { 'Content-Type': 'application/json' };
    if (trusted) headers['X-KteOs'] = '1';
    return fetch(path, { method: 'POST', headers: headers, body: JSON.stringify(body || {}) }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
    });
}
function updateNetworkUI() {
    const s = state.server;
    const label = $('netLabel');
    const stat = $('netStat');
    if (stat) stat.classList.toggle('offline', !s.available);
    if (label) label.textContent = s.available ? (s.online ? 'Онлайн' : 'Локально') : 'Автономно';
    if (stat) stat.title = s.available ? ('KteOs Server ' + (s.version || '') + ' · прокси ' + (s.proxyOrigin || '—')) : 'Сервер не запущен — браузер работает в прямом режиме';
    if ($('qpNetIcon')) $('qpNetIcon').textContent = s.available ? '🌐' : '📴';
    if ($('qpNetTitle')) $('qpNetTitle').textContent = s.available ? 'Интернет' : 'Автономно';
    if ($('qpNetSub')) $('qpNetSub').textContent = s.available ? (s.online ? 'Сеть доступна · KteBrowser' : 'Локальный сервер активен') : 'Запустите KteOs.exe';
    if ($('qpProxyIcon')) $('qpProxyIcon').textContent = s.available && s.proxy ? '🛰️' : '⚠️';
    if ($('qpProxyTitle')) $('qpProxyTitle').textContent = 'KteBrowser Proxy';
    if ($('qpProxySub')) $('qpProxySub').textContent = s.available && s.proxy ? ('Активен · ' + String(s.proxyOrigin || '').replace(/^https?:\/\//, '')) : 'Недоступен';
    const tile = $('qpProxyIcon') ? $('qpProxyIcon').closest('.qp-tile') : null;
    if (tile) tile.classList.toggle('on', !!(s.available && s.proxy));
    if (typeof onServerStatusChanged === 'function') onServerStatusChanged();
}
function checkServer(silent) {
    if (!/^https?:$/i.test(location.protocol)) {
        state.server.available = false;
        state.server.online = navigator.onLine;
        updateNetworkUI();
        return Promise.resolve(false);
    }
    return serverGetJson('/api/status', 3500).then(function (info) {
        const was = state.server.available;
        state.server.available = !!(info && info.ok);
        state.server.proxyOrigin = info && info.proxyOrigin ? info.proxyOrigin : '';
        state.server.proxy = !!(info && info.proxy);
        state.server.online = !!(info && info.online);
        state.server.version = info && info.version ? info.version : '';
        state.server.lastCheck = Date.now();
        updateNetworkUI();
        if (!was) {
            if (typeof onBrowserServerReady === 'function') onBrowserServerReady();
            if (!silent && state.booted) toast('KteOs Server подключён: интернет и прокси активны', 'success', 2600);
        }
        if (!state.weather.data) refreshWeather(false);
        return true;
    }).catch(function () {
        const was = state.server.available;
        state.server.available = false;
        state.server.proxy = false;
        state.server.online = navigator.onLine;
        state.server.lastCheck = Date.now();
        updateNetworkUI();
        if (was && typeof onBrowserServerReady === 'function') onBrowserServerReady();
        refreshWeatherUIError();
        return false;
    });
}
function startNetworkLoop() {
    checkServer(true);
    setInterval(function () {
        if (!state.server.available) checkServer(true);
        else {
            fetch('/api/heartbeat', { cache: 'no-store' }).then(function (r) {
                if (!r.ok) throw new Error('bad');
                state.server.available = true;
            }).catch(function () {
                state.server.available = false;
                state.server.proxy = false;
                updateNetworkUI();
                refreshWeatherUIError();
            });
        }
    }, 10000);
    window.addEventListener('online', function () { toast('Сеть восстановлена', 'success', 1800); checkServer(true); });
    window.addEventListener('offline', function () { toast('Нет подключения к сети', 'warn', 2200); checkServer(true); });
}

/* ---------- Часы ---------- */
const WEEKDAYS_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
let _lastMinuteKey = '';
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function updateClocks() {
    const now = new Date();
    const hhmm = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    const sec = pad2(now.getSeconds());
    if ($('clockTime')) $('clockTime').textContent = hhmm;
    const shortDate = pad2(now.getDate()) + '.' + pad2(now.getMonth() + 1) + '.' + now.getFullYear();
    if ($('clockDate')) $('clockDate').textContent = shortDate;
    if ($('gadgetClockBody')) $('gadgetClockBody').textContent = hhmm + ':' + sec;
    if ($('gadgetClockDate')) $('gadgetClockDate').textContent = WEEKDAYS_FULL[now.getDay()] + ', ' + now.getDate() + ' ' + now.toLocaleString('ru-RU', { month: 'long' });
    if ($('lockClock')) $('lockClock').textContent = hhmm;
    if ($('lockDate')) $('lockDate').textContent = WEEKDAYS_FULL[now.getDay()].charAt(0).toUpperCase() + WEEKDAYS_FULL[now.getDay()].slice(1) + ', ' + now.getDate() + ' ' + now.toLocaleString('ru-RU', { month: 'long' });
    if ($('qpTime')) $('qpTime').textContent = hhmm;
    if ($('qpDate')) $('qpDate').textContent = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const mk = now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate() + '-' + hhmm;
    if (mk !== _lastMinuteKey) {
        _lastMinuteKey = mk;
        if (typeof updateBrowserStartClock === 'function') updateBrowserStartClock();
    }
}

/* ---------- Погода (реальные данные через /api/weather) ---------- */
function getWeatherCity() {
    const v = lsGet('kteos_weather_city', 'Москва');
    return String(v == null ? 'Москва' : v).trim() || 'Москва';
}
function weatherIconFor(icon, desc) {
    const s = String(icon || '') + ' ' + String(desc || '').toLowerCase();
    const code = String(icon || '').trim();
    // 🌫️ в некоторых шрифтах Windows отображается квадратом — заменяем на совместимый значок тумана.
    if (code.indexOf('🌫') >= 0 || /туман|mist|fog|дымк|мгла/.test(s)) return '🌁';
    if (code && code !== '??' && /[^\x00-\x7F]/.test(code)) return code;
    if (/снег|snow|метель|позём|позем/.test(s)) return '❄️';
    if (/дожд|rain|ливень|морось|гроза|thunder/.test(s)) return '🌧️';
    if (/пасмур|облач|overcast|cloud/.test(s)) return '☁️';
    if (/солн|ясно|clear|sun/.test(s)) return '☀️';
    return '🌤';
}
function weatherErrorText() {
    return state.server.available ? 'Нет данных' : 'Только онлайн';
}
function refreshWeatherUIError() {
    const w = state.weather;
    if (w.data) return;
    if ($('weatherTemp')) $('weatherTemp').textContent = '--°';
    if ($('weatherDesc')) $('weatherDesc').textContent = weatherErrorText();
    if ($('weatherIcon')) $('weatherIcon').textContent = '🌡';
    if ($('weatherCity')) $('weatherCity').textContent = getWeatherCity();
    if ($('weatherExtra')) $('weatherExtra').textContent = '—';
}
function applyWeatherToUI() {
    const w = state.weather;
    if ($('weatherCity')) $('weatherCity').textContent = w.city || getWeatherCity();
    if (!w.data || !w.data.ok) { refreshWeatherUIError(); return; }
    const d = w.data;
    if ($('weatherTemp')) $('weatherTemp').textContent = d.temp || '--°';
    if ($('weatherDesc')) $('weatherDesc').textContent = d.desc || '—';
    if ($('weatherDesc')) $('weatherDesc').title = d.desc || '';
    if ($('weatherIcon')) $('weatherIcon').textContent = weatherIconFor(d.icon, d.desc);
    if ($('weatherExtra')) {
        const parts = [];
        if (d.feels) parts.push('ощущ. ' + d.feels);
        if (d.humidity) parts.push('влажн. ' + d.humidity);
        $('weatherExtra').textContent = parts.join(' · ') || '—';
        $('weatherExtra').title = parts.join(' · ');
    }
}
function refreshWeather(force) {
    const w = state.weather;
    w.city = getWeatherCity();
    if (w.loading) return;
    if (!force && w.data && w.data.ok && Date.now() - w.ts < 10 * 60 * 1000) { applyWeatherToUI(); return; }
    if (!state.server.available) {
        refreshWeatherUIError();
        if (force) {
            if (checkServer && /^https?:$/i.test(location.protocol)) {
                checkServer(true).then(function (ok) { if (ok) refreshWeather(true); else toast('Сервер погоды недоступен: запустите KteOs.exe', 'warn', 3200); });
            } else toast('Погода доступна только при запуске через KteOs.exe', 'warn', 3200);
        }
        return;
    }
    w.loading = true;
    if ($('weatherDesc') && !w.data) $('weatherDesc').textContent = 'Загрузка…';
    fetch('/api/weather?city=' + encodeURIComponent(w.city), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            w.loading = false;
            if (data && data.ok) {
                w.data = data; w.ts = Date.now();
                applyWeatherToUI();
                if (force) toast('Погода обновлена: ' + (data.city || w.city), 'success', 1800);
            } else {
                w.data = null;
                if ($('weatherDesc')) $('weatherDesc').textContent = 'Нет данных';
                if ($('weatherTemp')) $('weatherTemp').textContent = '--°';
                if (force) toast((data && data.error) || 'Не удалось получить погоду', 'error', 2800);
            }
        })
        .catch(function () {
            w.loading = false;
            refreshWeatherUIError();
            if (force) toast('Не удалось получить погоду', 'error', 2800);
        });
}

/* ---------- Датчики системы, батарея, яркость ---------- */
function updateSysGadget() {
    let cpu = state.sysLoad.cpu + (Math.random() * 10 - 5);
    const running = Object.keys(winState || {}).filter(function (k) { return winState[k].open; }).length;
    const target = 5 + running * 2.4 + (Math.random() * 4);
    cpu = cpu * 0.72 + target * 0.28;
    state.sysLoad.cpu = clamp(cpu, 1, 97);
    let mem = null;
    try { if (performance && performance.memory) mem = performance.memory; } catch (e) {}
    let ramPct, ramMb;
    if (mem && mem.jsHeapSizeLimit) {
        ramPct = clamp(Math.round(mem.usedJSHeapSize / mem.jsHeapSizeLimit * 100) + 9, 4, 96);
        ramMb = Math.round(mem.usedJSHeapSize / 1048576 + 420 + running * 38);
    } else {
        const prev = state.sysLoad.ram || 24;
        ramPct = clamp(prev + (Math.random() * 4 - 2) + running * 0.3, 15, 82);
        ramMb = Math.round(2600 + ramPct * 20);
    }
    state.sysLoad.ram = ramPct;
    if ($('gadgetCPUBody')) $('gadgetCPUBody').textContent = Math.round(state.sysLoad.cpu) + '%';
    if ($('cpuMeterFill')) $('cpuMeterFill').style.width = Math.round(state.sysLoad.cpu) + '%';
    if ($('gadgetRAMBody')) $('gadgetRAMBody').textContent = ramMb.toLocaleString('ru-RU') + ' МБ';
    if ($('ramMeterFill')) $('ramMeterFill').style.width = Math.round(ramPct) + '%';
}
function initBattery() {
    if (!navigator.getBattery) { if ($('batStat')) $('batStat').title = 'Питание от сети'; return; }
    navigator.getBattery().then(function (b) {
        function upd() {
            const el = $('batStat');
            if (!el) return;
            const pct = Math.round(b.level * 100);
            el.textContent = b.charging ? '⚡' : (pct > 60 ? '🔋' : pct > 20 ? '🪫' : '🪫');
            el.title = 'Батарея: ' + pct + '%' + (b.charging ? ' (заряжается)' : '');
        }
        upd();
        b.addEventListener('levelchange', upd);
        b.addEventListener('chargingchange', upd);
    }).catch(function () {});
}
function setBrightness(val) {
    const v = clamp(Number(val) || 100, 50, 100);
    lsSet('kteos_brightness', v);
    let shade = $('brightnessShade');
    if (!shade) {
        shade = document.createElement('div');
        shade.id = 'brightnessShade';
        shade.style.cssText = 'position:fixed;inset:0;z-index:1500;pointer-events:none;background:#000;transition:opacity .2s ease;';
        document.body.appendChild(shade);
    }
    shade.style.opacity = String((100 - v) / 100 * 0.7);
    if ($('qpBrightness')) $('qpBrightness').value = v;
}
function initBrightness() {
    const v = clamp(Number(lsGet('kteos_brightness', '100')) || 100, 50, 100);
    setBrightness(v);
}

/* ---------- Центр управления ---------- */
function toggleQuickPanel(force) {
    const qp = $('quickPanel');
    if (!qp) return;
    const show = typeof force === 'boolean' ? force : !qp.classList.contains('op');
    closeAllPopups('quickPanel');
    if (show) {
        qp.classList.add('op');
        updateClocks();
        syncSoundUI();
        if ($('qpBrightness')) $('qpBrightness').value = clamp(Number(lsGet('kteos_brightness', '100')) || 100, 50, 100);
        updateNetworkUI();
    }
}
function setBrightnessFromUI(val) { setBrightness(val); }

/* ==========================================================================
   Менеджер окон
   ========================================================================== */
const winState = {};
const WIN_TO_APP = (function () {
    const m = {};
    Object.keys(APP_DEFS).forEach(function (k) { m[APP_DEFS[k].win] = k; });
    m.wnGame = 'game';
    m.wnProperties = 'properties';
    return m;
})();
let _winOpenedOnce = {};

function initWindows() {
    document.querySelectorAll('.wn').forEach(function (el) {
        winState[el.id] = { open: false, min: false, max: false, pinned: false, z: 80 };
        // Клик по окну поднимает его наверх.
        el.addEventListener('mousedown', function (e) {
            if (e.target.closest('.wn-b')) return;
            focusWindow(el.id);
        }, true);
    });
    const propsClose = document.querySelector('#wnProperties .wn-b.cl');
    if (propsClose) propsClose.setAttribute('onclick', 'event.stopPropagation();closeWin(\'wnProperties\')');
}
function ensureWinState(winId) {
    if (!winState[winId]) winState[winId] = { open: false, min: false, max: false, pinned: false, z: 80 };
    return winState[winId];
}
function ensureWindowInView(el) {
    const wa = $('workArea');
    if (!wa) return;
    const waW = wa.clientWidth || window.innerWidth;
    const waH = wa.clientHeight || (window.innerHeight - 74);
    const w = Math.min(el.offsetWidth || 600, waW - 12);
    const h = Math.min(el.offsetHeight || 420, waH - 12);
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    const curLeft = parseFloat(el.style.left);
    const curTop = parseFloat(el.style.top);
    let left = isFinite(curLeft) ? curLeft : (waW - w) / 2;
    let top = isFinite(curTop) ? curTop : 30;
    if (!isFinite(curLeft) && String(el.style.left || '').indexOf('%') >= 0) left = (waW - w) / 2;
    left = clamp(left, 6, Math.max(6, waW - w - 6));
    top = clamp(top, 0, Math.max(0, waH - 46));
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
}
function openApp(appId, opts) {
    const app = APP_DEFS[appId];
    if (!app) { toast('Приложение не найдено: ' + appId, 'error'); return; }
    closeAllPopups();
    const winId = app.win;
    const st = ensureWinState(winId);
    const el = $(winId);
    if (!el) return;
    if (st.min) { st.min = false; el.classList.add('op'); }
    if (!st.open) {
        st.open = true;
        st.min = false;
        el.classList.add('op');
        if (!_winOpenedOnce[winId]) {
            _winOpenedOnce[winId] = true;
            ensureWindowInView(el);
            onAppFirstOpen(appId, opts || {});
        }
    }
    focusWindow(winId);
    updateTaskbar();
    playTone(620, 0.055, 0.035);
    if (appId === 'explorer' && opts && opts.path) explorerOpenPath(opts.path);
    if (appId === 'settings' && opts && opts.tab) openSettingsTab(opts.tab);
    if (appId === 'browser' && opts && opts.url && typeof browserOpenUrlInNewTab === 'function') browserOpenUrlInNewTab(opts.url);
}
function onAppFirstOpen(appId, opts) {
    if (appId === 'explorer') { renderExplorer(state.explorer.path); }
    else if (appId === 'store') { renderStore(); updateDollarUI(); }
    else if (appId === 'notepad') { loadNotepadFromDisk(); }
    else if (appId === 'calc') { initCalc(); }
    else if (appId === 'calendar') { initCalendar(); }
    else if (appId === 'paint') { initPaint(); }
    else if (appId === 'terminal') { initTerminal(); }
    else if (appId === 'taskmgr') { renderTaskmgr(); }
    else if (appId === 'settings') { renderSettings('system'); }
    else if (appId === 'clicker') { updateClickerUI(); }
    else if (appId === 'browser') { if (typeof browserInit === 'function') browserInit(); }
}
function focusWindow(winId) {
    const st = winState[winId];
    if (!st || !st.open || st.min) return;
    state.zTop = Math.max(state.zTop + 1, 90);
    st.z = state.zTop;
    const el = $(winId);
    if (el) el.style.zIndex = String(st.z);
    document.querySelectorAll('.wn.focused').forEach(function (w) { if (w.id !== winId) w.classList.remove('focused'); });
    if (el) el.classList.add('focused');
    state.focusedWin = winId;
    updateTaskbar();
}
function blurWindow(winId) {
    if (state.focusedWin !== winId) return;
    let top = null, topZ = -1;
    Object.keys(winState).forEach(function (id) {
        const s = winState[id];
        if (s.open && !s.min && s.z > topZ) { topZ = s.z; top = id; }
    });
    if (top) focusWindow(top);
    else {
        state.focusedWin = null;
        document.querySelectorAll('.wn.focused').forEach(function (w) { w.classList.remove('focused'); });
        updateTaskbar();
    }
}
function windowDrag(e, winId) {
    if (e.button !== 0) return;
    if (e.target.closest && e.target.closest('.wn-b')) return;
    const el = $(winId);
    const st = ensureWinState(winId);
    if (!el || st.max) return;
    e.preventDefault();
    focusWindow(winId);
    const startX = e.clientX, startY = e.clientY;
    const startLeft = el.offsetLeft, startTop = el.offsetTop;
    const wa = $('workArea');
    const waW = wa ? wa.clientWidth : window.innerWidth;
    const waH = wa ? wa.clientHeight : window.innerHeight - 74;
    const frames = document.querySelectorAll('iframe');
    frames.forEach(function (f) { f.style.pointerEvents = 'none'; });
    document.body.style.cursor = 'grabbing';
    function move(ev) {
        const w = el.offsetWidth, h = el.offsetHeight;
        const maxLeft = Math.max(0, waW - 110);
        const maxTop = Math.max(0, waH - 44);
        const left = clamp(startLeft + ev.clientX - startX, Math.min(0, 60 - w), maxLeft);
        const top = clamp(startTop + ev.clientY - startY, 0, maxTop);
        el.style.left = Math.round(left) + 'px';
        el.style.top = Math.round(top) + 'px';
    }
    function up() {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        frames.forEach(function (f) { f.style.pointerEvents = ''; });
        document.body.style.cursor = '';
    }
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
}
function maxWin(winId) {
    const el = $(winId), st = ensureWinState(winId);
    if (!el) return;
    if (!st.open) return;
    st.max = !st.max;
    el.classList.toggle('max', st.max);
    const btn = el.querySelector('.wn-b.mx');
    if (btn) btn.title = st.max ? 'Восстановить окно' : 'Развернуть / свернуть';
    focusWindow(winId);
    if (winId === 'wnPaint' && typeof resizePaintCanvas === 'function') setTimeout(resizePaintCanvas, 80);
}
function minWin(winId) {
    const el = $(winId), st = ensureWinState(winId);
    if (!el || !st.open) return;
    st.min = true;
    el.classList.remove('op');
    blurWindow(winId);
    updateTaskbar();
}
function closeWin(winId) {
    if (winId === 'wnGame' && typeof closeGame === 'function') { closeGame(); return; }
    const el = $(winId), st = ensureWinState(winId);
    if (!el) return;
    st.open = false;
    st.min = false;
    el.classList.remove('op', 'focused');
    blurWindow(winId);
    updateTaskbar();
    playTone(360, 0.05, 0.028);
}
function pinWindow(winId) {
    const el = $(winId), st = ensureWinState(winId);
    if (!el) return;
    st.pinned = !st.pinned;
    el.classList.toggle('pinned', st.pinned);
    const btn = el.querySelector('.wn-b.pin');
    if (btn) btn.classList.toggle('pinned', st.pinned);
    toast(st.pinned ? 'Окно закреплено поверх остальных' : 'Закрепление снято', 'info', 1500);
}
function closeAllWindows() {
    Object.keys(winState).forEach(function (id) {
        const st = winState[id];
        if (st.open) {
            if (id === 'wnGame' && typeof closeGame === 'function') { closeGame(); return; }
            st.open = false; st.min = false;
            const el = $(id);
            if (el) el.classList.remove('op', 'focused');
        }
    });
    state.focusedWin = null;
    updateTaskbar();
}
function closeAllPopups(except) {
    const map = { startMenu: 'startMenu', quickPanel: 'quickPanel', searchOverlay: 'searchOverlay', browserMenu: 'browserMenu', storeModal: 'storeModal' };
    Object.keys(map).forEach(function (id) {
        if (id === except) return;
        const el = $(id);
        if (el) el.classList.remove('op');
    });
    document.querySelectorAll('.cm.sh').forEach(function (m) { m.classList.remove('sh'); });
    if (except !== 'ctx') { state.explorerCtx = null; }
    if (typeof closeBrowserMenu === 'function' && except !== 'browserMenu') closeBrowserMenu();
}

/* ==========================================================================
   Рабочий стол: иконки, перетаскивание, контекстное меню
   ========================================================================== */
const DEFAULT_SHORTCUTS = [
    { id: 'sc_browser', app: 'browser', title: 'KteBrowser', icon: '🌐', x: 16, y: 14 },
    { id: 'sc_explorer', app: 'explorer', title: 'Проводник', icon: '📁', x: 16, y: 110 },
    { id: 'sc_store', app: 'store', title: 'KteStore', icon: '🛒', x: 16, y: 206 },
    { id: 'sc_notepad', app: 'notepad', title: 'Блокнот', icon: '📝', x: 16, y: 302 },
    { id: 'sc_paint', app: 'paint', title: 'Paint', icon: '🎨', x: 16, y: 398 },
    { id: 'sc_terminal', app: 'terminal', title: 'Терминал', icon: '⬛', x: 16, y: 494 },
    { id: 'sc_settings', app: 'settings', title: 'Настройки', icon: '⚙️', x: 16, y: 590 },
    { id: 'sc_clicker', app: 'clicker', title: 'Dollar Clicker', icon: '💵', x: 16, y: 686 }
];
function loadShortcuts() {
    let list = lsJson('kteos_desktop', null);
    if (!Array.isArray(list) || !list.length) return deepCopy(DEFAULT_SHORTCUTS);
    // Нормализация старых форматов (массив id или объектов).
    const out = [];
    list.forEach(function (it, i) {
        if (typeof it === 'string' && APP_DEFS[it]) {
            const d = DEFAULT_SHORTCUTS.find(function (s) { return s.app === it; });
            out.push(Object.assign({}, d || { id: 'sc_' + it, app: it, title: APP_DEFS[it].title, icon: APP_DEFS[it].icon }, { x: 16, y: 14 + i * 96 }));
        } else if (it && typeof it === 'object') {
            if (it.app && APP_DEFS[it.app]) {
                out.push({
                    id: it.id || ('sc_' + it.app + '_' + i),
                    app: it.app,
                    title: it.title || APP_DEFS[it.app].title,
                    icon: it.icon || APP_DEFS[it.app].icon,
                    x: isFinite(Number(it.x)) ? Number(it.x) : 16,
                    y: isFinite(Number(it.y)) ? Number(it.y) : 14 + i * 96
                });
            }
        }
    });
    return out.length ? out : deepCopy(DEFAULT_SHORTCUTS);
}
let desktopShortcuts = loadShortcuts();
let _selectedShortcut = null;

function renderDesktopIcons() {
    const box = $('desktopIcons');
    if (!box) return;
    const wa = $('workArea');
    const maxX = Math.max(0, (wa ? wa.clientWidth : window.innerWidth) - 96);
    const maxY = Math.max(0, (wa ? wa.clientHeight : window.innerHeight - 74) - 92);
    box.innerHTML = desktopShortcuts.map(function (sc) {
        const x = clamp(Number(sc.x) || 0, 0, maxX);
        const y = clamp(Number(sc.y) || 0, 0, maxY);
        return '<div class="di' + (_selectedShortcut === sc.id ? ' selected' : '') + '" data-id="' + escapeHtml(sc.id) + '" style="left:' + x + 'px;top:' + y + 'px;" title="' + escapeHtml(sc.title) + '">' +
            '<div class="ic">' + escapeHtml(sc.icon || '📄') + '</div><div class="lb">' + escapeHtml(sc.title) + '</div></div>';
    }).join('');
}
function openShortcut(sc) {
    if (!sc) return;
    if (sc.app && APP_DEFS[sc.app]) { openApp(sc.app); return; }
    if (sc.path) { explorerOpenPath(sc.path); if (fsGetNode(sc.path)) { const parts = fsSplitPath(sc.path); if (parts.length) parts.pop(); state.explorer.path = 'C:\\' + parts.join('\\'); openApp('explorer'); renderExplorer(state.explorer.path); } }
}
function selectShortcut(id) {
    _selectedShortcut = id;
    document.querySelectorAll('.di').forEach(function (el) { el.classList.toggle('selected', el.getAttribute('data-id') === id); });
}
function initDesktopInteractions() {
    const box = $('desktopIcons');
    if (!box) return;
    box.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        const di = e.target.closest('.di');
        if (!di) return;
        e.preventDefault();
        const id = di.getAttribute('data-id');
        const sc = desktopShortcuts.find(function (s) { return s.id === id; });
        if (!sc) return;
        selectShortcut(id);
        const startX = e.clientX, startY = e.clientY;
        const origX = parseFloat(di.style.left) || 0, origY = parseFloat(di.style.top) || 0;
        let moved = false;
        const wa = $('workArea');
        const maxX = Math.max(0, (wa ? wa.clientWidth : window.innerWidth) - 96);
        const maxY = Math.max(0, (wa ? wa.clientHeight : window.innerHeight - 74) - 92);
        function move(ev) {
            const dx = ev.clientX - startX, dy = ev.clientY - startY;
            if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
            moved = true;
            di.classList.add('dragging');
            const nx = clamp(origX + dx, 0, maxX), ny = clamp(origY + dy, 0, maxY);
            di.style.left = Math.round(nx) + 'px';
            di.style.top = Math.round(ny) + 'px';
        }
        function up() {
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', up);
            if (moved) {
                di.classList.remove('dragging');
                sc.x = parseFloat(di.style.left) || 0;
                sc.y = parseFloat(di.style.top) || 0;
                lsJsonSet('kteos_desktop', desktopShortcuts);
            }
        }
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
    });
    box.addEventListener('dblclick', function (e) {
        const di = e.target.closest('.di');
        if (!di) return;
        const sc = desktopShortcuts.find(function (s) { return s.id === di.getAttribute('data-id'); });
        if (sc) openShortcut(sc);
    });
    const wa = $('workArea');
    wa.addEventListener('mousedown', function (e) {
        if (e.target === wa || e.target === box) {
            selectShortcut(null);
            closeAllPopups();
        }
    });
    wa.addEventListener('contextmenu', function (e) {
        if (e.target.closest('.wn') || e.target.closest('.gadget') || e.target.closest('.di')) return;
        e.preventDefault();
        selectShortcut(null);
        closeAllPopups('ctx');
        const menu = $('ctxMenuDesktop');
        showContextMenu(menu, e.clientX, e.clientY);
    });
}
function showContextMenu(menu, x, y) {
    if (!menu) return;
    menu.classList.add('sh');
    const mw = menu.offsetWidth || 225, mh = menu.offsetHeight || 280;
    menu.style.left = clamp(x, 4, window.innerWidth - mw - 6) + 'px';
    menu.style.top = clamp(y, 4, window.innerHeight - mh - 6) + 'px';
}
function handleDesktopAction(action) {
    closeAllPopups();
    if (action === 'newFile') {
        const folder = 'C:\\Users\\User\\Desktop';
        const name = window.prompt('Имя нового текстового файла:', 'Новый файл.txt');
        if (name === null) return;
        let n = String(name).trim(); if (!n) return;
        if (n.indexOf('.') < 0) n += '.txt';
        const parts = n.split('.');
        const ext = '.' + parts.pop();
        const base = parts.join('.') || 'Новый файл';
        const item = fsCreateIn(folder, base, 'text', '');
        if (!item) { toast('Не удалось создать файл (проверьте имя)', 'error'); return; }
        toast('Файл создан: ' + item.name, 'success');
        if (APP_DEFS.notepad && winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
    } else if (action === 'newFolder') {
        const folder = 'C:\\Users\\User\\Desktop';
        const name = window.prompt('Имя новой папки:', 'Новая папка');
        if (name === null) return;
        const item = fsCreateIn(folder, String(name).trim() || 'Новая папка', 'folder');
        if (!item) { toast('Не удалось создать папку', 'error'); return; }
        toast('Папка создана: ' + item.name, 'success');
        if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
    } else if (action === 'newShortcut') {
        const appId = window.prompt('Приложение для ярлыка:\n' + APP_ORDER.map(function (a) { return a + ' — ' + APP_DEFS[a].title; }).join('\n'), 'browser');
        if (appId === null) return;
        const key = String(appId).trim().toLowerCase();
        if (!APP_DEFS[key]) { toast('Неизвестное приложение: ' + appId, 'error'); return; }
        const title = window.prompt('Название ярлыка:', APP_DEFS[key].title);
        if (title === null) return;
        const wa = $('workArea');
        let x = 140, y = 24;
        for (let tries = 0; tries < 40; tries++) {
            const clash = desktopShortcuts.some(function (s) { return Math.abs(s.x - x) < 60 && Math.abs(s.y - y) < 60; });
            if (!clash) break;
            x += 100; if (x > (wa.clientWidth || 1200) - 120) { x = 140; y += 96; }
        }
        desktopShortcuts.push({ id: uid('sc'), app: key, title: String(title).trim() || APP_DEFS[key].title, icon: APP_DEFS[key].icon, x: x, y: y });
        lsJsonSet('kteos_desktop', desktopShortcuts);
        renderDesktopIcons();
        toast('Ярлык создан', 'success');
    } else if (action === 'openBrowser') {
        openApp('browser');
    } else if (action === 'changeBg') {
        cycleWallpaper();
    } else if (action === 'refresh') {
        renderDesktopIcons(); updateTaskbar(); updateClocks(); updateSysGadget();
        if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
        if (winState.wnStore && winState.wnStore.open) renderStore();
        toast('Рабочий стол обновлён', 'info', 1400);
    } else if (action === 'closeAll') {
        closeAllWindows();
    }
}

/* ==========================================================================
   Панель задач
   ========================================================================== */
function taskbarButtonHtml(appId) {
    const app = APP_DEFS[appId];
    if (!app) return '';
    const st = winState[app.win] || {};
    const cls = 'ti' + (st.open ? ' running' : '') + (state.focusedWin === app.win && !st.min ? ' active' : '');
    return '<button class="' + cls + '" data-app="' + appId + '" title="' + escapeHtml(app.title) + '">' + app.icon + '</button>';
}
function updateTaskbar() {
    const box = $('tbApps');
    if (!box) return;
    let html = TASKBAR_PINNED.map(taskbarButtonHtml).join('');
    // Окна, не закреплённые в панели задач (календарь, диспетчер, кликер, игры).
    Object.keys(winState).forEach(function (winId) {
        const st = winState[winId];
        if (!st.open) return;
        const appId = WIN_TO_APP[winId];
        if (appId === 'game') {
            const cls = 'ti running' + (state.focusedWin === winId && !st.min ? ' active' : '');
            html += '<button class="' + cls + '" data-win="' + winId + '" title="Игра">🎮</button>';
            return;
        }
        if (!appId || !APP_DEFS[appId] || TASKBAR_PINNED.indexOf(appId) >= 0) return;
        const app = APP_DEFS[appId];
        const cls = 'ti running' + (state.focusedWin === winId && !st.min ? ' active' : '');
        html += '<button class="' + cls + '" data-app="' + appId + '" title="' + escapeHtml(app.title) + '">' + app.icon + '</button>';
    });
    box.innerHTML = html;
    if (state.focusedWin) {
        const st = winState[state.focusedWin];
        if (!st || !st.open || st.min) state.focusedWin = state.focusedWin;
    }
}
function handleTaskbarAppClick(appId, winId) {
    if (appId && APP_DEFS[appId]) {
        const st = ensureWinState(APP_DEFS[appId].win);
        if (!st.open || st.min) { openApp(appId); return; }
        if (state.focusedWin === APP_DEFS[appId].win) { minWin(APP_DEFS[appId].win); return; }
        focusWindow(APP_DEFS[appId].win);
        return;
    }
    if (winId) {
        const st = ensureWinState(winId);
        const el = $(winId);
        if (!el) return;
        if (!st.open) {
            st.open = true; el.classList.add('op'); ensureWindowInView(el); focusWindow(winId); updateTaskbar();
        } else if (st.min) {
            st.min = false; el.classList.add('op'); focusWindow(winId); updateTaskbar();
        } else if (state.focusedWin === winId) {
            minWin(winId);
        } else {
            focusWindow(winId); updateTaskbar();
        }
    }
}

/* ==========================================================================
   Меню «Пуск»
   ========================================================================== */
function toggleStartMenu(force) {
    const sm = $('startMenu');
    if (!sm) return;
    const show = typeof force === 'boolean' ? force : !sm.classList.contains('op');
    closeAllPopups('startMenu');
    if (show) {
        sm.classList.add('op');
        const user = lsGet('kteos_account', 'User') || 'User';
        if ($('menuUser')) $('menuUser').textContent = user;
        if ($('menuUserBottom')) $('menuUserBottom').textContent = user;
        if ($('startSearch')) $('startSearch').value = '';
        renderStartMenu();
        if (state.server.available) checkServer(true);
    }
}
function renderStartMenu() {
    const apps = $('startApps');
    const user = lsGet('kteos_account', 'User') || 'User';
    if ($('menuUser')) $('menuUser').textContent = user;
    if ($('menuUserBottom')) $('menuUserBottom').textContent = user;
    if (apps) {
        const list = state.safeMode ? ['explorer', 'terminal'] : PC_APPS;
        apps.innerHTML = list.map(function (id) {
            const a = APP_DEFS[id];
            return '<button class="sm-app" data-app="' + id + '" title="' + escapeHtml(a.desc) + '"><span class="sm-app-ic">' + a.icon + '</span><span class="sm-app-name">' + escapeHtml(a.title) + '</span></button>';
        }).join('');
    }
    const recent = $('startRecent');
    if (recent) {
        let hist = [];
        try { hist = (state.browser && state.browser.history) || lsJson('kteos_browser_history', []) || []; } catch (e) { hist = []; }
        const uniq = [];
        hist.forEach(function (h) { if (h && h.url && !uniq.some(function (u) { return u.url === h.url; })) uniq.push(h); });
        const top = uniq.slice(0, 4);
        if (!top.length) recent.innerHTML = '<div class="sm-empty">История браузера пуста — откройте KteBrowser и посетите любой сайт.</div>';
        else recent.innerHTML = top.map(function (h) {
            return '<button class="sm-recent-item" data-url="' + escapeHtml(h.url) + '"><span>🌐</span><span>' + escapeHtml(h.title || hostnameOf(h.url)) + '</span><small>' + escapeHtml(hostnameOf(h.url)) + '</small></button>';
        }).join('');
    }
    const res = $('startResults');
    if (res) { res.classList.remove('op'); res.innerHTML = ''; }
}
function renderStartResults(query) {
    const box = $('startResults');
    if (!box) return;
    const q = String(query || '').trim().toLowerCase();
    if (!q) { box.classList.remove('op'); box.innerHTML = ''; return; }
    const items = [];
    PC_APPS.forEach(function (id) {
        const a = APP_DEFS[id];
        if (a.title.toLowerCase().indexOf(q) >= 0 || a.desc.toLowerCase().indexOf(q) >= 0) {
            items.push({ type: 'app', value: id, icon: a.icon, title: a.title, sub: a.desc, badge: 'Приложение' });
        }
    });
    fsAllFiles('C:', []).forEach(function (f) {
        if (items.length < 16 && f.item.name.toLowerCase().indexOf(q) >= 0) {
            items.push({ type: 'file', value: f.path, icon: f.item.type === 'folder' ? '📁' : f.item.type === 'system' ? '⚙️' : '📄', title: f.item.name, sub: f.path, badge: 'Файл' });
        }
    });
    box.innerHTML = items.map(function (it) {
        return '<div class="sm-res-item search-res-item" data-type="' + it.type + '" data-value="' + escapeHtml(it.value) + '"><span class="sri-ico">' + it.icon + '</span><span class="sri-text"><span class="sri-title">' + escapeHtml(it.title) + '</span><span class="sri-sub">' + escapeHtml(it.sub) + '</span></span><span class="sri-badge">' + it.badge + '</span></div>';
    }).join('') + '<div class="sm-res-item search-res-item" data-type="web" data-value="' + escapeHtml(q) + '"><span class="sri-ico">🔎</span><span class="sri-text"><span class="sri-title">Искать в интернете: ' + escapeHtml(q) + '</span><span class="sri-sub">' + escapeHtml(getSearchEngine().name) + ' через KteBrowser</span></span><span class="sri-badge">Интернет</span></div>';
    box.classList.add('op');
}

/* ==========================================================================
   Глобальный поиск (Ctrl+F)
   ========================================================================== */
function showSearch(initial) {
    const ov = $('searchOverlay');
    if (!ov) return;
    closeAllPopups('searchOverlay');
    ov.classList.add('op');
    const inp = $('searchInput');
    if (inp) {
        inp.value = typeof initial === 'string' ? initial : '';
        setTimeout(function () { inp.focus(); if (inp.value) inp.select(); }, 30);
    }
    renderGlobalSearch(typeof initial === 'string' ? initial : '');
}
function hideSearch() {
    if ($('searchOverlay')) $('searchOverlay').classList.remove('op');
}
function globalSearchItems(query) {
    const q = String(query || '').trim().toLowerCase();
    const items = [];
    if (!q) {
        ['browser', 'explorer', 'store', 'notepad', 'paint', 'settings'].forEach(function (id) {
            const a = APP_DEFS[id];
            items.push({ type: 'app', value: id, icon: a.icon, title: a.title, sub: a.desc, badge: 'Приложение' });
        });
        return items;
    }
    PC_APPS.forEach(function (id) {
        const a = APP_DEFS[id];
        if (a.title.toLowerCase().indexOf(q) >= 0 || a.desc.toLowerCase().indexOf(q) >= 0) {
            items.push({ type: 'app', value: id, icon: a.icon, title: a.title, sub: a.desc, badge: 'Приложение' });
        }
    });
    let fileCount = 0;
    fsAllFiles('C:', []).forEach(function (f) {
        if (fileCount < 8 && f.item.name.toLowerCase().indexOf(q) >= 0) {
            fileCount++;
            items.push({ type: 'file', value: f.path, icon: f.item.type === 'folder' ? '📁' : f.item.type === 'system' ? '⚙️' : '📄', title: f.item.name, sub: f.path, badge: 'Файл' });
        }
    });
    let hist = [];
    try { hist = (state.browser && state.browser.history) || lsJson('kteos_browser_history', []) || []; } catch (e) {}
    let hCount = 0;
    hist.forEach(function (h) {
        if (hCount < 5 && h && h.url && ((h.title || '').toLowerCase().indexOf(q) >= 0 || h.url.toLowerCase().indexOf(q) >= 0)) {
            hCount++;
            items.push({ type: 'url', value: h.url, icon: '🌐', title: h.title || hostnameOf(h.url), sub: h.url, badge: 'История' });
        }
    });
    if (q.length >= 3 && 'погода'.indexOf(q) >= 0) {
        items.push({ type: 'weather', value: 'refresh', icon: '🌤', title: 'Погода: ' + getWeatherCity(), sub: 'Обновить прогноз и показать виджет', badge: 'Виджет' });
    }
    if (q.length >= 3 && ('обои'.indexOf(q) >= 0 || 'персонализация'.indexOf(q) >= 0 || 'оформление'.indexOf(q) >= 0)) {
        items.push({ type: 'settings-tab', value: 'personalization', icon: '🖼', title: 'Обои и оформление', sub: 'Настройки → Персонализация', badge: 'Настройки' });
    }
    if (q.length >= 3 && ('звук'.indexOf(q) >= 0 || 'громкость'.indexOf(q) >= 0)) {
        items.push({ type: 'settings-tab', value: 'sound', icon: '🔊', title: 'Звук системы', sub: 'Настройки → Звук', badge: 'Настройки' });
    }
    if (q.length >= 3 && ('резервная копия'.indexOf(q) >= 0 || 'бэкап'.indexOf(q) >= 0 || 'backup'.indexOf(q) >= 0)) {
        items.push({ type: 'settings-tab', value: 'backup', icon: '💾', title: 'Резервное копирование', sub: 'Настройки → Резервные копии', badge: 'Настройки' });
    }
    items.push({ type: 'web', value: q, icon: '🔎', title: 'Искать в интернете: ' + q, sub: getSearchEngine().name + ' через KteBrowser', badge: 'Интернет' });
    return items;
}
function renderGlobalSearch(query) {
    const box = $('searchResults');
    if (!box) return;
    const q = String(query || '').trim();
    const items = globalSearchItems(q);
    let html = '';
    if (!q) html += '<div class="search-group-title">Быстрый запуск</div>';
    html += items.map(function (it) {
        return '<div class="search-res-item" data-type="' + it.type + '" data-value="' + escapeHtml(it.value) + '"><span class="sri-ico">' + it.icon + '</span><span class="sri-text"><div class="sri-title">' + escapeHtml(it.title) + '</div><div class="sri-sub">' + escapeHtml(it.sub) + '</div></span><span class="sri-badge">' + it.badge + '</span></div>';
    }).join('');
    box.innerHTML = html;
}
function handleSearchActivate(el) {
    if (!el) return;
    const type = el.getAttribute('data-type');
    const value = el.getAttribute('data-value');
    hideSearch();
    if ($('startResults')) { $('startResults').classList.remove('op'); if ($('startSearch')) $('startSearch').value = ''; }
    toggleStartMenu(false);
    executeSearchAction(type, value);
}
function executeSearchAction(type, value) {
    if (type === 'app') { openApp(value); }
    else if (type === 'file') { openFsItemByPath(value); }
    else if (type === 'url') { openApp('browser'); if (typeof browserNavigateActive === 'function') browserNavigateActive(value); }
    else if (type === 'weather') { refreshWeather(true); }
    else if (type === 'settings-tab') { openApp('settings', { tab: value }); }
    else if (type === 'web') { openWebSearch(value); }
}
function openWebSearch(query) {
    const q = String(query || '').trim();
    if (!q) return;
    openApp('browser');
    if (typeof browserSearch === 'function') browserSearch(q);
}
function openFsItemByPath(path) {
    const node = fsGetNode(path);
    if (!node) { toast('Объект не найден: ' + path, 'error'); return; }
    if (node.type === 'folder') { explorerOpenPath(path); openApp('explorer'); return; }
    if (node.type === 'text') { openNotepadPath(path); return; }
    if (node.name.toLowerCase() === 'bsod.exe' || /bsod/i.test(node.name)) { if (window.confirm('Запустить ' + node.name + '? Это вызовет синий экран смерти.')) blueScreen(); return; }
    openPropertiesWindow(node, path);
}

/* ==========================================================================
   Служебные окна и глобальные обработчики интерфейса
   ========================================================================== */
function openAuxWindow(winId) {
    const el = $(winId), st = ensureWinState(winId);
    if (!el) return;
    if (!st.open) {
        st.open = true; st.min = false;
        el.classList.add('op');
        if (!_winOpenedOnce[winId]) { _winOpenedOnce[winId] = true; ensureWindowInView(el); }
    }
    focusWindow(winId);
    updateTaskbar();
}
function openPropertiesWindow(node, path) {
    const box = $('propertiesContent');
    if (!box) return;
    let rows = '';
    if (node && Array.isArray(node.items)) {
        rows += propRow('Тип', 'Папка');
        rows += propRow('Объектов', node.items.length);
    } else if (node) {
        rows += propRow('Тип', fsTypeLabel(node));
        rows += propRow('Размер', formatSize(fsSize(node)));
    }
    rows += propRow('Путь', path || '—');
    if (node && node.date) rows += propRow('Изменён', formatDateTime(node.date));
    if (node && node.type !== 'folder') rows += propRow('Содержимое', String(node.content || '').slice(0, 240) || '—');
    box.innerHTML = '<div class="prop-head"><div class="prop-icon">' + escapeHtml(node ? (node.type === 'folder' ? '📁' : node.type === 'system' ? '⚙️' : node.type === 'image' ? '🖼' : '📄') : 'ℹ️') + '</div><div class="prop-name">' + escapeHtml(node ? node.name : 'Свойства') + '</div></div>' + rows;
    openAuxWindow('wnProperties');
}
function propRow(k, v) {
    return '<div class="prop-row"><div class="prop-key">' + escapeHtml(k) + '</div><div class="prop-val">' + escapeHtml(v) + '</div></div>';
}

function initTaskbarAndSearch() {
    const tbApps = $('tbApps');
    if (tbApps) tbApps.addEventListener('click', function (e) {
        const btn = e.target.closest('.ti');
        if (!btn) return;
        handleTaskbarAppClick(btn.getAttribute('data-app'), btn.getAttribute('data-win'));
    });
    if ($('btnStart')) $('btnStart').addEventListener('click', function (e) { e.stopPropagation(); toggleStartMenu(); });
    if ($('btnSearch')) $('btnSearch').addEventListener('click', function (e) { e.stopPropagation(); showSearch(''); });
    if ($('netStat')) $('netStat').addEventListener('click', function () { openSettingsTab('internet'); });
    if ($('btnStart')) {
        $('btnStart').addEventListener('contextmenu', function (e) {
            e.preventDefault();
            const menu = $('ctxMenuDesktop');
            if (menu) { closeAllPopups('ctx'); showContextMenu(menu, 30, window.innerHeight - 320); }
        });
    }

    const apps = $('startApps');
    if (apps) apps.addEventListener('click', function (e) {
        const btn = e.target.closest('.sm-app');
        if (!btn) return;
        const appId = btn.getAttribute('data-app');
        toggleStartMenu(false);
        openApp(appId);
    });
    const recent = $('startRecent');
    if (recent) recent.addEventListener('click', function (e) {
        const btn = e.target.closest('.sm-recent-item');
        if (!btn) return;
        const url = btn.getAttribute('data-url');
        toggleStartMenu(false);
        openApp('browser');
        if (typeof browserNavigateActive === 'function') browserNavigateActive(url);
    });
    const startSearch = $('startSearch');
    if (startSearch) {
        startSearch.addEventListener('input', function () { renderStartResults(startSearch.value); });
        startSearch.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const first = document.querySelector('#startResults .search-res-item');
                if (first) handleSearchActivate(first);
            } else if (e.key === 'Escape') { toggleStartMenu(false); }
        });
    }
    const startResults = $('startResults');
    if (startResults) startResults.addEventListener('click', function (e) {
        const it = e.target.closest('.search-res-item');
        if (it) handleSearchActivate(it);
    });

    const searchInput = $('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function () { renderGlobalSearch(searchInput.value); });
        searchInput.addEventListener('keydown', function (e) {
            const items = Array.prototype.slice.call(document.querySelectorAll('#searchResults .search-res-item'));
            let idx = items.findIndex(function (el) { return el.classList.contains('active'); });
            if (e.key === 'ArrowDown') {
                e.preventDefault(); idx = Math.min(items.length - 1, idx + 1);
                items.forEach(function (el, i) { el.classList.toggle('active', i === idx); });
                if (items[idx]) items[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault(); idx = Math.max(0, idx - 1);
                items.forEach(function (el, i) { el.classList.toggle('active', i === idx); });
                if (items[idx]) items[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (idx < 0) idx = 0;
                if (items[idx]) handleSearchActivate(items[idx]);
            } else if (e.key === 'Escape') { e.preventDefault(); hideSearch(); }
        });
    }
    const searchResults = $('searchResults');
    if (searchResults) searchResults.addEventListener('click', function (e) {
        const it = e.target.closest('.search-res-item');
        if (it) handleSearchActivate(it);
    });
    if ($('searchOverlay')) $('searchOverlay').addEventListener('mousedown', function (e) {
        if (e.target === $('searchOverlay')) hideSearch();
    });

    const ctxDesk = $('ctxMenuDesktop');
    if (ctxDesk) ctxDesk.addEventListener('click', function (e) {
        const it = e.target.closest('.cm-i');
        if (!it) return;
        handleDesktopAction(it.getAttribute('data-action'));
    });
    const ctxExp = $('ctxMenuExplorer');
    if (ctxExp) ctxExp.addEventListener('click', function (e) {
        const it = e.target.closest('.cm-i');
        if (!it) return;
        const action = it.getAttribute('data-action');
        if (typeof handleExplorerAction === 'function') handleExplorerAction(action);
    });

    // Клик вне всплывающих панелей закрывает их.
    document.addEventListener('mousedown', function (e) {
        const t = e.target;
        if (!t.closest) return;
        if (!t.closest('#startMenu') && !t.closest('#btnStart')) toggleStartMenu(false);
        if (!t.closest('#quickPanel') && !t.closest('#quickBtn')) toggleQuickPanel(false);
        if (!t.closest('#searchOverlay') && !t.closest('#btnSearch') && !t.closest('.tray-clock')) hideSearch();
        if (!t.closest('.browser-menu-wrap') && typeof closeBrowserMenu === 'function') closeBrowserMenu();
        if (!t.closest('.cm')) document.querySelectorAll('.cm.sh').forEach(function (m) { m.classList.remove('sh'); });
    }, true);
    document.addEventListener('contextmenu', function (e) {
        if (!e.target.closest) return;
        if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
        if (e.target.closest('.wn') || e.target.closest('.gadget') || e.target.closest('.di') || e.target.closest('#workArea')) return;
        e.preventDefault();
    });
    window.addEventListener('resize', debounce(function () {
        closeAllPopups();
        renderDesktopIcons();
        if (typeof resizePaintCanvas === 'function' && winState.wnPaint && winState.wnPaint.open) resizePaintCanvas();
        // Небольшие окна после изменения размера экрана возвращаем в видимую область.
        Object.keys(winState).forEach(function (id) {
            if (winState[id].open && !winState[id].max) { const el = $(id); if (el) ensureWindowInView(el); }
        });
    }, 180));
}

/* ==========================================================================
   KteBrowser — вкладки, история, закладки, прокси-режим
   ========================================================================== */
const BROWSER_HISTORY_KEY = 'kteos_browser_history';
const BROWSER_BOOKMARKS_KEY = 'kteos_browser_bookmarks';
const BROWSER_DIRECT_KEY = 'kteos_browser_direct';
const QUICK_LINKS = [
    { title: 'Wikipedia', sub: 'ru.wikipedia.org', icon: '📚', url: 'https://ru.wikipedia.org/', tile: 'rgba(124,108,255,.22)' },
    { title: 'DuckDuckGo', sub: 'Поиск без слежки', icon: '🦆', url: 'https://html.duckduckgo.com/html/', tile: 'rgba(255,184,77,.2)' },
    { title: 'Example', sub: 'example.com', icon: '🧪', url: 'https://example.com/', tile: 'rgba(76,201,240,.2)' },
    { title: 'GitHub', sub: 'github.com', icon: '🐙', url: 'https://github.com/', tile: 'rgba(61,220,151,.18)' }
];
function browserEnsureState() {
    if (state.browser) return state.browser;
    state.browser = {
        tabs: [], activeId: null, nextId: 1,
        bookmarks: lsJson(BROWSER_BOOKMARKS_KEY, []),
        history: lsJson(BROWSER_HISTORY_KEY, []),
        direct: lsGet(BROWSER_DIRECT_KEY, '0') === '1',
        progressTimer: null, messageBound: false, initialized: false
    };
    if (!Array.isArray(state.browser.bookmarks)) state.browser.bookmarks = [];
    if (!Array.isArray(state.browser.history)) state.browser.history = [];
    return state.browser;
}
function browserCanProxy() { return !!(state.server.available && state.server.proxyOrigin); }
function browserUseProxy() { const b = browserEnsureState(); return browserCanProxy() && !b.direct; }
function browserGetActiveTab() {
    const b = browserEnsureState();
    return b.tabs.find(function (t) { return t.id === b.activeId; }) || null;
}
function browserFindTabByWindow(win) {
    if (!win) return null;
    const b = browserEnsureState();
    return b.tabs.find(function (t) { return t.iframe && t.iframe.contentWindow === win; }) || null;
}
function browserProxyUrl(url, proxyOrigin) {
    try {
        const a = new URL(url);
        if (a.protocol !== 'http:' && a.protocol !== 'https:') return url;
        return proxyOrigin + '/p/' + a.protocol.replace(':', '') + '/' + a.host + a.pathname + a.search + a.hash;
    } catch (e) { return url; }
}
const SEARCH_ENGINES = {
    ddg: { name: 'DuckDuckGo', url: 'https://html.duckduckgo.com/html/?q=' },
    ddglite: { name: 'DuckDuckGo Lite', url: 'https://lite.duckduckgo.com/lite/?q=' },
    bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
    google: { name: 'Google', url: 'https://www.google.com/search?q=' },
    yandex: { name: 'Яндекс', url: 'https://yandex.ru/search/?text=' }
};
function getSearchEngineId() {
    const id = lsGet('kteos_search_engine', 'ddg');
    return SEARCH_ENGINES[id] ? id : 'ddg';
}
function getSearchEngine() { return SEARCH_ENGINES[getSearchEngineId()]; }
function browserSearchUrl(query) {
    return getSearchEngine().url + encodeURIComponent(String(query || '').trim());
}
function normalizeBrowserInput(text) {
    let s = String(text || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) {
        try { return new URL(s).href; } catch (e) { return browserSearchUrl(s); }
    }
    if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/.*)?$/i.test(s) || (/^[^\s]+\.[a-zA-Zа-яА-Я]{2,}(:\d+)?([\/?#].*)?$/.test(s) && !/\s/.test(s) && !/^[^@]+@[^@]+\.[^@]+$/.test(s))) {
        try { return new URL('https://' + s).href; } catch (e) { return browserSearchUrl(s); }
    }
    return browserSearchUrl(s);
}
function browserRecordHistory(url, title) {
    if (!url || !/^https?:/i.test(url)) return;
    const b = browserEnsureState();
    const cleanTitle = String(title || hostnameOf(url)).trim().slice(0, 180) || hostnameOf(url);
    b.history = b.history.filter(function (h) { return h && h.url !== url; });
    b.history.unshift({ url: url, title: cleanTitle, ts: Date.now() });
    if (b.history.length > 100) b.history.length = 100;
    lsJsonSet(BROWSER_HISTORY_KEY, b.history);
    const sm = $('startMenu');
    if (sm && sm.classList.contains('op')) renderStartMenu();
}
function browserInit() {
    const b = browserEnsureState();
    if (!b.messageBound) {
        window.addEventListener('message', browserOnMessage);
        b.messageBound = true;
    }
    if (!b.tabs.length) browserNewTab(null, true);
    b.initialized = true;
    b._statusSig = browserStatusSignature();
    browserUpdateModeUI();
    browserRenderBookmarks();
    browserRenderTabs();
    browserUpdateChrome();
}
function browserNewTab(url, activate) {
    const b = browserEnsureState();
    const view = document.createElement('div');
    view.className = 'browser-tab-view';
    view.setAttribute('data-tab-id', '');
    const tab = {
        id: 'tab' + (b.nextId++), title: 'Новая вкладка', url: '', input: '',
        history: [], hIndex: -1, view: view, iframe: null, loading: false, hasError: false, loadedViaProxy: false
    };
    view.setAttribute('data-tab-id', tab.id);
    const holder = $('browserView');
    if (holder) holder.appendChild(view);
    b.tabs.push(tab);
    if (url) {
        tab.history = [url]; tab.hIndex = 0; tab.url = url; tab.title = hostnameOf(url);
        browserLoadTabUrl(tab, url);
    } else {
        browserShowStart(tab);
    }
    if (activate !== false) { b.activeId = tab.id; browserActivateTab(tab.id); }
    browserRenderTabs();
    browserUpdateChrome();
    browserFocusAddress();
    return tab;
}
function browserActivateTab(id) {
    const b = browserEnsureState();
    const tab = b.tabs.find(function (t) { return t.id === id; });
    if (!tab) return;
    b.activeId = id;
    b.tabs.forEach(function (t) { t.view.classList.toggle('active', t.id === id); });
    browserRenderTabs();
    browserUpdateChrome();
    browserRenderBookmarks();
}
function browserCloseTab(id) {
    const b = browserEnsureState();
    const idx = b.tabs.findIndex(function (t) { return t.id === id; });
    if (idx < 0) return;
    const tab = b.tabs[idx];
    if (tab.view && tab.view.parentNode) tab.view.parentNode.removeChild(tab.view);
    b.tabs.splice(idx, 1);
    if (!b.tabs.length) {
        browserNewTab(null, true);
        return;
    }
    if (b.activeId === id) {
        const next = b.tabs[Math.min(idx, b.tabs.length - 1)];
        browserActivateTab(next.id);
    } else {
        browserRenderTabs();
    }
}
function browserRenderTabs() {
    const b = browserEnsureState();
    const box = $('browserTabs');
    if (!box) return;
    let html = b.tabs.map(function (t) {
        const active = t.id === b.activeId;
        const ico = t.loading ? '⏳' : (t.url ? (t.hasError ? '⚠️' : (t.url.indexOf('https:') === 0 ? '🔒' : '🌐')) : '🏠');
        return '<div class="btab' + (active ? ' active' : '') + '" data-id="' + t.id + '" title="' + escapeHtml(t.title || 'Новая вкладка') + '">' +
            '<span class="btab-ico">' + ico + '</span><span class="btab-title">' + escapeHtml(t.title || 'Новая вкладка') + '</span>' +
            '<button class="btab-close" data-close="' + t.id + '" title="Закрыть вкладку">×</button></div>';
    }).join('');
    html += '<button class="btab-add" data-add="1" title="Новая вкладка (Ctrl+T)">＋</button>';
    box.innerHTML = html;
    const activeEl = box.querySelector('.btab.active');
    if (activeEl && activeEl.scrollIntoView) { try { activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
}
function browserUpdateModeUI() {
    const b = browserEnsureState();
    const proxy = browserUseProxy();
    const badge = $('browserModeBadge');
    if (badge) {
        if (proxy) { badge.textContent = '🛰 Прокси'; badge.className = 'mode-badge'; badge.title = 'Трафик идёт через локальный прокси ' + state.server.proxyOrigin; }
        else if (b.direct) { badge.textContent = 'Прямой режим'; badge.className = 'mode-badge warn'; badge.title = 'Прямые запросы к сайтам без прокси'; }
        else { badge.textContent = 'Прямой · сервер не найден'; badge.className = 'mode-badge warn'; badge.title = 'Запустите KteOs.exe, чтобы включить прокси'; }
    }
    const info = $('browserModeInfo');
    if (info) {
        if (proxy) info.textContent = 'Прокси: ' + state.server.proxyOrigin.replace(/^https?:\/\//, '');
        else if (b.direct) info.textContent = 'Прямой режим · без прокси';
        else info.textContent = 'Сервер не запущен · прямой режим';
    }
    const tog = $('browserProxyToggle');
    if (tog) tog.textContent = b.direct ? '🛰️ Включить прокси-режим' : '↗ Прямой режим (без прокси)';
    const menu = $('wnBrowser') ? $('wnBrowser').querySelector('.browser-toolbar') : null;
    if (menu) menu.classList.toggle('direct-mode', !proxy);
}
function browserUpdateChrome() {
    const b = browserEnsureState();
    const tab = browserGetActiveTab();
    const addr = $('browserAddress');
    if (addr) {
        const val = tab ? (tab.url || '') : '';
        addr.value = val;
        addr.placeholder = 'Введите адрес сайта или поисковый запрос…';
    }
    const back = $('browserBack'), fwd = $('browserForward');
    if (back) back.disabled = !tab || tab.hIndex <= 0;
    if (fwd) fwd.disabled = !tab || tab.hIndex < 0 || tab.hIndex >= tab.history.length - 1;
    const lock = $('browserLock');
    if (lock) {
        lock.textContent = !tab || !tab.url ? '🔎' : (tab.url.indexOf('https:') === 0 ? '🔒' : '⚠️');
        lock.title = !tab || !tab.url ? 'Поиск или адрес' : (tab.url.indexOf('https:') === 0 ? 'HTTPS-соединение' : 'HTTP-соединение');
    }
    browserUpdateStar();
    browserUpdateModeUI();
}
function browserUpdateStar() {
    const b = browserEnsureState();
    const tab = browserGetActiveTab();
    const star = $('browserStar');
    if (!star) return;
    const on = !!(tab && tab.url && b.bookmarks.some(function (bm) { return bm.url === tab.url; }));
    star.classList.toggle('on', on);
    star.textContent = on ? '★' : '☆';
    star.title = on ? 'Удалить из закладок' : 'Добавить в закладки';
}
function browserFocusAddress() {
    const addr = $('browserAddress');
    if (!addr) return;
    setTimeout(function () { try { addr.focus(); addr.select(); } catch (e) {} }, 40);
}
function browserSetStatus(text) { if ($('browserStatus')) $('browserStatus').textContent = text || 'Готово'; }
function browserProgressStart() {
    const b = browserEnsureState();
    const bar = $('browserProgressBar');
    if (!bar) return;
    if (b.progressTimer) { clearInterval(b.progressTimer); b.progressTimer = null; }
    let p = 9;
    bar.style.opacity = '1';
    bar.style.width = p + '%';
    b.progressTimer = setInterval(function () {
        p = Math.min(89, p + Math.max(0.6, (90 - p) * 0.055));
        bar.style.width = p.toFixed(1) + '%';
    }, 170);
}
function browserProgressDone(isError) {
    const b = browserEnsureState();
    const bar = $('browserProgressBar');
    if (!bar) return;
    if (b.progressTimer) { clearInterval(b.progressTimer); b.progressTimer = null; }
    bar.style.width = '100%';
    if (isError) bar.style.background = 'linear-gradient(90deg, #ff4d67, #ffb84d)';
    else bar.style.background = 'linear-gradient(90deg, var(--accent), var(--accent-2))';
    setTimeout(function () {
        bar.style.opacity = '0';
        setTimeout(function () { bar.style.width = '0%'; }, 320);
    }, 260);
}
function browserLoadTabUrl(tab, url) {
    if (!tab || !url) return;
    let iframe = tab.iframe;
    if (!iframe) {
        tab.view.innerHTML = '';
        iframe = document.createElement('iframe');
        iframe.className = 'browser-frame';
        iframe.setAttribute('title', 'KteBrowser');
        iframe.setAttribute('allow', 'clipboard-read; clipboard-write; fullscreen; autoplay; encrypted-media');
        iframe.setAttribute('allowfullscreen', 'true');
        tab.view.appendChild(iframe);
        tab.iframe = iframe;
        iframe.addEventListener('load', function () {
            // Для прямого режима и как резерв, если bridge не прислал ready.
            if (tab.url === '') return;
            setTimeout(function () {
                if (tab.loading) {
                    tab.loading = false;
                    tab.view.classList.remove('loading');
                    if (browserGetActiveTab() === tab) {
                        browserProgressDone(tab.hasError);
                        browserSetStatus(tab.hasError ? 'Не удалось загрузить страницу' : 'Загружено: ' + hostnameOf(tab.url));
                    }
                    browserRenderTabs();
                }
            }, 1800);
        });
    }
    tab.hasError = false;
    tab.loading = true;
    tab.loadedViaProxy = browserUseProxy();
    const target = tab.loadedViaProxy ? browserProxyUrl(url, state.server.proxyOrigin) : url;
    const b = browserEnsureState();
    if (browserGetActiveTab() === tab) {
        browserProgressStart();
        browserSetStatus('Загрузка ' + hostnameOf(url) + '…');
    }
    tab.view.classList.add('loading');
    browserRenderTabs();
    try { iframe.src = target; } catch (e) { tab.loading = false; tab.hasError = true; }
}
function browserNavigateTab(tab, rawUrl, opts) {
    if (!tab) return;
    const url = normalizeBrowserInput(rawUrl);
    if (!url) { browserShowStart(tab); return; }
    opts = opts || {};
    tab.url = url;
    tab.title = hostnameOf(url);
    tab.hasError = false;
    if (opts.replace && tab.hIndex >= 0) {
        tab.history[tab.hIndex] = url;
    } else {
        if (tab.hIndex < tab.history.length - 1) tab.history = tab.history.slice(0, tab.hIndex + 1);
        tab.history.push(url);
        tab.hIndex = tab.history.length - 1;
    }
    browserLoadTabUrl(tab, url);
    browserRenderTabs();
    if (browserGetActiveTab() === tab) browserUpdateChrome();
}
function browserNavigateActive(rawUrl) {
    const b = browserEnsureState();
    let tab = browserGetActiveTab();
    if (!tab) tab = browserNewTab(null, true);
    browserNavigateTab(tab, rawUrl);
}
function browserSearchInTab(tab, query) {
    const q = String(query || '').trim();
    if (!q) return;
    const url = /^https?:\/\//i.test(q) ? q : browserSearchUrl(q);
    browserNavigateTab(tab || browserGetActiveTab(), url);
}
function browserSearch(query) { browserNavigateActive(normalizeBrowserInput(query)); }
function browserGo() {
    const addr = $('browserAddress');
    const raw = addr ? addr.value : '';
    if (!String(raw || '').trim()) { browserHome(); return; }
    browserNavigateActive(raw);
    if (addr && document.activeElement === addr) addr.blur();
}
function browserHome() {
    const b = browserEnsureState();
    let tab = browserGetActiveTab();
    if (!tab) tab = browserNewTab(null, true);
    browserShowStart(tab);
    browserRenderTabs();
    browserUpdateChrome();
    browserSetStatus('Новая вкладка');
}
function browserBack() {
    const tab = browserGetActiveTab();
    if (!tab || tab.hIndex <= 0) return;
    tab.hIndex--;
    tab.url = tab.history[tab.hIndex];
    tab.title = hostnameOf(tab.url);
    tab.hasError = false;
    browserLoadTabUrl(tab, tab.url);
    browserRenderTabs();
    browserUpdateChrome();
}
function browserForward() {
    const tab = browserGetActiveTab();
    if (!tab || tab.hIndex < 0 || tab.hIndex >= tab.history.length - 1) return;
    tab.hIndex++;
    tab.url = tab.history[tab.hIndex];
    tab.title = hostnameOf(tab.url);
    tab.hasError = false;
    browserLoadTabUrl(tab, tab.url);
    browserRenderTabs();
    browserUpdateChrome();
}
function browserReload() {
    const b = browserEnsureState();
    const tab = browserGetActiveTab();
    if (!tab) return;
    if (!tab.url) { browserShowStart(tab); browserUpdateChrome(); return; }
    // Если раньше страница была открыта в прямом режиме, а прокси уже доступен — перезагружаем через прокси.
    browserLoadTabUrl(tab, tab.url);
    browserUpdateChrome();
}
function browserNewTabWithFocus() {
    browserNewTab(null, true);
    browserFocusAddress();
}

/* ---------- Стартовая страница KteBrowser ---------- */
function browserStartHtml(tab) {
    const b = browserEnsureState();
    const proxy = browserUseProxy();
    let notice;
    if (proxy) {
        notice = '<div class="bs-notice"><div class="bs-notice-ic">🛰️</div><div><b>Прокси-режим активен.</b> Страницы открываются через локальный шлюз KteOs (' + escapeHtml(String(state.server.proxyOrigin).replace(/^https?:\/\//, '')) + '). Внешние сайты работают в изолированном окне и не имеют доступа к файлам KteOs.</div></div>';
    } else if (b.direct) {
        notice = '<div class="bs-notice warn"><div class="bs-notice-ic">↗</div><div><b>Прямой режим.</b> KteBrowser обращается к сайтам напрямую, без прокси. Некоторые сайты могут запрещать встраивание в iframe. Включите прокси-режим в меню ⋮ для максимальной совместимости.</div></div>';
    } else {
        notice = '<div class="bs-notice warn"><div class="bs-notice-ic">⚠️</div><div><b>Локальный сервер не обнаружен.</b> Интернет работает в прямом режиме. Чтобы включить прокси, погоду и полноценный доступ к сайтам, запустите <b>KteOs.exe</b> или <b>KteOs.bat</b>.</div></div>';
    }
    const recent = [];
    b.history.forEach(function (h) { if (h && h.url && !recent.some(function (r) { return r.url === h.url; })) recent.push(h); });
    const recentHtml = recent.slice(0, 6).map(function (h) {
        return '<button class="bs-recent-item" data-url="' + escapeHtml(h.url) + '" title="' + escapeHtml(h.url) + '"><span>🌐</span><span>' + escapeHtml(h.title || hostnameOf(h.url)) + '</span></button>';
    }).join('') || '<div class="bs-empty">Пока пусто — посетите первый сайт, и он появится здесь.</div>';
    const tiles = QUICK_LINKS.map(function (q) {
        return '<button class="bs-tile" data-url="' + escapeHtml(q.url) + '" title="' + escapeHtml(q.url) + '" style="--tile:' + q.tile + '">' +
            '<span class="bs-tile-ic">' + q.icon + '</span><span class="bs-tile-name">' + escapeHtml(q.title) + '</span><span class="bs-tile-sub">' + escapeHtml(q.sub) + '</span></button>';
    }).join('');
    return '<div class="browser-start" data-start-tab="' + tab.id + '">' +
        '<div class="bs-inner">' +
        '<div class="bs-hero"><div class="bs-brand"><div class="bs-logo">🌐</div><div><div class="bs-title">Kte<span>Browser</span></div><div class="bs-slogan">Быстрый и безопасный интернет в KteOs 12</div></div></div>' +
        '<div class="bs-clock"><div class="bs-time">00:00</div><div class="bs-date">—</div></div></div>' +
        '<form class="bs-search" data-start-form="1" autocomplete="off"><span>🔍</span><input type="text" class="bs-search-input" placeholder="Поиск в интернете или адрес сайта…" autocomplete="off" spellcheck="false"><button type="submit">Найти</button></form>' +
        '<div class="bs-section-title">Быстрые ссылки</div><div class="bs-tiles">' + tiles + '</div>' +
        notice +
        '<div class="bs-section-title">Недавние сайты</div><div class="bs-recent">' + recentHtml + '</div>' +
        '<div class="bs-foot"><span>KteBrowser 6.0 · KteOs 12 Web Edition</span><span>' + (proxy ? '🛰️ Локальный прокси-шлюз' : '↗ Прямое подключение') + '</span></div>' +
        '</div></div>';
}
function browserShowStart(tab) {
    if (!tab) return;
    tab.url = '';
    tab.title = 'Новая вкладка';
    tab.hasError = false;
    tab.loading = false;
    tab.loadedViaProxy = false;
    tab.iframe = null;
    tab.history = [];
    tab.hIndex = -1;
    tab.view.classList.remove('loading');
    tab.view.innerHTML = browserStartHtml(tab);
    const form = tab.view.querySelector('[data-start-form]');
    const input = tab.view.querySelector('.bs-search-input');
    if (form) form.addEventListener('submit', function (e) {
        e.preventDefault();
        const q = input ? input.value.trim() : '';
        if (q) browserSearchInTab(tab, q);
    });
    tab.view.querySelectorAll('[data-url]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const url = btn.getAttribute('data-url');
            if (url) browserNavigateTab(tab, url);
        });
    });
    browserApplyStartClock(tab.view);
}
function browserApplyStartClock(root) {
    const now = new Date();
    const scope = root || document;
    scope.querySelectorAll('.bs-time').forEach(function (el) { el.textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes()); });
    const dateStr = WEEKDAYS_FULL[now.getDay()].charAt(0).toUpperCase() + WEEKDAYS_FULL[now.getDay()].slice(1) + ', ' + now.getDate() + ' ' + now.toLocaleString('ru-RU', { month: 'long' });
    scope.querySelectorAll('.bs-date').forEach(function (el) { el.textContent = dateStr; });
}
function updateBrowserStartClock() {
    if (!state.browser || !state.browser.initialized) return;
    state.browser.tabs.forEach(function (t) { if (!t.url) browserApplyStartClock(t.view); });
}
function browserRefreshStartPages() {
    const b = browserEnsureState();
    b.tabs.forEach(function (t) { if (!t.url && t.view.querySelector('.browser-start')) browserShowStart(t); });
}

/* ---------- Сообщения от прокси-страниц ---------- */
function browserOnMessage(e) {
    const d = e.data;
    if (!d || typeof d !== 'object' || d.source !== 'kteos-web') return;
    const b = browserEnsureState();
    if (!state.server.proxyOrigin || e.origin !== state.server.proxyOrigin) return;
    const tab = browserFindTabByWindow(e.source);
    if (!tab) return;
    const active = browserGetActiveTab() === tab;
    if (d.type === 'ready') {
        let finalUrl = '';
        try { finalUrl = new URL(String(d.url || tab.url || '')).href; } catch (err) { finalUrl = tab.url; }
        if (!/^https?:/i.test(finalUrl)) { tab.loading = false; browserRenderTabs(); return; }
        if (tab.url && finalUrl !== tab.url) {
            // Редирект, отправка формы или pushState — синхронизируем историю вкладки.
            if (tab.hIndex >= 0 && tab.history[tab.hIndex] === tab.url) tab.history[tab.hIndex] = finalUrl;
            else { tab.history = tab.history.slice(0, tab.hIndex + 1); tab.history.push(finalUrl); tab.hIndex = tab.history.length - 1; }
        } else if (tab.hIndex < 0) {
            tab.history = [finalUrl]; tab.hIndex = 0;
        }
        tab.url = finalUrl;
        tab.title = (d.title && String(d.title).trim()) || hostnameOf(finalUrl);
        tab.loading = false;
        tab.hasError = false;
        tab.view.classList.remove('loading');
        browserRecordHistory(finalUrl, tab.title);
        browserRenderTabs();
        if (active) {
            browserProgressDone(false);
            browserSetStatus('Готово · ' + hostnameOf(finalUrl));
            browserUpdateChrome();
        }
    } else if (d.type === 'navigate') {
        if (/^https?:/i.test(String(d.url || ''))) browserNavigateTab(tab, d.url);
    } else if (d.type === 'newtab') {
        if (/^https?:/i.test(String(d.url || ''))) { browserNewTab(d.url, true); browserFocusAddress(); }
    } else if (d.type === 'external') {
        browserOpenExternalUrl(d.url);
    } else if (d.type === 'error') {
        tab.loading = false;
        tab.hasError = true;
        if (!tab.url && d.url) tab.url = d.url;
        tab.title = 'Не удалось открыть';
        tab.view.classList.remove('loading');
        browserRenderTabs();
        if (active) {
            browserProgressDone(true);
            browserSetStatus('Ошибка: ' + (d.message || 'сайт недоступен'));
            browserUpdateChrome();
        }
    } else if (d.type === 'home') {
        browserShowStart(tab);
        browserRenderTabs();
        if (active) { browserProgressDone(false); browserUpdateChrome(); browserSetStatus('Новая вкладка'); }
    }
}

/* ---------- Закладки, внешний браузер, меню ---------- */
function browserRenderBookmarks() {
    const b = browserEnsureState();
    const box = $('browserBookmarks');
    if (!box) return;
    if (!b.bookmarks.length) { box.classList.add('empty'); box.innerHTML = ''; return; }
    box.classList.remove('empty');
    box.innerHTML = b.bookmarks.map(function (bm, i) {
        return '<div class="bbook" data-url="' + escapeHtml(bm.url) + '" title="' + escapeHtml(bm.url) + '"><span>🌐</span><span class="bbook-title">' + escapeHtml(bm.title || hostnameOf(bm.url)) + '</span><button class="bbook-x" data-remove="' + i + '" title="Удалить закладку">×</button></div>';
    }).join('');
}
function toggleBookmark() {
    const b = browserEnsureState();
    const tab = browserGetActiveTab();
    if (!tab || !tab.url) { toast('Сначала откройте сайт', 'info', 1800); return; }
    const idx = b.bookmarks.findIndex(function (bm) { return bm.url === tab.url; });
    if (idx >= 0) {
        b.bookmarks.splice(idx, 1);
        toast('Закладка удалена', 'info', 1600);
    } else {
        b.bookmarks.unshift({ title: tab.title || hostnameOf(tab.url), url: tab.url });
        toast('Добавлено в закладки: ' + (tab.title || hostnameOf(tab.url)), 'success', 1800);
    }
    lsJsonSet(BROWSER_BOOKMARKS_KEY, b.bookmarks);
    browserRenderBookmarks();
    browserUpdateStar();
}
function browserOpenExternalUrl(url) {
    const u = String(url || '').trim();
    if (!u || !/^(https?:|mailto:|tel:)/i.test(u)) { toast('Некорректная ссылка', 'error'); return; }
    if (/^https?:/i.test(u) && state.server.available) {
        serverPost('/api/open', { url: u }, true).then(function () {
            toast('Открыто в системном браузере', 'success', 2200);
        }).catch(function () {
            try { window.open(u, '_blank', 'noopener'); } catch (e) {}
            toast('Не удалось вызвать системный браузер', 'error', 2400);
        });
    } else {
        try { window.open(u, '_blank', 'noopener'); toast('Открыто в системном браузере', 'info', 2200); }
        catch (e) { toast('Браузер заблокировал открытие окна', 'error'); }
    }
}
function browserOpenExternal() {
    const tab = browserGetActiveTab();
    if (!tab || !tab.url) { toast('Откройте сайт, чтобы перейти в системный браузер', 'info', 2000); return; }
    browserOpenExternalUrl(tab.url);
}
function toggleBrowserMenu(e) {
    if (e) e.stopPropagation();
    const m = $('browserMenu');
    if (m) m.classList.toggle('op');
}
function closeBrowserMenu() { if ($('browserMenu')) $('browserMenu').classList.remove('op'); }
function browserMenuAction(action) {
    closeBrowserMenu();
    const b = browserEnsureState();
    if (action === 'external') { browserOpenExternal(); }
    else if (action === 'home') { browserHome(); }
    else if (action === 'proxy') {
        const makeDirect = !b.direct;
        if (!makeDirect && !browserCanProxy()) {
            b.direct = false;
            lsSet(BROWSER_DIRECT_KEY, '0');
            browserUpdateModeUI();
            toast('Сервер не запущен — страницы будут открываться напрямую', 'warn', 2800);
            return;
        }
        b.direct = makeDirect;
        lsSet(BROWSER_DIRECT_KEY, b.direct ? '1' : '0');
        browserUpdateModeUI();
        if (b.direct) {
            toast('Прямой режим: запросы к сайтам идут без прокси', 'warn', 2600);
        } else {
            toast('Прокси-режим включён: ' + state.server.proxyOrigin.replace(/^https?:\/\//, ''), 'success', 2400);
        }
        // Перезагружаем активную вкладку в новом режиме.
        const tab = browserGetActiveTab();
        if (tab && tab.url) { browserLoadTabUrl(tab, tab.url); browserUpdateChrome(); }
        else if (tab) browserShowStart(tab);
    } else if (action === 'settings') {
        openSettingsTab('internet');
    } else if (action === 'clearHistory') {
        b.history = [];
        lsJsonSet(BROWSER_HISTORY_KEY, b.history);
        browserRefreshStartPages();
        renderStartMenu();
        toast('История браузера очищена', 'success', 1800);
    }
}
function browserStatusSignature() {
    return (state.server.available ? '1' : '0') + '|' + (state.server.proxyOrigin || '') + '|' + (state.browser && state.browser.direct ? '1' : '0');
}
function onServerStatusChanged() {
    if (!state.browser || !state.browser.initialized) return;
    const sig = browserStatusSignature();
    if (state.browser._statusSig === sig) { browserUpdateModeUI(); return; }
    state.browser._statusSig = sig;
    browserUpdateModeUI();
    const canProxy = browserCanProxy();
    const b = state.browser;
    // Автоматически переключаем вкладки между прямым режимом и прокси при изменении статуса сервера.
    b.tabs.forEach(function (tab) {
        if (!tab.url) { browserShowStart(tab); return; }
        if (!b.direct && canProxy && tab.iframe && !tab.loadedViaProxy) browserLoadTabUrl(tab, tab.url);
        else if (!canProxy && tab.loadedViaProxy && tab.iframe) browserLoadTabUrl(tab, tab.url);
    });
    browserUpdateChrome();
}
function onBrowserServerReady() { onServerStatusChanged(); }

function initBrowserEvents() {
    const tabs = $('browserTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
        const add = e.target.closest('[data-add]');
        if (add) { browserNewTabWithFocus(); return; }
        const close = e.target.closest('[data-close]');
        if (close) {
            e.stopPropagation();
            browserCloseTab(close.getAttribute('data-close'));
            return;
        }
        const tabEl = e.target.closest('.btab');
        if (tabEl) browserActivateTab(tabEl.getAttribute('data-id'));
    });
    tabs && tabs.addEventListener('dblclick', function (e) {
        if (e.target.closest('.btab')) return;
        browserNewTabWithFocus();
    });
    const addr = $('browserAddress');
    if (addr) addr.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const tab = browserGetActiveTab();
            addr.value = tab ? (tab.url || '') : '';
            addr.blur();
        }
    });
    const marks = $('browserBookmarks');
    if (marks) marks.addEventListener('click', function (e) {
        const rm = e.target.closest('.bbook-x');
        if (rm) {
            e.stopPropagation();
            const b = browserEnsureState();
            const idx = Number(rm.getAttribute('data-remove'));
            if (isFinite(idx) && b.bookmarks[idx]) {
                const removed = b.bookmarks.splice(idx, 1)[0];
                lsJsonSet(BROWSER_BOOKMARKS_KEY, b.bookmarks);
                browserRenderBookmarks();
                browserUpdateStar();
                toast('Закладка удалена: ' + (removed.title || hostnameOf(removed.url)), 'info', 1600);
            }
            return;
        }
        const bm = e.target.closest('.bbook');
        if (bm) browserNavigateActive(bm.getAttribute('data-url'));
    });
    const win = $('wnBrowser');
    if (win) win.addEventListener('keydown', function (e) {
        if (e.ctrlKey && !e.shiftKey && !e.altKey) {
            if (e.key.toLowerCase() === 't') { e.preventDefault(); browserNewTabWithFocus(); }
            else if (e.key.toLowerCase() === 'w') { e.preventDefault(); const t = browserGetActiveTab(); if (t) browserCloseTab(t.id); }
            else if (e.key.toLowerCase() === 'l') { e.preventDefault(); browserFocusAddress(); }
            else if (e.key.toLowerCase() === 'r') { e.preventDefault(); browserReload(); }
        }
    });
    const holder = $('browserView');
    if (holder) {
        // Клик по пустой области представления не должен уводить фокус из адресной строки.
        holder.addEventListener('mousedown', function (e) { if (e.target === holder) e.preventDefault(); });
    }
}

/* ==========================================================================
   Проводник
   ========================================================================== */
let explorerHistory = ['C:'];
let explorerHistoryIndex = 0;
function syncExplorerHistoryVars() {
    explorerHistory = state.explorer.history;
    explorerHistoryIndex = state.explorer.index;
}
function explorerPathJoin(base, name) {
    const b = fsNormalize(base);
    return (b === 'C:' ? 'C:' : b) + '\\' + name;
}
function explorerPathDisplay(path) {
    const n = fsNormalize(path);
    return n === 'C:' ? 'C:\\' : n;
}
function explorerPushPath(path) {
    const hist = state.explorer.history;
    if (state.explorer.index < hist.length - 1) hist.splice(state.explorer.index + 1);
    if (hist[hist.length - 1] !== path) hist.push(path);
    state.explorer.index = hist.length - 1;
    syncExplorerHistoryVars();
}
function explorerOpenPath(path) {
    let p = fsNormalize(path);
    const node = fsGetNode(p);
    if (node && node.type !== 'folder') { openFsItemByPath(p); return; }
    if (!node) p = 'C:';
    if (p !== state.explorer.path) {
        explorerPushPath(p);
        state.explorer.path = p;
        state.explorer.selected = null;
        renderExplorer(p);
    } else if (winState.wnExplorer && winState.wnExplorer.open) {
        renderExplorer(p);
    }
}
function explorerNav(dest) {
    const ex = state.explorer;
    if (dest === 'back') {
        if (ex.index <= 0) return;
        ex.index--; ex.path = ex.history[ex.index]; ex.selected = null; syncExplorerHistoryVars(); renderExplorer(ex.path); return;
    }
    if (dest === 'forward') {
        if (ex.index >= ex.history.length - 1) return;
        ex.index++; ex.path = ex.history[ex.index]; ex.selected = null; syncExplorerHistoryVars(); renderExplorer(ex.path); return;
    }
    if (dest === 'up') {
        const parts = fsSplitPath(ex.path);
        if (!parts.length) return;
        parts.pop();
        const p = parts.length ? 'C:\\' + parts.join('\\') : 'C:';
        explorerPushPath(p); ex.path = p; ex.selected = null; renderExplorer(p); return;
    }
    const p = fsNormalize(dest);
    if (!fsGetNode(p)) { toast('Папка не найдена: ' + dest, 'error'); return; }
    explorerPushPath(p);
    ex.path = p; ex.selected = null;
    renderExplorer(p);
}
function explorerGo() {
    const inp = $('explorerAddress');
    const raw = String(inp ? inp.value : '').trim();
    if (!raw) { renderExplorer(state.explorer.path); return; }
    let p;
    if (/^c:/i.test(raw) || raw.indexOf('\\') === 0) p = fsNormalize(raw);
    else p = explorerPathJoin(state.explorer.path, raw.replace(/\//g, '\\'));
    const node = fsGetNode(p);
    if (!node) { toast('Путь не найден: ' + raw, 'error', 2200); if (inp) inp.value = explorerPathDisplay(state.explorer.path); return; }
    if (node.type === 'folder') explorerNav(p);
    else openFsItemByPath(p);
}
function explorerItemIcon(it) {
    if (it.type === 'folder') return '📁';
    if (it.type === 'system') return '⚙️';
    if (it.type === 'image') return '🖼';
    if (it.type === 'shortcut') return '🔗';
    return '📄';
}
function renderExplorer(path) {
    const content = $('explorerContent');
    if (!content) return;
    let p = fsNormalize(path || state.explorer.path);
    let node = fsGetNode(p);
    if (!node || node.type !== 'folder') { p = 'C:'; node = fsGetNode('C:'); }
    state.explorer.path = p;
    if (state.explorer.selected && !(node.items || []).some(function (it) { return it.name === state.explorer.selected; })) state.explorer.selected = null;
    if ($('explorerAddress')) $('explorerAddress').value = explorerPathDisplay(p);
    const items = (node.items || []).slice().sort(function (a, b) {
        const af = a.type === 'folder' ? 0 : 1, bf = b.type === 'folder' ? 0 : 1;
        if (af !== bf) return af - bf;
        return a.name.localeCompare(b.name, 'ru');
    });
    if (!items.length) {
        content.innerHTML = '<div class="explorer-empty"><b>📂</b><span>Эта папка пуста</span></div>';
    } else {
        content.innerHTML = items.map(function (it) {
            const sel = state.explorer.selected === it.name ? ' selected' : '';
            const meta = it.type === 'folder' ? '<span>' + (it.items || []).length + ' эл.</span>' : '<span>' + (it.type === 'system' ? 'системный' : formatSize(fsSize(it))) + '</span>';
            return '<div class="explorer-item' + sel + '" data-name="' + escapeHtml(it.name) + '" title="' + escapeHtml(it.name) + '">' +
                '<div class="icon">' + explorerItemIcon(it) + '</div><div class="name">' + escapeHtml(it.name) + '</div>' +
                '<div class="ex-meta">' + meta + '<span>' + formatDateTime(it.date).split(',')[0] + '</span></div></div>';
        }).join('');
    }
    syncExplorerHistoryVars();
    if ($('explorerStatus')) $('explorerStatus').textContent = items.length + ' объектов' + (state.explorer.selected ? ' · выбрано: ' + state.explorer.selected : '');
    const wrap = $('explorerSysWrap');
    if (wrap) {
        const used = fsSize(fsData);
        wrap.textContent = 'Диск C: · занято ' + formatSize(used) + ' из 5,0 ГБ';
    }
    explorerMarkSidebar();
}
function explorerSelect(name) {
    state.explorer.selected = name || null;
    document.querySelectorAll('#explorerContent .explorer-item').forEach(function (el) {
        el.classList.toggle('selected', !!name && el.getAttribute('data-name') === name);
    });
    const content = $('explorerContent');
    const count = content ? content.querySelectorAll('.explorer-item').length : 0;
    if ($('explorerStatus')) $('explorerStatus').textContent = count + ' объектов' + (state.explorer.selected ? ' · выбрано: ' + state.explorer.selected : '');
}
function explorerContextMenu(e) {
    const itemEl = e.target.closest ? e.target.closest('.explorer-item') : null;
    e.preventDefault();
    if (!itemEl) { closeAllPopups(); return; }
    const name = itemEl.getAttribute('data-name');
    const item = (fsGetNode(state.explorer.path).items || []).find(function (it) { return it.name === name; });
    if (!item) return;
    explorerSelect(name);
    state.explorerCtx = { path: explorerPathJoin(state.explorer.path, name), name: name, type: item.type };
    closeAllPopups('ctx');
    showContextMenu($('ctxMenuExplorer'), e.clientX, e.clientY);
}
function handleExplorerAction(action) {
    const ctx = state.explorerCtx;
    closeAllPopups();
    if (!ctx) return;
    const ex = state.explorer;
    if (action === 'open') {
        openFsItemByPath(ctx.path);
    } else if (action === 'rename') {
        const cur = fsGetNode(ctx.path);
        if (!cur) { toast('Объект не найден', 'error'); renderExplorer(ex.path); return; }
        const name = window.prompt('Новое имя:', ctx.name);
        if (name === null) return;
        const res = fsRename(ctx.path, String(name).trim());
        if (!res.ok) { toast(res.error || 'Не удалось переименовать', 'error'); return; }
        if (ex.selected === ctx.name) ex.selected = res.node.name;
        renderExplorer(ex.path);
        toast('Переименовано: ' + res.node.name, 'success', 1800);
    } else if (action === 'copy') {
        const node = fsGetNode(ctx.path);
        if (!node) return;
        state.clipboard = { mode: 'copy', node: fsCopyNode(node), name: ctx.name };
        toast('Скопировано: ' + ctx.name, 'info', 1800);
    } else if (action === 'cut') {
        const node = fsGetNode(ctx.path);
        if (!node) return;
        state.clipboard = { mode: 'cut', node: fsCopyNode(node), path: ctx.path, name: ctx.name };
        toast('Вырезано: ' + ctx.name, 'info', 1800);
    } else if (action === 'paste') {
        if (!state.clipboard) { toast('Буфер обмена пуст', 'info', 1800); return; }
        const dest = fsGetNode(ex.path);
        if (!dest || dest.type !== 'folder') return;
        const cb = state.clipboard;
        if (cb.mode === 'cut') {
            const src = fsGetNode(cb.path);
            if (!src) { state.clipboard = null; toast('Исходный объект уже перемещён', 'warn'); return; }
            const srcParent = fsGetParent(cb.path);
            if (fsNormalize(cb.path) === fsNormalize(ctx.path)) { toast('Объект уже в этой папке', 'info'); return; }
            // Защита от перемещения папки внутрь самой себя.
            const destParts = fsSplitPath(ex.path).map(function (s) { return s.toLowerCase(); });
            const srcParts = fsSplitPath(cb.path).map(function (s) { return s.toLowerCase(); });
            if (destParts.length >= srcParts.length && srcParts.every(function (s, i) { return destParts[i] === s; })) {
                toast('Нельзя переместить папку внутрь себя', 'error'); return;
            }
            if (fsMove(cb.path, ex.path)) {
                state.clipboard = null;
                toast('Перемещено в ' + explorerPathDisplay(ex.path), 'success', 1800);
            } else toast('Не удалось переместить объект', 'error');
        } else {
            const copy = fsCopyNode(cb.node);
            copy.name = fsUniqueName(dest, copy.name);
            copy.date = Date.now();
            dest.items.push(copy);
            fsSave();
            toast('Вставлено: ' + copy.name, 'success', 1800);
        }
        renderExplorer(ex.path);
    } else if (action === 'delete') {
        if (!window.confirm('Удалить «' + ctx.name + '»? Восстановить объект будет нельзя.')) return;
        if (fsDelete(ctx.path)) {
            if (ex.selected === ctx.name) ex.selected = null;
            toast('Удалено: ' + ctx.name, 'success', 1800);
            renderExplorer(ex.path);
        } else toast('Не удалось удалить объект', 'error');
    } else if (action === 'properties') {
        const node = fsGetNode(ctx.path);
        if (node) openPropertiesWindow(node, ctx.path);
    }
}
function handleCA(type, folderPath, name, silent) {
    const base = fsNormalize(folderPath || state.explorer.path || 'C:');
    const folder = fsGetNode(base);
    if (!folder || folder.type !== 'folder') { toast('Папка недоступна', 'error'); return; }
    if (type === 'newFolder' || type === 'folder') {
        const input = window.prompt('Имя новой папки:', 'Новая папка');
        if (input === null) return;
        const item = fsCreateIn(base, String(input).trim() || 'Новая папка', 'folder');
        if (!item) { toast('Не удалось создать папку', 'error'); return; }
        if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
        if (!silent) toast('Папка создана: ' + item.name, 'success', 1800);
        playTone(700, 0.05);
    } else if (type === 'newFile' || type === 'file') {
        const input = window.prompt('Имя нового файла:', 'Новый файл.txt');
        if (input === null) return;
        let n = String(input).trim(); if (!n) return;
        if (/\.txt$/i.test(n)) n = n.slice(0, -4);
        const item = fsCreateIn(base, n, 'text', '');
        if (!item) { toast('Не удалось создать файл', 'error'); return; }
        if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
        if (!silent) toast('Файл создан: ' + item.name, 'success', 1800);
        playTone(700, 0.05);
    }
}
function initExplorerEvents() {
    const content = $('explorerContent');
    if (!content) return;
    content.addEventListener('click', function (e) {
        const item = e.target.closest('.explorer-item');
        if (item) explorerSelect(item.getAttribute('data-name'));
        else explorerSelect(null);
    });
    content.addEventListener('dblclick', function (e) {
        const item = e.target.closest('.explorer-item');
        if (!item) return;
        const name = item.getAttribute('data-name');
        const full = explorerPathJoin(state.explorer.path, name);
        const node = fsGetNode(full);
        if (!node) return;
        if (node.type === 'folder') explorerNav(full);
        else openFsItemByPath(full);
    });
    // Пометка активного пункта боковой панели.
    const sidebar = $('explorerSidebar');
    if (sidebar) {
        sidebar.addEventListener('click', function (e) {
            const btn = e.target.closest('.ex-link');
            if (btn) setTimeout(explorerMarkSidebar, 0);
        });
    }
}
function explorerMarkSidebar() {
    const links = document.querySelectorAll('#explorerSidebar .ex-link');
    const cur = fsNormalize(state.explorer.path).toLowerCase();
    links.forEach(function (btn) {
        const m = /explorerNav\('([^']+)'\)/.exec(btn.getAttribute('onclick') || '');
        const target = m ? fsNormalize(m[1].replace(/\\\\/g, '\\')) : '';
        btn.classList.toggle('active', target.toLowerCase() === cur);
    });
}

/* ==========================================================================
   KteStore, игры, обои и доллары
   ========================================================================== */
function getDollars() {
    const v = Number(lsGet('kteos_dollars', '0'));
    return isFinite(v) && v > 0 ? Math.floor(v) : 0;
}
function setDollars(n) {
    const v = Math.max(0, Math.floor(Number(n) || 0));
    lsSet('kteos_dollars', v);
    updateDollarUI();
    return v;
}
function addDollars(n) {
    return setDollars(getDollars() + (Number(n) || 0));
}
function getOwnedIds() {
    let list = lsJson('kteos_games', []);
    if (!Array.isArray(list)) list = [];
    return list.filter(function (x) { return typeof x === 'string'; });
}
function saveOwnedIds(list) { lsJsonSet('kteos_games', list); }
function isItemOwned(item) {
    if (!item) return false;
    if (!item.price) return true;
    return item.id === 'wp_aurora' || getOwnedIds().indexOf(item.id) >= 0;
}
function updateDollarUI() {
    const d = getDollars();
    if ($('dollarBalance')) $('dollarBalance').textContent = '💵 ' + d.toLocaleString('ru-RU') + ' $';
    if ($('dollarCount')) $('dollarCount').textContent = String(d);
    const btn = document.querySelector('.clicker-coin');
    if (btn) btn.title = 'Нажмите, чтобы заработать доллар (всего: ' + d + ' $)';
}
function updateClickerUI() { updateDollarUI(); }
function clickDollar() {
    const d = addDollars(1);
    updateClickerUI();
    playTone(760 + (d % 5) * 50, 0.06, 0.05);
    const body = document.querySelector('.clicker-body');
    if (body) {
        const coin = body.querySelector('.clicker-coin');
        if (coin) { coin.style.transform = 'scale(1.12)'; setTimeout(function () { coin.style.transform = ''; }, 90); }
        const fly = document.createElement('div');
        fly.textContent = '+1 $';
        fly.style.cssText = 'position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);color:#7dffb2;font-weight:700;font-size:15px;pointer-events:none;opacity:1;transition:transform .55s ease,opacity .55s ease;';
        body.style.position = 'relative';
        body.appendChild(fly);
        requestAnimationFrame(function () { fly.style.transform = 'translate(-50%,-95px)'; fly.style.opacity = '0'; });
        setTimeout(function () { if (fly.parentNode) fly.parentNode.removeChild(fly); }, 620);
    }
}
function findStoreItem(id) {
    const groups = ['games', 'elberros', 'apps', 'wallpapers'];
    for (let g = 0; g < groups.length; g++) {
        const found = (STORE_DATA[groups[g]] || []).find(function (it) { return it.id === id; });
        if (found) return { item: found, kind: groups[g] };
    }
    return null;
}
function renderStore() {
    const grid = $('storeGrid');
    if (!grid) return;
    const active = state.storeTab || lsGet('kteos_store_tab', 'games') || 'games';
    state.storeTab = ['games', 'elberros', 'apps', 'wallpapers'].indexOf(active) >= 0 ? active : 'games';
    document.querySelectorAll('.store-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === state.storeTab); });
    const items = STORE_DATA[state.storeTab] || [];
    const currentBg = lsGet('kteos_bg', 'wp_aurora');
    grid.innerHTML = items.map(function (it) {
        const owned = isItemOwned(it);
        let actionHtml = '';
        let extraClass = '';
        if (state.storeTab === 'games' || state.storeTab === 'elberros') {
            actionHtml = '<button class="btn" data-action="launch" data-id="' + it.id + '">▶ Играть</button>';
            extraClass = ' owned-card';
        } else if (state.storeTab === 'apps') {
            actionHtml = '<button class="btn" data-action="openapp" data-app="' + escapeHtml(it.app || '') + '" data-id="' + it.id + '">Открыть</button>';
        } else if (state.storeTab === 'wallpapers') {
            const preview = '<div style="width:100%;height:64px;border-radius:10px;background:' + it.css + ';border:1px solid rgba(255,255,255,.12);margin-bottom:2px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.2);"></div>';
            if (owned) {
                const isCur = currentBg === it.id && !lsGet('kteos_wallpaper_url', '');
                actionHtml = '<button class="btn' + (isCur ? ' owned' : '') + '" data-action="applywp" data-id="' + it.id + '">' + (isCur ? '✓ Активны' : 'Применить') + '</button>';
            } else {
                actionHtml = '<div class="buy-row"><span class="price">💵 ' + it.price + ' $</span><button class="btn" data-action="buywp" data-id="' + it.id + '">Купить</button></div>';
            }
            extraClass = owned ? ' owned-card' : '';
            return '<div class="store-item' + extraClass + '" data-id="' + it.id + '" data-kind="wallpapers">' + preview +
                '<div class="ttl">' + escapeHtml(it.title) + '</div><div class="sub">' + escapeHtml(it.desc) + '</div>' + actionHtml + '</div>';
        }
        return '<div class="store-item' + extraClass + '" data-id="' + it.id + '" data-kind="' + state.storeTab + '">' +
            (it.rating ? '<div class="rating">★ ' + it.rating.toFixed(1) + '</div>' : '') +
            '<div class="ic">' + it.icon + '</div><div class="ttl">' + escapeHtml(it.title) + '</div><div class="sub">' + escapeHtml(it.desc) + '</div>' + actionHtml + '</div>';
    }).join('');
    updateDollarUI();
}
function ensureStoreModal() {
    let modal = $('storeModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'storeModal';
    modal.className = 'store-modal';
    modal.innerHTML = '<div class="store-modal-content" id="storeModalContent"></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) {
        if (e.target === modal) { closeStoreModal(); return; }
        const btn = e.target.closest('[data-modal-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-modal-action');
        const id = btn.getAttribute('data-id');
        if (action === 'close') { closeStoreModal(); return; }
        handleStoreAction(action, id, btn.getAttribute('data-app'));
    });
    return modal;
}
function closeStoreModal() { const m = $('storeModal'); if (m) m.classList.remove('op'); }
function modalActionLabel(item, kind) {
    if (!item) return '';
    if (kind === 'games' || kind === 'elberros') return { action: 'launch', label: '▶ Играть' };
    if (kind === 'apps') return { action: 'openapp', label: 'Открыть' };
    if (kind === 'wallpapers') return isItemOwned(item) ? { action: 'applywp', label: 'Применить' } : { action: 'buywp', label: 'Купить за ' + item.price + ' $' };
    return { action: 'close', label: 'Закрыть' };
}
function openStoreModal(item, kind) {
    const found = findStoreItem(item.id) || { item: item, kind: kind };
    const act = modalActionLabel(found.item, found.kind);
    const modal = ensureStoreModal();
    const content = $('storeModalContent');
    if (!content) return;
    const extra = found.kind === 'wallpapers' ? '<div style="height:74px;border-radius:12px;margin-bottom:14px;background:' + found.item.css + ';border:1px solid rgba(255,255,255,.12);"></div>' : '';
    content.innerHTML = extra + '<div class="ic">' + found.item.icon + '</div><h3>' + escapeHtml(found.item.title) + '</h3>' +
        '<div class="desc">' + escapeHtml(found.item.desc) + '</div>' +
        (found.item.rating ? '<div class="rating-big">★ ' + Number(found.item.rating).toFixed(1) + ' из 5</div>' : '') +
        '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' +
        '<button data-modal-action="' + act.action + '" data-id="' + found.item.id + '" data-app="' + escapeHtml(found.item.app || '') + '">' + escapeHtml(act.label) + '</button>' +
        '<button data-modal-action="close" style="background:var(--panel-2);color:#e3e8ff;">Закрыть</button></div>';
    modal.classList.add('op');
}
function handleStoreAction(action, id, app) {
    if (action === 'openapp') {
        closeStoreModal();
        if (app && APP_DEFS[app]) openApp(app);
        return;
    }
    const found = findStoreItem(id);
    if (!found) { toast('Элемент не найден', 'error'); return; }
    const item = found.item;
    if (action === 'launch') {
        closeStoreModal();
        launchGame(item);
    } else if (action === 'applywp') {
        if (!isItemOwned(item)) { toast('Сначала купите эти обои', 'warn'); return; }
        applyWallpaper(item.id, '');
        closeStoreModal();
        toast('Обои применены: ' + item.title, 'success', 2000);
        renderStore();
    } else if (action === 'buywp') {
        const owned = getOwnedIds();
        if (owned.indexOf(item.id) >= 0) { applyWallpaper(item.id, ''); renderStore(); return; }
        const cost = Number(item.price) || 0;
        const dollars = getDollars();
        if (dollars < cost) {
            toast('Недостаточно долларов: нужно ' + cost + ' $, у вас ' + dollars + ' $. Заработайте в Dollar Clicker.', 'warn', 3600);
            playTone(220, 0.16, 0.06);
            return;
        }
        setDollars(dollars - cost);
        owned.push(item.id);
        saveOwnedIds(owned);
        applyWallpaper(item.id, '');
        renderStore();
        closeStoreModal();
        toast('Куплено и применено: ' + item.title + ' (−' + cost + ' $)', 'success', 2600);
        playTone(880, 0.09, 0.06);
        setTimeout(function () { playTone(1180, 0.12, 0.06); }, 95);
    }
}
function launchGame(item) {
    if (!item) return;
    if (item.path) {
        // Лёгкая проверка доступности файла через тот же сервер (не блокирует запуск).
    }
    const frame = $('gameFrame');
    const el = $('wnGame');
    if (!frame || !el) return;
    if ($('gameTitle')) $('gameTitle').textContent = item.title;
    frame.src = item.path;
    const st = ensureWinState('wnGame');
    const wasOpen = st.open;
    st.open = true; st.min = false;
    el.classList.add('op');
    if (!_winOpenedOnce.wnGame || !wasOpen) {
        _winOpenedOnce.wnGame = true;
        ensureWindowInView(el);
    }
    closeAllPopups();
    focusWindow('wnGame');
    updateTaskbar();
    playTone(540, 0.08, 0.05);
    setTimeout(function () { playTone(720, 0.1, 0.05); }, 90);
    toast('Запуск: ' + item.title, 'info', 1800);
}
function closeGame() {
    const frame = $('gameFrame');
    const el = $('wnGame');
    const st = ensureWinState('wnGame');
    st.open = false; st.min = false;
    if (el) el.classList.remove('op', 'focused');
    if (frame) frame.src = 'about:blank';
    blurWindow('wnGame');
    updateTaskbar();
}
function initStoreEvents() {
    const tabs = document.querySelector('.store-tabs');
    if (tabs) tabs.addEventListener('click', function (e) {
        const tab = e.target.closest('.store-tab');
        if (!tab) return;
        state.storeTab = tab.getAttribute('data-tab');
        lsSet('kteos_store_tab', state.storeTab);
        renderStore();
    });
    const grid = $('storeGrid');
    if (grid) grid.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-action]');
        if (btn) {
            e.stopPropagation();
            handleStoreAction(btn.getAttribute('data-action'), btn.getAttribute('data-id'), btn.getAttribute('data-app'));
            return;
        }
        const card = e.target.closest('.store-item');
        if (!card) return;
        const found = findStoreItem(card.getAttribute('data-id'));
        if (found) openStoreModal(found.item, found.kind);
    });
}
function onStoreTabClick(tabName) {
    state.storeTab = tabName;
    lsSet('kteos_store_tab', tabName);
    renderStore();
}

/* ---------- Обои и акцентный цвет ---------- */
function findWallpaper(id) { return STORE_DATA.wallpapers.find(function (w) { return w.id === id; }) || STORE_DATA.wallpapers[0]; }
function applyWallpaper(bgId, customUrl) {
    const wp = $('wallpaper');
    if (!wp) return;
    if (customUrl) {
        wp.style.background = 'linear-gradient(rgba(4,8,18,.35), rgba(4,8,18,.55)), url("' + String(customUrl).replace(/"/g, '%22') + '") center / cover no-repeat';
        lsSet('kteos_bg', 'custom');
        lsSet('kteos_wallpaper_url', customUrl);
        return;
    }
    const w = findWallpaper(bgId || 'wp_aurora');
    wp.style.background = w.css;
    if (w.accent) setAccent(w.accent);
    lsSet('kteos_bg', w.id);
    lsDel('kteos_wallpaper_url');
}
function initWallpaper() {
    const custom = lsGet('kteos_wallpaper_url', '');
    if (custom) { applyWallpaper('custom', custom); return; }
    const id = lsGet('kteos_bg', 'wp_aurora');
    applyWallpaper(findWallpaper(id).id, '');
}
function cycleWallpaper() {
    const owned = STORE_DATA.wallpapers.filter(function (w) { return isItemOwned(w); });
    if (owned.length <= 1) { toast('Доступны только стандартные обои. Купите новые в KteStore → Обои.', 'info', 3000); return; }
    const cur = lsGet('kteos_bg', 'wp_aurora');
    let idx = owned.findIndex(function (w) { return w.id === cur; });
    const next = owned[(idx + 1) % owned.length];
    applyWallpaper(next.id, '');
    toast('Обои: ' + next.title, 'info', 1600);
    if (winState.wnStore && winState.wnStore.open) renderStore();
}

/* ==========================================================================
   Блокнот
   ========================================================================== */
const notepadState = { path: null, dirty: false, bound: false, saveTimer: null };
function notepadFilename() {
    if (notepadState.path) { const parts = fsSplitPath(notepadState.path); return parts[parts.length - 1] || 'Без имени'; }
    return 'Без имени';
}
function updateNotepadStatus(text) {
    if ($('notepadFileName')) $('notepadFileName').textContent = notepadFilename();
    if ($('notepadStatus')) $('notepadStatus').textContent = text || (notepadState.path ? (notepadState.dirty ? 'Есть несохранённые изменения' : 'Сохранено · ' + notepadState.path) : 'Черновик сохраняется автоматически');
}
function loadNotepadFromDisk() {
    const ta = $('notepadText');
    if (!ta) return;
    if (!notepadState.bound) {
        notepadState.bound = true;
        ta.addEventListener('input', function () {
            notepadState.dirty = true;
            updateNotepadStatus('Черновик сохраняется…');
            clearTimeout(notepadState.saveTimer);
            notepadState.saveTimer = setTimeout(function () {
                lsSet('kteos_note', ta.value);
                lsSet('kteos_note_path', notepadState.path || '');
                updateNotepadStatus();
            }, 350);
        });
    }
    if (notepadState.path && fsGetNode(notepadState.path)) {
        const node = fsGetNode(notepadState.path);
        ta.value = String(node.content || '');
        notepadState.dirty = false;
        updateNotepadStatus('Открыто: ' + notepadState.path);
        return;
    }
    notepadState.path = null;
    const draft = lsGet('kteos_note', '');
    ta.value = draft;
    notepadState.dirty = false;
    updateNotepadStatus(draft ? 'Черновик восстановлен (не сохранён в файл)' : 'Черновик сохраняется автоматически');
    if (draft) {
        const p = lsGet('kteos_note_path', '');
        if (p && fsGetNode(p)) { notepadState.path = p; ta.value = String(fsGetNode(p).content || draft); updateNotepadStatus('Открыто: ' + p); }
    }
}
function openNotepadPath(path) {
    const node = fsGetNode(path);
    if (!node) { toast('Файл не найден: ' + path, 'error'); return; }
    if (node.type === 'folder') { explorerOpenPath(path); return; }
    openApp('notepad');
    const ta = $('notepadText');
    if (!ta) return;
    if (!notepadState.bound) loadNotepadFromDisk();
    if (node.type === 'system') {
        ta.value = String(node.content || '');
        notepadState.path = null;
        notepadState.dirty = false;
        updateNotepadStatus('Системный файл открыт только для чтения');
    } else {
        if (node.type === 'image') { toast('Изображения не поддерживаются в Блокноте', 'info', 2200); return; }
        ta.value = String(node.content || '');
        notepadState.path = fsNormalize(path);
        notepadState.dirty = false;
        lsSet('kteos_note', ta.value);
        lsSet('kteos_note_path', notepadState.path);
        updateNotepadStatus('Открыто: ' + notepadState.path);
    }
    setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60);
}
function newNotepadFile() {
    const ta = $('notepadText');
    if (!ta) return;
    if (ta.value.trim() && notepadState.dirty && !window.confirm('Создать новый файл? Несохранённые изменения будут потеряны.')) return;
    notepadState.path = null;
    notepadState.dirty = false;
    ta.value = '';
    lsDel('kteos_note'); lsDel('kteos_note_path');
    updateNotepadStatus('Новый файл · черновик сохраняется автоматически');
    ta.focus();
}
function saveCurrentFile() {
    const ta = $('notepadText');
    if (!ta) return;
    if (!notepadState.path) { saveNotepadAs(); return; }
    const node = fsGetNode(notepadState.path);
    if (!node) { saveNotepadAs(); return; }
    node.content = ta.value;
    node.date = Date.now();
    fsSave();
    notepadState.dirty = false;
    lsSet('kteos_note', ta.value);
    lsSet('kteos_note_path', notepadState.path);
    updateNotepadStatus('Сохранено: ' + notepadState.path);
    toast('Файл сохранён: ' + notepadFilename(), 'success', 1800);
    if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
    playTone(700, 0.05);
}
function saveNotepadAs() {
    const ta = $('notepadText');
    if (!ta) return;
    const current = notepadState.path || explorerPathJoin('C:\\Users\\User\\Documents', 'Заметка.txt');
    const input = window.prompt('Сохранить как (полный путь):', current);
    if (input === null) return;
    let p = fsNormalize(String(input).trim());
    if (p === 'C:') { toast('Укажите имя файла', 'error'); return; }
    const parts = fsSplitPath(p);
    const fileName = parts[parts.length - 1];
    if (!validItemName(fileName)) { toast('Недопустимое имя файла', 'error'); return; }
    const parentPath = parts.length > 1 ? 'C:\\' + parts.slice(0, -1).join('\\') : 'C:';
    const parent = fsGetNode(parentPath);
    if (!parent || parent.type !== 'folder') { toast('Папка не существует: ' + parentPath, 'error', 2600); return; }
    const existing = fsGetNode(p);
    if (existing) {
        if (existing.type === 'folder') { toast('Это папка, укажите имя файла', 'error'); return; }
        if (!window.confirm('Файл «' + fileName + '» уже существует. Перезаписать?')) return;
        existing.content = ta.value;
        existing.date = Date.now();
        existing.type = existing.type === 'system' ? 'system' : 'text';
    } else {
        let base = fileName, ext = '';
        if (/\.txt$/i.test(fileName)) { base = fileName.slice(0, -4); ext = ''; }
        const item = fsCreateIn(parentPath, base, 'text', ta.value);
        if (!item) { toast('Не удалось сохранить файл', 'error'); return; }
    }
    fsSave();
    notepadState.path = p;
    notepadState.dirty = false;
    lsSet('kteos_note', ta.value);
    lsSet('kteos_note_path', p);
    updateNotepadStatus('Сохранено: ' + p);
    toast('Файл сохранён: ' + p, 'success', 2000);
    if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
}
function downloadNotepad() {
    const ta = $('notepadText');
    if (!ta) return;
    try {
        const blob = new Blob([ta.value], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = notepadFilename().replace(/\.txt$/i, '') + '.txt';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        toast('Файл скачан: ' + a.download, 'success', 2000);
    } catch (e) { toast('Не удалось скачать файл', 'error'); }
}

/* ==========================================================================
   Калькулятор
   ========================================================================== */
const CALC_KEYS = [
    ['C', 'op'], ['⌫', 'op'], ['%', 'op'], ['÷', 'op'],
    ['7', 'num'], ['8', 'num'], ['9', 'num'], ['×', 'op'],
    ['4', 'num'], ['5', 'num'], ['6', 'num'], ['−', 'op'],
    ['1', 'num'], ['2', 'num'], ['3', 'num'], ['+', 'op'],
    ['±', 'op'], ['0', 'num'], ['.', 'num'], ['=', 'eq']
];
function calcEnsureState() {
    if (!state.calc) state.calc = { expr: '', display: '0', lastExpr: '', justEvaluated: false, error: false };
    return state.calc;
}
function initCalc() {
    const grid = $('calcGrid');
    if (grid && !grid.getAttribute('data-built')) {
        grid.setAttribute('data-built', '1');
        grid.innerHTML = CALC_KEYS.map(function (k) {
            return '<button class="' + k[1] + '" data-key="' + k[0] + '">' + k[0] + '</button>';
        }).join('');
        grid.addEventListener('click', function (e) {
            const btn = e.target.closest('button[data-key]');
            if (btn) { calcKey(btn.getAttribute('data-key')); playTone(520, 0.03, 0.025); }
        });
    }
    updateCalcDisplay();
}
function calcFormat(n) {
    if (!isFinite(n)) return 'Ошибка';
    if (Object.is(n, -0)) n = 0;
    if (Math.abs(n) >= 1e15 || (Math.abs(n) > 0 && Math.abs(n) < 1e-9)) return n.toExponential(8).replace(/\.?0+e/, 'e');
    const r = parseFloat(n.toPrecision(12));
    return String(r);
}
function calcSanitize(expr) {
    return String(expr || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.');
}
function calcPreview(expr) {
    let s = calcSanitize(expr).trim();
    if (!s) return 0;
    // Убираем висящий оператор в конце для предпросмотра.
    s = s.replace(/[+\-*/.]+$/, '');
    if (!s || !/^[0-9+\-*/().\s]+$/.test(s)) return null;
    try {
        const val = Function('"use strict"; return (' + s + ');')();
        if (typeof val !== 'number' || !isFinite(val)) return null;
        return val;
    } catch (e) { return null; }
}
function calcLastNumber(expr) {
    const m = /(-?\d*\.?\d+)$/.exec(expr);
    return m ? m[1] : null;
}
function calcKey(key) {
    const c = calcEnsureState();
    const ops = ['+', '−', '×', '÷'];
    if (key === 'C') {
        c.expr = ''; c.display = '0'; c.lastExpr = ''; c.justEvaluated = false; c.error = false;
    } else if (key === '⌫') {
        if (c.justEvaluated) { c.expr = ''; c.display = '0'; c.justEvaluated = false; c.lastExpr = ''; }
        else {
            c.expr = c.expr.slice(0, -1);
            const p = calcPreview(c.expr);
            c.display = (p === null || c.expr === '') ? '0' : calcFormat(p);
            if (c.expr === '') c.display = '0';
        }
    } else if (key === '=') {
        if (!c.expr) return;
        const res = calcPreview(c.expr);
        c.lastExpr = c.expr;
        if (res === null) { c.display = 'Ошибка'; c.error = true; c.expr = ''; c.justEvaluated = true; }
        else { c.display = calcFormat(res); c.expr = c.display; c.error = false; c.justEvaluated = true; }
    } else if (ops.indexOf(key) >= 0) {
        const op = key;
        c.error = false;
        if (c.expr === '' || c.display === 'Ошибка') { c.expr = '0' + op; c.display = '0'; c.justEvaluated = false; c.lastExpr = ''; }
        else if (c.justEvaluated) { c.expr = c.expr + op; c.justEvaluated = false; c.lastExpr = ''; }
        else if (ops.indexOf(c.expr.slice(-1)) >= 0) { c.expr = c.expr.slice(0, -1) + op; }
        else { c.expr += op; }
    } else if (key === '%') {
        const p = c.display === 'Ошибка' ? null : Number(calcSanitize(c.display));
        if (p !== null && isFinite(p)) {
            const v = p / 100;
            c.expr = calcFormat(v); c.display = calcFormat(v); c.justEvaluated = true; c.error = false; c.lastExpr = '';
        }
    } else if (key === '±') {
        if (c.justEvaluated) {
            const v = Number(calcSanitize(c.display));
            if (isFinite(v)) { c.expr = calcFormat(-v); c.display = c.expr; c.lastExpr = ''; }
            return;
        }
        if (!c.expr) { c.expr = '-'; c.display = '0'; return; }
        const last = calcLastNumber(c.expr);
        if (last === null) return;
        const start = c.expr.length - last.length;
        const neg = last.charAt(0) === '-' ? last.slice(1) : '-' + last;
        c.expr = c.expr.slice(0, start) + neg;
    } else if (key === '.') {
        if (c.justEvaluated || c.error || c.display === 'Ошибка') { c.expr = '0.'; c.display = '0'; c.justEvaluated = false; c.lastExpr = ''; c.error = false; updateCalcDisplay(); return; }
        const last = calcLastNumber(c.expr);
        if (last !== null && last.indexOf('.') >= 0) return;
        if (c.expr === '' || ops.indexOf(c.expr.slice(-1)) >= 0) c.expr += '0.';
        else c.expr += '.';
    } else if (/^[0-9]$/.test(key)) {
        if (c.justEvaluated || c.error) { c.expr = key; c.display = key; c.justEvaluated = false; c.lastExpr = ''; c.error = false; updateCalcDisplay(); return; }
        if (c.expr === '0') c.expr = key;
        else {
            const last = calcLastNumber(c.expr);
            if (last === '0' && (c.expr.length === 1 || ops.indexOf(c.expr.slice(-2, -1)) >= 0)) c.expr = c.expr.slice(0, -1) + key;
            else c.expr += key;
        }
        const p = calcPreview(c.expr);
        if (p !== null) c.display = calcFormat(p);
        if (c.display === '0' && c.expr === '0') c.display = '0';
        // Если пользователь вводит число, не заменяем его результатом предпросмотра, кроме выражений с оператором.
        if (!/[+−×÷]/.test(c.expr)) c.display = c.expr.replace(/^0+(?=\d)/, '');
    }
    // После ввода цифры/оператора обновляем предпросмотр для выражений.
    if (key !== '=' && key !== '⌫' && key !== 'C' && key !== '%' && ops.indexOf(key) < 0 && key !== '±' && /[+−×÷]/.test(c.expr) && !c.justEvaluated) {
        const p = calcPreview(c.expr);
        if (p !== null) c.display = calcFormat(p);
    }
    if (ops.indexOf(key) >= 0 && c.expr && ops.indexOf(c.expr.slice(-1)) >= 0) {
        const p = calcPreview(c.expr.slice(0, -1));
        if (p !== null) c.display = calcFormat(p);
    }
    updateCalcDisplay();
}
function updateCalcDisplay() {
    const c = calcEnsureState();
    if ($('calcExpr')) $('calcExpr').textContent = c.justEvaluated && c.lastExpr ? c.lastExpr + ' =' : (c.justEvaluated ? '' : c.expr.replace(/×/g, '×').replace(/÷/g, '÷'));
    if ($('calcRes')) $('calcRes').textContent = c.display === '' ? '0' : c.display;
}

/* ==========================================================================
   Календарь
   ========================================================================== */
const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_RU_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
function initCalendar() {
    const now = new Date();
    if (!state.calendar.year) state.calendar.year = now.getFullYear();
    if (!state.calendar.month && state.calendar.month !== 0) state.calendar.month = now.getMonth();
    if (state.calendar.selected === null) state.calendar.selected = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const grid = $('calGrid');
    if (grid && !grid.getAttribute('data-bound')) {
        grid.setAttribute('data-bound', '1');
        grid.addEventListener('click', function (e) {
            const btn = e.target.closest('.cal-day[data-day]');
            if (!btn) return;
            const day = Number(btn.getAttribute('data-day'));
            if (!isFinite(day) || day < 1) return;
            state.calendar.selected = new Date(state.calendar.year, state.calendar.month, day).getTime();
            renderCalendar();
            playTone(640, 0.04, 0.03);
        });
    }
    renderCalendar();
}
function renderCalendar() {
    const c = state.calendar;
    const now = new Date();
    const todayKey = now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate();
    if ($('calTitle')) $('calTitle').textContent = MONTHS_RU[c.month] + ' ' + c.year;
    const grid = $('calGrid');
    if (grid) {
        const dows = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
        let html = dows.map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('');
        const first = new Date(c.year, c.month, 1);
        const offset = (first.getDay() + 6) % 7;
        for (let i = 0; i < offset; i++) html += '<div class="cal-day empty"></div>';
        const daysInMonth = new Date(c.year, c.month + 1, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
            const col = (offset + day - 1) % 7;
            const ts = new Date(c.year, c.month, day).getTime();
            let cls = 'cal-day';
            if (col >= 5) cls += ' weekend';
            if (c.selected === ts) cls += ' selected';
            if (todayKey === c.year + '-' + c.month + '-' + day) cls += ' today';
            html += '<button class="' + cls + '" data-day="' + day + '">' + day + '</button>';
        }
        grid.innerHTML = html;
    }
    if ($('calSelected')) {
        if (c.selected) {
            const d = new Date(c.selected);
            $('calSelected').textContent = d.getDate() + ' ' + MONTHS_RU_GEN[d.getMonth()] + ' ' + d.getFullYear() + ' г.';
        } else $('calSelected').textContent = 'Дата не выбрана';
    }
}
function changeMonth(delta) {
    const c = state.calendar;
    if (!state.calendar.year) initCalendar();
    let m = c.month + delta, y = c.year;
    while (m < 0) { m += 12; y--; }
    while (m > 11) { m -= 12; y++; }
    c.month = m; c.year = y;
    if (c.selected) {
        const d = new Date(c.selected);
        if (d.getMonth() !== m || d.getFullYear() !== y) c.selected = null;
    }
    renderCalendar();
}
function calendarToday() {
    const now = new Date();
    state.calendar.year = now.getFullYear();
    state.calendar.month = now.getMonth();
    state.calendar.selected = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    renderCalendar();
    toast('Сегодня: ' + now.getDate() + ' ' + MONTHS_RU_GEN[now.getMonth()] + ' ' + now.getFullYear(), 'info', 1800);
}

/* ==========================================================================
   Paint
   ========================================================================== */
function initPaint() {
    const canvas = $('pCanvas');
    if (!canvas) return;
    if (!state.paint) {
        state.paint = { ctx: null, dpr: 1, w: 0, h: 0, drawing: false, eraser: false, color: '#5b6cff', size: 4, lastX: 0, lastY: 0, initialized: false };
    }
    const p = state.paint;
    if (!p.initialized) {
        p.initialized = true;
        const color = $('pColor'), size = $('pSize');
        if (color) {
            p.color = color.value || '#5b6cff';
            color.addEventListener('input', function () { p.color = color.value; if (p.eraser) toggleEraser(); });
        }
        if (size) {
            p.size = Number(size.value) || 4;
            size.addEventListener('input', function () { p.size = Number(size.value) || 1; });
        }
        canvas.addEventListener('pointerdown', paintPointerDown);
        canvas.addEventListener('pointermove', paintPointerMove);
        canvas.addEventListener('pointerup', paintPointerUp);
        canvas.addEventListener('pointercancel', paintPointerUp);
        canvas.addEventListener('pointerleave', function (e) { if (p.drawing && e.buttons === 0) paintPointerUp(e); });
        if (typeof ResizeObserver !== 'undefined') {
            try {
                let raf = null;
                const ro = new ResizeObserver(function () {
                    if (raf) cancelAnimationFrame(raf);
                    raf = requestAnimationFrame(function () { if (winState.wnPaint && winState.wnPaint.open) resizePaintCanvas(); });
                });
                ro.observe(canvas.parentElement || canvas);
            } catch (e) {}
        }
    }
    requestAnimationFrame(function () { resizePaintCanvas(); });
}
function resizePaintCanvas() {
    const canvas = $('pCanvas');
    const p = state.paint;
    if (!canvas || !p) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(50, Math.round(rect.width)), h = Math.max(50, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (p.w === w && p.h === h && p.dpr === dpr && p.ctx) return;
    // Сохраняем нарисованное при изменении размера.
    let prev = null;
    if (p.ctx && canvas.width > 0 && canvas.height > 0) {
        try {
            prev = document.createElement('canvas');
            prev.width = canvas.width; prev.height = canvas.height;
            prev.getContext('2d').drawImage(canvas, 0, 0);
        } catch (e) { prev = null; }
    }
    p.w = w; p.h = h; p.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (prev) {
        try { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(prev, 0, 0, canvas.width, canvas.height); ctx.restore(); } catch (e) {}
    }
    p.ctx = ctx;
}
function paintPos(e) {
    const canvas = $('pCanvas');
    const rect = canvas.getBoundingClientRect();
    const p = state.paint;
    const sx = p.w / rect.width, sy = p.h / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
}
function paintPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = state.paint;
    if (!p || !p.ctx) return;
    e.preventDefault();
    try { $('pCanvas').setPointerCapture(e.pointerId); } catch (err) {}
    const pos = paintPos(e);
    p.drawing = true;
    p.lastX = pos.x; p.lastY = pos.y;
    paintDot(pos.x, pos.y);
}
function paintPointerMove(e) {
    const p = state.paint;
    if (!p || !p.drawing || !p.ctx) return;
    e.preventDefault();
    const pos = paintPos(e);
    const ctx = p.ctx;
    ctx.strokeStyle = p.eraser ? '#ffffff' : p.color;
    ctx.lineWidth = p.eraser ? Math.max(12, p.size * 2.4) : p.size;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.lastX, p.lastY);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    p.lastX = pos.x; p.lastY = pos.y;
}
function paintDot(x, y) {
    const p = state.paint;
    if (!p || !p.ctx) return;
    const ctx = p.ctx;
    const radius = (p.eraser ? Math.max(12, p.size * 2.4) : p.size) / 2;
    ctx.fillStyle = p.eraser ? '#ffffff' : p.color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.6, radius), 0, Math.PI * 2);
    ctx.fill();
}
function paintPointerUp(e) {
    const p = state.paint;
    if (!p) return;
    if (p.drawing) {
        try { $('pCanvas').releasePointerCapture(e.pointerId); } catch (err) {}
    }
    p.drawing = false;
}
function toggleEraser() {
    const p = state.paint;
    if (!p) return;
    p.eraser = !p.eraser;
    const btn = $('pEraser');
    if (btn) { btn.classList.toggle('active', p.eraser); btn.textContent = p.eraser ? '🧽 Ластик (вкл)' : '🧽 Ластик'; }
}
function clearPaint() {
    const p = state.paint;
    const canvas = $('pCanvas');
    if (!p || !p.ctx || !canvas) return;
    p.ctx.save();
    p.ctx.setTransform(p.dpr, 0, 0, p.dpr, 0, 0);
    p.ctx.fillStyle = '#ffffff';
    p.ctx.fillRect(0, 0, p.w, p.h);
    p.ctx.restore();
    toast('Холст очищен', 'info', 1300);
}
function downloadPaint() {
    const canvas = $('pCanvas');
    if (!canvas || !state.paint || !state.paint.ctx) { toast('Холст ещё не готов', 'warn'); return; }
    try {
        canvas.toBlob(function (blob) {
            if (!blob) { toast('Не удалось сохранить рисунок', 'error'); return; }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'kteos-paint-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
            toast('Рисунок сохранён: ' + a.download, 'success', 2200);
        }, 'image/png');
    } catch (e) { toast('Не удалось сохранить рисунок', 'error'); }
}

/* ==========================================================================
   Терминал
   ========================================================================== */
const termState = { cwd: 'C:', history: [], hIndex: -1, initialized: false, bound: false };
function fsResolveFrom(base, raw) {
    let s = String(raw || '').replace(/\//g, '\\').trim();
    if ((s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') || (s.charAt(0) === "'" && s.charAt(s.length - 1) === "'")) s = s.slice(1, -1);
    let parts;
    if (/^c:/i.test(s)) { parts = []; s = s.replace(/^c:\\?/i, ''); }
    else if (s.charAt(0) === '\\') { parts = []; s = s.replace(/^\\+/, ''); }
    else { parts = fsSplitPath(base || 'C:'); }
    s.split('\\').forEach(function (tok) {
        if (!tok || tok === '.') return;
        if (tok === '..') parts.pop(); else parts.push(tok);
    });
    return parts.length ? 'C:\\' + parts.join('\\') : 'C:';
}
function termPromptText() {
    return (termState.cwd === 'C:' ? 'C:\\' : termState.cwd) + '>';
}
function termUpdatePrompt() { if ($('termPrompt')) $('termPrompt').textContent = termPromptText(); }
function termPrint(text, cls) {
    const out = $('termOut');
    if (!out) return;
    String(text == null ? '' : text).split('\n').forEach(function (line) {
        const el = document.createElement('div');
        el.className = 'term-line' + (cls ? ' ' + cls : '');
        el.textContent = line;
        out.appendChild(el);
    });
    out.scrollTop = out.scrollHeight;
}
function initTerminal() {
    const inp = $('termIn');
    if (!inp) return;
    if (!termState.bound) {
        termState.bound = true;
        inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const cmd = inp.value;
                inp.value = '';
                termRun(cmd);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (!termState.history.length) return;
                if (termState.hIndex < 0) termState.hIndex = termState.history.length;
                termState.hIndex = Math.max(0, termState.hIndex - 1);
                inp.value = termState.history[termState.hIndex] || '';
                setTimeout(function () { inp.setSelectionRange(inp.value.length, inp.value.length); }, 0);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (termState.hIndex < 0) return;
                termState.hIndex++;
                if (termState.hIndex >= termState.history.length) { termState.hIndex = -1; inp.value = ''; }
                else inp.value = termState.history[termState.hIndex] || '';
            } else if (e.key === 'l' && e.ctrlKey) {
                e.preventDefault();
                if ($('termOut')) $('termOut').innerHTML = '';
            }
        });
        const body = document.querySelector('#wnTerminal .terminal-body');
        if (body) body.addEventListener('click', function (e) { if (!window.getSelection || !String(window.getSelection()).trim()) inp.focus(); });
    }
    termUpdatePrompt();
    if (!termState.initialized) {
        termState.initialized = true;
        termPrint('KteOs 12 · Web Edition · Терминал 6.0', 't-accent');
        termPrint('Введите help, чтобы увидеть список команд.', 't-dim');
        termPrint('');
    }
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
}
function termTokens(rest) {
    const out = [];
    const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(String(rest || '')))) out.push(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : m[3]));
    return out;
}
function termJoinFrom(rest, fromIndex) {
    const toks = termTokens(rest);
    return toks.slice(fromIndex).join(' ');
}
function termEchoFile(rest) {
    const gt = rest.indexOf('>');
    if (gt < 0) return false;
    const left = rest.slice(0, gt).trim().replace(/^"|"$/g, '');
    let right = rest.slice(gt + 1).trim();
    if ((right.charAt(0) === '"' && right.charAt(right.length - 1) === '"') || (right.charAt(0) === "'" && right.charAt(right.length - 1) === "'")) right = right.slice(1, -1);
    if (!right) { termPrint('Синтаксис: echo текст > файл.txt', 't-err'); return true; }
    let p = fsResolveFrom(termState.cwd, right);
    const parts = fsSplitPath(p);
    const fileName = parts[parts.length - 1];
    if (!validItemName(fileName)) { termPrint('Недопустимое имя файла: ' + right, 't-err'); return true; }
    const parentPath = parts.length > 1 ? 'C:\\' + parts.slice(0, -1).join('\\') : 'C:';
    const parent = fsGetNode(parentPath);
    if (!parent || parent.type !== 'folder') { termPrint('Папка не найдена: ' + parentPath, 't-err'); return true; }
    const existing = fsGetNode(p);
    if (existing) {
        if (existing.type === 'folder') { termPrint('Это папка: ' + p, 't-err'); return true; }
        existing.content = left; existing.date = Date.now(); fsSave();
    } else {
        if (!/\.\w+$/.test(fileName)) p = p + '.txt';
        const item = fsCreateIn(parentPath, fileName.replace(/\.\w+$/, ''), 'text', left, { name: fileName });
        if (!item) { termPrint('Не удалось создать файл', 't-err'); return true; }
    }
    termPrint('Записано в ' + p, 't-ok');
    return true;
}
function termWeather(city) {
    if (!state.server.available) { termPrint('Сервер не запущен. Запустите KteOs.exe, чтобы получать погоду.', 't-err'); return; }
    const c = city || getWeatherCity();
    if (city) { lsSet('kteos_weather_city', c); state.weather.city = c; }
    termPrint('Запрос погоды: ' + c + '…', 't-dim');
    fetch('/api/weather?city=' + encodeURIComponent(c), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
            const line = '🌍 ' + (d.city || c) + ': ' + d.temp + ', ' + d.desc + (d.feels ? ' (ощущается ' + d.feels + ')' : '') + (d.humidity ? ', влажность ' + d.humidity : '');
            termPrint(line, 't-ok');
            state.weather.data = d; state.weather.ts = Date.now(); state.weather.city = c; applyWeatherToUI();
        } else termPrint((d && d.error) || 'Не удалось получить погоду', 't-err');
    }).catch(function () { termPrint('Ошибка сети при запросе погоды', 't-err'); });
}
function termRun(raw) {
    const input = String(raw == null ? '' : raw);
    const trimmed = input.trim();
    termPrint(termPromptText() + ' ' + input, 't-dim');
    if (trimmed) {
        if (!termState.history.length || termState.history[termState.history.length - 1] !== trimmed) termState.history.push(trimmed);
        if (termState.history.length > 60) termState.history.shift();
    }
    termState.hIndex = -1;
    if (!trimmed) return;
    const sp = trimmed.indexOf(' ');
    const cmdRaw = sp < 0 ? trimmed : trimmed.slice(0, sp);
    const cmd = cmdRaw.toLowerCase();
    const rest = sp < 0 ? '' : trimmed.slice(sp + 1).trim();
    const low = trimmed.toLowerCase();
    const u = lsGet('kteos_account', 'User') || 'User';

    if (cmd === 'help') {
        termPrint('Доступные команды:', 't-accent');
        termPrint('  help                     — этот список');
        termPrint('  cls                      — очистить экран');
        termPrint('  echo текст [> файл]      — вывести текст или записать файл');
        termPrint('  dir, ls                   — содержимое текущей папки');
        termPrint('  cd [путь]                 — перейти в папку (cd .. — вверх)');
        termPrint('  mkdir имя                 — создать папку');
        termPrint('  echo текст > файл.txt    — создать текстовый файл');
        termPrint('  type, cat файл            — показать содержимое файла');
        termPrint('  del имя                   — удалить файл или папку');
        termPrint('  open, start [сайт|файл|приложение] — открыть');
        termPrint('  browser, web [запрос]     — открыть KteBrowser / выполнить поиск');
        termPrint('  explorer, notepad, calc, paint, calendar, store, settings, taskmgr, clicker');
        termPrint('  weather [город]           — погода в реальном времени');
        termPrint('  history                   — история браузера');
        termPrint('  whoami, ver, date, neofetch, ip — сведения о системе');
        termPrint('  lock, reboot, shutdown    — блокировка и питание');
        termPrint('  bsod                      — синий экран (осторожно!)');
        termPrint('  exit                      — закрыть терминал');
    } else if (cmd === 'cls' || cmd === 'clear') {
        if ($('termOut')) $('termOut').innerHTML = '';
    } else if (cmd === 'echo') {
        if (!termEchoFile(rest)) termPrint(rest.replace(/^"|"$/g, ''));
    } else if (cmd === 'dir' || cmd === 'ls') {
        const node = fsGetNode(termState.cwd);
        if (!node) { termPrint('Папка не найдена', 't-err'); return; }
        termPrint(' Содержимое папки ' + (termState.cwd === 'C:' ? 'C:\\' : termState.cwd), 't-accent');
        termPrint('');
        if (!(node.items || []).length) termPrint('  Папка пуста.');
        (node.items || []).slice().sort(function (a, b) {
            const af = a.type === 'folder' ? 0 : 1, bf = b.type === 'folder' ? 0 : 1;
            return af !== bf ? af - bf : a.name.localeCompare(b.name, 'ru');
        }).forEach(function (it) {
            const icon = it.type === 'folder' ? '📁' : it.type === 'system' ? '⚙️' : '📄';
            termPrint('  ' + icon + ' ' + it.name + (it.type === 'folder' ? '\\' : '') + '    ' + (it.type === 'folder' ? ((it.items || []).length + ' эл.') : formatSize(fsSize(it))) + '    ' + formatDateTime(it.date));
        });
    } else if (cmd === 'cd' || cmd === 'chdir') {
        if (!rest) { termState.cwd = 'C:'; termUpdatePrompt(); return; }
        const target = fsResolveFrom(termState.cwd, rest);
        const node = fsGetNode(target);
        if (!node) { termPrint('Системе не удаётся найти указанный путь: ' + rest, 't-err'); return; }
        if (node.type !== 'folder') { termPrint('Это файл, а не папка: ' + target, 't-err'); return; }
        termState.cwd = target; termUpdatePrompt();
    } else if (cmd === 'mkdir' || cmd === 'md') {
        if (!rest) { termPrint('Синтаксис: mkdir имя_папки', 't-err'); return; }
        const name = rest.replace(/^"|"$/g, '');
        if (!validItemName(name)) { termPrint('Недопустимое имя папки: ' + name, 't-err'); return; }
        const item = fsCreateIn(termState.cwd, name, 'folder');
        if (!item) { termPrint('Не удалось создать папку (возможно, уже существует)', 't-err'); return; }
        termPrint('Создана папка: ' + item.name, 't-ok');
        if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
    } else if (cmd === 'type' || cmd === 'cat') {
        if (!rest) { termPrint('Синтаксис: type имя_файла', 't-err'); return; }
        const target = fsResolveFrom(termState.cwd, rest);
        const node = fsGetNode(target);
        if (!node) { termPrint('Файл не найден: ' + rest, 't-err'); return; }
        if (node.type === 'folder') { termPrint('Это папка: ' + target, 't-err'); return; }
        if (node.name.toLowerCase() === 'bsod.exe') { termPrint('Это исполняемый файл. Введите bsod, чтобы запустить.', 't-warn'); return; }
        termPrint(String(node.content || '') || '(пустой файл)', node.type === 'system' ? 't-dim' : '');
    } else if (cmd === 'del' || cmd === 'erase' || cmd === 'rm' || cmd === 'rmdir' || cmd === 'rd') {
        if (!rest) { termPrint('Синтаксис: del имя', 't-err'); return; }
        const target = fsResolveFrom(termState.cwd, rest);
        if (target === 'C:') { termPrint('Нельзя удалить корень диска C:', 't-err'); return; }
        const node = fsGetNode(target);
        if (!node) { termPrint('Объект не найден: ' + rest, 't-err'); return; }
        if (!window.confirm('Удалить «' + node.name + '»?')) return;
        if (fsDelete(target)) {
            termPrint('Удалено: ' + target, 't-ok');
            if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer(state.explorer.path);
        } else termPrint('Не удалось удалить объект', 't-err');
    } else if (cmd === 'open' || cmd === 'start') {
        if (!rest) { termPrint('Синтаксис: open [сайт | файл | приложение]', 't-err'); return; }
        const arg = rest.replace(/^"|"$/g, '');
        if (/^https?:\/\//i.test(arg)) { openApp('browser'); browserNavigateActive(arg); termPrint('Открываю в KteBrowser: ' + arg, 't-ok'); }
        else if (APP_DEFS[arg.toLowerCase()]) { openApp(arg.toLowerCase()); termPrint('Запуск: ' + APP_DEFS[arg.toLowerCase()].title, 't-ok'); }
        else {
            const target = fsResolveFrom(termState.cwd, arg);
            if (fsGetNode(target)) { openFsItemByPath(target); termPrint('Открываю: ' + target, 't-ok'); }
            else if (/^[^\s]+\.[a-zа-я]{2,}/i.test(arg)) { openApp('browser'); browserSearch(arg); termPrint('Ищу в интернете: ' + arg, 't-ok'); }
            else termPrint('Не найдено: ' + arg, 't-err');
        }
    } else if (cmd === 'browser' || cmd === 'web' || cmd === 'search') {
        openApp('browser');
        if (rest) {
            const q = rest.replace(/^"|"$/g, '');
            setTimeout(function () { browserSearch(q); }, 60);
            termPrint('Поиск в KteBrowser: ' + q, 't-ok');
        } else termPrint('KteBrowser открыт.', 't-ok');
    } else if (APP_DEFS[cmd] && cmd !== 'browser') {
        openApp(cmd);
        termPrint('Запуск: ' + APP_DEFS[cmd].title, 't-ok');
    } else if (cmd === 'weather' || cmd === 'погода') {
        termWeather(rest || '');
    } else if (cmd === 'history') {
        const b = browserEnsureState();
        if (!b.history.length) termPrint('История браузера пуста.', 't-dim');
        else b.history.slice(0, 10).forEach(function (h, i) { termPrint('  ' + (i + 1) + '. ' + (h.title || hostnameOf(h.url)) + ' — ' + h.url); });
    } else if (cmd === 'whoami') {
        termPrint('kteos\\' + u.toLowerCase());
    } else if (cmd === 'ver') {
        termPrint('KteOs 12 Web Edition [Version 6.0.0]');
    } else if (cmd === 'date' || cmd === 'time') {
        termPrint(new Date().toLocaleString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } else if (cmd === 'neofetch') {
        termPrint('        ██  ██   KteOs 12 Web Edition', 't-accent');
        termPrint('        ██  ██   ────────────────────');
        termPrint('        ██  ██   ОС: KteOs 12 (Web Edition 6.0)');
        termPrint('        ██████   Оболочка: KteShell 6.0');
        termPrint('                 Браузер: KteBrowser 6.0');
        termPrint('                 Сервер: ' + (state.server.available ? 'KteOs Server ' + state.server.version + ' (прокси активен)' : 'не запущен'));
        termPrint('                 Разрешение: ' + window.innerWidth + '×' + window.innerHeight);
        termPrint('                 Пользователь: ' + u);
        termPrint('                 Долларов: ' + getDollars() + ' $');
    } else if (cmd === 'ip' || cmd === 'ipconfig') {
        termPrint('KteOs Network Adapter:');
        termPrint('   Локальный интерфейс: ' + location.origin);
        termPrint('   Прокси-шлюз: ' + (state.server.proxyOrigin || 'недоступен'));
        termPrint('   Доступ в интернет: ' + (state.server.available ? (state.server.online ? 'да' : 'локально') : (navigator.onLine ? 'прямой' : 'нет')));
    } else if (cmd === 'lock') {
        lockScreen();
    } else if (cmd === 'reboot' || cmd === 'restart') {
        termPrint('Перезагрузка…', 't-warn');
        closeWin('wnTerminal');
        setTimeout(function () { bootSystem(); }, 350);
    } else if (cmd === 'shutdown' || cmd === 'poweroff') {
        shutdown();
    } else if (cmd === 'bsod' || cmd === 'crash') {
        if (low.indexOf('bsod') === 0) {
            termPrint('Запуск bsod.exe…', 't-warn');
            setTimeout(function () { blueScreen(); }, 450);
        }
    } else if (cmd === 'exit') {
        closeWin('wnTerminal');
    } else if (cmd === 'sfc' || cmd === 'chkdsk' || cmd === 'dism') {
        termPrint(low + ' доступна только в среде восстановления ( Recovery ).', 't-warn');
    } else {
        termPrint('«' + cmdRaw + '» не является внутренней или внешней командой KteOs.', 't-err');
        termPrint('Введите help для списка доступных команд.', 't-dim');
    }
}

/* ==========================================================================
   Диспетчер задач
   ========================================================================== */
function renderTaskmgr() {
    const box = $('taskmgrContent');
    if (!box) return;
    const openWins = Object.keys(winState).filter(function (id) { return winState[id].open && id !== 'wnProperties'; });
    let mem = null;
    try { if (performance && performance.memory) mem = performance.memory; } catch (e) {}
    const ramMb = mem ? Math.round(mem.usedJSHeapSize / 1048576 + 420 + openWins.length * 38) : Math.round(2600 + (state.sysLoad.ram || 24) * 20);
    const cpu = Math.round(state.sysLoad.cpu || 5);
    const b = state.browser || { tabs: [] };
    const tabCount = (b.tabs || []).length;
    const rows = [];
    openWins.forEach(function (winId) {
        const appId = WIN_TO_APP[winId];
        if (appId === 'game') {
            rows.push({ winId: winId, icon: '🎮', name: ($('gameTitle') ? $('gameTitle').textContent : 'Игра'), meta: 'Игровой плеер · iframe', killable: true });
        } else if (appId && APP_DEFS[appId]) {
            const app = APP_DEFS[appId];
            let meta = 'Приложение KteOs';
            if (appId === 'browser') meta = 'Вкладок: ' + tabCount + (browserUseProxy() ? ' · прокси' : ' · прямой режим');
            else if (appId === 'explorer') meta = state.explorer.path;
            else if (appId === 'notepad') meta = notepadFilename();
            rows.push({ winId: winId, icon: app.icon, name: app.title, meta: meta, killable: true });
        }
    });
    let html = '<div class="tm-cards">' +
        '<div class="tm-card"><small>Процессор</small><b>' + cpu + '<span>%</span></b></div>' +
        '<div class="tm-card"><small>Память</small><b>' + ramMb.toLocaleString('ru-RU') + '<span>МБ</span></b></div>' +
        '<div class="tm-card"><small>Окна / вкладки</small><b>' + openWins.length + '<span>/ ' + tabCount + '</span></b></div>' +
        '</div>';
    html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><div class="tm-section">Приложения (' + rows.length + ')</div><button class="btn-ghost" style="padding:4px 10px;font-size:10px;" onclick="renderTaskmgr()">⟳ Обновить</button></div>';
    if (!rows.length) html += '<div class="tm-proc"><span class="tm-proc-ico">💤</span><span class="tm-proc-name">Нет открытых окон</span><span class="tm-proc-meta">Рабочий стол активен</span></div>';
    else html += rows.map(function (r) {
        return '<div class="tm-proc"><span class="tm-proc-ico">' + r.icon + '</span><span class="tm-proc-name">' + escapeHtml(r.name) + '</span><span class="tm-proc-meta">' + escapeHtml(r.meta) + '</span><button class="tm-kill" onclick="killProcess(\'' + r.winId + '\')">Снять</button></div>';
    }).join('');
    html += '<div class="tm-section">Системные процессы</div>';
    html += '<div class="tm-proc"><span class="tm-proc-ico">🧩</span><span class="tm-proc-name">KteShell</span><span class="tm-proc-meta">Рабочий стол и панель задач</span></div>';
    html += '<div class="tm-proc"><span class="tm-proc-ico">🛰️</span><span class="tm-proc-name">KteOs Server</span><span class="tm-proc-meta">' + (state.server.available ? 'Прокси активен · ' + escapeHtml(String(state.server.proxyOrigin || '').replace(/^https?:\/\//, '')) : 'Не запущен') + '</span></div>';
    html += '<div class="tm-proc"><span class="tm-proc-ico">🔊</span><span class="tm-proc-name">KteAudio</span><span class="tm-proc-meta">' + (isMuted() ? 'Выключен' : 'Громкость ' + getVolume() + '%') + '</span></div>';
    html += '<div class="tm-proc"><span class="tm-proc-ico">🌐</span><span class="tm-proc-name">KteBrowser Engine</span><span class="tm-proc-meta">' + (state.browser && state.browser.initialized ? 'Вкладок: ' + tabCount + ' · история: ' + state.browser.history.length : 'Не запущен') + '</span></div>';
    box.innerHTML = html;
}
function killProcess(winId) {
    if (!winId || !winState[winId]) return;
    if (winId === 'wnTaskmgr') { closeWin(winId); return; }
    if (winId === 'wnGame') closeGame(); else closeWin(winId);
    playTone(300, 0.08, 0.04);
    toast('Процесс завершён', 'info', 1500);
    if (winState.wnTaskmgr && winState.wnTaskmgr.open) renderTaskmgr();
}

/* ==========================================================================
   Настройки
   ========================================================================== */
const ACCENT_SWATCHES = ['#7c6cff', '#38bdf8', '#3ddc97', '#ff7a59', '#c084fc', '#ffcf5c', '#ff4d67', '#94a3c8'];
function openSettingsTab(tab) {
    openApp('settings');
    settingsSelectTab(tab || 'system');
}
function settingsSelectTab(tab) {
    const valid = ['system', 'internet', 'personalization', 'account', 'backup', 'sound'];
    state.settingsTab = valid.indexOf(tab) >= 0 ? tab : 'system';
    document.querySelectorAll('#settingsTabs .settings-tab').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === state.settingsTab);
    });
    renderSettings(state.settingsTab);
}
function settingsRow(k, v) {
    return '<div class="settings-row"><span>' + k + '</span><b>' + v + '</b></div>';
}
function renderSettings(tab) {
    const box = $('settingsContent');
    if (!box) return;
    const s = state.server;
    const proxyOn = browserUseProxy();
    const pill = function (ok, text) { return '<span class="status-pill ' + (ok ? 'ok' : 'bad') + '">' + text + '</span>'; };
    let html = '';
    if (tab === 'system') {
        html += '<div class="settings-card"><div class="about-hero"><div class="about-logo">🪟</div><div><h3>KteOs 12 · Web Edition</h3><p>Версия 6.0 · сборка ' + new Date().getFullYear() + '.12</p></div></div>' +
            settingsRow('Состояние', pill(true, '● Система работает стабильно')) +
            settingsRow('Локальный сервер', s.available ? pill(true, '● Активен · v' + escapeHtml(s.version || '6.0')) : pill(false, '● Не запущен')) +
            settingsRow('Прокси-шлюз', s.available && s.proxy ? pill(true, '● ' + escapeHtml(String(s.proxyOrigin).replace(/^https?:\/\//, ''))) : pill(false, '● Недоступен')) +
            settingsRow('Сеть', navigator.onLine ? pill(true, '● Онлайн') : pill(false, '● Автономно')) +
            settingsRow('Разрешение экрана', window.innerWidth + ' × ' + window.innerHeight) +
            settingsRow('Пользователь', escapeHtml(lsGet('kteos_account', 'User') || 'User')) +
            '</div>';
        html += '<div class="settings-card"><h4>⚡ Быстрые действия</h4><div style="display:flex;flex-wrap:wrap;gap:4px;">' +
            '<button class="ghost" onclick="openApp(\'taskmgr\')">📊 Диспетчер задач</button>' +
            '<button class="ghost" onclick="openApp(\'terminal\')">⬛ Терминал</button>' +
            '<button class="ghost" onclick="openApp(\'explorer\',{path:\'C:\'})">📁 Проводник</button>' +
            '<button class="ghost" onclick="checkUpdates()">🔄 Проверить обновления</button>' +
            '<button class="ghost" onclick="refreshWeather(true)">🌤 Обновить погоду</button>' +
            '</div><div class="settings-note">KteOs 12 — это веб-операционная система. Для полноценного интернета, погоды и прокси запускайте её через <b>KteOs.exe</b> или <b>KteOs.bat</b>.</div></div>';
        html += '<div class="settings-card"><h4>⏻ Питание и восстановление</h4>' +
            '<button class="ghost" onclick="lockScreen()">🔒 Заблокировать</button>' +
            '<button class="ghost" onclick="bootSystem()">🔄 Перезагрузить</button>' +
            '<button class="ghost" onclick="shutdown()">⏻ Завершение работы</button>' +
            '<button class="ghost" onclick="blueScreen()">💙 Синий экран (демо)</button>' +
            '<button class="danger" onclick="factoryReset()">🗑 Сбросить до заводских настроек</button>' +
            '<p style="margin-top:10px;">Сброс удаляет файлы, настройки, историю браузера и покупки KteOs.</p></div>';
    } else if (tab === 'internet') {
        html += '<div class="settings-card"><h4>🌐 Состояние сети</h4>' +
            settingsRow('KteOs Server', s.available ? pill(true, '● Подключён') : pill(false, '● Не найден')) +
            settingsRow('Веб-прокси', s.available && s.proxy ? pill(true, '● Работает') : pill(false, '● Недоступен')) +
            settingsRow('Адрес прокси', s.proxyOrigin ? escapeHtml(s.proxyOrigin) : '—') +
            settingsRow('Доступ в интернет', (s.available ? s.online : navigator.onLine) ? pill(true, '● Есть') : pill(false, '● Нет')) +
            settingsRow('Режим KteBrowser', proxyOn ? '🛰️ Через локальный прокси' : '↗ Прямой (без прокси)') +
            settingsRow('Вкладок открыто', String(state.browser && state.browser.initialized ? state.browser.tabs.length : 0)) +
            '<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:4px;">' +
            '<button onclick="openApp(\'browser\')">🌐 Открыть KteBrowser</button>' +
            '<button class="ghost" onclick="browserMenuAction(\'proxy\')">' + (state.browser && state.browser.direct ? '🛰️ Включить прокси' : '↗ Переключить прямой режим') + '</button>' +
            '<button class="ghost" onclick="checkConnectionFromSettings()">🔌 Проверить соединение</button>' +
            '</div>' +
            '<div class="settings-note"><b>Как это работает:</b> KteBrowser загружает сайты через локальный прокси-шлюз на отдельном адресе. Это обходит запрет встраивания (X-Frame-Options / CSP), переписывает ссылки и позволяет открывать большинство сайтов прямо внутри KteOs. Если сервер не запущен, браузер автоматически переходит в прямой режим.</div></div>';
        html += '<div class="settings-card"><h4>🔎 Поисковая система</h4><label>Используется в адресной строке KteBrowser, на стартовой странице и в глобальном поиске</label>' +
            '<select id="setSearchEngine" onchange="saveSearchEngine(this.value)">' + Object.keys(SEARCH_ENGINES).map(function (id) {
                return '<option value="' + id + '"' + (getSearchEngineId() === id ? ' selected' : '') + '>' + escapeHtml(SEARCH_ENGINES[id].name) + '</option>';
            }).join('') + '</select>' +
            '<p style="margin-top:8px;">Если один поисковик временно недоступен или показывает проверку на робота, выберите другой. По умолчанию используется <b>DuckDuckGo</b>.</p></div>';
        html += '<div class="settings-card"><h4>🌤 Погода</h4><label>Город для виджета и терминала</label>' +
            '<input type="text" id="setWeatherCity" value="' + escapeHtml(getWeatherCity()) + '" placeholder="Например: Москва" maxlength="80">' +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;"><button onclick="saveWeatherCity()">💾 Сохранить и обновить</button>' +
            '<button class="ghost" onclick="openApp(\'browser\');browserNavigateActive(\'https://wttr.in/\'+encodeURIComponent(getWeatherCity()))">🌍 Открыть wttr.in</button></div>' +
            '<p style="margin-top:8px;">Погода загружается с сервиса wttr.in через локальный сервер. Текущий город: <b>' + escapeHtml(getWeatherCity()) + '</b>.</p></div>';
        html += '<div class="settings-card"><h4>🛡️ Безопасность браузера</h4><p>Внешние сайты открываются на отдельном origin (порт прокси), поэтому не имеют доступа к вашей файловой системе KteOs и localStorage. Для переходов по ссылкам используется мост postMessage, который принимает только сообщения от прокси-страниц.</p>' +
            '<div class="settings-note warn">Некоторые сайты (например, с обязательным входом или сложной защитой) могут работать некорректно внутри встроенного окна. Для них используйте кнопку «Открыть в системном браузере».</div></div>';
    } else if (tab === 'personalization') {
        html += '<div class="settings-card"><h4>🖼 Обои рабочего стола</h4><div class="store-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));padding:0;">';
        STORE_DATA.wallpapers.forEach(function (w) {
            const owned = isItemOwned(w);
            const cur = lsGet('kteos_bg', 'wp_aurora') === w.id && !lsGet('kteos_wallpaper_url', '');
            html += '<div class="store-item' + (owned ? ' owned-card' : '') + '" style="min-height:150px;padding:10px;">' +
                '<div style="width:100%;height:56px;border-radius:9px;background:' + w.css + ';border:1px solid rgba(255,255,255,.12);"></div>' +
                '<div class="ttl" style="margin-top:4px;">' + w.icon + ' ' + escapeHtml(w.title) + '</div>' +
                (owned
                    ? '<button class="btn' + (cur ? ' owned' : '') + '" onclick="applyWallpaperFromSettings(\'' + w.id + '\')">' + (cur ? '✓ Активны' : 'Применить') + '</button>'
                    : '<div class="buy-row"><span class="price">💵 ' + w.price + ' $</span><button class="btn" onclick="openStoreWallpapers()">Купить</button></div>') +
                '</div>';
        });
        html += '</div><div style="margin-top:10px;"><button class="ghost" onclick="cycleWallpaper()">🔄 Сменить обои</button><button class="ghost" onclick="resetPersonalization()">↺ Сбросить оформление</button></div></div>';
        html += '<div class="settings-card"><h4>🎨 Акцентный цвет</h4><div class="swatches">' + ACCENT_SWATCHES.map(function (c) {
            return '<button class="swatch' + (getAccent().toLowerCase() === c.toLowerCase() ? ' active' : '') + '" style="background:' + c + ';" title="' + c + '" onclick="applyAccentFromUI(\'' + c + '\')"></button>';
        }).join('') + '</div><p style="margin-top:8px;">Акцент используется в кнопках, подсветке окон и элементах интерфейса.</p></div>';
        html += '<div class="settings-card"><h4>🌄 Свои обои</h4><label>Ссылка на изображение (https://…)</label>' +
            '<input type="text" id="setWallpaperUrl" placeholder="https://example.com/wallpaper.jpg" value="' + escapeHtml(lsGet('kteos_wallpaper_url', '').indexOf('data:') === 0 ? '' : lsGet('kteos_wallpaper_url', '')) + '">' +
            '<button onclick="applyCustomWallpaperFromInput()">Применить по ссылке</button>' +
            '<label>Или загрузите файл с компьютера (до 4 МБ)</label>' +
            '<input type="file" id="setWallpaperFile" accept="image/*" onchange="applyCustomWallpaperFile(this)" style="padding:7px;background:rgba(0,0,0,.28);border:1px solid var(--border);border-radius:9px;color:var(--muted);width:100%;">' +
            '<p style="margin-top:8px;">Файл сохраняется в браузере локально и не отправляется в интернет.</p></div>';
    } else if (tab === 'account') {
        const user = lsGet('kteos_account', 'User') || 'User';
        const hasPass = !!getLockPassword();
        html += '<div class="settings-card"><div class="about-hero"><div class="about-logo">👤</div><div><h3>' + escapeHtml(user) + '</h3><p>Локальная учётная запись KteOs</p></div></div>' +
            '<label>Имя пользователя</label><input type="text" id="setUserName" value="' + escapeHtml(user) + '" maxlength="24" placeholder="Ваше имя">' +
            '<button onclick="saveUserName()">💾 Сохранить имя</button></div>';
        html += '<div class="settings-card"><h4>🔒 Пароль и блокировка</h4>' +
            settingsRow('Защита паролем', hasPass ? pill(true, '● Включена') : pill(false, '● Не задана')) +
            (hasPass ? '<label>Текущий пароль</label><input type="password" id="setOldPass" placeholder="Введите текущий пароль" autocomplete="off">' : '') +
            '<label>' + (hasPass ? 'Новый пароль' : 'Придумайте пароль') + '</label><input type="password" id="setNewPass" placeholder="Оставьте пустым, чтобы снять пароль" autocomplete="off">' +
            '<label>Повторите пароль</label><input type="password" id="setNewPass2" placeholder="Ещё раз" autocomplete="off">' +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;"><button onclick="changePassword()">' + (hasPass ? 'Сменить пароль' : 'Установить пароль') + '</button>' +
            '<button class="ghost" onclick="lockScreen()">🔒 Заблокировать экран</button>' +
            (hasPass ? '<button class="danger" onclick="removePassword()">Снять пароль</button>' : '') + '</div>' +
            '<p style="margin-top:8px;">Пароль хранится локально в этом браузере и запрашивается при запуске KteOs и после блокировки.</p></div>';
        html += '<div class="settings-card"><h4>📊 Статистика</h4>' +
            settingsRow('Долларов на счету', '💵 ' + getDollars() + ' $') +
            settingsRow('Куплено товаров', String(getOwnedIds().length)) +
            settingsRow('Файлов и папок', String(fsAllFiles('C:', []).length)) +
            settingsRow('Записей в истории браузера', String((state.browser && state.browser.history ? state.browser.history.length : lsJson(BROWSER_HISTORY_KEY, []).length))) +
            '</div>';
    } else if (tab === 'backup') {
        let used = 0;
        try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('kteos_') === 0) used += (localStorage.getItem(k) || '').length + k.length; } } catch (e) {}
        html += '<div class="settings-card"><h4>💾 Резервное копирование</h4>' +
            settingsRow('Занято данными KteOs', formatSize(used * 2)) +
            settingsRow('Файлов в виртуальной ФС', String(fsAllFiles('C:', []).length)) +
            settingsRow('Сохранённых настроек', String((function () { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { if ((localStorage.key(i) || '').indexOf('kteos_') === 0) n++; } } catch (e) {} return n; })())) +
            '<p style="margin-top:10px;">Резервная копия включает файлы, настройки, обои, историю и закладки браузера, купленные товары и пароль.</p>' +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;"><button onclick="exportBackup()">⬇ Создать резервную копию</button>' +
            '<button class="ghost" onclick="document.getElementById(\'backupFile\').click()">⬆ Восстановить из файла</button>' +
            '<input type="file" id="backupFile" accept=".json,application/json" style="display:none;" onchange="importBackupFile(this)"></div></div>';
        html += '<div class="settings-card"><h4>🧹 Очистка данных</h4>' +
            '<button class="ghost" onclick="clearBrowserHistoryFromSettings()">🧹 Очистить историю браузера</button>' +
            '<button class="ghost" onclick="resetFileSystemFromSettings()">📂 Сбросить файлы к стандартным</button>' +
            '<button class="danger" onclick="deleteAllData()">🗑 Удалить все данные KteOs</button>' +
            '<p style="margin-top:8px;">Перед очисткой рекомендуется создать резервную копию.</p></div>';
    } else if (tab === 'sound') {
        const muted = isMuted();
        html += '<div class="settings-card"><h4>🔊 Звук системы</h4>' +
            settingsRow('Состояние', muted ? pill(false, '🔇 Выключен') : pill(true, '🔊 Включён')) +
            '<label>Громкость: <b id="setVolumeLabel">' + getVolume() + '%</b></label>' +
            '<input type="range" id="setVolume" min="0" max="100" value="' + getVolume() + '" oninput="setVolumeFromSettings(this.value)">' +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;"><button onclick="toggleMute(); renderSettings(\'sound\');">' + (muted ? '🔊 Включить звук' : '🔇 Выключить звук') + '</button>' +
            '<button class="ghost" onclick="testSound()">🎵 Проверить звук</button></div>' +
            '<div class="settings-note">KteOs озвучивает открытие окон, уведомления, клики в калькуляторе и Dollar Clicker. Громкость и mute сохраняются в настройках.</div></div>';
    }
    box.innerHTML = html;
}
function settingsUpdateIfOpen(tab) {
    if (!winState.wnSettings || !winState.wnSettings.open) return;
    if (state.settingsTab === tab || !tab) renderSettings(state.settingsTab);
}
function checkUpdates() {
    toast('У вас установлена последняя версия KteOs 12 · Web Edition 6.0', 'success', 2800);
}
function checkConnectionFromSettings() {
    const old = state.server.available;
    checkServer(true).then(function (ok) {
        if (ok) toast('Соединение установлено: сервер и прокси активны', 'success', 2400);
        else toast(old ? 'Сервер перестал отвечать' : 'Сервер не найден. Запустите KteOs.exe или KteOs.bat', 'error', 3200);
        settingsUpdateIfOpen('internet');
    });
}
function saveSearchEngine(id) {
    if (!SEARCH_ENGINES[id]) return;
    lsSet('kteos_search_engine', id);
    toast('Поисковая система: ' + SEARCH_ENGINES[id].name, 'success', 1800);
    if ($('searchOverlay') && $('searchOverlay').classList.contains('op') && $('searchInput')) renderGlobalSearch($('searchInput').value);
}
function saveWeatherCity() {
    const inp = $('setWeatherCity');
    const city = String(inp ? inp.value : '').trim().slice(0, 80);
    if (!city) { toast('Введите название города', 'warn'); return; }
    lsSet('kteos_weather_city', city);
    state.weather.city = city;
    state.weather.data = null; state.weather.ts = 0;
    refreshWeather(true);
    settingsUpdateIfOpen('internet');
}
function applyWallpaperFromSettings(id) {
    const w = findWallpaper(id);
    if (!isItemOwned(w)) { toast('Сначала купите эти обои в KteStore', 'warn'); return; }
    applyWallpaper(w.id, '');
    toast('Обои применены: ' + w.title, 'success', 1900);
    renderSettings('personalization');
}
function openStoreWallpapers() {
    openApp('store');
    state.storeTab = 'wallpapers';
    lsSet('kteos_store_tab', 'wallpapers');
    renderStore();
}
function applyAccentFromUI(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    setAccent(hex);
    toast('Акцентный цвет обновлён', 'success', 1500);
    renderSettings('personalization');
}
function resetPersonalization() {
    lsDel('kteos_bg'); lsDel('kteos_wallpaper_url'); lsDel('kteos_accent');
    applyWallpaper('wp_aurora', '');
    setAccent('#7c6cff');
    toast('Оформление сброшено', 'success', 1700);
    renderSettings('personalization');
}
function applyCustomWallpaperFromInput() {
    const inp = $('setWallpaperUrl');
    const url = String(inp ? inp.value : '').trim();
    if (!url) { toast('Введите ссылку на изображение', 'warn'); return; }
    if (!/^(https?:\/\/|data:image\/)/i.test(url)) { toast('Ссылка должна начинаться с http:// или https://', 'error', 2600); return; }
    applyWallpaper('custom', url);
    toast('Пользовательские обои применены', 'success', 2000);
    renderSettings('personalization');
}
function applyCustomWallpaperFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    if (!/^image\//i.test(file.type)) { toast('Выберите файл изображения', 'error'); input.value = ''; return; }
    if (file.size > 4 * 1024 * 1024) { toast('Файл слишком большой (максимум 4 МБ)', 'error', 2600); input.value = ''; return; }
    const reader = new FileReader();
    reader.onload = function () {
        const dataUrl = String(reader.result || '');
        try {
            localStorage.setItem('kteos_wallpaper_url', dataUrl);
            localStorage.setItem('kteos_bg', 'custom');
            applyWallpaper('custom', dataUrl);
            toast('Обои загружены и применены', 'success', 2200);
            renderSettings('personalization');
        } catch (err) {
            toast('Не удалось сохранить изображение: недостаточно места в хранилище', 'error', 3200);
        }
        input.value = '';
    };
    reader.onerror = function () { toast('Не удалось прочитать файл', 'error'); input.value = ''; };
    reader.readAsDataURL(file);
}
function saveUserName() {
    const inp = $('setUserName');
    const name = String(inp ? inp.value : '').trim().slice(0, 24);
    if (!name) { toast('Имя не может быть пустым', 'warn'); return; }
    lsSet('kteos_account', name);
    if ($('menuUser')) $('menuUser').textContent = name;
    if ($('menuUserBottom')) $('menuUserBottom').textContent = name;
    if ($('lockUser')) $('lockUser').textContent = name;
    toast('Имя пользователя сохранено: ' + name, 'success', 1900);
    renderSettings('account');
}
function changePassword() {
    const oldPass = getLockPassword();
    const oldInp = $('setOldPass'), p1 = $('setNewPass'), p2 = $('setNewPass2');
    if (oldPass) {
        if (!oldInp || oldInp.value !== oldPass) { toast('Текущий пароль введён неверно', 'error', 2400); return; }
    }
    const n1 = p1 ? p1.value : '', n2 = p2 ? p2.value : '';
    if (!n1) { toast('Введите новый пароль. Чтобы снять пароль, используйте отдельную кнопку.', 'warn', 2600); return; }
    if (n1.length > 64) { toast('Пароль слишком длинный (максимум 64 символа)', 'warn'); return; }
    if (n1 !== n2) { toast('Пароли не совпадают', 'error', 2200); return; }
    lsSet('kteos_lock', n1);
    toast(oldPass ? 'Пароль изменён' : 'Пароль установлен и будет запрашиваться при входе', 'success', 2600);
    playTone(760, 0.08);
    renderSettings('account');
}
function removePassword() {
    const oldPass = getLockPassword();
    if (!oldPass) { toast('Пароль не установлен', 'info'); return; }
    const cur = window.prompt('Введите текущий пароль, чтобы снять защиту:');
    if (cur === null) return;
    if (cur !== oldPass) { toast('Неверный пароль', 'error', 2200); return; }
    lsDel('kteos_lock');
    toast('Пароль снят', 'success', 2000);
    renderSettings('account');
}
function setVolumeFromSettings(val) {
    setVolume(val);
    if ($('setVolumeLabel')) $('setVolumeLabel').textContent = getVolume() + '%';
}
function testSound() {
    playTone(523, 0.12, 0.06);
    setTimeout(function () { playTone(659, 0.12, 0.06); }, 130);
    setTimeout(function () { playTone(784, 0.18, 0.06); }, 260);
    toast(isMuted() ? 'Звук выключен — включите его, чтобы услышать сигнал' : 'Проигрывается тестовый сигнал', 'info', 1800);
}
function exportBackup() {
    try {
        const data = {};
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.indexOf('kteos_') === 0) data[k] = localStorage.getItem(k);
        }
        const backup = { app: 'KteOs 12', format: 'kteos-backup', version: '6.0', exportedAt: new Date().toISOString(), data: data };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const d = new Date();
        a.href = url; a.download = 'kteos-backup-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        toast('Резервная копия создана: ' + a.download, 'success', 2600);
    } catch (e) { toast('Не удалось создать резервную копию', 'error', 2600); }
}
function importBackupFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
        try {
            const parsed = JSON.parse(String(reader.result || ''));
            const data = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' ? parsed.data : (parsed && typeof parsed === 'object' ? parsed : null);
            if (!data) throw new Error('bad format');
            const keys = Object.keys(data).filter(function (k) { return k.indexOf('kteos_') === 0 && (typeof data[k] === 'string' || typeof data[k] === 'number' || typeof data[k] === 'boolean'); });
            if (!keys.length) throw new Error('no keys');
            if (!window.confirm('Восстановить резервную копию (' + keys.length + ' записей)? Текущие данные KteOs будут заменены.')) { input.value = ''; return; }
            clearKteosKeys();
            keys.forEach(function (k) { try { localStorage.setItem(k, String(data[k])); } catch (e) {} });
            toast('Резервная копия восстановлена. Перезагрузка…', 'success', 1800);
            setTimeout(function () { location.reload(); }, 700);
        } catch (e) {
            toast('Некорректный файл резервной копии KteOs', 'error', 2800);
            input.value = '';
        }
    };
    reader.onerror = function () { toast('Не удалось прочитать файл', 'error'); input.value = ''; };
    reader.readAsText(file);
}
function clearBrowserHistoryFromSettings() {
    if (!window.confirm('Очистить историю браузера и недавние сайты?')) return;
    const b = browserEnsureState();
    b.history = [];
    lsJsonSet(BROWSER_HISTORY_KEY, b.history);
    browserRefreshStartPages();
    renderStartMenu();
    toast('История браузера очищена', 'success', 1900);
    renderSettings('backup');
}
function resetFileSystemFromSettings() {
    if (!window.confirm('Сбросить виртуальную файловую систему к стандартным файлам? Ваши файлы будут удалены.')) return;
    fsData = fsDefault();
    fsSave();
    state.explorer = { path: 'C:', history: ['C:'], index: 0, selected: null };
    syncExplorerHistoryVars();
    notepadState.path = null;
    if (winState.wnExplorer && winState.wnExplorer.open) renderExplorer('C:');
    toast('Файловая система восстановлена к стандартной', 'success', 2400);
    renderSettings('backup');
}
function initSettingsEvents() {
    const tabs = $('settingsTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
        const btn = e.target.closest('.settings-tab');
        if (btn) settingsSelectTab(btn.getAttribute('data-tab'));
    });
}

/* ==========================================================================
   Инициализация и глобальные события
   ========================================================================== */
function setupDesktopForSession() {
    renderDesktopIcons();
    updateTaskbar();
    updateClocks();
    updateSysGadget();
    updateDollarUI();
    syncSoundUI();
    updateNetworkUI();
    state.focusedWin = null;
}
function bindGlobalEvents() {
    // Клик по экрану загрузки пропускает его.
    if ($('bootScreen')) $('bootScreen').addEventListener('click', function () { if (!state.booted) skipBoot(); });
    const recIn = $('recoveryCmdInput');
    if (recIn) recIn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const v = recIn.value;
            recIn.value = '';
            runRecoveryCommand(v);
        }
    });
    // Запрет перехода браузера при перетаскивании файлов в окно.
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    document.addEventListener('keydown', function (e) {
        if (!state.booted) {
            if (e.key === 'Enter' || e.key === ' ') {
                if ($('bootScreen') && $('bootScreen').classList.contains('op')) { e.preventDefault(); skipBoot(); }
            }
            return;
        }
        const key = String(e.key || '');
        const low = key.toLowerCase();
        if (e.key === 'Escape') {
            const searchOpen = $('searchOverlay') && $('searchOverlay').classList.contains('op');
            const anyOpen = searchOpen || ($('startMenu') && $('startMenu').classList.contains('op')) || ($('quickPanel') && $('quickPanel').classList.contains('op')) || document.querySelector('.cm.sh') || ($('browserMenu') && $('browserMenu').classList.contains('op'));
            if (anyOpen) {
                if (searchOpen) hideSearch(); else closeAllPopups();
            }
            return;
        }
        if (e.ctrlKey && !e.altKey && !e.shiftKey && low === 'f') {
            e.preventDefault();
            showSearch('');
            return;
        }
        // Горячие клавиши калькулятора, когда его окно активно.
        if (state.focusedWin === 'wnCalc' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
            let k = null;
            if (/^[0-9]$/.test(key)) k = key;
            else if (key === '.' || key === ',') k = '.';
            else if (key === '+') k = '+';
            else if (key === '-') k = '−';
            else if (key === '*' || key === 'x' || key === 'X') k = '×';
            else if (key === '/') k = '÷';
            else if (key === '%') k = '%';
            else if (key === 'Enter' || key === '=') k = '=';
            else if (key === 'Backspace') k = '⌫';
            else if (key === 'Escape' || key === 'Delete' || low === 'c') k = 'C';
            if (k !== null) {
                e.preventDefault();
                calcKey(k);
                playTone(520, 0.03, 0.025);
            }
        }
        // Ctrl+T / Ctrl+W / Ctrl+L / Ctrl+R работают, когда фокус не внутри iframe браузера.
        if (state.focusedWin === 'wnBrowser' && e.ctrlKey && !e.altKey && !e.shiftKey) {
            if (low === 't') { e.preventDefault(); browserNewTabWithFocus(); }
            else if (low === 'w') { e.preventDefault(); const t = browserGetActiveTab(); if (t) browserCloseTab(t.id); }
            else if (low === 'l') { e.preventDefault(); browserFocusAddress(); }
            else if (low === 'r') { e.preventDefault(); browserReload(); }
        }
    });

    // Периодические задачи: диспетчер задач и обновление интерфейса.
    setInterval(function () {
        if (!state.booted || document.hidden) return;
        if (winState.wnTaskmgr && winState.wnTaskmgr.open) renderTaskmgr();
    }, 1800);
    setInterval(function () { if (state.booted) refreshWeather(false); }, 15 * 60 * 1000);
    setInterval(function () {
        // Поддержка актуального состояния погоды при смене города из терминала/настроек.
        if (state.booted && state.weather.data && state.weather.city !== (state.weather.data.city || '')) {
            // Города могут называться по-разному (Moscow / Москва), поэтому не сбрасываем данные принудительно.
        }
    }, 60000);
}
function initCore() {
    try {
        fixLegacyKeys();
        browserEnsureState();
        state.browser._statusSig = browserStatusSignature();
        state.storeTab = lsGet('kteos_store_tab', 'games') || 'games';
        if (['games', 'elberros', 'apps', 'wallpapers'].indexOf(state.storeTab) < 0) state.storeTab = 'games';
        initWallpaper();
        initBrightness();
        syncSoundUI();
        initWindows();
        renderDesktopIcons();
        initDesktopInteractions();
        initTaskbarAndSearch();
        initExplorerEvents();
        initStoreEvents();
        initBrowserEvents();
        initSettingsEvents();
        syncExplorerHistoryVars();
        bindGlobalEvents();
        startNetworkLoop();
        updateClocks();
        updateSysGadget();
        updateDollarUI();
        setInterval(updateClocks, 1000);
        setInterval(updateSysGadget, 2000);
        initBattery();
        runBootSequence();
    } catch (err) {
        // Если инициализация частично не удалась, всё равно показываем рабочий стол.
        try { console.error('KteOs init error:', err); } catch (e) {}
        state.booted = true;
        const boot = $('bootScreen');
        if (boot) boot.classList.remove('op');
        updateTaskbar();
        updateClocks();
        toast('Ошибка инициализации KteOs: ' + (err && err.message ? err.message : err), 'error', 5000);
    }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCore);
else initCore();

/* ==========================================================================
   Конец app.js — KteOs 12 Web Edition 6.0
   ========================================================================== */
