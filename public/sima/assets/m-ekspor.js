/* SIMA - Ekspor dan cetak daftar Santri / Alumni (khusus Super Admin).
   Tombol "Unduh Excel" dan "Cetak" muncul di bilah pencarian. Isi mengikuti pencarian, filter, dan urutan yang sedang dipilih.
   Unduh Excel memuat SEMUA kolom data dari server (alamat /ekspor); Cetak memakai kolom ringkas seperti tabel di layar. */
(function () {
  'use strict';
  var X = window.SIMA; if (!X || !X.listView) return;
  var h = X.h;

  // ---------- gaya & cetak format surat (sama dengan Laporan Keamanan/Keuangan) ----------
  function injectSuratCss() {
    if (window.__suratCss) return; window.__suratCss = true;
    var css = '.surat{background:#fff;color:#111;font:15px/1.65 "Times New Roman",Times,serif;padding:28px 34px;max-width:820px;margin:0 auto;border:1px solid #d9d9d9}.surat *{color:#111}.surat__kop{display:flex;align-items:center;gap:16px;border-bottom:3px solid #111;padding-bottom:10px;margin-bottom:18px}.surat__kop img{width:78px;height:78px;object-fit:contain}.surat__kop div{flex:1;text-align:center}.surat__kop b{display:block;font-size:1.35em;letter-spacing:.3px}.surat__kop small{display:block;font-size:.85em;line-height:1.4}.surat h2{text-align:center;font-size:1.1em;margin:0;text-decoration:underline;text-transform:uppercase}.surat__no{text-align:center;margin:2px 0 16px}.surat table.sf{border-collapse:collapse;width:100%;margin:6px 0}.surat table.sf td{padding:2px 4px;vertical-align:top}.surat table.sf td:first-child{width:34%}.surat table.sf td:nth-child(2){width:14px}.surat .dots{display:inline-block;min-width:60%;border-bottom:1px dotted #111}.surat p{margin:10px 0;text-align:justify}.surat__ttd{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;margin-top:22px;text-align:center}.surat__ttd>div{min-height:118px}.surat__ttd>.mid{grid-column:1/-1;min-height:90px}.surat__note{max-width:820px;margin:0 auto 10px}#surat-print{display:none}@media print{body.printing-surat>*:not(#surat-print){display:none !important}body.printing-surat #surat-print{display:block !important;position:static !important}html,body.printing-surat{background:#fff !important}#surat-print .surat{border:0;padding:14mm 16mm;max-width:none;font-size:12.5px;line-height:1.5;margin:0}#surat-print .surat__kop img{width:64px;height:64px}#surat-print .surat p{margin:7px 0}#surat-print .surat__ttd{margin-top:14px}#surat-print .surat__ttd>div{min-height:80px}#surat-print .surat__ttd>.mid{min-height:70px}@page{size:A4;margin:0}}.surat table.lap{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0;table-layout:auto}.surat table.lap th,.surat table.lap td{border:1px solid #111;padding:3px 5px;text-align:left;vertical-align:top;word-break:break-word;color:#111;background:none}.surat table.lap th{background:#eee;font-weight:700}.surat table.lap thead{display:table-header-group}.surat table.lap tr{break-inside:avoid}.surat__sign{margin:18px 0 0 58%;text-align:center}.surat__sign{break-inside:avoid}.surat--lap h2{margin-bottom:2px}.surat--lap .surat__no{margin-bottom:12px}@media print{#surat-print .surat table.lap{font-size:10.5px}}.surat__scroll{overflow-x:auto}@media print{#surat-print .surat__scroll{overflow:visible}}.surat table.lap td.nw{white-space:nowrap}';
    // Situs memakai CSP: elemen <style> sisipan diblokir, jadi pakai stylesheet konstruktif (CSSStyleSheet) yang diizinkan.
    try { var sh = new CSSStyleSheet(); sh.replaceSync(css); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sh]); return; } catch (e) { }
    var st = document.createElement('style'); st.id = 'surat-css'; st.textContent = css; document.head.appendChild(st);
  }
  // Pilihan orientasi kertas cetak (diingat di browser): otomatis / A4 potret / A4 lanskap.
  function oriSelect() {
    var s = h('select', { 'aria-label': 'Orientasi kertas cetak' }, h('option', { value: '', text: 'Kertas: otomatis' }), h('option', { value: 'potret', text: 'A4 Potret' }), h('option', { value: 'lanskap', text: 'A4 Lanskap' }));
    try { s.value = localStorage.getItem('sima_ori') || ''; } catch (e) { }
    s.addEventListener('change', function () { try { localStorage.setItem('sima_ori', s.value); } catch (e) { } }); return s;
  }
  // Cetak lewat salinan surat yang ditaruh langsung di <body> (tidak bergantung pada jendela modal); margin kertas 0 agar tanpa header/footer browser.
  function cetakSurat(node, orient) {
    injectSuratCss(); var w = document.createElement('div'); w.id = 'surat-print'; w.appendChild(node.cloneNode(true)); document.body.appendChild(w); document.body.classList.add('printing-surat');
    var land = null; // laporan dengan banyak kolom dicetak A4 mendatar
    if ((orient || (node.classList.contains('surat--wide') ? 'lanskap' : 'potret')) === 'lanskap') { try { land = new CSSStyleSheet(); land.replaceSync('@page{size:A4 landscape;margin:0}'); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([land]); } catch (e) { land = null; } }
    var done = function () { document.body.classList.remove('printing-surat'); if (w.parentNode) w.parentNode.removeChild(w); if (land) { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function (s) { return s !== land; }); land = null; } window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); setTimeout(function () { window.print(); if (!/Firefox/.test(navigator.userAgent)) setTimeout(done, 400); }, 80);
  }
  function letterNode(judul, kel, rows, cols, ident) {
    ident = ident || {}; var idn = ident.nama || 'Pondok Pesantren Alhidayah Induk', alm = [ident.alamat, ident.kontak].filter(Boolean).join(' \u00b7 '), logo = h('img', { src: '/logo.png', alt: '', onerror: function () { this.remove(); } });
    var tbl = h('table', { class: 'lap' }, h('thead', null, h('tr', null, h('th', { text: 'No' }), cols.map(function (c) { return h('th', { text: c.t }); }))),
      h('tbody', null, rows.map(function (r, i) { return h('tr', null, h('td', { class: 'nw', text: String(i + 1) }), cols.map(function (c) { var v = c.get(r, i); return h('td', { class: /^(NIS|NISN|Tanggal|Tahun)/i.test(c.t) ? 'nw' : '', text: v }); })); })));
    return h('div', { class: 'surat surat--lap' + (cols.length >= 7 ? ' surat--wide' : '') },
      h('div', { class: 'surat__kop' }, logo, h('div', null, h('b', { text: idn.toUpperCase() }), alm ? h('small', { text: alm }) : null)),
      h('h2', { text: judul }), h('div', { class: 'surat__no', text: rows.length + ' data \u00b7 ' + X.fmtDate(X.today()) }),
      h('p', { text: 'Dengan hormat, berikut kami sampaikan ' + judul.toLowerCase() + ' ' + idn + ' sebanyak ' + rows.length + ' data sesuai pencarian dan filter yang dipilih. Rincian data tercantum pada tabel berikut.' }),
      h('div', { class: 'surat__scroll' }, tbl),
      h('p', { text: 'Demikian daftar ini disampaikan untuk dapat dipergunakan sebagaimana mestinya.' }),
      h('div', { class: 'surat__sign' }, h('div', { text: '..................., ' + X.fmtDate(X.today()) }), h('div', { text: 'Pengurus Pondok,' }), h('div', { style: 'height:56px' }), h('div', null, h('span', { class: 'dots', style: 'min-width:70%' }))));
  }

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
      injectSuratCss(); var ori = oriSelect();
      var kirim = function (ident) { var ln = letterNode(judul, kel, rows, cols, ident);
      X.modal(judul, [h('div', { class: 'tools tools--start' }, ori), ln], function (close) {
        return [X.btn('Cetak', function () { cetakSurat(ln, ori.value); }), X.btn('Tutup', close, { ghost: true })];
      }, { wide: true }); };
      // identitas pondok (nama, alamat, kontak) diambil dari Pengaturan Keamanan agar sama dengan surat lainnya
      X.api('GET', '/keamanan/ref').then(function (r) { kirim(r && r.identitas); }).catch(function () { kirim(null); });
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
