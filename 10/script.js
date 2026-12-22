// --- 全域變數 ---
let g_allScenarioResults = null;
let g_simulationAborted = false; 
let g_isPreviewMode = false;
// 使用者在自訂路徑選過的項目。畫面上的選單會隨價格/星數重建，因此以這份紀錄為準：
// 選項暫時消失時畫面顯示自動，選項回來後恢復原本的選擇。
let g_savedCustomPath = { initialJump: 'auto', recoveryJump: 'auto', starMethods: {}, recMethods: {} };
let g_calcContext = null; // 本次計算結果所對應的裝備等級/起始星/目標星（避免算完後改選單造成結果錯配）

// 屬性與攻擊力累積表
const STAR_STATS = {
    '250': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[57,14],[74,29],[91,45],[108,62],[125,80],[142,99],[159,120],[159,143],[159,168],[159,195],[159,223],[159,252],[159,282],[159,313],[159,345]],
    '200': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[55,12],[70,25],[85,39],[100,54],[115,70],[130,87],[145,106],[145,127],[145,150],[145,175],[145,201],[145,228],[145,256],[145,285],[145,315]],
    '160': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[53,10],[66,21],[79,33],[92,46],[105,60],[118,75],[131,92],[131,111],[131,132],[131,155],[131,179],[131,204],[131,230],[131,257],[131,285]],
    '150': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[51,9],[62,19],[73,30],[84,42],[95,55],[106,69],[117,85],[117,103],[117,123],[117,145],[117,168],[117,192],[117,217],[117,243],[117,270]],
    '140': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[49,8],[58,17],[67,27],[76,38],[85,50],[94,63],[103,78],[103,95],[103,114],[103,135],[103,157],[103,180],[103,204],[103,229],[103,255]],
    '130': [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[13,0],[16,0],[19,0],[22,0],[25,0],[28,0],[31,0],[34,0],[37,0],[40,0],[47,7],[54,15],[61,24],[68,34],[75,45]]
};

// 原始機率表
const baseStarProbabilities = [
    { success: 0.95, destroy: 0.0, keep: 0.05 }, { success: 0.90, destroy: 0.0, keep: 0.10 },
    { success: 0.85, destroy: 0.0, keep: 0.15 }, { success: 0.85, destroy: 0.0, keep: 0.15 },
    { success: 0.80, destroy: 0.0, keep: 0.20 }, { success: 0.75, destroy: 0.0, keep: 0.25 },
    { success: 0.70, destroy: 0.0, keep: 0.30 }, { success: 0.65, destroy: 0.0, keep: 0.35 },
    { success: 0.60, destroy: 0.0, keep: 0.40 }, { success: 0.55, destroy: 0.0, keep: 0.45 },
    { success: 0.50, destroy: 0.0, keep: 0.50 }, { success: 0.45, destroy: 0.0, keep: 0.55 },
    { success: 0.40, destroy: 0.0, keep: 0.60 }, { success: 0.35, destroy: 0.0, keep: 0.65 },
    { success: 0.30, destroy: 0.0, keep: 0.70 }, { success: 0.30, destroy: 0.021, keep: 0.679 },
    { success: 0.30, destroy: 0.021, keep: 0.679 }, { success: 0.15, destroy: 0.068, keep: 0.782 },
    { success: 0.12, destroy: 0.082, keep: 0.798 }, { success: 0.10, destroy: 0.090, keep: 0.810 },
    { success: 0.30, destroy: 0.105, keep: 0.595 }, { success: 0.20, destroy: 0.115, keep: 0.685 },
    { success: 0.175, destroy: 0.1225, keep: 0.7025 }, { success: 0.085, destroy: 0.180, keep: 0.735 },
    { success: 0.085, destroy: 0.180, keep: 0.735 }, { success: 0.080, destroy: 0.180, keep: 0.740 },
    { success: 0.070, destroy: 0.186, keep: 0.744 }, { success: 0.050, destroy: 0.190, keep: 0.760 },
    { success: 0.030, destroy: 0.194, keep: 0.776 }, { success: 0.010, destroy: 0.198, keep: 0.792 },
];

// 遊戲機率表與下方規則不符的星等，直接採用遊戲實測值（比規則結果差 0.0001%）
const GAME_PROB_OVERRIDES = {
    22: { keep: 0.69505,  destroy: 0.1212   }, // 遊戲：18.375% / 69.505% / 12.12%
    25: { keep: 0.736782, destroy: 0.179218 }, // 遊戲：8.40% / 73.6782% / 17.9218%
};

// 已套用「刪除星力捕捉，成功率永久 1.05 倍」的新機率表
// 成功率 ×1.05，失敗(維持)與破壞依比例扣減。遊戲的機率表只存到 0.0001%（百分比小數第 4 位），
// 實測規則：失敗率四捨五入到 0.0001%，破壞率 = 100% − 成功 − 失敗（18/21/23★ 截圖驗證）
const starProbabilities = baseStarProbabilities.map((p, n) => {
    const newSuccess = Math.min(1.0, p.success * 1.05);
    if (GAME_PROB_OVERRIDES[n]) return { success: newSuccess, ...GAME_PROB_OVERRIDES[n] };
    if (p.destroy === 0) return { success: newSuccess, destroy: 0, keep: Math.max(0, 1.0 - newSuccess) };
    const scale = (1.0 - newSuccess) / (1.0 - p.success);
    const newKeep = Math.round(p.keep * scale * 1e6 + 1e-6) / 1e6; // 加微小值避免 .5 剛好被浮點誤差捨掉（如 21★ 67.64375%）
    return {
        success: newSuccess,
        destroy: Math.max(0, 1.0 - newSuccess - newKeep),
        keep: newKeep
    };
});

// 痕跡完全修復費用表 TRACE_RECOVERY_COSTS：由強化費用推導，定義在下方 enhancementCosts 之後

function getTraceMesos(traceStar, equipLevel, traceDiscount = false) {
    const entry = TRACE_RECOVERY_COSTS[traceStar];
    if (!entry) return Infinity;
    const levelKey = String(equipLevel);
    let cost = Infinity;
    if (entry.mesos[levelKey] !== undefined) {
        cost = entry.mesos[levelKey];
    } else {
        const keys = Object.keys(entry.mesos).map(Number).sort((a, b) => a - b);
        const lvl = parseInt(levelKey, 10);
        if (lvl < keys[0]) return Infinity;
        const fallback = keys.filter(k => k <= lvl).at(-1) ?? keys[0];
        cost = entry.mesos[fallback];
    }
    if (cost !== Infinity && traceDiscount) {
        cost = Math.round(cost * 0.8);
    }
    return cost;
}

// 成本表
const enhancementCosts = {
    '130': [62000, 123100, 184100, 245100, 306100, 367200, 428200, 489200, 550300, 611300, 2495300, 5738100, 10449700, 17398100, 30754400, 19586000, 23069100, 26918600, 31149300, 35776100],
    '140': [77200, 153400, 229700, 305900, 382100, 458300, 534600, 610800, 687000, 763200, 3116400, 7166500, 13051200, 21729500, 38411200, 39138900, 48020200, 61127200, 172905500, 297882700, 50974700, 92474100, 65166700, 73102200, 81620200, 90737500, 100471000, 110837000, 121851900, 133531800],
    '150': [94800, 188500, 282300, 376000, 469800, 563500, 657300, 751000, 844800, 938500, 3832800, 8814200, 16052200, 26726100, 47243900, 48139000, 59062500, 75183500, 212666000, 366382500, 62696400, 113738800, 80152000, 89912300, 100389000, 111603000, 123574700, 136324400, 149872300, 164238100],
    '160': [103300, 205700, 308100, 410500, 512900, 615300, 717700, 820100, 922500, 1024900, 4186200, 9627300, 17533100, 29191900, 51602800, 52580400, 64511800, 82120200, 232287800, 400187200, 76090000, 138036600, 97274600, 109120000, 121834900, 135444400, 149973700, 165447100, 181889200, 199324000],
    '200': [111600, 222700, 333900, 445000, 556100, 667200, 778300, 889400, 1000500, 1111600, 4541900, 10445800, 19024100, 31674800, 55992100, 57052900, 69999400, 89105700, 252047900, 434230400, 148612400, 269601800, 189988600, 213124000, 237957700, 264539000, 292916400, 323138000, 355251400, 389303700],
    '250': [217500, 434600, 651600, 868600, 1085600, 1302600, 1519600, 1736600, 1953700, 2170700, 8870300, 20401400, 37156000, 61864300, 109359100, 111431000, 136717000, 174034100, 492280600, 848105800, 387009800, 438804400, 494760300, 555008800, 619680000, 688902000, 762801400, 841503600, 925132300, 1013810000],
};

// 計算單次強化費用（支援活動7折與VIP折扣相乘，以及防爆費用計算）
function getStepEnhancementCost(equipLevel, n, costDiscount, vipDiscount, preventDestruction = false) {
    const baseCost = enhancementCosts[equipLevel]?.[n];
    if (baseCost === undefined) return undefined;

    // 計算折扣倍率：VIP (僅 0~16 星有效) 與 活動 30% 折扣「相乘」
    let multiplier = 1.0;
    if (n <= 16 && vipDiscount > 0) {
        multiplier *= (1 - vipDiscount);
    }
    if (costDiscount) {
        multiplier *= 0.70;
    }

    // 折扣後的基本費用（無條件進位至個位數；加上 1e-9 避免浮點數誤差如 100.00000000001 被多進位）
    const discountedBase = Math.ceil(baseCost * multiplier - 1e-9);

    // 若勾選防爆 (15~17星)：遊戲機制為「折扣後費用 + 2倍原價」(防爆額外收的200%不吃折扣)
    if (preventDestruction) {
        return discountedBase + (baseCost * 2);
    }
    return discountedBase;
}

// 痕跡完全修復：需備用裝備數
const TRACE_RECOVERY_EQUIPS = { 15: 1, 16: 1, 17: 1, 18: 1, 19: 2, 20: 2, 21: 3, 22: 4 };
// 支援痕跡完全修復的裝備等級（130 等不支援）
const TRACE_SUPPORTED_LEVELS = ['140', '150', '160', '200', '250'];

/**
 * 痕跡楓幣費 = 從 12★ 衝到目標星的期望強化費用（官方推導方式），條件：
 *   成功率 ×1.05、破壞機率 -30%（依比例壓縮）、強化費用 7 折、15~17★ 開防爆（防爆費 = 基礎價 ×2，不打折）、
 *   破壞後回到 12★；結果無條件進位到 3 位有效數字。
 *   12>13 ~ 19>20 用目前的強化費用；20>21、21>22 一律用除數 150 的基礎價（1000 + 等級³ × (星+1)^2.7 ÷ 150）。
 * 驗證：舊官方公告 140~250 等 15~22★ 共 40 格全數吻合；現行 250 等 20★ 229 億、22★ 414 億與遊戲一致。
 */
function computeTraceRecoveryMesos(equipLevel) {
    const L = Number(equipLevel);
    const costs = enhancementCosts[equipLevel];
    const ceilSig3 = x => {
        const unit = 10 ** (Math.floor(Math.log10(x)) - 2);
        return Math.round(Math.ceil(x / unit - 1e-9) * unit); // 減微小值避免浮點誤差多進一位
    };
    const result = {};
    let E = 0; // 從 12★ 到目前星數的期望費用
    for (let n = 12; n <= 21; n++) {
        const { success: p, destroy: d } = baseStarProbabilities[n];
        const safeguard = n >= 15 && n <= 17;
        const baseCost = n >= 20
            ? Math.round((1000 + L ** 3 * (n + 1) ** 2.7 / 150) / 100) * 100
            : costs[n];
        const pEff = p * 1.05;
        const dEff = safeguard ? 0 : d * 0.7 * ((1 - pEff) / (1 - p));
        const cost = baseCost * (safeguard ? 2.7 : 0.7);
        E = E * (1 + dEff / pEff) + cost / pEff;
        if (n + 1 >= 15) result[n + 1] = ceilSig3(E);
    }
    return result;
}

const TRACE_RECOVERY_COSTS = {};
TRACE_SUPPORTED_LEVELS.forEach(level => {
    const mesosByStar = computeTraceRecoveryMesos(level);
    Object.entries(TRACE_RECOVERY_EQUIPS).forEach(([star, equips]) => {
        TRACE_RECOVERY_COSTS[star] ??= { equips, mesos: {} };
        TRACE_RECOVERY_COSTS[star].mesos[level] = mesosByStar[star];
    });
});

// ── 使用者修改的基礎數據 ──
// 只存「有修改的項目」，計算函式完全不用改：每次開始計算前先把上面的表還原成預設值，再套用修改。
// key 格式：succ-星 / dest-星（單位 %）、equips-星、cost-等級-星、mesos-等級-星
const BASE_DATA_KEY = 'starforceBaseDataOverrides_v1';
const DEFAULT_BASE_DATA = JSON.parse(JSON.stringify({
    probs: starProbabilities, costs: enhancementCosts, trace: TRACE_RECOVERY_COSTS
}));
const BASE_DATA_ENABLED_KEY = 'starforceBaseDataEnabled_v1';
let g_baseDataEnabled = localStorage.getItem(BASE_DATA_ENABLED_KEY) === '1'; // 未啟用時保留填過的內容，但一律用預設值計算
let g_baseDataOverrides = {};
try {
    g_baseDataOverrides = JSON.parse(localStorage.getItem(BASE_DATA_KEY)) || {};
} catch (e) {
    console.warn('基礎數據修改內容讀取失敗，改用預設值', e);
}

// 15★ 以下不會破壞，不開放修改破壞率
Object.keys(g_baseDataOverrides).forEach(key => {
    if (key.startsWith('dest-') && Number(key.slice(5)) < 15) delete g_baseDataOverrides[key];
});

function saveBaseDataOverrides() {
    if (Object.keys(g_baseDataOverrides).length === 0) localStorage.removeItem(BASE_DATA_KEY);
    else localStorage.setItem(BASE_DATA_KEY, JSON.stringify(g_baseDataOverrides));
}

function applyBaseDataOverrides() {
    const o = g_baseDataEnabled ? g_baseDataOverrides : {};
    DEFAULT_BASE_DATA.probs.forEach((def, n) => {
        const success = o[`succ-${n}`] !== undefined ? o[`succ-${n}`] / 100 : def.success;
        const destroy = o[`dest-${n}`] !== undefined ? o[`dest-${n}`] / 100 : def.destroy;
        const modified = success !== def.success || destroy !== def.destroy;
        starProbabilities[n] = modified && success + destroy <= 1 + 1e-9
            ? { success, destroy, keep: Math.max(0, 1 - success - destroy) }
            : { ...def };
    });
    Object.entries(DEFAULT_BASE_DATA.costs).forEach(([level, costs]) => {
        enhancementCosts[level] = costs.map((cost, n) => o[`cost-${level}-${n}`] ?? cost);
    });
    Object.entries(DEFAULT_BASE_DATA.trace).forEach(([star, def]) => {
        const mesos = {};
        Object.keys(def.mesos).forEach(level => { mesos[level] = o[`mesos-${level}-${star}`] ?? def.mesos[level]; });
        TRACE_RECOVERY_COSTS[star] = { equips: o[`equips-${star}`] ?? def.equips, mesos };
    });
}

// 會影響指定裝備等級計算結果的修改項目
function getBaseDataOverrideKeys(equipLevel) {
    if (!g_baseDataEnabled) return [];
    const hasTrace = TRACE_SUPPORTED_LEVELS.includes(String(equipLevel));
    return Object.keys(g_baseDataOverrides).filter(key => {
        const [kind, level] = key.split('-');
        if (kind === 'cost' || kind === 'mesos') return level === String(equipLevel);
        return kind !== 'equips' || hasTrace;
    });
}

const SETTINGS_KEY = 'starforceSimulatorSettings_v6';

const DEFAULT_SETTINGS = {
    equipLevel: "200",
    startStar: "0",
    targetStar: "23",
    compensationPrice: "2500000000",
    vipDiscount: "0",
    costDiscount: false,
    guaranteedSuccess: false,
    reduceDestruction: false,
    traceDiscount: false,
    disableCoupons: false,
    disableHighCoupons: false,
    disableSpecialCoupons: true,
    exchangeRate: "25000000",
    ratioMain: "2",
    ratioVice: "10",
    coupons: {
        "10": "4429999", "11": "2699999", "12": "3999999", "13": "3944444", "14": "4444444",
        "15": "36399999", "16": "229999998", "17": "1319999998", "18": "2429988876",
        "19": "3829999999", "20": "19898888888", "21": "", "22": "", "23": ""
    },
    specialCoupons: {
        "limit-21": "", "limit-22": "", "limit-23": "", "limit-24": "", "limit-25": "",
        "limit-50-23": "", "limit-50-24": "", "limit-50-25": "", "limit-50-26": "",
        "limit-30-23": "", "limit-30-24": "", "limit-30-25": "", "limit-30-26": "",
        "append-23": ""
    },
    customPath: {
        version: 2,
        enabled: true,
        initialJump: "auto",
        recoveryJump: "auto",
        starMethods: {}, // 未列出的星等一律視為 auto
        recMethods: {}
    }
};

// 舊版（無 version）儲存的自訂路徑若仍是當時的預設值，或從未啟用過，代表使用者沒有自己調整過，
// 改用新的自動預設；只要有任何一項調整過就完全保留。
function migrateCustomPath(customPath) {
    if (!customPath || customPath.version >= 2) return customPath;
    const starMethods = customPath.starMethods || {};
    const recMethods = customPath.recMethods || {};
    const OLD_DEFAULT_FULL_REC = ['20', '21', '22'];

    const neverBuilt = !customPath.enabled && Object.keys(starMethods).length === 0;
    const isOldDefault = customPath.initialJump === 'coupon_19'
        && customPath.recoveryJump === 'coupon_19'
        && Object.values(starMethods).every(v => v === 'no_prev')
        && Object.entries(recMethods).every(([n, v]) => v === (OLD_DEFAULT_FULL_REC.includes(n) ? 'full' : 'auto'));

    return (neverBuilt || isOldDefault)
        ? { ...DEFAULT_SETTINGS.customPath, enabled: customPath.enabled }
        : customPath;
}

function getSettingsObject() {
    const settings = {
        equipLevel: document.getElementById('equip-level').value,
        startStar: document.getElementById('start-star').value, 
        targetStar: document.getElementById('target-star').value,
        compensationPrice: document.getElementById('compensation-price').value,
        vipDiscount: document.getElementById('vip-discount').value,
        numSimulations: document.getElementById('num-simulations').value,
        timeoutSeconds: document.getElementById('timeout-seconds').value,
        costDiscount: document.getElementById('cost-discount-event').checked,
        guaranteedSuccess: document.getElementById('guaranteed-success-event').checked,
        reduceDestruction: document.getElementById('reduce-destruction-event').checked,
        traceDiscount: document.getElementById('trace-discount-event').checked, // 讀取痕跡8折勾選狀態
        disableCoupons: document.getElementById('disable-coupons-event').checked,
        disableHighCoupons: document.getElementById('disable-high-coupons-event').checked,
        disableSpecialCoupons: document.getElementById('disable-special-coupons-event').checked,
        exchangeRate: document.getElementById('exchange-rate').value,
        ratioMain: document.getElementById('ratio-main').value,
        ratioVice: document.getElementById('ratio-vice').value,
        coupons: {},
        specialCoupons: {}
    };
    for (let i = 10; i <= 23; i++) { 
        const input = document.getElementById(`coupon-${i}`);
        if(input) settings.coupons[i] = input.value;
    }
    const spIds = [
        'limit-21', 'limit-22', 'limit-23', 'limit-24', 'limit-25', 
        'limit-50-23', 'limit-50-24', 'limit-50-25', 'limit-50-26',              
        'limit-30-23', 'limit-30-24', 'limit-30-25', 'limit-30-26',              
        'append-23'
    ];
    spIds.forEach(id => {
        const input = document.getElementById(`sp-coupon-${id}`);
        if(input) settings.specialCoupons[id] = input.value;
    });

    const customPath = {
        version: 2,
        enabled: document.getElementById('enable-custom-path')?.checked || false,
        initialJump: g_savedCustomPath.initialJump,
        recoveryJump: g_savedCustomPath.recoveryJump,
        starMethods: { ...g_savedCustomPath.starMethods },
        recMethods: { ...g_savedCustomPath.recMethods }
    };
    settings.customPath = customPath;

    return settings;
}

function saveSettings() {
    if (g_isPreviewMode) return; 
    const settings = getSettingsObject();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function applySettingsToUI(settings, dom) {
    const fields = ['equipLevel', 'startStar', 'compensationPrice', 'exchangeRate', 'vipDiscount', 'numSimulations', 'timeoutSeconds']; 
    fields.forEach(field => {
        const key = `${field}Input` in dom ? `${field}Input` : `${field}Select`;
        if (settings[field] !== undefined && dom[key]) dom[key].value = settings[field];
    });

    if(settings.ratioMain !== undefined && dom.ratioMain) dom.ratioMain.value = settings.ratioMain;
    if(settings.ratioVice !== undefined && dom.ratioVice) dom.ratioVice.value = settings.ratioVice;

    const checkboxFields = ['costDiscount', 'guaranteedSuccess', 'reduceDestruction', 'traceDiscount', 'disableCoupons', 'disableHighCoupons', 'disableSpecialCoupons'];
    checkboxFields.forEach(field => {
        if (typeof settings[field] === 'boolean') {
            const checkboxKey = `${field}Checkbox`;
            if(dom[checkboxKey]) dom[checkboxKey].checked = settings[field];
        }
    });

    if (settings.coupons) {
        for (let i = 10; i <= 23; i++) { 
            const input = document.getElementById(`coupon-${i}`);
            if (input && settings.coupons[i] !== undefined) input.value = settings.coupons[i];
        }
    }
    
    if (settings.specialCoupons) {
        const spIds = [
            'limit-21', 'limit-22', 'limit-23', 'limit-24', 'limit-25',
            'limit-50-23', 'limit-50-24', 'limit-50-25', 'limit-50-26',
            'limit-30-23', 'limit-30-24', 'limit-30-25', 'limit-30-26',
            'append-23'
        ];
        spIds.forEach(id => {
            const input = document.getElementById(`sp-coupon-${id}`);
            if (input && settings.specialCoupons[id] !== undefined) input.value = settings.specialCoupons[id];
        });
    }

    if (settings.customPath) {
        const cp = settings.customPath;
        g_savedCustomPath = {
            initialJump: cp.initialJump || 'auto',
            recoveryJump: cp.recoveryJump || 'auto',
            starMethods: { ...cp.starMethods },
            recMethods: { ...cp.recMethods }
        };
        const enableCb = document.getElementById('enable-custom-path');
        if (enableCb) enableCb.checked = settings.customPath.enabled;
    }
}

// 只針對 22-23 星券改動做遷移（新機制：留空=不使用、有填=使用）：
// 舊設定若為「不使用」(true)，代表使用者本來就不用，直接清空 22-23 券價格並設為可用，結果一致、使用者無感。
// 舊設定若為「使用」(false)，代表使用者有在用，完全保留其價格，不做更動。
function migrateHighCoupons(settings) {
    if (settings.disableHighCoupons !== true) return;
    settings.disableHighCoupons = false;
    if (settings.coupons) {
        settings.coupons[22] = '';
        settings.coupons[23] = '';
    }
}

function loadSettings(dom) {
    const savedSettings = localStorage.getItem(SETTINGS_KEY);
    if (!savedSettings) {
        applySettingsToUI(DEFAULT_SETTINGS, dom);
        return DEFAULT_SETTINGS;
    }
    const settings = JSON.parse(savedSettings);
    migrateHighCoupons(settings);
    settings.customPath = migrateCustomPath(settings.customPath);
    applySettingsToUI(settings, dom);
    return settings;
}

// 從 fromStar 出發，比較「直接強化」與「使用各星券」，回傳最划算的星券星數；直接強化較省時回傳 null
// couponList 格式為 [[星數, 價格], ...]
function pickCheapestJump(fromStar, targetStar, couponList, V, Var, K = 0) {
    const score = (cost, star) => cost + V[star] + K * Math.sqrt(Math.max(0, Var[star]));
    let best = null;
    let bestScore = score(0, fromStar);
    for (const [star, price] of couponList) {
        if (star <= fromStar || star > targetStar) continue;
        const s = score(price, star);
        if (s < bestScore) { bestScore = s; best = star; }
    }
    return best;
}

// 對固定策略解線性方程組，直接求出各星等的精確期望值與變異數（不靠迭代逼近）。
// edges[n] 描述 n★ 的動作：coupon 為 { coupon: 目標星, cost }；
// 其餘為 { cost, p: 成功率, r: 破壞率, cpn: 券費, dest: 破壞後星數, destCost, destEq, destCpn: 破壞後立即支出 }
function evaluatePolicyExact(edges, targetStar) {
    const T = targetStar;
    const A = [], stayRate = [];
    for (let n = 0; n < T; n++) {
        const row = new Array(T).fill(0);
        const e = edges[n];
        if (e.coupon !== undefined) {
            row[n] = 1;
            if (e.coupon < T) row[e.coupon] = -1;
        } else {
            row[n] = e.p;
            if (n + 1 < T) row[n + 1] -= e.p;
            if (e.r > 0 && e.dest !== n) { // 破壞後回到同星等時兩項互相抵銷
                row[n] += e.r;
                if (e.dest < T) row[e.dest] -= e.r;
            }
            stayRate[n] = 1 - e.p - e.r;
        }
        A.push(row);
    }
    // LU 分解（對角占優，不需換列），之後每組右側向量只需代入
    for (let i = 0; i < T; i++) {
        for (let j = i + 1; j < T; j++) {
            if (A[j][i] === 0) continue;
            const f = A[j][i] / A[i][i];
            A[j][i] = f;
            for (let c = i + 1; c < T; c++) A[j][c] -= f * A[i][c];
        }
    }
    const solve = rhs => {
        const x = new Array(31).fill(0);
        for (let n = 0; n < T; n++) x[n] = rhs(edges[n], n);
        for (let i = 0; i < T; i++) for (let j = 0; j < i; j++) x[i] -= A[i][j] * x[j];
        for (let i = T - 1; i >= 0; i--) {
            for (let j = i + 1; j < T; j++) x[i] -= A[i][j] * x[j];
            x[i] /= A[i][i];
        }
        return x;
    };
    const isCoupon = e => e.coupon !== undefined;
    const V   = solve(e => isCoupon(e) ? e.cost : e.cost + e.r * e.destCost);
    const D   = solve(e => isCoupon(e) ? 0 : e.r);
    const CPN = solve(e => isCoupon(e) ? e.cost : e.cpn + e.r * e.destCpn);
    const EQ  = solve(e => isCoupon(e) ? 0 : e.r * e.destEq);
    const Var = solve((e, n) => {
        if (isCoupon(e)) return 0;
        const gap = e.r > 0 ? V[n + 1] - (e.destCost + V[e.dest]) : 0;
        return (e.cost * e.cost * stayRate[n] + e.p * e.r * gap * gap) / (e.p + e.r);
    });
    return { V, Var, D, CPN, EQ };
}

// ============================================================================
// 終極絕對精準動態規劃引擎 (Exact MDP Solver) - 防記憶體洩漏與卡死優化版
// ============================================================================
function solveMDPExact(targetStar, equipLevel, compensationPrice, couponPrices, specialCouponPrices, costDiscount, vipDiscount, activeProbabilities, K, traceDiscount = false, forcedPath = null) {
    const MAX_STATES = 31;
    let V = new Array(MAX_STATES).fill(0);
    let Var = new Array(MAX_STATES).fill(0);
    let D = new Array(MAX_STATES).fill(0);
    let CPN = new Array(MAX_STATES).fill(0);
    let EQ = new Array(MAX_STATES).fill(0);
    let Policy = new Array(MAX_STATES).fill(null);
    const YI = 100000000;
    const equipLevelNum = parseInt(equipLevel);
    const originalCosts = enhancementCosts[equipLevel];

    // 每輪先掃過所有星等選出目前最佳動作，再對該組動作直接求精確期望值；
    // 動作不再變動即為解。K>0 時沒有收斂保證，策略可能在幾個選項間循環，
    // 達到上限就停在最後一組策略（其期望值與變異數仍為精確值），並標記 converged=false。
    const MAX_ROUNDS = 300;
    let edges = [];
    let lastSignature = null;
    let converged = false;
    // 迴圈內重複使用的固定資料，先整理好避免每次迭代重建
    const couponList  = Object.entries(couponPrices).map(([s, price]) => [parseInt(s), price]);
    const limitList   = Object.entries(specialCouponPrices.limit);
    const limit50List = Object.entries(specialCouponPrices.limit50);
    const limit30List = Object.entries(specialCouponPrices.limit30);
    // 自訂路徑「恢復至 12★ 後的跳躍」：回傳要跳到的星數，null 代表不跳躍。
    // auto 時依目前的期望值，比較從 12★ 直接強化與使用各星券，取最低者。
    const resolveRecoveryJump = () => {
        if (!forcedPath || !forcedPath.recoveryJump) return null;
        if (forcedPath.recoveryJump !== 'auto') return forcedPath.recoveryJump;
        return pickCheapestJump(12, targetStar, couponList, V, Var, K);
    };
    for (let round = 0; round < MAX_ROUNDS; round++) {
        let maxRelDiff = 0;
        for (let n = targetStar - 1; n >= 0; n--) {
            if (n >= originalCosts.length) continue;
            
            let oldScore = (V[n] + K * Math.sqrt(Math.max(0, Var[n]))) / YI;
            let bestEdge = null;
            let bestScore = Infinity;
            let bestV = Infinity, bestVar = 0, bestD = 0, bestCPN = 0, bestEQ = 0;
            let bestType = null, bestName = null, bestLimitStar = null, bestRecChoice = null, bestActionCost = 0;

            let forcedMethod = (forcedPath && forcedPath.forcedStarMethods) ? forcedPath.forcedStarMethods[n] : null;
            let forcedRec = (forcedPath && forcedPath.forcedRecoveryMethods) ? forcedPath.forcedRecoveryMethods[n] : 'auto';

            // 自訂路徑的跳躍券由「初始跳躍／炸裝後跳躍」處理，各星等只在 22★ 開放 23 星券
            // （23★ 以上完全恢復會回到 22★，不經過 12★，跳躍設定涵蓋不到）
            const allowRowCoupon = forcedPath && n === 22 && (!forcedMethod || forcedMethod === 'coupon_23');
            if (!forcedPath || allowRowCoupon) {
                for (const [s, price] of couponList) {
                    if (s > n && s <= targetStar) {
                        let cost = price;
                        let v_new = cost + V[s];
                        let var_new = Var[s]; 
                        let score_new = (v_new + K * Math.sqrt(var_new)) / YI;
                        if (score_new < bestScore) {
                            bestScore = score_new; bestV = v_new; bestVar = var_new; 
                            bestD = D[s]; bestCPN = cost + CPN[s]; bestEQ = EQ[s]; 
                            bestType = 'coupon'; bestLimitStar = s; bestActionCost = cost; bestName = `使用${s}星券`;
                            bestEdge = { coupon: s, cost };
                        }
                    }
                }
            }

            let traceStar = n >= 23 ? 22 : n;
            let traceCost = Infinity;
            let traceEquipCount = 0;
            if (traceStar >= 15 && TRACE_RECOVERY_COSTS[traceStar] && getTraceMesos(traceStar, equipLevel, traceDiscount) !== Infinity) {
                const recData = TRACE_RECOVERY_COSTS[traceStar];
                traceCost = (recData.equips * compensationPrice) + getTraceMesos(traceStar, equipLevel, traceDiscount);
                traceEquipCount = recData.equips;
            }

            const recJumpStar = n >= 15 ? resolveRecoveryJump() : null; // 15★ 以下不會破壞
            let jumpTarget = recJumpStar || 12;
            let jumpCost = compensationPrice + (recJumpStar ? (couponPrices[recJumpStar] || 0) : 0);

            let costDest12 = jumpCost + V[jumpTarget];
            let varDest12 = Var[jumpTarget];
            let scoreDest12 = (costDest12 + K * Math.sqrt(Math.max(0, varDest12))) / YI;

            let costDestFull = traceCost + V[traceStar];
            let varDestFull = Var[traceStar];
            let scoreDestFull = (costDestFull + K * Math.sqrt(Math.max(0, varDestFull))) / YI;

            let recChoice = '12';
            let d_v = costDest12, d_var = varDest12, d_equip = compensationPrice + EQ[jumpTarget];
            let d_cpn = (recJumpStar ? (couponPrices[recJumpStar] || 0) : 0) + CPN[jumpTarget];
            let d_d = 1 + D[jumpTarget];
            let destStar = jumpTarget, destCost = jumpCost, destEq = compensationPrice, destCpn = jumpCost - compensationPrice;
            
            let useFull = false;
            if (forcedRec === 'full' && traceCost !== Infinity) useFull = true;
            else if (forcedRec === '12') useFull = false;
            else if (forcedRec === 'auto') { useFull = (traceCost !== Infinity) && (scoreDestFull < scoreDest12); }
            else if (!forcedPath) { useFull = (traceCost !== Infinity) && (scoreDestFull < scoreDest12); }

            if (useFull) {
                recChoice = 'full';
                d_v = costDestFull; d_var = varDestFull; d_equip = traceEquipCount * compensationPrice + EQ[traceStar]; 
                d_cpn = CPN[traceStar]; d_d = 1 + D[traceStar];
                destStar = traceStar; destCost = traceCost; destEq = traceEquipCount * compensationPrice; destCpn = 0;
            }

            const evalTransition = (type, actionCost, p, k, r, actionName, limitStar=null) => {
                if (1 - k <= 0) return;
                const q = 1 - k;
                let expV = (actionCost + p * V[n+1] + r * d_v) / q;
                let expVar = (actionCost * actionCost * k + p * r * Math.pow(V[n+1] - d_v, 2) + (p * Var[n+1] + r * d_var) * q) / (q * q);
                let score = (expV + K * Math.sqrt(Math.max(0, expVar))) / YI;
                
                if (score < bestScore) {
                    bestScore = score; bestV = expV; bestVar = expVar;
                    let cpnImm = (type.startsWith('limit') || type === 'append') ? actionCost : 0;
                    bestCPN = (cpnImm + p * CPN[n+1] + r * d_cpn) / (1 - k);
                    bestEQ = (p * EQ[n+1] + r * d_equip) / (1 - k);
                    bestD = (p * D[n+1] + r * d_d) / (1 - k);
                    
                    bestType = type; bestName = actionName; bestLimitStar = limitStar; 
                    bestRecChoice = r > 0 ? recChoice : null; bestActionCost = actionCost;
                    bestEdge = { cost: actionCost, p, r, cpn: cpnImm, dest: destStar, destCost, destEq, destCpn };
                }
            };

            const originalBaseCost = enhancementCosts[equipLevel][n];

            if (originalBaseCost !== undefined && (!forcedMethod || forcedMethod === 'no_prev')) {
                let costNoPrev = getStepEnhancementCost(equipLevel, n, costDiscount, vipDiscount, false);
                let probs = activeProbabilities[n];
                evalTransition('sf', costNoPrev, probs.success, probs.keep, probs.destroy, '直接強化(不防爆)');
            }

            if (n >= 15 && n <= 17 && originalBaseCost !== undefined && (!forcedMethod || forcedMethod === 'prev')) {
                let costPrev = getStepEnhancementCost(equipLevel, n, costDiscount, vipDiscount, true);
                let probs = activeProbabilities[n];
                evalTransition('sf_prev', costPrev, probs.success, probs.keep + probs.destroy, 0, '直接強化(防爆)');
            }

            let nextStar = n + 1;
            for (const [ls, price] of limitList) {
                if (nextStar <= parseInt(ls) && (!forcedMethod || forcedMethod === `limit_${ls}`)) {
                    evalTransition('limit', price, 1.0, 0, 0, `突破券100%(${ls}星)`, ls);
                }
            }
            for (const [ls, price] of limit50List) {
                if (nextStar <= parseInt(ls) && (!forcedMethod || forcedMethod === `limit50_${ls}`)) {
                    evalTransition('limit50', price, 0.5, 0.5, 0, `突破券50%(${ls}星)`, ls);
                }
            }
            for (const [ls, price] of limit30List) {
                if (nextStar <= parseInt(ls) && (!forcedMethod || forcedMethod === `limit30_${ls}`)) {
                    evalTransition('limit30', price, 0.3, 0.7, 0, `突破券30%(${ls}星)`, ls);
                }
            }
            if (specialCouponPrices.append23 !== null && nextStar <= 23 && equipLevelNum <= 200 && (!forcedMethod || forcedMethod === 'append')) {
                evalTransition('append', specialCouponPrices.append23, 0.3, 0.7, 0, '追加券30%(23星)', 23);
            }

            V[n] = bestV; Var[n] = bestVar; D[n] = bestD; CPN[n] = bestCPN; EQ[n] = bestEQ;
            
            edges[n] = bestEdge;
            if (bestType) {
                Policy[n] = { type: bestType, name: bestName, limitStar: bestLimitStar, recChoice: bestRecChoice, cost: bestActionCost };
                if (bestType === 'coupon') Policy[n].target = bestLimitStar;
            } else {
                Policy[n] = null;
            }
            
            if (oldScore > 0) maxRelDiff = Math.max(maxRelDiff, Math.abs(bestScore - oldScore) / oldScore);
            else if (bestScore > 0) maxRelDiff = Infinity;
        }

        const signature = Policy.map(a => a ? `${a.type}${a.limitStar}${a.recChoice}` : '').join() + edges.map(e => e?.dest).join();
        // 動作與上一輪相同即為解；若有兩種動作同價而來回切換，則以數值不再變動判定
        if (signature === lastSignature || (round > 50 && maxRelDiff < 1e-12)) { converged = true; break; }
        if (edges.some(e => !e)) continue; // 有星等無可用方式（價格未填），無法求解
        lastSignature = signature;
        ({ V, Var, D, CPN, EQ } = evaluatePolicyExact(edges, targetStar));
    }

    if (forcedPath && forcedPath.initialJump) {
        let jumpTarget = forcedPath.initialJump;
        let jumpCost = couponPrices[jumpTarget] || 0;
        let startStar = forcedPath.startStar;
        
        V[startStar] = jumpCost + V[jumpTarget];
        Var[startStar] = Var[jumpTarget];
        D[startStar] = D[jumpTarget];
        CPN[startStar] = jumpCost + CPN[jumpTarget];
        EQ[startStar] = EQ[jumpTarget];
        Policy[startStar] = { type: 'coupon', target: jumpTarget, cost: jumpCost, name: `使用${jumpTarget}星券` };
    }

    const finalRecJump = resolveRecoveryJump();
    const recoveryJump = finalRecJump
        ? { target: finalRecJump, cost: couponPrices[finalRecJump] || 0 }
        : null;
    return { V, Var, D, CPN, EQ, Policy, recoveryJump, converged };
}

// 根據 MDP Policy 產生文字說明
function generatePathDescriptionMDP(start, target, policyArray) {
    let segments = [];
    let curr = start;
    let visited = new Set();
    
    let currentGroupStart = -1;
    let currentGroupAction = null;

    const flushGroup = (endStar) => {
        if (currentGroupStart !== -1 && currentGroupAction) {
            let recText = "";
            if (currentGroupAction.type.startsWith('sf') && currentGroupAction.recChoice) {
                 recText = currentGroupAction.recChoice === 'full' 
                    ? ' <span style="color:#d35400; font-weight:bold;">[若炸：選完全復原]</span>' 
                    : ' <span style="color:#2980b9; font-weight:bold;">[若炸：選降回12星]</span>';
            }
            segments.push(`${segments.length+1}. ${currentGroupStart} → ${endStar}: ${currentGroupAction.name}${recText}`);
        }
    };

    while (curr < target) {
        if (visited.has(curr)) break; 
        visited.add(curr);
        
        let act = policyArray[curr];
        if (!act) break;

        if (act.type === 'coupon') {
            flushGroup(curr);
            currentGroupStart = -1;
            currentGroupAction = null;
            segments.push(`${segments.length+1}. ${act.name} (跳至${act.target}星)`);
            curr = act.target;
        } else {
            let actKey = act.name + "_" + act.recChoice;
            let prevKey = currentGroupAction ? (currentGroupAction.name + "_" + currentGroupAction.recChoice) : null;
            
            if (currentGroupStart === -1) {
                currentGroupStart = curr;
                currentGroupAction = act;
            } else if (actKey !== prevKey) {
                flushGroup(curr);
                currentGroupStart = curr;
                currentGroupAction = act;
            }
            curr++;
        }
    }
    flushGroup(curr);
    
    if (segments.length === 0) return "無 (已達成)";
    return segments.join('<br>');
}

// 根據 MDP Policy 進行單次模擬
function simulateTrialMDP(equipLevel, targetStar, compensationPrice, policyArray, costDiscount, vipDiscount, activeProbabilities, startStar, keepLog = false, recoveryJump = null, traceDiscount = false) {
    let currentStars = startStar;
    let totalCost = 0, totalDestroys = 0, totalEnhancementCost = 0, totalDestructionCost = 0, totalCouponCost = 0;
    const log = [];
    let attempts = 0;
    const MAX_ATTEMPTS = 2000000; 
    const MAX_LOG_LINES = 20000; // 高星數可達數十萬行，全部記錄會讓頁面凍結

    if (keepLog) log.push(`<span class="log-strategy">=> 模擬開始 (初始: ${currentStars}星)</span>`);

    while (currentStars < targetStar) {
        attempts++;
        if (attempts > MAX_ATTEMPTS) {
            if (keepLog) log.push(`<span class="log-fail">系統：模擬次數過多 (${attempts}次)，已強制中斷。</span>`);
            return { aborted: true, log: log, totalCost: Infinity }; 
        }

        if (keepLog && log.length >= MAX_LOG_LINES) {
            log.push(`<span class="log-strategy">=> 過程過長，僅顯示前 ${MAX_LOG_LINES.toLocaleString()} 筆紀錄。</span>`);
            keepLog = false;
        }

        let act = policyArray[currentStars];
        if (!act) break;

        if (act.type === 'coupon') {
            totalCost += act.cost; totalCouponCost += act.cost;
            if (keepLog) log.push(`<span class="log-strategy">=> 決策：${act.name} <span class="log-cost">(花費: ${act.cost.toLocaleString()})</span> <span class="log-cumulative">(累積: ${totalCost.toLocaleString()})</span></span>`);
            currentStars = act.target;
            continue;
        }

        if (act.type.startsWith('limit') || act.type === 'append') {
            totalCost += act.cost; totalCouponCost += act.cost;
            let r = Math.random();
            let success = false;
            if (act.type === 'limit') success = true;
            else if (act.type === 'limit50') success = r < 0.5;
            else if (act.type === 'limit30' || act.type === 'append') success = r < 0.3;

            let name = act.name;
            if (success) {
                currentStars++;
                if (keepLog) log.push(`[${currentStars-1} → ${currentStars}星]...<span class="log-strategy">使用 ${name}</span> <span class="log-success">成功！</span> <span class="log-cost">(券費: ${act.cost.toLocaleString()})</span> <span class="log-cumulative">(累積: ${totalCost.toLocaleString()})</span>`);
            } else {
                if (keepLog) log.push(`[${currentStars} → ${currentStars+1}星]...<span class="log-strategy">使用 ${name}</span> <span class="log-keep">失敗(券消失)</span> <span class="log-cost">(券費: ${act.cost.toLocaleString()})</span> <span class="log-cumulative">(累積: ${totalCost.toLocaleString()})</span>`);
            }
            continue;
        }

        let cost = act.cost;
        totalCost += cost; totalEnhancementCost += cost;
        const probs = activeProbabilities[currentStars];
        let destroyRate = probs.destroy;
        let preventInfo = '';
        if (act.type === 'sf_prev') {
            destroyRate = 0;
            preventInfo = ' (防爆)';
        }

        let r = Math.random();
        let outcomeClass, outcomeText;
        let starBeforeAttempt = currentStars;

        if (r < probs.success) {
            currentStars++; outcomeClass = 'log-success'; outcomeText = '成功！';
        } else if (r < probs.success + destroyRate) {
            totalDestroys++;
            if (act.recChoice === 'full') {
                let traceStar = currentStars >= 23 ? 22 : currentStars;
                const recData = TRACE_RECOVERY_COSTS[traceStar];
                let traceCost = getTraceMesos(traceStar, equipLevel, traceDiscount);
                let equipC = recData.equips * compensationPrice;
                let restoreCost = traceCost + equipC;
                totalCost += restoreCost;
                totalDestructionCost += equipC;
                currentStars = traceStar;
                outcomeClass = 'log-fail';
                if (keepLog) outcomeText = `破壞！(選用完全復原花費 +${restoreCost.toLocaleString()}，${starBeforeAttempt === traceStar ? '維持' : '恢復至'} ${traceStar}星)`;
            } else {
                totalCost += compensationPrice;
                totalDestructionCost += compensationPrice;
                currentStars = 12;
                outcomeClass = 'log-fail';
                let recText = !keepLog ? '' : `補償一件裝備 +${compensationPrice.toLocaleString()}，降至 12星`;
                if (recoveryJump) {
                    totalCost += recoveryJump.cost;
                    totalCouponCost += recoveryJump.cost;
                    currentStars = recoveryJump.target;
                    if (keepLog) recText += `；使用${recoveryJump.target}★券跳至 ${recoveryJump.target}星 +${recoveryJump.cost.toLocaleString()}`;
                }
                if (keepLog) outcomeText = `裝備已破壞！(${recText})`;
            }
        } else {
            outcomeClass = 'log-keep'; outcomeText = '維持星級。';
        }
        if (keepLog) log.push(`[${starBeforeAttempt} → ${currentStars}星]...<span class="${outcomeClass}">${outcomeText}</span>${preventInfo} <span class="log-cost">(花費: ${cost.toLocaleString()})</span> <span class="log-cumulative">(累積: ${totalCost.toLocaleString()})</span>`);
    }
    return { totalCost, totalDestroys, totalEnhancementCost, totalDestructionCost, totalCouponCost, log, aborted: false };
}

// ============================================================================
// 自訂路徑專用輔助函式
// 原則：不修改主策略的任何函式（solveMDPExact / simulateTrialMDP），
//       只在外層包裝重用，讓自訂路徑與主策略走同一套計算規則。
// ============================================================================

// 自訂路徑單次模擬：「初始跳躍」只在開局用一次。
// 做法是讓模擬第一次讀取起始星的策略時回傳跳躍動作，之後一律回傳原本的策略，
// 因此炸裝後回到同一星數時不會再次使用初始跳躍券。實際模擬仍由 simulateTrialMDP 執行。
function simulateCustomTrial(equipLevel, targetStar, compensationPrice, policyArray, initialJumpAct, costDiscount, vipDiscount, activeProbabilities, startStar, keepLog, recoveryJump, traceDiscount) {
    let policyView = policyArray;
    if (initialJumpAct) {
        let used = false;
        const startKey = String(startStar);
        policyView = new Proxy(policyArray, {
            get(target, prop) {
                if (!used && prop === startKey) { used = true; return initialJumpAct; }
                return target[prop];
            }
        });
    }
    return simulateTrialMDP(equipLevel, targetStar, compensationPrice, policyView, costDiscount, vipDiscount, activeProbabilities, startStar, keepLog, recoveryJump, traceDiscount);
}


document.addEventListener('DOMContentLoaded', () => {
    
    const globalTooltip = document.createElement('div');
    globalTooltip.id = 'global-tooltip';
    globalTooltip.style.cssText = 'position: fixed; visibility: hidden; width: 320px; background-color: #2c3e50; color: #ecf0f1; border-radius: 8px; padding: 15px; z-index: 999999; font-size: 0.9rem; line-height: 1.6; box-shadow: 0 8px 20px rgba(0,0,0,0.5); pointer-events: none; transition: opacity 0.2s; opacity: 0; word-break: break-all; font-family: sans-serif;';
    document.body.appendChild(globalTooltip);

    document.addEventListener('mouseover', (e) => {
        if (e.target.classList.contains('tooltip-icon')) {
            const text = e.target.getAttribute('data-tooltip').replace(/\\n/g, '<br>');
            globalTooltip.innerHTML = text;
            globalTooltip.style.visibility = 'visible';
            globalTooltip.style.opacity = '1';
            e.target.style.backgroundColor = '#2980b9';
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (globalTooltip.style.visibility === 'visible') {
            let x = e.clientX + 15;
            let y = e.clientY + 15;
            if (x + 320 > window.innerWidth) x = e.clientX - 335;
            if (y + globalTooltip.offsetHeight > window.innerHeight) y = e.clientY - globalTooltip.offsetHeight - 15;
            globalTooltip.style.left = x + 'px';
            globalTooltip.style.top = y + 'px';
        }
    });

    document.addEventListener('mouseout', (e) => {
        if (e.target.classList.contains('tooltip-icon')) {
            globalTooltip.style.visibility = 'hidden';
            globalTooltip.style.opacity = '0';
            e.target.style.backgroundColor = '#3498db';
        }
    });

    const dom = {
        equipLevelSelect: document.getElementById('equip-level'),
        startStarSelect: document.getElementById('start-star'), 
        targetStarSelect: document.getElementById('target-star'),
        startButton: document.getElementById('start-simulation'),
        resultsContainer: document.getElementById('results-container'),
        resultsTitle: document.getElementById('results-title'),
        legendNote: document.getElementById('legend-note'),
        resultsTable: document.getElementById('results-table'),
        modal: document.getElementById('detail-modal'),
        modalTitle: document.getElementById('modal-title'),
        modalLogContent: document.getElementById('modal-log-content'),
        closeModalBtn: document.querySelector('.close-modal'),
        
        exchangeRateInput: document.getElementById('exchange-rate'),
        currencySwitch: document.getElementById('currency-switch'),
        labelForMeso: document.getElementById('label-for-meso'),
        labelForTwd: document.getElementById('label-for-twd'),
        compensationPriceInput: document.getElementById('compensation-price'),
        costDiscountCheckbox: document.getElementById('cost-discount-event'),
        guaranteedSuccessCheckbox: document.getElementById('guaranteed-success-event'),
        reduceDestructionCheckbox: document.getElementById('reduce-destruction-event'),
        traceDiscountCheckbox: document.getElementById('trace-discount-event'),
        disableCouponsCheckbox: document.getElementById('disable-coupons-event'),
        disableHighCouponsCheckbox: document.getElementById('disable-high-coupons-event'), 
        disableSpecialCouponsCheckbox: document.getElementById('disable-special-coupons-event'),
        couponGrid: document.getElementById('coupon-grid'),
        highCouponGrid: document.getElementById('high-coupon-grid'), 
        specialCouponGrid: document.getElementById('special-coupon-grid'),
        vipDiscountSelect: document.getElementById('vip-discount'),
        numSimulationsInput: document.getElementById('num-simulations'),
        timeoutSecondsInput: document.getElementById('timeout-seconds'),
        dataTablesContainer: document.getElementById('data-tables-container'),
        dataTablesTitle: document.getElementById('data-tables-title'),
        costsTableTitle: document.getElementById('costs-table-title'),
        probsTableTitle: document.getElementById('probs-table-title'),
        traceTableTitle: document.getElementById('trace-table-title'),
        costsTableContainer: document.getElementById('costs-table-container'),
        probsTableContainer: document.getElementById('probs-table-container'),
        traceTableContainer: document.getElementById('trace-table-container'),
        
        previewStatMain: document.getElementById('preview-stat-main'),
        previewStatAtk: document.getElementById('preview-stat-atk'),
        
        efficiencyContainer: document.getElementById('efficiency-container'),
        ratioMain: document.getElementById('ratio-main'),
        ratioVice: document.getElementById('ratio-vice'),
        efficiencyTotalAtk: document.getElementById('efficiency-total-atk'),
        efficiencyCostPerAtk: document.getElementById('efficiency-cost-per-atk'),
        efficiencyCurrencyLabel: document.getElementById('efficiency-currency-label'),
        shareBtn: document.getElementById('share-settings-btn'),
    };
    
    function getStatData(context = null) {
        const level = context ? context.equipLevel : dom.equipLevelSelect.value;
        const start = context ? context.startStar : (parseInt(dom.startStarSelect.value, 10) || 0);
        const target = context ? context.targetStar : (parseInt(dom.targetStarSelect.value, 10) || 0);
        const table = STAR_STATS[level];
        if (!table) return null;

        const getData = (star) => {
            if (star < 0) return table[0]; 
            if (star >= table.length) return table[table.length - 1];
            return table[star];
        };

        const startData = getData(start);
        const targetData = getData(target);
        
        return {
            statDiff: targetData[0] - startData[0],
            atkDiff: targetData[1] - startData[1],
            start: start,
            target: target
        };
    }

    function updateStatPreview() {
        const data = getStatData();
        
        if (!data) {
            if (dom.previewStatMain) dom.previewStatMain.textContent = `屬性: -`;
            if (dom.previewStatAtk) dom.previewStatAtk.textContent = `攻擊: -`;
            return;
        }

        const { statDiff, atkDiff, start, target } = data;

        const getGloveBonusCumulative = (s) => {
            if (s < 5) return 0;
            if (s < 7) return 1;
            if (s < 9) return 2;
            if (s < 11) return 3;
            if (s < 13) return 4;
            if (s < 14) return 5;
            if (s < 15) return 6;
            return 7; 
        };

        const startGloveBonus = getGloveBonusCumulative(start);
        const targetGloveBonus = getGloveBonusCumulative(target);
        const gloveBonusDiff = Math.max(0, targetGloveBonus - startGloveBonus);
        const totalGloveAtk = atkDiff + gloveBonusDiff;

        if (dom.previewStatMain) {
            dom.previewStatMain.textContent = `屬性: +${statDiff}`;
        }
        
        if (dom.previewStatAtk) {
            if (atkDiff <= 0) {
                 dom.previewStatAtk.textContent = `攻擊: +${atkDiff}`;
            } else {
                if (gloveBonusDiff > 0 || (start < 15 && target >= 5)) {
                     if (totalGloveAtk !== atkDiff) {
                        dom.previewStatAtk.textContent = `攻擊: +${atkDiff} (手套 +${totalGloveAtk})`;
                     } else {
                        dom.previewStatAtk.textContent = `攻擊: +${atkDiff}`;
                     }
                } else {
                    dom.previewStatAtk.textContent = `攻擊: +${atkDiff}`;
                }
            }
        }
    }

    function calculateEfficiency() {
        if (!g_allScenarioResults || g_allScenarioResults.length === 0) return;

        let minCost = Infinity;
        g_allScenarioResults.forEach(r => {
            const cost = r.theoreticalResult.totalCost;
            if (cost < minCost) minCost = cost;
        });
        
        if (minCost === Infinity) return;

        const data = getStatData(g_calcContext);
        if (!data) return;
        
        const mainRatio = parseFloat(dom.ratioMain.value);
        const viceRatio = parseFloat(dom.ratioVice.value);

        let equivalentAtk = data.atkDiff;
        
        if (!isNaN(mainRatio) && mainRatio > 0) {
            equivalentAtk += data.statDiff / mainRatio;
        }
        if (!isNaN(viceRatio) && viceRatio > 0) {
            equivalentAtk += data.statDiff / viceRatio;
        }

        const { exchangeRate, currencyName } = getCurrencyInfo();
        
        dom.efficiencyTotalAtk.textContent = equivalentAtk.toFixed(1);
        
        if (equivalentAtk > 0) {
            const costPerAtk = minCost / equivalentAtk;
            dom.efficiencyCostPerAtk.textContent = formatCost(costPerAtk, exchangeRate);
        } else {
            dom.efficiencyCostPerAtk.textContent = "∞";
        }
        
        dom.efficiencyCurrencyLabel.textContent = currencyName;
        dom.efficiencyContainer.classList.remove('hidden');
    }

    function updateTargetStarOptions() {
        const selectedLevel = dom.equipLevelSelect.value;
        const maxStars = enhancementCosts[selectedLevel].length;
        const currentTarget = parseInt(dom.targetStarSelect.value, 10);
        
        dom.targetStarSelect.innerHTML = '';
        for (let i = 1; i <= maxStars; i++) {
            const option = document.createElement('option');
            option.value = i;
            option.textContent = i;
            dom.targetStarSelect.appendChild(option);
        }
        if (currentTarget && currentTarget <= maxStars) {
            dom.targetStarSelect.value = currentTarget;
        } else {
            dom.targetStarSelect.value = Math.min(25, maxStars);
        }
        updateStartStarOptions();
        updateStatPreview(); 
    }
    
    function updateStartStarOptions() {
        const target = parseInt(dom.targetStarSelect.value, 10);
        const currentStart = parseInt(dom.startStarSelect.value, 10);
        
        dom.startStarSelect.innerHTML = '';
        for (let i = 0; i < target; i++) {
             const option = document.createElement('option');
             option.value = i;
             option.textContent = i;
             dom.startStarSelect.appendChild(option);
        }
        
        if (currentStart < target) {
            dom.startStarSelect.value = currentStart;
        } else {
            dom.startStarSelect.value = 0;
        }
        updateStatPreview(); 
    }
    
    function getCouponPrices() {
        const prices = {};
        if (!dom.disableCouponsCheckbox.checked) {
            for (let i = 10; i <= 21; i++) {
                const input = document.getElementById(`coupon-${i}`);
                const price = parseFloat(input.value);
                if (!isNaN(price) && price >= 0 && input.value !== '') prices[i] = price;
            }
        }
        if (!dom.disableHighCouponsCheckbox.checked) {
             for (let i = 22; i <= 23; i++) {
                const input = document.getElementById(`coupon-${i}`);
                const price = parseFloat(input.value);
                if (!isNaN(price) && price >= 0 && input.value !== '') prices[i] = price;
            }
        }
        return prices;
    }

    function getSpecialCouponPrices() {
        const prices = { limit: {}, limit50: {}, limit30: {}, append23: null };
        if (dom.disableSpecialCouponsCheckbox.checked) {
            return prices;
        }

        for (let i = 21; i <= 26; i++) {
            const input100 = document.getElementById(`sp-coupon-limit-${i}`);
            if (input100) {
                const val = parseFloat(input100.value);
                if (!isNaN(val) && val >= 0 && input100.value !== '') prices.limit[i] = val;
            }
            const input50 = document.getElementById(`sp-coupon-limit-50-${i}`);
            if (input50) {
                const val = parseFloat(input50.value);
                if (!isNaN(val) && val >= 0 && input50.value !== '') prices.limit50[i] = val;
            }
            const input30 = document.getElementById(`sp-coupon-limit-30-${i}`);
            if (input30) {
                const val = parseFloat(input30.value);
                if (!isNaN(val) && val >= 0 && input30.value !== '') prices.limit30[i] = val;
            }
        }

        const appendInput = document.getElementById('sp-coupon-append-23');
        const appendPrice = parseFloat(appendInput.value);
        if (!isNaN(appendPrice) && appendPrice >= 0 && appendInput.value !== '') {
            prices.append23 = appendPrice;
        }
        return prices;
    }

    function calculateStatistics(runs) {
        const costs = runs.costs.sort((a, b) => a - b);
        const destroys = runs.destroys.sort((a, b) => a - b);
        const n = costs.length;
        if (n === 0) return {};
        const sum = (arr) => arr.reduce((acc, val) => acc + val, 0);
        const getPercentile = (arr, p) => arr[Math.floor(p / 100 * (n - 1))];
        const stats = {
            avgCost: sum(costs) / n, avgDestroys: sum(destroys) / n,
            avgCouponCost: sum(runs.couponCosts) / n, avgEnhanceCost: sum(runs.enhanceCosts) / n, avgDestroyCost: sum(runs.destroyCosts) / n,
            percentiles: {}
        };
        const percentilePoints = [1, 10, 25, 50, 75, 90, 99];
        percentilePoints.forEach(p => {
            stats.percentiles['P' + p] = { cost: getPercentile(costs, p), destroys: getPercentile(destroys, p) };
        });
        return stats;
    }
    
    function formatCost(cost, rate = 1) {
        const value = cost / rate;
        if (rate === 1) return Math.round(value).toLocaleString();
        return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    // 將楓幣數字轉為「696億3178萬3008」格式（含萬以下尾數）；小於一萬則回傳空字串
    function formatYiWanFull(num) {
        num = Math.round(num);
        if (isNaN(num) || num < 10000) return '';
        if (num >= 10000000000000000) return '數字過大';
        const yi = Math.floor(num / 100000000);
        const wan = Math.floor((num % 100000000) / 10000);
        const rem = num % 10000;
        let result = '';
        if (yi > 0) result += `${yi.toLocaleString()}億`;
        if (wan > 0) result += `${wan}萬`;
        if (rem > 0) result += `${rem}`;
        return result;
    }

    function getCurrencyInfo() {
        const isTWD = dom.currencySwitch.checked;
        const currencyName = isTWD ? '台幣' : '楓幣';
        const exchangeRate = isTWD ? (parseFloat(dom.exchangeRateInput.value) || 1) : 1;
        return { exchangeRate, currencyName, isTWD };
    }

    function displayDataTables(equipLevel, costDiscount, vipDiscount, activeProbabilities, compensationPrice, traceDiscount) {
        const maxStar = enhancementCosts[equipLevel].length;
        dom.dataTablesTitle.textContent = "基礎數據參考 (基於當前設定)";

        const costsMods = [];
        if (costDiscount) costsMods.push('活動30%折扣');
        if (vipDiscount > 0) costsMods.push(`VIP ${Math.round(vipDiscount * 100)}%折扣`);
        dom.costsTableTitle.innerHTML = costsMods.length > 0
            ? `單次強化成本表（套用：<span style="color:#d35400;">${costsMods.join('、')}</span>）`
            : '單次強化成本表';

        const probsMods = [];
        if (dom.guaranteedSuccessCheckbox.checked) probsMods.push('5/10/15星必過');
        if (dom.reduceDestructionCheckbox.checked) probsMods.push('破壞機率-30%');
        dom.probsTableTitle.innerHTML = probsMods.length > 0
            ? `成功/維持/破壞機率表（套用：<span style="color:#d35400;">${probsMods.join('、')}</span>）`
            : '成功/維持/破壞機率表';
            
        let costsHtml = '<table class="data-table"><thead><tr><th>星等</th><th>強化費用(楓幣)</th></tr></thead><tbody>';

        for(let n = 0; n < maxStar; n++) {
            const originalBaseCost = enhancementCosts[equipLevel][n];
            const finalCost = getStepEnhancementCost(equipLevel, n, costDiscount, vipDiscount, false);
            const hasDiscount = costDiscount || (n <= 16 && vipDiscount > 0);
            const highlightStyle = hasDiscount ? 'color:#d35400; font-weight:bold;' : '';
            costsHtml += `<tr><td>${n} → ${n+1}</td><td><span style="${highlightStyle}">${finalCost.toLocaleString()}</span></td></tr>`;
        }
        costsHtml += '</tbody></table>';
        dom.costsTableContainer.innerHTML = costsHtml;

        // 完整顯示機率（同遊戲：至少兩位小數，其餘有幾位顯示幾位，如 10.50%、61.3075%、5.70087%）
        // 先取到小數第 10 位消除浮點誤差（如 66.44500000000001），再去掉尾端多餘的 0
        const fmtPct = v => {
            const [intPart, decPart = ''] = (v * 100).toFixed(10).replace(/0+$/, '').split('.');
            return `${intPart}.${decPart.padEnd(2, '0')}`;
        };
        let probsHtml = '<table class="data-table"><thead><tr><th>星等</th><th>成功</th><th>維持</th><th>破壞</th></tr></thead><tbody>';
        
        activeProbabilities.forEach((p, n) => {
            if (n >= maxStar) return;
            
            // 取得全域變數中未被活動改變的「原始機率」作為比對基準
            const baseP = starProbabilities[n];
            
            // 成功機率比對
            const actSuccStr = fmtPct(p.success);
            const baseSuccStr = fmtPct(baseP.success);
            const succDisp = (actSuccStr !== baseSuccStr) 
                ? `<span style="color:#d35400; font-weight:bold;">${actSuccStr}%</span>` 
                : `${actSuccStr}%`;

            // 維持機率比對
            const actKeepStr = fmtPct(p.keep);
            const baseKeepStr = fmtPct(baseP.keep);
            const keepDisp = (actKeepStr !== baseKeepStr) 
                ? `<span style="color:#d35400; font-weight:bold;">${actKeepStr}%</span>` 
                : `${actKeepStr}%`;

            // 破壞機率比對
            const actDestStr = fmtPct(p.destroy);
            const baseDestStr = fmtPct(baseP.destroy);
            const destDisp = (actDestStr !== baseDestStr) 
                ? `<span style="color:#d35400; font-weight:bold;">${actDestStr}%</span>` 
                : `${actDestStr}%`;

            probsHtml += `<tr><td>${n} → ${n+1}</td><td>${succDisp}</td><td>${keepDisp}</td><td>${destDisp}</td></tr>`;
        });
        
        probsHtml += '</tbody></table>';
        dom.probsTableContainer.innerHTML = probsHtml;

        dom.traceTableTitle.innerHTML = traceDiscount 
            ? `痕跡完全復原費用參考（裝備等級 ${equipLevel}）（套用：<span style="color:#d35400;">痕跡費用8折</span>）`
            : `痕跡完全復原費用參考（裝備等級 ${equipLevel}）`;
            
        const isTraceSupported = getTraceMesos(15, equipLevel, traceDiscount) !== Infinity;
        const isCostModified = getBaseDataOverrideKeys(equipLevel).some(key => /^(cost|mesos)-/.test(key));
        let traceHtml;
        if (!isTraceSupported) {
            traceHtml = `<p style="margin:0; font-size:0.85rem; color:#888;">此裝備等級（${equipLevel}）不支援痕跡完全復原功能，計算機不會將其納入策略比較。</p>`;
        } else {
            traceHtml = `
                <p style="margin:0 0 8px; font-size:0.82rem; color:#555; line-height:1.6;">
                    ${isCostModified ? '' : '痕跡楓幣費依官方推導方式，由目前的強化費用計算（從 12★ 衝到該星的期望費用）。'}合計 = 需備用裝備數 × 裝備補償價格（${compensationPrice.toLocaleString()} 楓幣）＋ 痕跡楓幣費
                </p>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>破壞時的星數</th>
                            <th>需備用裝備數</th>
                            <th>痕跡楓幣費</th>
                            <th>合計估算</th>
                        </tr>
                    </thead>
                    <tbody>`;
            for (let star = 15; star <= 22; star++) {
                const entry = TRACE_RECOVERY_COSTS[star];
                if (!entry) continue;
                const mesos = getTraceMesos(star, equipLevel, traceDiscount);
                const total = entry.equips * compensationPrice + mesos;
                const highlightStyle = traceDiscount ? 'color:#d35400; font-weight:bold;' : '';
                traceHtml += `<tr>
                    <td>${star}★</td>
                    <td>${entry.equips} 件</td>
                    <td><span style="${highlightStyle}">${mesos.toLocaleString()}</span></td>
                    <td><span style="${highlightStyle}">${total.toLocaleString()}</span></td>
                </tr>`;
            }
            traceHtml += '</tbody></table>';
            traceHtml += `<p style="margin:6px 0 0; font-size:0.8rem; color:#888; line-height:1.5;">※ 阿斯特拉輔助武器在修復痕跡道具時，只需1個裝備。但除基本修復費用外還需額外提供楓幣。（19 ~ 20星：10億楓幣，21星：20億楓幣，22星：30億楓幣）</p>`;
            traceHtml += `<p style="margin:6px 0 0; font-size:0.8rem; color:#888; line-height:1.5;">※ 23★ 以上破壞時，痕跡完全復原費用以 22★ 計算（恢復至 22★）；亦可選擇降回 12★ 重爬——系統會依當下最優路線自動評估。</p>`;
        }
        dom.traceTableContainer.innerHTML = traceHtml;
    }

    function buildCustomPathTable() {
        const equipLevel = dom.equipLevelSelect.value;
        const startStar = parseInt(dom.startStarSelect.value, 10) || 0;
        const targetStar = parseInt(dom.targetStarSelect.value, 10);
        const couponPrices = getCouponPrices();
        const specialCouponPrices = getSpecialCouponPrices();
        const equipLevelNum = parseInt(equipLevel, 10);

        const savedStarMethods = g_savedCustomPath.starMethods;
        const savedRecoveryMethods = g_savedCustomPath.recMethods;

        const initialJumpSel = document.getElementById('custom-initial-jump');
        const recoveryJumpSel = document.getElementById('custom-recovery-jump');
        const savedInitial = g_savedCustomPath.initialJump;
        const savedRecovery = g_savedCustomPath.recoveryJump;

        if (initialJumpSel) {
            initialJumpSel.innerHTML = `<option value="auto">自動選最省路線</option><option value="none">不跳躍，從 ${startStar} 星開始直接強化</option>`;
            for (let s = 10; s <= 23; s++) {
                const price = couponPrices[s];
                if (!price || price <= 0) continue;
                if (s > startStar && s <= targetStar) {
                    const suffix = s === targetStar ? '（直接到達目標，不需再強化）' : '';
                    initialJumpSel.innerHTML += `<option value="coupon_${s}">使用 ${s} 星力強化券跳至 ${s} 星（${Math.round(price).toLocaleString()} 楓幣）${suffix}</option>`;
                }
            }
            if (Array.from(initialJumpSel.options).some(o => o.value === savedInitial)) initialJumpSel.value = savedInitial;
        }
        if (recoveryJumpSel) {
            recoveryJumpSel.innerHTML = `<option value="auto">自動選最省路線</option><option value="none">不跳躍，從 12 星開始直接強化</option>`;
            for (let s = 10; s <= 23; s++) {
                const price = couponPrices[s];
                if (!price || price <= 0) continue;
                if (s > 12 && s <= targetStar) {
                    const suffix = s === targetStar ? '（直接到達目標，不需再強化）' : '';
                    recoveryJumpSel.innerHTML += `<option value="coupon_${s}">使用 ${s} 星力強化券跳至 ${s} 星（${Math.round(price).toLocaleString()} 楓幣）${suffix}</option>`;
                }
            }
            if (Array.from(recoveryJumpSel.options).some(o => o.value === savedRecovery)) recoveryJumpSel.value = savedRecovery;
        }

        const rangeStart = Math.min(startStar, 12);
        const rangeEnd = targetStar - 1;
        const container = document.getElementById('custom-star-table-container');
        if (!container) return;

        const rows = [];
        for (let n = rangeStart; n <= rangeEnd; n++) {
            const options = [{ value: 'no_prev', label: '直接強化（不防爆）' }];
            if (n >= 15 && n <= 17) {
                options.push({ value: 'prev', label: '直接強化（防爆，費用×3，消除爆裝風險）' });
            }
            const tgt = n + 1;
            for (const [ls, price] of Object.entries(specialCouponPrices.limit)) {
                if (tgt <= parseInt(ls)) options.push({ value: `limit_${ls}`, label: `突破1星 100%（${ls}星）` });
            }
            for (const [ls, price] of Object.entries(specialCouponPrices.limit50)) {
                if (tgt <= parseInt(ls)) options.push({ value: `limit50_${ls}`, label: `突破1星 50%（${ls}星）` });
            }
            for (const [ls, price] of Object.entries(specialCouponPrices.limit30)) {
                if (tgt <= parseInt(ls)) options.push({ value: `limit30_${ls}`, label: `突破1星 30%（${ls}星）` });
            }
            if (specialCouponPrices.append23 !== null && tgt <= 23 && equipLevelNum <= 200) {
                options.push({ value: 'append', label: `追加1星 30%（23星）` });
            }
            if (n === 22 && couponPrices[23] > 0) {
                options.push({ value: 'coupon_23', label: `使用 23 星力強化券` });
            }
            if (options.length > 1 || n >= 15) {
                options.unshift({ value: 'auto', label: '自動選最省路線' });
                rows.push({ n, options });
            }
        }

        if (rows.length === 0) {
            container.innerHTML = '<p class="note" style="text-align:center; padding:15px 0;">目前設定下此段沒有可自訂項目。</p>';
            return;
        }

        const traceSupported = getTraceMesos(15, equipLevel) !== Infinity;

        const buildRecSelect = (n, savedRec) => {
            const fullLabel = n >= 23
                ? `恢復至 22★（補空裝＋痕跡費，恢復至 22★ 後繼續衝）`
                : `恢復至原星數（補空裝＋痕跡費，直接繼續衝）`;
            let opts = `
                <option value="auto"${savedRec==='auto'?' selected':''}>自動選最省路線</option>
                <option value="12"${savedRec==='12'?' selected':''}>恢復至 12★（補一件空裝，從 12★ 重新爬）</option>`;
            if (traceSupported) {
                opts += `<option value="full"${savedRec==='full'?' selected':''}>完全恢復：${fullLabel}</option>`;
            }
            return `<select id="custom-rec-${n}" style="width:100%;font-size:0.88em;padding:4px;">${opts}</select>`;
        };

        const traceHint = traceSupported
            ? ''
            : `<p style="margin:0 0 10px;padding:7px 10px;background:#fff8e1;border-left:3px solid #f39c12;border-radius:4px;font-size:0.83rem;color:#7d6009;line-height:1.6;">
                ⚠️ <strong>此裝備等級（${equipLevel}）不支援完全恢復</strong>，炸裝後固定恢復至 12★，無法選擇完全恢復至原星數。
               </p>`;

        let html = `
            ${traceHint}
            <table style="width:100%;border-collapse:collapse;font-size:0.88em;">
            <thead><tr>
                <th style="padding:6px 10px;background:#eef2fa;text-align:left;width:90px;font-weight:bold;">星等</th>
                <th style="padding:6px 10px;background:#eef2fa;text-align:left;font-weight:bold;">強化方式</th>
                <th style="padding:6px 10px;background:#eef2fa;text-align:left;font-weight:bold;">
                    破壞復原方式
                    <span style="display:block;font-size:0.8em;font-weight:normal;color:#7f8c8d;">裝備炸掉時要怎麼恢復</span>
                </th>
            </tr></thead><tbody>`;
            
        const hasNoDestroy = v => v === 'prev' || v.startsWith('limit') || v.startsWith('coupon') || v === 'append';

        for (const { n, options } of rows) {
            const savedVal = options.some(o => o.value === savedStarMethods[n]) ? savedStarMethods[n] : 'auto';
            html += `<tr style="border-bottom:1px solid #eee;">
                <td style="padding:6px 10px;font-weight:bold;white-space:nowrap;">${n} → ${n+1}★</td>
                <td style="padding:4px 8px;"><select id="custom-star-${n}" style="width:100%;font-size:0.88em;padding:4px;">`;
            for (const opt of options) {
                const sel = opt.value === savedVal ? ' selected' : '';
                html += `<option value="${opt.value}"${sel}>${opt.label}</option>`;
            }
            html += `</select></td>`;

            html += `<td style="padding:4px 8px;" id="custom-rec-cell-${n}">`;
            if (n >= 15) {
                if (hasNoDestroy(savedVal)) {
                    html += `<span style="color:#aaa;font-size:0.85em;padding-left:4px;">此方式無爆裝風險，無需選擇</span>`;
                } else {
                    html += buildRecSelect(n, savedRecoveryMethods[n] || 'auto');
                }
            } else {
                html += `<span style="color:#aaa;font-size:0.85em;padding-left:4px;">此星等不會破壞，無需選擇</span>`;
            }
            html += `</td></tr>`;
        }
        html += '</tbody></table>';
        container.innerHTML = html;

        rows.forEach(({ n }) => {
            if (n < 15) return;
            const starSel = document.getElementById(`custom-star-${n}`);
            if (!starSel) return;
            starSel.addEventListener('change', () => {
                const cell = document.getElementById(`custom-rec-cell-${n}`);
                if (!cell) return;
                if (hasNoDestroy(starSel.value)) {
                    cell.innerHTML = `<span style="color:#aaa;font-size:0.85em;padding-left:4px;">此方式無爆裝風險，無需選擇</span>`;
                } else {
                    cell.innerHTML = buildRecSelect(n, savedRecoveryMethods[n] || 'auto');
                    document.getElementById(`custom-rec-${n}`)?.addEventListener('change', updateRecoveryJumpState);
                }
                updateRecoveryJumpState();
            });
            document.getElementById(`custom-rec-${n}`)?.addEventListener('change', updateRecoveryJumpState);
        });

        updateRecoveryJumpState();
    }

    function updateRecoveryJumpState() {
        const recoveryJumpSel = document.getElementById('custom-recovery-jump');
        const recoveryJumpNote = document.getElementById('recovery-jump-note');
        if (!recoveryJumpSel) return;

        const allRecSelects = document.querySelectorAll('[id^="custom-rec-"]');
        let anyNeedsJump = false;
        allRecSelects.forEach(sel => {
            if (sel.value === '12' || sel.value === 'auto') anyNeedsJump = true;
        });

        if (allRecSelects.length === 0) anyNeedsJump = true;

        if (!anyNeedsJump) {
            recoveryJumpSel.disabled = true;
            recoveryJumpSel.style.opacity = '0.4';
            recoveryJumpSel.style.cursor = 'not-allowed';
            if (recoveryJumpNote) {
                recoveryJumpNote.innerHTML = '⚠️ 目前所有星等已指定「完全恢復至原星數」，炸裝後不會走至 12★，此跳躍選項無作用。';
                recoveryJumpNote.style.color = '#aaa';
            }
        } else {
            recoveryJumpSel.disabled = false;
            recoveryJumpSel.style.opacity = '1';
            recoveryJumpSel.style.cursor = '';
            if (recoveryJumpNote) {
                recoveryJumpNote.innerHTML = '炸裝後若恢復至 12★，可花一張星力強化券直接跳至指定星數，節省低星段的重爬費用。';
                recoveryJumpNote.style.color = '#777';
            }
        }
    }

    function getCustomPathData() {
        const enableCheckbox = document.getElementById('enable-custom-path');
        if (!enableCheckbox || !enableCheckbox.checked) return null;

        const initialJumpSel = document.getElementById('custom-initial-jump');
        const recoveryJumpSel = document.getElementById('custom-recovery-jump');
        const initialJumpVal = initialJumpSel ? initialJumpSel.value : 'none';
        const recoveryJumpVal = recoveryJumpSel ? recoveryJumpSel.value : 'none';

        // null = 不跳躍、'auto' = 由系統選最省、數字 = 指定星券
        const parseJump = v => v === 'none' ? null : v === 'auto' ? 'auto' : parseInt(v.split('_')[1]);
        const initialJump = parseJump(initialJumpVal);
        const recoveryJump = parseJump(recoveryJumpVal);

        const startStar = parseInt(document.getElementById('start-star').value, 10);

        const forcedStarMethods = {};
        const forcedRecoveryMethods = {}; 
        document.querySelectorAll('[id^="custom-star-"]').forEach(sel => {
            const n = parseInt(sel.id.replace('custom-star-', ''));
            if (!isNaN(n) && sel.value !== 'auto') forcedStarMethods[n] = sel.value; // auto：不指定，由求解器選最省
        });
        document.querySelectorAll('[id^="custom-rec-"]').forEach(sel => {
            const n = parseInt(sel.id.replace('custom-rec-', ''));
            if (!isNaN(n)) forcedRecoveryMethods[n] = sel.value;
        });

        return { startStar, initialJump, recoveryJump, forcedStarMethods, forcedRecoveryMethods };
    }

    window.openModal = function(index, titleOverride) {
        if (!g_allScenarioResults || !g_allScenarioResults[index]) return;
        const resultData = g_allScenarioResults[index];
        const { exchangeRate, currencyName } = getCurrencyInfo();
        dom.modalTitle.textContent = `單次模擬過程範例 - ${titleOverride || resultData.name}`;
        
        dom.modalLogContent.style.backgroundColor = '#2c3e50';
        dom.modalLogContent.style.color = '#ecf0f1';
        dom.modalLogContent.innerHTML = ''; 

        if(resultData.firstRunRawLog) {
            dom.modalLogContent.classList.remove('hidden');
            dom.modalLogContent.innerHTML = resultData.firstRunRawLog.map(line => {
                return line.replace(/\(花費: (.+?)\)/g, (match, p1) => `(花費: ${formatCost(parseFloat(p1.replace(/,/g, '')), exchangeRate)} ${currencyName})`)
                           .replace(/\(累積: (.+?)\)/g, (match, p1) => `(累積: ${formatCost(parseFloat(p1.replace(/,/g, '')), exchangeRate)} ${currencyName})`)
                           .replace(/\(補償一件裝備 \+(.+?)，/g, (match, p1) => `(補償一件裝備 +${formatCost(parseFloat(p1.replace(/,/g, '')), exchangeRate)} ${currencyName}，`)
                           .replace(/\(選用完全復原花費 \+(.+?)，/g, (match, p1) => `(選用完全復原花費 +${formatCost(parseFloat(p1.replace(/,/g, '')), exchangeRate)} ${currencyName}，`)
                           .replace(/\(券費: (.+?)\)/g, (match, p1) => `(券費: ${formatCost(parseFloat(p1.replace(/,/g, '')), exchangeRate)} ${currencyName})`)
                           .replace(/(★券跳至 \d+星 \+)([\d,.]+)/g, (match, p1, p2) => `${p1}${formatCost(parseFloat(p2.replace(/,/g, '')), exchangeRate)} ${currencyName}`);
            }).join('\n');
        } else {
             dom.modalLogContent.innerHTML = '<p>模擬未執行或目標星數過高，無單次紀錄。</p>';
        }
        dom.modal.classList.remove('hidden');
    }

    window.openAllDataModal = function(index, titleOverride) {
        if (!g_allScenarioResults || !g_allScenarioResults[index]) return;
        const resultData = g_allScenarioResults[index];
        const stats = resultData.stats;
        
        if (!resultData.allCosts || resultData.allCosts.length === 0) {
            alert("無模擬數據");
            return;
        }

        const { exchangeRate, currencyName } = getCurrencyInfo();
        
        dom.modalTitle.textContent = `${titleOverride || resultData.name} - 模擬數據詳細統計`;

        dom.modalLogContent.style.backgroundColor = '#ffffff';
        dom.modalLogContent.style.color = '#000000';

        const tableStyle = 'width: 100%; border-collapse: collapse; background-color: #fff; color: #000; table-layout: fixed; margin-bottom: 10px;';
        const cellStyle = 'border: 1px solid #ccc; padding: 4px; text-align: center; position: static; background-color: #fff; color: #000; font-size: 0.9em;';
        const headerStyle = 'margin-top: 0; margin-bottom: 5px; color: #000; font-size: 1.1em; border-bottom: 1px solid #eee; padding-bottom: 3px;';

        let costTableHtml = `
            <h3 style="${headerStyle}">費用分布 (分位數)</h3>
            <table style="${tableStyle}">
                <thead>
                    <tr>
                        <th style="${cellStyle} font-weight:bold;">P1</th>
                        <th style="${cellStyle} font-weight:bold;">P10</th>
                        <th style="${cellStyle} font-weight:bold;">P25</th>
                        <th style="${cellStyle} font-weight:bold;">P50 (中位數)</th>
                        <th style="${cellStyle} font-weight:bold;">P75</th>
                        <th style="${cellStyle} font-weight:bold;">P90</th>
                        <th style="${cellStyle} font-weight:bold;">P99</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P1.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P10.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P25.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P50.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P75.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P90.cost, exchangeRate)}</td>
                        <td style="${cellStyle}">${formatCost(stats.percentiles.P99.cost, exchangeRate)}</td>
                    </tr>
                </tbody>
            </table>
        `;

        let destroyTableHtml = `
            <h3 style="${headerStyle}">破壞次數分布 (分位數)</h3>
            <p style="font-size: 0.8em; color: #555; margin-top: -3px; margin-bottom: 5px;">
                * 注意：此處僅為破壞次數的群體分布統計，與上方費用無直接對應關係 (獨立排序)。
            </p>
            <table style="${tableStyle}">
                <thead>
                    <tr>
                        <th style="${cellStyle} font-weight:bold;">P1</th>
                        <th style="${cellStyle} font-weight:bold;">P10</th>
                        <th style="${cellStyle} font-weight:bold;">P25</th>
                        <th style="${cellStyle} font-weight:bold;">P50 (中位數)</th>
                        <th style="${cellStyle} font-weight:bold;">P75</th>
                        <th style="${cellStyle} font-weight:bold;">P90</th>
                        <th style="${cellStyle} font-weight:bold;">P99</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="${cellStyle}">${stats.percentiles.P1.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P10.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P25.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P50.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P75.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P90.destroys}</td>
                        <td style="${cellStyle}">${stats.percentiles.P99.destroys}</td>
                    </tr>
                </tbody>
            </table>
        `;
        
        const listContent = resultData.allCosts.map((cost, i) => {
            const rank = i + 1;
            const rankPercent = ((rank / resultData.allCosts.length) * 100).toFixed(2);
            return `[前 ${rankPercent}%] 第 ${rank} 名: ${formatCost(cost, exchangeRate)}`;
        }).join('\n');

        const listHtml = `
            <h3 style="${headerStyle}">詳細費用列表 (由低至高)</h3>
            <div style="margin-bottom: 3px; color: #555; font-size: 0.85em;">單位: ${currencyName}</div>
            <textarea readonly style="width: 100%; height: 30vh; font-family: 'Courier New', monospace; font-size: 13px; padding: 8px; border: 1px solid #ccc; background: #fff; color: #000; resize: none;">${listContent}</textarea>
        `;

        const destroyListContent = resultData.allDestroys.map((count, i) => {
            const rank = i + 1;
            const rankPercent = ((rank / resultData.allDestroys.length) * 100).toFixed(2);
            return `[前 ${rankPercent}%] 第 ${rank} 名: ${count.toFixed(0)} 次`;
        }).join('\n');

        const destroyListHtml = `
            <h3 style="${headerStyle} margin-top: 20px;">詳細破壞次數列表 (由低至高)</h3>
            <div style="margin-bottom: 3px; color: #555; font-size: 0.85em;">單位: 次數</div>
            <textarea readonly style="width: 100%; height: 30vh; font-family: 'Courier New', monospace; font-size: 13px; padding: 8px; border: 1px solid #ccc; background: #fff; color: #000; resize: none;">${destroyListContent}</textarea>
        `;

        dom.modalLogContent.innerHTML = costTableHtml + listHtml + destroyTableHtml + destroyListHtml;
        
        dom.modal.classList.remove('hidden');
    }

    function displayFinalResult() {
        if (!g_allScenarioResults) return;
        const { exchangeRate, currencyName, isTWD } = getCurrencyInfo();
        
        dom.labelForMeso.style.color = isTWD ? '#aaa' : '#000';
        dom.labelForTwd.style.color = isTWD ? '#000' : '#aaa';

        const relevantResults = g_allScenarioResults; 

        const minTheoreticalCost = Math.min(...relevantResults.map(r => r.theoreticalResult.totalCost));
        // 相同路線經不同計算順序會有極小的浮點誤差，相差在十億分之一內視為同價
        const isMinCost = r => r.theoreticalResult.totalCost - minTheoreticalCost <= minTheoreticalCost * 1e-9;
        const minCostCount = relevantResults.filter(isMinCost).length;
        
        let resultsToRender = relevantResults.map((r, index) => {
            let identicalTo = null;
            
            for (let i = 0; i < index; i++) {
                const prev = relevantResults[i];
                if (Math.round(r.theoreticalResult.totalCost) === Math.round(prev.theoreticalResult.totalCost) &&
                    r.pathDescription.init === prev.pathDescription.init &&
                    r.pathDescription.recoverPath === prev.pathDescription.recoverPath) {
                    
                    identicalTo = prev.name.split(' (')[0].trim();
                    break; 
                }
            }

            return {
                data: r,
                identicalTo: identicalTo,
                originalIndex: index,
                showBadge: isMinCost(r),
                badgeType: minCostCount > 1 ? 'tie' : 'best'
            };
        });

        let tableHeaders = '';
        let tableBodyContent = '';

        const getDetailBtn = (index, title) => `<button class="btn-details" onclick="openModal(${index}, '${title}')">查看模擬過程</button>`;
        const getAllDataBtn = (index, title) => `<button class="btn-details" onclick="openAllDataModal(${index}, '${title}')">查看分布與列表</button>`;

        if (g_simulationAborted) {
            dom.legendNote.innerHTML = `<span style="color: #e74c3c; font-weight: bold;">(注意：本次計算因運算時間過長，已自動切換為僅顯示理論值)</span>`;
            dom.resultsTitle.textContent = "理論期望成本統計 (模擬已略過)";
            tableHeaders = `
                <thead>
                    <tr>
                        <th style="min-width: 250px;">策略與說明</th>
                        <th style="min-width: 250px;">建議配置</th>
                        <th class="cost-header">理論期望總成本 (${currencyName})</th>
                        <th class="destroy-header">理論期望破壞次數</th>
                    </tr>
                </thead>`;
            
            resultsToRender.forEach((item) => {
                const result = item.data;
                const finalResult = result.theoreticalResult;
                const rowClass = item.showBadge ? 'highlight-row' : '';

                let badge = '';
                if (item.showBadge) {
                    badge = item.badgeType === 'tie'
                        ? `<span class="best-choice-badge" style="background-color:#f39c12;">★ 並列最低</span>` 
                        : `<span class="best-choice-badge">★ 理論平均最省</span>`;
                }

                const couponPart = finalResult.totalCouponCost;
                const destructionPart = finalResult.totalEquipCost;
                const enhancementPart = finalResult.totalCost - couponPart - destructionPart;
                const costBreakdown = `<span class="cost-breakdown cost-detail-wrap"><span class="cost-detail-trigger">ⓘ</span><span class="cost-detail-popup"><span class="cost-detail-row">星力強化券費用：${formatCost(couponPart, exchangeRate)}</span><span class="cost-detail-row">星力強化費用（含痕跡修復楓幣費）：${formatCost(enhancementPart, exchangeRate)}</span><span class="cost-detail-row">裝備補償費用（爆裝次數 × 裝備基本價格，不含痕跡修復楓幣費）：${formatCost(destructionPart, exchangeRate)}</span></span></span>`;
                
                let stratNameHtml = `
                    <span style="display: flex; align-items: center; justify-content: flex-start;">
                        <strong>${result.name}</strong> 
                        <span class="tooltip-icon" data-tooltip="${result.desc.replace(/"/g, '&quot;')}" style="display:inline-block; width:16px; height:16px; background:#3498db; color:#fff; border-radius:50%; text-align:center; line-height:16px; font-size:12px; cursor:help; margin-left:6px; user-select:none;">?</span>
                    </span>
                `;
                if (item.identicalTo) {
                    stratNameHtml += `<br><span style="font-size:0.85em; color:#7f8c8d; font-weight:normal; display:block; margin-top:4px;">(此設定下與【${item.identicalTo}】路線相同)</span>`;
                }
                
                tableBodyContent += `
                    <tr class="${rowClass}">
                        <td style="text-align:left; line-height: 1.4;">${stratNameHtml}${badge ? '<div style="margin-top:4px;">' + badge + '</div>' : ''}</td>
                        <td style="text-align:left;">
                            <strong>建議配置（初始衝裝）：</strong><br>${result.pathDescription.init}<br>
                            <div style="margin-top:5px;"><strong>炸裝後恢復路徑（如選擇降至 12★）：</strong><br>${result.pathDescription.recover}</div>
                        </td>
                        <td class="cost">${formatCost(finalResult.totalCost, exchangeRate)} ${costBreakdown}</td>
                        <td class="destroy">${finalResult.totalDestructions.toFixed(4)}</td>
                    </tr>`;
            });

        } else {
            dom.legendNote.innerHTML = '';
            dom.resultsTitle.textContent = "模擬與理論成本統計";
            tableHeaders = `
                <thead>
                    <tr>
                        <th style="min-width: 250px;">策略與說明</th>
                        <th style="min-width: 250px;">建議配置</th>
                        <th class="cost-header">平均總成本 (${currencyName})</th>
                        <th class="destroy-header">平均破壞</th>
                        <th>單次模擬</th>
                        <th>所有數據 (排序)</th>
                    </tr>
                </thead>`;

            resultsToRender.forEach((item) => {
                const result = item.data;
                const stats = result.stats;
                const theoretical = result.theoreticalResult;
                const rowClass = item.showBadge ? 'highlight-row' : '';

                let badge = '';
                if (item.showBadge) {
                    badge = item.badgeType === 'tie'
                        ? `<span class="best-choice-badge" style="background-color:#f39c12;">★ 並列最低</span>` 
                        : `<span class="best-choice-badge">★ 理論平均最省</span>`;
                }
                
                const simCouponPart = stats.avgCouponCost;
                const simDestructionPart = stats.avgDestroyCost;
                const simEnhancementPart = stats.avgCost - simCouponPart - simDestructionPart;
                const simCostBreakdown = `<span class="cost-breakdown sim-cost-breakdown cost-detail-wrap"><span class="cost-detail-trigger">ⓘ</span><span class="cost-detail-popup"><span class="cost-detail-row">星力強化券費用：${formatCost(simCouponPart, exchangeRate)}</span><span class="cost-detail-row">星力強化費用（含痕跡修復楓幣費）：${formatCost(simEnhancementPart, exchangeRate)}</span><span class="cost-detail-row">裝備補償費用（爆裝次數 × 裝備基本價格，不含痕跡修復楓幣費）：${formatCost(simDestructionPart, exchangeRate)}</span></span></span>`;

                const theoryCouponPart = theoretical.totalCouponCost;
                const theoryDestructionPart = theoretical.totalEquipCost;
                const theoryEnhancementPart = theoretical.totalCost - theoryCouponPart - theoryDestructionPart;
                const theoryCostBreakdown = `<span class="cost-breakdown cost-detail-wrap"><span class="cost-detail-trigger">ⓘ</span><span class="cost-detail-popup"><span class="cost-detail-row">星力強化券費用：${formatCost(theoryCouponPart, exchangeRate)}</span><span class="cost-detail-row">星力強化費用（含痕跡修復楓幣費）：${formatCost(theoryEnhancementPart, exchangeRate)}</span><span class="cost-detail-row">裝備補償費用（爆裝次數 × 裝備基本價格，不含痕跡修復楓幣費）：${formatCost(theoryDestructionPart, exchangeRate)}</span></span></span>`;

                const simYiWan = exchangeRate === 1 ? formatYiWanFull(stats.avgCost) : '';
                const theoryYiWan = exchangeRate === 1 ? formatYiWanFull(theoretical.totalCost) : '';
                const simYiWanHtml = simYiWan ? `<div class="cost-yiwan">${simYiWan}</div>` : '';
                const theoryYiWanHtml = theoryYiWan ? `<div class="cost-yiwan">${theoryYiWan}</div>` : '';
                let p99Html = '';
                if (stats.percentiles && stats.percentiles.P99) {
                    const p99Cost = stats.percentiles.P99.cost;
                    const p99YiWan = exchangeRate === 1 ? formatYiWanFull(p99Cost) : '';
                    const p99YiWanHtml = p99YiWan ? `<span class="p99-yiwan">（${p99YiWan}）</span>` : '';
                    p99Html = `<div class="cost-p99">⚠ 99% 的人低於 ${formatCost(p99Cost, exchangeRate)} ${p99YiWanHtml}<br><span class="cost-p99-note">根據模擬結果，99% 的情況成本低於此數值，也代表仍有約 1% 的情況超過此成本。<br>平均值是大量模擬下的長期結果，您的單次強化很可能與平均值有明顯落差，請謹慎評估。</span></div>`;
                }
                const avgCostDisplay = `<div><span class="cost-label">模擬平均值：</span>${formatCost(stats.avgCost, exchangeRate)} ${simCostBreakdown}${simYiWanHtml}</div> <div class="theoretical-value"><span class="cost-label">理論平均值：</span>${formatCost(theoretical.totalCost, exchangeRate)} ${theoryCostBreakdown}${theoryYiWanHtml}</div>${p99Html}`;
                const avgDestroysDisplay = `<div>${stats.avgDestroys.toFixed(2)}</div> <div class="theoretical-value">(${theoretical.totalDestructions.toFixed(2)})</div>`;

                const cleanNameForModal = result.name.split(' (')[0].replace(/<[^>]*>?/gm, '');

                let stratNameHtml = `
                    <span style="display: flex; align-items: center; justify-content: flex-start;">
                        <strong>${result.name}</strong> 
                        <span class="tooltip-icon" data-tooltip="${result.desc.replace(/"/g, '&quot;')}" style="display:inline-block; width:16px; height:16px; background:#3498db; color:#fff; border-radius:50%; text-align:center; line-height:16px; font-size:12px; cursor:help; margin-left:6px; user-select:none;">?</span>
                    </span>
                `;
                if (item.identicalTo) {
                    stratNameHtml += `<br><span style="font-size:0.85em; color:#7f8c8d; font-weight:normal; display:block; margin-top:4px;">(此設定下與【${item.identicalTo}】路線相同)</span>`;
                }

                tableBodyContent += `
                    <tr class="${rowClass}">
                        <td style="text-align:left; line-height:1.4;">${stratNameHtml}${badge ? '<div style="margin-top:4px;">' + badge + '</div>' : ''}</td>
                        <td style="text-align:left; font-size: 0.9em; line-height:1.4;">
                             <strong>建議配置（初始衝裝）：</strong><br>${result.pathDescription.init}<br>
                             <div style="margin-top:5px;"><strong>炸裝後恢復路徑（如選擇降至 12★）：</strong><br>${result.pathDescription.recover}</div>
                        </td>
                        <td class="cost">${avgCostDisplay}</td>
                        <td class="destroy">${avgDestroysDisplay}</td>
                        <td>${getDetailBtn(item.originalIndex, cleanNameForModal)}</td>
                        <td>${getAllDataBtn(item.originalIndex, cleanNameForModal)}</td>
                    </tr>`;
            });
        }
        
        dom.resultsTable.innerHTML = tableHeaders + `<tbody>${tableBodyContent}</tbody>`;
        dom.resultsContainer.classList.remove('hidden');
        dom.resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });

        calculateEfficiency();
    }
    
    async function runSimulation() {
        const invalidInput = document.querySelector('#base-data-details input.invalid');
        if (g_baseDataEnabled && invalidInput) {
            alert('「修改基礎數據」中有數值無效的欄位（紅框），請修正或清空後再開始計算。');
            for (let el = invalidInput.closest('details'); el; el = el.parentElement.closest('details')) el.open = true;
            invalidInput.scrollIntoView({ block: 'center' });
            invalidInput.focus({ preventScroll: true });
            return;
        }

        if (typeof gtag === 'function') {
            gtag('event', 'click_simulation', {
                'event_category': 'Engagement',
                'event_label': 'Start Button'
            });
        }

        dom.startButton.disabled = true;
        dom.currencySwitch.disabled = true;
        dom.startButton.textContent = '計算中...';
        dom.resultsContainer.classList.add('hidden');
        dom.dataTablesContainer.classList.add('hidden');
        dom.efficiencyContainer.classList.add('hidden'); 

        await new Promise(resolve => setTimeout(resolve, 50));

        const equipLevel = dom.equipLevelSelect.value;
        applyBaseDataOverrides(); // 只在開始計算時套用，計算途中修改不會影響本次結果
        const modifiedCount = getBaseDataOverrideKeys(equipLevel).length;
        const baseDataNotice = document.getElementById('base-data-notice');
        baseDataNotice.textContent = `本次計算套用了你修改的 ${modifiedCount} 項基礎數據，可到「進階設定 → 修改基礎數據」取消啟用或還原。`;
        baseDataNotice.classList.toggle('hidden', modifiedCount === 0);
        const startStar = parseInt(dom.startStarSelect.value, 10); 
        const targetStar = parseInt(dom.targetStarSelect.value, 10);
        const couponPrices = getCouponPrices();
        const specialCouponPrices = getSpecialCouponPrices(); 
        const compensationPrice = parseFloat(dom.compensationPriceInput.value) || 0;
        const costDiscount = dom.costDiscountCheckbox.checked;
        const guaranteedSuccess = dom.guaranteedSuccessCheckbox.checked;
        const reduceDestruction = dom.reduceDestructionCheckbox.checked;
        const traceDiscount = dom.traceDiscountCheckbox.checked; // 讀取痕跡8折勾選
        const vipDiscount = parseFloat(dom.vipDiscountSelect.value);
        let numSimulations = parseInt(dom.numSimulationsInput.value, 10);
        if (!Number.isFinite(numSimulations) || numSimulations < 1) {
            numSimulations = 10000;
            dom.numSimulationsInput.value = 10000;
        }
        let timeoutSeconds = parseInt(dom.timeoutSecondsInput.value, 10);
        if (!Number.isFinite(timeoutSeconds) || timeoutSeconds < 1) {
            timeoutSeconds = 10;
            dom.timeoutSecondsInput.value = 10;
        }
        
        g_simulationAborted = false;

        let activeProbabilities = JSON.parse(JSON.stringify(starProbabilities));
        if (guaranteedSuccess) {
            [5, 10, 15].forEach(star => {
                if (activeProbabilities[star]) {
                    activeProbabilities[star] = { success: 1.0, destroy: 0, keep: 0 };
                }
            });
        }
        if (reduceDestruction) {
            activeProbabilities = activeProbabilities.map((probs, n) => {
                if (n <= 21 && probs.destroy > 0) { 
                    const newProbs = { ...probs };
                    const reducedDestroyProb = newProbs.destroy * 0.3;
                    newProbs.destroy *= 0.7;
                    newProbs.keep += reducedDestroyProb;
                    return newProbs;
                }
                return probs;
            });
        }
        
        // 傳遞 traceDiscount 讓表格變化
        displayDataTables(equipLevel, costDiscount, vipDiscount, activeProbabilities, compensationPrice, traceDiscount);
        dom.dataTablesContainer.classList.remove('hidden');

        const strategies = [
            { 
                name: '極致省錢', 
                Z: 0,
                desc: '<strong style="color:#f1c40f;">【設定 Z = 0】</strong>\\n<strong>公式：</strong>決策分數 = 總期望成本'
            },
            { 
                name: '微幅避險', 
                Z: 0.67,
                desc: '<strong style="color:#f1c40f;">【設定 Z = 0.67】</strong>\\n<strong>公式：</strong>決策分數 = 總期望成本 + 0.67 × 總標準差'
            },
            { 
                name: '重度避險', 
                Z: 1.28,
                desc: '<strong style="color:#f1c40f;">【設定 Z = 1.28】</strong>\\n<strong>公式：</strong>決策分數 = 總期望成本 + 1.28 × 總標準差'
            },
            { 
                name: '極致保底', 
                Z: 2.33,
                desc: '<strong style="color:#f1c40f;">【設定 Z = 2.33】</strong>\\n<strong>公式：</strong>決策分數 = 總期望成本 + 2.33 × 總標準差'
            }
        ];

        const K_VALUES = [
            0, 1e-9, 1e-8, 5e-8, 1e-7, 5e-7, 1e-6, 5e-6, 1e-5, 5e-5, 1e-4, 5e-4,
            1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 50, 100
        ];

        g_allScenarioResults = [];
        g_calcContext = { equipLevel, startStar, targetStar };
        rebuildCustomPathIfEnabled(); // 剛改完價格就按計算時，選單可能還沒更新，先同步避免用到已不存在的券
        const customData = getCustomPathData(); // 計算途中畫面可操作，先固定本次的自訂路徑設定
        const SIMULATION_TIMEOUT = timeoutSeconds * 1000;
        const YI = 100000000;

        // 各 K 值的最佳解與策略的 Z 無關，只需求解一次供所有策略共用
        const candidateMDPs = [];
        for (let k = 0; k < K_VALUES.length; k++) {
            dom.startButton.textContent = `求解最佳策略中 (${k+1}/${K_VALUES.length})...`;
            await new Promise(resolve => setTimeout(resolve, 0));
            candidateMDPs.push(solveMDPExact(targetStar, equipLevel, compensationPrice, couponPrices, specialCouponPrices, costDiscount, vipDiscount, activeProbabilities, K_VALUES[k], traceDiscount));
        }

        for (let i = 0; i < strategies.length; i++) {
            await new Promise(resolve => setTimeout(resolve, 10));
            const strategy = strategies[i];
            dom.startButton.textContent = `處理中 (${i+1}/${strategies.length}): 運算中...`;

            let bestGlobalMDP = null;
            let minGlobalZScore = Infinity;

            for (const finalMDP of candidateMDPs) {
                let safeVar = Math.max(0, finalMDP.Var[startStar]);
                let currentZScore = (finalMDP.V[startStar] + strategy.Z * Math.sqrt(safeVar)) / YI;

                if (currentZScore < minGlobalZScore) {
                    minGlobalZScore = currentZScore;
                    bestGlobalMDP = finalMDP;
                }
            }
            
            if (!bestGlobalMDP) {
                console.error("MDP 求解失敗");
                continue;
            }

            const theoreticalResult = {
                totalCost: bestGlobalMDP.V[startStar],
                totalDestructions: bestGlobalMDP.D[startStar],
                totalCouponCost: bestGlobalMDP.CPN[startStar],
                totalEquipCost: bestGlobalMDP.EQ[startStar]
            };
            
            let simulationStats = null;
            let firstRunRawLog = null;
            let simulationCosts = null; 
            let simulationDestroys = null; 

            if (!g_simulationAborted) {
                const runs = { costs: [], destroys: [], enhanceCosts: [], destroyCosts: [], couponCosts: [] };
                let globalStartTime = performance.now();
                let batchStartTime = performance.now();
                
                for (let j = 0; j < numSimulations; j++) {
                    // 高星數單次模擬就可能很久，因此每次都檢查時間，避免頁面凍結
                    if (performance.now() - globalStartTime > SIMULATION_TIMEOUT) {
                        g_simulationAborted = true;
                        console.warn(`策略 ${i+1} 運算超時，已略過後續模擬。`);
                        break;
                    }
                    if (performance.now() - batchStartTime > 50) {
                        dom.startButton.textContent = `處理中 (${i+1}/${strategies.length}): 模擬中 ${(j / numSimulations * 100).toFixed(0)}%`;
                        await new Promise(resolve => setTimeout(resolve, 0));
                        batchStartTime = performance.now(); 
                    }

                    const keepLog = (j === 0);
                    const result = simulateTrialMDP(equipLevel, targetStar, compensationPrice, bestGlobalMDP.Policy, costDiscount, vipDiscount, activeProbabilities, startStar, keepLog, null, traceDiscount);
                    
                    if (result.aborted) {
                        g_simulationAborted = true; 
                        break; 
                    }

                    runs.costs.push(result.totalCost);
                    runs.destroys.push(result.totalDestroys);
                    runs.enhanceCosts.push(result.totalEnhancementCost);
                    runs.destroyCosts.push(result.totalDestructionCost);
                    runs.couponCosts.push(result.totalCouponCost);
                    
                    if (keepLog) {
                        firstRunRawLog = result.log;
                    }
                }
                
                if (!g_simulationAborted) {
                    simulationStats = calculateStatistics(runs);
                    simulationCosts = runs.costs; 
                    simulationDestroys = runs.destroys; 
                } else {
                    simulationStats = null; 
                    simulationCosts = null;
                    simulationDestroys = null;
                }
            }
            
            const initPathDesc = generatePathDescriptionMDP(startStar, targetStar, bestGlobalMDP.Policy);
            const traceAvailable = getTraceMesos(15, equipLevel, traceDiscount) !== Infinity;
            const recoverNote = traceAvailable
                ? "(系統已為各星等自動評估並選用最優復原策略：完全復原 或 降回12星)"
                : "(此裝備等級不支援痕跡完全復原，若破壞固定降回 12 星)";
            const recoverPath = generatePathDescriptionMDP(12, targetStar, bestGlobalMDP.Policy); // 不含附註，供比對路線是否相同
            const recoverPathDesc = targetStar > 12 
                ? recoverPath + `<br><span style='color:#e67e22; font-size:0.85em; font-weight:bold; margin-top:5px; display:block;'>${recoverNote}</span>`
                : "無破壞風險";

            g_allScenarioResults.push({ 
                name: strategy.name,
                desc: strategy.desc, 
                theoreticalResult: theoreticalResult,
                stats: simulationStats,
                allCosts: simulationCosts,
                allDestroys: simulationDestroys,
                strategyGuide: bestGlobalMDP.Policy, 
                firstRunRawLog: firstRunRawLog,
                compensationPrice: compensationPrice,
                startStar: startStar,
                pathDescription: {
                    init: initPathDesc,
                    recover: recoverPathDesc,
                    recoverPath: recoverPath
                }
            });
        }
        
        if (customData) {
            const { startStar } = customData;

            // 與主策略使用同一個求解器；初始跳躍不交給求解器改寫策略表，改在外層處理（只在開局用一次）
            const solveData = { ...customData, initialJump: null };

            const customMDP = solveMDPExact(
                targetStar, equipLevel, compensationPrice, couponPrices, specialCouponPrices,
                costDiscount, vipDiscount, activeProbabilities, 0, traceDiscount, solveData
            );

            const initialJumpStar = customData.initialJump === 'auto'
                ? pickCheapestJump(startStar, targetStar, Object.entries(couponPrices).map(([s, price]) => [parseInt(s), price]), customMDP.V, customMDP.Var)
                : customData.initialJump;
            const initialJumpAct = initialJumpStar
                ? { type: 'coupon', target: initialJumpStar, cost: couponPrices[initialJumpStar] || 0, name: `使用${initialJumpStar}星券` }
                : null;
            const theoryStar = initialJumpAct ? initialJumpAct.target : startStar;
            const initialJumpCost = initialJumpAct ? initialJumpAct.cost : 0;

            const theoreticalResult = {
                totalCost: initialJumpCost + customMDP.V[theoryStar],
                totalDestructions: customMDP.D[theoryStar],
                totalCouponCost: initialJumpCost + customMDP.CPN[theoryStar],
                totalEquipCost: customMDP.EQ[theoryStar]
            };

            let customStats = null, customFirstRunLog = null, customAllCosts = null, customAllDestroys = null;

            if (!g_simulationAborted) {
                const customRuns = { costs: [], destroys: [], enhanceCosts: [], destroyCosts: [], couponCosts: [] };
                const customSimStart = Date.now();
                let customBatchStart = customSimStart;
                for (let j = 0; j < numSimulations; j++) {
                    if (g_simulationAborted || (Date.now() - customSimStart) > SIMULATION_TIMEOUT) break;
                    if (Date.now() - customBatchStart > 50) {
                        await new Promise(resolve => setTimeout(resolve, 0));
                        customBatchStart = Date.now();
                    }
                    const keepLog = (j === 0);
                    const result = simulateCustomTrial(equipLevel, targetStar, compensationPrice, customMDP.Policy, initialJumpAct, costDiscount, vipDiscount, activeProbabilities, startStar, keepLog, customMDP.recoveryJump, traceDiscount);
                    if (result.aborted) break;
                    customRuns.costs.push(result.totalCost);
                    customRuns.destroys.push(result.totalDestroys);
                    customRuns.enhanceCosts.push(result.totalEnhancementCost);
                    customRuns.destroyCosts.push(result.totalDestructionCost);
                    customRuns.couponCosts.push(result.totalCouponCost);
                    if (keepLog) customFirstRunLog = result.log;
                }
                if (customRuns.costs.length === numSimulations) {
                    customStats = calculateStatistics(customRuns);
                    customAllCosts = customRuns.costs;
                    customAllDestroys = customRuns.destroys;
                } else {
                    // 自訂路徑模擬未完成（超時/中斷）：與主策略超時相同處理，整體改為只顯示理論值，避免結果表因缺少模擬數據而出錯
                    g_simulationAborted = true;
                }
            }

            let initPolicyForDesc = customMDP.Policy;
            if (initialJumpAct) {
                initPolicyForDesc = [...customMDP.Policy];
                initPolicyForDesc[startStar] = initialJumpAct;
            }
            const customInitPathDesc = generatePathDescriptionMDP(startStar, targetStar, initPolicyForDesc);
            let recoveryPolicyForDesc = customMDP.Policy;
            if (customMDP.recoveryJump) {
                recoveryPolicyForDesc = [...customMDP.Policy];
                const rj = customMDP.recoveryJump;
                recoveryPolicyForDesc[12] = { type: 'coupon', target: rj.target, cost: rj.cost, name: `使用${rj.target}星券` };
            }
            const customRecoverPathDesc = targetStar > 12
                ? generatePathDescriptionMDP(12, targetStar, recoveryPolicyForDesc)
                : '無破壞風險';

            g_allScenarioResults.push({
                name: '自訂路徑',
                desc: '您手動指定的強化策略（自選跳躍方式與各星等強化方式），設為自動的項目會選用平均花費最低的方式。',
                theoreticalResult: theoreticalResult,
                stats: customStats,
                allCosts: customAllCosts,
                allDestroys: customAllDestroys,
                strategyGuide: customMDP.Policy,
                firstRunRawLog: customFirstRunLog,
                compensationPrice: compensationPrice,
                startStar: startStar,
                pathDescription: {
                    init: customInitPathDesc,
                    recover: customRecoverPathDesc,
                    recoverPath: generatePathDescriptionMDP(12, targetStar, recoveryPolicyForDesc)
                }
            });
        }

        displayFinalResult();

        dom.startButton.disabled = false;
        dom.currencySwitch.disabled = false;
        dom.startButton.textContent = '開始計算/模擬';
    }

    function toggleCouponInputs() {
        const disableNormal = dom.disableCouponsCheckbox.checked;
        dom.couponGrid.querySelectorAll('input').forEach(input => {
            input.disabled = disableNormal;
        });

        const disableHigh = dom.disableHighCouponsCheckbox.checked;
        dom.highCouponGrid.querySelectorAll('input').forEach(input => {
            input.disabled = disableHigh;
        });
        
        const disableSpecial = dom.disableSpecialCouponsCheckbox.checked;
        dom.specialCouponGrid.querySelectorAll('input').forEach(input => {
            input.disabled = disableSpecial;
        });
    }

    function setupNumberFormatting() {
        const inputsToFormat = document.querySelectorAll('[data-format-target]');
        inputsToFormat.forEach(input => {
            const targetId = input.getAttribute('data-format-target');
            const displaySpan = document.getElementById(targetId);
            const updateDisplay = () => {
                const value = parseFloat(input.value);
                if (!displaySpan) return;
                displaySpan.textContent = formatYiWanFull(value);
                // 裝備價格留空會以 0 元計算（券的欄位留空則是不使用，不需提示）
                if (input === dom.compensationPriceInput && !value) displaySpan.textContent = '以 0 元計算';
            };
            input.addEventListener('input', updateDisplay);
            updateDisplay(); 
        });
    }

    const allInputsToSave = [
        dom.equipLevelSelect, dom.startStarSelect, dom.targetStarSelect, dom.compensationPriceInput,
        dom.exchangeRateInput, dom.vipDiscountSelect, dom.numSimulationsInput, dom.timeoutSecondsInput, dom.costDiscountCheckbox, 
        dom.guaranteedSuccessCheckbox, dom.reduceDestructionCheckbox, dom.traceDiscountCheckbox,
        dom.disableCouponsCheckbox, dom.disableHighCouponsCheckbox,
        dom.disableSpecialCouponsCheckbox,
        dom.ratioMain, dom.ratioVice 
    ];
    allInputsToSave.forEach(input => {
        if (!input) return;
        const eventType = (input.type === 'number' || input.type === 'text' || input.tagName.toLowerCase() === 'select') ? 'input' : 'change';
        input.addEventListener('change', saveSettings);
        if (eventType === 'input') input.addEventListener('input', saveSettings);
    });
    
    [dom.ratioMain, dom.ratioVice].forEach(input => {
        input.addEventListener('input', calculateEfficiency);
    });
    
    document.querySelectorAll('.coupon-controls-grid input[type="number"]').forEach(input => {
        input.addEventListener('input', saveSettings);
    });
    dom.currencySwitch.addEventListener('change', () => {
         saveSettings();
         if (g_allScenarioResults) {
             displayFinalResult();
         }
    });
    dom.exchangeRateInput.addEventListener('input', () => {
         if (g_allScenarioResults) {
             displayFinalResult();
         }
    });
    dom.equipLevelSelect.addEventListener('change', updateTargetStarOptions);
    dom.targetStarSelect.addEventListener('change', updateStartStarOptions); 
    dom.startStarSelect.addEventListener('change', updateStatPreview);
    dom.startButton.addEventListener('click', runSimulation);
    
    dom.closeModalBtn.addEventListener('click', () => {
        dom.modal.classList.add('hidden');
    });
    window.addEventListener('click', (event) => {
        if (event.target === dom.modal) {
            dom.modal.classList.add('hidden');
        }
    });
    dom.disableCouponsCheckbox.addEventListener('change', toggleCouponInputs);
    dom.disableHighCouponsCheckbox.addEventListener('change', toggleCouponInputs); 
    dom.disableSpecialCouponsCheckbox.addEventListener('change', toggleCouponInputs);

    const enableCustomPathCheckbox = document.getElementById('enable-custom-path');
    const customPathSettings = document.getElementById('custom-path-settings');

    function rebuildCustomPathIfEnabled() {
        if (enableCustomPathCheckbox && enableCustomPathCheckbox.checked) {
            buildCustomPathTable();
        }
    }

    if (enableCustomPathCheckbox && customPathSettings) {
        enableCustomPathCheckbox.addEventListener('change', () => {
            if (enableCustomPathCheckbox.checked) {
                customPathSettings.style.display = 'block';
                buildCustomPathTable();
            } else {
                customPathSettings.style.display = 'none';
            }
            saveSettings();
        });
        // 只有使用者親自更改選單時才更新紀錄（選單重建不會觸發 change）
        customPathSettings.addEventListener('change', (e) => {
            const { id, value } = e.target;
            const row = id.match(/^custom-(star|rec)-(\d+)$/);
            if (row) g_savedCustomPath[row[1] === 'star' ? 'starMethods' : 'recMethods'][row[2]] = value;
            else if (id === 'custom-initial-jump') g_savedCustomPath.initialJump = value;
            else if (id === 'custom-recovery-jump') g_savedCustomPath.recoveryJump = value;
            saveSettings();
        });
    }

    dom.equipLevelSelect.addEventListener('change', rebuildCustomPathIfEnabled);
    dom.targetStarSelect.addEventListener('change', rebuildCustomPathIfEnabled);
    dom.startStarSelect.addEventListener('change', rebuildCustomPathIfEnabled);
    dom.disableCouponsCheckbox.addEventListener('change', rebuildCustomPathIfEnabled);
    dom.disableSpecialCouponsCheckbox.addEventListener('change', rebuildCustomPathIfEnabled);
    dom.disableHighCouponsCheckbox.addEventListener('change', rebuildCustomPathIfEnabled);

    let _customRebuildTimer = null;
    function debouncedRebuild() {
        clearTimeout(_customRebuildTimer);
        _customRebuildTimer = setTimeout(rebuildCustomPathIfEnabled, 600);
    }
    document.querySelectorAll('.coupon-controls-grid input[type="number"], #special-coupon-grid input[type="number"], #high-coupon-grid input[type="number"]').forEach(input => {
        input.addEventListener('input', debouncedRebuild);
    });
    
    if (dom.shareBtn) {
        dom.shareBtn.addEventListener('click', () => {
            const settings = getSettingsObject();
            const base64Str = btoa(encodeURIComponent(JSON.stringify(settings)));
            const url = new URL(window.location.href);
            url.searchParams.set('share', base64Str);
            const urlStr = url.toString();

            if (urlStr.length > 4000) {
                const proceed = confirm(
                    `⚠️ 分享連結長度為 ${urlStr.length} 字元，超過建議上限（4000 字元）。\n\n部分瀏覽器或平台（如 LINE）可能無法正確解析過長的連結。\n\n建議：可先取消勾選「自訂路徑」再分享，連結會短很多。\n\n是否仍要複製此連結？`
                );
                if (!proceed) return;
            }

            navigator.clipboard.writeText(urlStr).then(() => {
                alert('已經複製分享連結！您可以將此連結直接貼給其他人。');
            }).catch(err => {
                prompt('複製失敗，請手動複製以下連結：', url.toString());
            });
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    const sharedData = urlParams.get('share');
    let initialSettings = null;

    if (sharedData) {
        try {
            const decodedJson = decodeURIComponent(atob(sharedData));
            initialSettings = JSON.parse(decodedJson);
            
            const isOverwrite = confirm(
                "偵測到分享的參數設定！\n\n" +
                "按下「確定」：套用這些設定，並【覆蓋】你原本儲存的個人設定。\n" +
                "按下「取消」：僅供本次【預覽】（關閉或重新整理網頁後會恢復為你的原本設定）。"
            );
            
            migrateHighCoupons(initialSettings);
            applySettingsToUI(initialSettings, dom);
            // 移除網址上的分享參數，重新整理時才不會再次詢問並蓋掉之後的修改
            urlParams.delete('share');
            const restQuery = urlParams.toString();
            history.replaceState(null, '', window.location.pathname + (restQuery ? `?${restQuery}` : '') + window.location.hash);
            
            if (isOverwrite) {
                g_isPreviewMode = false;
                saveSettings(); 
            } else {
                g_isPreviewMode = true; 
            }
        } catch (e) {
            console.error("分享連結解析失敗", e);
            alert("分享連結格式錯誤或已損毀，將載入您個人的設定。");
            initialSettings = loadSettings(dom);
        }
    } else {
        initialSettings = loadSettings(dom); 
    }

    updateTargetStarOptions();
    if (initialSettings?.targetStar !== undefined) {
        const hasOption = (sel, v) => Array.from(sel.options).some(o => o.value === String(v));
        if (hasOption(dom.targetStarSelect, initialSettings.targetStar)) {
            dom.targetStarSelect.value = initialSettings.targetStar;
        }
        updateStartStarOptions();
        if (initialSettings.startStar !== undefined && hasOption(dom.startStarSelect, initialSettings.startStar)) {
            dom.startStarSelect.value = initialSettings.startStar;
        }
    }
    updateStatPreview();
    if (enableCustomPathCheckbox?.checked && customPathSettings) {
        customPathSettings.style.display = 'block';
        buildCustomPathTable();
    }

    toggleCouponInputs();
    setupNumberFormatting();
    
    document.querySelectorAll('[data-format-target]').forEach(input => {
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // ── 修改基礎數據：畫面 ──
    const baseDataPanel = document.getElementById('base-data-details');
    const pctText = v => String(Number((v * 100).toFixed(10))); // 消除浮點誤差，如 31.5、12.12

    function getBaseDataDefault(kind, star, level) {
        if (kind === 'succ') return pctText(DEFAULT_BASE_DATA.probs[star].success);
        if (kind === 'dest') return pctText(DEFAULT_BASE_DATA.probs[star].destroy);
        if (kind === 'cost') return DEFAULT_BASE_DATA.costs[level][star];
        if (kind === 'equips') return DEFAULT_BASE_DATA.trace[star].equips;
        return DEFAULT_BASE_DATA.trace[star].mesos[level];
    }

    function getBaseDataKey({ kind, star }) {
        return kind === 'cost' || kind === 'mesos' ? `${kind}-${dom.equipLevelSelect.value}-${star}` : `${kind}-${star}`;
    }

    function isBaseDataValid(input) {
        if (input.validity.badInput) return false;
        if (input.value.trim() === '') return true;
        const value = Number(input.value);
        if (input.dataset.kind === 'succ') return value > 0 && value <= 100;
        if (input.dataset.kind === 'dest') return value >= 0 && value <= 100;
        return Number.isSafeInteger(value) && value >= 1;
    }

    // 維持率 = 100 − 成功 − 破壞（單位 %），依欄位目前內容計算；超過 100% 時為負數，內容不是數字時為 NaN
    function getKeepPercent(row) {
        const value = kind => {
            const input = row.querySelector(`[data-kind="${kind}"]`);
            return input ? Number(input.value.trim() || input.dataset.default) : 0; // 15★ 以下沒有破壞率欄位
        };
        return Number((100 - value('succ') - value('dest')).toFixed(8));
    }

    // 依欄位內容更新儲存的修改項目；無效的內容不會存入
    function readBaseDataInput(input) {
        const row = input.closest('tr');
        const isProb = input.dataset.kind === 'succ' || input.dataset.kind === 'dest';
        const inputs = isProb ? [...row.querySelectorAll('[data-kind="succ"], [data-kind="dest"]')] : [input];
        const fieldsValid = inputs.every(isBaseDataValid);
        const overTotal = fieldsValid && isProb && getKeepPercent(row) < 0;
        const valid = fieldsValid && !overTotal;
        inputs.forEach(el => {
            const key = getBaseDataKey(el.dataset);
            const text = el.value.trim();
            const modified = valid && text !== '' && Number(text) !== Number(el.dataset.default);
            if (modified) g_baseDataOverrides[key] = Number(text);
            else delete g_baseDataOverrides[key];
            el.classList.toggle('invalid', overTotal || !isBaseDataValid(el)); // 合計超過 100% 時兩格都標示
        });
        saveBaseDataOverrides();
        updateBaseDataStatus();
    }

    function updateBaseDataStatus() {
        baseDataPanel.querySelectorAll('input[data-kind]').forEach(el => {
            const value = g_baseDataOverrides[getBaseDataKey(el.dataset)];
            el.classList.toggle('modified', value !== undefined);
            const yiwan = el.parentElement.querySelector('.yiwan');
            if (yiwan) yiwan.textContent = value !== undefined ? formatYiWanFull(value) : '';
        });
        baseDataPanel.querySelectorAll('.base-keep').forEach(cell => {
            const keep = getKeepPercent(cell.closest('tr'));
            cell.textContent = Number.isNaN(keep) ? '-' : keep;
            cell.classList.toggle('negative', keep < 0);
        });
        const count = Object.keys(g_baseDataOverrides).length;
        document.getElementById('base-data-count').textContent = count > 0 ? `已修改 ${count} 項（所有裝備等級合計）` : '目前全部使用預設值';
        document.getElementById('base-data-badge').textContent = count > 0 ? `已修改 ${count} 項${g_baseDataEnabled ? '' : '（未啟用）'}` : '';
        document.getElementById('base-data-settings').classList.toggle('hidden', !g_baseDataEnabled);
        document.getElementById('base-data-error').classList.toggle('hidden', !baseDataPanel.querySelector('input.invalid'));
        document.getElementById('base-data-reset').disabled = count === 0 && !baseDataPanel.querySelector('input.invalid');
    }

    // 依目前裝備等級把已儲存的修改填回欄位（未修改的留空，以灰字顯示預設值）
    function refreshBaseDataPanel() {
        const level = dom.equipLevelSelect.value;
        document.getElementById('base-data-level').textContent = `${level} 等`;
        document.getElementById('base-data-trace').classList.toggle('hidden', !TRACE_SUPPORTED_LEVELS.includes(level));
        baseDataPanel.querySelectorAll('input[data-kind]').forEach(el => {
            const { kind, star } = el.dataset;
            const def = getBaseDataDefault(kind, star, level);
            el.closest('tr').classList.toggle('hidden', !kind.match(/equips|mesos/) && star >= DEFAULT_BASE_DATA.costs[level].length);
            el.dataset.default = def ?? '';
            el.placeholder = def === undefined ? '' : (typeof def === 'number' ? def.toLocaleString() : def);
            el.value = g_baseDataOverrides[getBaseDataKey(el.dataset)] ?? '';
            el.classList.remove('invalid');
        });
        updateBaseDataStatus();
    }

    function setupBaseDataPanel() {
        const field = (kind, star, label) => {
            // 機率欄位有小數，不使用 number 類型，避免被圖片貼上辨識（只取整數）套用
            const type = kind === 'succ' || kind === 'dest' ? 'type="text" inputmode="decimal"' : 'type="number" min="1" step="1"';
            const yiwan = kind === 'cost' || kind === 'mesos' ? '<span class="yiwan"></span>' : '';
            return `<td><input ${type} data-kind="${kind}" data-star="${star}" aria-label="${star} 星${label}" autocomplete="off">${yiwan}</td>`;
        };
        document.getElementById('base-data-star-rows').innerHTML = DEFAULT_BASE_DATA.probs.map((p, n) => `<tr>
            <td>${n} → ${n + 1}</td>${field('cost', n, '強化費用')}${field('succ', n, '成功率')}
            <td class="base-keep" data-star="${n}"></td>${n >= 15 ? field('dest', n, '破壞率') : '<td>0</td>'}</tr>`).join('');
        document.getElementById('base-data-trace-rows').innerHTML = Object.keys(DEFAULT_BASE_DATA.trace).map(star => `<tr>
            <td>${star}★</td>${field('equips', star, '備用裝備數')}${field('mesos', star, '痕跡楓幣費')}</tr>`).join('');

        baseDataPanel.addEventListener('input', e => {
            if (e.target.dataset.kind) readBaseDataInput(e.target);
        });
        const enableCheckbox = document.getElementById('enable-base-data');
        enableCheckbox.checked = g_baseDataEnabled;
        enableCheckbox.addEventListener('change', () => {
            g_baseDataEnabled = enableCheckbox.checked;
            localStorage.setItem(BASE_DATA_ENABLED_KEY, g_baseDataEnabled ? '1' : '0');
            updateBaseDataStatus();
        });
        document.getElementById('base-data-reset').addEventListener('click', () => {
            if (!confirm('確定要還原基礎數據嗎？\n\n會清除你在「修改基礎數據」填寫的所有數值（包含每個裝備等級），改回預設值。\n裝備價格、星力強化券價格、活動選項等其他設定不會變動。')) return;
            g_baseDataOverrides = {};
            saveBaseDataOverrides();
            refreshBaseDataPanel();
        });
        dom.equipLevelSelect.addEventListener('change', refreshBaseDataPanel);
        refreshBaseDataPanel();
    }

    setupBaseDataPanel(); // 需在 setupPasteOCR 之前建立欄位，才能支援貼上圖片辨識

    function setupPasteOCR() {
        const numberInputs = document.querySelectorAll('input[type="number"]');

        numberInputs.forEach(input => {
            input.addEventListener('paste', async (e) => {
                const items = (e.clipboardData || e.originalEvent.clipboardData).items;
                let imageItem = null;

                for (let item of items) {
                    if (item.type.indexOf('image') === 0) {
                        imageItem = item;
                        break;
                    }
                }

                if (!imageItem) return; 

                e.preventDefault(); 
                const blob = imageItem.getAsFile();
                if (!blob) return;

                const targetId = input.getAttribute('data-format-target');
                const displaySpan = targetId ? document.getElementById(targetId) : null;
                const originalText = displaySpan ? displaySpan.textContent : '';

                if (displaySpan) {
                    displaySpan.textContent = '(圖片辨識中...)';
                    displaySpan.style.color = '#e74c3c';
                }

                try {
                    const result = await Tesseract.recognize(blob, 'eng');
                    const text = result.data.text;

                    const lines = text.split('\n').filter(line => line.trim() !== '');
                    let numberStr = '';
                    
                    for (let line of lines) {
                        const digits = line.replace(/[^\d]/g, '');
                        if (digits.length > 0) {
                            numberStr = digits;
                            break; 
                        }
                    }

                    if (numberStr) {
                        input.value = numberStr;
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                    } else {
                        alert('無法從圖片中辨識出數字，請確認截圖是否清晰或手動輸入。');
                        if (displaySpan) displaySpan.textContent = originalText;
                    }
                } catch (err) {
                    console.error('OCR 辨識錯誤:', err);
                    alert('圖片辨識失敗，請稍後重試或手動輸入。');
                    if (displaySpan) displaySpan.textContent = originalText;
                } finally {
                    if (displaySpan) displaySpan.style.color = '';
                }
            });
        });
    }

    setupPasteOCR(); 

    window.addEventListener('beforeunload', saveSettings);
});
