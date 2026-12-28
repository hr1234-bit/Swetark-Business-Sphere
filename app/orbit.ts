// Project an equal-area point cloud around the emblem. The spherical shell is
// drawn on a small, bounded canvas so ultrawide screens don't increase the work.
const tau = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeOut = (n: number) => 1 - (1 - clamp(n)) ** 3;

export function orbit(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const count = matchMedia("(max-width: 600px)").matches ? 1150 : 2200;
  const stars = Array.from({ length: count }, (_, i) => {
    const y = 1 - 2 * ((i + 0.5) / count);
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.399963229728653;
    return {
      x: ring * Math.cos(angle),
      y,
      z: ring * Math.sin(angle),
      seed: (i * 0.61803398875) % 1,
    };
  });
  const size = Math.min(
    1500,
    Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
  );
  canvas.width = canvas.height = size;
  ctx.setTransform(size / 1000, 0, 0, size / 1000, size / 2, size / 2);

  return (ms: number) => {
    ctx.clearRect(-500, -500, 1000, 1000);
    const turn = ms * 0.00043 + easeOut(ms / 1500) * 1.18;
    const cos = Math.cos(turn),
      sin = Math.sin(turn);
    const opacity = clamp(ms / 240);
    ctx.fillStyle = "white";
    for (const { x, y, z, seed } of stars) {
      const settle = easeOut((ms - seed * 280) / 940);
      const radius = 196 + (1 - settle) * (180 + seed * 200);
      const depth = x * sin + z * cos;
      const scale = radius / (1.055 - depth * 0.33);
      const a = (x * cos - z * sin) * scale,
        b = y * scale;
      const px = 0.91 * a + 0.415 * b,
        py = 0.91 * b - 0.415 * a;
      const rim = clamp((px * px + py * py) / 37000);
      const sparkle = seed > 0.977 ? 1.7 : 1;
      ctx.globalAlpha =
        opacity * (0.12 + 0.62 * rim * rim) * (0.58 + depth * 0.4 + seed * 0.2);
      ctx.beginPath();
      ctx.arc(px, py, (0.72 + seed * 0.85) * sparkle, 0, tau);
      ctx.fill();
    }
    // Each orbital ribbon has its own tilt, leading point and fading tail.
    for (let i = 0; i < 3; i++) {
      const progress = easeOut((ms - i * 105) / 1300);
      if (!progress) continue;
      const angle = progress * tau * 0.78 + ms * 0.00067 + i * 2.22;
      const rx = 274 + i * 25 + (1 - progress) * 114;
      const ry = 84 + i * 27;
      ctx.save();
      ctx.rotate([-0.43, 0.49, -0.88][i] + 0.085 * Math.sin(ms * 0.001 + i));
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.globalAlpha = progress * (i === 0 ? 0.39 : 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, angle - tau * progress, angle);
      ctx.stroke();
      const x = rx * Math.cos(angle),
        y = ry * Math.sin(angle);
      const tail = ctx.createLinearGradient(
        rx * Math.cos(angle - 0.95),
        ry * Math.sin(angle - 0.95),
        x,
        y,
      );
      tail.addColorStop(0, "#fff0");
      tail.addColorStop(1, "#fff");
      ctx.globalAlpha = progress * (i === 0 ? 1 : 0.72);
      ctx.strokeStyle = tail;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, angle - 0.95, angle);
      ctx.stroke();
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 23);
      halo.addColorStop(0, "#fff");
      halo.addColorStop(0.24, "#ffffff40");
      halo.addColorStop(1, "#fff0");
      ctx.fillStyle = halo;
      ctx.fillRect(x - 23, y - 23, 46, 46);
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, tau);
      ctx.fill();
      ctx.restore();
    }
  };
}
