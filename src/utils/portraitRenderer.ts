// Original procedural 3D-shaded stylized character portrait renderer for Kairo.
// Generates pixel-aligned 512x512 transparent RGBA canvases for every gaze and expression,
// ensuring zero external copyright/likeness dependencies.

export const PORTRAIT_STATES = [
  'rest', 'closed', 'half',
  'right', 'ene', 'upright', 'nne', 'up', 'nnw', 'wnw', 'left',
  'wsw', 'downleft', 'ssw', 'down', 'sse', 'downright', 'ese',
  'shock', 'tongue', 'cross', 'angry', 'scrunch', 'winkr', 'winkl',
  'raised', 'puff', 'laugh', 'yawn', 'yawn1', 'yawn2', 'yawn4',
  'grin', 'kiss', 'cry', 'smug', 'scared', 'fish', 'dizzy', 'wind',
  'ouch', 'deadpan', 'whistle1', 'whistle2', 'sneeze1', 'sneeze2',
  'gum1', 'gum2', 'gum3', 'gumpop', 'hearts', 'stars', 'snore',
  'shy', 'sick', 'pink', 'blue', 'blonde',
] as const;

export type PortraitState = (typeof PORTRAIT_STATES)[number];

const GAZE_OFFSETS: Record<string, [number, number]> = {
  right: [1, 0],
  ene: [0.92, -0.38],
  upright: [0.7, -0.7],
  nne: [0.38, -0.92],
  up: [0, -1],
  nnw: [-0.38, -0.92],
  wnw: [-0.78, -0.52],
  left: [-1, 0],
  wsw: [-0.92, 0.38],
  downleft: [-0.7, 0.7],
  ssw: [-0.38, 0.92],
  down: [0, 1],
  sse: [0.38, 0.92],
  downright: [0.7, 0.7],
  ese: [0.92, 0.38],
};

function drawRoundedPath(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

export function renderPortraitCanvas(state: PortraitState, size = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size / 512, size / 512);

  // Palette based on state (hair color & skin tint)
  let hairMain = '#1B1D29';
  let hairLight = '#3B425E';
  let hairRim = '#7C8BA8';
  if (state === 'pink') {
    hairMain = '#BE185D';
    hairLight = '#F472B6';
    hairRim = '#FBCFE8';
  } else if (state === 'blue') {
    hairMain = '#0E7490';
    hairLight = '#22D3EE';
    hairRim = '#A5F3FC';
  } else if (state === 'blonde') {
    hairMain = '#B45309';
    hairLight = '#FBBF24';
    hairRim = '#FEF3C7';
  }

  const isSick = state === 'sick';
  const isShy = state === 'shy' || state === 'hearts' || state === 'kiss';
  const windOffset = state === 'wind' ? 18 : 0;

  // Back hair silhouette
  ctx.save();
  const backHairGrad = ctx.createLinearGradient(160, 60, 360, 420);
  backHairGrad.addColorStop(0, hairLight);
  backHairGrad.addColorStop(0.45, hairMain);
  backHairGrad.addColorStop(1, '#090A0F');
  ctx.fillStyle = backHairGrad;
  ctx.beginPath();
  ctx.moveTo(148 + windOffset * 0.4, 210);
  ctx.bezierCurveTo(132, 95, 210, 56, 258, 56);
  ctx.bezierCurveTo(315, 56, 384, 98, 368 + windOffset * 0.6, 215);
  ctx.bezierCurveTo(378 + windOffset, 290, 366 + windOffset, 355, 344 + windOffset, 382);
  ctx.quadraticCurveTo(256, 404, 168 + windOffset * 0.5, 380);
  ctx.bezierCurveTo(146, 350, 138, 285, 148 + windOffset * 0.4, 210);
  ctx.fill();
  ctx.restore();

  // Neck & Collar
  const neckGrad = ctx.createLinearGradient(256, 330, 256, 445);
  neckGrad.addColorStop(0, isSick ? '#A3C49E' : '#C6957E');
  neckGrad.addColorStop(1, isSick ? '#7BA378' : '#9B6C58');
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(222, 340);
  ctx.lineTo(290, 340);
  ctx.lineTo(298, 430);
  ctx.quadraticCurveTo(256, 448, 214, 430);
  ctx.closePath();
  ctx.fill();

  // Minimalist Dark Tech-Turtleneck / Studio Collar
  const collarGrad = ctx.createLinearGradient(160, 415, 352, 480);
  collarGrad.addColorStop(0, '#272A36');
  collarGrad.addColorStop(0.5, '#171923');
  collarGrad.addColorStop(1, '#0C0D12');
  ctx.fillStyle = collarGrad;
  ctx.beginPath();
  ctx.moveTo(168, 466);
  ctx.quadraticCurveTo(192, 415, 224, 410);
  ctx.quadraticCurveTo(256, 426, 288, 410);
  ctx.quadraticCurveTo(320, 415, 344, 466);
  ctx.quadraticCurveTo(256, 488, 168, 466);
  ctx.fill();

  // Subtle jacket rim highlight
  ctx.strokeStyle = 'rgba(187, 204, 215, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ears & Silver Hoop/Stud Earrings
  for (const side of [-1, 1]) {
    const ex = 256 + side * 98;
    const ey = 256;
    ctx.fillStyle = isSick ? '#9EC098' : '#D2A28A';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 14, 24, side * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Metallic studio earring
    const earMetal = ctx.createRadialGradient(ex + side * 2, ey + 24, 1, ex + side * 2, ey + 26, 8);
    earMetal.addColorStop(0, '#FFFFFF');
    earMetal.addColorStop(0.5, '#BBCCD7');
    earMetal.addColorStop(1, '#64748B');
    ctx.fillStyle = earMetal;
    ctx.beginPath();
    ctx.arc(ex + side * 2, ey + 24, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head / Face Base (3D radial shading)
  const puffAmt = state === 'puff' ? 14 : 0;
  const scrunchY = state === 'scrunch' ? 6 : 0;
  const headGrad = ctx.createRadialGradient(242, 225, 20, 256, 255, 130);
  if (isSick) {
    headGrad.addColorStop(0, '#D4E6C3');
    headGrad.addColorStop(0.65, '#AFCB9B');
    headGrad.addColorStop(1, '#7D9E72');
  } else {
    headGrad.addColorStop(0, '#F6D6C4');
    headGrad.addColorStop(0.58, '#E4B8A2');
    headGrad.addColorStop(1, '#B8836B');
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(160, 215);
  ctx.bezierCurveTo(158, 125, 205, 96, 256, 96);
  ctx.bezierCurveTo(307, 96, 354, 125, 352, 215);
  ctx.bezierCurveTo(352 + puffAmt, 290, 326 + puffAmt, 352, 256, 372 - scrunchY);
  ctx.bezierCurveTo(186 - puffAmt, 352, 160 - puffAmt, 290, 160, 215);
  ctx.fill();

  // Cheek Blush / Shading
  const blushAlpha = isShy || state === 'laugh' || state === 'puff' ? 0.42 : 0.16;
  for (const side of [-1, 1]) {
    const bx = 256 + side * 54;
    const by = 276;
    const bGrad = ctx.createRadialGradient(bx, by, 2, bx, by, 28);
    bGrad.addColorStop(0, `rgba(236, 90, 120, ${blushAlpha})`);
    bGrad.addColorStop(1, 'rgba(236, 90, 120, 0)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose 3D shadow & bridge
  ctx.strokeStyle = 'rgba(130, 75, 58, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 232);
  ctx.quadraticCurveTo(252, 266, 259, 274);
  ctx.quadraticCurveTo(254, 278, 249, 275);
  ctx.stroke();

  // Eyes
  const gaze = GAZE_OFFSETS[state] || [0, 0];
  const drawEye = (side: -1 | 1) => {
    const ex = 256 + side * 40;
    const ey = 234 + (state === 'scrunch' ? 4 : 0);

    const isWink = (side === -1 && state === 'winkl') || (side === 1 && state === 'winkr');
    const isClosed = state === 'closed' || state === 'snore' || state === 'sneeze1' || state === 'gumpop';
    const isHalf = state === 'half' || state === 'smug' || state === 'deadpan' || state === 'shy' || state === 'sick';
    const isOuch = state === 'ouch' || state === 'scrunch';
    const isWide = state === 'shock' || state === 'scared' || state === 'sneeze2';

    if (state === 'hearts') {
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(ex, ey + 10);
      ctx.bezierCurveTo(ex - 16, ey - 2, ex - 14, ey - 16, ex, ey - 6);
      ctx.bezierCurveTo(ex + 14, ey - 16, ex + 16, ey - 2, ex, ey + 10);
      ctx.fill();
      return;
    }

    if (state === 'stars') {
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 15 : 6.5;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = ex + Math.cos(a) * r;
        const py = ey + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (state === 'dizzy') {
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.25) {
        const r = a * 1.1;
        const px = ex + Math.cos(a) * r;
        const py = ey + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      return;
    }

    if (isOuch) {
      ctx.strokeStyle = '#1F1B24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      if (side === -1) {
        ctx.moveTo(ex - 12, ey - 7);
        ctx.lineTo(ex + 8, ey);
        ctx.lineTo(ex - 12, ey + 7);
      } else {
        ctx.moveTo(ex + 12, ey - 7);
        ctx.lineTo(ex - 8, ey);
        ctx.lineTo(ex + 12, ey + 7);
      }
      ctx.stroke();
      return;
    }

    if (isWink || isClosed) {
      ctx.strokeStyle = '#1F1B24';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey + 2);
      ctx.quadraticCurveTo(ex, ey + (isWink ? -7 : 8), ex + 16, ey + 2);
      ctx.stroke();
      return;
    }

    const eyeH = isWide ? 18 : isHalf ? 9 : 14;
    // Sclera
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 17, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris clipped inside eye
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 17, eyeH, 0, 0, Math.PI * 2);
    ctx.clip();

    let gx = gaze[0] * 7;
    let gy = gaze[1] * 5;
    if (state === 'cross' || state === 'fish') {
      gx = -side * 7.5;
      gy = 1;
    }
    const ix = ex + gx;
    const iy = ey + gy;

    const irisGrad = ctx.createRadialGradient(ix, iy - 2, 2, ix, iy, 10.5);
    irisGrad.addColorStop(0, '#4338CA');
    irisGrad.addColorStop(0.55, '#1E1B4B');
    irisGrad.addColorStop(1, '#09090B');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, isWide ? 9.5 : 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Pupil + Specular glint
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(ix, iy, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ix - 3.2, iy - 3.2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Upper lash line
    ctx.strokeStyle = '#14131A';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 17.5, eyeH, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();

    // Tears if cry
    if (state === 'cry') {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.8)';
      ctx.beginPath();
      ctx.ellipse(ex + side * 6, ey + 18, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawEye(-1);
  drawEye(1);

  // Eyebrows
  for (const side of [-1, 1]) {
    const bx = 256 + side * 40;
    let by = 205;
    let tilt = 0;
    if (state === 'angry') tilt = side * 7;
    else if (state === 'cry' || state === 'scared' || state === 'shy') tilt = -side * 5;
    else if (state === 'raised' || (state === 'smug' && side === 1)) by -= 7;
    else if (state === 'shock') by -= 9;

    ctx.strokeStyle = hairMain;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 16, by - tilt * 0.5);
    ctx.quadraticCurveTo(bx, by - 5, bx + 16, by + tilt * 0.5);
    ctx.stroke();
  }

  // Mouth & Expressions
  const mx = 256;
  const my = 312;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (state === 'laugh' || state === 'grin' || state === 'yawn' || state === 'yawn1' || state === 'yawn2' || state === 'yawn4' || state === 'shock' || state === 'scared' || state === 'snore' || state === 'sneeze2') {
    const openW = state === 'yawn' || state === 'laugh' ? 24 : state === 'shock' || state === 'scared' ? 14 : 18;
    const openH = state === 'yawn' ? 24 : state === 'yawn2' ? 15 : state === 'laugh' ? 16 : state === 'shock' ? 18 : 11;
    ctx.fillStyle = '#4C1D24';
    ctx.beginPath();
    if (state === 'laugh' || state === 'grin') {
      ctx.moveTo(mx - openW, my - 2);
      ctx.quadraticCurveTo(mx, my + 2, mx + openW, my - 2);
      ctx.quadraticCurveTo(mx, my + openH * 1.7, mx - openW, my - 2);
    } else {
      ctx.ellipse(mx, my + 4, openW * 0.85, openH, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    if (state === 'laugh' || state === 'grin') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(mx - openW * 0.72, my - 1, openW * 1.44, 5);
    }
  } else if (state === 'kiss' || state === 'whistle1' || state === 'whistle2' || state === 'fish') {
    ctx.fillStyle = '#C96472';
    ctx.beginPath();
    ctx.ellipse(mx, my + 2, 7.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4C1D24';
    ctx.beginPath();
    ctx.arc(mx, my + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (state === 'tongue') {
    ctx.strokeStyle = '#7A353D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx - 18, my);
    ctx.quadraticCurveTo(mx, my + 6, mx + 18, my);
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(mx - 9, my + 3);
    ctx.quadraticCurveTo(mx, my + 24, mx + 9, my + 3);
    ctx.fill();
  } else if (state === 'gum1' || state === 'gum2' || state === 'gum3') {
    const r = state === 'gum1' ? 9 : state === 'gum2' ? 19 : 30;
    const gumG = ctx.createRadialGradient(mx - r * 0.3, my + 4 - r * 0.3, 2, mx, my + 4, r);
    gumG.addColorStop(0, '#FBCFE8');
    gumG.addColorStop(0.6, '#F472B6');
    gumG.addColorStop(1, '#DB2777');
    ctx.fillStyle = gumG;
    ctx.beginPath();
    ctx.arc(mx, my + 4, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (state === 'gumpop') {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
    drawRoundedPath(ctx, [
      [mx - 26, my - 12], [mx - 6, my - 18], [mx + 14, my - 8],
      [mx + 24, my + 12], [mx, my + 20], [mx - 20, my + 10],
    ]);
    ctx.fill();
  } else if (state === 'angry' || state === 'cry' || state === 'sick' || state === 'sneeze1') {
    ctx.strokeStyle = '#7A353D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mx - 16, my + 6);
    ctx.quadraticCurveTo(mx, my - 4, mx + 16, my + 6);
    ctx.stroke();
  } else if (state === 'deadpan' || state === 'puff') {
    ctx.strokeStyle = '#7A353D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx - 15, my + 2);
    ctx.lineTo(mx + 15, my + 2);
    ctx.stroke();
  } else {
    // Soft confident smile (default)
    ctx.strokeStyle = '#8F424A';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mx - 18, my);
    ctx.quadraticCurveTo(mx, my + (state === 'smug' ? 7 : 10), mx + 18, my - (state === 'smug' ? 4 : 0));
    ctx.stroke();
  }

  // Front Hair Bangs & Studio Rim Light
  const frontGrad = ctx.createLinearGradient(165, 65, 345, 225);
  frontGrad.addColorStop(0, hairLight);
  frontGrad.addColorStop(0.55, hairMain);
  frontGrad.addColorStop(1, '#0F1016');
  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.moveTo(156, 200);
  ctx.bezierCurveTo(156, 102, 212, 62, 258, 62);
  ctx.bezierCurveTo(312, 62, 358, 106, 358 + windOffset * 0.4, 200);
  ctx.quadraticCurveTo(342 + windOffset * 0.5, 146, 306 + windOffset * 0.3, 140);
  ctx.quadraticCurveTo(286, 184, 252, 178);
  ctx.quadraticCurveTo(222, 172, 198, 140);
  ctx.quadraticCurveTo(172, 152, 156, 200);
  ctx.fill();

  // Crisp Hair Specular Arc
  ctx.strokeStyle = hairRim;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 140, 78, Math.PI * 1.18, Math.PI * 1.78);
  ctx.stroke();
  ctx.globalAlpha = 1;

  return canvas;
}
