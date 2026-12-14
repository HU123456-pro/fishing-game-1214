// Screenshot scenes behind ?shot=cover|wait|caught|shop. Each stages the
// real world into a moment a player reaches — a mid-fight reel with the log
// and shop full, a patient wait, the catch card, and the day-end tally —
// then freezes it, so the same seed always renders the same frame.

import { SPECIES } from './species.js';
import { PHASE } from './world.js';

function seedLog(world) {
  const picks = [
    [1, 0.9], [3, 1.8], [0, 0.4], [6, 2.2], [2, 0.7], [5, 2.9],
  ];
  world.catches = picks.map(([index, kg], i) => {
    const species = SPECIES[index];
    return {
      species, kg, sold: i < 2, day: world.day,
      value: Math.max(2, Math.round(kg * species.pricePerKg * (1 + species.rarity * 0.18))),
    };
  });
  world.coins = 132;
  world.quota = 850; // a later day, so the staged log fits the quota bar
  world.day = 6;
  world.escaped = 1;
  world.levels = { rod: 1, lure: 1, line: 0 };
}

export function stageShot(name, world) {
  world.dayTime = 52; // golden morning light
  for (let i = 0; i < 240; i += 1) world.step(1 / 60, {});
  world.events.length = 0;

  if (name === 'wait') {
    seedLog(world);
    world.phase = PHASE.WAIT;
    world.bobber = { x: 742, y: 428, vx: 0, vy: 0, dip: 0.55 };
    world.say('Waiting… watch the bobber', 99);
    world.addRipple(742, 44);
    world.ripples[0].radius = 24;
    return;
  }
  if (name === 'caught') {
    seedLog(world);
    const species = SPECIES[6]; // Lantern Koi
    const caught = { species, kg: 2.6, value: 298, sold: false, day: world.day };
    world.catches.push(caught);
    world.caughtCard = caught;
    world.phase = PHASE.CAUGHT;
    world.say('Caught a Lantern Koi!', 99);
    return;
  }
  if (name === 'shop') {
    seedLog(world);
    world.dayTime = 226; // dusk
    world.phase = PHASE.DAY_END;
    world.messageTimer = 0;
    return;
  }
  // cover: the fight — fish leaping on the line, tension high, log + shop full
  seedLog(world);
  world.phase = PHASE.REEL;
  const species = SPECIES[9]; // Emberwyrm
  world.hooked = { species, kg: 4.4, value: 1788 };
  world.tension = 0.68;
  world.reelDistance = 0.46;
  world.fishRun = 0.92;
  world.bobber = { x: 612, y: 412, vx: 0, vy: 0, dip: 0 };
  world.say('Hooked! Hold to reel — ease off when tension runs red', 99);
  world.addSplash(612, 26);
  world.addRipple(612, 52);
}
