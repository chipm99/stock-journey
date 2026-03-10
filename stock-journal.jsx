/**
 * 美股投資學習日誌 v3
 *
 * ══════════════════════════════════════════════
 *  設定步驟（明天有電腦時）：
 *
 *  1. supabase.com → 建立新專案
 *
 *  2. SQL Editor 執行：
 *
 *     create table journal_entries (
 *       id uuid primary key default gen_random_uuid(),
 *       user_id uuid references auth.users not null,
 *       date text not null,
 *       market text default '',
 *       concept text default '',
 *       stocks text default '',
 *       updated_at timestamptz default now(),
 *       unique(user_id, date)
 *     );
 *     alter table journal_entries enable row level security;
 *     create policy "own" on journal_entries for all using (auth.uid()=user_id);
 *
 *     create table book_progress (
 *       id uuid primary key default gen_random_uuid(),
 *       user_id uuid references auth.users not null,
 *       book_idx int not null,
 *       page int default 0,
 *       notes jsonb default '[]',
 *       updated_at timestamptz default now(),
 *       unique(user_id, book_idx)
 *     );
 *     alter table book_progress enable row level security;
 *     create policy "own" on book_progress for all using (auth.uid()=user_id);
 *
 *     create table portfolio (
 *       id uuid primary key default gen_random_uuid(),
 *       user_id uuid references auth.users not null,
 *       ticker text not null,
 *       shares numeric not null,
 *       cost_basis numeric not null,
 *       stop_loss numeric,
 *       take_profit numeric,
 *       notes text default '',
 *       created_at timestamptz default now(),
 *       updated_at timestamptz default now(),
 *       unique(user_id, ticker)
 *     );
 *     alter table portfolio enable row level security;
 *     create policy "own" on portfolio for all using (auth.uid()=user_id);
 *
 *  3. Settings → API → 複製 Project URL & anon key 填入下方
 * ══════════════════════════════════════════════
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── 🔧 填入你的 Supabase 設定 ─────────────────
const SUPABASE_URL = "https://YOUR_PROJECT_ID.supabase.co";
const SUPABASE_KEY = "YOUR_ANON_KEY";
const ANTHROPIC_PROXY = "https://api.anthropic.com/v1/messages"; // 若有 CORS proxy 請換掉
// ──────────────────────────────────────────────

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const TODAY = new Date().toISOString().slice(0, 10);

// ═══════════════════════════════════════════════
//  DATA: 每日學習內容（技術指標 + 大師策略輪替）
// ═══════════════════════════════════════════════

const DAILY_LESSONS = [
  // ── 技術指標日 ──
  {
    type: "indicator", short: "RSI", name: "相對強弱指數", color: "#f97316",
    desc: "衡量動能的震盪指標（0-100），>70 超買、<30 超賣。",
    formula: "RSI = 100 − 100÷(1 + 平均漲幅÷平均跌幅)",
    tip: "底部背離：股價創新低但 RSI 不創新低 → 潛在反轉訊號。",
    strategy: "單靠 RSI 不夠！RSI<30 只是必要條件，需配合：基本面無惡化、成交量縮、K線出現下影線，才考慮進場。",
    masters: ["巴菲特：RSI 超賣時評估是否有安全邊際，而非追逐反彈。", "索羅斯：RSI 底背離配合宏觀轉折 = 重倉機會。"],
  },
  // ── 大師策略日 ──
  {
    type: "master", name: "巴菲特：護城河選股法", short: "Buffett", color: "#f59e0b",
    master: "Warren Buffett",
    avatar: "🏰",
    philosophy: "「用合理價格買入優秀公司，遠比用便宜價格買入普通公司要好。」",
    entry: [
      "公司具備可持續護城河（品牌、網路效應、成本優勢、轉換成本）",
      "ROE 連續 10 年 >15%，負債率低",
      "自由現金流充沛，管理層誠信",
      "估值：P/E 合理，或 PEG<1",
    ],
    exit: [
      "護城河被侵蝕（競爭對手顛覆、市佔率持續下滑）",
      "管理層出現誠信問題",
      "估值嚴重泡沫化（>3倍合理估值）",
      "發現更好的資金去處",
    ],
    avoid: "不要因為短期股價下跌而賣出好公司；不要投資自己不理解的業務。",
    caseStudy: "可口可樂（KO）：1988年大量買入，持有至今。品牌護城河+全球分銷體系無可複製。",
  },
  {
    type: "indicator", short: "MACD", name: "指數移動平均聚散", color: "#3b82f6",
    desc: "快慢 EMA 差值，金叉看多、死叉看空，柱狀圖顯示動能強弱。",
    formula: "MACD = EMA(12) − EMA(26)；Signal = EMA(9)",
    tip: "柱狀圖由負翻正 + MACD 穿越訊號線 = 金叉買入參考。",
    strategy: "MACD 是滯後指標，最適合確認趨勢而非預測。進場策略：等週線 MACD 金叉後，日線回調不破訊號線再進場，勝率更高。",
    masters: ["費雪：MACD 金叉後確認公司基本面未惡化才加碼。", "達利歐：MACD 反映信用週期，週線級別更重要。"],
  },
  {
    type: "master", name: "索羅斯：反射理論", short: "Soros", color: "#8b5cf6",
    master: "George Soros",
    avatar: "🌊",
    philosophy: "「市場永遠是錯的。重要的不是你是否正確，而是當你正確時能賺多少。」",
    entry: [
      "識別市場的錯誤定價（Misconception）",
      "宏觀趨勢支持你的方向（央行政策、資金流向）",
      "市場情緒極度悲觀或樂觀（反向指標）",
      "建立初始小倉位測試假設",
    ],
    exit: [
      "原始假設被證偽",
      "市場不按預期方向移動時快速止損",
      "情緒反轉、市場開始共識你的觀點（泡沫頂部）",
      "身體給你不適感時（索羅斯著名的背痛訊號）",
    ],
    avoid: "不要固執己見；市場告訴你錯了就立即認錯，絕不攤平虧損部位。",
    caseStudy: "1992年做空英鎊：英國加息無法維持、德國馬克強勢，押注英鎊必然退出 ERM，單日獲利 10 億美元。",
  },
  {
    type: "indicator", short: "BB", name: "布林帶", color: "#10b981",
    desc: "20MA ± 2σ 形成通道，帶寬反映波動率。",
    formula: "上軌 = MA20 + 2σ；下軌 = MA20 − 2σ",
    tip: "帶寬收窄（Squeeze）是大行情前兆；收窄後放量突破方向即為趨勢。",
    strategy: "布林帶策略：均值回歸 vs 趨勢突破。震盪市用回歸（碰下軌買、碰上軌賣）；趨勢市用突破（突破上軌加碼、跌破中軌減碼）。先判斷市場狀態再選策略。",
    masters: ["林區：股價長期在布林帶下軌，但公司基本面改善 = 巨大機會。", "蒙格：布林帶收窄反映市場猶豫，此時深入研究基本面更有價值。"],
  },
  {
    type: "master", name: "查理蒙格：逆向思維", short: "Munger", color: "#ec4899",
    master: "Charlie Munger",
    avatar: "🧠",
    philosophy: "「反過來想，永遠反過來想。告訴我你會怎麼死，這樣我就可以避免。」",
    entry: [
      "用多元思維模型交叉驗證（心理學+經濟學+物理學）",
      "問：『什麼因素會讓這家公司失敗？』無法找到才進場",
      "等待『胖子球』（確定性極高的機會）",
      "集中持股，只買最確定的 5-10 檔",
    ],
    exit: [
      "發現自己的分析有根本性的錯誤",
      "公司的商業模式被新科技顛覆",
      "管理層出現道德問題",
      "公司開始做自己不擅長的事（多角化擴張）",
    ],
    avoid: "避免『嫉妒、怨恨、過度樂觀、自憐』四種心理偏誤；這些是投資最大的敵人。",
    caseStudy: "波克夏收購喜詩糖果（1972）：看似昂貴，但品牌定價權+輕資產模式，讓蒙格說服巴菲特，成為波克夏最重要的投資哲學轉捩點。",
  },
  {
    type: "indicator", short: "VOL", name: "成交量分析", color: "#06b6d4",
    desc: "「量是因，價是果」。成交量是市場共識的最真實反映。",
    formula: "量比 = 今日量÷5日均量；OBV = 累積量能指標",
    tip: "縮量創新高要小心；放量突破才有效；地量往往是底部訊號。",
    strategy: "量價四種關係：放量上漲（強勢）、縮量上漲（需謹慎）、放量下跌（恐慌出逃，可能接近底部）、縮量下跌（無量陰跌最危險，找不到買家）。",
    masters: ["彼得林區：機構大量買入（成交量異常放大）是最好的背書。", "索羅斯：成交量是市場情緒的溫度計，極度恐慌的成交量高峰往往是轉折點。"],
  },
  {
    type: "master", name: "彼得林區：GARP 成長策略", short: "Lynch", color: "#f97316",
    master: "Peter Lynch",
    avatar: "📈",
    philosophy: "「投資你懂的東西。如果你每天使用某公司的產品，你可能比華爾街更早發現它的潛力。」",
    entry: [
      "PEG<1（本益成長比，結合成長率評估估值）",
      "你在生活中親身體驗過公司的產品/服務",
      "機構持股比例低（Wall Street 尚未發現）",
      "業績連續加速成長，但股價未反應",
    ],
    exit: [
      "PEG>2，估值過高",
      "公司開始多角化（林區稱為『Diworsification』）",
      "原始投資論點已實現",
      "內部人士大規模賣出持股",
    ],
    avoid: "避開熱門產業最熱門的股票；避免聽信小道消息；不要因為股票已漲很多就不買、因為已跌很多就不賣。",
    caseStudy: "Dunkin' Donuts（1980s）：林區在麥哲倫基金時，因每天吃甜甜圈發現這家公司，大量買入，獲利超過 10 倍。",
  },
  {
    type: "indicator", short: "KD", name: "隨機指標", color: "#a78bfa",
    desc: "衡量收盤價在近期高低區間的位置，K 快 D 慢，交叉產生訊號。",
    formula: "RSV=(收盤-N日低)÷(N日高-N日低)×100；K=EMA(RSV,3)",
    tip: "低檔（<20）金叉買入；高檔（>80）死叉減倉。配合趨勢方向使用。",
    strategy: "KD 策略分兩種市場：震盪市直接用金死叉；趨勢市只做順勢方向的訊號（多頭市場只做金叉，忽略死叉）。背離訊號（股價新高但KD不新高）是趨勢轉弱警告。",
    masters: ["葛拉漢：KD 超賣區出現的股票，優先用安全邊際法篩選。", "林區：KD 低檔震盪的股票，往往是機構尚未介入的潛力股。"],
  },
  {
    type: "master", name: "葛拉漢：安全邊際法", short: "Graham", color: "#10b981",
    master: "Benjamin Graham",
    avatar: "🎓",
    philosophy: "「股票是部分的企業所有權，不是賭場籌碼。安全邊際是投資中唯一真正重要的概念。」",
    entry: [
      "股價低於內在價值 40-50%（安全邊際）",
      "P/B < 1.5 或 P/E < 15",
      "流動比率 > 2，負債率低",
      "連續 10 年無虧損記錄",
    ],
    exit: [
      "股價達到內在價值（不貪心）",
      "持有 2-3 年後股價仍未反應價值",
      "基本面惡化，內在價值大幅下降",
      "找到安全邊際更大的標的",
    ],
    avoid: "不要試圖預測市場；「市場先生」是你的服務員，不是你的指導老師；情緒化是最大的敵人。",
    caseStudy: "GEICO 保險（1948）：以遠低於帳面價值買入，當時市場錯誤定價。此後成長 100 倍以上，是安全邊際策略的經典案例。",
  },
  {
    type: "indicator", short: "MA", name: "均線系統", color: "#fbbf24",
    desc: "20/50/200MA 構成短中長期趨勢判斷基礎，均線排列決定市場結構。",
    formula: "SMA(n) = Σ收盤價 ÷ n",
    tip: "多頭排列（20>50>200）+ 股價在均線之上 = 趨勢最強格局。",
    strategy: "均線策略核心：200MA 是機構最看重的分界線。進場策略：股價跌破200MA後反彈站回，且成交量縮（代表賣壓耗盡）是經典買點。停損設在200MA下方2-3%。",
    masters: ["達利歐：均線反映信用週期節奏，200MA 代表長期資金成本線。", "巴菲特：不看短期均線，但 200MA 長期趨勢與他的基本面分析往往吻合。"],
  },
  {
    type: "master", name: "達利歐：全天候策略", short: "Dalio", color: "#06b6d4",
    master: "Ray Dalio",
    avatar: "⚖️",
    philosophy: "「我最大的錯誤是自以為知道。多元化是投資唯一的免費午餐。」",
    entry: [
      "基於宏觀經濟週期（成長+通膨四象限）配置資產",
      "每個資產類別在不同環境下表現不同，需均衡分配風險",
      "確認所在的經濟環境（成長加速/減速、通膨上升/下降）",
      "個股選擇在該環境下最受益的板塊",
    ],
    exit: [
      "宏觀環境轉變（如進入衰退期，減少股票、增加債券）",
      "持倉與宏觀環境不再匹配",
      "風險平價失衡（某一資產風險貢獻過大）",
      "達到目標回報率，再平衡至目標配置",
    ],
    avoid: "不要把所有資金押注單一資產或觀點；不要忽視宏觀因素；過度自信是虧損的根源。",
    caseStudy: "2008年金融危機：橋水全天候基金因持有國債和黃金對沖，在大部分基金虧損時仍保持正收益，驗證了宏觀對沖的重要性。",
  },
  {
    type: "indicator", short: "Fib", name: "費波那契回撤", color: "#f43f5e",
    desc: "黃金比例標示潛在支撐與阻力，0.618 是機構最重視的回撤位。",
    formula: "回撤位 = 高點 − (高點−低點) × 比率（0.236/0.382/0.5/0.618）",
    tip: "0.618 回撤位配合均線支撐和成交量縮，是高勝率進場點。",
    strategy: "Fib 回撤實戰：先確認趨勢向上，等待回調至0.382或0.618，觀察是否出現：K線止跌訊號+成交量萎縮+RSI接近50。三者同時出現才進場，停損設在0.786下方。",
    masters: ["費雪：回調到Fib支撐位的優質成長股是最佳加碼時機。", "索羅斯：Fib 位置配合市場情緒極端值，是重倉押注的最佳入口。"],
  },
  {
    type: "master", name: "費雪：成長股哲學", short: "Fisher", color: "#a78bfa",
    master: "Philip Fisher",
    avatar: "🌱",
    philosophy: "「最好的投資機會，是買入優秀公司並持有非常長的時間。時間是優秀公司的朋友。」",
    entry: [
      "公司在快速成長的市場有領先地位",
      "管理層誠實且有執行能力（費雪著名的『Scuttlebutt』調查法）",
      "研發投入高且持續創新",
      "利潤率高且持續改善",
    ],
    exit: [
      "公司失去競爭優勢（通常是管理層問題）",
      "成長故事根本上被打破",
      "發現買入時的判斷有根本性錯誤",
      "（費雪幾乎不賣，認為賣出的理由極少成立）",
    ],
    avoid: "不要因為多元化而買入你不充分了解的公司；不要只看財報，要實地調查供應商、競爭對手、客戶。",
    caseStudy: "德州儀器（TI）：費雪在1950s大量買入，持有數十年。通過訪談員工、客戶確認其技術護城河，遠在機構發現前佈局。",
  },
];

const BOOKS = [
  { title: "巴菲特致股東信", author: "Warren Buffett", cover: "🏦", totalPages: 380 },
  { title: "彼得林區：選股戰略", author: "Peter Lynch", cover: "📈", totalPages: 312 },
  { title: "聰明的投資人", author: "Benjamin Graham", cover: "🎓", totalPages: 424 },
  { title: "窮查理的普通常識", author: "Charlie Munger", cover: "🧠", totalPages: 288 },
  { title: "股票作手回憶錄", author: "Jesse Livermore", cover: "📉", totalPages: 256 },
  { title: "費雪成長股投資", author: "Philip Fisher", cover: "🌱", totalPages: 198 },
];

function getDailyLesson() {
  const base = new Date("2024-01-01");
  const diff = Math.floor((new Date() - base) / 86400000);
  return DAILY_LESSONS[((diff % DAILY_LESSONS.length) + DAILY_LESSONS.length) % DAILY_LESSONS.length];
}

// ═══════════════════════════════════════════════
//  STYLES
// ═══════════════════════════════════════════════

const S = {
  page: { minHeight: "100vh", background: "#070b12", backgroundImage: "radial-gradient(ellipse 80% 50% at 10% 0%,rgba(59,130,246,.07) 0%,transparent 60%),radial-gradient(ellipse 60% 40% at 90% 100%,rgba(139,92,246,.06) 0%,transparent 60%)", fontFamily: "'Noto Sans TC','PingFang TC',-apple-system,sans-serif", color: "#dde1ea" },
  inner: { maxWidth: 680, margin: "0 auto", padding: "0 18px 80px" },
  card: { background: "rgba(255,255,255,.035)", border: "1px solid rgba(255,255,255,.07)", borderRadius: 14, padding: "18px 20px" },
  ta: { width: "100%", minHeight: 86, background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.09)", borderRadius: 10, padding: "12px 14px", color: "#dde1ea", fontSize: 14, lineHeight: 1.75, resize: "vertical", outline: "none", fontFamily: "inherit", boxSizing: "border-box" },
  lbl: { fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", color: "#6b7280", display: "block", marginBottom: 8 },
  inp: { width: "100%", padding: "10px 13px", borderRadius: 9, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)", color: "#dde1ea", fontSize: 14, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
};

const Card = ({ children, style }) => <div style={{ ...S.card, ...style }}>{children}</div>;
const Chip = ({ label, color = "#3b82f6" }) => <span style={{ display: "inline-block", padding: "2px 9px", borderRadius: 99, fontSize: 11, fontWeight: 700, background: color + "22", color, border: `1px solid ${color}44`, letterSpacing: .5 }}>{label}</span>;
const SaveBadge = ({ s }) => {
  const m = { saving: ["同步中", "#fbbf24"], saved: ["✓ 已儲存", "#10b981"], error: ["✗ 失敗", "#ef4444"] };
  const [t, c] = m[s] || ["", "#0000"];
  return <span style={{ fontSize: 11, color: c, transition: "color .3s" }}>{t}</span>;
};
const Divider = () => <div style={{ borderTop: "1px solid rgba(255,255,255,.06)", margin: "18px 0" }} />;

// ═══════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════

function AuthScreen() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false); const [msg, setMsg] = useState(null);

  const go = async () => {
    setLoading(true); setMsg(null);
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
      } else {
        const { error } = await sb.auth.signUp({ email, password: pw });
        if (error) throw error;
        setMsg({ ok: true, text: "✉️ 確認信已寄出，請驗證後登入" }); setMode("login"); setLoading(false); return;
      }
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setLoading(false);
  };

  return (
    <div style={{ ...S.page, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 44, marginBottom: 10 }}>📒</div>
          <h1 style={{ fontSize: 26, fontWeight: 900, margin: "0 0 6px", background: "linear-gradient(135deg,#dde1ea,#60a5fa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>投資學習日誌</h1>
          <p style={{ color: "#4b5563", fontSize: 13, margin: 0 }}>US Equity · Masters Strategy · Portfolio</p>
        </div>
        <Card>
          <div style={{ display: "flex", gap: 4, marginBottom: 18, background: "rgba(255,255,255,.04)", borderRadius: 8, padding: 4 }}>
            {[["login", "登入"], ["signup", "註冊"]].map(([m, l]) => (
              <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: 8, borderRadius: 6, border: "none", cursor: "pointer", background: mode === m ? "rgba(59,130,246,.2)" : "transparent", color: mode === m ? "#60a5fa" : "#6b7280", fontWeight: 700, fontSize: 13 }}>{l}</button>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} style={S.inp} />
            <input type="password" placeholder="密碼（至少 6 位）" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} style={S.inp} />
            {msg && <div style={{ fontSize: 13, color: msg.ok ? "#10b981" : "#ef4444", padding: "8px 12px", background: (msg.ok ? "#10b98112" : "#ef444412"), borderRadius: 8 }}>{msg.text}</div>}
            <button onClick={go} disabled={loading} style={{ padding: 12, borderRadius: 10, border: "none", cursor: loading ? "default" : "pointer", background: loading ? "rgba(59,130,246,.2)" : "#2563eb", color: "#fff", fontWeight: 700, fontSize: 15 }}>
              {loading ? "處理中..." : mode === "login" ? "登入" : "建立帳號"}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════
//  TAB: 今日學習（指標 or 大師策略）
// ═══════════════════════════════════════════════

function LessonTab() {
  const lesson = getDailyLesson();
  const c = lesson.color;

  if (lesson.type === "indicator") return (
    <div>
      <Card style={{ marginBottom: 16, borderColor: c + "44", background: `linear-gradient(150deg,${c}10,transparent)` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 10, color: c, fontWeight: 700, letterSpacing: 2, marginBottom: 4 }}>TODAY · TECHNICAL INDICATOR</div>
            <div style={{ fontSize: 30, fontWeight: 900, color: "#f3f4f6", lineHeight: 1 }}>{lesson.short}</div>
            <div style={{ fontSize: 14, color: "#9ca3af", marginTop: 4 }}>{lesson.name}</div>
          </div>
          <div style={{ width: 54, height: 54, borderRadius: 13, background: c + "20", border: `2px solid ${c}44`, display: "flex", alignItems: "center", justifyContent: "center", color: c, fontWeight: 900, fontSize: 17 }}>{lesson.short[0]}</div>
        </div>
        <p style={{ color: "#c4c9d4", fontSize: 14, lineHeight: 1.8, margin: "0 0 14px" }}>{lesson.desc}</p>
        <div style={{ background: "rgba(0,0,0,.3)", borderRadius: 8, padding: "10px 14px", marginBottom: 12, fontFamily: "monospace" }}>
          <div style={{ fontSize: 10, color: c, fontWeight: 700, letterSpacing: 2, marginBottom: 4 }}>FORMULA</div>
          <div style={{ color: "#dde1ea", fontSize: 12, lineHeight: 1.7 }}>{lesson.formula}</div>
        </div>
        <div style={{ background: c + "12", borderLeft: `3px solid ${c}`, borderRadius: "0 8px 8px 0", padding: "10px 14px", marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: c, fontWeight: 700, marginBottom: 4 }}>🔑 實戰提示</div>
          <div style={{ color: "#c4c9d4", fontSize: 13, lineHeight: 1.7 }}>{lesson.tip}</div>
        </div>
      </Card>

      <Card style={{ marginBottom: 16, borderColor: "#fbbf2433" }}>
        <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700, letterSpacing: 2, marginBottom: 10 }}>⚠️ 指標不等於策略 — 完整進場邏輯</div>
        <p style={{ color: "#c4c9d4", fontSize: 14, lineHeight: 1.8, margin: 0 }}>{lesson.strategy}</p>
      </Card>

      <Card>
        <div style={{ fontSize: 11, color: "#a78bfa", fontWeight: 700, letterSpacing: 2, marginBottom: 10 }}>🧠 大師怎麼用這個指標</div>
        {lesson.masters.map((m, i) => (
          <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: i < lesson.masters.length - 1 ? "1px solid rgba(255,255,255,.05)" : "none" }}>
            <span style={{ fontSize: 16 }}>💬</span>
            <span style={{ color: "#c4c9d4", fontSize: 13, lineHeight: 1.7 }}>{m}</span>
          </div>
        ))}
      </Card>
    </div>
  );

  // Master lesson
  return (
    <div>
      <Card style={{ marginBottom: 16, borderColor: c + "44", background: `linear-gradient(150deg,${c}10,transparent)` }}>
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 16 }}>
          <div style={{ fontSize: 40, width: 60, height: 60, borderRadius: 14, background: c + "20", border: `2px solid ${c}44`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{lesson.avatar}</div>
          <div>
            <div style={{ fontSize: 10, color: c, fontWeight: 700, letterSpacing: 2, marginBottom: 4 }}>TODAY · MASTER STRATEGY</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: "#f3f4f6" }}>{lesson.master}</div>
            <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 2 }}>{lesson.name}</div>
          </div>
        </div>
        <div style={{ background: "rgba(0,0,0,.25)", borderLeft: `3px solid ${c}`, borderRadius: "0 8px 8px 0", padding: "12px 16px", fontStyle: "italic", color: "#e5e7eb", fontSize: 14, lineHeight: 1.8 }}>
          {lesson.philosophy}
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        {[
          { title: "✅ 進場條件", items: lesson.entry, color: "#10b981" },
          { title: "🚪 出場紀律", items: lesson.exit, color: "#ef4444" },
        ].map(({ title, items, color }) => (
          <Card key={title}>
            <div style={{ fontSize: 12, color, fontWeight: 700, marginBottom: 10 }}>{title}</div>
            {items.map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                <span style={{ color, fontSize: 12, marginTop: 1, flexShrink: 0 }}>•</span>
                <span style={{ color: "#c4c9d4", fontSize: 12, lineHeight: 1.65 }}>{it}</span>
              </div>
            ))}
          </Card>
        ))}
      </div>

      <Card style={{ marginBottom: 12, borderColor: "#fbbf2433" }}>
        <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700, marginBottom: 8 }}>⚠️ 避免的錯誤</div>
        <p style={{ color: "#c4c9d4", fontSize: 13, lineHeight: 1.75, margin: 0 }}>{lesson.avoid}</p>
      </Card>

      <Card>
        <div style={{ fontSize: 11, color: "#60a5fa", fontWeight: 700, letterSpacing: 1, marginBottom: 8 }}>📚 經典案例</div>
        <p style={{ color: "#c4c9d4", fontSize: 13, lineHeight: 1.75, margin: 0 }}>{lesson.caseStudy}</p>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════
//  TAB: 持倉管理
// ═══════════════════════════════════════════════

function PortfolioTab({ userId }) {
  const [positions, setPositions] = useState([]);
  const [prices, setPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | "add" | {id,...}
  const [csvModal, setCsvModal] = useState(false);
  const [aiModal, setAiModal] = useState(null);
  const [form, setForm] = useState({ ticker: "", shares: "", cost_basis: "", stop_loss: "", take_profit: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const fileRef = useRef();

  useEffect(() => {
    load();
  }, [userId]);

  const load = async () => {
    const { data } = await sb.from("portfolio").select("*").eq("user_id", userId).order("ticker");
    setPositions(data || []);
    setLoading(false);
  };

  // 模擬價格（實際需接 API）
  const mockPrice = (ticker) => {
    const seed = ticker.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    return Math.round((50 + (seed % 400)) * 100) / 100;
  };

  useEffect(() => {
    if (positions.length) {
      const p = {};
      positions.forEach(pos => { p[pos.ticker] = mockPrice(pos.ticker); });
      setPrices(p);
    }
  }, [positions]);

  const openAdd = () => { setForm({ ticker: "", shares: "", cost_basis: "", stop_loss: "", take_profit: "", notes: "" }); setModal("add"); };
  const openEdit = (pos) => { setForm({ ticker: pos.ticker, shares: String(pos.shares), cost_basis: String(pos.cost_basis), stop_loss: String(pos.stop_loss || ""), take_profit: String(pos.take_profit || ""), notes: pos.notes || "" }); setModal(pos); };

  const savePosition = async () => {
    setSaving(true);
    const payload = {
      user_id: userId,
      ticker: form.ticker.toUpperCase().trim(),
      shares: parseFloat(form.shares),
      cost_basis: parseFloat(form.cost_basis),
      stop_loss: form.stop_loss ? parseFloat(form.stop_loss) : null,
      take_profit: form.take_profit ? parseFloat(form.take_profit) : null,
      notes: form.notes,
      updated_at: new Date().toISOString(),
    };
    if (modal === "add") {
      await sb.from("portfolio").insert(payload);
    } else {
      await sb.from("portfolio").update(payload).eq("id", modal.id);
    }
    setSaving(false); setModal(null); load();
  };

  const deletePos = async (id) => {
    await sb.from("portfolio").delete().eq("id", id); load();
  };

  // CSV 匯入（FirstTrade 格式）
  const handleCSV = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const lines = ev.target.result.split("\n").filter(l => l.trim());
      // FirstTrade CSV 格式：Symbol, Quantity, Price, ...
      const parsed = [];
      lines.forEach((line, i) => {
        if (i === 0) return; // 跳過 header
        const cols = line.split(",").map(c => c.trim().replace(/"/g, ""));
        if (!cols[0] || isNaN(parseFloat(cols[1]))) return;
        parsed.push({ ticker: cols[0].toUpperCase(), shares: parseFloat(cols[1]), cost_basis: parseFloat(cols[2]) || 0, notes: "從 FirstTrade 匯入" });
      });
      setCsvModal(parsed);
    };
    reader.readAsText(file);
  };

  const importCSV = async (rows) => {
    for (const row of rows) {
      await sb.from("portfolio").upsert({ user_id: userId, ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id,ticker" });
    }
    setCsvModal(null); load();
  };

  // AI 大師適配分析
  const analyzeWithAI = async (pos) => {
    setAiModal(pos); setAiLoading(true); setAiResult("");
    const currentPrice = prices[pos.ticker] || pos.cost_basis;
    const pnlPct = ((currentPrice - pos.cost_basis) / pos.cost_basis * 100).toFixed(1);
    const prompt = `你是一位整合多位投資大師策略的顧問。我持有 ${pos.ticker}，買入成本 $${pos.cost_basis}，目前模擬價格 $${currentPrice}（損益 ${pnlPct}%），持股 ${pos.shares} 股。${pos.notes ? `備註：${pos.notes}` : ""}

請用繁體中文，從以下大師角度分析這個持倉的策略適配性，並給出具體建議（每位大師100字內）：
1. 巴菲特（護城河/長期持有）
2. 彼得林區（GARP/PEG）
3. 索羅斯（動能/風險管理）
4. 葛拉漢（安全邊際）

最後給出「最適合此持倉的策略」建議，以及停損和停利的參考位置。格式：直接分段，不要 markdown。`;

    try {
      const res = await fetch(ANTHROPIC_PROXY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, messages: [{ role: "user", content: prompt }] }),
      });
      const data = await res.json();
      setAiResult(data.content?.[0]?.text || "分析失敗，請稍後再試");
    } catch {
      setAiResult("無法連接 AI 服務，請確認設定。");
    }
    setAiLoading(false);
  };

  const totalValue = positions.reduce((s, p) => s + (prices[p.ticker] || p.cost_basis) * p.shares, 0);
  const totalCost = positions.reduce((s, p) => s + p.cost_basis * p.shares, 0);
  const totalPnl = totalValue - totalCost;

  return (
    <div>
      {/* Summary */}
      {positions.length > 0 && (
        <Card style={{ marginBottom: 16, background: `linear-gradient(135deg,${totalPnl >= 0 ? "rgba(16,185,129,.08)" : "rgba(239,68,68,.08)"},transparent)`, borderColor: totalPnl >= 0 ? "#10b98144" : "#ef444444" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div><div style={S.lbl}>總持倉市值</div><div style={{ fontSize: 24, fontWeight: 900, color: "#f3f4f6" }}>${totalValue.toLocaleString("en", { maximumFractionDigits: 0 })}</div></div>
            <div style={{ textAlign: "right" }}>
              <div style={S.lbl}>總損益</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: totalPnl >= 0 ? "#10b981" : "#ef4444" }}>
                {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(0)} ({((totalPnl / totalCost) * 100).toFixed(1)}%)
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11, color: "#4b5563", marginTop: 8 }}>⚠️ 股價為模擬數據，請在設定中接入真實報價 API</div>
        </Card>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button onClick={openAdd} style={{ flex: 1, padding: "10px 14px", borderRadius: 10, border: "1px solid rgba(59,130,246,.4)", background: "rgba(59,130,246,.12)", color: "#60a5fa", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>＋ 新增持股</button>
        <button onClick={() => fileRef.current.click()} style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.04)", color: "#9ca3af", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>📂 匯入 CSV</button>
        <input ref={fileRef} type="file" accept=".csv" onChange={handleCSV} style={{ display: "none" }} />
      </div>

      {/* CSV import hint */}
      <div style={{ fontSize: 12, color: "#4b5563", marginBottom: 16, padding: "8px 12px", background: "rgba(255,255,255,.02)", borderRadius: 8, border: "1px solid rgba(255,255,255,.05)" }}>
        📋 FirstTrade CSV 匯入：登入 FirstTrade → Accounts → Positions → Download → 上傳此檔案
      </div>

      {loading && <div style={{ textAlign: "center", color: "#4b5563", padding: 40 }}>載入中...</div>}

      {/* Position cards */}
      {positions.map(pos => {
        const cur = prices[pos.ticker] || pos.cost_basis;
        const pnl = (cur - pos.cost_basis) * pos.shares;
        const pnlPct = ((cur - pos.cost_basis) / pos.cost_basis * 100);
        const isUp = pnl >= 0;
        const hitStop = pos.stop_loss && cur <= pos.stop_loss;
        const hitTarget = pos.take_profit && cur >= pos.take_profit;
        return (
          <Card key={pos.id} style={{ marginBottom: 10, borderColor: hitStop ? "#ef444444" : hitTarget ? "#10b98144" : "rgba(255,255,255,.07)" }}>
            {(hitStop || hitTarget) && (
              <div style={{ fontSize: 12, color: hitStop ? "#ef4444" : "#10b981", background: hitStop ? "#ef444412" : "#10b98112", borderRadius: 6, padding: "4px 10px", marginBottom: 10, fontWeight: 700 }}>
                {hitStop ? "⚠️ 已觸及停損價！" : "🎯 已達到停利目標！"}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#f3f4f6" }}>{pos.ticker}</div>
                <Chip label={`${pos.shares} 股`} color="#6b7280" />
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 18, fontWeight: 900, color: isUp ? "#10b981" : "#ef4444" }}>
                  {isUp ? "+" : ""}${pnl.toFixed(0)}
                </div>
                <div style={{ fontSize: 12, color: isUp ? "#10b981" : "#ef4444" }}>{isUp ? "▲" : "▼"} {Math.abs(pnlPct).toFixed(2)}%</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 16, fontSize: 12, color: "#9ca3af", marginBottom: 10 }}>
              <span>成本 <b style={{ color: "#dde1ea" }}>${pos.cost_basis}</b></span>
              <span>現價 <b style={{ color: "#dde1ea" }}>${cur}</b></span>
              {pos.stop_loss && <span>停損 <b style={{ color: "#ef4444" }}>${pos.stop_loss}</b></span>}
              {pos.take_profit && <span>停利 <b style={{ color: "#10b981" }}>${pos.take_profit}</b></span>}
            </div>
            {pos.notes && <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 10 }}>📝 {pos.notes}</div>}
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={() => analyzeWithAI(pos)} style={{ flex: 1, padding: "6px", borderRadius: 8, border: "1px solid rgba(167,139,250,.3)", background: "rgba(167,139,250,.08)", color: "#a78bfa", fontSize: 12, cursor: "pointer", fontWeight: 600 }}>🧠 大師分析</button>
              <button onClick={() => openEdit(pos)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#9ca3af", fontSize: 12, cursor: "pointer" }}>編輯</button>
              <button onClick={() => deletePos(pos.id)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(239,68,68,.2)", background: "transparent", color: "#ef4444", fontSize: 12, cursor: "pointer" }}>刪除</button>
            </div>
          </Card>
        );
      })}

      {positions.length === 0 && !loading && (
        <div style={{ textAlign: "center", color: "#4b5563", padding: 48 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📊</div>
          <div>還沒有持股，點選「新增持股」或匯入 FirstTrade CSV</div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modal !== null && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div style={{ width: "100%", maxWidth: 500, background: "#0f1623", border: "1px solid rgba(255,255,255,.1)", borderRadius: 18, padding: 24 }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 18, color: "#f3f4f6" }}>{modal === "add" ? "新增持股" : `編輯 ${form.ticker}`}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              {[
                { key: "ticker", label: "股票代號", placeholder: "AAPL", disabled: modal !== "add" },
                { key: "shares", label: "股數", placeholder: "100" },
                { key: "cost_basis", label: "買入均價 ($)", placeholder: "150.00" },
                { key: "", label: "" },
                { key: "stop_loss", label: "停損價 ($)", placeholder: "135.00" },
                { key: "take_profit", label: "停利價 ($)", placeholder: "180.00" },
              ].map(({ key, label, placeholder, disabled }, i) => (
                key ? (
                  <div key={i}>
                    <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 5 }}>{label}</div>
                    <input value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder} disabled={disabled} style={{ ...S.inp, opacity: disabled ? .5 : 1 }} />
                  </div>
                ) : <div key={i} />
              ))}
            </div>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 5 }}>備註 / 投資論點</div>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="為什麼買這檔？" style={{ ...S.ta, minHeight: 64 }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setModal(null)} style={{ flex: 1, padding: 12, borderRadius: 10, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#9ca3af", cursor: "pointer", fontWeight: 600 }}>取消</button>
              <button onClick={savePosition} disabled={saving} style={{ flex: 2, padding: 12, borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: 700 }}>{saving ? "儲存中..." : "確認儲存"}</button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Preview Modal */}
      {csvModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 480, background: "#0f1623", border: "1px solid rgba(255,255,255,.1)", borderRadius: 18, padding: 24, maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4, color: "#f3f4f6" }}>確認匯入 FirstTrade 持倉</div>
            <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 16 }}>共 {csvModal.length} 筆，相同代號將覆蓋現有資料</div>
            {csvModal.map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: "rgba(255,255,255,.03)", borderRadius: 8, marginBottom: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 700, color: "#f3f4f6" }}>{r.ticker}</span>
                <span style={{ color: "#9ca3af" }}>{r.shares} 股 @ ${r.cost_basis}</span>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button onClick={() => setCsvModal(null)} style={{ flex: 1, padding: 11, borderRadius: 10, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#9ca3af", cursor: "pointer", fontWeight: 600 }}>取消</button>
              <button onClick={() => importCSV(csvModal)} style={{ flex: 2, padding: 11, borderRadius: 10, border: "none", background: "#10b981", color: "#fff", cursor: "pointer", fontWeight: 700 }}>確認匯入</button>
            </div>
          </div>
        </div>
      )}

      {/* AI Analysis Modal */}
      {aiModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={e => e.target === e.currentTarget && setAiModal(null)}>
          <div style={{ width: "100%", maxWidth: 560, background: "#0f1623", border: "1px solid rgba(167,139,250,.3)", borderRadius: 18, padding: 24, maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, color: "#a78bfa", fontWeight: 700, letterSpacing: 2, marginBottom: 2 }}>AI 大師策略分析</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: "#f3f4f6" }}>{aiModal.ticker}</div>
              </div>
              <button onClick={() => setAiModal(null)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#9ca3af", cursor: "pointer" }}>關閉</button>
            </div>
            {aiLoading ? (
              <div style={{ textAlign: "center", padding: 40, color: "#6b7280" }}>
                <div style={{ fontSize: 28, marginBottom: 12, animation: "spin 1s linear infinite", display: "inline-block" }}>⚙️</div>
                <div>正在分析中，請稍候...</div>
              </div>
            ) : (
              <div style={{ color: "#c4c9d4", fontSize: 14, lineHeight: 1.85, whiteSpace: "pre-wrap" }}>{aiResult}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════
//  TAB: 今日日誌
// ═══════════════════════════════════════════════

function JournalTab({ userId }) {
  const [entry, setEntry] = useState({ market: "", concept: "", stocks: "" });
  const [status, setStatus] = useState("idle");
  const lesson = getDailyLesson();

  useEffect(() => {
    sb.from("journal_entries").select("*").eq("user_id", userId).eq("date", TODAY).single()
      .then(({ data }) => { if (data) setEntry({ market: data.market || "", concept: data.concept || "", stocks: data.stocks || "" }); });
  }, [userId]);

  const save = useCallback(async (field, val) => {
    const updated = { ...entry, [field]: val }; setEntry(updated); setStatus("saving");
    const { error } = await sb.from("journal_entries").upsert({ user_id: userId, date: TODAY, ...updated, updated_at: new Date().toISOString() }, { onConflict: "user_id,date" });
    setStatus(error ? "error" : "saved"); setTimeout(() => setStatus("idle"), 2500);
  }, [entry, userId]);

  return (
    <div>
      <Card style={{ marginBottom: 18, borderColor: lesson.color + "33", background: `linear-gradient(135deg,${lesson.color}10,transparent)` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 10, color: lesson.color, fontWeight: 700, letterSpacing: 2, marginBottom: 4 }}>{TODAY}</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: "#f3f4f6" }}>
              {lesson.type === "indicator" ? `📊 ${lesson.short} 學習日` : `🧠 ${lesson.master?.split(" ").pop()} 策略日`}
            </div>
            <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>{lesson.name}</div>
          </div>
          <div style={{ fontSize: 28 }}>{lesson.type === "indicator" ? "📐" : lesson.avatar}</div>
        </div>
      </Card>

      {[
        { field: "market", icon: "🔭", label: "今日市場觀察", ph: "大盤走勢、重要消息、板塊輪動、市場情緒..." },
        { field: "concept", icon: "💡", label: "今日學習心得", ph: `今日學習「${lesson.name}」的心得，或其他投資概念...` },
        { field: "stocks", icon: "📌", label: "持股 / 觀察想法", ph: "AAPL：突破200MA，配合今日學習的策略判斷...\nNVDA：...", tall: true },
      ].map(({ field, icon, label, ph, tall }) => (
        <div key={field} style={{ marginBottom: 14 }}>
          <span style={S.lbl}>{icon} {label}</span>
          <textarea key={entry[field] ? "filled" : "empty"} defaultValue={entry[field]} onBlur={e => save(field, e.target.value)} placeholder={ph} style={{ ...S.ta, minHeight: tall ? 110 : 86 }} />
        </div>
      ))}
      <div style={{ textAlign: "right" }}><SaveBadge s={status} /></div>
    </div>
  );
}

// ═══════════════════════════════════════════════
//  TAB: 閱讀筆記
// ═══════════════════════════════════════════════

function BookTab({ userId }) {
  const [bookIdx, setBookIdx] = useState(0);
  const [allP, setAllP] = useState({});
  const [noteIn, setNoteIn] = useState("");
  const [status, setStatus] = useState("idle");
  const cur = allP[bookIdx] || { page: 0, notes: [] };
  const book = BOOKS[bookIdx];
  const pct = Math.min(100, Math.round(cur.page / book.totalPages * 100));

  useEffect(() => {
    sb.from("book_progress").select("*").eq("user_id", userId).then(({ data }) => {
      if (data) { const m = {}; data.forEach(r => { m[r.book_idx] = { page: r.page || 0, notes: r.notes || [] }; }); setAllP(m); }
    });
  }, [userId]);

  const persist = async (idx, data) => {
    setStatus("saving");
    const { error } = await sb.from("book_progress").upsert({ user_id: userId, book_idx: idx, ...data, updated_at: new Date().toISOString() }, { onConflict: "user_id,book_idx" });
    setStatus(error ? "error" : "saved"); setTimeout(() => setStatus("idle"), 2500);
    if (!error) setAllP(p => ({ ...p, [idx]: data }));
  };

  const upPage = d => persist(bookIdx, { ...cur, page: Math.max(0, Math.min(book.totalPages, cur.page + d)) });
  const addNote = () => {
    if (!noteIn.trim()) return;
    persist(bookIdx, { ...cur, notes: [{ id: Date.now(), date: TODAY, page: cur.page, text: noteIn.trim() }, ...cur.notes] });
    setNoteIn("");
  };

  return (
    <div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 }}>
        {BOOKS.map((b, i) => {
          const p = allP[i] || { page: 0 };
          const bpct = Math.min(100, Math.round(p.page / b.totalPages * 100));
          return (
            <button key={i} onClick={() => setBookIdx(i)} style={{ display: "flex", alignItems: "center", gap: 14, padding: "11px 16px", borderRadius: 12, border: "1px solid", textAlign: "left", cursor: "pointer", borderColor: bookIdx === i ? "#8b5cf6" : "rgba(255,255,255,.06)", background: bookIdx === i ? "rgba(139,92,246,.1)" : "rgba(255,255,255,.02)" }}>
              <span style={{ fontSize: 24 }}>{b.cover}</span>
              <div style={{ flex: 1 }}>
                <div style={{ color: bookIdx === i ? "#c4b5fd" : "#dde1ea", fontWeight: 700, fontSize: 13 }}>{b.title}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                  <div style={{ flex: 1, height: 3, background: "rgba(255,255,255,.07)", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${bpct}%`, background: bookIdx === i ? "#8b5cf6" : "#374151", borderRadius: 99 }} />
                  </div>
                  <span style={{ fontSize: 11, color: "#6b7280", whiteSpace: "nowrap" }}>p.{p.page}/{b.totalPages}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          <div><span style={{ fontSize: 26, fontWeight: 900, color: "#c4b5fd" }}>{cur.page}</span><span style={{ color: "#6b7280", fontSize: 13 }}> / {book.totalPages} 頁</span></div>
          <span style={{ fontWeight: 700, color: "#8b5cf6", fontSize: 18 }}>{pct}%</span>
        </div>
        <div style={{ height: 5, background: "rgba(255,255,255,.06)", borderRadius: 99, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#7c3aed,#c4b5fd)", borderRadius: 99, transition: "width .4s" }} />
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[[-2, "−2 頁", "#ef4444"], [2, "+2 頁", "#10b981"], [3, "+3 頁", "#3b82f6"]].map(([d, l, c]) => (
            <button key={l} onClick={() => upPage(d)} style={{ flex: 1, padding: 8, borderRadius: 8, border: `1px solid ${c}33`, background: `${c}10`, color: c, fontSize: 13, cursor: "pointer", fontWeight: 600 }}>{l}</button>
          ))}
        </div>
      </Card>

      <span style={S.lbl}>✏️ 重點筆記</span>
      <div style={{ display: "flex", gap: 8, marginBottom: 4 }}>
        <textarea value={noteIn} onChange={e => setNoteIn(e.target.value)} placeholder={`記錄 p.${cur.page} 的金句、概念、個人感想...`} style={{ ...S.ta, flex: 1, minHeight: 70 }} />
        <button onClick={addNote} style={{ padding: "0 14px", borderRadius: 10, border: "1px solid rgba(139,92,246,.3)", background: "rgba(139,92,246,.12)", color: "#c4b5fd", fontSize: 13, cursor: "pointer", fontWeight: 700, alignSelf: "flex-end", height: 40 }}>儲存</button>
      </div>
      <div style={{ textAlign: "right", marginBottom: 14 }}><SaveBadge s={status} /></div>

      <div style={{ display: "flex", flexDirection: "column", gap: 9, maxHeight: 340, overflowY: "auto" }}>
        {cur.notes.length === 0 && <div style={{ color: "#4b5563", fontSize: 13, textAlign: "center", padding: 24 }}>開始記錄第一條筆記！</div>}
        {cur.notes.map(n => (
          <Card key={n.id} style={{ padding: "12px 16px" }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
              <Chip label={`p.${n.page}`} color="#8b5cf6" />
              <span style={{ color: "#4b5563", fontSize: 11, alignSelf: "center" }}>{n.date}</span>
            </div>
            <div style={{ color: "#c4c9d4", fontSize: 13, lineHeight: 1.75 }}>{n.text}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════
//  TAB: 歷史日誌
// ═══════════════════════════════════════════════

function HistoryTab({ userId }) {
  const [entries, setEntries] = useState([]); const [loading, setLoading] = useState(true);
  useEffect(() => {
    sb.from("journal_entries").select("*").eq("user_id", userId).order("date", { ascending: false })
      .then(({ data }) => { setEntries(data || []); setLoading(false); });
  }, [userId]);
  if (loading) return <div style={{ textAlign: "center", color: "#4b5563", padding: 48 }}>載入中...</div>;
  return (
    <div>
      <span style={S.lbl}>共 {entries.length} 篇</span>
      {entries.length === 0 && <div style={{ textAlign: "center", color: "#4b5563", padding: 48 }}>還沒有日誌</div>}
      {entries.map(e => (
        <Card key={e.id} style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ color: "#fbbf24", fontWeight: 700, fontSize: 14 }}>{e.date}</span>
            <div style={{ display: "flex", gap: 5 }}>
              {e.market && <Chip label="市場" color="#3b82f6" />}
              {e.concept && <Chip label="概念" color="#10b981" />}
              {e.stocks && <Chip label="持股" color="#f97316" />}
            </div>
          </div>
          {e.market && <div style={{ color: "#6b7280", fontSize: 12, marginBottom: 3 }}>🔭 {e.market.slice(0, 80)}{e.market.length > 80 ? "..." : ""}</div>}
          {e.concept && <div style={{ color: "#6b7280", fontSize: 12, marginBottom: 3 }}>💡 {e.concept.slice(0, 80)}{e.concept.length > 80 ? "..." : ""}</div>}
          {e.stocks && <div style={{ color: "#6b7280", fontSize: 12 }}>📌 {e.stocks.slice(0, 80)}{e.stocks.length > 80 ? "..." : ""}</div>}
        </Card>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════
//  MAIN APP SHELL
// ═══════════════════════════════════════════════

const TABS = [
  { id: "lesson", label: "今日學習", icon: "🎓" },
  { id: "journal", label: "日誌", icon: "✍️" },
  { id: "portfolio", label: "持倉", icon: "💼" },
  { id: "book", label: "閱讀", icon: "📚" },
  { id: "history", label: "歷史", icon: "🗂️" },
];

export default function App() {
  const [session, setSession] = useState(null); const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("lesson");
  const lesson = getDailyLesson();

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: { subscription } } = sb.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  if (!ready) return <div style={{ ...S.page, display: "flex", alignItems: "center", justifyContent: "center", color: "#4b5563" }}>載入中...</div>;
  if (!session) return <AuthScreen />;

  return (
    <div style={S.page}>
      <div style={{ borderBottom: "1px solid rgba(255,255,255,.06)", padding: "16px 18px 0" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 9, letterSpacing: 3, color: "#3b82f6", fontWeight: 700, marginBottom: 3 }}>US EQUITY LEARNING JOURNAL</div>
              <h1 style={{ fontSize: 18, fontWeight: 900, margin: 0, background: "linear-gradient(135deg,#f3f4f6,#60a5fa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>投資學習日誌</h1>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 11, textAlign: "right" }}>
                <div style={{ color: lesson.color, fontWeight: 700 }}>{lesson.type === "indicator" ? lesson.short : lesson.short} 日</div>
                <div style={{ color: "#4b5563" }}>{TODAY}</div>
              </div>
              <button onClick={() => sb.auth.signOut()} style={{ padding: "5px 11px", borderRadius: 8, border: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#6b7280", fontSize: 12, cursor: "pointer" }}>登出</button>
            </div>
          </div>
          <div style={{ display: "flex" }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, padding: "7px 4px 11px", border: "none", background: "transparent", borderBottom: `2px solid ${tab === t.id ? "#3b82f6" : "transparent"}`, color: tab === t.id ? "#93c5fd" : "#6b7280", fontSize: 11, fontWeight: tab === t.id ? 700 : 400, cursor: "pointer" }}>
                <div style={{ marginBottom: 2 }}>{t.icon}</div>{t.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div style={S.inner}>
        <div style={{ paddingTop: 20 }}>
          {tab === "lesson" && <LessonTab />}
          {tab === "journal" && <JournalTab userId={session.user.id} />}
          {tab === "portfolio" && <PortfolioTab userId={session.user.id} />}
          {tab === "book" && <BookTab userId={session.user.id} />}
          {tab === "history" && <HistoryTab userId={session.user.id} />}
        </div>
      </div>
    </div>
  );
}
