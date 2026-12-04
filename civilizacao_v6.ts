/**
 * CIVILIZAÇÃO V6 / Inkline Town — integração experimental, arquivo único.
 * Coloque na RAIZ de 3scud3r0/civ-inkline-town (ao lado de package.json).
 * Node >=22.13: node --experimental-strip-types civilizacao_v6.ts --self-test
 * pnpm install; node --experimental-strip-types civilizacao_v6.ts --serve
 * CLI: --headless --days 100 --population 100000 --firms 10000 --auto
 * Este arquivo não modifica o jogo original. O jogo continua sendo autoridade
 * sobre bens, construção, moradores físicos e moedas municipais. O laboratório
 * tem contas em centavos CIV (moeda distinta), agentes e empresas externos;
 * o acoplamento usa dados observados e comandos nativos, NÃO conversão monetária.
 * Inkline Town © Sandro Maglione / typeonce.games, Apache-2.0; preserve LICENSE/NOTICE.
 * Nenhuma ordem real, acesso externo dos agentes ou execução de código arbitrário.
 */
type Point = {
    x: number;
    y: number;
};
type Entity = {
    id: number;
    components: Record<string, any>;
};
type Snapshot = {
    entities: Entity[];
    resources: Record<string, any>;
};
type Edit = {
    type: string;
    [key: string]: unknown;
};
type Town = {
    snapshot: () => Snapshot;
    edit?: (...e: Edit[]) => void;
    edits?: {
        push: (...e: Edit[]) => void;
    };
    run?: (s: number) => void;
    restore?: (s: unknown) => void;
};
type Obs = {
    tick: number;
    seed: number;
    founded: number;
    term: number;
    state: string;
    people: number;
    jobs: number;
    employed: number;
    food: number;
    foodCoverage: number;
    coins: number;
    approval: number;
    roads: number;
    buildings: number;
    homes: number;
    unconnected: number;
    sick: number;
    stock: Record<string, number>;
    prices: Record<string, number>;
};
type Options = {
    population: number;
    firms: number;
    seed: number;
    research: number;
    orders: number;
};
const K = 4, GRID = 64, CELLS = GRID * GRID;
function gcd(a: number, b: number) { while (b) {
    const t = a % b;
    a = b;
    b = t;
} return a; }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const sum = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++)
    s += a[i]!; return s; };
const check = (v: unknown, m: string) => { if (!v)
    throw Error(m); };
const integer = (v: unknown, min: number, max: number, name: string) => { const n = Number(v); check(Number.isSafeInteger(n) && n >= min && n <= max, `${name}: inteiro ${min}..${max}`); return n; };
const finite = (v: unknown, d = 0) => typeof v === 'number' && Number.isFinite(v) ? v : d;
class Random {
    state: number;
    constructor(seed: number) { this.state = seed >>> 0; }
    next() { let t = this.state = (this.state + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    int(n: number) { return Math.floor(this.next() * n); }
    noise() { return this.next() + this.next() + this.next() + this.next() - 2; }
}
function observe(s: Snapshot): Obs {
    const r = s.resources, c = r['Town/Census'], ch = r['Town/Charter'], time = r['Town/Time'];
    check(c && ch && time && Array.isArray(s.entities), 'Snapshot incompatível: recursos Town ausentes.');
    let roads = 0, buildings = 0, homes = 0, unconnected = 0;
    const stock: Record<string, number> = Object.create(null);
    for (const e of s.entities) {
        const a = e.components;
        if (a['Town/Storage'] && !a['Town/Site'] && !a['Town/Rising']) {
            for (const [good, amount] of Object.entries(a['Town/Inventory']?.stock ?? {}))
                stock[good] = (stock[good] ?? 0) + finite(amount);
        }
        if (a['Town/Road'])
            roads++;
        if (a['Town/Building']) {
            buildings++;
            if (a['Town/Status'] === 'unconnected')
                unconnected++;
        }
        if (a['Town/House'])
            homes++;
    }
    // O censo nativo conta burgueses dentro de citizens. Food é número de domicílios atendidos, não pessoas.
    const people = Math.max(0, finite(c.settlers) + finite(c.citizens));
    return { tick: finite(time.step), seed: finite(ch.seed), founded: finite(ch.founded), term: finite(ch.term), state: String(r['Town/Fate']?.state ?? 'unknown'), people, jobs: finite(c.jobs), employed: finite(c.employed), food: finite(c.food), foodCoverage: finite(c.homes) ? clamp(finite(c.food) / c.homes, 0, 1) : 1, coins: finite(r['Town/Treasury']?.coins), approval: finite(r['Town/Mood']?.approval), roads, buildings, homes, unconnected, sick: finite(c.sick), stock: r['Town/Stock'] ? { ...r['Town/Stock'] } : stock, prices: { ...r['Town/Market']?.prices } };
}
// Grid de leitura: nunca escreve em snapshots nativos. A engine valida todos os edits.
function gridOf(s: Snapshot) {
    const mask = String(s.resources['Town/Land']?.mask ?? '');
    check(mask.length === CELLS, 'Máscara nativa incompatível');
    const g = new Uint8Array(CELLS);
    for (let i = 0; i < CELLS; i++)
        g[i] = mask[i] === '1' ? 0 : 9;
    for (const e of s.entities) {
        const c = e.components, t = c['Town/Tile'];
        if (!t)
            continue;
        const kind = c['Town/Road'] ? 1 : c['Town/Tree'] ? 2 : c['Town/Water'] ? 3 : c['Town/Rock'] ? 4 : 5;
        for (let y = t.y; y < t.y + t.size; y++)
            for (let x = t.x; x < t.x + t.size; x++)
                if (x >= 0 && x < GRID && y >= 0 && y < GRID)
                    g[y * GRID + x] = kind;
    }
    return g;
}
function neighbors(i: number): number[] { const x = i % GRID, y = Math.floor(i / GRID), a: number[] = []; if (x < GRID - 1)
    a.push(i + 1); if (y < GRID - 1)
    a.push(i + GRID); if (x > 0)
    a.push(i - 1); if (y > 0)
    a.push(i - GRID); return a; }
const point = (i: number): Point => ({ x: i % GRID, y: Math.floor(i / GRID) });
const manhattan = (a: number, b: number) => Math.abs(a % GRID - b % GRID) + Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID));
// A* com fila binária; o genoma da empresa é [peso da heurística, desempate].
// Custo de um passo = 1. Peso <= 1 mantém admissibilidade. O benchmark conta expansões.
function route(g: Uint8Array, start: number, goal: number, w: number, tie: number, roadsOnly = false) {
    const allowed = (i: number) => roadsOnly ? g[i] === 1 : g[i] === 0 || g[i] === 1 || g[i] === 2;
    if (!allowed(start) || !allowed(goal))
        return { path: [] as number[], expanded: 0 };
    const dist = new Int32Array(CELLS).fill(2147483647), prev = new Int32Array(CELLS).fill(-1), closed = new Uint8Array(CELLS);
    let expanded = 0;
    type Item = {
        id: number;
        f: number;
        d: number;
    };
    const heap: Item[] = [];
    const less = (a: Item, b: Item) => a.f < b.f || (a.f === b.f && a.d < b.d);
    const push = (a: Item) => { let i = heap.length; heap.push(a); while (i) {
        const p = (i - 1) >> 1;
        if (!less(a, heap[p]!))
            break;
        heap[i] = heap[p]!;
        i = p;
    } heap[i] = a; };
    const pop = () => { const a = heap[0]!, last = heap.pop()!; if (heap.length) {
        let i = 0;
        while (i * 2 + 1 < heap.length) {
            let j = i * 2 + 1;
            if (j + 1 < heap.length && less(heap[j + 1]!, heap[j]!))
                j++;
            if (!less(heap[j]!, last))
                break;
            heap[i] = heap[j]!;
            i = j;
        }
        heap[i] = last;
    } return a; };
    dist[start] = 0;
    push({ id: start, f: w * manhattan(start, goal), d: 0 });
    while (heap.length) {
        const cur = pop().id;
        if (closed[cur])
            continue;
        closed[cur] = 1;
        expanded++;
        if (cur === goal) {
            const p: number[] = [];
            for (let i = goal; i !== -1; i = prev[i]!)
                p.push(i);
            return { path: p.reverse(), expanded };
        }
        for (const n of neighbors(cur)) {
            if (!allowed(n) || closed[n] || dist[n]! <= dist[cur]! + 1)
                continue;
            dist[n] = dist[cur]! + 1;
            prev[n] = cur;
            push({ id: n, f: dist[n]! + w * manhattan(n, goal), d: tie * dist[n]! });
        }
    }
    return { path: [] as number[], expanded };
}
function cases(g: Uint8Array, r: Random, n: number) { const cells: number[] = []; for (let i = 0; i < g.length; i++)
    if (g[i] === 0 || g[i] === 1 || g[i] === 2)
        cells.push(i); const out: {
    a: number;
    b: number;
    ref: number;
    base: number;
}[] = []; if (cells.length < 2)
    return out; for (let i = 0; i < n; i++) {
    const a = cells[r.int(cells.length)]!, b = cells[r.int(cells.length)]!;
    const p = route(g, a, b, 0, 1);
    out.push({ a, b, ref: p.path.length, base: p.expanded });
} return out; }
function evaluateRoute(g: Uint8Array, cs: ReturnType<typeof cases>, w: number, tie: number) { let good = 0, effort = 0, base = 0; for (const c of cs) {
    const p = route(g, c.a, c.b, w, tie);
    if (p.path.length === c.ref && p.path.every((v, i) => i === 0 || manhattan(v, p.path[i - 1]!) === 1))
        good++;
    effort += p.expanded;
    base += c.base;
} return { correct: good === cs.length && cs.length > 0, score: base ? 1 - effort / base : 0, expanded: effort, baseline: base, count: cs.length }; }
// Laboratório neural empresarial: aproximação de rotação/translação 3D.
// 8 entradas (x,y,z,sin,cos,tx,ty,tz), 8 neurônios tanh, 3 saídas lineares.
// 8*(8+1)+3*(8+1)=99 pesos. A referência matemática é usada apenas nos testes.
const NW = 99;
type Example = {
    x: number[];
    y: number[];
};
function geometryCases(r: Random, n: number, scale = 1): Example[] { return Array.from({ length: n }, () => { const v = () => scale * (2 * r.next() - 1), x = v(), y = v(), z = v(), a = Math.PI * (2 * r.next() - 1), sn = Math.sin(a), cs = Math.cos(a), tx = v(), ty = v(), tz = v(); return { x: [x, y, z, sn, cs, tx, ty, tz], y: [x * cs - y * sn + tx, x * sn + y * cs + ty, z + tz] }; }); }
function geometryForward(w: Float32Array, x: number[]) { const h = new Float64Array(8), y = new Float64Array(3); for (let j = 0; j < 8; j++) {
    let a = w[j * 9 + 8]!;
    for (let i = 0; i < 8; i++)
        a += w[j * 9 + i]! * x[i]!;
    h[j] = Math.tanh(a);
} for (let j = 0; j < 3; j++) {
    let a = w[72 + j * 9 + 8]!;
    for (let i = 0; i < 8; i++)
        a += w[72 + j * 9 + i]! * h[i]!;
    y[j] = a;
} return { h, y }; }
function geometryLoss(w: Float32Array, examples: Example[]) { let mse = 0; for (const ex of examples) {
    const y = geometryForward(w, ex.x).y;
    for (let j = 0; j < 3; j++)
        mse += (y[j]! - ex.y[j]!) ** 2;
} return mse / (examples.length * 3); }
function geometryTrain(w: Float32Array, examples: Example[]) { for (const ex of examples) {
    const { h, y } = geometryForward(w, ex.x), d = Float64Array.from(y, (v, i) => clamp(v - ex.y[i]!, -4, 4)), dh = new Float64Array(8);
    for (let i = 0; i < 8; i++) {
        let s = 0;
        for (let j = 0; j < 3; j++)
            s += d[j]! * w[72 + j * 9 + i]!;
        dh[i] = s * (1 - h[i]! ** 2);
    }
    for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 8; i++)
            w[72 + j * 9 + i] = clamp(w[72 + j * 9 + i]! - .02 * d[j]! * h[i]!, -8, 8);
        w[72 + j * 9 + 8] = clamp(w[72 + j * 9 + 8]! - .02 * d[j]!, -8, 8);
    }
    for (let j = 0; j < 8; j++) {
        for (let i = 0; i < 8; i++)
            w[j * 9 + i] = clamp(w[j * 9 + i]! - .02 * dh[j]! * ex.x[i]!, -8, 8);
        w[j * 9 + 8] = clamp(w[j * 9 + 8]! - .02 * dh[j]!, -8, 8);
    }
} }
function geometryVerify(e: Economy) { const test = geometryCases(new Random(0x7beeda), 256), ood = geometryCases(new Random(0x91ba), 256, 3); let best = -1, loss = Infinity; const validation = geometryCases(new Random(0x4ce1), 64); for (let j = 0; j < e.opt.firms; j++) {
    if (e.neuralLoss[j]! < 0)
        continue;
    const mse = geometryLoss(e.neural.subarray(j * NW, (j + 1) * NW), validation);
    if (mse < loss) {
        best = j;
        loss = mse;
    }
} if (best < 0)
    return { trained: false }; const w = e.neural.subarray(best * NW, (best + 1) * NW), baseline = (cs: Example[]) => sum(cs.map(c => sum(c.y.map(v => v * v)))) / (3 * cs.length); return { trained: true, firm: best, architecture: [8, 8, 3], validationMSE: loss, testMSE: geometryLoss(w, test), zeroMSE: baseline(test), extrapolationMSE: geometryLoss(w, ood), extrapolationZeroMSE: baseline(ood), weights: Array.from(w), warning: 'Aproximação neural de uma transformação, não substitui geometria exata nem demonstra engine 3D.' }; }
// Contabilidade da economia CIV, separada do tesouro nativo. Valores inteiros exatos.
class Economy {
    opt: Options;
    rng: Random;
    day = 0;
    initialMoney = 0;
    bank = 0;
    treasury = 0;
    initialShares = 0;
    issued = 0;
    births = 0;
    deaths = 0;
    nextId = 1;
    active = 0;
    cash: Float64Array;
    debt: Float64Array;
    id: Uint32Array;
    age: Uint32Array;
    health: Float32Array;
    hunger: Float32Array;
    skill: Float32Array;
    risk: Float32Array;
    brain: Float32Array;
    memory: Float32Array;
    firm: Uint32Array;
    holdFirm: Int32Array;
    holdQty: Uint32Array;
    neural: Float32Array;
    neuralLoss: Float64Array;
    neuralImprovements = 0;
    fc: Float64Array;
    fd: Float64Array;
    price: Float64Array;
    shares: Float64Array;
    reserve: Float64Array;
    sales: Float64Array;
    income: Float64Array;
    score: Float64Array;
    weight: Float64Array;
    tie: Float64Array;
    ema: Float64Array;
    variance: Float64Array;
    indexWeight: Float64Array;
    marketIndex = 100;
    equalIndex = 100;
    adaptive = 100;
    peak = 100;
    drawdown = 0;
    rate = .06;
    tax = .09;
    stress = .05;
    elected = 100;
    routeW = 0;
    routeTie = 1;
    bestScore = 0;
    researchCount = 0;
    licenses = 0;
    lastVolume = 0;
    lastFees = 0;
    lastPrimary = 0;
    lastResearch: unknown = null;
    constructor(o: Options) {
        this.opt = { ...o };
        this.rng = new Random(o.seed);
        const n = Math.ceil(o.population * 1.25), f = o.firms;
        this.cash = new Float64Array(n);
        this.debt = new Float64Array(n);
        this.id = new Uint32Array(n);
        this.age = new Uint32Array(n);
        this.health = new Float32Array(n);
        this.hunger = new Float32Array(n);
        this.skill = new Float32Array(n);
        this.risk = new Float32Array(n);
        this.brain = new Float32Array(n * 4);
        this.memory = new Float32Array(n);
        this.firm = new Uint32Array(n);
        this.holdFirm = new Int32Array(n * K).fill(-1);
        this.holdQty = new Uint32Array(n * K);
        this.neural = new Float32Array(f * NW);
        this.neuralLoss = new Float64Array(f).fill(-1);
        for (let i = 0; i < this.neural.length; i++)
            this.neural[i] = .25 * this.rng.noise();
        this.fc = new Float64Array(f);
        this.fd = new Float64Array(f);
        this.price = new Float64Array(f);
        this.shares = new Float64Array(f);
        this.reserve = new Float64Array(f);
        this.sales = new Float64Array(f);
        this.income = new Float64Array(f);
        this.score = new Float64Array(f);
        this.weight = new Float64Array(f);
        this.tie = new Float64Array(f).fill(1);
        this.ema = new Float64Array(f);
        this.variance = new Float64Array(f).fill(.001);
        this.indexWeight = new Float64Array(f).fill(1 / f);
        const initial = o.population;
        for (let i = 0; i < initial; i++) {
            this.id[i] = this.nextId++;
            this.age[i] = 18 * 365 + this.rng.int(60 * 365);
            this.health[i] = .7 + .3 * this.rng.next();
            this.skill[i] = .2 + .8 * this.rng.next();
            this.risk[i] = this.rng.next();
            this.cash[i] = Math.round(10000 * Math.exp(this.rng.noise() * 1.6));
            this.firm[i] = this.rng.int(f);
            for (let j = 0; j < 4; j++)
                this.brain[i * 4 + j] = this.rng.noise();
        }
        this.active = initial;
        for (let j = 0; j < f; j++) {
            this.fc[j] = Math.max(5000, Math.floor(initial * 2500 / f));
            this.price[j] = 100 + this.rng.int(200);
            this.shares[j] = Math.max(10, Math.ceil(initial * 4 / f));
            this.reserve[j] = this.shares[j]!;
            this.weight[j] = this.rng.next();
            this.tie[j] = this.rng.next() < .5 ? -1 : 1;
        }
        this.bank = initial * 3000;
        this.treasury = initial * 1500;
        this.initialMoney = sum(this.cash) + sum(this.fc) + this.bank + this.treasury;
        this.initialShares = sum(this.shares);
        this.audit();
    }
    slot(i: number, j: number) { let free = -1; for (let k = i * K; k < (i + 1) * K; k++) {
        if (this.holdFirm[k] === j)
            return k;
        if (this.holdFirm[k] === -1 && free < 0)
            free = k;
    } return free; }
    net(i: number) { let a = this.cash[i]! - this.debt[i]!; for (let k = i * K; k < (i + 1) * K; k++)
        if (this.holdFirm[k]! >= 0)
            a += this.holdQty[k]! * this.price[this.holdFirm[k]!]!; return a; }
    addShare(i: number, j: number, q: number) { const k = this.slot(i, j); check(k >= 0, 'Carteira cheia'); this.holdFirm[k] = j; this.holdQty[k] = this.holdQty[k]! + q; }
    removeShare(k: number, q: number) { check(this.holdQty[k]! >= q, 'Custódia insuficiente'); this.holdQty[k] = this.holdQty[k]! - q; if (!this.holdQty[k])
        this.holdFirm[k] = -1; }
    audit() { const total = sum(this.cash) + sum(this.fc) + this.bank + this.treasury; check(total === this.initialMoney && Number.isSafeInteger(total), `Moeda: ${total} != ${this.initialMoney}`); const cust = Float64Array.from(this.reserve); let alive = 0; for (let i = 0; i < this.id.length; i++) {
        if (this.id[i])
            alive++;
        else
            check(this.cash[i] === 0 && this.debt[i] === 0, 'Conta de morto');
        check(this.cash[i]! >= 0 && Number.isSafeInteger(this.cash[i]) && this.debt[i]! >= 0 && Number.isSafeInteger(this.debt[i]), 'Saldo pessoal inválido');
        for (let k = i * K; k < (i + 1) * K; k++) {
            const j = this.holdFirm[k]!, q = this.holdQty[k]!;
            if (j === -1) {
                check(q === 0, 'Slot vazio');
            }
            else {
                check(j >= 0 && j < this.opt.firms && q > 0 && this.id[i] !== 0, 'Custódia inválida');
                cust[j] = cust[j]! + q;
            }
        }
    } check(alive === this.active, 'População inconsistente'); for (let j = 0; j < cust.length; j++) {
        check(cust[j] === this.shares[j] && this.fc[j]! >= 0 && Number.isSafeInteger(this.fc[j]) && this.fd[j]! >= 0 && Number.isSafeInteger(this.fd[j]), 'Falha empresa/ações ' + j);
        check(this.reserve[j]! >= 0 && Number.isSafeInteger(this.reserve[j]) && this.price[j]! > 0, 'Reserva/preço inválido');
    } check(sum(cust) === this.initialShares + this.issued && this.bank >= 0 && this.treasury >= 0, 'Auditoria global'); }
    // Crédito: não apaga dívidas para reabrir limites; fluxo de juros e principal é dinheiro real CIV.
    credit() { for (let j = 0; j < this.fc.length; j++) {
        let p = Math.min(this.fc[j]!, Math.ceil(this.fd[j]! * this.rate / 365));
        this.fc[j] = this.fc[j]! - p;
        this.bank += p;
        p = Math.min(this.fd[j]!, Math.floor(this.fc[j]! * .015));
        this.fc[j] = this.fc[j]! - p;
        this.fd[j] = this.fd[j]! - p;
        this.bank += p;
        const lim = Math.max(0, Math.floor(this.income[j]! * 20) - this.fd[j]!);
        if (this.fc[j]! < this.income[j]! * 2 && lim > 0) {
            p = Math.min(lim, Math.floor(this.bank * .001), Math.floor(this.income[j]! * 2));
            this.bank -= p;
            this.fc[j] = this.fc[j]! + p;
            this.fd[j] = this.fd[j]! + p;
        }
    } }
    market() {
        type Order = {
            i: number;
            j: number;
            k: number;
            p: number;
        };
        const buys = new Map<number, Order[]>(), sells = new Map<number, Order[]>();
        this.lastVolume = 0;
        this.lastFees = 0;
        this.lastPrimary = 0;
        const old = Float64Array.from(this.price), oldShares = Float64Array.from(this.shares), div = new Float64Array(this.price.length);
        const n = this.id.length, count = Math.min(n, this.opt.orders), start = this.rng.int(n);
        let stride = 1 + this.rng.int(n - 1);
        while (gcd(stride, n) !== 1)
            stride = stride === n - 1 ? 1 : stride + 1;
        for (let q = 0; q < count; q++) {
            const i = (start + q * stride) % n;
            if (!this.id[i])
                continue;
            const buy = this.rng.next() < clamp(.5 + this.brain[i * 4 + 2]! * .2, .1, .9);
            if (buy) {
                const j = this.rng.int(this.opt.firms), p = Math.max(1, Math.round(old[j]! * (.94 + .14 * this.rng.next() + .03 * this.ema[j]!)));
                if (this.slot(i, j) < 0 || this.cash[i]! < p + 1)
                    continue;
                const o = { i, j, k: -1, p };
                const a = buys.get(j);
                if (a)
                    a.push(o);
                else
                    buys.set(j, [o]);
            }
            else {
                const k = i * K + this.rng.int(K), j = this.holdFirm[k]!;
                if (j < 0)
                    continue;
                const p = Math.max(1, Math.round(old[j]! * (.94 + .14 * this.rng.next())));
                const a = sells.get(j);
                const o = { i, j, k, p };
                if (a)
                    a.push(o);
                else
                    sells.set(j, [o]);
            }
        }
        for (const [j, b] of buys) {
            b.sort((a, c) => c.p - a.p || a.i - c.i);
            const s = (sells.get(j) ?? []).sort((a, c) => a.p - c.p || a.i - c.i);
            let m = 0;
            while (m < b.length && m < s.length && b[m]!.p >= s[m]!.p)
                m++;
            if (m) {
                const p = Math.floor((b[m - 1]!.p + s[m - 1]!.p) / 2);
                for (let z = 0; z < m; z++) {
                    const a = b[z]!, c = s[z]!;
                    check(this.cash[a.i]! >= p + 1 && a.i !== c.i, 'Ordem inválida');
                    this.cash[a.i] = this.cash[a.i]! - p - 1;
                    this.cash[c.i] = this.cash[c.i]! + p;
                    this.treasury++;
                    this.lastFees++;
                    this.removeShare(c.k, 1);
                    this.addShare(a.i, j, 1);
                    this.lastVolume++;
                }
                this.price[j] = p;
            }
            // Mercado primário: ações da reserva ou emissão nova, preço explícito, dinheiro direto à firma.
            for (let z = m; z < b.length; z++) {
                const a = b[z]!, p = this.price[j]!;
                if (a.p < p || this.cash[a.i]! < p + 1 || this.slot(a.i, j) < 0)
                    continue;
                if (this.reserve[j]! === 0) {
                    if (this.fc[j]! > this.income[j]! * 3 || this.shares[j]! >= 1e8)
                        continue;
                    this.shares[j] = this.shares[j]! + 1;
                    this.issued++;
                }
                else
                    this.reserve[j] = this.reserve[j]! - 1;
                this.cash[a.i] = this.cash[a.i]! - p - 1;
                this.fc[j] = this.fc[j]! + p;
                this.treasury++;
                this.lastFees++;
                this.addShare(a.i, j, 1);
                this.lastPrimary++;
            }
        }
        // Dividendos pagos apenas por ações privadas e caixa disponível, sem imprimir moeda.
        if (this.day % 30 === 0) {
            for (let j = 0; j < this.fc.length; j++) {
                const privateQ = this.shares[j]! - this.reserve[j]!;
                div[j] = privateQ ? Math.floor(Math.min(this.fc[j]! * .04, this.income[j]!) / privateQ) : 0;
            }
            for (let k = 0; k < this.holdQty.length; k++) {
                const j = this.holdFirm[k]!;
                if (j >= 0) {
                    const p = this.holdQty[k]! * div[j]!;
                    this.fc[j] = this.fc[j]! - p;
                    this.cash[Math.floor(k / K)] = this.cash[Math.floor(k / K)]! + p;
                }
            }
        }
        let cap = 0, capRet = 0, eq = 0, ad = 0;
        for (let j = 0; j < old.length; j++) {
            const ret = (this.price[j]! + div[j]!) / old[j]! - 1;
            const c = old[j]! * oldShares[j]!;
            cap += c;
            capRet += c * ret;
            eq += ret / old.length;
            ad += this.indexWeight[j]! * ret;
            this.ema[j] = .95 * this.ema[j]! + .05 * ret;
            this.variance[j] = .95 * this.variance[j]! + .05 * (ret - this.ema[j]!) ** 2;
        }
        this.marketIndex *= 1 + capRet / cap;
        this.equalIndex *= 1 + eq;
        this.adaptive *= 1 + ad;
        let total = 0, turnover = 0;
        const target = new Float64Array(old.length);
        for (let j = 0; j < old.length; j++) {
            target[j] = Math.exp(clamp(this.ema[j]! / Math.sqrt(this.variance[j]! + 1e-6), -2, 2));
            total += target[j]!;
        }
        for (let j = 0; j < old.length; j++) {
            const v = .2 / old.length + .8 * target[j]! / total;
            turnover += Math.abs(v - this.indexWeight[j]!);
            this.indexWeight[j] = v;
        }
        this.adaptive *= 1 - .001 * turnover / 2;
        this.peak = Math.max(this.peak, this.marketIndex);
        this.drawdown = Math.max(this.drawdown, 1 - this.marketIndex / this.peak);
    }
    // Pesquisa empresarial: orçamento real CIV, teste separado, licenciamento B2B.
    research(g: Uint8Array | null) {
        if (!g || this.opt.research === 0)
            return;
        const train = cases(g, this.rng, 4), valid = cases(g, this.rng, 6);
        if (!train.length || !valid.length)
            return;
        const f = this.opt.firms, start = this.rng.int(f);
        let best = -1;
        for (let q = 0; q < Math.min(f, this.opt.research); q++) {
            const j = (start + q) % f;
            if (this.fc[j]! < 20)
                continue;
            const cost = 20;
            this.fc[j] = this.fc[j]! - cost;
            const worker = this.rng.int(this.id.length);
            if (this.id[worker])
                this.cash[worker] = this.cash[worker]! + cost;
            else
                this.treasury += cost;
            const trainN = geometryCases(this.rng, 16), validN = geometryCases(this.rng, 16);
            const oldN = this.neural.subarray(j * NW, (j + 1) * NW), newN = Float32Array.from(oldN);
            geometryTrain(newN, trainN);
            const oldLoss = geometryLoss(oldN, validN), newLoss = geometryLoss(newN, validN);
            if (newLoss < oldLoss) {
                oldN.set(newN);
                this.neuralImprovements++;
                this.neuralLoss[j] = newLoss;
            }
            else
                this.neuralLoss[j] = oldLoss;
            const w = clamp(this.weight[j]! + this.rng.noise() * .25, 0, 1), t = this.rng.next() < .2 ? -this.tie[j]! : this.tie[j]!;
            const old = evaluateRoute(g, train, this.weight[j]!, this.tie[j]!), cand = evaluateRoute(g, train, w, t);
            if (cand.correct && cand.score > old.score + 1e-6) {
                this.weight[j] = w;
                this.tie[j] = t;
                this.researchCount++;
            }
            const v = evaluateRoute(g, valid, this.weight[j]!, this.tie[j]!);
            this.score[j] = v.correct ? v.score : -1;
            if (best < 0 || this.score[j]! > this.score[best]!)
                best = j;
        }
        if (best >= 0) {
            const confirm = cases(g, this.rng, 8), cur = evaluateRoute(g, confirm, this.routeW, this.routeTie), candidate = evaluateRoute(g, confirm, this.weight[best]!, this.tie[best]!);
            if (candidate.correct && candidate.score > cur.score + .0001) {
                this.routeW = this.weight[best]!;
                this.routeTie = this.tie[best]!;
                this.bestScore = candidate.score;
                this.lastResearch = { firm: best, weight: this.routeW, tie: this.routeTie, validation: candidate, previous: cur };
            }
            const buyer = this.rng.int(f);
            if (buyer !== best && this.fc[buyer]! > 30 && this.score[best]! > 0 && this.weight[buyer] !== this.weight[best]) {
                this.fc[buyer] = this.fc[buyer]! - 30;
                this.fc[best] = this.fc[best]! + 30;
                this.weight[buyer] = this.weight[best]!;
                this.tie[buyer] = this.tie[best]!;
                this.licenses++;
            }
        }
    }
    step(o: Obs, g: Uint8Array | null) {
        this.day++;
        const n = this.id.length, f = this.opt.firms, before = new Float64Array(n);
        const r = this.rng;
        this.sales.fill(0);
        let hunger = 0, health = 0, employment = 0, measured = 0, adults = 0;
        const employed = o.jobs ? clamp(o.employed / o.jobs, 0, 1) : .5;
        this.stress = clamp(.88 * this.stress + .12 * (.55 * (1 - o.foodCoverage) + .25 * (1 - employed) + .2 * Math.min(1, o.unconnected / Math.max(1, o.buildings))) + .025 * r.noise(), 0, 1);
        const price = Math.round(50 + 180 * this.stress);
        const first = r.int(n);
        for (let z = 0; z < n; z++) {
            const i = (first + z) % n;
            if (!this.id[i])
                continue;
            before[i] = this.net(i);
            this.age[i] = this.age[i]! + 1;
            const j = this.firm[i]!;
            const desire = Math.tanh(this.brain[i * 4]! + this.brain[i * 4 + 1]! * this.hunger[i]! + this.memory[i]! * .25);
            const cost = Math.max(10, Math.floor(price * (.7 + .3 * this.risk[i]!)));
            const seller = (j + 1) % f;
            // Serviços CIV abstratos: não retiram pão/peixe do estoque Inkline. Preço e saúde reagem aos dados espaciais.
            const spend = Math.min(this.cash[i]!, cost);
            this.cash[i] = this.cash[i]! - spend;
            this.fc[seller] = this.fc[seller]! + spend;
            this.sales[seller] = this.sales[seller]! + spend;
            const need = clamp((1 - spend / cost) * .6 + (1 - o.foodCoverage) * .4, 0, 1);
            this.hunger[i] = clamp(.8 * this.hunger[i]! + .2 * need, 0, 1);
            this.health[i] = clamp(this.health[i]! + .016 * (1 - need) * (1 - this.health[i]!) - .018 * need - .0025 * this.stress - .0015 * Math.max(0, (this.age[i]! / 365 - 55) / 25) - .0006 + .004 * r.noise(), 0, 1);
            if (this.health[i]! < .1 && r.next() < .003 || this.age[i]! > 105 * 365) {
                this.treasury += this.cash[i]!;
                this.cash[i] = 0;
                this.debt[i] = 0;
                for (let k = i * K; k < (i + 1) * K; k++) {
                    const jj = this.holdFirm[k]!;
                    if (jj >= 0) {
                        this.reserve[jj] = this.reserve[jj]! + this.holdQty[k]!;
                        this.removeShare(k, this.holdQty[k]!);
                    }
                }
                this.id[i] = 0;
                this.active--;
                this.deaths++;
                continue;
            }
            const wage = this.age[i]! < 18 * 365 ? 0 : Math.min(this.fc[j]!, Math.floor((35 + 105 * this.skill[i]!) * (1 - .65 * this.stress) * (.5 + .5 * this.health[i]!) * (.8 + .2 * desire)));
            if (this.age[i]! >= 18 * 365)
                adults++;
            if (wage > 0) {
                employment++;
                const tax = Math.floor(wage * this.tax);
                this.fc[j] = this.fc[j]! - wage;
                this.cash[i] = this.cash[i]! + wage - tax;
                this.treasury += tax;
            }
            if (this.cash[i]! < cost && this.treasury > cost) {
                const help = Math.min(cost - this.cash[i]!, Math.floor(this.treasury * .001));
                this.cash[i] = this.cash[i]! + help;
                this.treasury -= help;
            }
            hunger += this.hunger[i]!;
            health += this.health[i]!;
            measured++;
        }
        for (let j = 0; j < f; j++)
            this.income[j] = Math.round(.9 * this.income[j]! + .1 * this.sales[j]!);
        this.credit();
        this.market();
        if (this.day % 5 === 0)
            this.research(g);
        for (let i = 0; i < n; i++) {
            if (!this.id[i])
                continue;
            this.memory[i] = .95 * this.memory[i]! + .05 * Math.tanh((this.net(i) - before[i]!) / 500);
            if (r.next() < .005) {
                const p = r.int(n);
                if (this.id[p] && this.memory[p]! > this.memory[i]!) {
                    for (let k = 0; k < 4; k++)
                        this.brain[i * 4 + k] = clamp(.9 * this.brain[i * 4 + k]! + .1 * this.brain[p * 4 + k]! + .01 * r.noise(), -4, 4);
                }
            }
        }
        // Nascimento com herança real, espaço livre, transferência monetária do progenitor.
        for (let q = 0; q < Math.ceil(n * .0005); q++) {
            const p = r.int(n), i = r.int(n);
            if (this.id[i] || !this.id[p] || this.age[p]! < 18 * 365 || this.age[p]! > 48 * 365 || this.health[p]! < .45 || this.cash[p]! < 500 || r.next() > .25)
                continue;
            this.id[i] = this.nextId++;
            this.age[i] = 0;
            this.cash[i] = Math.floor(this.cash[p]! * .05);
            this.cash[p] = this.cash[p]! - this.cash[i]!;
            this.health[i] = .9;
            this.hunger[i] = 0;
            this.skill[i] = clamp(this.skill[p]! + .05 * r.noise(), 0, 1);
            this.risk[i] = clamp(this.risk[p]! + .05 * r.noise(), 0, 1);
            this.memory[i] = 0;
            this.firm[i] = this.firm[p]!;
            for (let k = 0; k < 4; k++)
                this.brain[i * 4 + k] = clamp(this.brain[p * 4 + k]! + .05 * r.noise(), -4, 4);
            this.births++;
            this.active++;
        }
        if (this.day % 30 === 0) {
            let votes = 0, voters = 0;
            for (let i = 0; i < n; i++)
                if (this.id[i] && this.age[i]! >= 18 * 365) {
                    votes += (this.cash[i]! < price * 20 || this.hunger[i]! > .2) ? 1 : 0;
                    voters++;
                }
            const share = voters ? votes / voters : 0;
            this.tax = share > .5 ? .13 : .06;
            this.elected = share > .5 ? 75 : 125;
            this.rate = clamp(.04 + .12 * this.stress, .01, .2);
        }
        this.audit();
        return { day: this.day, town: o, population: this.active, births: this.births, deaths: this.deaths, hunger: hunger / Math.max(1, measured), health: health / Math.max(1, measured), employment: employment / Math.max(1, adults), stress: this.stress, bank: this.bank, treasury: this.treasury, firmCash: sum(this.fc), firmDebt: sum(this.fd), money: this.initialMoney, shares: this.initialShares + this.issued, volume: this.lastVolume, primary: this.lastPrimary, fees: this.lastFees, market: this.marketIndex, equal: this.equalIndex, adaptive: this.adaptive, drawdown: this.drawdown, research: this.researchCount, neuralImprovements: this.neuralImprovements, licenses: this.licenses, routeWeight: this.routeW, routeTie: this.routeTie, lastResearch: this.lastResearch, wealth: wealthStats(this), tax: this.tax, mayorTax: this.elected };
    }
    checkpoint() { const arrays: Record<string, number[]> = {}, scalars: Record<string, unknown> = {}; for (const [k, v] of Object.entries(this)) {
        if (ArrayBuffer.isView(v))
            arrays[k] = Array.from(v as unknown as ArrayLike<number>);
        else if (k !== 'rng' && k !== 'opt')
            scalars[k] = v;
    } return { version: 1, opt: this.opt, rng: this.rng.state, arrays, scalars }; }
    static restore(c: any) { check(c?.version === 1, 'Checkpoint CIV inválido'); const e = new Economy(validateOptions(c.opt)); for (const [k, v] of Object.entries(e)) {
        if (ArrayBuffer.isView(v)) {
            const a = c.arrays?.[k];
            check(Array.isArray(a) && a.length === (v as any).length && a.every(Number.isFinite), 'Array inválido: ' + k);
            (v as any).set(a);
        }
        else if (k !== 'rng' && k !== 'opt') {
            check(Object.hasOwn(c.scalars ?? {}, k), 'Escalar ausente ' + k);
            if (typeof v === 'number')
                check(Number.isFinite(c.scalars[k]), 'Escalar inválido ' + k);
            (e as any)[k] = c.scalars[k];
        }
    } e.rng.state = integer(c.rng, 0, 4294967295, 'rng'); e.audit(); return e; }
}
function validateOptions(o: any): Options { return { population: integer(o.population, 32, 1000000, 'population'), firms: integer(o.firms, 1, 10000, 'firms'), seed: integer(o.seed, 0, 4294967295, 'seed'), research: integer(o.research, 0, 64, 'research'), orders: integer(o.orders, 1, 100000, 'orders') }; }
// Planejamento municipal: comandos legítimos, sem alterar diretamente dinheiro,
// população, estoques ou snapshots. Uma tentativa de construção por decisão.
type KindDef = {
    size: number;
    cost: {
        coins: number;
        materials: Record<string, number>;
    };
    unlock: {
        residents: number;
        citizens: number;
    };
    gathers?: {
        source: string;
        radius: number;
    };
};
const kindDefs: Record<string, KindDef> = { fishery: { size: 2, cost: { coins: 60, materials: { planks: 3 } }, unlock: { residents: 0, citizens: 0 }, gathers: { source: 'water', radius: 2 } }, lumberjack: { size: 2, cost: { coins: 50, materials: { planks: 2 } }, unlock: { residents: 0, citizens: 0 }, gathers: { source: 'tree', radius: 4 } }, sawmill: { size: 2, cost: { coins: 90, materials: { planks: 4 } }, unlock: { residents: 0, citizens: 0 } }, market: { size: 2, cost: { coins: 80, materials: { planks: 4 } }, unlock: { residents: 0, citizens: 0 } } };
function entrance(g: Uint8Array, x: number, y: number, size: number) { const lo = Math.floor((size - 1) / 2), hi = Math.ceil((size - 1) / 2); for (let k = lo; k <= hi; k++) {
    for (const p of [[x + size, y + k], [x + k, y + size], [x - 1, y + k], [x + k, y - 1]]) {
        const a = p[0]!, b = p[1]!;
        if (a >= 0 && a < GRID && b >= 0 && b < GRID && g[b * GRID + a] === 1)
            return true;
    }
} return false; }
function plan(s: Snapshot, o: Obs, e: Economy, defs: Record<string, KindDef>): Edit[] {
    if (o.state !== 'playing')
        return [];
    const r = s.resources, g = gridOf(s), edits: Edit[] = [];
    const policy = r['Town/Policy'] ?? {};
    if (e.day % 5 === 0 && policy.settlers !== e.elected)
        edits.push({ type: 'tax', tier: 'settlers', rate: e.elected });
    if (e.day % 5 === 0 && policy.citizens !== e.elected)
        edits.push({ type: 'tax', tier: 'citizens', rate: e.elected });
    const crown = r['Town/Crown'];
    if (crown?.open && finite(o.stock[crown.good]) >= finite(crown.amount))
        edits.push({ type: 'deliver' });
    const count: Record<string, number> = {};
    let sites = 0;
    for (const a of s.entities) {
        const c = a.components, k = c['Town/Building']?.kind;
        if (k)
            count[k] = (count[k] ?? 0) + 1;
        if (c['Town/Site'] || c['Town/Rising'])
            sites++;
    }
    if (sites > 2 || o.coins < 180)
        return edits;
    const center = (i: number) => Math.abs(i % GRID - 32) + Math.abs(Math.floor(i / GRID) - 32);
    const candidates = Array.from({ length: CELLS }, (_, i) => i).sort((a, b) => center(a) - center(b) || a - b);
    const space = (i: number, size: number) => { const { x, y } = point(i); if (x + size > GRID || y + size > GRID)
        return false; for (let dy = 0; dy < size; dy++)
        for (let dx = 0; dx < size; dx++) {
            const v = g[(y + dy) * GRID + x + dx];
            if (v !== 0 && v !== 2)
                return false;
        } return true; };
    const build = (kind: string): boolean => { const d = defs[kind]; if (!d || o.people < d.unlock.residents || finite(r['Town/Census']?.citizens) < d.unlock.citizens || o.coins < d.cost.coins + 100 || !Object.entries(d.cost.materials).every(([k, v]) => finite(o.stock[k]) >= v))
        return false; let best = -1, score = -Infinity; for (const i of candidates) {
        const { x, y } = point(i);
        if (!space(i, d.size) || !entrance(g, x, y, d.size))
            continue;
        let resources = 0;
        if (d.gathers) {
            const want = d.gathers.source === 'water' ? 3 : d.gathers.source === 'tree' ? 2 : d.gathers.source === 'field' ? 0 : 4;
            for (let yy = Math.max(0, y - d.gathers.radius); yy < Math.min(GRID, y + d.size + d.gathers.radius); yy++)
                for (let xx = Math.max(0, x - d.gathers.radius); xx < Math.min(GRID, x + d.size + d.gathers.radius); xx++)
                    if (g[yy * GRID + xx] === want)
                        resources++;
            if (resources < 2)
                continue;
        }
        const v = resources * 10 - center(i);
        if (v > score) {
            score = v;
            best = i;
        }
    } if (best < 0)
        return false; edits.push({ type: 'building', kind, cell: point(best), open: false }); return true; };
    // Reservas e comércio são ações do jogo; a engine valida limites e custos.
    if (e.day % 4 === 0 && o.people > 0 && o.foodCoverage < .8 && !policy.buys?.includes('fish'))
        edits.push({ type: 'trade', good: 'fish', mode: 'buy', amount: 5 });
    if (e.day % 4 === 0 && finite(o.stock.planks) < 8 && !policy.buys?.includes('planks'))
        edits.push({ type: 'trade', good: 'planks', mode: 'buy', amount: 5 });
    const homesGoal = Math.max(4, Math.ceil((o.jobs + 8) / 3));
    if (o.homes < homesGoal && o.coins > 250 && finite(o.stock.planks) > 3) {
        const i = candidates.find(i => space(i, 1) && entrance(g, point(i).x, point(i).y, 1));
        if (i !== undefined) {
            edits.push({ type: 'homes', cells: [point(i)] });
            return edits;
        }
    }
    const priorities = ['lumberjack', 'sawmill', 'fishery', 'market', 'forester', 'warehouse', 'firewatch', 'healer', 'builder', 'quarry', 'granary', 'farm', 'mill', 'bakery', 'watchhouse', 'chapel'];
    for (const k of priorities) {
        const desired = k === 'fishery' ? Math.max(1, Math.ceil(o.people / 45)) : 1;
        if ((count[k] ?? 0) < desired && build(k))
            return edits;
    }
    // Tecnologia aprovada pela validação é aplicada ao planejamento de vias:
    // procura caminho entre estrada existente e uma célula livre; não substitui A* nativo.
    if (o.coins > 300 && e.day % 3 === 0) {
        const starts = candidates.filter(i => g[i] === 1), targets = candidates.filter(i => g[i] === 0 && neighbors(i).every(j => g[j] !== 1) && center(i) < 18);
        if (starts.length && targets.length) {
            const goal = targets[Math.min(targets.length - 1, 5)]!, start = starts.reduce((a, b) => manhattan(a, goal) <= manhattan(b, goal) ? a : b);
            const path = route(g, start, goal, e.routeW, e.routeTie).path.filter(i => g[i] !== 1).slice(0, 4);
            if (path.length)
                edits.push({ type: 'roads', cells: path.map(point) });
        }
    }
    return edits;
}
function dispatch(t: Town, es: Edit[]) { if (!es.length)
    return; if (t.edit)
    t.edit(...es);
else if (t.edits)
    t.edits.push(...es);
else
    throw Error('API de comandos nativa não encontrada'); }
// Benchmark empírico portado: dados revisados V5 (não point-in-time), sem usar
// o ABM como previsão real. Baseline ingênuo vs média móvel vs ensemble.
const BRA_CPI = [15.7576656003, 6.9267125163, 3.1950762928, 4.8584474990, 7.0441410595, 6.8403590249, 8.4501643771, 14.7149197228, 6.5971850999, 6.8695372090, 4.1835681290, 3.6412729910, 5.6785939028, 4.8880347988, 5.0387269011, 6.6364496221, 5.4034991404, 6.2043106664, 6.3290401552, 9.0299010242, 8.7391435233, 3.4463733503, 3.6648502838, 3.7329762122, 3.2117680380, 8.3016597559, 9.2801060896, 4.5935628228, 4.3674640765, 5.0167527960];
function empirical() { let errors = [0, 0], mae = [0, 0, 0], test = 0; const rows = []; for (let i = 3; i < BRA_CPI.length; i++) {
    const a = BRA_CPI[i - 1]!, b = sum(BRA_CPI.slice(i - 3, i)) / 3, y = BRA_CPI[i]!, wa = Math.exp(-errors[0]! * .2), wb = Math.exp(-errors[1]! * .2), pred = (a * wa + b * wb) / (wa + wb);
    if (i >= 24) {
        test++;
        mae[0] = mae[0]! + Math.abs(y - a);
        mae[1] = mae[1]! + Math.abs(y - b);
        mae[2] = mae[2]! + Math.abs(y - pred);
        rows.push({ year: 1996 + i, y, a, b, pred });
    }
    errors = [.9 * errors[0]! + Math.abs(y - a), .9 * errors[1]! + Math.abs(y - b)];
} return { source: 'https://fred.stlouisfed.org/data/FPCPITOTLZGBRA', period: '2020–2025', vintage: 'dados revisados da V5; não point-in-time', mae: mae.map(v => v / test), models: ['persistência', 'média móvel 3', 'ensemble'], rows, warning: 'Previsão estatística independente; ABM não calibrado.' }; }
type Report = ReturnType<Economy['step']>;
function wealthStats(e: Economy) { const w: number[] = []; const stride = Math.max(1, Math.floor(e.id.length / 4096)); for (let i = 0; i < e.id.length; i += stride)
    if (e.id[i])
        w.push(Math.max(0, e.net(i))); w.sort((a, b) => a - b); const n = w.length, total = sum(w); let weighted = 0; for (let i = 0; i < n; i++)
    weighted += (i + 1) * w[i]!; return { n, mean: total / Math.max(1, n), gini: total > 0 ? clamp(2 * weighted / (n * total) - (n + 1) / n, 0, 1) : 0, definition: 'Amostra sistemática, patrimônio líquido truncado em zero' }; }
function summary(r: Report) { return `Dia CIV ${r.day} | cidade: ${r.town.people} moradores, ${r.town.homes} casas, cobertura alimentar dos domicílios ${(100 * r.town.foodCoverage).toFixed(1)}%, tesouro nativo ${r.town.coins} moedas | laboratório: ${r.population} agentes, saúde ${(r.health * 100).toFixed(1)}%, carência ${(r.hunger * 100).toFixed(1)}%, Gini amostral ${r.wealth.gini.toFixed(3)}, bolsa ${r.market.toFixed(2)}, adaptativo ${r.adaptive.toFixed(2)}, negócios ${r.volume}, primário ${r.primary}, P&D rotas ${r.research}, neural ${r.neuralImprovements}, licenças ${r.licenses}. Auditoria CIV OK.`; }
function sample(e: Economy, full = false) { const n = full ? e.id.length : Math.min(e.id.length, 32); const agents = []; for (let i = 0; i < n; i++) {
    if (!e.id[i])
        continue;
    agents.push({ id: e.id[i], age: e.age[i], cash: e.cash[i], health: e.health[i], skill: e.skill[i], risk: e.risk[i], memory: e.memory[i], net: e.net(i), firm: e.firm[i], portfolio: Array.from({ length: K }, (_, k) => [e.holdFirm[i * K + k], e.holdQty[i * K + k]]).filter(a => a[0]! >= 0) });
} return agents; }
function firmSample(e: Economy, full = false) { return Array.from({ length: full ? e.opt.firms : Math.min(e.opt.firms, 32) }, (_, j) => ({ id: j, cash: e.fc[j], debt: e.fd[j], price: e.price[j], shares: e.shares[j], reserve: e.reserve[j], sales: e.sales[j], score: e.score[j], routeWeight: e.weight[j], routeTie: e.tie[j], geometryValidationMSE: e.neuralLoss[j], ...(full ? { neuralWeights: Array.from(e.neural.subarray(j * NW, (j + 1) * NW)) } : {}) })); }
// Carregamentos dinâmicos mantêm o mesmo arquivo utilizável em Node e Vite.
// As dependências nativas só são carregadas no modo que precisa delas.
const load = (name: string): Promise<any> => import(/* @vite-ignore */ name);
const isNode = typeof window === 'undefined';
const DEFAULT: Options = { population: 10000, firms: 1000, seed: 42, research: 4, orders: 2000 };
function argsOf(argv: string[]) { const flags = new Set(['--serve', '--headless', '--self-test', '--standalone', '--auto', '--full', '--help', '--empirical', '--geometry-check']); const values = new Set(['--population', '--firms', '--seed', '--research', '--orders', '--days', '--seconds', '--out', '--port', '--resume', '--town-save', '--size', '--land']); const a: Record<string, string> = {}; for (let i = 0; i < argv.length; i++) {
    const k = argv[i]!;
    if (flags.has(k))
        a[k] = 'true';
    else if (values.has(k)) {
        const v = argv[++i];
        check(v && !v.startsWith('--'), 'Valor ausente ' + k);
        a[k] = v!;
    }
    else
        throw Error('Opção desconhecida: ' + k);
} return a; }
function optionsFrom(a: Record<string, string>) { return validateOptions({ population: a['--population'] ?? DEFAULT.population, firms: a['--firms'] ?? DEFAULT.firms, seed: a['--seed'] ?? DEFAULT.seed, research: a['--research'] ?? DEFAULT.research, orders: a['--orders'] ?? DEFAULT.orders }); }
function fakeSnapshot(tick = 600, poor = false): Snapshot { const mask = '1'.repeat(CELLS); return { resources: { 'Town/Census': { settlers: 12, citizens: 8, homes: 4, jobs: 10, employed: poor ? 2 : 9, food: poor ? 1 : 4, sick: 0 }, 'Town/Charter': { seed: 42, founded: 0, term: 60 }, 'Town/Time': { step: tick }, 'Town/Fate': { state: 'playing' }, 'Town/Treasury': { coins: 1100 }, 'Town/Mood': { approval: 80 }, 'Town/Stock': { planks: 40, fish: 20 }, 'Town/Market': { prices: { fish: 100 } }, 'Town/Land': { mask }, 'Town/Policy': { settlers: 100, citizens: 100, buys: [] } }, entities: [{ id: 1, components: { 'Town/Tile': { x: 32, y: 32, size: 1 }, 'Town/Road': true } }, { id: 2, components: { 'Town/Tile': { x: 33, y: 32, size: 1 }, 'Town/Road': true } }, { id: 3, components: { 'Town/Tile': { x: 33, y: 33, size: 1 }, 'Town/House': { residents: 5 } } }] }; }
function selfTest() { const s = fakeSnapshot(); const g = gridOf(s), o = observe(s); check(o.people === 20 && o.foodCoverage === 1, 'Leitura censo'); const nativeLike = fakeSnapshot(); delete nativeLike.resources['Town/Stock']; nativeLike.entities.push({ id: 4, components: { 'Town/Storage': true, 'Town/Inventory': { stock: { planks: 7 } } } }, { id: 5, components: { 'Town/Storage': true, 'Town/Inventory': { stock: { planks: 5, fish: 2 } } } }, { id: 6, components: { 'Town/Storage': true, 'Town/Site': true, 'Town/Inventory': { stock: { planks: 100 } } } }, { id: 7, components: { 'Town/Storage': true, 'Town/Rising': true, 'Town/Inventory': { stock: { planks: 100 } } } }, { id: 8, components: { 'Town/Inventory': { stock: { planks: 100 } } } }); const observed = observe(nativeLike); check(observed.stock.planks === 12 && observed.stock.fish === 2, 'Estoque dos depósitos em snapshot nativo'); const r = route(g, 0, CELLS - 1, 1, -1), b = route(g, 0, CELLS - 1, 0, 1); check(r.path.length === 127 && r.path.length === b.path.length && r.expanded < b.expanded, 'A*'); const e = new Economy(validateOptions({ population: 2000, firms: 100, seed: 42, research: 1, orders: 500 })); let vol = 0, primary = 0; for (let d = 1; d <= 90; d++) {
    const p = e.step(observe(fakeSnapshot(d * 600, d > 20 && d < 40)), d % 5 === 0 ? g : null);
    vol += p.volume;
    primary += p.primary;
} check(primary > 0 && vol > 0, 'Mercados sem transações'); const cp = JSON.parse(JSON.stringify(e.checkpoint())), restored = Economy.restore(cp); const a = e.step(o, g), c = restored.step(o, g); check(JSON.stringify(a) === JSON.stringify(c) && JSON.stringify(e.checkpoint()) === JSON.stringify(restored.checkpoint()), 'Retomada divergente'); const edits = plan(s, o, e, kindDefs); check(edits.every(v => ['homes', 'roads', 'building', 'tax', 'trade', 'deliver'].includes(v.type)), 'Comando indevido'); let sent = 0; dispatch({ snapshot: () => s, edits: { push: (...es) => { sent += es.length; } } }, edits); check(sent === edits.length, 'Ponte'); check(empirical().rows.length === 6, 'Empírico'); const geo = geometryVerify(e); check(geo.trained && Number.isFinite(geo.testMSE), 'Rede empresarial'); return { status: 'OK', days: e.day, population: e.active, volume: vol, primary, research: e.researchCount, neural: e.neuralImprovements, licenses: e.licenses, geometryTestMSE: geo.testMSE, route: { baseline: b.expanded, optimized: r.expanded }, checkpoint: 'determinístico', native: 'mock de contrato; não valida dependências reais' }; }
/** Modo gráfico: injeta um painel no jogo original em modo dev; usa o runtime
 * já existente (window.town). Não cria uma segunda cidade, não duplica frames.
 * A cada janela observada de 600 passos (10 segundos de jogo), a economia CIV
 * avança uma vez. Se o browser pula tempo, não inventamos estados intermediários. */
type BrowserOptions = { opt: Options; auto: boolean; token?: string; defs?: Record<string, KindDef>; getTown?: () => Town | undefined };
export function mountPages(defs: Record<string, KindDef>, getTown: () => Town | undefined) {
    mountBrowser({ opt: DEFAULT, auto: false, defs, getTown });
}
function mountBrowser(config = (window as any).__CIV6_CONFIG as BrowserOptions | undefined) {
    if (!config)
        return;
    const getTown = config.getTown ?? (() => (window as any).town as Town | undefined);
    const remoteLogging = Boolean(config.token);
    let e = new Economy(validateOptions(config.opt)), lastTick = -1, lastKey = '', lastReport: Report | null = null, autonomy = config.auto, busy = false, errors = 0;
    let session = crypto.randomUUID();
    const logs: string[] = [], reports: string[] = [], queue: {
        session: string;
        report: Report;
        summary: string;
        agents: unknown;
        firms: unknown;
        commands: Edit[];
    }[] = [];
    const host = document.createElement('aside');
    host.id = 'civ6-panel';
    host.setAttribute('aria-label', 'CIVILIZAÇÃO V6');
    host.style.cssText = 'box-sizing:border-box;position:fixed;right:12px;top:80px;width:min(340px,90vw);max-height:75vh;overflow:auto;z-index:100000;background:#f8fafc;color:#17212b;border:1px solid #64748b;border-radius:10px;padding:12px;box-shadow:0 4px 20px #0003;font:13px system-ui';
    host.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><strong>CIVILIZAÇÃO V6 · laboratório</strong><button data-civ="fold">Recolher</button></div><section><p data-civ="status">Aguardando a fundação da cidade...</p><label><input type="checkbox" data-civ="auto"> Prefeito autônomo (edita o jogo)</label><p><button data-civ="detail">Baixar detalhado</button> <button data-civ="summary">Baixar resumo</button></p><p><button data-civ="save">Exportar estado CIV + cidade</button></p><div data-civ="metrics" style="white-space:pre-wrap;line-height:1.5"></div><canvas data-civ="chart" width="290" height="90" style="width:100%;background:#e2e8f0"></canvas><small>Azul: índice de mercado; verde: adaptativo. Moeda CIV separada da moeda municipal. GPU gráfica do Inkline; núcleo CIV em CPU.</small></section>';
    document.body.append(host);
    const $ = (name: string) => host.querySelector(`[data-civ="${name}"]`)! as HTMLElement;
    const button = (name: string, fn: () => void) => { $(name).addEventListener('click', fn); };
    const status = (s: string) => { $('status').textContent = s; };
    const auto = $('auto') as HTMLInputElement;
    auto.checked = autonomy;
    auto.addEventListener('change', () => { autonomy = auto.checked; });
    const section = host.querySelector('section')!;
    section.id = 'civ6-content';
    const fold = $('fold');
    fold.setAttribute('aria-controls', section.id);
    function setFold(closed: boolean) {
        section.hidden = closed;
        fold.textContent = closed ? 'Abrir' : 'Recolher';
        fold.setAttribute('aria-expanded', String(!closed));
    }
    setFold(matchMedia('(max-width: 600px)').matches);
    button('fold', () => setFold(!section.hidden));
    // Evita que o clique/scroll no painel seja interpretado como construção no mapa.
    for (const event of ['pointerdown', 'pointerup', 'wheel', 'click', 'keydown'])
        host.addEventListener(event, v => v.stopPropagation());
    function download(name: string, data: string) { const url = URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    button('detail', () => download('civ6_detalhado.txt', logs.join('\n')));
    button('summary', () => download('civ6_resumido.txt', reports.join('\n')));
    button('save', () => { try {
        const town = getTown();
        check(town, 'Aguarde a inicialização da cidade.');
        download('civ6_checkpoint.json', JSON.stringify({ version: 1, city: town!.snapshot(), economy: e.checkpoint() }));
    }
    catch (err) {
        status(String(err));
    } });
    let defs: Record<string, KindDef> | null = config.defs ?? null;
    if (!defs) void load('/src/game/content/index.ts').then(m => { if (m.kinds)
        defs = m.kinds; }).catch(() => { status('Catálogo nativo não carregado; autonomia indisponível.'); });
    const history: {
        m: number;
        a: number;
    }[] = [];
    function chart() { const canvas = $('chart') as HTMLCanvasElement, ctx = canvas.getContext('2d'); if (!ctx)
        return; ctx.clearRect(0, 0, 290, 90); let lo = Infinity, hi = -Infinity; for (const p of history) {
        lo = Math.min(lo, p.m, p.a);
        hi = Math.max(hi, p.m, p.a);
    } const range = Math.max(.001, hi - lo); for (const [key, color] of [['m', '#2563eb'], ['a', '#059669']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        history.forEach((p, i) => { const x = 5 + i * 280 / Math.max(1, history.length - 1), y = 85 - 80 * (p[key] - lo) / range; if (i === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y); });
        ctx.stroke();
    } }
    async function flush() { if (!remoteLogging || busy || !queue.length)
        return; busy = true; try {
        while (queue.length) {
            const res = await fetch('/__civ6/log', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Civ6-Token': config!.token! }, body: JSON.stringify(queue[0]) });
            if (!res.ok)
                throw Error('HTTP ' + res.status);
            queue.shift();
        }
        errors = 0;
    }
    catch {
        errors++;
    }
    finally {
        busy = false;
    } }
    setInterval(() => { try {
        const t = getTown();
        if (!t?.snapshot)
            return;
        const s = t.snapshot();
        if (String(s.resources['Town/Land']?.mask ?? '').length !== CELLS) {
            status('Funde uma cidade na tela original do Inkline.');
            return;
        }
        const o = observe(s), key = `${o.seed}/${o.founded}`;
        if (lastKey !== key || o.tick < lastTick) {
            if (lastKey) {
                session = crypto.randomUUID();
                e = new Economy(validateOptions(config.opt));
                history.length = 0;
                logs.length = 0;
                reports.length = 0;
            }
            lastKey = key;
            lastTick = o.tick;
            lastReport = null;
            status('Cidade conectada. Avance o jogo para começar.');
            return;
        }
        if (o.state !== 'playing') {
            status('Estado da cidade: ' + o.state + ' — laboratório aguardando.');
            return;
        }
        if (o.tick - lastTick < 600) {
            if (lastReport)
                status(`Conectado · tick ${o.tick} · dia CIV ${e.day}${errors ? ' · erro de gravação; tentando novamente' : ''}`);
            return;
        }
        if (queue.length >= 64) {
            status('Fila de log cheia; laboratório pausado para não perder relatórios.');
            return;
        }
        const skipped = Math.max(0, Math.floor((o.tick - lastTick) / 600) - 1);
        lastTick = o.tick;
        const g = gridOf(s), r = e.step(o, g), commands = autonomy && defs ? plan(s, o, e, defs) : [];
        dispatch(t, commands);
        lastReport = r;
        const line = summary(r) + (skipped ? ` Janelas nativas não observadas: ${skipped}.` : '');
        const record = { session, report: r, summary: line, agents: sample(e), firms: firmSample(e), commands };
        logs.push(JSON.stringify(record));
        reports.push(line);
        if (logs.length > 1000) {
            logs.shift();
            reports.shift();
        }
        if (remoteLogging) queue.push(record);
        history.push({ m: r.market, a: r.adaptive });
        if (history.length > 100)
            history.shift();
        chart();
        $('metrics').textContent = line + `\n\nAções em fila: ${commands.map(c => c.type).join(', ') || 'nenhuma'}\nA*: peso ${e.routeW.toFixed(3)}, pesquisa ${r.research}\nSessão: ${session}\n${remoteLogging ? `Logs completos em resultados-civ6/${session}/` : 'Relatórios locais (últimos 1.000 dias). Use os botões para baixar.'}`;
        status('Conectado · observando a cidade real do jogo.');
        void flush();
    }
    catch (err) {
        status('Erro CIV: ' + String(err));
    } }, 1000);
    if (remoteLogging) setInterval(() => void flush(), 2500);
}
async function serve(a: Record<string, string>) {
    const vite = await load('vite'), fs = await load('node:fs'), path = await load('node:path'), cryptoN = await load('node:crypto');
    check(fs.existsSync('src/app/browser.ts'), 'Execute na raiz do fork Inkline Town.');
    const opt = optionsFrom(a), port = integer(a['--port'] ?? 5173, 1024, 65535, 'port'), token = cryptoN.randomBytes(24).toString('hex');
    const output = path.resolve(a['--out'] ?? 'resultados-civ6');
    fs.mkdirSync(output, { recursive: true });
    const config = JSON.stringify({ opt, auto: a['--auto'] === 'true', token });
    const seen = new Map<string, number>();
    const plugin = { name: 'civilizacao-v6-single-file', transformIndexHtml(_html: string, ctx: any) { if (ctx.path !== '/' && ctx.path !== '/index.html')
            return []; return [{ tag: 'script', attrs: { type: 'module' }, children: `window.__CIV6_CONFIG=${config}; import('/civilizacao_v6.ts');`, injectTo: 'body' }]; }, configureServer(server: any) { server.middlewares.use('/__civ6/log', (req: any, res: any) => { if (req.method !== 'POST' || req.headers['x-civ6-token'] !== token) {
            res.statusCode = 403;
            res.end();
            return;
        } let data = '', over = false; req.setEncoding('utf8'); req.on('data', (part: string) => { if (over)
            return; data += part; if (data.length > 2000000) {
            over = true;
            res.statusCode = 413;
            res.end();
        } }); req.on('end', () => { if (over)
            return; try {
            const o = JSON.parse(data);
            check(typeof o.session === 'string' && /^[a-f0-9-]{36}$/.test(o.session), 'sessão');
            check(typeof o.summary === 'string' && o.summary.length < 10000 && Number.isSafeInteger(o.report?.day), 'relatório');
            if ((seen.get(o.session) ?? 0) >= o.report.day) {
                res.statusCode = 204;
                res.end();
                return;
            }
            const dir = path.join(output, o.session);
            fs.mkdirSync(dir, { recursive: true });
            fs.appendFileSync(path.join(dir, 'detalhado.txt'), JSON.stringify(o) + '\n');
            fs.appendFileSync(path.join(dir, 'resumido.txt'), o.summary.replace(/[\r\n]/g, ' ') + '\n');
            seen.set(o.session, o.report.day);
            res.statusCode = 204;
            res.end();
        }
        catch (err) {
            res.statusCode = 500;
            res.end(String(err));
        } }); }); } };
    // O plugin só é usado pelo servidor de desenvolvimento local, nunca pelo build original.
    const server = await vite.createServer({ plugins: [plugin], server: { host: '127.0.0.1', port, strictPort: true } });
    await server.listen();
    server.printUrls();
    console.log('V6: painel no jogo original. Logs em ' + output + '; Ctrl+C encerra.');
}
async function cli(a: Record<string, string>) {
    const fs = await load('node:fs'), path = await load('node:path');
    const standalone = a['--standalone'] === 'true';
    const opt = optionsFrom(a), days = integer(a['--days'] ?? 100, 0, 1000000, 'days'), seconds = integer(a['--seconds'] ?? 10, 1, 120, 'seconds');
    const out = path.resolve(a['--out'] ?? 'resultados-civ6-headless-' + Date.now());
    fs.mkdirSync(out, { recursive: true });
    check(!fs.existsSync(path.join(out, 'detalhado.txt')), 'Diretório já contém execução; selecione outro --out.');
    let town: Town | null = null, defs = kindDefs, e = new Economy(opt), tick = 0, city: Snapshot | null = null;
    if (a['--resume']) {
        const c = JSON.parse(fs.readFileSync(a['--resume'], 'utf8'));
        check(c.version === 1, 'Checkpoint incompatível');
        check(!c.mode || c.mode === (standalone ? 'synthetic' : 'native'), 'Não misture checkpoint sintético e nativo');
        e = Economy.restore(c.economy);
        city = c.city;
        tick = finite(city?.resources['Town/Time']?.step);
    }
    if (!standalone) {
        const mod = await load('./src/game/headless.ts'), content = await load('./src/game/content/index.ts');
        defs = content.kinds;
        const size = a['--size'] ?? 'medium', land = a['--land'] ?? 'fair';
        check(['small', 'medium', 'large'].includes(size) && ['rich', 'fair', 'harsh'].includes(land), 'Charter inválido');
        town = mod.headless({ size, land, term: 60, seed: e.opt.seed });
        if (a['--town-save']) {
            check(!a['--resume'], '--resume e --town-save são mutuamente exclusivos');
            const c = JSON.parse(fs.readFileSync(a['--town-save'], 'utf8'));
            city = c.world ?? c;
        }
        if (city)
            town!.restore!(city);
    }
    else
        check(!a['--town-save'], '--town-save requer modo nativo');
    let interrupted = false;
    process.on('SIGINT', () => { interrupted = true; });
    process.on('SIGTERM', () => { interrupted = true; });
    const save = () => { const file = path.join(out, 'estado.json'), temp = file + '.tmp'; fs.writeFileSync(temp, JSON.stringify({ version: 1, mode: standalone ? 'synthetic' : 'native', city: town ? town.snapshot() : city ?? fakeSnapshot(tick), economy: e.checkpoint() })); fs.renameSync(temp, file); };
    console.log(standalone ? 'Modo isolado: cidade de teste sintética, não Inkline.' : 'Modo nativo: cidade real do Inkline Town.');
    const start = performance.now();
    for (let k = 0; !interrupted && (days === 0 || k < days); k++) {
        let commands: Edit[] = [];
        if (town) {
            const before = town.snapshot();
            const o = observe(before);
            if (o.state !== 'playing') {
                console.log('Mandato encerrado: ' + o.state);
                break;
            }
            if (a['--auto']) {
                commands = plan(before, o, e, defs);
                dispatch(town, commands);
            }
            town.run!(seconds);
            city = town.snapshot();
            if (observe(city).tick === o.tick) {
                console.log('Cidade não avançou.');
                break;
            }
        }
        else {
            tick += seconds * 60;
            city = fakeSnapshot(tick, e.day % 70 > 45);
        }
        const o = observe(city!), g = gridOf(city!), t = performance.now(), r = e.step(o, g), line = summary(r), ms = performance.now() - t;
        fs.appendFileSync(path.join(out, 'resumido.txt'), line + '\n');
        fs.appendFileSync(path.join(out, 'detalhado.txt'), JSON.stringify({ report: r, ms, commands, agents: sample(e, a['--full'] === 'true'), firms: firmSample(e, a['--full'] === 'true') }) + '\n');
        console.log(line + ` (${ms.toFixed(0)} ms CIV)`);
        if (e.day % 30 === 0)
            save();
        await new Promise<void>(resolve => setImmediate(resolve));
        if (o.state !== 'playing')
            break;
    }
    save();
    console.log(JSON.stringify({ days: e.day, elapsedSeconds: (performance.now() - start) / 1000, out, mode: standalone ? 'synthetic' : 'native' }));
}
async function main() { const a = argsOf(process.argv.slice(2)); if (a['--help'] || Object.keys(a).length === 0) {
    console.log(`CIVILIZAÇÃO V6 / Inkline Town\n--serve [--auto] [--population 10000] [--firms 1000] [--port 5173]\n--headless [--auto] [--days 100] [--seconds 10] [--town-save arquivo.json]\n--standalone [--days 100] (cidade sintética; sem dependências)\n--self-test | --empirical | --geometry-check --resume estado.json\nComuns: --seed 42 --research 4 --orders 2000 --out pasta\nCLI: --resume estado.json --full (logs enormes); days=0 contínuo\nMáximos: 1 milhão de agentes, 10 mil empresas, 64 pesquisas/dia.`);
    return;
} if (a['--self-test']) {
    console.log(JSON.stringify(selfTest(), null, 2));
    return;
} if (a['--empirical']) {
    console.log(JSON.stringify(empirical(), null, 2));
    return;
} if (a['--geometry-check']) {
    check(a['--resume'], '--geometry-check requer --resume estado.json');
    const fs = await load('node:fs');
    const c = JSON.parse(fs.readFileSync(a['--resume'], 'utf8'));
    console.log(JSON.stringify(geometryVerify(Economy.restore(c.economy)), null, 2));
    return;
} if (a['--serve'])
    await serve(a);
else if (a['--headless'] || a['--standalone'])
    await cli(a);
else
    throw Error('Escolha --serve, --headless, --standalone ou --self-test.'); }
if (isNode)
    main().catch((err: unknown) => { console.error(err); process.exitCode = 1; });
else
    mountBrowser();
