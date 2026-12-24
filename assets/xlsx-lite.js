/* Reads .xlsx and .csv in the browser, with no external library. Returns [{name, rows:[[...]]}]. */
var SheetFile = (function () {
  'use strict';
  async function inflate(bytes) {
    var s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function unzip(buf) {
    var v = new DataView(buf), u = new Uint8Array(buf), end = buf.byteLength - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('الملف مش xlsx سليم');
    var n = v.getUint16(end + 10, true), p = v.getUint32(end + 16, true), files = {}, dec = new TextDecoder();
    for (var i = 0; i < n; i++) {
      var method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      var name = dec.decode(u.subarray(p + 46, p + 46 + nl));
      files[name] = { method: method, size: size, start: at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true) };
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async function (name) {
      var f = files[name]; if (!f) return null;
      var raw = u.subarray(f.start, f.start + f.size);
      return new DOMParser().parseFromString(dec.decode(f.method ? await inflate(raw) : raw), 'application/xml');
    };
  }
  function texts(el) { // skips phonetic hints
    return Array.from(el.getElementsByTagNameNS('*', 't')).filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join('');
  }
  function colNo(ref) { var c = 0; for (var i = 0; i < ref.length; i++) { var x = ref.charCodeAt(i) - 64; if (x < 1 || x > 26) break; c = c * 26 + x; } return c - 1; }
  async function xlsx(buf) {
    var get = await unzip(buf), wb = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels'), ss = await get('xl/sharedStrings.xml');
    if (!wb) throw new Error('الملف مش xlsx سليم');
    var shared = ss ? Array.from(ss.getElementsByTagNameNS('*', 'si')).map(texts) : [], map = {}, out = [];
    Array.from(rels.getElementsByTagNameNS('*', 'Relationship')).forEach(function (r) { map[r.getAttribute('Id')] = r.getAttribute('Target'); });
    for (var s of Array.from(wb.getElementsByTagNameNS('*', 'sheet'))) {
      var t = map[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')] || '';
      var doc = await get(t[0] === '/' ? t.slice(1) : 'xl/' + t); if (!doc) continue;
      var rows = [];
      Array.from(doc.getElementsByTagNameNS('*', 'row')).forEach(function (r, i) {
        var line = [], at = 0;
        Array.from(r.getElementsByTagNameNS('*', 'c')).forEach(function (c) {
          var ref = c.getAttribute('r'); if (ref) at = colNo(ref);
          var type = c.getAttribute('t'), v = c.getElementsByTagNameNS('*', 'v')[0], x = v ? v.textContent : '';
          line[at++] = type === 's' ? shared[+x] || '' : type === 'inlineStr' ? texts(c) : type === 'e' ? '' : x;
        });
        rows[(+r.getAttribute('r') || i + 1) - 1] = line;
      });
      out.push({ name: s.getAttribute('name'), rows: Array.from(rows, function (r) { return Array.from(r || [], function (x) { return x || ''; }); }) });
    }
    return out;
  }
  function csv(text) {
    text = text.replace(/^\uFEFF/, '');
    var first = text.split('\n')[0], sep = [',', ';', '\t'].sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
    return [{ name: 'CSV', rows: rows }];
  }
  return {
    read: async function (file) {
      if (file.size > 15e6) throw new Error('الملف أكبر من 15 ميجا');
      if (/\.csv$/i.test(file.name)) return csv(await file.text());
      if (/\.xlsx$|\.xlsm$/i.test(file.name)) return xlsx(await file.arrayBuffer());
      throw new Error('الأنواع المدعومة: xlsx و csv');
    }, csv: csv
  };
})();
