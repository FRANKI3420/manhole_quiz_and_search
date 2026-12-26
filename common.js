// common.js — 全ページ共通のデータ層（記録の読み込み・所持判定・統計の折り畳み）
// 各ページは事前に userStats（localStorageの内容）をグローバルに用意すること。
// ※ localStorage のキーと保存形式は変更しない。

// カードの所持状態を「ID優先」で取得する。
// 1. ID単体(card.id) -> 2. ID付き旧キー(city (id)) -> 3. 市区町村名のみ の順で検索
function getCardStat(card) {
    if (!card) return null;
    const fullKey = `${card.city} (${card.id})`;
    return userStats[card.id] || userStats[fullKey] || userStats[card.city] || null;
}

// 統計セクションの開閉トグル
function toggleStatsSection(id, btn) {
    const el = document.getElementById(id);
    if (!el) return;
    const isOpen = el.style.display !== 'none';
    el.style.display = isOpen ? 'none' : '';
    if (btn) btn.textContent = isOpen ? '開く ▼' : '閉じる ▲';
}

// 記録キー（またはレコード内の id）がカードに対応するか判定する（カレンダー等のキー照合用）
function statKeyMatchesCard(key, stat, card) {
    if (!card) return false;
    const fullKey = `${card.city} (${card.id})`;
    return key === fullKey || key === card.city || key === card.id ||
        !!(stat && (stat.id === fullKey || stat.id === card.id));
}

// 都道府県別の総数・取得数を集計する
function computePrefCounts() {
    const prefStats = {};
    masterData.forEach(card => {
        if (!prefStats[card.pref]) prefStats[card.pref] = { total: 0, collected: 0 };
        prefStats[card.pref].total++;
        if (getCardStat(card)?.collected) prefStats[card.pref].collected++;
    });
    return prefStats;
}

// 弾数別の総数・取得数を集計する（最大の弾番号も返す）
function computeEditionCounts() {
    const edStats = {};
    let maxEdNum = 0;
    masterData.forEach(card => {
        const edNum = parseInt(card.edition.replace(/[^0-9]/g, ''));
        if (isNaN(edNum)) return;
        if (edNum > maxEdNum) maxEdNum = edNum;
        const edStr = card.edition;
        if (!edStats[edStr]) edStats[edStr] = { total: 0, collected: 0, num: edNum };
        edStats[edStr].total++;
        if (getCardStat(card)?.collected) edStats[edStr].collected++;
    });
    return { edStats, maxEdNum };
}

// localStorage から収集記録を読み込む（全ページ共通の読み込み口）
function loadUserStats() {
    try {
        return JSON.parse(localStorage.getItem('manhole_collection')) || {};
    } catch (e) {
        return {};
    }
}

// 取得率（%）を切り捨てで返す。total が 0 のときは 0
function ratePercent(collected, total) {
    return total > 0 ? Math.floor((collected / total) * 100) : 0;
}

// 取得率の色（全ページ共通）。虹色グラデーション：低いほど青、高いほど赤（青→青緑→緑→黄緑→黄→橙→赤）
function rateColor(percent) {
    const stops = [
        [1, 230, 75, 55],
        [11, 212, 72, 52],
        [21, 168, 62, 38],
        [31, 125, 52, 42],
        [41, 75, 62, 42],
        [51, 45, 92, 48],
        [71, 28, 88, 50],
        [100, 0, 70, 50]
    ];
    if (percent <= stops[0][0]) {
        const s = stops[0];
        return `hsl(${s[1]}, ${s[2]}%, ${s[3]}%)`;
    }
    for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i], b = stops[i + 1];
        if (percent <= b[0]) {
            const t = (percent - a[0]) / (b[0] - a[0]);
            const h = a[1] + (b[1] - a[1]) * t;
            const s = a[2] + (b[2] - a[2]) * t;
            const l = a[3] + (b[3] - a[3]) * t;
            return `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
        }
    }
    const s = stops[stops.length - 1];
    return `hsl(${s[1]}, ${s[2]}%, ${s[3]}%)`;
}

// --- 配布状況（配布終了・中止中・在庫なし）---
// status.json（anythingsearch.info の在庫状況を基に作成）を読み込む。
// データが無いカードは配布中として扱う。
let cardStatusData = {};
let cardStatusUpdated = '';
const CARD_STATUS_LABELS = { ended: '配布終了', suspended: '中止中', out_of_stock: '在庫なし' };
const CARD_STATUS_COLORS = { ended: '#ff6b6b', suspended: '#ffa94d', out_of_stock: '#ffd43b' };

async function loadCardStatus() {
    try {
        const res = await fetch('status.json');
        const json = await res.json();
        cardStatusData = json.cards || {};
        cardStatusUpdated = json.updated || '';
    } catch (e) {
        cardStatusData = {};
    }
}

function getCardStatus(card) {
    return card ? (cardStatusData[card.id] || null) : null;
}

// --- トースト通知（alert の置き換え） ---
// type: 'info'（既定）/ 'success' / 'error'。連続表示は積み替え（前の表示を置き換える）。
let mhToastTimer = null;
function showToast(message, type) {
    let container = document.getElementById('mhToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'mhToastContainer';
        (document.body || document.documentElement).appendChild(container);
    }
    container.innerHTML = '';
    const toast = document.createElement('div');
    toast.className = 'mh-toast' + (type && type !== 'info' ? ` mh-toast--${type}` : '');
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    container.appendChild(toast);
    // 次フレームで .show を付けてふわっと表示
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
    if (mhToastTimer) clearTimeout(mhToastTimer);
    mhToastTimer = setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300);
    }, 3200);
}
