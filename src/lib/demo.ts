/*
 * Dev-only demo mode: open http://localhost:5173/?demo to explore the UI with
 * sample data, without signing in and without touching Firestore.
 * `import.meta.env.DEV` is false in production builds, so this is compiled out.
 */
import type { Account, Bucket, ExpenseTxn, UpcomingExpense } from "@/engine/expense-engine";
import { pad } from "@/engine/expense-engine";

export const DEMO = import.meta.env.DEV && typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");

const now = new Date();
const ym = (back: number) => { const d = new Date(now.getFullYear(), now.getMonth() - back, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const day = (back: number, d: number) => `${ym(back)}-${pad(Math.min(d, back === 0 ? now.getDate() : 28))}`;
let n = 0;
const t = (back: number, d: number, description: string, amount: number, category: string | null, direction: "IN" | "OUT" = "OUT"): ExpenseTxn =>
  ({ id: `d${++n}`, txn_date: day(back, d), description, amount, category, direction, created_at: n });

const H = "Housing & Utilities", F = "Food & Groceries", O = "Outside Food (Takeaway/Dining Out)", T = "Transport", L = "Health & Lifestyle", S = "Savings, Investment & Other", D = "Debt & Loans";

export function demoExpenses(): { txns: ExpenseTxn[]; accounts: Account[]; buckets: Bucket[]; upcoming: UpcomingExpense[] } {
  const txns: ExpenseTxn[] = [];
  const umrah = (back: number, d: number, description: string, amount: number, category: string) => ({ ...t(back, d, description, amount, category), bucket: "k1" });
  txns.push(
    umrah(2, 9, "Umrah visa + insurance", 38000, S), umrah(1, 5, "Flights KHI–JED return", 245000, T), umrah(1, 14, "Hotel Makkah (5 nights)", 165000, H),
    umrah(1, 21, "Ihram + travel bag", 12500, L), umrah(0, 1, "Hotel Madinah (4 nights)", 98000, H),
    { ...t(3, 12, "Wedding gift - Bilal", 25000, S), bucket: "k2" }, { ...t(3, 13, "Mehndi outfit", 18000, L), bucket: "k2" },
  );
  for (let b = 5; b >= 0; b--) {
    const k = 1 + (b % 3) * 0.06;
    txns.push(
      t(b, 1, "Salary", Math.round(310000 * k), null, "IN"), t(b, 1, "Rent Payment", 63125, H), t(b, 2, "Electricity bill", Math.round(18000 * k), H),
      t(b, 3, "Stormfiber", 3400, H), t(b, 4, "Grocery - Imtiaz", Math.round(21000 * k), F), t(b, 6, "Fuel", Math.round(14000 * k), T),
      t(b, 8, "Dinner out", Math.round(7800 * k), O), t(b, 10, "Padel", 4400, L), t(b, 12, "Mahaana Save+", 27500, S),
      t(b, 15, "Freelance", Math.round(52000 / k), null, "IN"), t(b, 18, "Grocery top-up", Math.round(9000 * k), F), t(b, 20, "Car maintenance", Math.round(6500 * k), T),
      t(b, 22, "Takeaway", Math.round(3200 * k), O), t(b, 25, "Gym", 6000, L), t(b, 27, "Debt paid - Car loan", 15000, D),
    );
  }
  const acc = (id: string, name: string, kind: Account["kind"], balance: number, i: number): Account => ({ id, name, kind, balance, sort_order: i, created_at: i });
  return {
    txns: txns.filter((x) => x.txn_date <= `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`),
    accounts: [
      acc("a1", "Provident Fund", "asset", 850000, 0), acc("a2", "Gold (2 tola)", "asset", 1100000, 1), acc("a3", "Car - Passo", "asset", 2600000, 2),
      acc("b1", "Meezan Bank", "bank", 420000, 0), acc("b2", "HBL", "bank", 135000, 1),
      acc("c1", "Car loan", "debt", 380000, 0), acc("c2", "Ali", "debt", 25000, 1),
    ],
    buckets: [
      { id: "k1", name: "Umrah", emoji: "🕋", color: "#34d399", budget: 650000, status: "active", created_at: 2, in_expenses: false },
      { id: "k2", name: "Bilal's wedding", emoji: "💍", color: "#f472b6", budget: null, status: "closed", created_at: 1 },
    ],
    upcoming: [
      { id: "u1", title: "Ziyarat transport & guide", amount: 35000, category: "Transport", date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-25`, bucket: "k1", notes: "Private GMC for Makkah & Madinah sites", status: "planned", priority: "high", created_at: 1 },
      { id: "u2", title: "Ajwa dates & gifts from Madinah", amount: 40000, category: "Food & Groceries", date: null, bucket: "k1", notes: "5kg Ajwa, prayer mats, perfumes", status: "planned", priority: "med", created_at: 2 },
      { id: "u3", title: "Annual car insurance renewal", amount: 48000, category: "Transport", date: `${now.getFullYear()}-${pad(now.getMonth() + 2 > 12 ? 1 : now.getMonth() + 2)}-10`, bucket: null, notes: "EFU or Adamjee comprehensive insurance", status: "planned", priority: "high", created_at: 3 },
      { id: "u4", title: "Ergonomic chair (Sihoo Doro)", amount: 65000, category: "Health & Lifestyle", date: null, bucket: null, notes: "Wait for 11.11 / Black Friday sale", status: "planned", priority: "low", created_at: 4 },
      { id: "u5", title: "Winter jacket for northern trip", amount: 18000, category: "Health & Lifestyle", date: null, bucket: null, notes: "Down jacket / fleece", status: "converted", priority: "low", created_at: 5 },
    ],
  };
}

export function demoGarage() {
  const D = 86400000;
  const day = (ago: number) => { const x = new Date(now.getTime() - ago * D); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const created = now.getTime() - 200 * D;
  const vehicles: import("@/engine/garage-engine").Vehicle[] = [
    { id: "car", name: "Toyota Passo", kind: "car", make: "Toyota", model: "Passo", year: 2018, plate: "LEB-18-4471", fuelType: "petrol", tankLitres: 40, startOdo: 61200, createdAt: created },
    { id: "bike", name: "Honda CD 70", kind: "bike", make: "Honda", model: "CD 70", year: 2021, plate: "LEZ-5521", fuelType: "petrol", tankLitres: 8.5, startOdo: 14300, createdAt: created },
  ];
  // [days ago, odometer, litres, full?]; the last few tanks are thirstier, which triggers the efficiency insight
  const carFills: [number, number, number, boolean][] = [
    [190, 61300, 32, true], [172, 61760, 29, true], [155, 62230, 28.5, true], [137, 62460, 15, false], [128, 62690, 13.5, true], [119, 63150, 28, true],
    [110, 63620, 28.5, true], [92, 64080, 28, true], [74, 64540, 29, true], [56, 64980, 31, true], [38, 65400, 31.5, true], [20, 65810, 31, true], [3, 66220, 31, true],
  ];
  let k = 0;
  const fuel: import("@/engine/garage-engine").FuelLog[] = carFills.map(([ago, odo, litres, full], i) => ({
    id: `fl${++k}`, vehicleId: "car", date: day(ago), odo, litres, cost: Math.round(litres * (262 + i * 1.5)), full, station: i % 2 ? "PSO" : "Shell", createdAt: k,
  }));
  [[90, 14700, 6.5], [62, 15020, 6.4], [35, 15340, 6.6], [8, 15660, 6.3]].forEach(([ago, odo, litres]) => {
    fuel.push({ id: `fl${++k}`, vehicleId: "bike", date: day(ago), odo, litres, cost: Math.round(litres * 270), full: true, station: "PSO", createdAt: k });
  });
  const odometer: import("@/engine/garage-engine").OdoLog[] = [
    { id: "od1", vehicleId: "car", date: day(1), odo: 66270, note: "Weekend trip", createdAt: 1 },
  ];
  const service: import("@/engine/garage-engine").ServiceLog[] = [
    { id: "sv1", vehicleId: "car", date: day(150), odo: 62400, title: "Engine oil & filter", cost: 9500, workshop: "Toyota Motors", note: "5W-30", createdAt: 1 },
    { id: "sv2", vehicleId: "car", date: day(60), odo: 64900, title: "Headlights + oxygen sensor", cost: 18100, workshop: "Local workshop", note: "", createdAt: 2 },
    { id: "sv3", vehicleId: "bike", date: day(70), odo: 14950, title: "Engine oil", cost: 1200, workshop: "", note: "", createdAt: 3 },
  ];
  const rem = (id: string, vehicleId: string, title: string, kind: "service" | "document", o: Partial<import("@/engine/garage-engine").Reminder>) =>
    ({ id, vehicleId, title, kind, intervalKm: null, intervalMonths: null, lastDate: null, lastOdo: null, dueDate: null, dueOdo: null, createdAt: 1, ...o });
  const future = (d: number) => day(-d);
  const reminders: import("@/engine/garage-engine").Reminder[] = [
    rem("r1", "car", "Engine oil & filter", "service", { intervalKm: 5000, intervalMonths: 6, lastDate: day(150), lastOdo: 62400, dueDate: future(32), dueOdo: 67400 }),
    rem("r2", "car", "Tyre rotation & balancing", "service", { intervalKm: 10000, lastDate: day(190), lastOdo: 56000, dueOdo: 66000 }),
    rem("r3", "car", "AC service", "service", { intervalMonths: 12, lastDate: day(120), dueDate: future(245) }),
    rem("r4", "car", "Insurance renewal", "document", { intervalMonths: 12, lastDate: day(345), dueDate: future(20) }),
    rem("r5", "car", "Token tax", "document", { intervalMonths: 12, lastDate: day(150), dueDate: future(215) }),
    rem("r6", "bike", "Engine oil", "service", { intervalKm: 2000, lastDate: day(70), lastOdo: 14950, dueOdo: 16950 }),
  ];
  return { vehicles, fuel, odometer, service, reminders, selectedId: "car" };
}

export function demoGoals() {
  const d = (months: number, days = 0) => { const x = new Date(now.getFullYear(), now.getMonth() + months, now.getDate() + days); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const ago = (days: number) => Date.now() - days * 86400000;
  const base = { why: "", status: "active", unit: "", start: 0, target: 0, current: 0, log: [], milestones: [], completedAt: null };
  const m = (id: string, title: string, done: boolean, due: string | null = null) => ({ id, title, done, due });
  return [
    { ...base, id: "gq4", title: "Ship the Q4 roadmap at work", area: "career", startDate: d(-1), targetDate: d(2, 10), metric: "checklist", createdAt: ago(30),
      why: "Lead the planning end-to-end and earn the senior promotion case.",
      milestones: [m("q1", "Collect metrics", true), m("q2", "Draft roadmap", false, d(0, 1)), m("q3", "Stakeholder review", false, d(0, 14)), m("q4", "Publish to org", false, d(1, 20))] },
    { ...base, id: "gnw", title: "Reach Rs 10M net worth", area: "finance", startDate: d(-4), targetDate: d(14), metric: "networth", unit: "PKR", start: 5_200_000, target: 10_000_000, createdAt: ago(120),
      why: "Financial cushion so career moves are a choice, not a necessity." },
    { ...base, id: "gpf", title: "Portfolio to $10k", area: "finance", startDate: d(-4), targetDate: d(8), metric: "portfolio", unit: "USD", start: 5000, target: 10000, createdAt: ago(120) },
    { ...base, id: "grun", title: "Run 500 km this year", area: "health", startDate: `${now.getFullYear()}-01-01`, targetDate: `${now.getFullYear()}-12-31`, metric: "number", unit: "km", start: 0, target: 500, current: 318, createdAt: ago(280),
      log: [{ t: ago(280), v: 0 }, { t: ago(220), v: 70 }, { t: ago(160), v: 150 }, { t: ago(100), v: 220 }, { t: ago(40), v: 285 }, { t: ago(3), v: 318 }] },
    { ...base, id: "gwt", title: "Get down to 75 kg", area: "health", startDate: d(-3), targetDate: d(3), metric: "number", unit: "kg", start: 86, target: 75, current: 83.2, createdAt: ago(90),
      log: [{ t: ago(90), v: 86 }, { t: ago(60), v: 85.1 }, { t: ago(30), v: 84 }, { t: ago(2), v: 83.2 }] },
    { ...base, id: "grust", title: "Learn Rust well enough to ship a CLI", area: "learning", startDate: d(-1), targetDate: d(3), metric: "checklist", createdAt: ago(35),
      milestones: [m("r1", "Finish The Rust Book ch. 1–10", true), m("r2", "Rustlings exercises", false), m("r3", "Build a todo CLI", false), m("r4", "Publish crate", false)] },
    { ...base, id: "gbooks", title: "Read 12 books", area: "learning", startDate: `${now.getFullYear()}-01-01`, targetDate: `${now.getFullYear()}-12-31`, metric: "number", unit: "books", start: 0, target: 12, current: 7, createdAt: ago(280),
      log: [{ t: ago(280), v: 0 }, { t: ago(150), v: 4 }, { t: ago(20), v: 7 }] },
    { ...base, id: "gfam", title: "Weekly call with parents", area: "relationships", startDate: d(-2), targetDate: null, metric: "checklist", createdAt: ago(60),
      milestones: [m("f1", "Set a recurring Sunday slot", true), m("f2", "Plan December trip home", false)] },
    { ...base, id: "gcv", title: "Update CV & portfolio site", area: "career", status: "done", startDate: d(-3), targetDate: d(-1), metric: "checklist", createdAt: ago(100), completedAt: ago(12),
      milestones: [m("c1", "Rewrite CV", true), m("c2", "Refresh portfolio", true)] },
  ] as import("@/engine/goal-engine").Goal[];
}

export function demoTasks() {
  const d = (n: number) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const at = (n: number, h = 11) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, h).getTime();
  let i = 0;
  const t = (title: string, o: Record<string, unknown> = {}) => ({
    id: `k${++i}`, title, notes: "", done: false, priority: "med", due: null, list: null, subtasks: [], createdAt: i, completedAt: null, ...o,
  });
  return [
    t("Pay electricity bill", { due: d(-1), priority: "high", list: "home" }),
    t("Review portfolio & rebalance SOL", { due: d(0), priority: "high", list: "finance", recurrence: { freq: "weekly" }, notes: "Trim if SOL > 25% of holdings." }),
    t("Log meter reading", { due: d(0), list: "home", recurrence: { freq: "daily" } }),
    t("Padel with Ali — 7pm", { due: d(0), priority: "low", list: "health", recurrence: { freq: "custom", interval: 3, unit: "days" } }),
    t("Prepare Q4 planning doc", { due: d(1), priority: "high", list: "work", goalId: "gq4", subtasks: [{ id: "s1", title: "Collect metrics", done: true }, { id: "s2", title: "Draft roadmap", done: false }, { id: "s3", title: "Share with team", done: false }] }),
    t("Car service — Passo", { due: d(3), list: "home" }),
    t("Renew Netflix / audit subscriptions", { due: d(5), priority: "low", list: "finance" }),
    t("Book flights for December", { due: d(16), list: "travel" }),
    t("Read 'The Psychology of Money'", { priority: "low", list: "personal" }),
    t("Learn Rust basics", { list: "personal", goalId: "grust" }),
    t("Rustlings: ownership exercises", { due: d(2), list: "learning", goalId: "grust" }),
    t("Submit PF claim form", { done: true, completedAt: at(0, 9), list: "finance" }),
    t("Grocery run", { done: true, completedAt: at(-1), list: "home" }),
    t("Call mama", { done: true, completedAt: at(-1, 20), list: "personal" }),
    t("Fix bike puncture", { done: true, completedAt: at(-2), list: "home" }),
    t("Send invoice to client", { done: true, completedAt: at(-3), priority: "high", list: "work" }),
    t("Dentist appointment", { done: true, completedAt: at(-3, 16), list: "health" }),
    t("Update CV", { done: true, completedAt: at(-5), list: "work" }),
  ] as import("@/engine/task-engine").Task[];
}

export function demoPower() {
  const D = 86400000, start = new Date(now.getFullYear(), now.getMonth() - 2, 1, 9).getTime();
  const readings: { id: string; v: number; t: number }[] = [];
  let v = 14520, k = 0;
  for (let t = start; t <= Date.now(); t += D * (1 + (k % 3 === 0 ? 1 : 0))) {
    readings.push({ id: `r${k++}`, v: Math.round(v * 10) / 10, t: t + (k % 4) * 1800000 });
    const days = k % 3 === 1 ? 2 : 1;
    v += days * (11 + 6 * Math.sin(k / 3) + (k % 5));
  }
  const first = new Date(start);
  const c1s = new Date(first.getFullYear(), first.getMonth(), 1), c1e = new Date(first.getFullYear(), first.getMonth() + 1, 1);
  const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return {
    settings: { rate: 52, billDay: 1, unit: "kWh" as const },
    readings,
    appliances: [
      { id: "ap1", name: "Air Conditioner (1.5 ton)", watts: 1500, qty: 1, hours: 7 },
      { id: "ap2", name: "Refrigerator", watts: 180, qty: 1, hours: 24 },
      { id: "ap3", name: "Ceiling fan", watts: 75, qty: 4, hours: 10 },
      { id: "ap4", name: "Water pump", watts: 750, qty: 1, hours: 1 },
      { id: "ap5", name: "LED lights", watts: 12, qty: 10, hours: 6 },
      { id: "ap6", name: "Gaming PC", watts: 450, qty: 1, hours: 3 },
    ],
    cycles: [{ id: "cy1", start: iso(c1s), end: iso(c1e), units: 452.6, rate: 52, est: 23535, actual: 24870, actualUnits: 461, actualReading: 14975 }],
  };
}

export function demoLedger() {
  const D = 86400000, base = Date.now() - 120 * D;
  const iso = (d: number, h = 10) => new Date(base + d * D + h * 3600000).toISOString();
  let s = 0;
  const tx = (o: Record<string, unknown>) => ({ id: `t${s}`, _seq: s++, note: "", ...o });
  return {
    transactions: [
      tx({ type: "DEPOSIT", amount: 5000, date: iso(0) }),
      tx({ type: "BUY", assetId: "crypto:BTC", qty: 0.03, price: 62000, fee: 2, date: iso(1) }),
      tx({ type: "BUY", assetId: "crypto:ETH", qty: 0.6, price: 2450, fee: 1, date: iso(3) }),
      tx({ type: "BUY", assetId: "crypto:SOL", qty: 6, price: 140, fee: 0.5, date: iso(10) }),
      tx({ type: "SELL", assetId: "crypto:SOL", qty: 3, price: 165, fee: 0.5, date: iso(24) }),
      tx({ type: "SELL", assetId: "crypto:SOL", qty: 3, price: 172, fee: 0.5, date: iso(26) }),
      tx({ type: "DEPOSIT", amount: 1500, date: iso(40) }),
      tx({ type: "BUY", assetId: "stock:INTC", qty: 40, price: 21, fee: 1, date: iso(45) }),
      tx({ type: "SELL", assetId: "crypto:ETH", qty: 0.2, price: 2300, fee: 1, date: iso(70) }),
      tx({ type: "BUY", assetId: "crypto:DOGE", qty: 4000, price: 0.12, fee: 0.4, date: iso(90) }),
    ],
    assets: {
      "crypto:BTC": { id: "crypto:BTC", type: "crypto", symbol: "BTC", name: "Bitcoin", coingeckoId: "bitcoin", img: "https://coin-images.coingecko.com/coins/images/1/thumb/bitcoin.png" },
      "crypto:ETH": { id: "crypto:ETH", type: "crypto", symbol: "ETH", name: "Ethereum", coingeckoId: "ethereum", img: "https://coin-images.coingecko.com/coins/images/279/thumb/ethereum.png" },
      "crypto:SOL": { id: "crypto:SOL", type: "crypto", symbol: "SOL", name: "Solana", coingeckoId: "solana", img: "https://coin-images.coingecko.com/coins/images/4128/thumb/solana.png" },
      "crypto:DOGE": { id: "crypto:DOGE", type: "crypto", symbol: "DOGE", name: "Dogecoin", coingeckoId: "dogecoin", img: null },
      "stock:INTC": { id: "stock:INTC", type: "stock", symbol: "INTC", name: "Intel Corp", coingeckoId: null, img: null },
    },
    settings: { finnhubKey: "", autoRefreshSec: 0, secondaryCurrency: "PKR", manualRate: null, owedToOthers: 0 },
    goals: [
      { id: "g1", name: "First 10k", type: "fixed", target: 10000, profitPct: 8 },
      { id: "g2", name: "Step to 50k", type: "stepup", startAmount: 6500, target: 50000, profitPct: 15, steps: [{ target: 15000, profitPct: 15 }, { target: 50000, profitPct: 8 }] },
    ],
    favorites: [
      { id: "crypto:ADA", type: "crypto", symbol: "ADA", name: "Cardano", coingeckoId: "cardano", img: null },
      { id: "stock:NVDA", type: "stock", symbol: "NVDA", name: "NVIDIA Corp", coingeckoId: null, img: null },
    ],
    updatedAt: Date.now(),
  };
}

export function demoNotes(): import("@/engine/notes-engine").Note[] {
  const H = 3600000;
  const ago = (h: number) => Date.now() - h * H;
  return [
    {
      id: "n1",
      title: "Second-Brain Workflow Inside Nexus",
      content:
        "Capture fleeting thoughts with zero friction, attach linked ideas as tactile sparks, and forge any note + ideas into a structured AI prompt whenever ready.\n\n- Keep random thoughts lightweight until auto-organization runs.\n- Preserve nuance when converting notes into prompts.",
      kind: "note",
      accent: "cyan",
      pinned: true,
      tags: ["product", "workflow"],
      ideas: [
        {
          id: "idea_1",
          text: "Run an automatic evening clustering pass that groups stray thoughts by theme",
          stage: "ready",
          starred: true,
          createdAt: ago(5),
        },
        {
          id: "idea_2",
          text: "Cherry-pick which linked ideas get woven into a generated prompt",
          stage: "exploring",
          starred: false,
          createdAt: ago(3),
        },
      ],
      prompts: [
        {
          id: "prm_1",
          title: "Workflow UX Critique",
          framework: "creative-brief",
          role: "Principal Product Designer",
          tone: "Sharp and practical",
          outputFormat: "Structured Markdown brief",
          constraints: "Prioritize low cognitive load and fluid micro-interactions.",
          includedIdeaIds: ["idea_1"],
          generatedPrompt:
            "# Role\nAct as a Principal Product Designer.\n\n# Context & Source Note\n**Second-Brain Workflow Inside Nexus**\n\nCapture fleeting thoughts with zero friction, attach linked ideas as tactile sparks, and forge any note + ideas into a structured AI prompt whenever ready.\n\n# Associated Ideas to Incorporate\n- Run an automatic evening clustering pass that groups stray thoughts by theme ★ [ready]\n\n# Task\nTransform this concept into a crisp UX brief.",
          createdAt: ago(2),
        },
      ],
      autoOrg: {
        suggestedCluster: "Product & Design",
        suggestedTags: [],
        confidence: 0.92,
        lastOrganizedAt: ago(1),
        status: "organized",
      },
      createdAt: ago(12),
      updatedAt: ago(1),
    },
    {
      id: "n2",
      title: "Random Thought: Weekly Finance + Energy Review Prompt",
      content:
        "What if I exported my monthly spending + electricity usage trends and fed them into a single personal-CFO prompt every Sunday evening?",
      kind: "thought",
      accent: "amber",
      pinned: false,
      tags: ["random", "finance"],
      ideas: [
        {
          id: "idea_3",
          text: "Ask the LLM to flag 3 highest-leverage cost optimizations without cutting quality of life",
          stage: "spark",
          starred: true,
          createdAt: ago(4),
        },
      ],
      prompts: [],
      autoOrg: {
        suggestedCluster: null,
        suggestedTags: [],
        confidence: null,
        lastOrganizedAt: null,
        status: "unorganized",
      },
      createdAt: ago(4.5),
      updatedAt: ago(4),
    },
    {
      id: "n3",
      title: "Prompt Seed: Multi-Lens Code Review Rubric",
      content:
        "Review a pull request from three distinct lenses: Security & Edge Cases, Performance, and Readability. Output a severity-ranked list with concrete patch suggestions.",
      kind: "prompt-seed",
      accent: "pos",
      pinned: false,
      tags: ["engineering", "prompts"],
      ideas: [
        {
          id: "idea_4",
          text: "Include an Executive Summary table comparing risk vs effort",
          stage: "ready",
          starred: true,
          createdAt: ago(10),
        },
      ],
      prompts: [],
      autoOrg: {
        suggestedCluster: "AI & Prompt Craft",
        suggestedTags: ["ai"],
        confidence: 0.86,
        lastOrganizedAt: ago(8),
        status: "suggested",
      },
      createdAt: ago(18),
      updatedAt: ago(8),
    },
  ];
}
