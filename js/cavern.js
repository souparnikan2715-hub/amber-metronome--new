// Glowing amber cavern background: stalactites, crystals, and ambient particles

export class AmberCavern {
  constructor(width = 960, height = 600) {
    this.width = width;
    this.height = height;
    this.time = 0;

    this.crystals = [
      { x: 75, y: 585, h: 95, w: 26, tilt: 0.14, phase: 0.2 },
      { x: 112, y: 590, h: 62, w: 18, tilt: -0.18, phase: 1.4 },
      { x: 855, y: 588, h: 110, w: 30, tilt: -0.12, phase: 2.1 },
      { x: 895, y: 592, h: 70, w: 20, tilt: 0.2, phase: 0.8 },
      { x: 190, y: 12, h: 74, w: 22, tilt: 0.1, phase: 3.0, inverted: true },
      { x: 760, y: 10, h: 82, w: 24, tilt: -0.14, phase: 1.9, inverted: true },
    ];

    this.embers = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2.4,
      vy: 10 + Math.random() * 22,
      sway: 0.5 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
    }));

    // Rising water state
    this.waterLevel = height - 28;
    this.minWaterLevel = height - 135;
    this.waterRiseSpeed = 3.2; // px/s
    this.splashes = [];
    this.bubbles = [];
    this.lightningTimer = 4.5;
    this.lightningAlpha = 0;
    this.lightningBolt = [];
  }

  resetWater() {
    this.waterLevel = this.height - 28;
    this.splashes = [];
    this.bubbles = [];
  }

  spawnBubble(x, y) {
    if (this.bubbles.length > 45) return;
    this.bubbles.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      r: 2 + Math.random() * 3.5,
      vy: 28 + Math.random() * 35,
      life: 1.2 + Math.random() * 0.8,
    });
  }

  surgeWater(amount = 45) {
    this.waterLevel = Math.max(this.minWaterLevel, this.waterLevel - amount);
    this.spawnSplash(this.width * 0.25, this.waterLevel);
    this.spawnSplash(this.width * 0.5, this.waterLevel);
    this.spawnSplash(this.width * 0.75, this.waterLevel);
  }

  spawnSplash(x, y) {
    for (let i = 0; i < 16; i++) {
      const angle = -Math.PI * (0.15 + Math.random() * 0.7);
      const speed = 70 + Math.random() * 160;
      this.splashes.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2 + Math.random() * 2.5,
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85,
      });
    }
  }

  update(dt, rising = false) {
    this.time += dt;
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 5 + Math.random() * 6;
      this.lightningAlpha = 0.85;
      let lx = 120 + Math.random() * (this.width - 240);
      let ly = 0;
      this.lightningBolt = [{ x: lx, y: ly }];
      for (let i = 0; i < 6; i++) {
        lx += (Math.random() - 0.5) * 65;
        ly += 35 + Math.random() * 30;
        this.lightningBolt.push({ x: lx, y: ly });
      }
    }
    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.8);
    }
    if (rising && this.waterLevel > this.minWaterLevel) {
      this.waterLevel = Math.max(this.minWaterLevel, this.waterLevel - this.waterRiseSpeed * dt);
    }
    for (const e of this.embers) {
      e.y -= e.vy * dt;
      e.x += Math.sin(this.time * e.sway + e.phase) * 10 * dt;
      if (e.y < -10) {
        e.y = this.height + 10;
        e.x = Math.random() * this.width;
      }
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.vy += 420 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.splashes.splice(i, 1);
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.time * 4 + i) * 8 * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y <= this.waterLevel) this.bubbles.splice(i, 1);
    }
  }

  draw(ctx) {
    // Deep cavern gradient
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, '#090a10');
    bg.addColorStop(0.55, '#121018');
    bg.addColorStop(1, '#1b120c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle cavern rock silhouettes (top & bottom)
    ctx.fillStyle = 'rgba(8, 7, 11, 0.75)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(140, 38);
    ctx.lineTo(280, 14);
    ctx.lineTo(440, 42);
    ctx.lineTo(620, 16);
    ctx.lineTo(800, 36);
    ctx.lineTo(this.width, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, this.height);
    ctx.lineTo(160, this.height - 34);
    ctx.lineTo(340, this.height - 14);
    ctx.lineTo(520, this.height - 38);
    ctx.lineTo(710, this.height - 16);
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();

    // Glowing amber crystals
    for (const c of this.crystals) {
      this._drawCrystal(ctx, c);
    }

    // Cinematic cavern lightning
    if (this.lightningAlpha > 0.02 && this.lightningBolt.length > 1) {
      ctx.save();
      ctx.strokeStyle = `rgba(254, 243, 199, ${this.lightningAlpha.toFixed(2)})`;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(this.lightningBolt[0].x, this.lightningBolt[0].y);
      for (let i = 1; i < this.lightningBolt.length; i++) {
        ctx.lineTo(this.lightningBolt[i].x, this.lightningBolt[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Floating ambient cavern embers
    for (const e of this.embers) {
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(this.time * 2.2 + e.phase));
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    this._drawWater(ctx);
  }

  _drawWater(ctx) {
    const wl = this.waterLevel;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave = Math.sin(x * 0.02 + this.time * 2.4) * 4 + Math.cos(x * 0.045 - this.time * 1.6) * 2.5;
      ctx.lineTo(x, wl + wave);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, wl, 0, this.height);
    waterGrad.addColorStop(0, 'rgba(20, 83, 95, 0.52)');
    waterGrad.addColorStop(0.5, 'rgba(15, 52, 67, 0.72)');
    waterGrad.addColorStop(1, 'rgba(9, 24, 34, 0.88)');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Shimmering amber crystal reflections on water surface
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave = Math.sin(x * 0.02 + this.time * 2.4) * 4 + Math.cos(x * 0.045 - this.time * 1.6) * 2.5;
      if (x === 0) ctx.moveTo(x, wl + wave);
      else ctx.lineTo(x, wl + wave);
    }
    ctx.stroke();

    // Water splash droplets
    for (const s of this.splashes) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Underwater bubbles
    for (const b of this.bubbles) {
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCrystal(ctx, c) {
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 1.8 + c.phase);
    const dir = c.inverted ? 1 : -1;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.tilt);

    // Soft radial aura
    const glow = ctx.createRadialGradient(0, dir * c.h * 0.45, 2, 0, dir * c.h * 0.45, c.h * 1.15);
    glow.addColorStop(0, `rgba(245, 158, 11, ${(0.28 * pulse).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, dir * c.h * 0.45, c.h * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Crystal body
    ctx.fillStyle = `rgba(217, 119, 6, ${(0.55 * pulse).toFixed(2)})`;
    ctx.strokeStyle = `rgba(251, 191, 36, ${(0.85 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-c.w * 0.5, 0);
    ctx.lineTo(-c.w * 0.35, dir * c.h * 0.72);
    ctx.lineTo(0, dir * c.h);
    ctx.lineTo(c.w * 0.35, dir * c.h * 0.72);
    ctx.lineTo(c.w * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner highlight facet
    ctx.fillStyle = `rgba(254, 243, 199, ${(0.32 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(-c.w * 0.12, 0);
    ctx.lineTo(-c.w * 0.08, dir * c.h * 0.68);
    ctx.lineTo(0, dir * c.h * 0.92);
    ctx.lineTo(c.w * 0.12, dir * c.h * 0.62);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
