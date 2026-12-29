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
  }

  update(dt) {
    this.time += dt;
    for (const e of this.embers) {
      e.y -= e.vy * dt;
      e.x += Math.sin(this.time * e.sway + e.phase) * 10 * dt;
      if (e.y < -10) {
        e.y = this.height + 10;
        e.x = Math.random() * this.width;
      }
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

    // Floating ambient cavern embers
    for (const e of this.embers) {
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(this.time * 2.2 + e.phase));
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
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
