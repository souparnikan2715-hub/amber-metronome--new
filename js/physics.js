// Lightweight, deterministic 2D rigid-body physics engine for Canvas2D

export class PhysicsWorld {
  constructor(width = 960, height = 600) {
    this.width = width;
    this.height = height;
    this.gravity = 760; // px/s^2
    this.airDrag = 0.999;
    this.subSteps = 4;
    this.tempoMultiplier = 1.0;

    this.balls = [];
    this.segments = [];
    this.bumpers = [];
    this.pendulums = [];
    this.levers = [];
    this.resinEmitters = [];
    this.resinDroplets = [];
    this.goal = null;

    this.onCollision = null;
    this.onGoalReached = null;
    this.onPendulumTick = null;
    this.onPlatformTick = null;
    this.onRhythmSync = null;
    this.onResinHarden = null;
    this.onResinWaterHit = null;
    this.resonancePairs = [];
    this._lastSyncTime = -1;
    this.time = 0;
  }

  clear() {
    this.balls = [];
    this.segments = [];
    this.bumpers = [];
    this.pendulums = [];
    this.levers = [];
    this.resinEmitters = [];
    this.resinDroplets = [];
    this.goal = null;
  }

  addBall(opts) {
    const ball = {
      x: opts.x,
      y: opts.y,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      radius: opts.radius || 14,
      restitution: opts.restitution ?? 0.78,
      friction: opts.friction ?? 0.992,
      active: true,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  addSegment(opts) {
    const seg = {
      x1: opts.x1,
      y1: opts.y1,
      x2: opts.x2,
      y2: opts.y2,
      baseX1: opts.x1,
      baseY1: opts.y1,
      baseX2: opts.x2,
      baseY2: opts.y2,
      thickness: opts.thickness || 8,
      restitution: opts.restitution ?? 0.82,
      // Optional metronome oscillation
      oscillate: opts.oscillate || null, // { type: 'pendulum'|'slide', pivotX, pivotY, length, amp, speed, phase }
      // Optional link to a 2-node pendulum's position & timing
      pendulumLink: opts.pendulumLink || null, // { pendulumIndex, ampX, ampY }
      rhythmPulse: 0,
      _prevWave: 0,
    };
    this.segments.push(seg);
    return seg;
  }

  addBumper(opts) {
    const bumper = {
      x: opts.x,
      y: opts.y,
      radius: opts.radius || 24,
      restitution: opts.restitution ?? 1.15,
      pulse: 0,
    };
    this.bumpers.push(bumper);
    return bumper;
  }

  addLever(opts) {
    const lever = {
      x: opts.x,
      y: opts.y,
      active: false,
      submerged: false,
      targetSegmentIndex: opts.targetSegmentIndex ?? 0,
    };
    this.levers.push(lever);
    return lever;
  }

  addResinEmitter(opts) {
    const emitter = {
      x: opts.x,
      y: opts.y ?? 14,
      interval: opts.interval || 4.5,
      speed: opts.speed || 120,
      timer: opts.phase || 1.5,
      warning: 0,
    };
    this.resinEmitters.push(emitter);
    return emitter;
  }

  addPendulum(opts) {
    const p = {
      // Node 1: top anchor
      x1: opts.x,
      y1: opts.y,
      // Node 2: mid-joint
      arm1Len: opts.arm1Len || 70,
      arm2Len: opts.arm2Len || 170,
      angle: opts.angle ?? 0.55,
      angVel: opts.angVel ?? 0,
      damping: opts.damping ?? 0.002,
      // Movable amber weight ratio along arm2 (0.25 .. 0.95)
      weightRatio: opts.weightRatio ?? 0.65,
      targetWeightRatio: opts.weightRatio ?? 0.65,
      weightRadius: opts.weightRadius || 20,
      restitution: opts.restitution ?? 0.92,
      nodes: opts.nodes || 2, // 2 or 3 connection nodes
      tone: opts.tone || 'brass', // 'brass' | 'copper' | 'crystal'
      tickPulse: 0,
      // Computed world positions
      x2: opts.x,
      y2: opts.y + (opts.arm1Len || 70),
      tipX: opts.x,
      tipY: opts.y + (opts.arm1Len || 70) + (opts.arm2Len || 170),
      wx: opts.x,
      wy: opts.y + (opts.arm1Len || 70) + (opts.arm2Len || 170) * (opts.weightRatio ?? 0.65),
    };
    this._syncPendulumCoords(p);
    this.pendulums.push(p);
    return p;
  }

  _syncPendulumCoords(p) {
    const sinA = Math.sin(p.angle);
    const cosA = Math.cos(p.angle);
    p.x2 = p.x1 + sinA * p.arm1Len;
    p.y2 = p.y1 + cosA * p.arm1Len;
    const totalLen = p.arm1Len + p.arm2Len;
    p.tipX = p.x1 + sinA * totalLen;
    p.tipY = p.y1 + cosA * totalLen;
    const weightDist = p.arm1Len + p.arm2Len * p.weightRatio;
    p.wx = p.x1 + sinA * weightDist;
    p.wy = p.y1 + cosA * weightDist;
  }

  setGoal(opts) {
    this.goal = {
      x: opts.x,
      y: opts.y,
      radius: opts.radius || 28,
      pulse: 0,
    };
  }

  step(dt, waterLevel = 9999) {
    const clampedDt = Math.min(dt, 0.033);
    const subDt = clampedDt / this.subSteps;

    for (let s = 0; s < this.subSteps; s++) {
      this.time += subDt * this.tempoMultiplier;
      this._updateOscillators(this.time, waterLevel);
      this._updatePendulums(subDt * this.tempoMultiplier, waterLevel);
      this._updateResin(subDt, waterLevel);
      this._integrateBalls(subDt);
      this._resolveCollisions();
    }
    this._detectRhythmSync();

    // Decay visual pulses
    for (const b of this.bumpers) {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - clampedDt * 4);
    }
    for (const p of this.pendulums) {
      if (p.tickPulse > 0) p.tickPulse = Math.max(0, p.tickPulse - clampedDt * 3.5);
    }
    for (const seg of this.segments) {
      if (seg.rhythmPulse > 0) seg.rhythmPulse = Math.max(0, seg.rhythmPulse - clampedDt * 4);
    }
    if (this.goal) {
      this.goal.pulse = (this.goal.pulse + clampedDt * 2.5) % (Math.PI * 2);
    }
  }

  _updateResin(dt, waterLevel = 9999) {
    for (const em of this.resinEmitters) {
      em.timer -= dt;
      em.warning = em.timer < 1.0 ? 1.0 - em.timer : 0;
      if (em.timer <= 0) {
        em.timer = em.interval;
        em.warning = 0;
        this.resinDroplets.push({ x: em.x, y: em.y + 8, vy: em.speed, radius: 9 });
      }
    }

    for (let i = this.resinDroplets.length - 1; i >= 0; i--) {
      const d = this.resinDroplets[i];
      d.vy += this.gravity * 0.55 * dt;
      d.y += d.vy * dt;

      let hit = d.y >= this.height - 25;
      const hitWater = d.y >= waterLevel;
      if (hitWater) hit = true;
      if (!hit) {
        for (const seg of this.segments) {
          const minX = Math.min(seg.x1, seg.x2) - d.radius;
          const maxX = Math.max(seg.x1, seg.x2) + d.radius;
          if (d.x >= minX && d.x <= maxX) {
            const t = (d.x - seg.x1) / ((seg.x2 - seg.x1) || 1);
            const sy = seg.y1 + Math.max(0, Math.min(1, t)) * (seg.y2 - seg.y1);
            if (Math.abs(d.y - sy) <= d.radius + seg.thickness * 0.5) {
              hit = true;
              break;
            }
          }
        }
      }

      if (hit) {
        this.resinDroplets.splice(i, 1);
        if (this.bumpers.length < 18) {
          this.addBumper({ x: d.x, y: d.y, radius: 13, restitution: 0.78 });
        }
        if (hitWater && this.onResinWaterHit) this.onResinWaterHit(d.x, waterLevel);
        else if (this.onResinHarden) this.onResinHarden(d.x, d.y);
      }
    }
  }

  _updatePendulums(dt, waterLevel = 9999) {
    for (const p of this.pendulums) {
      // Smoothly interpolate weightRatio toward targetWeightRatio
      const diff = p.targetWeightRatio - p.weightRatio;
      if (Math.abs(diff) > 0.0005) {
        p.weightRatio += diff * Math.min(1, dt * 14);
      } else {
        p.weightRatio = p.targetWeightRatio;
      }

      const underwater = p.wy >= waterLevel;
      p.underwater = underwater;
      const prevAngle = p.angle;
      const effLen = Math.max(80, p.arm1Len + p.arm2Len * p.weightRatio);
      const drag = underwater ? p.damping * 8 + 0.35 : p.damping;
      const angAcc = -(this.gravity / effLen) * Math.sin(p.angle) - drag * p.angVel;
      p.angVel = Math.max(-4.5, Math.min(4.5, p.angVel + angAcc * dt));
      p.angle = Math.max(-1.35, Math.min(1.35, p.angle + p.angVel * dt));
      this._syncPendulumCoords(p);

      // Emit mechanical tick when crossing vertical center
      if ((prevAngle < 0 && p.angle >= 0) || (prevAngle > 0 && p.angle <= 0)) {
        p.tickPulse = 1;
        if (this.onPendulumTick) {
          this.onPendulumTick(p, Math.min(1, Math.abs(p.angVel) / 2.2));
        }
      }
    }
  }

  _updateOscillators(t) {
    for (const seg of this.segments) {
      if (seg.pendulumLink) {
        const p = this.pendulums[seg.pendulumLink.pendulumIndex ?? 0];
        if (p) {
          const factor = Math.sin(p.angle);
          const ox = (seg.pendulumLink.ampX || 0) * factor;
          const oy = (seg.pendulumLink.ampY || 0) * factor;
          seg.x1 = seg.baseX1 + ox;
          seg.y1 = seg.baseY1 + oy;
          seg.x2 = seg.baseX2 + ox;
          seg.y2 = seg.baseY2 + oy;
        }
        continue;
      }
      if (!seg.oscillate) continue;
      const osc = seg.oscillate;
      const wave = Math.sin(t * osc.speed + (osc.phase || 0));
      if ((seg._prevWave < 0 && wave >= 0) || (seg._prevWave > 0 && wave <= 0)) {
        seg.rhythmPulse = 1;
        if (this.onPlatformTick) {
          this.onPlatformTick(seg);
        }
      }
      seg._prevWave = wave;

      if (osc.type === 'pendulum') {
        const angle = wave * osc.amp;
        const dx = Math.sin(angle) * osc.length;
        const dy = Math.cos(angle) * osc.length;
        seg.x1 = osc.pivotX;
        seg.y1 = osc.pivotY;
        seg.x2 = osc.pivotX + dx;
        seg.y2 = osc.pivotY + dy;
      } else if (osc.type === 'slide') {
        const offset = wave * osc.amp;
        const nx = osc.axisX ?? 1;
        const ny = osc.axisY ?? 0;
        seg.x1 = seg.baseX1 + nx * offset;
        seg.y1 = seg.baseY1 + ny * offset;
        seg.x2 = seg.baseX2 + nx * offset;
        seg.y2 = seg.baseY2 + ny * offset;
      }
    }
  }

  _detectRhythmSync() {
    this.resonancePairs = [];
    const rhythmic = this.segments.filter((s) => s.oscillate && s.rhythmPulse > 0.65);
    if (rhythmic.length >= 2) {
      for (let i = 0; i < rhythmic.length - 1; i++) {
        this.resonancePairs.push([rhythmic[i], rhythmic[i + 1]]);
      }
      if (this.time - this._lastSyncTime > 0.6) {
        this._lastSyncTime = this.time;
        if (this.onRhythmSync) {
          this.onRhythmSync(this.resonancePairs);
        }
      }
    }
  }

  _integrateBalls(dt) {
    for (const ball of this.balls) {
      if (!ball.active) continue;
      ball.vy += this.gravity * dt;
      ball.vx *= this.airDrag;
      ball.vy *= this.airDrag;

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Record trail every few frames
      if (Math.random() < 0.45) {
        ball.trail.push({ x: ball.x, y: ball.y, alpha: 0.7 });
        if (ball.trail.length > 18) ball.trail.shift();
      }
      for (const p of ball.trail) {
        p.alpha *= 0.94;
      }

      // World bounds
      if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.vx = Math.abs(ball.vx) * ball.restitution;
        this._emitCollision(ball.x, ball.y, Math.abs(ball.vx), 'wall');
      } else if (ball.x + ball.radius > this.width) {
        ball.x = this.width - ball.radius;
        ball.vx = -Math.abs(ball.vx) * ball.restitution;
        this._emitCollision(ball.x, ball.y, Math.abs(ball.vx), 'wall');
      }

      if (ball.y - ball.radius < 0) {
        ball.y = ball.radius;
        ball.vy = Math.abs(ball.vy) * ball.restitution;
        this._emitCollision(ball.x, ball.y, Math.abs(ball.vy), 'wall');
      } else if (ball.y - ball.radius > this.height + 60) {
        // Fell out of bottom
        ball.active = false;
      }
    }
  }

  _resolveCollisions() {
    for (const ball of this.balls) {
      if (!ball.active) continue;

      // 1. Ball vs Segments
      for (const seg of this.segments) {
        const abx = seg.x2 - seg.x1;
        const aby = seg.y2 - seg.y1;
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq === 0) continue;

        const apx = ball.x - seg.x1;
        const apy = ball.y - seg.y1;
        const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));

        const closestX = seg.x1 + t * abx;
        const closestY = seg.y1 + t * aby;

        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        const distSq = dx * dx + dy * dy;
        const minDist = ball.radius + seg.thickness * 0.5;

        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;

          // Positional correction
          const overlap = minDist - dist;
          ball.x += nx * overlap;
          ball.y += ny * overlap;

          // Velocity reflection
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            const e = Math.min(ball.restitution, seg.restitution);
            const j = -(1 + e) * vn;
            ball.vx += j * nx;
            ball.vy += j * ny;

            // Tangential friction
            ball.vx *= seg.friction ?? 0.995;
            ball.vy *= seg.friction ?? 0.995;

            this._emitCollision(closestX, closestY, Math.abs(vn), 'segment');
          }
        }
      }

      // 2. Ball vs Bumpers
      for (const bumper of this.bumpers) {
        const dx = ball.x - bumper.x;
        const dy = ball.y - bumper.y;
        const distSq = dx * dx + dy * dy;
        const minDist = ball.radius + bumper.radius;

        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;

          const overlap = minDist - dist;
          ball.x += nx * overlap;
          ball.y += ny * overlap;

          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            const j = -(1 + bumper.restitution) * vn;
            ball.vx += j * nx;
            ball.vy += j * ny;
            bumper.pulse = 1;
            this._emitCollision(bumper.x + nx * bumper.radius, bumper.y + ny * bumper.radius, Math.abs(vn), 'bumper');
          }
        }
      }

      // 3. Ball vs Pendulums (rod + movable amber weight)
      for (const p of this.pendulums) {
        // Rod collision
        const abx = p.tipX - p.x1;
        const aby = p.tipY - p.y1;
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq > 0) {
          const t = Math.max(0, Math.min(1, ((ball.x - p.x1) * abx + (ball.y - p.y1) * aby) / abLenSq));
          const cx = p.x1 + t * abx;
          const cy = p.y1 + t * aby;
          const dx = ball.x - cx;
          const dy = ball.y - cy;
          const distSq = dx * dx + dy * dy;
          const minDist = ball.radius + 5;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            ball.x += nx * (minDist - dist);
            ball.y += ny * (minDist - dist);
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              const j = -(1 + p.restitution) * vn;
              ball.vx += j * nx;
              ball.vy += j * ny;
              this._emitCollision(cx, cy, Math.abs(vn), 'segment');
            }
          }
        }

        // Movable amber weight collision
        const wdx = ball.x - p.wx;
        const wdy = ball.y - p.wy;
        const wDistSq = wdx * wdx + wdy * wdy;
        const wMinDist = ball.radius + p.weightRadius;
        if (wDistSq < wMinDist * wMinDist && wDistSq > 1e-6) {
          const wDist = Math.sqrt(wDistSq);
          const nx = wdx / wDist;
          const ny = wdy / wDist;
          ball.x += nx * (wMinDist - wDist);
          ball.y += ny * (wMinDist - wDist);
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            const j = -(1 + 1.12) * vn;
            ball.vx += j * nx;
            ball.vy += j * ny;
            this._emitCollision(p.wx + nx * p.weightRadius, p.wy + ny * p.weightRadius, Math.abs(vn), 'bumper');
          }
        }
      }

      // 4. Ball vs Goal
      if (this.goal) {
        const dx = ball.x - this.goal.x;
        const dy = ball.y - this.goal.y;
        const minDist = ball.radius + this.goal.radius * 0.75;
        if (dx * dx + dy * dy < minDist * minDist) {
          ball.active = false;
          if (this.onGoalReached) this.onGoalReached(ball);
        }
      }
    }
  }

  _emitCollision(x, y, impactSpeed, kind) {
    if (impactSpeed > 45 && this.onCollision) {
      this.onCollision({ x, y, speed: impactSpeed, kind });
    }
  }
}
