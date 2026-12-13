// anzceel-v3: capture-first split, based on verified ranked replay; map-aware combined-arms controller for battle.training Armor Season 3.
// Original logic: static terrain routing, objective assignment, target focus and weapon discipline.
const FP = 65536;
const FULL = 4096;
const HALF = 2048;

let rules, map, side, fields, objectives, spawn, objectiveOrder;
let width, height, total, lastUnits;
let previousPosition = new Map(), stationaryTicks = new Map();

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function tileX(x) { return Math.floor(x / FP); }
function tileY(y) { return Math.floor(y / FP); }
function idx(x, y) { return y * width + x; }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
function angleTo(ax, ay, bx, by) {
  return Math.round(Math.atan2(by - ay, bx - ax) / (2 * Math.PI) * FULL) & (FULL - 1);
}
function angleDiff(from, to) {
  let d = (to - from) & (FULL - 1);
  return d > HALF ? d - FULL : d;
}
function passable(x, y) {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  return (rules.terrainSpeed[map.terrain[idx(x, y)]] || 0) > 0;
}
function center(x, y) { return [x * FP + FP / 2, y * FP + FP / 2]; }

// Breadth-first fields point from every reachable tile toward one objective.
function buildField(goal) {
  const gx = clamp(tileX(goal.x), 0, width - 1);
  const gy = clamp(tileY(goal.y), 0, height - 1);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;
  const start = idx(gx, gy);
  if (!passable(gx, gy)) return parent;
  parent[start] = start;
  queue[tail++] = start;
  const dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  while (head < tail) {
    const cur = queue[head++];
    const x = cur % width, y = (cur / width) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = x + dx[k], ny = y + dy[k];
      if (!passable(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (parent[ni] !== -1) continue;
      parent[ni] = cur;
      queue[tail++] = ni;
    }
  }
  return parent;
}

function chooseObjective(o, u) {
  // Two tanks pressure the centre; a third secures the nearer flank.
  const main = objectiveOrder[0] ?? 0;
  const own = (lastUnits || []).filter(v => v.alive).sort((a,b)=>a.id-b.id);
  if (own.length < 3 || u.id !== own[own.length-1].id) return main;
  let best = main, distance = Infinity;
  for (const i of objectiveOrder.slice(1)) {
    const ob = objectives[i];
    const d = dist(spawn[0]*FP, spawn[1]*FP, ob.x, ob.y);
    if (d < distance) { distance=d; best=i; }
  }
  return best;
}

function routePoint(u, field, goal) {
  const x = tileX(u.x), y = tileY(u.y);
  if (x < 0 || y < 0 || x >= width || y >= height) return [goal.x, goal.y];
  const current = idx(x, y);
  const next = field[current];
  if (next < 0 || next === current) return [goal.x, goal.y];
  return center(next % width, (next / width) | 0);
}

function visibleTarget(u, contacts) {
  const spec = rules.units[u.kind];
  let best = null, bestScore = Infinity;
  for (const c of contacts || []) {
    const d = dist(u.x, u.y, c.x, c.y);
    const air = c.kind === "drone";
    if (air && spec.gun && spec.gun.mode !== "none" && spec.gun.antiAir === false) continue;
    if (spec.gun && spec.gun.mode === "indirect" && air) continue;
    const priority = c.kind === "artillery" || c.kind === "missile" ? -18000 :
      c.kind === "mbt" ? -10000 : c.kind === "apc" ? -5000 : 0;
    const health = c.hpFrac == null ? 65536 : c.hpFrac;
    const score = d + priority + health / 12000;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

function allyInLane(u, target, units) {
  const dx = target.x - u.x, dy = target.y - u.y;
  const len2 = dx * dx + dy * dy;
  if (!len2) return false;
  for (const v of units || []) {
    if (!v.alive || v.side !== u.side || v.id === u.id) continue;
    const t = ((v.x - u.x) * dx + (v.y - u.y) * dy) / len2;
    if (t <= 0.05 || t >= 0.96) continue;
    const px = u.x + t * dx, py = u.y + t * dy;
    const radius = (rules.units[v.kind].radius || FP / 2) + FP / 3;
    if (dist(px, py, v.x, v.y) < radius) return true;
  }
  return false;
}

function moveOrder(u, goal, target, o, spec) {
  const order = { id: u.id };
  let destination = goal;
  if (u.kind === "artillery" && target) {
    const d = dist(u.x, u.y, target.x, target.y);
    if (d < spec.gun.minRange * 1.15) {
      destination = [u.x * 2 - target.x, u.y * 2 - target.y];
    }
  }
  if (!destination || !o.canMove) return order;
  let want = angleTo(u.x, u.y, destination[0], destination[1]);
  const look = Math.max(1.0, (spec.radius || 0) / FP * 1.8);
  const offsets = [0, 256, -256, 512, -512, 768, -768, 1024, -1024];
  for (const off of offsets) {
    const a = (want + off) & (FULL - 1);
    const rad = a / FULL * 2 * Math.PI;
    if (passable(tileX(u.x + Math.cos(rad) * FP * look), tileY(u.y + Math.sin(rad) * FP * look))) {
      want = a;
      break;
    }
  }
  const turn = angleDiff(u.heading, want);
  order.steer = clamp(Math.round(turn / Math.max(1, spec.turnRate) * FP), -FP, FP);
  order.throttle = Math.abs(turn) > 900 ? Math.round(FP * 0.15) :
    Math.abs(turn) > 400 ? Math.round(FP * 0.55) : FP;
  if (u.blocked) { order.throttle = -FP; order.steer = turn >= 0 ? FP : -FP; }
  if (target && u.kind === "mbt") {
    const td = dist(u.x, u.y, target.x, target.y);
    if (td < 10 * FP) {
      const dx = u.x - target.x, dy = u.y - target.y, n = Math.hypot(dx, dy) || 1;
      const back = [u.x + dx / n * 12 * FP, u.y + dy / n * 12 * FP];
      const retreat = angleTo(u.x, u.y, back[0], back[1]);
      const rd = angleDiff(u.heading, retreat);
      order.steer = clamp(Math.round(rd / Math.max(1, spec.turnRate) * FP), -FP, FP);
      order.throttle = FP;
    } else if (td < Math.min(spec.gun.maxRange * 0.9, 26 * FP)) {
      // Stop the hull while the independent turret fires; this avoids Season 3 move dispersion.
      order.throttle = 0;
      order.steer = 0;
    }
  }
  return order;
}

function weaponOrder(u, target, order, units) {
  if (!target) return;
  const spec = rules.units[u.kind];
  const gun = spec.gun;
  const d = dist(u.x, u.y, target.x, target.y);
  if (gun.mode === "none") {
    if (spec.secondary && u.reload2 === 0 && d <= spec.secondary.maxRange) order.fire = true;
    return;
  }
  if (gun.mode === "direct") {
    order.aimAt = [target.x, target.y];
    const aimed = Math.abs(angleDiff(u.turret, angleTo(u.x, u.y, target.x, target.y))) <= gun.aimTolerance;
    if (u.reload === 0 && aimed && d >= (gun.minRange || 0) && d <= gun.maxRange && (u.ammo == null || u.ammo !== 0) && !allyInLane(u, target, units)) {
      order.fire = true;
    }
    return;
  }
  if (gun.mode === "indirect" && u.reload === 0 && d >= gun.minRange && d <= gun.maxRange && (u.ammo == null || u.ammo !== 0)) {
    order.fire = [target.x, target.y];
  }
}

globalThis.controller = {
  draft(h) {
    const d = h.draft;
    const pick = ["mbt", "mbt", "mbt"];
    const cost = pick.reduce((n, k) => n + (d.costs[k] || 999), 0);
    return d && cost <= d.budget && pick.length >= d.min && pick.length <= d.max && pick.every(k => d.roster.includes(k)) ? pick : undefined;
  },
  hello(h) {
    rules = h.rules; map = h.map; side = h.side;
    width = map.width; height = map.height; total = width * height;
    objectives = (h.objectives || []).map(o => ({ x: o.x, y: o.y, weight: o.weight || 1 }));
    if (!objectives.length) objectives = [{ x: width * FP / 2, y: height * FP / 2, weight: 1 }];
    const sp = map.spawns[side];
    const sx = sp[0] * FP + FP / 2, sy = sp[1] * FP + FP / 2;
    objectiveOrder = objectives.map((o, i) => ({ i, weight: o.weight, d: dist(sx, sy, o.x, o.y) }))
      .sort((a, b) => b.weight - a.weight || a.d - b.d).map(o => o.i);
    fields = objectives.map(buildField);
    spawn = map.spawns[side];
  },
  tick(o) {
    if (!o.canMove) return { units: [] };
    const out = [];
    const live = (o.units || []).filter(u => u.alive && u.side === side);
    const cx = live.reduce((n, u) => n + u.x, 0) / Math.max(1, live.length);
    const cy = live.reduce((n, u) => n + u.y, 0) / Math.max(1, live.length);
    const commonTarget = visibleTarget({ x: cx, y: cy, kind: "mbt" }, o.contacts);
    for (const u of o.units || []) {
      if (!u.alive) continue;
      const spec = rules.units[u.kind];
      const pos = previousPosition.get(u.id);
      const unchanged = pos && Math.hypot(u.x - pos.x, u.y - pos.y) < FP / 16;
      const stuck = unchanged ? (stationaryTicks.get(u.id) || 0) + 1 : 0;
      previousPosition.set(u.id, { x: u.x, y: u.y });
      stationaryTicks.set(u.id, stuck);
      const target = commonTarget || visibleTarget(u, o.contacts);
      lastUnits = live;
      const oi = chooseObjective(o.objectives, u);
      const ob = objectives[oi] || objectives[0];
      const route = routePoint(u, fields[oi] || fields[0], ob);
      const order = moveOrder(u, route, target, o, spec);
      // Do not sacrifice capture tempo to shoot a remote contact.
      // Only settle to fire after entering the assigned objective's radius.
      const capture = (rules.objectives && rules.objectives.radius) || 4*FP;
      if (dist(u.x,u.y,ob.x,ob.y) > capture && order.throttle === 0) {
        const advance = moveOrder(u, route, null, o, spec);
        order.throttle = advance.throttle; order.steer = advance.steer;
      }
      if (dist(u.x,u.y,ob.x,ob.y) < 2*FP) {
        order.throttle=0; order.steer=0;
      }
      if (stuck >= 12 && (stuck % 30) < 8 && o.canMove) {
        order.throttle = -FP;
        order.steer = ((u.id + stuck) & 1) ? FP : -FP;
      }
      weaponOrder(u, target, order, o.units);
      out.push(order);
    }
    return { units: out };
  },
};
