(function (g) {
  var C = { ink: "#141821", red: "#a01420", paper: "#f8f5ee", gl: "#ecd29a", g: "#c79f55", gd: "#8b6527", blue: "#1d3d6e", wine: "#5d0f1a" };
  var SUIT = {
    s: "M50 3C55 22 92 40 92 65C92 79 82 87 72 87C63 87 56 82 53 74C54 85 59 92 68 96L32 96C41 92 46 85 47 74C44 82 37 87 28 87C18 87 8 79 8 65C8 40 45 22 50 3Z",
    h: "M50 95C46 78 7 58 7 30C7 15 18 6 29 6C40 6 48 14 50 25C52 14 60 6 71 6C82 6 93 15 93 30C93 58 54 78 50 95Z",
    d: "M50 2C57 22 71 38 87 50C71 62 57 78 50 98C43 78 29 62 13 50C29 38 43 22 50 2Z",
    c: "M50 4C62 4 71 13 71 24C71 31 68 37 63 41C67 38 71 37 75 37C87 37 95 46 95 57C95 69 86 77 75 77C65 77 57 72 53 63C54 81 59 91 68 96L32 96C41 91 46 81 47 63C43 72 35 77 25 77C14 77 5 69 5 57C5 46 13 37 25 37C29 37 33 38 37 41C32 37 29 31 29 24C29 13 38 4 50 4Z"
  };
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
  var uid = 0;
  function uniq(h) { var n = ++uid; return h.replace(/ id="([a-z0-9]+)"/gi, ' id="$1_' + n + '"').replace(/url\(#([a-z0-9]+)\)/gi, 'url(#$1_' + n + ')'); }
  g.PK = { card: function (r, k) { return uniq(card(r, k)); }, mini: mini };
})(typeof window === "undefined" ? globalThis : window);
