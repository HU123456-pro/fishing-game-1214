// Emberlake Angler world simulation: the cast-wait-bite-reel state machine,
// the fish that swim under the surface, the day clock, the catch log and the
// shop. Pure logic with no DOM, so screenshot scenes can stage it directly.

import { SPECIES, UPGRADES, makeRng, pickSpecies, rollCatch, upgradeCost } from './species.js';

export const VIEW = { width: 1280, height: 720, lakeRight: 916, surfaceY: 428, dockY: 486 };
export const PHASE = {
  AIM: 'aim', CHARGE: 'charge', CAST: 'cast', WAIT: 'wait',
  BITE: 'bite', REEL: 'reel', CAUGHT: 'caught', DAY_END: 'day-end',
};

const DAY_SECONDS = 240;
const HOOK_WINDOW = 0.85;

export class FishingWorld {
  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.resetDay(1, 0);
    this.coins = 0;
    this.levels = { rod: 0, lure: 0, line: 0 };
    this.bestCatch = null;
    this.message = 'Hold SPACE or mouse to charge your cast';
    this.messageTimer = 0;
    this.events = [];
  }

  resetDay(day, keepCoins) {
    this.day = day;
    this.quota = 140 + (day - 1) * 110;
    this.dayTime = 0;
    this.phase = PHASE.AIM;
    this.aimX = 620;
    this.power = 0;
    this.powerDir = 1;
    this.bobber = { x: 268, y: 330, vx: 0, vy: 0, dip: 0 };
    this.waitTimer = 0;
    this.nibbleTimer = 0;
    this.biteTimer = 0;
    this.hooked = null;
    this.tension = 0;
    this.reelDistance = 0;
    this.fishRun = 0;
    this.fishRunTimer = 0;
    this.caughtCard = null;
    this.caughtTimer = 0;
    this.catches = [];
    this.soldValue = 0;
    this.escaped = 0;
    this.time = 0;
    this.ripples = [];
    this.splashes = [];
    this.swimmers = [];
    for (let i = 0; i < 9; i += 1) this.swimmers.push(this.makeSwimmer());
    if (!keepCoins) this.coins = 0;
  }

  makeSwimmer() {
    const species = SPECIES[Math.floor(this.rng() * 6)];
    return {
      species,
      x: 330 + this.rng() * 560,
      y: VIEW.surfaceY + 36 + species.depth * 190 + this.rng() * 26,
      dir: this.rng() < 0.5 ? -1 : 1,
      speed: 14 + this.rng() * 30,
      wobble: this.rng() * Math.PI * 2,
      size: 0.55 + this.rng() * 0.8,
    };
  }

  get dayPhase() { return Math.min(1, this.dayTime / DAY_SECONDS); }
  get dayValue() { return this.catches.reduce((sum, c) => sum + c.value, 0); }
  get basketValue() { return this.catches.filter((c) => !c.sold).reduce((sum, c) => sum + c.value, 0); }
  get catchCount() { return this.catches.length; }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageTimer = seconds;
  }

  emit(name) { this.events.push(name); }

  /** Player pressed cast/hook/reel (Space or mouse down). */
  pressAction() {
    if (this.phase === PHASE.AIM) {
      this.phase = PHASE.CHARGE;
      this.power = 0;
      this.powerDir = 1;
    } else if (this.phase === PHASE.WAIT) {
      this.scareFish('Too soon — you yanked the bait away');
    } else if (this.phase === PHASE.BITE) {
      this.hookFish();
    } else if (this.phase === PHASE.CAUGHT) {
      this.dismissCatch();
    } else if (this.phase === PHASE.DAY_END) {
      const met = this.dayValue + this.soldValue >= this.quota;
      this.resetDay(met ? this.day + 1 : this.day, true);
      this.say(met ? `Day ${this.day}: quota ${this.quota} coins` : 'Quota missed — fish the day again', 3.4);
    }
  }

  /** Player released the cast button. */
  releaseAction() {
    if (this.phase !== PHASE.CHARGE) return;
    const targetX = 360 + this.power * 520;
    this.aimX = targetX;
    this.phase = PHASE.CAST;
    this.bobber = { x: 268, y: 322, vx: (targetX - 268) / 0.95, vy: -330, dip: 0 };
    this.emit('cast');
  }

  scareFish(reason) {
    this.phase = PHASE.AIM;
    this.escaped += 1;
    this.say(reason);
    this.emit('escape');
    this.addRipple(this.bobber.x, 26);
  }

  hookFish() {
    const castDepth = Math.max(0, Math.min(1, (this.bobber.x - 360) / 520));
    const species = pickSpecies(this.rng, castDepth, this.levels.lure, this.dayPhase);
    this.hooked = rollCatch(this.rng, species);
    this.phase = PHASE.REEL;
    this.tension = 0.32;
    this.reelDistance = 1;
    this.fishRun = 0;
    this.fishRunTimer = 0.4;
    this.say(`Hooked! Hold to reel — ease off when tension runs red`);
    this.emit('hook');
    this.addSplash(this.bobber.x, 22);
  }

  landFish() {
    const caught = { ...this.hooked, sold: false, day: this.day };
    this.catches.push(caught);
    if (!this.bestCatch || caught.value > this.bestCatch.value) this.bestCatch = caught;
    this.caughtCard = caught;
    this.caughtTimer = 0;
    this.phase = PHASE.CAUGHT;
    this.hooked = null;
    this.say(`Caught a ${caught.species.name}!`);
    this.emit('caught');
    this.addSplash(300, 30);
  }

  dismissCatch() {
    this.caughtCard = null;
    this.phase = PHASE.AIM;
    this.say('Hold SPACE or mouse to charge your cast');
  }

  sellBasket() {
    const value = this.basketValue;
    if (value <= 0) { this.say('Basket is empty — catch something first'); return; }
    for (const caught of this.catches) caught.sold = true;
    this.coins += value;
    this.soldValue += value;
    this.say(`Sold the basket for ${value} coins`);
    this.emit('coins');
  }

  buyUpgrade(index) {
    const upgrade = UPGRADES[index];
    if (!upgrade) return;
    const level = this.levels[upgrade.id];
    if (level >= 3) { this.say(`${upgrade.name} is already top quality`); return; }
    const cost = upgradeCost(upgrade, level);
    if (this.coins < cost) { this.say(`Need ${cost} coins for ${upgrade.name} — press S to sell`); return; }
    this.coins -= cost;
    this.levels[upgrade.id] += 1;
    this.say(`${upgrade.name} upgraded to level ${level + 1}`);
    this.emit('coins');
  }

  addRipple(x, radius) {
    this.ripples.push({ x, y: VIEW.surfaceY + 4, radius: 4, max: radius, alpha: 0.8 });
  }

  addSplash(x, count) {
    for (let i = 0; i < count; i += 1) {
      this.splashes.push({
        x: x + (this.rng() - 0.5) * 36, y: VIEW.surfaceY,
        vx: (this.rng() - 0.5) * 130, vy: -60 - this.rng() * 170, life: 0.55 + this.rng() * 0.4,
      });
    }
  }

  /** Advance the world. input: { holding, lean } — lean is -1/0/1 rod lean. */
  step(dt, input = {}) {
    this.time += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.updateSwimmers(dt);
    this.updateEffects(dt);
    if (this.phase !== PHASE.DAY_END) {
      this.dayTime += dt;
      if (this.dayTime >= DAY_SECONDS && this.phase !== PHASE.REEL && this.phase !== PHASE.CAUGHT) {
        this.phase = PHASE.DAY_END;
        this.emit('day-end');
      }
    }

    if (this.phase === PHASE.CHARGE) {
      this.power += this.powerDir * dt * 0.85;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
      this.aimX = 360 + this.power * 520;
    } else if (this.phase === PHASE.CAST) {
      const bobber = this.bobber;
      bobber.vy += 720 * dt;
      bobber.x += bobber.vx * dt;
      bobber.y += bobber.vy * dt;
      if (bobber.y >= VIEW.surfaceY && bobber.vy > 0) {
        bobber.y = VIEW.surfaceY;
        this.phase = PHASE.WAIT;
        this.waitTimer = 1.6 + this.rng() * 3.4 - this.levels.lure * 0.35;
        this.nibbleTimer = 0.8 + this.rng();
        this.say('Waiting… watch the bobber');
        this.emit('plop');
        this.addRipple(bobber.x, 44);
        this.addSplash(bobber.x, 10);
      }
    } else if (this.phase === PHASE.WAIT) {
      this.bobber.dip = Math.max(0, this.bobber.dip - dt * 3);
      this.nibbleTimer -= dt;
      if (this.nibbleTimer <= 0) {
        this.bobber.dip = 0.55;
        this.nibbleTimer = 0.7 + this.rng() * 1.4;
        this.addRipple(this.bobber.x, 30);
        this.emit('nibble');
      }
      this.waitTimer -= dt;
      if (this.waitTimer <= 0) {
        this.phase = PHASE.BITE;
        this.biteTimer = HOOK_WINDOW;
        this.bobber.dip = 1;
        this.say('BITE! Press SPACE / click NOW');
        this.emit('bite');
        this.addSplash(this.bobber.x, 14);
      }
    } else if (this.phase === PHASE.BITE) {
      this.biteTimer -= dt;
      if (this.biteTimer <= 0) this.scareFish('It spat the hook — too slow');
    } else if (this.phase === PHASE.REEL) {
      this.updateReel(dt, input);
    } else if (this.phase === PHASE.CAUGHT) {
      this.caughtTimer += dt;
      if (this.caughtTimer > 4.5) this.dismissCatch();
    }
  }

  updateReel(dt, input) {
    const fight = this.hooked.species.fight;
    this.fishRunTimer -= dt;
    if (this.fishRunTimer <= 0) {
      this.fishRunTimer = 0.7 + this.rng() * 1.1;
      this.fishRun = (this.rng() - 0.5) * 2 * fight;
      if (Math.abs(this.fishRun) > 0.75) this.emit('run');
    }
    const leanHelp = input.lean ? -Math.sign(this.fishRun) * input.lean * 0.35 : 0;
    const forgiveness = 1 + this.levels.line * 0.22;
    if (input.holding) {
      this.tension += dt * (0.34 + Math.abs(this.fishRun) * 0.42 + leanHelp) / forgiveness;
      this.reelDistance -= dt * 0.16 * (1 + this.levels.rod * 0.25) * (1.25 - fight * 0.35);
    } else {
      this.tension -= dt * 0.55 * forgiveness;
      this.reelDistance += dt * 0.045 * fight;
    }
    this.tension = Math.max(0, Math.min(1.15, this.tension));
    this.reelDistance = Math.max(0, Math.min(1.12, this.reelDistance));
    const fishX = 300 + this.reelDistance * (this.bobber.x - 300);
    this.bobber.x = fishX;
    this.bobber.y = VIEW.surfaceY + Math.sin(this.time * 9) * 5 - Math.abs(this.fishRun) * 16;
    if (this.rng() < dt * 7) this.addSplash(fishX, 5);
    if (this.tension >= 1) {
      this.hooked = null;
      this.scareFish('SNAP! The line broke — ease off in the red');
    } else if (this.reelDistance >= 1.1) {
      this.hooked = null;
      this.scareFish('Slack line — the fish shook free');
    } else if (this.reelDistance <= 0.02) {
      this.landFish();
    }
  }

  updateSwimmers(dt) {
    for (const fish of this.swimmers) {
      fish.wobble += dt * 3;
      const curious = this.phase === PHASE.WAIT || this.phase === PHASE.BITE;
      if (curious && Math.abs(fish.x - this.bobber.x) < 190) {
        fish.dir = fish.x < this.bobber.x ? 1 : -1;
        fish.x += fish.dir * dt * 34;
        fish.y += ((VIEW.surfaceY + 30) - fish.y) * dt * 0.7;
      } else {
        fish.x += fish.dir * fish.speed * dt;
        fish.y += Math.sin(fish.wobble) * dt * 7;
        const homeY = VIEW.surfaceY + 36 + fish.species.depth * 190;
        fish.y += (homeY - fish.y) * dt * 0.25;
      }
      if (fish.x < 330) fish.dir = 1;
      if (fish.x > 900) fish.dir = -1;
    }
  }

  updateEffects(dt) {
    for (const ripple of this.ripples) {
      ripple.radius += dt * 46;
      ripple.alpha = Math.max(0, 0.8 * (1 - ripple.radius / ripple.max));
    }
    this.ripples = this.ripples.filter((r) => r.radius < r.max);
    for (const drop of this.splashes) {
      drop.vy += 620 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.life -= dt;
    }
    this.splashes = this.splashes.filter((d) => d.life > 0 && d.y < VIEW.surfaceY + 26);
  }
}
