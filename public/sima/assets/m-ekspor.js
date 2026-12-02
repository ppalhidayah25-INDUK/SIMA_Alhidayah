/* SIMA - Ekspor dan cetak daftar Santri / Alumni (khusus Super Admin).
   Tombol "Unduh Excel" dan "Cetak" muncul di bilah pencarian. Isi mengikuti pencarian, filter, dan urutan yang sedang dipilih.
   Unduh Excel memuat SEMUA kolom data dari server (alamat /ekspor); Cetak memakai kolom ringkas seperti tabel di layar. */
(function () {
  'use strict';
  var X = window.SIMA; if (!X || !X.listView) return;
  var h = X.h;

  // ---------- gaya cetak (putih, supaya hemat tinta) ----------
  var st = document.createElement('style');
  st.textContent = '.cetak{background:#fff;color:#111;padding:22px 24px;border-radius:12px}.cetak h2{margin:0 0 4px;color:#111;font-size:1.25rem}.cetak p{margin:0 0 12px;color:#444;font-size:.82rem}' +
    '.cetak table{width:100%;border-collapse:collapse;font-size:.8rem}.cetak th,.cetak td{color:#111;background:#fff;border:1px solid #b9c2bc;padding:6px 8px;text-align:left;vertical-align:top}' +
    '.cetak th{background:#e8efe9;font-weight:600;text-transform:none;letter-spacing:0;font-size:.78rem}.cetak tbody tr:hover td{background:#fff}.cetak .no{width:38px;text-align:right}' +
    '@media print{.cetak{padding:0;border-radius:0}.cetak tr{break-inside:avoid}.cetak thead{display:table-header-group}}';
  document.head.appendChild(st);

  // ---------- ambil seluruh data sesuai filter yang sedang aktif ----------
  function fetchAll(o, lv) {
    var s = lv.state, out = [], page = 1;
    function next() {
      var q = Object.assign({}, o.base || {}, s.f, { q: s.q, page: page, size: 100, urut: s.urut, arah: s.arah });
      return X.api('GET', o.endpoint + X.qs(q)).then(function (d) {
        out = out.concat(d.rows || []);
        if (out.length < d.total && (d.rows || []).length && page < 200) { page++; return next(); }
        return out;
      });
    }
    return next();
  }
  function text(v) { if (v == null) return ''; if (typeof v === 'object') return (v.textContent || '').replace(/\s+/g, ' ').trim(); return String(v); }
  // kolom yang diekspor = kolom tabel di layar (tanpa No/Foto/Aksi) + beberapa isian umum bila ada di data
  function buildColumns(o, rows) {
    var cols = [];
    (o.cols || []).forEach(function (c) {
      if (c.t === 'No' || c.t === 'Foto' || c.t === 'Aksi' || c.act || /c-no/.test(c.cls || '')) return;
      cols.push({ t: c.t, get: function (r, i) { return text(c.f ? c.f(r, i) : r[c.k]); } });
    });
    var have = cols.map(function (c) { return c.t.toLowerCase(); }).join('|'), r0 = rows[0] || {};
    [['asrama', 'Asrama', 'asrama'], ['tahun_masuk', 'Tahun masuk', 'tahun masuk'], ['tahun_keluar', 'Tahun keluar', 'tahun keluar'], ['jenis_kelamin', 'Jenis kelamin', 'jenis kelamin']].forEach(function (e) {
      if (r0[e[0]] != null && have.indexOf(e[2]) < 0) cols.push({ t: e[1], get: function (r) { return e[0] === 'jenis_kelamin' ? (X.JK[r[e[0]]] || '') : text(r[e[0]]); } });
    });
    return cols;
  }

  // ---------- pembuat berkas .xlsx (zip tanpa kompresi) ----------
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cd = [], off = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      var ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      parts.push(new Uint8Array(lh.buffer), name, data); cd.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    });
    var cdSize = cd.reduce(function (s, p) { return s + p.length; }, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [new Uint8Array(end.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function xlsx(sheetName, head, body) {
    var widths = head.map(function (t, i) { var m = t.length; body.forEach(function (r) { if (r[i] && r[i].length > m) m = r[i].length; }); return Math.min(42, Math.max(8, m + 2)); });
    var cell = function (ref, v, s) { return '<c r="' + ref + '" t="inlineStr"' + (s ? ' s="' + s + '"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>'; };
    var rows = '<row r="1">' + head.map(function (t, i) { return cell(colName(i) + '1', t, 1); }).join('') + '</row>';
    body.forEach(function (r, ri) { rows += '<row r="' + (ri + 2) + '">' + r.map(function (v, i) { return v === '' ? '' : cell(colName(i) + (ri + 2), v); }).join('') + '</row>'; });
    var last = colName(head.length - 1) + (body.length + 1);
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
      widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + rows + '</sheetData><autoFilter ref="A1:' + last + '"/></worksheet>';
    var ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships';
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + rel + '"><sheets><sheet name="' + esc(sheetName).slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A6B47"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }
    ]);
  }

  // ---------- tombol ----------
  function stamp() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addTools(o, lv) {
    var isSantri = o.endpoint === '/santri', kel = (o.base && o.base.kelompok) || '';
    var judul = (isSantri ? 'Data Santri' : 'Data Alumni') + (kel ? ' ' + kel.charAt(0).toUpperCase() + kel.slice(1) : '');
    function siap(aksi) {
      return function (ev) {
        var b = ev.currentTarget, label = b.textContent; b.disabled = true; b.textContent = 'Menyiapkan…';
        fetchAll(o, lv).then(function (rows) {
          if (!rows.length) { X.toast('Tidak ada data untuk diproses.', true); return; }
          aksi(rows, buildColumns(o, rows));
        }).catch(function (e) { X.toast(e.message || 'Gagal menyiapkan data.', true); })
          .then(function () { b.disabled = false; b.textContent = label; });
      };
    }
    var bx = h('button', { class: 'btn btn--ghost', type: 'button', text: 'Unduh Excel', onclick: function (ev) {
      var b = ev.currentTarget, label = b.textContent, s = lv.state; b.disabled = true; b.textContent = 'Menyiapkan…';
      // server mengirim SEMUA kolom data sesuai pencarian dan filter yang sedang aktif, dan mencatatnya di Aktivitas Sistem
      X.api('GET', o.endpoint + '/ekspor' + X.qs(Object.assign({}, o.base || {}, s.f, { q: s.q, urut: s.urut, arah: s.arah }))).then(function (d) {
        if (!d.rows || !d.rows.length) { X.toast('Tidak ada data untuk diunduh.', true); return; }
        var blob = xlsx(judul, d.kolom, d.rows), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = judul.toLowerCase().replace(/\s+/g, '-') + '-' + stamp() + '.xlsx'; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); X.toast('Berkas Excel diunduh (' + d.rows.length + ' baris, ' + d.kolom.length + ' kolom).');
      }).catch(function (e) { X.toast(e.message || 'Gagal menyiapkan data.', true); })
        .then(function () { b.disabled = false; b.textContent = label; });
    } });
    var bp = h('button', { class: 'btn btn--ghost', type: 'button', text: 'Cetak', onclick: siap(function (rows, cols) {
      var tbl = h('table', null, h('thead', null, h('tr', null, h('th', { class: 'no', text: 'No' }), cols.map(function (c) { return h('th', { text: c.t }); }))),
        h('tbody', null, rows.map(function (r, i) { return h('tr', null, h('td', { class: 'no', text: String(i + 1) }), cols.map(function (c) { return h('td', { text: c.get(r, i) }); })); })));
      var sheet = h('div', { class: 'cetak' }, h('h2', { text: judul + ' — Pondok Pesantren Alhidayah Induk' }), h('p', { text: rows.length + ' baris · dicetak ' + X.fmtTime(Date.now()) + ' oleh ' + X.S.user.nama }), tbl);
      X.modal(judul, [sheet], function (close) {
        return [X.btn('Tutup', close, { ghost: true }), X.btn('Cetak', function () {
          document.body.classList.add('printing'); window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); }, { once: true }); window.print();
        })];
      }, { wide: true });
    }) });
    var bar = lv.el.querySelector('.lv__bar'); if (bar) { bar.appendChild(bx); bar.appendChild(bp); }
  }
  var orig = X.listView;
  X.listView = function (o) {
    var lv = orig.apply(this, arguments);
    try { if (X.S.user && X.S.user.role === 'super_admin' && /^\/(santri|alumni)$/.test(o.endpoint)) addTools(o, lv); } catch (e) { }
    return lv;
  };
})();
