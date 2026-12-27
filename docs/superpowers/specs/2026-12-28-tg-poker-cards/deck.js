(function (g) {
  var C = { ink: "#141821", red: "#a01420", paper: "#f8f5ee", gl: "#ecd29a", g: "#c79f55", gd: "#8b6527", blue: "#1d3d6e", wine: "#5d0f1a" };
  var SUIT = {
    s: "M50 3C55 22 92 40 92 65C92 79 82 87 72 87C63 87 56 82 53 74C54 85 59 92 68 96L32 96C41 92 46 85 47 74C44 82 37 87 28 87C18 87 8 79 8 65C8 40 45 22 50 3Z",
    h: "M50 95C46 78 7 58 7 30C7 15 18 6 29 6C40 6 48 14 50 25C52 14 60 6 71 6C82 6 93 15 93 30C93 58 54 78 50 95Z",
    d: "M50 2C57 22 71 38 87 50C71 62 57 78 50 98C43 78 29 62 13 50C29 38 43 22 50 2Z",
    c: "M50 4C62 4 71 13 71 24C71 31 68 37 63 41C67 38 71 37 75 37C87 37 95 46 95 57C95 69 86 77 75 77C65 77 57 72 53 63C54 81 59 91 68 96L32 96C41 91 46 81 47 63C43 72 35 77 25 77C14 77 5 69 5 57C5 46 13 37 25 37C29 37 33 38 37 41C32 37 29 31 29 24C29 13 38 4 50 4Z"
  };
  var FOOL = "M189.0 -0.2L225.5 9.2L313.0 28.8L339.7 36.5L352.4 75.5L351.5 76.7L343.5 78.9L342.0 78.5L325.5 50.5L323.5 48.4L299.5 45.8L250.5 42.5L249.8 43.5L253.5 50.3L246.9 51.0L330.9 150.5L339.0 216.0L344.2 259.5L343.0 260.9L295.0 271.5L255.5 233.1L216.5 271.5L181.5 263.5L203.5 211.0L213.5 182.3L220.0 160.5L216.4 155.5L219.6 151.0L216.4 147.5L220.5 138.5ZM202.0 13.0L201.4 13.5L201.9 16.5L230.3 140.0L228.5 145.5L272.9 153.5L229.9 156.0L230.4 158.5L217.5 199.8L194.9 257.0L212.5 261.2L214.5 260.6L248.7 226.5L248.0 225.5L244.0 225.8L232.1 230.5L240.1 221.0L243.0 218.8L256.5 220.1L298.0 261.2L333.0 253.6L333.6 252.5L318.8 227.5L314.0 219.8L298.9 212.5L300.0 211.9L317.5 212.0L330.0 228.5L331.0 228.7L323.5 165.3L322.0 164.3L309.0 162.4L304.0 157.2L300.0 158.3L290.5 156.0L300.0 155.6L304.5 150.4L309.5 155.6L320.0 154.0L320.8 153.0L238.2 55.5L218.0 40.0L217.4 32.5L215.2 29.5L219.5 29.9L221.3 36.0L227.0 39.6L229.5 40.2L236.6 40.0L232.3 32.5L233.0 31.3L264.0 34.3L302.4 36.5ZM353.0 80.9L377.5 81.7L389.0 80.6L390.0 81.5L395.5 130.5L396.8 175.0L395.5 175.5L376.5 162.5L343.4 136.5L318.1 113.0L332.6 99.0L344.4 84.0ZM357.5 87.3L386.0 151.5L387.5 153.0L385.7 123.5L381.4 90.5L379.5 89.4ZM348.0 91.9L335.5 112.0L374.3 150.5L380.0 155.8L381.0 156.0L380.6 154.5L350.5 95.5ZM119.0 97.3L120.5 97.8L140.0 119.5L158.0 137.0L178.4 154.5L204.8 174.0L205.5 175.5L190.5 217.9L172.6 261.0L171.0 261.6L148.0 256.6L148.4 271.0L147.5 272.4L126.8 267.5L104.8 259.5L93.5 212.5L89.1 194.0L88.0 194.1L86.5 196.2L84.4 193.5L78.3 213.0L70.5 230.0L51.6 246.0L34.5 265.8L28.0 262.6L26.1 261.0L26.8 258.5L33.9 242.5L43.2 224.5L40.3 201.5L33.7 174.5L53.0 153.0L74.8 132.0L96.2 114.0ZM401.5 103.8L421.4 119.0L441.5 136.5L460.5 155.2L477.7 175.0L471.1 201.0L468.1 224.0L480.7 249.5L485.1 260.0L484.9 261.5L477.0 266.0L466.5 253.2L457.7 244.0L441.0 230.1L435.0 218.0L428.0 197.8L426.0 198.7L424.0 196.6L423.1 197.0L422.6 204.0L418.9 208.5L413.4 231.5L406.5 259.5L384.5 267.5L368.0 271.7L363.0 272.0L363.8 257.0L363.0 256.5L353.0 258.7L351.9 258.0L347.6 204.0L340.2 149.5L340.8 148.0L343.5 146.6L374.6 170.5L404.0 189.8L404.7 176.5L404.5 155.5L402.7 122.5L400.8 105.0ZM255.5 243.9L292.5 279.9L354.5 266.3L355.6 267.5L354.7 281.0L355.5 282.1L407.5 267.9L407.9 269.0L393.8 306.0L407.9 322.0L380.4 346.0L381.5 347.6L395.0 356.3L395.0 357.8L362.5 371.7L324.9 386.5L279.5 401.8L256.5 408.8L254.5 408.7L186.5 386.5L146.5 370.7L116.0 357.5L116.5 356.3L131.0 346.5L103.4 322.0L117.5 306.0L108.9 287.0L103.3 268.5L104.5 268.0L133.5 277.6L155.5 282.2L156.8 281.0L155.8 267.5L156.5 266.2L219.0 279.9ZM23.5 265.9L31.3 271.0L32.3 297.0L5.6 310.0L0.5 312.4L-0.5 311.5L-0.4 277.5ZM487.5 265.9L511.9 277.5L511.9 312.0L511.0 312.6L506.0 310.1L479.0 297.0L480.2 271.0ZM20.5 275.0L7.5 281.5L7.5 300.0L8.5 300.5L11.0 299.3L25.7 292.0L25.0 277.6L22.0 275.2ZM490.0 274.9L486.2 277.5L485.8 292.0L500.5 299.3L503.0 300.5L503.8 299.5L503.8 281.5ZM312.0 303.2L276.8 361.0L273.6 373.0L274.5 373.0L282.0 361.3L307.0 358.7L322.5 355.9L334.0 347.5L343.7 339.0L353.5 328.4L357.7 317.0L359.5 309.1L350.7 319.0L345.0 323.1L323.5 309.3L322.6 309.5L329.2 320.0L321.5 340.4L309.9 320.5L314.8 305.5L314.5 304.2ZM158.0 308.9L158.4 329.0L188.2 355.5L229.3 361.0L237.5 373.6L234.9 362.0L213.0 344.0L211.8 344.5L207.5 355.5L206.5 355.7L198.4 342.5L200.5 334.4L190.5 327.2L171.0 327.9L165.0 320.2L159.1 309.5ZM318.0 312.0L316.8 319.0L319.8 328.0L320.8 328.0L322.6 319.0L319.3 312.5ZM204.5 337.8L203.6 341.5L205.5 346.9L206.5 347.2L207.7 341.5L205.9 338.5Z";
  function fool(cx, cy, w, attr) { var k = w / 512; return '<path fill-rule="evenodd" d="' + FOOL + '" transform="translate(' + (cx - w / 2) + " " + (cy - w * .4) + ") scale(" + k + ')" ' + attr + "/>"; }
  var RU = { J: "В", Q: "Д", K: "К", A: "Т", "10": "10" };
  function isRed(s) { return s === "h" || s === "d"; }
  function suit(s, x, y, w, extra) { var k = w / 100; return '<path d="' + SUIT[s] + '" transform="translate(' + (x - w / 2) + " " + (y - w / 2) + ") scale(" + k + ')" ' + (extra || "") + "/>"; }
  function mir(s) { return s + '<g transform="scale(-1 1)">' + s + "</g>"; }
  function f1(n) { return Math.round(n * 100) / 100; }
  function pol(r, a) { var t = a * Math.PI / 180; return [f1(r * Math.sin(t)), f1(-r * Math.cos(t))]; }
  function rays(cx, cy, r0, r1, r2, step, from, to, attr) {
    var d = "", i = 0;
    for (var a = from; a <= to + .01; a += step, i++) { var p = pol(r0, a), q = pol(i % 2 ? r1 : r2, a); d += "M" + f1(cx + p[0]) + " " + f1(cy + p[1]) + "L" + f1(cx + q[0]) + " " + f1(cy + q[1]); }
    return '<path d="' + d + '" ' + attr + "/>";
  }
  function rosette(cx, cy, r, lobes, turns, amp, attr) {
    var out = "";
    for (var k = 0; k < turns; k++) {
      var d = "", ph = k * 2 * Math.PI / turns;
      for (var i = 0; i <= 360; i++) { var t = i * Math.PI / 180, rr = r * (1 - amp + amp * Math.cos(lobes * t + ph)); d += (i ? "L" : "M") + f1(cx + rr * Math.cos(t)) + " " + f1(cy + rr * Math.sin(t)); }
      out += '<path d="' + d + 'Z" ' + attr + "/>";
    }
    return out;
  }
  function scales(x0, x1, y0, y1, r, attr) {
    var d = "", row = 0;
    for (var y = y0; y <= y1; y += r * .62, row++) for (var x = x0 + (row % 2 ? r : 0); x <= x1; x += r * 2) for (var k = 1; k <= 3; k++) { var q = r * k / 3; d += "M" + f1(x - q) + " " + f1(y) + "A" + f1(q) + " " + f1(q) + " 0 0 1 " + f1(x + q) + " " + f1(y); }
    return '<path d="' + d + '" ' + attr + "/>";
  }
  function pattern(s, id) {
    if (s === "s") { return '<pattern id="' + id + '" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L6 3L12 10M0 5L6 -2L12 5M0 15L6 8L12 15" fill="none" stroke="' + C.g + '" stroke-width="1.1"/></pattern>'; }
    if (s === "h") { return '<pattern id="' + id + '" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 8A6 6 0 0 1 12 8M3 8A3 3 0 0 1 9 8M-6 4A6 6 0 0 1 6 4M6 4A6 6 0 0 1 18 4M-3 4A3 3 0 0 1 3 4M9 4A3 3 0 0 1 15 4" fill="none" stroke="' + C.gl + '" stroke-width=".9"/></pattern>'; }
    if (s === "d") { return '<pattern id="' + id + '" width="10" height="16" patternUnits="userSpaceOnUse"><path d="M5 0L10 8L5 16L0 8Z M5 5L7 8L5 11L3 8Z" fill="none" stroke="' + C.gl + '" stroke-width=".9"/></pattern>'; }
    return '<pattern id="' + id + '" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M4.5 0V9M0 4.5H9" stroke="' + C.g + '" stroke-width=".7"/><circle cx="4.5" cy="4.5" r="1.9" fill="' + C.g + '"/></pattern>';
  }
  function face(o) {
    var L = 'fill="none" stroke="' + C.ink + '" stroke-linecap="round" stroke-linejoin="round" ';
    var w = o.w, s = "";
    s += '<path d="M' + -w + " -106L" + -w + " -80C" + -w + " -70 " + (-w * .62) + " -61 0 " + o.chin + "C" + (w * .62) + " -61 " + w + " -70 " + w + " -80L" + w + ' -106Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.5"/>';
    s += '<path d="M0 -106L0 ' + o.chin + "C" + (w * .62) + " -61 " + w + " -70 " + w + " -80L" + w + ' -106Z" fill="' + o.shade + '" opacity=".16"/>';
    s += mir("<path " + L + 'stroke-width="1.7" d="M4 ' + (o.brow + 1.5) + "C7 " + (o.brow - 1.5 + o.arch) + " 11 " + (o.brow - 2 + o.arch) + " " + (w - 2) + " " + (o.brow + 1) + '"/>');
    s += mir('<path fill="' + C.ink + '" d="M4 ' + (o.eye + .4) + "C6.5 " + (o.eye - 3.2) + " 11 " + (o.eye - 3) + " " + (w - 2.4) + " " + (o.eye - .6) + "C11 " + (o.eye + .2) + " 10.4 " + (o.eye + 2) + " 8.2 " + (o.eye + 2) + "C6.2 " + (o.eye + 2) + " 5.6 " + (o.eye + .8) + " 4 " + (o.eye + .4) + 'Z"/>');
    s += "<path " + L + 'stroke-width="1.4" d="M-3.4 ' + (o.brow + 2.5) + "L-3 " + (o.nose - 3) + "C-4.6 " + o.nose + " -2.6 " + (o.nose + 1.6) + " 0 " + (o.nose + 1.6) + "C2.2 " + (o.nose + 1.6) + " 3.6 " + (o.nose + .6) + " 3.4 " + (o.nose - 1) + '"/>';
    return s;
  }
  function lips(y, w, col) { return '<path fill="' + col + '" d="M' + -w + " " + y + "C" + (-w * .5) + " " + (y - 2.6) + " -1 " + (y - 2.6) + " 0 " + (y - 1.4) + "C1 " + (y - 2.6) + " " + (w * .5) + " " + (y - 2.6) + " " + w + " " + y + "C" + (w * .5) + " " + (y + 3) + " " + (-w * .5) + " " + (y + 3) + " " + -w + " " + y + 'Z"/>'; }
  function gem(x, y, r, col) { return '<path d="M' + x + " " + (y - r) + "L" + (x + r * .72) + " " + y + "L" + x + " " + (y + r) + "L" + (x - r * .72) + " " + y + 'Z" fill="' + col + '" stroke="' + C.gd + '" stroke-width=".8"/>'; }
  function halo(red) {
    var a = 'fill="none" stroke="' + C.g + '" ';
    return rays(0, -84, 40, 92, 78, 6, -96, 96, a + 'stroke-width=".9" opacity=".75"') + '<circle cx="0" cy="-84" r="39" ' + a + 'stroke-width="1"/><circle cx="0" cy="-84" r="36.6" ' + a + 'stroke-width=".5"/>';
  }
  function king(s) {
    var r = isRed(s), m = r ? C.red : C.ink, m2 = r ? C.ink : C.blue, pid = "pk" + s, o = "<defs>" + pattern(s, pid) + "</defs>";
    o += halo(r);
    o += '<g><path d="M-51 -128L-47.5 -118V-34H-54.5V-118Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.3"/><path d="M-51 -122V-34" stroke="' + C.ink + '" stroke-width=".8"/><path d="M-63 -36H-39V-31H-63Z" fill="' + C.g + '" stroke="' + C.gd + '" stroke-width=".8"/></g>';
    o += '<path d="M-14 -58C-34 -52 -62 -44 -69 -18L-73 4H73L69 -18C62 -44 34 -52 14 -58Z" fill="' + m + '"/>';
    o += '<clipPath id="km' + s + '"><path d="M-14 -58C-34 -52 -62 -44 -69 -18L-73 4H73L69 -18C62 -44 34 -52 14 -58Z"/></clipPath><g clip-path="url(#km' + s + ')">' + rays(0, -86, 30, 120, 120, 7.5, 105, 255, 'stroke="' + (r ? "#d8a05a" : "#8b6d3a") + '" stroke-width="1" fill="none"') + "</g>";
    o += '<path d="M-14 -58C-34 -52 -62 -44 -69 -18" fill="none" stroke="' + C.g + '" stroke-width="2.4"/><path d="M14 -58C34 -52 62 -44 69 -18" fill="none" stroke="' + C.g + '" stroke-width="2.4"/>';
    o += '<path d="M-24 -54L0 6L24 -54Z" fill="' + m2 + '"/><path d="M-24 -54L0 6L24 -54Z" fill="url(#' + pid + ')"/><path d="M-26 -54L0 10L26 -54" fill="none" stroke="' + C.gl + '" stroke-width="2.6"/>';
    o += mir('<path d="M15 -106H26V-62C26 -55 20 -52 15 -56Z" fill="' + m + '" stroke="' + C.ink + '" stroke-width="1"/><path d="M18.4 -104V-58M22.2 -104V-56" stroke="' + C.gl + '" stroke-width=".9"/>');
    o += face({ w: 16, chin: -56, brow: -96, arch: 0, eye: -90, nose: -79, shade: r ? C.red : C.g });
    o += '<path d="M-16.4 -84C-14 -78 -9 -75.4 -5 -75.4H5C9 -75.4 14 -78 16.4 -84V-52L11 -44V-36L5.5 -30L0 -20L-5.5 -30L-11 -36V-44L-16.4 -52Z" fill="' + m + '" stroke="' + C.ink + '" stroke-width="1"/>';
    o += '<path d="M-12.5 -72V-49M-8.4 -70V-38M-4.2 -66V-32M0 -64V-26M4.2 -66V-32M8.4 -70V-38M12.5 -72V-49" stroke="' + C.gl + '" stroke-width=".9" fill="none"/>';
    o += lips(-70.6, 4.6, r ? C.paper : C.red);
    o += mir('<path d="M0 -76.4C5 -78 11 -76 14.6 -70.6C9 -71 3 -72 0 -73.6Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.1"/>');
    o += '<path d="M-23 -112L-27 -130L-16.5 -120L-12.5 -134L-6 -121L0 -139L6 -121L12.5 -134L16.5 -120L27 -130L23 -112Z" fill="' + C.g + '" stroke="' + C.gd + '" stroke-width="1"/><path d="M0 -139L6 -121L12.5 -134L16.5 -120L27 -130L23 -112H0Z" fill="' + C.gd + '" opacity=".38"/>';
    o += '<path d="M-24 -112.5H24V-103H-24Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width="1"/>' + gem(0, -107.7, 4.2, m) + gem(-12, -107.7, 3, m2) + gem(12, -107.7, 3, m2);
    o += mir('<circle cx="27" cy="-131" r="2" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width=".7"/><circle cx="12.5" cy="-135" r="2" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width=".7"/>');
    return o;
  }
  function queen(s) {
    var r = isRed(s), m = r ? C.red : C.ink, m2 = r ? C.ink : C.blue, pid = "pq" + s, o = "<defs>" + pattern(s, pid) + "</defs>";
    o += halo(r);
    var plume = "";
    for (var i = -4; i <= 4; i++) { var h = 33 - Math.abs(i) * 2.6; plume += '<g transform="translate(0 -102) rotate(' + i * 15 + ')"><path d="M0 0C-5.4 ' + -h * .5 + " -4.8 " + -h * .86 + " 0 " + -h + "C4.8 " + -h * .86 + " 5.4 " + -h * .5 + ' 0 0Z" fill="' + (i % 2 ? C.gl : C.g) + '" stroke="' + C.gd + '" stroke-width=".9"/><path d="M0 -8V' + -(h - 5) + '" stroke="' + C.gd + '" stroke-width=".8"/></g>'; }
    o += plume;
    o += '<path d="M-24 -98C-30 -84 -30 -70 -23 -62C-17 -56 -12 -60 -12 -66V-100H12V-66C12 -60 17 -56 23 -62C30 -70 30 -84 24 -98C18 -112 -18 -112 -24 -98Z" fill="' + m + '" stroke="' + C.ink + '" stroke-width="1"/>';
    o += mir('<path d="M14.6 -96C22 -92 18 -86 25.5 -83M14.6 -86C21 -83 17.6 -76 24.6 -73M14.6 -76C20 -74 17 -67 22 -64" fill="none" stroke="' + C.gl + '" stroke-width="1.1" stroke-linecap="round"/>');
    o += '<path d="M-6 -66V-50C-22 -46 -46 -42 -60 -26L-66 4H66L60 -26C46 -42 22 -46 6 -50V-66Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.4"/>';
    o += '<path d="M0 -66H6V-50C22 -46 46 -42 60 -26L66 4H40C40 -20 20 -38 0 -46Z" fill="' + (r ? C.red : C.g) + '" opacity=".15"/>';
    o += '<path d="M-73 -34C-54 -38 -46 -26 -38 -18C-26 -10 -12 -14 0 -26C12 -14 26 -10 38 -18C46 -26 54 -38 73 -34V4H-73Z" fill="' + m + '"/><path d="M-73 -34C-54 -38 -46 -26 -38 -18C-26 -10 -12 -14 0 -26C12 -14 26 -10 38 -18C46 -26 54 -38 73 -34V4H-73Z" fill="url(#' + pid + ')"/><path d="M-73 -34C-54 -38 -46 -26 -38 -18C-26 -10 -12 -14 0 -26C12 -14 26 -10 38 -18C46 -26 54 -38 73 -34" fill="none" stroke="' + C.g + '" stroke-width="2.4"/>';
    var pearls = "";
    for (var a = -72; a <= 72; a += 14.4) { var p = pol(17, 180 - a); pearls += '<circle cx="' + p[0] + '" cy="' + f1(-55 + p[1] * .78) + '" r="2.3" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width=".8"/>'; }
    o += pearls + gem(0, -35, 5.4, m);
    o += face({ w: 13.6, chin: -58, brow: -93.5, arch: -1.6, eye: -87, nose: -76.6, shade: r ? C.red : C.g });
    o += mir('<path d="M9 -89.6L13 -92M7 -90.4L9.6 -93" stroke="' + C.ink + '" stroke-width="1" stroke-linecap="round"/>');
    o += lips(-69, 4.4, C.red);
    o += '<path d="M-13.6 -98C-10 -107 -4 -104 0 -100C4 -104 10 -107 13.6 -98L16 -108H-16Z" fill="' + m + '"/>';
    o += '<path d="M-23 -103C-12 -110 12 -110 23 -103L22 -97.5C12 -104 -12 -104 -22 -97.5Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width="1"/>' + gem(0, -105, 5.6, m2) + gem(-11, -103.6, 2.8, m) + gem(11, -103.6, 2.8, m);
    o += mir('<path d="M18.6 -62V-55" stroke="' + C.gd + '" stroke-width="1"/><path d="M18.6 -56L21.4 -49L18.6 -42L15.8 -49Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width=".8"/>');
    var fan = "";
    for (var k = 0; k < 7; k++) { var b = -36 + k * 12; fan += '<path d="M0 0L' + pol(40, b - 6).join(" ") + "A40 40 0 0 1 " + pol(40, b + 6).join(" ") + 'Z" fill="' + (k % 2 ? C.paper : m2) + '" stroke="' + C.g + '" stroke-width=".9"/>'; }
    fan += '<path d="M' + pol(30, -42).join(" ") + "A30 30 0 0 1 " + pol(30, 42).join(" ") + "M" + pol(26.5, -42).join(" ") + "A26.5 26.5 0 0 1 " + pol(26.5, 42).join(" ") + '" fill="none" stroke="' + C.g + '" stroke-width="1"/><circle r="4" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width=".9"/>';
    o += '<g transform="translate(49 -12) rotate(8)">' + fan + "</g>";
    return o;
  }
  function jack(s) {
    var r = isRed(s), m = r ? C.red : C.ink, m2 = r ? C.ink : C.blue, pid = "pj" + s, o = "<defs>" + pattern(s, pid) + "</defs>";
    o += halo(r);
    o += '<g><path d="M50 -96V4" stroke="' + C.gd + '" stroke-width="4.6"/><path d="M50 -96V4" stroke="' + C.gl + '" stroke-width="2.4"/><path d="M50 -136L55 -114L52.5 -98H47.5L45 -114Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.3"/><path d="M50 -134V-98" stroke="' + C.ink + '" stroke-width=".8"/><path d="M53 -108C62 -110 68 -104 69 -94C69 -86 62 -80 53 -82C57 -90 57 -100 53 -108Z" fill="' + C.paper + '" stroke="' + C.ink + '" stroke-width="1.3"/><path d="M47 -104L37 -110C39 -101 39 -92 37 -84L47 -90Z" fill="' + C.g + '" stroke="' + C.gd + '" stroke-width="1"/></g>';
    o += '<path d="M-12 -54C-30 -50 -52 -46 -60 -24L-66 4H66L60 -24C52 -46 30 -50 12 -54Z" fill="' + m2 + '"/>';
    o += '<path d="M-60 -24C-52 -46 -40 -48 -30 -50L-34 4H-66Z" fill="' + m + '"/><path d="M60 -24C52 -46 40 -48 30 -50L34 4H66Z" fill="' + m + '"/>';
    o += mir('<path d="M36 -48L41 4M44 -44L50 4M52 -38L58 4" stroke="' + C.g + '" stroke-width="1.4"/>');
    o += '<path d="M-30 -50L-34 4H34L30 -50Z" fill="url(#' + pid + ')"/>' + mir('<path d="M30 -50L34 4" stroke="' + C.gl + '" stroke-width="2.2"/>');
    var col = "";
    for (var i = -3; i <= 3; i++) { col += '<path d="M0 -70L' + pol(35, 180 - i * 20 + 10).map(function (v, n) { return n ? f1(v - 70) : v; }).join(" ") + "L" + pol(35, 180 - i * 20 - 10).map(function (v, n) { return n ? f1(v - 70) : v; }).join(" ") + 'Z" fill="' + (i % 2 ? C.paper : C.gl) + '" stroke="' + C.ink + '" stroke-width="1"/>'; }
    o += col;
    o += '<path d="M-26 -104C-29 -84 -28 -70 -25 -60H-12V-104H12V-60H25C28 -70 29 -84 26 -104Z" fill="' + m + '" stroke="' + C.ink + '" stroke-width="1"/>';
    o += mir('<path d="M15 -100V-62M18.6 -100V-62M22.2 -100V-62" stroke="' + C.gl + '" stroke-width=".9" fill="none"/>');
    o += face({ w: 14.4, chin: -57, brow: -94, arch: 0, eye: -88, nose: -77.4, shade: r ? C.red : C.g });
    o += lips(-69, 4.2, r ? C.red : "#7c2b2b");
    o += '<path d="M-14.4 -100H14.4V-97C9 -100 5 -96 0 -99C-5 -96 -9 -100 -14.4 -97Z" fill="' + m + '"/>';
    o += '<path d="M10 -112C26 -136 48 -134 62 -122C48 -124 36 -120 24 -106Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width="1.1"/><path d="M14 -110C28 -126 42 -128 58 -123M26 -121L30 -112M32 -125L37 -117M39 -127L44 -121" fill="none" stroke="' + C.gd + '" stroke-width=".9"/>';
    o += '<path d="M-31 -110C-32 -126 -14 -132 2 -131C20 -130 31 -122 30 -110Z" fill="' + m + '" stroke="' + C.ink + '" stroke-width="1"/><path d="M-26 -113C-24 -122 -12 -127 2 -126M-15 -113C-12 -119 -6 -122 4 -121" fill="none" stroke="' + C.gl + '" stroke-width="1"/>';
    o += '<path d="M-31 -111H30V-102.5H-31Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width="1"/>' + gem(-20, -106.8, 3, m2) + gem(-8, -106.8, 3, m) + gem(4, -106.8, 3, m2) + gem(16, -106.8, 4, m);
    return o;
  }
  var COURT = { J: jack, Q: queen, K: king };
  function court(rk, s) {
    var half = COURT[rk](s), id = "cl" + rk + s;
    var belt = '<g><path d="M-73 -5.5H73V5.5H-73Z" fill="' + C.gl + '" stroke="' + C.gd + '" stroke-width="1"/>';
    for (var x = -63; x <= 63; x += 14) { belt += '<path d="M' + x + " -4L" + (x + 5.4) + " 0L" + x + " 4L" + (x - 5.4) + ' 0Z" fill="' + (isRed(s) ? C.red : C.ink) + '"/>'; }
    belt += "</g>";
    return '<defs><clipPath id="' + id + '"><path d="M-73 -141H73V0H-73Z"/></clipPath></defs><g transform="translate(125 175)"><path d="M-73 -141H73V141H-73Z" fill="#fbf9f3"/><g clip-path="url(#' + id + ')">' + half + '</g><g transform="rotate(180)"><g clip-path="url(#' + id + ')">' + half + "</g></g>" + belt +
      '<path d="M-73 -141H73V141H-73Z" fill="none" stroke="' + C.g + '" stroke-width="2.2"/><path d="M-76.6 -144.6H76.6V144.6H-76.6Z" fill="none" stroke="' + C.g + '" stroke-width=".8"/></g>';
  }
  function ace(s) {
    var col = isRed(s) ? C.red : C.ink, o = '<g transform="translate(125 175)">', a = 'fill="none" stroke="' + C.g + '" ';
    var big = s === "s";
    o += rosette(0, 0, big ? 84 : 72, 12, 6, .16, a + 'stroke-width=".8"');
    o += '<circle r="' + (big ? 58 : 49) + '" fill="#fbf9f3" stroke="' + C.g + '" stroke-width="1.4"/><circle r="' + (big ? 54.6 : 45.8) + '" ' + a + 'stroke-width=".6"/>';
    o += rays(0, 0, big ? 87 : 75, big ? 92 : 79, big ? 97 : 83, 7.5, 0, 352.5, a + 'stroke-width="1.1"');
    o += suit(s, 0, big ? -3 : 0, big ? 86 : 66, 'fill="' + col + '"');
    if (big) {
      o += '<g transform="translate(0 -6)">' + rays(0, 12, 4, 30, 24, 15, -105, 105, 'stroke="' + C.gl + '" stroke-width="1" fill="none"') + "</g>" + gem(0, 6, 7.4, C.gl);
      o += '<text x="0" y="118" text-anchor="middle" font-family="Poiret One" font-size="16" letter-spacing="4" fill="' + C.ink + '" stroke="' + C.ink + '" stroke-width=".7">MAKNEMY</text>';
    }
    return o + "</g>";
  }
  var L = 84, R = 166, M = 125, Y = [66, 120.5, 175, 229.5, 284], PIP = {
    "2": [[M, Y[0]], [M, Y[4]]], "3": [[M, Y[0]], [M, Y[2]], [M, Y[4]]],
    "4": [[L, Y[0]], [R, Y[0]], [L, Y[4]], [R, Y[4]]], "5": [[L, Y[0]], [R, Y[0]], [M, Y[2]], [L, Y[4]], [R, Y[4]]],
    "6": [[L, Y[0]], [R, Y[0]], [L, Y[2]], [R, Y[2]], [L, Y[4]], [R, Y[4]]],
    "7": [[L, Y[0]], [R, Y[0]], [M, 120.5], [L, Y[2]], [R, Y[2]], [L, Y[4]], [R, Y[4]]],
    "8": [[L, Y[0]], [R, Y[0]], [M, 120.5], [L, Y[2]], [R, Y[2]], [M, 229.5], [L, Y[4]], [R, Y[4]]],
    "9": [[L, 66], [R, 66], [L, 138.7], [R, 138.7], [M, 175], [L, 211.3], [R, 211.3], [L, 284], [R, 284]],
    "10": [[L, 66], [R, 66], [M, 102.3], [L, 138.7], [R, 138.7], [L, 211.3], [R, 211.3], [M, 247.7], [L, 284], [R, 284]]
  };
  var DRAWN = { Q: "M15.6 49C20 40 21 30 21 17.6H37.4V49M9.6 58V49H44.4V58", "10": "M7.4 24.6L15.4 17.4V56.6M35.4 17.2C42 17.2 45.4 25 45.4 37S42 56.8 35.4 56.8S25.4 49 25.4 37S28.8 17.2 35.4 17.2Z" };
  function glyph(rk) {
    if (DRAWN[rk]) { return '<path d="' + DRAWN[rk] + '" fill="none" stroke="currentColor" stroke-width="6.2" stroke-linejoin="round" stroke-linecap="round"/>'; }
    return '<text x="27" y="57" text-anchor="middle" font-family="Poiret One" font-size="58" fill="currentColor" stroke="currentColor" stroke-width="4.4" stroke-linejoin="round">' + (RU[rk] || rk) + "</text>";
  }
  function mini(rk, s) {
    return '<svg class="pk-svg" viewBox="0 0 100 140" style="color:' + (isRed(s) ? C.red : C.ink) + '"><rect width="100" height="140" rx="10" fill="' + C.paper + '"/><g transform="translate(3 -5) scale(1.14)">' + glyph(rk) + "</g>" + suit(s, 63, 97, 58, 'fill="currentColor"') + '<rect x=".5" y=".5" width="99" height="139" rx="9.6" fill="none" stroke="rgba(60,44,16,.35)"/></svg>';
  }
  function index(rk, s) {
    var g1 = "<g>" + glyph(rk) + suit(s, 27, 82, 28, 'fill="currentColor"') + "</g>";
    return g1 + '<g transform="rotate(180 125 175)">' + g1 + "</g>";
  }
  function art(rk, s) {
    if (COURT[rk]) { return court(rk, s); }
    if (rk === "A") { return ace(s); }
    return PIP[rk].map(function (p) { var q = suit(s, 0, 0, 40, 'fill="currentColor"'); return '<g transform="translate(' + p[0] + " " + p[1] + ")" + (p[1] > 175.1 ? " rotate(180)" : "") + '">' + q + "</g>"; }).join("");
  }
  function card(rk, s) {
    return '<svg class="pk-svg" viewBox="0 0 250 350" style="color:' + (isRed(s) ? C.red : C.ink) + '"><rect width="250" height="350" rx="17" fill="' + C.paper + '"/>' + art(rk, s) + index(rk, s) + '<rect x=".75" y=".75" width="248.5" height="348.5" rx="16.4" fill="none" stroke="rgba(60,44,16,.35)" stroke-width="1.5"/></svg>';
  }
  function back() {
    var a = 'fill="none" stroke="' + C.g + '" ', o = '<svg class="pk-svg" viewBox="0 0 250 350"><defs><clipPath id="bkc"><rect x="22" y="22" width="206" height="306" rx="6"/></clipPath><radialGradient id="bkg" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#262a35"/><stop offset="1" stop-color="#0b0d13"/></radialGradient></defs><rect width="250" height="350" rx="17" fill="' + C.paper + '"/><rect x="11" y="11" width="228" height="328" rx="10" fill="url(#bkg)"/><g clip-path="url(#bkc)">' + scales(22 - 0, 236, 30, 390, 20.6, a + 'stroke-width="1.05" opacity=".72"') + "</g>";
    o += '<rect x="22" y="22" width="206" height="306" rx="6" ' + a + 'stroke-width="2"/><rect x="17" y="17" width="216" height="316" rx="8" ' + a + 'stroke-width=".8"/>';
    o += '<g transform="translate(125 175)"><path d="M0 -100L72 0L0 100L-72 0Z" fill="#0d1017" stroke="' + C.gl + '" stroke-width="2"/><path d="M0 -92L66.2 0L0 92L-66.2 0Z" ' + a + 'stroke-width=".8"/>' + rosette(0, 0, 50, 12, 6, .12, 'fill="none" stroke="' + C.gl + '" stroke-width=".8"') + '<circle r="37.5" fill="#0d1017" stroke="' + C.gl + '" stroke-width="1.4"/>' + rays(0, 0, 53, 60, 76, 180, 0, 180, 'fill="none" stroke="' + C.gl + '" stroke-width="1.2"') +
      fool(0, 0, 58, 'fill="' + C.gl + '"') + '</g></svg>';
    return o;
  }
  var uid = 0;
  function uniq(h) { var n = ++uid; return h.replace(/ id="([a-z0-9]+)"/gi, ' id="$1_' + n + '"').replace(/url\(#([a-z0-9]+)\)/gi, 'url(#$1_' + n + ')'); }
  g.PK = { fool: fool, C: C, SUIT: SUIT, RU: RU, isRed: isRed, suit: suit, card: function (r, k) { return uniq(card(r, k)); }, mini: mini, back: function () { return uniq(back()); }, art: art, rosette: rosette, rays: rays };
})(typeof window === "undefined" ? globalThis : window);
