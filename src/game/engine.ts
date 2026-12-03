import * as THREE from "three";
import { World, buildChunk, makeAtlas, B, SX, SY, SZ, CH, isSolid } from "./world";
import type { EnemyDef, ModConfig } from "./mods";
import type { Settings } from "./storage";

export type Hud = {
  health: number; maxHealth: number; stamina: number; staminaMax: number;
  level: number; xp: number; xpNext: number; slot: number; fps: number;
  timeLabel: string; dead: boolean; locked: boolean; message: string; quest: string; souls: number;
};
export type TouchKey = "KeyW" | "KeyA" | "KeyS" | "KeyD" | "Space" | "ShiftLeft";
export const HOTBAR = [B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.WOOD, B.PLANKS, B.BRICK, B.GLASS, B.BONFIRE];

type Mob = { def: EnemyDef; pos: THREE.Vector3; vy: number; hp: number; mesh: THREE.Group; cd: number; hit: number };

// Feel constants
const EYE = 1.62, HALF_W = 0.3, HEIGHT = 1.8, REACH = 6, MELEE = 3.5, SPRINT = 1.6;

export class Game {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera;
  world: World; chunks = new Map<string, THREE.Mesh>(); mat: THREE.MeshLambertMaterial;
  ambient = new THREE.AmbientLight(0xffffff, 1); sun = new THREE.DirectionalLight(0xffffff, 1);
  flash = new THREE.SpotLight(0xfff2d0, 40, 28, Math.PI / 6, 0.4, 1);
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0; pitch = 0; onGround = false;
  keys = new Set<string>(); slot = 0; mobs: Mob[] = []; highlight: THREE.LineSegments;
  hp: number; stamina: number; staminaCd = 0; level = 1; xp = 0; souls = 0; kills = 0; questGoal = 5; questsDone = 0;
  bonusHp = 0; bonusDmg = 0; time: number; dead = false; spawn = new THREE.Vector3(); message = ""; msgT = 0;
  raf = 0; last = performance.now(); fpsAcc = 0; fpsN = 0; fps = 0; hudT = 0; audio: AudioContext | null = null; beatT = 0;
  attackCd = 0;
  touchControls = false; touchActive = false;

  constructor(private el: HTMLElement, public cfg: ModConfig, public settings: Settings, private onHud: (h: Hud) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(settings.fov, el.clientWidth / el.clientHeight, 0.05, 400);
    this.camera.rotation.order = "YXZ";
    this.scene.fog = new THREE.Fog(cfg.fogColor, 1, cfg.fogDistance * settings.renderDistance);
    this.mat = new THREE.MeshLambertMaterial({ map: makeAtlas(), vertexColors: true, alphaTest: 0.1, transparent: false });
    this.world = new World(Math.floor(Math.random() * 1e6));
    for (let cx = 0; cx < SX / CH; cx++) for (let cz = 0; cz < SZ / CH; cz++) this.rebuild(cx, cz);
    this.scene.add(this.ambient, this.sun, this.sun.target);
    this.flash.visible = cfg.flashlight;
    this.camera.add(this.flash); this.flash.position.set(0.2, -0.2, 0); this.flash.target.position.set(0, 0, -1);
    this.camera.add(this.flash.target); this.scene.add(this.camera);
    const hg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
    this.highlight = new THREE.LineSegments(hg, new THREE.LineBasicMaterial({ color: 0x000000 }));
    this.scene.add(this.highlight);
    const cx = SX / 2, cz = SZ / 2;
    this.spawn.set(cx + 0.5, this.world.heightAt(cx, cz) + 0.01, cz + 0.5);
    this.pos.copy(this.spawn);
    this.hp = cfg.maxHealth; this.stamina = cfg.staminaMax; this.time = cfg.startTime;
    this.bind(); this.loop();
  }

  get maxHp() { return this.cfg.maxHealth + this.bonusHp; }
  isNight() { const s = Math.sin(this.time * Math.PI * 2); return s < -0.05; }

  rebuild(cx: number, cz: number) {
    if (cx < 0 || cz < 0 || cx >= SX / CH || cz >= SZ / CH) return;
    const k = `${cx},${cz}`;
    const old = this.chunks.get(k);
    if (old) { old.geometry.dispose(); this.scene.remove(old); }
    const m = new THREE.Mesh(buildChunk(this.world, cx, cz), this.mat);
    this.chunks.set(k, m); this.scene.add(m);
  }
  setBlock(x: number, y: number, z: number, b: number) {
    this.world.set(x, y, z, b);
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
    this.rebuild(cx, cz);
    if (x % CH === 0) this.rebuild(cx - 1, cz);
    if (x % CH === CH - 1) this.rebuild(cx + 1, cz);
    if (z % CH === 0) this.rebuild(cx, cz - 1);
    if (z % CH === CH - 1) this.rebuild(cx, cz + 1);
  }

  // ---------- input
  onKey = (e: KeyboardEvent) => {
    if (e.type === "keydown") {
      this.keys.add(e.code);
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 9) this.slot = n - 1;
      if (e.code === "KeyE") this.interact();
    } else this.keys.delete(e.code);
  };
  onMouse = (e: MouseEvent) => {
    if (document.pointerLockElement !== this.renderer.domElement) return;
    this.look(e.movementX, e.movementY);
  };
  look(deltaX: number, deltaY: number) {
    const s = 0.0022 * this.settings.sensitivity;
    this.yaw -= deltaX * s;
    this.pitch -= deltaY * s * (this.settings.invertY ? -1 : 1);
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
  }
  setTouchKey(code: TouchKey, pressed: boolean) {
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
  }
  selectSlot(slot: number) {
    if (Number.isInteger(slot) && slot >= 0 && slot < HOTBAR.length) this.slot = slot;
  }
  onDown = (e: MouseEvent) => {
    if (this.dead) return;
    if (document.pointerLockElement !== this.renderer.domElement) { this.lock(); return; }
    if (e.button === 0) this.attack(); else if (e.button === 2) this.place();
  };
  onWheel = (e: WheelEvent) => { this.slot = (this.slot + (e.deltaY > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length; };
  onResize = () => {
    this.renderer.setSize(this.el.clientWidth, this.el.clientHeight);
    this.camera.aspect = this.el.clientWidth / this.el.clientHeight; this.camera.updateProjectionMatrix();
  };
  noCtx = (e: Event) => e.preventDefault();
  startTouch() {
    this.touchControls = true;
    this.touchActive = true;
    if (!this.audio) this.audio = new AudioContext();
  }
  pauseTouch() {
    this.touchActive = false;
    this.keys.clear();
  }
  lock() { this.renderer.domElement.requestPointerLock?.(); if (!this.audio) this.audio = new AudioContext(); }
  bind() {
    window.addEventListener("keydown", this.onKey); window.addEventListener("keyup", this.onKey);
    document.addEventListener("mousemove", this.onMouse); this.renderer.domElement.addEventListener("mousedown", this.onDown);
    window.addEventListener("wheel", this.onWheel); window.addEventListener("resize", this.onResize);
    this.renderer.domElement.addEventListener("contextmenu", this.noCtx);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey); window.removeEventListener("keyup", this.onKey);
    document.removeEventListener("mousemove", this.onMouse); window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("resize", this.onResize);
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderer.dispose(); this.renderer.domElement.remove(); this.audio?.close();
  }
  applySettings(s: Settings) {
    this.settings = s; this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
    (this.scene.fog as THREE.Fog).far = this.cfg.fogDistance * s.renderDistance;
  }

  // ---------- sound (synth)
  tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.2) {
    const a = this.audio; if (!a || this.settings.volume <= 0) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq; o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.5), a.currentTime + dur);
    g.gain.value = vol * this.settings.volume; g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  }
  say(m: string) { this.message = m; this.msgT = 3; }

  // ---------- actions
  dir() { return new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation); }
  raycast(): { hit: [number, number, number]; prev: [number, number, number]; dist: number } | null {
    const o = this.camera.position, d = this.dir();
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
    let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
    let prev: [number, number, number] = [x, y, z]; let t = 0;
    while (t < REACH) {
      if (isSolid(this.world.get(x, y, z))) return { hit: [x, y, z], prev, dist: t };
      prev = [x, y, z];
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; } else if (ty < tz) { y += sy; t = ty; ty += tdy; } else { z += sz; t = tz; tz += tdz; }
    }
    return null;
  }
  mobInSight(): { mob: Mob; dist: number } | null {
    const ray = new THREE.Ray(this.camera.position.clone(), this.dir());
    let best: { mob: Mob; dist: number } | null = null;
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (const m of this.mobs) {
      const s = m.def.size;
      box.min.set(m.pos.x - 0.4 * s, m.pos.y, m.pos.z - 0.4 * s); box.max.set(m.pos.x + 0.4 * s, m.pos.y + 1.9 * s, m.pos.z + 0.4 * s);
      if (ray.intersectBox(box, p)) { const d = p.distanceTo(ray.origin); if (d < MELEE * Math.max(1, s * 0.7) && (!best || d < best.dist)) best = { mob: m, dist: d }; }
    }
    return best;
  }
  useStamina(c: number) {
    if (!this.cfg.stamina) return true;
    if (this.stamina < c) { this.say("Pas assez d'endurance"); return false; }
    this.stamina -= c; this.staminaCd = 1; return true;
  }
  attack() {
    if (this.attackCd > 0) return;
    const m = this.mobInSight(); const r = this.raycast();
    if (m && (!r || m.dist < r.dist)) {
      if (!this.useStamina(this.cfg.attackStaminaCost)) return;
      this.attackCd = 0.4;
      m.mob.hp -= this.cfg.attackDamage + this.bonusDmg; m.mob.hit = 0.2;
      const kb = this.dir().setY(0).normalize().multiplyScalar(0.6); m.mob.pos.add(kb);
      this.tone(220, 0.12, "sawtooth");
      if (m.mob.hp <= 0) this.kill(m.mob);
      return;
    }
    if (r) {
      const [x, y, z] = r.hit; if (y <= 0) return;
      this.attackCd = 0.15; this.setBlock(x, y, z, B.AIR); this.tone(120, 0.08, "triangle", 0.15);
    }
  }
  place() {
    const r = this.raycast(); if (!r) return;
    const [x, y, z] = r.prev; const b = HOTBAR[this.slot] ?? B.DIRT;
    if (b === B.BONFIRE && !this.cfg.bonfires) { this.say("Les feux de camp nécessitent le mod Âmes Cendrées"); return; }
    if (x + 1 > this.pos.x - HALF_W && x < this.pos.x + HALF_W && z + 1 > this.pos.z - HALF_W && z < this.pos.z + HALF_W && y + 1 > this.pos.y && y < this.pos.y + HEIGHT) return;
    this.setBlock(x, y, z, b); this.tone(180, 0.06, "triangle", 0.12);
  }
  interact() {
    if (!this.cfg.bonfires) return;
    const p = this.pos;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++)
      if (this.world.get(Math.floor(p.x) + dx, Math.floor(p.y) + dy, Math.floor(p.z) + dz) === B.BONFIRE) {
        this.hp = this.maxHp; this.stamina = this.cfg.staminaMax; this.spawn.copy(p);
        for (const m of this.mobs) this.scene.remove(m.mesh); this.mobs = [];
        this.say("Feu de camp allumé — vous vous reposez"); this.tone(330, 0.6, "sine", 0.2); return;
      }
  }
  kill(m: Mob) {
    this.scene.remove(m.mesh); this.mobs = this.mobs.filter((x) => x !== m);
    this.kills++; this.tone(90, 0.3, "sawtooth");
    if (this.cfg.bonfires) { this.souls += m.def.xp; this.say(`+${m.def.xp} âmes`); }
    if (this.cfg.rpg) {
      this.xp += m.def.xp; this.say(`${m.def.name} vaincu · +${m.def.xp} XP`);
      while (this.xp >= this.xpNext()) { this.xp -= this.xpNext(); this.level++; this.bonusHp += 5; this.bonusDmg += 2; this.hp = this.maxHp; this.say(`Niveau ${this.level} ! Vie +5, Force +2`); this.tone(660, 0.5, "sine", 0.25); }
      if (this.kills >= this.questGoal) { this.questsDone++; this.xp += 50; this.kills = 0; this.questGoal += 3; this.say("Quête accomplie ! +50 XP"); }
    }
  }
  xpNext() { return 100 * this.level; }
  damage(n: number) {
    if (this.dead) return;
    this.hp -= n; this.tone(80, 0.2, "square", 0.3);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.touchActive = false; this.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); this.tone(50, 1.2, "sawtooth", 0.3); }
  }
  respawn() {
    this.dead = false; this.hp = this.maxHp; this.stamina = this.cfg.staminaMax; this.pos.copy(this.spawn); this.vel.set(0, 0, 0);
    if (this.cfg.bonfires) this.souls = 0;
    if (this.cfg.rpg) this.xp = Math.floor(this.xp / 2);
    for (const m of this.mobs) this.scene.remove(m.mesh); this.mobs = [];
    if (this.touchControls) this.touchActive = true;
    else this.lock();
  }

  // ---------- mobs
  makeMob(def: EnemyDef): Mob {
    const g = new THREE.Group(); const s = def.size;
    const mat = new THREE.MeshLambertMaterial({ color: def.color });
    const dark = new THREE.MeshLambertMaterial({ color: new THREE.Color(def.color).multiplyScalar(0.6) });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 0.8 * s, 0.35 * s), mat); body.position.y = 1.1 * s;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.5 * s, 0.5 * s), mat); head.position.y = 1.75 * s;
    const eyeM = new THREE.MeshBasicMaterial({ color: def.behavior === "stalker" ? 0x000000 : 0xff2a1a });
    for (const ex of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.08 * s, 0.02), eyeM); e.position.set(ex * s, 1.8 * s, -0.26 * s); g.add(e); }
    const lg = new THREE.BoxGeometry(0.25 * s, 0.7 * s, 0.25 * s);
    for (const lx of [-0.15, 0.15]) { const l = new THREE.Mesh(lg, dark); l.position.set(lx * s, 0.35 * s, 0); l.name = "leg"; g.add(l); }
    for (const ax of [-0.42, 0.42]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.7 * s, 0.2 * s), dark); a.position.set(ax * s, 1.15 * s, -0.1 * s); g.add(a); }
    g.add(body, head);
    const ang = Math.random() * Math.PI * 2, d = 18 + Math.random() * 20;
    const x = Math.max(1, Math.min(SX - 2, Math.floor(this.pos.x + Math.cos(ang) * d)));
    const z = Math.max(1, Math.min(SZ - 2, Math.floor(this.pos.z + Math.sin(ang) * d)));
    const p = new THREE.Vector3(x + 0.5, this.world.heightAt(x, z), z + 0.5);
    g.position.copy(p); this.scene.add(g);
    return { def, pos: p, vy: 0, hp: def.health, mesh: g, cd: 0, hit: 0 };
  }
  updateMobs(dt: number) {
    const night = this.isNight();
    for (const def of this.cfg.enemies) {
      const want = def.nightOnly && !night ? 0 : def.count;
      const have = this.mobs.filter((m) => m.def === def);
      if (have.length < want && Math.random() < dt * 0.5) this.mobs.push(this.makeMob(def));
      if (have.length > want) for (const m of have) { this.scene.remove(m.mesh); this.mobs = this.mobs.filter((x) => x !== m); }
    }
    const look = this.dir(); let nearStalker = Infinity;
    for (const m of this.mobs) {
      const to = this.pos.clone().sub(m.pos); const dist = to.length(); to.y = 0; to.normalize();
      let moving = dist < 40;
      if (m.def.behavior === "stalker") {
        nearStalker = Math.min(nearStalker, dist);
        const v = m.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).sub(this.camera.position).normalize();
        const seen = v.dot(look) > Math.cos(THREE.MathUtils.degToRad(this.camera.fov * 0.75)) && dist < this.cfg.fogDistance * 1.2;
        if (seen) moving = false;
      }
      if (moving && dist > 1.1) {
        const step = to.multiplyScalar(m.def.speed * dt);
        const nx = m.pos.x + step.x, nz = m.pos.z + step.z;
        const fy = Math.floor(m.pos.y + 0.1);
        const blocked = (x: number, z: number) => isSolid(this.world.get(Math.floor(x), fy, Math.floor(z))) || isSolid(this.world.get(Math.floor(x), fy + 1, Math.floor(z)));
        if (!blocked(nx, nz)) { m.pos.x = nx; m.pos.z = nz; }
        else if (this.onGroundAt(m.pos) && !isSolid(this.world.get(Math.floor(nx), fy + 2, Math.floor(nz)))) m.vy = 7;
        m.mesh.rotation.y = Math.atan2(-to.x, -to.z);
      }
      m.vy -= this.cfg.gravity * dt; m.pos.y += m.vy * dt;
      const ground = Math.floor(m.pos.y);
      if (isSolid(this.world.get(Math.floor(m.pos.x), ground, Math.floor(m.pos.z)))) { m.pos.y = ground + 1; m.vy = 0; }
      if (m.pos.y < -10) m.pos.set(m.pos.x, this.world.heightAt(Math.floor(m.pos.x), Math.floor(m.pos.z)), m.pos.z);
      m.mesh.position.copy(m.pos);
      const sw = moving ? Math.sin(performance.now() / 120) * 0.5 : 0; let i = 0;
      m.mesh.children.forEach((c) => { if (c.name === "leg") c.rotation.x = (i++ % 2 ? 1 : -1) * sw; });
      m.hit = Math.max(0, m.hit - dt); m.mesh.scale.setScalar(m.hit > 0 ? 1.08 : 1);
      m.cd -= dt;
      if (dist < 1.6 * Math.max(1, m.def.size * 0.8) && m.cd <= 0 && Math.abs(this.pos.y - m.pos.y) < 2.5) { m.cd = 1.1; this.damage(m.def.damage); }
    }
    if (this.cfg.heartbeat && nearStalker < 30) {
      this.beatT -= dt;
      if (this.beatT <= 0) { this.beatT = 0.3 + (nearStalker / 30) * 1.2; this.tone(55, 0.15, "sine", 0.5); }
    }
  }
  onGroundAt(p: THREE.Vector3) { return isSolid(this.world.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z))); }

  // ---------- physics
  collides(p: THREE.Vector3) {
    for (let x = Math.floor(p.x - HALF_W); x <= Math.floor(p.x + HALF_W); x++)
      for (let y = Math.floor(p.y); y <= Math.floor(p.y + HEIGHT - 0.01); y++)
        for (let z = Math.floor(p.z - HALF_W); z <= Math.floor(p.z + HALF_W); z++)
          if (isSolid(this.world.get(x, y, z))) return true;
    return false;
  }
  move(dt: number) {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const w = new THREE.Vector3();
    if (this.keys.has("KeyW") || this.keys.has("KeyZ")) w.add(f);
    if (this.keys.has("KeyS")) w.sub(f);
    if (this.keys.has("KeyD")) w.add(r);
    if (this.keys.has("KeyA") || this.keys.has("KeyQ")) w.sub(r);
    let speed = this.cfg.walkSpeed;
    const sprint = this.keys.has("ShiftLeft") && w.lengthSq() > 0;
    if (sprint) {
      if (!this.cfg.stamina) speed *= SPRINT;
      else if (this.stamina > 1) { speed *= SPRINT; this.stamina -= this.cfg.sprintStaminaCost * dt; this.staminaCd = 0.6; }
    }
    if (w.lengthSq() > 0) w.normalize().multiplyScalar(speed);
    this.vel.x = w.x; this.vel.z = w.z;
    if (this.keys.has("Space") && this.onGround) { this.vel.y = this.cfg.jumpPower; this.onGround = false; }
    this.vel.y -= this.cfg.gravity * dt; this.vel.y = Math.max(this.vel.y, -50);
    const fallV = this.vel.y;
    for (const ax of ["x", "y", "z"] as const) {
      const old = this.pos[ax]; this.pos[ax] += this.vel[ax] * dt;
      if (this.collides(this.pos)) {
        this.pos[ax] = old;
        if (ax === "y") { if (this.vel.y < 0) { this.onGround = true; if (fallV < -16) this.damage(Math.floor((-fallV - 14) / 2)); } this.vel.y = 0; }
      } else if (ax === "y") this.onGround = false;
    }
    this.pos.x = Math.max(0.4, Math.min(SX - 0.4, this.pos.x)); this.pos.z = Math.max(0.4, Math.min(SZ - 0.4, this.pos.z));
    if (this.pos.y < -20) { this.damage(999); }
    if (this.pos.y > SY + 20) this.pos.y = SY + 20;
  }

  // ---------- loop
  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(); const dt = Math.min((now - this.last) / 1000, 0.05); this.last = now;
    this.fpsAcc += dt; this.fpsN++; if (this.fpsAcc > 0.5) { this.fps = Math.round(this.fpsN / this.fpsAcc); this.fpsAcc = 0; this.fpsN = 0; }
    if (!this.dead) {
      this.move(dt); this.updateMobs(dt);
      this.time = (this.time + dt / this.cfg.dayLengthSeconds) % 1;
      this.hp = Math.min(this.maxHp, this.hp + this.cfg.regen * dt);
      this.staminaCd -= dt; if (this.staminaCd <= 0) this.stamina = Math.min(this.cfg.staminaMax, this.stamina + 30 * dt);
      this.attackCd -= dt; this.msgT -= dt; if (this.msgT <= 0) this.message = "";
    }
    this.camera.position.set(this.pos.x, this.pos.y + EYE, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    // day / night
    const s = Math.sin(this.time * Math.PI * 2); const day = THREE.MathUtils.clamp(s * 2 + 0.5, 0, 1);
    const sky = new THREE.Color(this.cfg.nightSkyColor).lerp(new THREE.Color(this.cfg.skyColor), day);
    this.scene.background = sky;
    (this.scene.fog as THREE.Fog).color.copy(new THREE.Color(this.cfg.nightSkyColor).lerp(new THREE.Color(this.cfg.fogColor), day));
    const br = this.cfg.brightness;
    this.ambient.intensity = (0.25 + 0.75 * day) * br * 1.6;
    this.sun.intensity = day * br * 1.4;
    this.sun.position.set(this.pos.x + Math.cos(this.time * Math.PI * 2) * 50, this.pos.y + s * 80, this.pos.z + 20);
    this.sun.target.position.copy(this.pos);
    const r = this.raycast();
    this.highlight.visible = !!r; if (r) this.highlight.position.set(r.hit[0] + 0.5, r.hit[1] + 0.5, r.hit[2] + 0.5);
    this.renderer.render(this.scene, this.camera);
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      const hours = Math.floor(((this.time + 0.25) % 1) * 24), mins = Math.floor((((this.time + 0.25) % 1) * 1440) % 60);
      this.onHud({
        health: this.hp, maxHealth: this.maxHp, stamina: this.stamina, staminaMax: this.cfg.staminaMax,
        level: this.level, xp: this.xp, xpNext: this.xpNext(), slot: this.slot, fps: this.fps,
        timeLabel: `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`, dead: this.dead,
        locked: this.touchActive || document.pointerLockElement === this.renderer.domElement, message: this.message,
        quest: this.cfg.rpg ? `Quête : vaincre ${this.questGoal} ennemis (${this.kills}/${this.questGoal})` : "", souls: this.souls,
      });
      this.el.dataset["sceneReady"] = "1";
    }
  };
}
