// LUMEN CLASH — envmap.js
// Procedural studio environment (softbox strips on black) run through
// PMREM, ported from the character gallery's showcase stage. The roster's
// metals, chrome, crystal and glass need something to reflect or they read
// as flat colour on the dark stages; the scene environment gives every
// MeshStandardMaterial in the game that reflection source.
import * as THREE from 'three';

export function makeEnvironment(renderer) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const x = cv.getContext('2d');
  x.fillStyle = '#0A0B0E'; x.fillRect(0, 0, 1024, 512);
  const wash = x.createLinearGradient(0, 0, 0, 512);
  wash.addColorStop(0, 'rgba(120,130,150,0.55)'); wash.addColorStop(0.5, 'rgba(52,56,68,0.28)'); wash.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = wash; x.fillRect(0, 0, 1024, 512);
  const dome = x.createRadialGradient(360, 90, 10, 360, 90, 420);
  dome.addColorStop(0, 'rgba(255,244,224,0.5)'); dome.addColorStop(1, 'rgba(255,244,224,0)');
  x.fillStyle = dome; x.fillRect(0, 0, 1024, 512);
  const box = (bx, by, bw, bh, col, a) => {
    const g = x.createRadialGradient(bx + bw / 2, by + bh / 2, 4, bx + bw / 2, by + bh / 2, bw);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = a; x.fillStyle = g; x.fillRect(bx - bw / 2, by - bh / 2, bw * 2, bh * 2);
    x.globalAlpha = 1; x.fillStyle = col; x.fillRect(bx, by, bw, bh);
  };
  box(120, 60, 300, 90, '#FFF3E0', 0.95);   // key softbox, warm (upper left)
  box(700, 50, 130, 200, '#CFE4FF', 0.9);   // rim strip, cool (right)
  box(430, 30, 200, 46, '#FFFFFF', 0.75);   // top strip
  box(60, 330, 900, 26, '#5A4632', 0.5);    // warm floor bounce
  box(880, 300, 90, 120, '#FFE9C4', 0.55);  // low warm kicker
  const tex = new THREE.CanvasTexture(cv);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose(); pmrem.dispose();
  return env;
}
