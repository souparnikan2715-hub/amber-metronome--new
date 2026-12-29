// 5 handcrafted levels for Amber Metronome (logical space: 960x600)

export const LEVELS = [
  {
    name: 'First Resonance',
    timeLimit: 45,
    spawn: { x: 140, y: 460 },
    goal: { x: 820, y: 170, radius: 30 },
    segments: [
      { x1: 280, y1: 500, x2: 470, y2: 420, thickness: 10, restitution: 0.85 },
      {
        x1: 560, y1: 310, x2: 760, y2: 260,
        thickness: 10,
        restitution: 0.88,
        pendulumLink: { pendulumIndex: 0, ampX: 75, ampY: -22 },
      },
    ],
    bumpers: [
      { x: 480, y: 210, radius: 24, restitution: 1.15 },
    ],
    pendulums: [
      { x: 480, y: 60, arm1Len: 65, arm2Len: 165, angle: 0.65, weightRatio: 0.65 },
    ],
    levers: [
      { x: 220, y: 525, targetSegmentIndex: 0 },
    ],
    resinEmitters: [
      { x: 375, y: 12, interval: 5.5, speed: 95, phase: 2.0 },
      { x: 640, y: 12, interval: 4.2, speed: 135, phase: 0.8 },
    ],
  },
  {
    name: 'Bumper Ricochet',
    spawn: { x: 120, y: 160 },
    goal: { x: 830, y: 450, radius: 30 },
    segments: [
      { x1: 260, y1: 260, x2: 430, y2: 330, thickness: 10, restitution: 0.85 },
      { x1: 540, y1: 520, x2: 740, y2: 520, thickness: 10, restitution: 0.9 },
    ],
    bumpers: [
      { x: 480, y: 190, radius: 28, restitution: 1.25 },
      { x: 640, y: 310, radius: 26, restitution: 1.22 },
      { x: 360, y: 450, radius: 22, restitution: 1.18 },
    ],
    pendulums: [
      { x: 310, y: 50, arm1Len: 55, arm2Len: 145, angle: -0.6, weightRatio: 0.35, nodes: 2, tone: 'crystal' },
      { x: 650, y: 50, arm1Len: 75, arm2Len: 165, angle: 0.7, weightRatio: 0.85, nodes: 3, tone: 'copper' },
    ],
  },
  {
    name: 'The Metronome',
    spawn: { x: 130, y: 470 },
    goal: { x: 830, y: 150, radius: 30 },
    segments: [
      // Oscillating pendulum bar in the center
      {
        x1: 480, y1: 110, x2: 480, y2: 330,
        thickness: 12,
        restitution: 0.92,
        oscillate: { type: 'pendulum', pivotX: 480, pivotY: 110, length: 220, amp: 0.72, speed: 2.2, phase: 0 },
      },
      { x1: 250, y1: 520, x2: 430, y2: 460, thickness: 10, restitution: 0.85 },
      { x1: 630, y1: 290, x2: 820, y2: 250, thickness: 10, restitution: 0.85 },
    ],
    bumpers: [
      { x: 680, y: 430, radius: 25, restitution: 1.2 },
    ],
    levers: [
      { x: 185, y: 410, targetSegmentIndex: 2 },
    ],
  },
  {
    name: 'Twin Gates',
    timeLimit: 40,
    spawn: { x: 120, y: 300 },
    goal: { x: 840, y: 300, radius: 28 },
    segments: [
      {
        x1: 370, y1: 130, x2: 370, y2: 250,
        thickness: 10,
        restitution: 0.85,
        oscillate: { type: 'slide', axisX: 0, axisY: 1, amp: 95, speed: 2.4, phase: 0 },
      },
      {
        x1: 610, y1: 350, x2: 610, y2: 470,
        thickness: 10,
        restitution: 0.85,
        oscillate: { type: 'slide', axisX: 0, axisY: 1, amp: 95, speed: 2.4, phase: Math.PI },
      },
      { x1: 210, y1: 470, x2: 350, y2: 430, thickness: 6, restitution: 0.86 },
      { x1: 660, y1: 170, x2: 800, y2: 140, thickness: 6, restitution: 0.86 },
    ],
    bumpers: [
      { x: 490, y: 300, radius: 26, restitution: 1.25 },
    ],
    levers: [
      { x: 250, y: 380, targetSegmentIndex: 2 },
    ],
  },
  {
    name: 'Grand Finale',
    timeLimit: 50,
    spawn: { x: 110, y: 500 },
    goal: { x: 850, y: 120, radius: 28 },
    segments: [
      {
        x1: 420, y1: 90, x2: 420, y2: 270,
        thickness: 11,
        restitution: 0.9,
        oscillate: { type: 'pendulum', pivotX: 420, pivotY: 90, length: 180, amp: 0.8, speed: 2.6, phase: 0 },
      },
      {
        x1: 660, y1: 430, x2: 780, y2: 430,
        thickness: 10,
        restitution: 0.88,
        oscillate: { type: 'slide', axisX: 1, axisY: 0, amp: 70, speed: 2.1, phase: 1.2 },
      },
      { x1: 200, y1: 540, x2: 360, y2: 490, thickness: 10, restitution: 0.88 },
      { x1: 520, y1: 350, x2: 640, y2: 280, thickness: 10, restitution: 0.88 },
    ],
    bumpers: [
      { x: 280, y: 260, radius: 24, restitution: 1.22 },
      { x: 560, y: 170, radius: 22, restitution: 1.2 },
      { x: 760, y: 270, radius: 25, restitution: 1.25 },
    ],
    pendulums: [
      { x: 260, y: 45, arm1Len: 60, arm2Len: 150, angle: 0.55, weightRatio: 0.4, nodes: 3, tone: 'crystal' },
      { x: 680, y: 45, arm1Len: 70, arm2Len: 170, angle: -0.65, weightRatio: 0.8, nodes: 2, tone: 'brass' },
    ],
    levers: [
      { x: 180, y: 400, targetSegmentIndex: 2 },
    ],
    resinEmitters: [
      { x: 460, y: 12, interval: 4.5, speed: 125, phase: 1.5 },
    ],
  },
];
