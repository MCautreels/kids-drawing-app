// Lijntekeningen: een vaste bibliotheek + generatoren die telkens iets nieuws maken.
// Alles is SVG op een vlak van 1000x1000. Vormen met fill="#fff" bedekken wat eronder ligt,
// zo ontstaan nette gesloten vlakken om in te kleuren.
window.Drawings = (() => {
  const W = 'fill="#fff"';
  const K = 'fill="#000"';
  const f = (n) => Math.round(n * 10) / 10;

  function svg(inner, defs = '') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">` +
      `<defs>${defs}</defs>` +
      `<g fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
  }

  // Seeded random, zodat een gegenereerde tekening altijd terug op te bouwen is.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Hulpvormen ----------
  function starPts(cx, cy, ro, ri, n = 5, rot = 0) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro;
      const a = rot + (Math.PI * i) / n;
      p.push(`${f(cx + r * Math.sin(a))},${f(cy - r * Math.cos(a))}`);
    }
    return p.join(' ');
  }
  const star = (cx, cy, ro, ri, n = 5) => `<polygon points="${starPts(cx, cy, ro, ri, n)}" ${W}/>`;

  function cloud(x, y, s = 1) {
    return `<path ${W} d="M${f(x)} ${f(y)} a${f(35 * s)} ${f(35 * s)} 0 0 1 ${f(10 * s)} ${f(-65 * s)} ` +
      `a${f(50 * s)} ${f(50 * s)} 0 0 1 ${f(90 * s)} ${f(-20 * s)} ` +
      `a${f(40 * s)} ${f(40 * s)} 0 0 1 ${f(70 * s)} ${f(30 * s)} ` +
      `a${f(30 * s)} ${f(30 * s)} 0 0 1 ${f(10 * s)} ${f(55 * s)} Z"/>`;
  }

  function sun(cx, cy, r, face = true) {
    let s = star(cx, cy, r + 55, r + 8, 12);
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" ${W}/>`;
    if (face) {
      s += `<circle cx="${f(cx - r * 0.35)}" cy="${f(cy - r * 0.15)}" r="${f(r * 0.1)}" ${K}/>`;
      s += `<circle cx="${f(cx + r * 0.35)}" cy="${f(cy - r * 0.15)}" r="${f(r * 0.1)}" ${K}/>`;
      s += `<path d="M${f(cx - r * 0.4)} ${f(cy + r * 0.2)} Q${cx} ${f(cy + r * 0.65)} ${f(cx + r * 0.4)} ${f(cy + r * 0.2)}"/>`;
    }
    return s;
  }

  // "Wolkige" gesloten vorm (boomkruin, struik...)
  function puffy(cx, cy, rx, ry, n = 9, rot = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2;
      pts.push([cx + rx * Math.sin(a), cy - ry * Math.cos(a)]);
    }
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      const chord = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const r = f(chord * 0.62);
      d += ` A${r} ${r} 0 0 1 ${f(q[0])} ${f(q[1])}`;
    }
    return d + ' Z';
  }

  // Vloeiende gesloten curve door punten (Catmull-Rom)
  function smooth(pts) {
    const n = pts.length;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + ' Z';
  }

  function tree(x, gy, s = 1) {
    let o = `<rect x="${f(x - 24 * s)}" y="${f(gy - 180 * s)}" width="${f(48 * s)}" height="${f(180 * s)}" ${W}/>`;
    o += `<path ${W} d="${puffy(x, gy - 260 * s, 125 * s, 115 * s, 9)}"/>`;
    o += `<circle cx="${f(x - 50 * s)}" cy="${f(gy - 270 * s)}" r="${f(16 * s)}" ${W}/>`;
    o += `<circle cx="${f(x + 45 * s)}" cy="${f(gy - 230 * s)}" r="${f(16 * s)}" ${W}/>`;
    o += `<circle cx="${f(x + 10 * s)}" cy="${f(gy - 320 * s)}" r="${f(16 * s)}" ${W}/>`;
    return o;
  }

  function flower(x, gy, s = 1) {
    const cy = gy - 110 * s;
    let o = `<path d="M${f(x)} ${f(gy)} L${f(x)} ${f(cy)}"/>`;
    o += `<path ${W} d="M${f(x)} ${f(gy - 35 * s)} Q${f(x + 45 * s)} ${f(gy - 80 * s)} ${f(x + 60 * s)} ${f(gy - 50 * s)} Q${f(x + 35 * s)} ${f(gy - 25 * s)} ${f(x)} ${f(gy - 35 * s)} Z"/>`;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      o += `<circle cx="${f(x + 26 * s * Math.sin(a))}" cy="${f(cy - 26 * s * Math.cos(a))}" r="${f(20 * s)}" ${W}/>`;
    }
    o += `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(16 * s)}" ${W}/>`;
    return o;
  }

  function house(x, gy, s = 1) {
    const X = (v) => f(x + v * s), Y = (v) => f(gy + v * s), S = (v) => f(v * s);
    let o = `<rect x="${X(55)}" y="${Y(-330)}" width="${S(40)}" height="${S(110)}" ${W}/>`; // schoorsteen
    o += `<rect x="${X(-110)}" y="${Y(-200)}" width="${S(220)}" height="${S(200)}" ${W}/>`;
    o += `<path ${W} d="M${X(-145)} ${Y(-190)} L${X(0)} ${Y(-330)} L${X(145)} ${Y(-190)} Z"/>`;
    o += `<rect x="${X(-28)}" y="${Y(-115)}" width="${S(56)}" height="${S(115)}" rx="${S(8)}" ${W}/>`;
    o += `<rect x="${X(-95)}" y="${Y(-160)}" width="${S(50)}" height="${S(50)}" ${W}/><path d="M${X(-70)} ${Y(-160)} V${Y(-110)} M${X(-95)} ${Y(-135)} H${X(-45)}"/>`;
    o += `<rect x="${X(45)}" y="${Y(-160)}" width="${S(50)}" height="${S(50)}" ${W}/><path d="M${X(70)} ${Y(-160)} V${Y(-110)} M${X(45)} ${Y(-135)} H${X(95)}"/>`;
    return o;
  }

  // ---------- Bibliotheek ----------
  const lib = [];
  const add = (id, title, inner, defs) => lib.push({ id, title, svg: svg(inner, defs) });

  add('kat', 'Kat', `
    <path ${W} d="M690 780 C830 790 880 640 830 560 C815 535 785 545 790 575 C820 650 790 730 690 735 Z"/>
    <ellipse cx="500" cy="700" rx="210" ry="200" ${W}/>
    <ellipse cx="500" cy="745" rx="110" ry="115" ${W}/>
    <ellipse cx="415" cy="890" rx="65" ry="38" ${W}/>
    <ellipse cx="585" cy="890" rx="65" ry="38" ${W}/>
    <path ${W} d="M375 255 L345 105 L460 200 Z"/>
    <path ${W} d="M625 255 L655 105 L540 200 Z"/>
    <path ${W} d="M378 205 L362 150 L420 193 Z"/>
    <path ${W} d="M622 205 L638 150 L580 193 Z"/>
    <circle cx="500" cy="360" r="170" ${W}/>
    <ellipse cx="438" cy="335" rx="32" ry="42" ${W}/><ellipse cx="442" cy="342" rx="13" ry="24" ${K}/>
    <ellipse cx="562" cy="335" rx="32" ry="42" ${W}/><ellipse cx="558" cy="342" rx="13" ry="24" ${K}/>
    <path d="M478 405 L522 405 L500 428 Z" ${K}/>
    <path d="M500 428 Q500 458 468 462 M500 428 Q500 458 532 462"/>
    <path d="M420 415 L300 392 M420 432 L300 448 M580 415 L700 392 M580 432 L700 448"/>
  `);

  add('hond', 'Hond', `
    <path ${W} d="M686 770 C800 760 850 640 800 580 C785 565 762 575 772 600 C790 660 760 720 686 725 Z"/>
    <ellipse cx="500" cy="720" rx="190" ry="180" ${W}/>
    <ellipse cx="440" cy="710" rx="55" ry="45" ${W}/>
    <ellipse cx="400" cy="885" rx="72" ry="40" ${W}/>
    <ellipse cx="600" cy="885" rx="72" ry="40" ${W}/>
    <path ${W} d="M372 290 C300 270 250 330 262 450 C270 530 330 545 352 500 C368 440 380 370 372 290 Z"/>
    <path ${W} d="M628 290 C700 270 750 330 738 450 C730 530 670 545 648 500 C632 440 620 370 628 290 Z"/>
    <circle cx="500" cy="380" r="160" ${W}/>
    <rect x="395" y="520" width="210" height="44" rx="22" ${W}/>
    <circle cx="500" cy="590" r="24" ${W}/>
    <ellipse cx="500" cy="455" rx="85" ry="62" ${W}/>
    <path ${W} d="M482 482 Q500 545 518 482 Z"/>
    <ellipse cx="500" cy="425" rx="32" ry="21" ${K}/>
    <path d="M500 446 V472 M500 472 Q472 498 450 474 M500 472 Q528 498 550 474"/>
    <circle cx="440" cy="335" r="26" ${W}/><circle cx="444" cy="338" r="13" ${K}/>
    <circle cx="560" cy="335" r="26" ${W}/><circle cx="556" cy="338" r="13" ${K}/>
  `);

  add('vis', 'Vis', `
    <path ${W} d="M700 500 L905 365 Q855 500 905 635 Z"/>
    <path ${W} d="M420 400 Q500 215 650 385 Z"/>
    <path ${W} d="M470 620 Q520 750 610 625 Z"/>
    <path ${W} d="M250 500 C350 300 650 300 750 500 C650 700 350 700 250 500 Z"/>
    <g clip-path="url(#fb)">
      <path d="M560 300 Q610 500 560 700 M650 320 Q690 500 650 680"/>
    </g>
    <path d="M450 405 Q500 500 450 595"/>
    <circle cx="350" cy="465" r="36" ${W}/><circle cx="356" cy="465" r="16" ${K}/>
    <path d="M262 515 Q285 527 302 510"/>
    <circle cx="175" cy="380" r="26" ${W}/><circle cx="140" cy="295" r="18" ${W}/><circle cx="185" cy="225" r="12" ${W}/>
    <path ${W} d="M0 900 Q125 860 250 900 T500 900 T750 900 T1000 900 V1000 H0 Z"/>
    <path ${W} d="M800 900 Q760 820 800 760 Q840 700 805 640 Q860 700 830 770 Q810 830 840 900 Z"/>
    <path ${W} d="M120 900 Q90 830 130 780 Q165 735 140 690 Q190 740 165 790 Q145 840 160 900 Z"/>
  `, `<clipPath id="fb"><path d="M250 500 C350 300 650 300 750 500 C650 700 350 700 250 500 Z"/></clipPath>`);

  add('huis', 'Huis', `
    ${sun(140, 140, 60)}
    ${cloud(740, 230, 1.1)}
    <path ${W} d="M0 850 H1000 V1000 H0 Z"/>
    <rect x="620" y="240" width="70" height="150" ${W}/>
    <rect x="250" y="450" width="500" height="400" ${W}/>
    <path ${W} d="M200 470 L500 200 L800 470 Z"/>
    <circle cx="500" cy="365" r="45" ${W}/><path d="M500 320 V410 M455 365 H545"/>
    <path ${W} d="M440 850 L440 700 Q500 620 560 700 L560 850 Z"/>
    <circle cx="538" cy="775" r="10" ${K}/>
    <rect x="295" y="520" width="115" height="115" ${W}/><path d="M352 520 V635 M295 577 H410"/>
    <rect x="590" y="520" width="115" height="115" ${W}/><path d="M647 520 V635 M590 577 H705"/>
    <path ${W} d="M440 850 L560 850 L620 1000 L380 1000 Z"/>
    ${flower(160, 940, 0.9)}${flower(850, 940, 0.9)}
  `);

  add('auto', 'Auto', `
    ${cloud(90, 220, 1)}${cloud(650, 170, 0.8)}
    <path ${W} d="M120 650 L120 545 Q130 500 180 492 L300 480 L380 360 Q400 340 430 340 L640 340 Q670 340 690 360 L790 480 L860 495 Q900 505 900 545 L900 650 Z"/>
    <path ${W} d="M400 470 L455 385 L530 385 L530 470 Z"/>
    <path ${W} d="M570 470 L570 385 L650 385 L720 470 Z"/>
    <path d="M550 480 V640 M580 510 H620"/>
    <ellipse cx="878" cy="560" rx="18" ry="28" ${W}/>
    <rect x="120" y="540" width="28" height="42" ${W}/>
    <path d="M0 745 H1000"/>
    <circle cx="280" cy="660" r="85" ${W}/><circle cx="280" cy="660" r="35" ${W}/>
    <circle cx="740" cy="660" r="85" ${W}/><circle cx="740" cy="660" r="35" ${W}/>
    <rect x="60" y="850" width="140" height="26" rx="10" ${W}/>
    <rect x="320" y="850" width="140" height="26" rx="10" ${W}/>
    <rect x="580" y="850" width="140" height="26" rx="10" ${W}/>
    <rect x="840" y="850" width="140" height="26" rx="10" ${W}/>
  `);

  let petals = '';
  for (let i = 0; i < 8; i++) petals += `<ellipse cx="500" cy="190" rx="62" ry="92" transform="rotate(${i * 45} 500 330)" ${W}/>`;
  add('bloem', 'Bloem', `
    <path ${W} d="M488 380 Q468 650 492 840 L512 840 Q490 650 512 380 Z"/>
    <path ${W} d="M484 680 Q380 570 290 610 Q380 700 486 705 Z"/>
    <path ${W} d="M506 590 Q620 480 712 520 Q630 610 504 618 Z"/>
    ${petals}
    <circle cx="500" cy="330" r="85" ${W}/>
    <circle cx="470" cy="315" r="12" ${K}/><circle cx="530" cy="315" r="12" ${K}/>
    <path d="M465 355 Q500 385 535 355"/>
    <rect x="340" y="820" width="320" height="50" rx="12" ${W}/>
    <path ${W} d="M365 870 L635 870 L605 985 L395 985 Z"/>
    <path ${W} d="M120 160 q30 -40 60 0 q30 -40 60 0" />
    ${star(820, 160, 55, 24)}
  `);

  const wings = `
    <path ${W} d="M500 450 C400 200 150 150 170 350 C180 470 350 500 500 480 Z"/>
    <path ${W} d="M500 500 C350 520 220 600 270 730 C320 820 450 700 500 560 Z"/>
    <circle cx="300" cy="330" r="55" ${W}/><circle cx="410" cy="410" r="25" ${W}/>
    <circle cx="350" cy="640" r="40" ${W}/>`;
  add('vlinder', 'Vlinder', `
    ${wings}
    <g transform="matrix(-1 0 0 1 1000 0)">${wings}</g>
    <path d="M490 305 Q450 220 400 195 M510 305 Q550 220 600 195"/>
    <circle cx="395" cy="190" r="16" ${W}/><circle cx="605" cy="190" r="16" ${W}/>
    <ellipse cx="500" cy="530" rx="32" ry="165" ${W}/>
    <circle cx="500" cy="335" r="42" ${W}/>
    <circle cx="485" cy="330" r="7" ${K}/><circle cx="515" cy="330" r="7" ${K}/>
    ${flower(150, 960, 1)}${flower(850, 960, 1)}
  `);

  add('raket', 'Raket', `
    ${star(150, 170, 50, 22)}${star(860, 260, 40, 18)}${star(170, 640, 36, 16)}${star(840, 720, 46, 20)}
    <circle cx="820" cy="110" r="55" ${W}/><ellipse cx="820" cy="110" rx="95" ry="22" transform="rotate(-20 820 110)"/>
    <path ${W} d="M395 470 L270 640 L285 725 L395 655 Z"/>
    <path ${W} d="M605 470 L730 640 L715 725 L605 655 Z"/>
    <path ${W} d="M430 690 Q440 830 500 920 Q560 830 570 690 Z"/>
    <path ${W} d="M465 690 Q472 790 500 840 Q528 790 535 690 Z"/>
    <path ${W} d="M500 110 C600 210 625 350 612 660 L388 660 C375 350 400 210 500 110 Z"/>
    <g clip-path="url(#rk)"><path d="M380 260 Q500 290 620 260 M380 560 H620"/></g>
    <circle cx="500" cy="395" r="68" ${W}/><circle cx="500" cy="395" r="44" ${W}/>
    <rect x="415" y="650" width="170" height="44" rx="12" ${W}/>
  `, `<clipPath id="rk"><path d="M500 110 C600 210 625 350 612 660 L388 660 C375 350 400 210 500 110 Z"/></clipPath>`);

  add('uil', 'Uil', `
    <rect x="80" y="845" width="840" height="60" rx="30" ${W}/>
    <path ${W} d="M305 400 L285 215 L415 310 Z"/>
    <path ${W} d="M695 400 L715 215 L585 310 Z"/>
    <ellipse cx="500" cy="560" rx="230" ry="290" ${W}/>
    <g clip-path="url(#ul)">
      <path d="M230 470 Q345 620 330 880 M770 470 Q655 620 670 880"/>
    </g>
    <ellipse cx="500" cy="690" rx="140" ry="135" ${W}/>
    <path d="M440 640 q20 22 40 0 M520 640 q20 22 40 0 M400 700 q20 22 40 0 M480 700 q20 22 40 0 M560 700 q20 22 40 0 M440 760 q20 22 40 0 M520 760 q20 22 40 0"/>
    <circle cx="410" cy="430" r="90" ${W}/><circle cx="410" cy="430" r="45" ${W}/><circle cx="418" cy="432" r="22" ${K}/>
    <circle cx="590" cy="430" r="90" ${W}/><circle cx="590" cy="430" r="45" ${W}/><circle cx="582" cy="432" r="22" ${K}/>
    <path ${W} d="M470 505 L530 505 L500 572 Z"/>
    <ellipse cx="430" cy="852" rx="42" ry="22" ${W}/><ellipse cx="570" cy="852" rx="42" ry="22" ${W}/>
    <path ${W} d="M880 150 a95 95 0 1 0 60 170 a75 75 0 1 1 -60 -170 Z"/>
    ${star(130, 140, 38, 16)}${star(230, 260, 26, 11)}
  `, `<clipPath id="ul"><ellipse cx="500" cy="560" rx="230" ry="290"/></clipPath>`);

  add('schildpad', 'Schildpad', `
    ${sun(860, 140, 55, false)}
    <path d="M0 760 H1000"/>
    <rect x="300" y="590" width="85" height="150" rx="38" ${W}/>
    <rect x="615" y="590" width="85" height="150" rx="38" ${W}/>
    <path ${W} d="M255 600 L170 640 L255 625 Z"/>
    <ellipse cx="830" cy="490" rx="95" ry="78" ${W}/>
    <circle cx="862" cy="468" r="14" ${K}/>
    <path d="M850 528 Q880 545 905 522"/>
    <path ${W} d="M250 600 Q260 330 500 320 Q740 330 750 600 Z"/>
    <g clip-path="url(#sp)">
      <polygon points="500,380 580,420 580,500 500,540 420,500 420,420" ${W}/>
      <path d="M500 380 L500 300 M580 420 L680 360 M580 500 L700 560 M500 540 L500 620 M420 500 L300 560 M420 420 L320 360"/>
    </g>
    <rect x="225" y="582" width="550" height="50" rx="25" ${W}/>
    ${flower(120, 900, 0.9)}${flower(880, 900, 0.9)}
  `, `<clipPath id="sp"><path d="M250 600 Q260 330 500 320 Q740 330 750 600 Z"/></clipPath>`);

  add('dino', 'Dino', `
    ${sun(140, 140, 60, false)}
    <path d="M0 850 H1000"/>
    <rect x="370" y="660" width="85" height="190" rx="35" ${W}/>
    <rect x="610" y="640" width="85" height="210" rx="35" ${W}/>
    <path ${W} d="M420 470 L440 410 L475 455 L500 390 L530 440 L570 385 L590 440 L630 395 L640 450 Z"/>
    <path ${W} d="M120 770 Q300 720 360 570 Q420 430 560 435 Q640 440 660 360 L680 250 Q700 170 790 170 Q880 175 880 250 Q880 305 800 312 L762 318 Q742 400 742 500 Q760 640 650 720 Q500 800 120 770 Z"/>
    <circle cx="825" cy="225" r="16" ${K}/>
    <path d="M820 285 Q850 295 868 278"/>
    <circle cx="480" cy="560" r="36" ${W}/><circle cx="590" cy="525" r="30" ${W}/><circle cx="545" cy="650" r="30" ${W}/><circle cx="680" cy="560" r="24" ${W}/>
    ${tree(170, 850, 0.9)}
  `);

  let mer = '';
  for (const x of [330, 410, 480, 550, 630]) mer += `<rect x="${x}" y="410" width="40" height="45" ${W}/>`;
  add('kasteel', 'Kasteel', `
    ${cloud(380, 200, 0.9)}
    <path ${W} d="M0 850 Q250 800 500 850 T1000 850 V1000 H0 Z"/>
    ${mer}
    <rect x="300" y="450" width="400" height="400" ${W}/>
    <path d="M250 160 V80"/><path ${W} d="M250 80 L330 102 L250 124 Z"/>
    <path d="M750 160 V80"/><path ${W} d="M750 80 L830 102 L750 124 Z"/>
    <rect x="180" y="350" width="140" height="500" ${W}/>
    <rect x="680" y="350" width="140" height="500" ${W}/>
    <path ${W} d="M160 355 L250 160 L340 355 Z"/>
    <path ${W} d="M660 355 L750 160 L840 355 Z"/>
    <path ${W} d="M228 520 V460 Q250 425 272 460 V520 Z"/>
    <path ${W} d="M728 520 V460 Q750 425 772 460 V520 Z"/>
    <path ${W} d="M228 680 V620 Q250 585 272 620 V680 Z"/>
    <path ${W} d="M728 680 V620 Q750 585 772 620 V680 Z"/>
    <circle cx="500" cy="545" r="40" ${W}/>
    <path ${W} d="M420 850 V690 Q500 590 580 690 V850 Z"/>
    <g clip-path="url(#ks)"><path d="M460 600 V850 M500 600 V850 M540 600 V850 M400 740 H600"/></g>
  `, `<clipPath id="ks"><path d="M420 850 V690 Q500 590 580 690 V850 Z"/></clipPath>`);

  add('robot', 'Robot', `
    <path d="M500 180 V115"/><circle cx="500" cy="98" r="20" ${W}/>
    <rect x="320" y="250" width="32" height="75" rx="10" ${W}/>
    <rect x="648" y="250" width="32" height="75" rx="10" ${W}/>
    <rect x="350" y="180" width="300" height="220" rx="30" ${W}/>
    <circle cx="430" cy="268" r="36" ${W}/><circle cx="430" cy="268" r="14" ${K}/>
    <circle cx="570" cy="268" r="36" ${W}/><circle cx="570" cy="268" r="14" ${K}/>
    <rect x="420" y="328" width="160" height="40" rx="8" ${W}/><path d="M460 328 V368 M500 328 V368 M540 328 V368"/>
    <rect x="470" y="400" width="60" height="42" ${W}/>
    <rect x="210" y="460" width="90" height="230" rx="40" ${W}/>
    <rect x="700" y="460" width="90" height="230" rx="40" ${W}/>
    <circle cx="255" cy="720" r="42" ${W}/><circle cx="745" cy="720" r="42" ${W}/>
    <rect x="360" y="755" width="90" height="140" rx="20" ${W}/>
    <rect x="550" y="755" width="90" height="140" rx="20" ${W}/>
    <rect x="330" y="880" width="150" height="55" rx="26" ${W}/>
    <rect x="520" y="880" width="150" height="55" rx="26" ${W}/>
    <rect x="300" y="440" width="400" height="320" rx="30" ${W}/>
    <rect x="390" y="490" width="220" height="140" rx="16" ${W}/>
    <path ${W} d="M500 605 C430 555 440 512 478 520 Q500 528 500 545 Q500 528 522 520 C560 512 570 555 500 605 Z"/>
    <circle cx="440" cy="690" r="20" ${W}/><circle cx="500" cy="690" r="20" ${W}/><circle cx="560" cy="690" r="20" ${W}/>
  `);

  add('ijsje', 'IJsje', `
    <circle cx="500" cy="330" r="112" ${W}/>
    <path d="M500 180 Q505 120 555 92"/>
    <circle cx="500" cy="200" r="38" ${W}/>
    <circle cx="395" cy="455" r="105" ${W}/>
    <circle cx="605" cy="455" r="105" ${W}/>
    <path d="M460 290 l14 12 M525 270 l-8 16 M555 335 l16 4 M440 350 l14 -8"/>
    <path ${W} d="M370 520 L500 930 L630 520 Z"/>
    <g clip-path="url(#ij)"><path d="M300 520 L700 920 M380 520 L780 920 M220 520 L620 920 M700 520 L300 920 M620 520 L220 920 M780 520 L380 920"/></g>
    <path ${W} d="M330 520 Q350 590 380 545 Q410 600 440 540 Q470 590 500 540 Q530 600 560 540 Q590 590 620 545 Q650 590 670 520 Z"/>
    ${star(150, 200, 40, 17)}${star(850, 260, 46, 20)}${star(820, 760, 34, 14)}${star(170, 720, 38, 16)}
  `, `<clipPath id="ij"><path d="M370 520 L500 930 L630 520 Z"/></clipPath>`);

  add('boot', 'Zeilboot', `
    ${sun(150, 170, 60)}
    <path d="M720 210 q30 -30 60 0 q30 -30 60 0 M780 300 q22 -22 44 0 q22 -22 44 0"/>
    <path ${W} d="M0 760 Q62 720 125 760 T250 760 T375 760 T500 760 T625 760 T750 760 T875 760 T1000 760 V1000 H0 Z"/>
    <path d="M0 880 Q62 840 125 880 T250 880 T375 880 T500 880 T625 880 T750 880 T875 880 T1000 880"/>
    <path ${W} d="M200 650 L800 650 L700 790 L300 790 Z"/>
    <path d="M500 650 V150"/>
    <path ${W} d="M500 150 L565 172 L500 194 Z"/>
    <path ${W} d="M500 210 L500 615 L760 615 Z"/>
    <path ${W} d="M500 250 L500 615 L290 615 Z"/>
    <circle cx="380" cy="718" r="22" ${W}/><circle cx="500" cy="718" r="22" ${W}/><circle cx="620" cy="718" r="22" ${W}/>
  `);

  let candles = '';
  for (const x of [420, 500, 580]) {
    candles += `<rect x="${x - 16}" y="290" width="32" height="125" rx="6" ${W}/>`;
    candles += `<path ${W} d="M${x} 205 Q${x + 30} 250 ${x} 275 Q${x - 30} 250 ${x} 205 Z"/>`;
  }
  let dots = '';
  for (const x of [290, 370, 450, 550, 630, 710]) dots += `<circle cx="${x}" cy="775" r="20" ${W}/>`;
  add('taart', 'Taart', `
    <ellipse cx="500" cy="880" rx="340" ry="55" ${W}/>
    <rect x="230" y="600" width="540" height="265" rx="20" ${W}/>
    <path ${W} d="M230 600 H770 V660 Q740 720 710 660 Q680 720 650 660 Q620 720 590 660 Q560 720 530 660 Q500 720 470 660 Q440 720 410 660 Q380 720 350 660 Q320 720 290 660 Q260 720 230 660 Z"/>
    ${dots}
    ${candles}
    <rect x="330" y="410" width="340" height="190" rx="20" ${W}/>
    <path ${W} d="M330 410 H670 V460 Q640 510 610 460 Q580 510 550 460 Q520 510 490 460 Q460 510 430 460 Q400 510 370 460 Q350 495 330 460 Z"/>
    ${star(500, 540, 38, 16)}
    <path ${W} d="M110 330 L170 300 L170 360 Z"/><path d="M170 330 L230 330"/>
    ${star(850, 170, 42, 18)}${star(140, 150, 30, 13)}
  `);

  // ---------- Generatoren ----------
  function mandala(seed) {
    const r = rng(seed);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const n = pick([6, 8, 10, 12]);
    const P = (a, rad) => [500 + rad * Math.sin(a), 500 - rad * Math.cos(a)];
    let s = `<circle cx="500" cy="500" r="470" ${W}/>`;
    let Ro = 470;
    let last = '';
    while (Ro > 120) {
      const band = 45 + r() * 45;
      const Ri = Math.max(70, Ro - band);
      let type = pick(['petals', 'circles', 'scallop', 'zigzag', 'spokes', 'petals', 'scallop']);
      if (type === last) type = pick(['circles', 'zigzag', 'petals']);
      last = type;
      const k = n * (Ro > 250 && r() < 0.6 ? 2 : 1);
      const off = r() < 0.5 ? 0 : Math.PI / k;
      const mid = (Ro + Ri) / 2;
      let o = '';
      if (type === 'petals') {
        const ry = (Ro - Ri) / 2 - 4;
        const rx = Math.min(ry * 0.6, ((Math.PI * mid) / k) * 0.45);
        for (let i = 0; i < k; i++) {
          const a = off + (i / k) * 360 * (Math.PI / 180);
          o += `<ellipse cx="500" cy="${f(500 - mid)}" rx="${f(rx)}" ry="${f(ry)}" transform="rotate(${f((a * 180) / Math.PI)} 500 500)" ${W}/>`;
        }
      } else if (type === 'circles') {
        const cr = Math.min((Ro - Ri) / 2 - 6, ((Math.PI * mid) / k) * 0.42);
        for (let i = 0; i < k; i++) {
          const [x, y] = P(off + (i / k) * Math.PI * 2, mid);
          o += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(cr)}" ${W}/>`;
          if (cr > 22) o += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(cr * 0.45)}" ${W}/>`;
        }
      } else if (type === 'scallop') {
        const half = Math.PI / k;
        const ctrl = 2 * (Ro - 6) - Ri * Math.cos(half);
        let [x0, y0] = P(off, Ri);
        let d = `M${f(x0)} ${f(y0)}`;
        for (let i = 0; i < k; i++) {
          const a1 = off + (i / k) * Math.PI * 2;
          const [cx, cy] = P(a1 + half, ctrl);
          const [x1, y1] = P(a1 + 2 * half, Ri);
          d += ` Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;
        }
        o += `<path ${W} d="${d} Z"/>`;
        if (Ro - Ri > 60) {
          for (let i = 0; i < k; i++) {
            const [x, y] = P(off + (i / k) * Math.PI * 2 + half, Ri + (Ro - Ri) * 0.4);
            o += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Math.min(14, (Ro - Ri) * 0.15))}" ${W}/>`;
          }
        }
      } else if (type === 'zigzag') {
        const pts = [];
        for (let i = 0; i < k; i++) {
          const a = off + (i / k) * Math.PI * 2;
          pts.push(P(a, Ro - 2), P(a + Math.PI / k, Ri + 2));
        }
        o += `<polygon points="${pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ')}" ${W}/>`;
      } else {
        for (let i = 0; i < k; i++) {
          const a = off + (i / k) * Math.PI * 2;
          const [x1, y1] = P(a, Ri);
          const [x2, y2] = P(a, Ro);
          o += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
        }
        const [x, y] = P(off + Math.PI / k, mid);
        if (Ro - Ri > 55) for (let i = 0; i < k; i++) {
          const [x3, y3] = P(off + (i + 0.5) / k * Math.PI * 2, mid);
          o += `<circle cx="${f(x3)}" cy="${f(y3)}" r="12" ${W}/>`;
        }
        void x; void y;
      }
      s += o + `<circle cx="500" cy="500" r="${f(Ri)}" ${W}/>`;
      Ro = Ri;
    }
    // Hartje van de mandala: een bloemetje of ster
    if (r() < 0.5) s += star(500, 500, Ro * 0.85, Ro * 0.4, n / 2 > 3 ? n / 2 : 5);
    else {
      for (let i = 0; i < 6; i++) {
        const [x, y] = P((i / 6) * Math.PI * 2, Ro * 0.45);
        s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Ro * 0.38)}" ${W}/>`;
      }
      s += `<circle cx="500" cy="500" r="${f(Ro * 0.32)}" ${W}/>`;
    }
    return svg(s);
  }

  function monster(seed) {
    const r = rng(seed);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const rr = (a, b) => a + r() * (b - a);
    const cx = 500;
    const ry = rr(200, 250);
    const cy = rr(470, 510);
    const rx = rr(190, 260);
    const shape = pick(['ellipse', 'blob', 'box', 'pear']);
    let bodyD;
    if (shape === 'ellipse') {
      bodyD = `M${f(cx - rx)} ${f(cy)} a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0 a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0 Z`;
    } else if (shape === 'box') {
      const c = Math.min(rx, ry) * 0.55;
      const x0 = cx - rx, x1 = cx + rx, y0 = cy - ry, y1 = cy + ry;
      bodyD = `M${f(x0 + c)} ${f(y0)} H${f(x1 - c)} Q${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + c)} V${f(y1 - c)} Q${f(x1)} ${f(y1)} ${f(x1 - c)} ${f(y1)} H${f(x0 + c)} Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - c)} V${f(y0 + c)} Q${f(x0)} ${f(y0)} ${f(x0 + c)} ${f(y0)} Z`;
    } else {
      const pts = [];
      const N = 10;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const down = (1 - Math.cos(a)) / 2; // 0 boven, 1 onder
        const sx = shape === 'pear' ? 0.7 + 0.4 * down : rr(0.88, 1.08);
        const sy = shape === 'pear' ? 1 : rr(0.9, 1.06);
        pts.push([cx + rx * sx * Math.sin(a), cy - ry * sy * Math.cos(a)]);
      }
      bodyD = smooth(pts);
    }
    const bottom = cy + ry;
    let back = '', front = '';

    // Benen
    const nLegs = pick([2, 2, 3, 4]);
    const legW = rr(55, 75);
    const legH = Math.min(rr(80, 130), 925 - bottom);
    for (let i = 0; i < nLegs; i++) {
      const x = nLegs === 1 ? cx : cx - rx * 0.5 + (i * rx) / (nLegs - 1);
      back += `<rect x="${f(x - legW / 2)}" y="${f(bottom - 80)}" width="${f(legW)}" height="${f(legH + 80)}" rx="${f(legW / 2)}" ${W}/>`;
      back += `<ellipse cx="${f(x)}" cy="${f(bottom + legH)}" rx="${f(legW * 0.9)}" ry="30" ${W}/>`;
    }

    // Armen
    const armDir = pick([1, -1]);
    const ang = rr(15, 40) * armDir;
    for (const side of [-1, 1]) {
      const ax = cx + side * (rx + 25), ay = cy + 30;
      back += `<ellipse cx="${f(ax)}" cy="${f(ay)}" rx="95" ry="34" transform="rotate(${f(-side * ang)} ${f(ax)} ${f(ay)})" ${W}/>`;
      const t = (ang * Math.PI) / 180;
      const hx = ax + side * 95 * Math.cos(t), hy = ay - 95 * Math.sin(t);
      back += `<circle cx="${f(hx)}" cy="${f(hy)}" r="38" ${W}/>`;
      if (r() < 0.5) {
        for (const d of [-1, 0, 1]) {
          const fa = Math.atan2(hy - ay, hx - ax) + d * 0.6;
          back += `<circle cx="${f(hx + 42 * Math.cos(fa))}" cy="${f(hy + 42 * Math.sin(fa))}" r="13" ${W}/>`;
        }
      }
    }

    // Bovenkant: hoorns, voelsprieten, oren of stekels
    const top = cy - ry;
    const topType = pick(['horns', 'antennae', 'ears', 'spikes', 'hair']);
    if (topType === 'horns') {
      for (const side of [-1, 1]) {
        const bx = cx + side * rx * 0.45;
        back += `<path ${W} d="M${f(bx - 32)} ${f(top + 70)} Q${f(bx - 10)} ${f(top - 40)} ${f(bx + side * 50)} ${f(top - 110)} Q${f(bx + side * 20)} ${f(top - 20)} ${f(bx + 32)} ${f(top + 70)} Z"/>`;
      }
    } else if (topType === 'antennae') {
      for (const side of [-1, 1]) {
        const bx = cx + side * rx * 0.3;
        const ex = bx + side * rr(40, 90), ey = top - rr(110, 170);
        back += `<path d="M${f(bx)} ${f(top + 40)} Q${f(bx)} ${f(ey + 40)} ${f(ex)} ${f(ey)}"/>`;
        back += `<circle cx="${f(ex)}" cy="${f(ey)}" r="30" ${W}/>`;
      }
    } else if (topType === 'ears') {
      for (const side of [-1, 1]) {
        const ex = cx + side * rx * 0.6, ey = top + 30;
        back += `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="55" ry="95" transform="rotate(${side * 30} ${f(ex)} ${f(ey)})" ${W}/>`;
        back += `<ellipse cx="${f(ex)}" cy="${f(ey - 10)}" rx="28" ry="60" transform="rotate(${side * 30} ${f(ex)} ${f(ey)})" ${W}/>`;
      }
    } else if (topType === 'spikes') {
      const nS = pick([3, 4, 5]);
      for (let i = 0; i < nS; i++) {
        const bx = cx - rx * 0.5 + (i * rx) / (nS - 1);
        back += `<polygon points="${f(bx - 40)},${f(top + 70)} ${f(bx)},${f(top - 80)} ${f(bx + 40)},${f(top + 70)}" ${W}/>`;
      }
    } else {
      back += `<path ${W} d="${puffy(cx, top + 20, rx * 0.55, 70, 7)}"/>`;
    }

    // Lichaam
    let body = `<path ${W} d="${bodyD}"/>`;
    // Buik of vlekken (geknipt binnen het lijf)
    let clip = '';
    if (r() < 0.5) {
      front += `<ellipse cx="${cx}" cy="${f(cy + ry * 0.45)}" rx="${f(rx * 0.5)}" ry="${f(ry * 0.38)}" ${W}/>`;
    }
    const nSpots = Math.floor(rr(2, 6));
    for (let i = 0; i < nSpots; i++) {
      const side = i % 2 ? 1 : -1;
      const sx = cx + side * rx * rr(0.6, 1.0);
      const sy = cy + ry * rr(-0.6, 0.6);
      clip += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(rr(22, 45))}" ${W}/>`;
    }
    front += `<g clip-path="url(#mb)">${clip}</g>`;

    // Ogen
    const nEyes = pick([1, 2, 2, 3]);
    const er = nEyes === 1 ? rr(70, 90) : nEyes === 2 ? rr(45, 62) : rr(36, 46);
    const ey = cy - ry * 0.32;
    const xs = nEyes === 1 ? [cx] : nEyes === 2 ? [cx - rx * 0.35, cx + rx * 0.35] : [cx - rx * 0.45, cx, cx + rx * 0.45];
    xs.forEach((x, i) => {
      const y = nEyes === 3 && i === 1 ? ey - 35 : ey;
      front += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(er)}" ${W}/>`;
      const px = x + rr(-0.3, 0.3) * er, py = y + rr(-0.1, 0.35) * er;
      front += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(er * 0.42)}" ${K}/>`;
      front += `<circle cx="${f(px - er * 0.14)}" cy="${f(py - er * 0.14)}" r="${f(er * 0.12)}" fill="#fff" stroke="none"/>`;
    });
    if (r() < 0.4) {
      xs.forEach((x) => {
        front += `<path d="M${f(x - er)} ${f(ey - er - 18)} Q${f(x)} ${f(ey - er - 45)} ${f(x + er)} ${f(ey - er - 18)}"/>`;
      });
    }

    // Mond
    const my = cy + ry * 0.12;
    const mw = rx * rr(0.45, 0.8);
    const mouth = pick(['grin', 'open', 'teeth', 'fangs']);
    if (mouth === 'grin') {
      front += `<path d="M${f(cx - mw)} ${f(my)} Q${cx} ${f(my + 110)} ${f(cx + mw)} ${f(my)}"/>`;
    } else {
      front += `<path ${W} d="M${f(cx - mw)} ${f(my)} Q${cx} ${f(my + 190)} ${f(cx + mw)} ${f(my)} Z"/>`;
      if (mouth === 'open') {
        front += `<path ${W} d="M${f(cx - mw * 0.4)} ${f(my + 70)} Q${cx} ${f(my + 30)} ${f(cx + mw * 0.4)} ${f(my + 70)} Q${cx} ${f(my + 95)} ${f(cx - mw * 0.4)} ${f(my + 70)} Z"/>`;
      } else {
        const nT = mouth === 'fangs' ? 2 : Math.max(3, Math.round(mw / 32));
        const tw = mouth === 'fangs' ? 18 : (mw * 1.5) / nT / 2;
        for (let i = 0; i < nT; i++) {
          const tx = mouth === 'fangs' ? cx + (i ? 1 : -1) * mw * 0.45 : cx - mw * 0.75 + ((i + 0.5) * mw * 1.5) / nT;
          front += `<polygon points="${f(tx - tw)},${f(my)} ${f(tx + tw)},${f(my)} ${f(tx)},${f(my + (mouth === 'fangs' ? 45 : 32))}" ${W}/>`;
        }
      }
    }
    // Blosjes
    if (r() < 0.5) {
      front += `<ellipse cx="${f(cx - rx * 0.62)}" cy="${f(my - 10)}" rx="28" ry="18" ${W}/><ellipse cx="${f(cx + rx * 0.62)}" cy="${f(my - 10)}" rx="28" ry="18" ${W}/>`;
    }
    // Achtergrond-sterretjes
    let bg = '';
    for (const [x, y] of [[90, 110], [910, 120], [80, 880], [920, 870]]) if (r() < 0.6) bg += star(x, y, 38, 16);

    return svg(bg + back + body + front, `<clipPath id="mb"><path d="${bodyD}"/></clipPath>`);
  }

  function landscape(seed) {
    const r = rng(seed);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const rr = (a, b) => a + r() * (b - a);
    const bez = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    let s = '';
    const sunLeft = r() < 0.5;
    s += sun(sunLeft ? 140 : 860, 150, 60, r() < 0.7);
    const nClouds = Math.floor(rr(1, 3.99));
    for (let i = 0; i < nClouds; i++) {
      const x = sunLeft ? rr(300, 750) : rr(60, 520);
      s += cloud(x, 140 + i * 90 + rr(0, 40), rr(0.7, 1.1));
    }
    if (r() < 0.35) {
      for (const rad of [400, 350, 300]) s += `<path d="M${500 - rad} 700 A${rad} ${rad} 0 0 1 ${500 + rad} 700"/>`;
    }
    // Verre heuvel
    const h1 = rr(540, 600);
    const a1 = h1 - rr(40, 140), b1 = h1 + rr(-60, 60), e1 = h1 + rr(-40, 40);
    s += `<path ${W} d="M0 ${f(h1)} C333 ${f(a1)} 667 ${f(b1)} 1000 ${f(e1)} V1000 H0 Z"/>`;
    // Bomen op de verre heuvel
    for (let i = 0; i < Math.floor(rr(0, 3)); i++) {
      const t = rr(0.08, 0.92);
      s += tree(t * 1000, bez(t, h1, a1, b1, e1) + 15, 0.45);
    }
    // Voorgrond
    const h2 = rr(720, 770);
    const a2 = h2 + rr(-60, 40), b2 = h2 + rr(-40, 60), e2 = h2 + rr(-30, 30);
    s += `<path ${W} d="M0 ${f(h2)} C333 ${f(a2)} 667 ${f(b2)} 1000 ${f(e2)} V1000 H0 Z"/>`;
    const gy = (x) => bez(x / 1000, h2, a2, b2, e2) + 10;

    const slots = [170, 420, 660, 860].sort(() => r() - 0.5);
    const main = pick(['house', 'house', 'tree', 'castle']);
    const mx = slots[0];
    if (main === 'house') s += house(mx, gy(mx), rr(1, 1.25));
    else if (main === 'castle') {
      const x = mx, g = gy(mx), S = 0.9;
      s += `<rect x="${f(x - 140 * S)}" y="${f(g - 300 * S)}" width="${f(80 * S)}" height="${f(300 * S)}" ${W}/>`;
      s += `<rect x="${f(x + 60 * S)}" y="${f(g - 300 * S)}" width="${f(80 * S)}" height="${f(300 * S)}" ${W}/>`;
      s += `<rect x="${f(x - 60 * S)}" y="${f(g - 220 * S)}" width="${f(120 * S)}" height="${f(220 * S)}" ${W}/>`;
      s += `<path ${W} d="M${f(x - 155 * S)} ${f(g - 300 * S)} L${f(x - 100 * S)} ${f(g - 400 * S)} L${f(x - 45 * S)} ${f(g - 300 * S)} Z"/>`;
      s += `<path ${W} d="M${f(x + 45 * S)} ${f(g - 300 * S)} L${f(x + 100 * S)} ${f(g - 400 * S)} L${f(x + 155 * S)} ${f(g - 300 * S)} Z"/>`;
      s += `<path ${W} d="M${f(x - 30 * S)} ${f(g)} V${f(g - 80 * S)} Q${f(x)} ${f(g - 120 * S)} ${f(x + 30 * S)} ${f(g - 80 * S)} V${f(g)} Z"/>`;
    } else s += tree(mx, gy(mx), rr(1, 1.2));
    for (const x of slots.slice(1, 1 + Math.floor(rr(1, 3.5)))) {
      s += pick(['tree', 'tree', 'bush']) === 'tree'
        ? tree(x, gy(x), rr(0.6, 0.85))
        : `<path ${W} d="${puffy(x, gy(x) - 45, 80, 55, 7)}"/>`;
    }
    // Bloemen vooraan
    const nF = Math.floor(rr(2, 6));
    for (let i = 0; i < nF; i++) {
      const x = 80 + ((i + rr(0.1, 0.9)) * 840) / nF;
      s += flower(x, rr(Math.max(gy(x) + 120, 880), 970), rr(0.6, 0.9));
    }
    if (r() < 0.4) s += `<path d="M760 290 q25 -25 50 0 q25 -25 50 0 M680 360 q18 -18 36 0 q18 -18 36 0"/>`;
    return svg(s);
  }

  const generators = [
    { id: 'mandala', title: 'Mandala', make: mandala },
    { id: 'monster', title: 'Monstertje', make: monster },
    { id: 'landschap', title: 'Landschap', make: landscape },
  ];

  return { lib, generators, rng };
})();
