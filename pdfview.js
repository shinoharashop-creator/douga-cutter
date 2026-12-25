/* PDFビューアー部品（動画カッター用）
   中身は Scriptable の「PDFページ削除」と同じ編集画面。動画カッターの一覧から開くPDFを、
   閲覧（1列・画面幅いっぱい）で表示し、「編集」で元の道具（選択・範囲・間引き・削除・元に戻す・保存）を出す。
   Shadow DOM の中に置くので、スタイルやIDは動画カッターと混ざらない。
   PDFの表示は Mozilla の pdf.js（同じフォルダの pdf.min.js / pdf.worker.min.js）。PDFはどこにも送らない。 */
window.PdfView = function (HOST) {
  'use strict';
  const hostEl = document.createElement('div');
  hostEl.hidden = true;
  hostEl.dataset.theme = 'dark';
  hostEl.className = 'pdfview-host';
  document.body.appendChild(hostEl);
  const R = hostEl.attachShadow({ mode: 'open' });
  R.innerHTML = '<style>' + "\n/* VOICE: a quiet system utility, the way Apple's Preview feels\n   IDEA: a contact sheet beside the open document — pick frames in the strip, cut them out\n   PICTURE: the document itself, large, with its page strip on the left\n   COLOUR and TYPE: system greys, one blue for selection, red only for delete; the system font\n   LAYOUT: top bar, page strip + page view filling the screen, tool bar at the bottom */\n:host{display:block;color-scheme:light dark;--bg:#e5e5ea;--side:#f2f2f6;--bar:rgba(249,249,251,.94);--sheet:#fff;--ink:#1c1c1e;--sub:#6c6c72;--line:rgba(60,60,67,.2);--blue:#007aff;--red:#ff3b30;--ctl:rgba(118,118,128,.13);--seg:#fff;--shadow:0 0 0 .5px rgba(0,0,0,.12),0 2px 8px rgba(0,0,0,.12);--sw:80px}\n@media (prefers-color-scheme:dark){:host(:not([data-theme=light])){--bg:#0f0f11;--side:#1c1c1e;--bar:rgba(30,30,32,.94);--sheet:#2c2c2e;--ink:#f2f2f7;--sub:#9d9da4;--line:rgba(120,120,128,.36);--blue:#0a84ff;--red:#ff453a;--ctl:rgba(118,118,128,.26);--seg:#636366;--shadow:0 0 0 .5px rgba(255,255,255,.08),0 2px 10px rgba(0,0,0,.5)}}\n:host([data-theme=dark]){color-scheme:dark;--bg:#0f0f11;--side:#1c1c1e;--bar:rgba(30,30,32,.94);--sheet:#2c2c2e;--ink:#f2f2f7;--sub:#9d9da4;--line:rgba(120,120,128,.36);--blue:#0a84ff;--red:#ff453a;--ctl:rgba(118,118,128,.26);--seg:#636366;--shadow:0 0 0 .5px rgba(255,255,255,.08),0 2px 10px rgba(0,0,0,.5)}\n:host([data-theme=light]){color-scheme:light}\n*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}\n#app{background:var(--bg);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,\"Hiragino Sans\",\"Hiragino Kaku Gothic ProN\",\"Noto Sans JP\",\"Segoe UI\",Meiryo,sans-serif;-webkit-text-size-adjust:100%;-webkit-user-select:none;user-select:none}\nbutton{color:inherit}\nbutton,label.btn{font:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}\nbutton:disabled{opacity:.3;cursor:default}\n:focus-visible{outline:2px solid var(--blue);outline-offset:2px}\nsvg{display:block}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}\n\n\n#app{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;overscroll-behavior:none}\n#bar{flex:none;display:flex;align-items:center;gap:2px;padding:calc(env(safe-area-inset-top) + 4px) max(6px,env(safe-area-inset-right)) 4px max(6px,env(safe-area-inset-left));background:var(--bar);-webkit-backdrop-filter:saturate(1.8) blur(20px);backdrop-filter:saturate(1.8) blur(20px);border-bottom:.5px solid var(--line);z-index:8}\n.ib{width:44px;height:44px;border-radius:10px;color:var(--blue);flex:none}\n.ib svg{width:24px;height:24px}\n.ib:active,.tb:active{background:var(--ctl)}\n#ttl{flex:1;padding:0 6px;text-align:center;line-height:1.2;overflow:hidden}\n#fname{display:block;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#pcount{display:block;font-size:12px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}\n.tb{height:36px;padding:0 12px;border-radius:9px;color:var(--blue);font-weight:600;flex:none}\n#saveBtn{background:var(--blue);color:#fff;margin-left:4px}\n#app.empty .needdoc{visibility:hidden}\n#app:not(.empty) #bar{border-bottom-color:transparent}\n#ctl{flex:none;display:flex;align-items:center;gap:4px;padding:0 max(8px,env(safe-area-inset-right)) 4px max(4px,env(safe-area-inset-left));background:var(--bar);-webkit-backdrop-filter:saturate(1.8) blur(20px);backdrop-filter:saturate(1.8) blur(20px);border-bottom:.5px solid var(--line);z-index:8}\n#app.empty #ctl{display:none}\n#zoomBox{flex:1;display:flex;align-items:center;gap:8px;padding:0 8px;color:var(--sub)}\n#zoomBox svg{flex:none;width:14px;height:14px}\n#zoomBox svg.big{width:20px;height:20px}\n#zoom{flex:1;width:100%;height:30px;margin:0;accent-color:var(--blue)}\n\n\n#start{flex:1;display:none;overflow:auto;padding:28px max(20px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}\n#app.empty #start{display:flex}\n.intro{margin:auto;width:min(420px,100%);text-align:center}\n.hero{width:min(300px,86%);height:auto;margin:0 auto 18px}\n.intro h1{font-size:28px;line-height:1.1;margin:0 0 10px;letter-spacing:.01em}\n.intro>p{margin:0 auto 22px;color:var(--sub);font-size:15px;max-width:30em;-webkit-user-select:text;user-select:text}\nlabel.big{height:52px;padding:0 34px;border-radius:14px;background:var(--blue);color:#fff;font-size:17px;font-weight:600}\nlabel.big:active{filter:brightness(.92)}\n#startMsg{min-height:22px;margin:14px 0 0;color:var(--sub);font-size:14px}\n#start[data-state=error] #startMsg{color:var(--red)}\n#start[data-state=loading] label.big{display:none}\n#start[data-state=loading] #startMsg::before{content:\"\";display:block;width:28px;height:28px;margin:0 auto 10px;border:3px solid var(--ctl);border-top-color:var(--blue);border-radius:50%;animation:sp .8s linear infinite}\n.how{list-style:none;counter-reset:s;margin:26px auto 0;padding:14px 16px;max-width:340px;text-align:left;background:var(--ctl);border-radius:14px;font-size:14px}\n.how li{counter-increment:s;display:flex;gap:10px;align-items:center;padding:4px 0}\n.how li::before{content:counter(s);flex:none;width:22px;height:22px;border-radius:50%;background:var(--blue);color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center}\n@keyframes sp{to{transform:rotate(360deg)}}\n\n\n#work{flex:1;min-height:0;position:relative}\n#app.empty #work,#app.empty #tools{display:none}\n#thumbs{position:absolute;inset:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}\n#tIn{display:grid;grid-template-columns:repeat(var(--cols,3),minmax(0,1fr));grid-auto-rows:var(--th,175px);gap:4px;justify-content:center;padding:4px max(4px,env(safe-area-inset-right)) 72px max(4px,env(safe-area-inset-left))}\n.th{position:relative;min-width:0;cursor:pointer;-webkit-touch-callout:none}\n.tb0{position:absolute;inset:0}\n.pg{position:absolute;left:0;right:0;bottom:0;margin:0 auto;width:100%;height:100%;background:#fff;box-shadow:var(--shadow);container-type:size}\n.pg img{display:block;width:100%;height:100%;pointer-events:none;-webkit-user-drag:none}\n.num{position:absolute;left:50%;bottom:3px;transform:translateX(-50%);padding:0 .45em;border-radius:.75em;background:rgba(40,40,45,.62);color:#fff;font-size:11px;font-size:clamp(8px,10cqw,11px);line-height:1.45;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none}\n.th.sel .pg::before{content:\"\";position:absolute;inset:0;background:rgba(0,122,255,.14);box-shadow:inset 0 0 0 3px var(--blue)}\n.th.sel .num{background:var(--blue)}\n.th.sel .pg::after{content:\"\";position:absolute;right:3px;top:3px;width:clamp(14px,26%,22px);aspect-ratio:1;border-radius:50%;background:var(--blue) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M5.5 10.3l3 3 6-6.6' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") center/75% no-repeat;box-shadow:0 0 0 1.5px #fff}\n.th.anc .pg::before{content:\"\";position:absolute;inset:0;box-shadow:none;outline:3px dashed var(--blue);outline-offset:-3px;animation:anc 1s ease-in-out infinite alternate}\n.th.anc .num{background:var(--blue)}\n.th.anc .num::before{content:\"始点 \";font-weight:700}\n@keyframes anc{to{outline-color:transparent}}\n.pill{pointer-events:none;position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);min-height:36px;padding:4px 4px 4px 14px;border-radius:18px;background:var(--bar);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 0 0 .5px var(--line),0 4px 16px rgba(0,0,0,.14);font-size:13px;font-weight:600;white-space:nowrap}\n.pill.nob{padding-right:14px}\n.pill[hidden],#pillB[hidden]{display:none}\n#pillT{overflow:hidden;text-overflow:ellipsis}\n#pillB,#pillN{pointer-events:auto;height:28px;padding:0 12px;border-radius:14px;background:var(--ctl);color:var(--blue);flex:none}\n#pillN{background:var(--blue);color:#fff}\n#pillN[hidden]{display:none}\n#thin{position:absolute;left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));bottom:8px;z-index:7;display:flex;flex-direction:column;gap:8px;padding:10px 10px 9px;border-radius:16px;background:var(--bar);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 0 0 .5px var(--line),0 6px 24px rgba(0,0,0,.18)}\n#thin[hidden]{display:none}\n#thinT{font-size:13px;font-weight:600;text-align:center;font-variant-numeric:tabular-nums}\n.thinN{display:flex;gap:4px}\n.thinN button{flex:1 1 0;min-width:0;height:34px;border-radius:8px;background:var(--ctl);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.thinN button[aria-checked=true]{background:var(--blue);color:#fff}\n.thinR{display:flex;align-items:center;gap:4px}\n.thinR .seg button{height:30px;padding:0 10px;font-size:13px}\n#thinS,#thinX{height:34px;padding:0 8px;border-radius:9px;color:var(--blue);font-size:14px;font-weight:600;white-space:nowrap}\n#thinOK{margin-left:auto;height:34px;padding:0 16px;border-radius:17px;background:var(--blue);color:#fff;font-weight:700;white-space:nowrap}\n#app.thinning #tIn{padding-bottom:150px}\n#app.thinning #ind,#app.thinning #toast{display:none}\n@media (max-width:360px){.thinN button{font-size:12px}.thinR .seg button{padding:0 7px}#thinS,#thinX{padding:0 5px}#thinOK{padding:0 12px}}\n#ind{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:4;padding:4px 11px;border-radius:12px;background:rgba(28,28,30,.72);color:#fff;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;pointer-events:none;opacity:0;transition:opacity .3s}\n#ind.on{opacity:1}\n#toast{position:absolute;left:50%;bottom:12px;z-index:6;transform:translate(-50%,16px);display:flex;align-items:center;gap:6px;width:max-content;max-width:calc(100% - 16px);padding:8px 8px 8px 14px;border-radius:14px;background:rgba(28,28,30,.94);color:#fff;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}\n#toast.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}\n#toast span{white-space:normal}\n#toast button{flex:none;height:32px;padding:0 10px;border-radius:9px;color:#5eadff;font-weight:700}\n#toast.on~#ind{opacity:0}\n\n\n#tools{flex:none;display:flex;align-items:center;gap:8px;padding:7px max(10px,env(safe-area-inset-right)) calc(7px + env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:var(--bar);-webkit-backdrop-filter:saturate(1.8) blur(20px);backdrop-filter:saturate(1.8) blur(20px);border-top:.5px solid var(--line);z-index:8}\n.seg{flex:none;display:flex;padding:2px;border-radius:10px;background:var(--ctl)}\n.seg button{height:34px;padding:0 13px;border-radius:8px;font-size:14px;font-weight:500}\n.seg button[aria-checked=true]{background:var(--seg);font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.14)}\n#invBtn{height:38px;padding:0 10px;border-radius:9px;color:var(--blue);font-size:14px;font-weight:600}\n#delBtn{margin-left:auto;height:38px;padding:0 15px;border-radius:19px;background:var(--red);color:#fff;font-weight:700;gap:6px}\n#delBtn:disabled{background:var(--ctl);color:var(--sub);opacity:1}\n#delBtn svg{width:18px;height:18px}\n#delN{font-variant-numeric:tabular-nums}\n@media (max-width:360px){.seg button{padding:0 9px}#invBtn{padding:0 6px}#delBtn{padding:0 11px}}\n\n\n#dlg{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:24px;background:rgba(0,0,0,.38)}\n#dlg[hidden]{display:none}\n.card{width:min(330px,100%);padding:20px 16px 14px;border-radius:16px;background:var(--sheet);text-align:center;box-shadow:0 14px 44px rgba(0,0,0,.3)}\n.card h2{margin:0 0 6px;font-size:17px;line-height:1.3}\n#dlgP{margin:0 0 14px;color:var(--sub);font-size:14px;white-space:pre-line;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}\n#dlgIn{display:block;width:100%;height:44px;margin:0 0 14px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:16px}\n#dlgIn[hidden],#dlgP[hidden],#dlgSp[hidden]{display:none}\n#dlgSp{width:30px;height:30px;margin:4px auto 14px;border:3px solid var(--ctl);border-top-color:var(--blue);border-radius:50%;animation:sp .8s linear infinite}\n#dlgB{display:flex;gap:8px}\n#dlgB:empty{display:none}\n#dlgB button{flex:1;height:44px;border-radius:11px;background:var(--ctl);color:var(--blue);font-weight:600}\n#dlgB .pri{background:var(--blue);color:#fff}\n#dlgB.stack{flex-direction:column}\n#dlgB.stack button{flex:none;height:auto;min-height:44px;padding:9px 12px;white-space:normal;overflow-wrap:anywhere;line-height:1.3}\n#file{position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0}\n\n/* 動画カッターの中での表示：黒い背景、閲覧モード、戻るボタン */\n:host([data-theme=dark]){--bg:#000;--side:#000;--bar:rgba(16,16,18,.94)}\n#app.view #ctl,#app.view #tools,#app.view #pill,#app.view #thin{display:none!important}\n#app.view #tIn{padding-bottom:calc(20px + env(safe-area-inset-bottom))}\n#app.view #ind{bottom:calc(12px + env(safe-area-inset-bottom))}\n#app.view .th{cursor:default}\n#backBtn svg{width:26px;height:26px}\n#editTgl{margin-left:2px}\n#work.moving{will-change:transform}\n#bar{touch-action:none}\n#ttl{cursor:pointer}\n.hero,.intro h1,.intro>p:not(#startMsg),#start label.big,.how{display:none!important}\n#saveAsBtn{margin-left:4px}\n/* 右のスクロールバー：大きめ。スクロールすると出て、つかんで上下に動かせる（動かす間はページの番号） */\n#thumbs{scrollbar-width:none}\n#thumbs::-webkit-scrollbar{display:none}\n.fs{position:absolute;right:max(0px,env(safe-area-inset-right));top:8px;z-index:5;width:22px;pointer-events:none;opacity:0;transition:opacity .25s}\n.fs.on{opacity:1}\n.fs::before{content:'';position:absolute;right:4px;top:0;bottom:0;width:8px;border-radius:4px;background:rgba(127,127,135,.16)}\n.fsT{position:absolute;left:0;right:0;top:0;touch-action:none;cursor:grab}\n.fs.on .fsT{pointer-events:auto}\n.fsT::before{content:'';position:absolute;right:4px;top:0;bottom:0;width:8px;border-radius:4px;background:rgba(120,120,128,.8);box-shadow:0 0 0 1px rgba(255,255,255,.55)}\n.fs.drag .fsT::before{right:3px;width:10px;background:var(--blue)}\n.fsB{position:absolute;right:30px;top:50%;transform:translateY(-50%);display:none;padding:6px 12px;border-radius:14px;background:rgba(28,28,30,.92);color:#fff;font-size:14px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 4px 16px rgba(0,0,0,.3)}\n.fs.drag .fsB:not(:empty){display:block}\n#saveAsBtn[hidden]{display:none}\n#saveBtn.alt{background:none;color:var(--blue)}\n#saveAsBtn.pri{background:var(--blue);color:#fff}\n@media (max-width:370px){#ctl .tb{padding:0 8px}}\n" + '</style>' + "<div id=\"app\" class=\"empty view\" data-mode=\"range\">\n\n<header id=\"bar\">\n  <button class=\"ib\" id=\"backBtn\" aria-label=\"一覧に戻る\" title=\"一覧に戻る\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 5.5 8.5 12l6.5 6.5\"/></svg></button>\n  <div id=\"ttl\"><span id=\"fname\">PDFページ削除</span><span id=\"pcount\"></span></div>\n  <button class=\"tb\" id=\"editTgl\">編集</button>\n</header>\n<div id=\"ctl\">\n  <button class=\"ib\" id=\"undoBtn\" aria-label=\"元に戻す\" disabled><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 0 11H11\"/></svg></button>\n  <div id=\"zoomBox\">\n    <svg viewBox=\"0 0 16 16\" fill=\"currentColor\" aria-hidden=\"true\"><rect x=\"1\" y=\"1\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"9\" y=\"1\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"1\" y=\"9\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"9\" y=\"9\" width=\"6\" height=\"6\" rx=\"1\"/></svg>\n    <input type=\"range\" id=\"zoom\" min=\"0\" max=\"1000\" step=\"1\" value=\"400\" aria-label=\"サムネイルの大きさ\">\n    <svg class=\"big\" viewBox=\"0 0 16 16\" fill=\"currentColor\" aria-hidden=\"true\"><rect x=\"1.5\" y=\"1.5\" width=\"13\" height=\"13\" rx=\"2\"/></svg>\n  </div>\n  <button class=\"tb\" id=\"saveAsBtn\" hidden disabled>別名で保存</button><button class=\"tb\" id=\"saveBtn\" disabled>保存</button>\n</div>\n\n<div id=\"start\" data-state=\"idle\">\n  <div class=\"intro\">\n    <svg class=\"hero\" viewBox=\"0 0 300 170\" aria-hidden=\"true\">\n      <rect x=\"0\" y=\"0\" width=\"300\" height=\"170\" rx=\"18\" fill=\"var(--bg)\"/>\n      <g fill=\"#fff\" stroke=\"rgba(0,0,0,.14)\" stroke-width=\".8\">\n        <rect x=\"40\" y=\"16\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"98\" y=\"16\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"156\" y=\"16\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"214\" y=\"16\" width=\"44\" height=\"58\" rx=\"2\"/>\n        <rect x=\"40\" y=\"94\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"98\" y=\"94\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"156\" y=\"94\" width=\"44\" height=\"58\" rx=\"2\"/><rect x=\"214\" y=\"94\" width=\"44\" height=\"58\" rx=\"2\"/>\n      </g>\n      <g fill=\"#c9c9d1\"><rect x=\"47\" y=\"30\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"105\" y=\"30\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"163\" y=\"30\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"221\" y=\"30\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"47\" y=\"108\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"105\" y=\"108\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"163\" y=\"108\" width=\"30\" height=\"4\" rx=\"2\"/><rect x=\"221\" y=\"108\" width=\"30\" height=\"4\" rx=\"2\"/></g>\n      <g fill=\"none\" stroke=\"var(--blue)\" stroke-width=\"2.6\"><rect x=\"154\" y=\"14\" width=\"48\" height=\"62\" rx=\"3\"/><rect x=\"212\" y=\"14\" width=\"48\" height=\"62\" rx=\"3\"/><rect x=\"38\" y=\"92\" width=\"48\" height=\"62\" rx=\"3\"/></g>\n      <g fill=\"var(--blue)\"><circle cx=\"200\" cy=\"74\" r=\"7\"/><circle cx=\"258\" cy=\"74\" r=\"7\"/><circle cx=\"84\" cy=\"152\" r=\"7\"/></g>\n      <path d=\"M196.8 74l2.2 2.2 3.8-4.2M254.8 74l2.2 2.2 3.8-4.2M80.8 152l2.2 2.2 3.8-4.2\" stroke=\"#fff\" stroke-width=\"1.7\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n      <g transform=\"translate(236 136)\"><circle r=\"20\" fill=\"var(--red)\"/><path d=\"M-7-5h14M-4.5-5v-2.6h9v2.6M-6-5l1 13.5h10l1-13.5\" stroke=\"#fff\" stroke-width=\"2\" fill=\"none\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>\n    </svg>\n    <h1>PDFのページを削除</h1>\n    <p>ページの一覧からページを選んで、まとめて削除できます。一覧の大きさはスライダーかピンチで変えられます。PDFはこの端末の中だけで処理され、どこにも送信されません。</p>\n    <label class=\"btn big\" for=\"file\">PDFを開く</label>\n    <p id=\"startMsg\" role=\"status\"></p>\n    <ol class=\"how\">\n      <li><span>始点のページをタップ</span></li>\n      <li><span>終点のページをタップ（間がまとめて選択）</span></li>\n      <li><span><b>削除</b>して、上の<b>保存</b></span></li>\n    </ol>\n  </div>\n</div>\n\n<main id=\"work\">\n  <div id=\"thumbs\"><div id=\"tIn\"></div></div>\n  <div class=\"pill\" id=\"pill\" hidden><span id=\"pillT\"></span><button id=\"pillN\" hidden>間引く</button><button id=\"pillB\" hidden></button></div>\n  <div id=\"thin\" hidden role=\"dialog\" aria-label=\"範囲の間引き\">\n    <div id=\"thinT\"></div>\n    <div class=\"thinN\" role=\"radiogroup\" aria-label=\"選ぶ割合\"></div>\n    <div class=\"thinR\">\n      <div class=\"seg\" role=\"radiogroup\" aria-label=\"選び方\"><button role=\"radio\" data-h=\"cycle\" aria-checked=\"true\">周期的</button><button role=\"radio\" data-h=\"rand\" aria-checked=\"false\">ランダム</button></div>\n      <button id=\"thinS\">ずらす</button>\n      <button id=\"thinX\">取消</button>\n      <button id=\"thinOK\">完了</button>\n    </div>\n  </div>\n  <div id=\"toast\" role=\"status\"></div>\n  <div id=\"ind\"></div>\n</main>\n\n<footer id=\"tools\">\n  <div class=\"seg\" role=\"radiogroup\" aria-label=\"タップしたときの動作\">\n    <button role=\"radio\" data-m=\"select\" aria-checked=\"false\">選択</button><button role=\"radio\" data-m=\"range\" aria-checked=\"true\">範囲</button>\n  </div>\n  <button id=\"invBtn\">反転</button>\n  <button id=\"delBtn\" disabled><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13\"/></svg><span>削除</span><span id=\"delN\"></span></button>\n</footer>\n\n<div id=\"dlg\" hidden><form class=\"card\" id=\"dlgF\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"dlgT\"><h2 id=\"dlgT\"></h2><div id=\"dlgSp\" hidden></div><p id=\"dlgP\"></p><input id=\"dlgIn\" type=\"password\" autocomplete=\"off\" hidden aria-label=\"パスワード\"><div id=\"dlgB\"></div></form></div>\n<input type=\"file\" id=\"file\" accept=\"application/pdf,.pdf\">\n</div>\n\n";

{
const $ = s => R.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const app = $('#app'), thumbs = $('#thumbs'), tIn = $('#tIn'), zoom = $('#zoom');
const ind = $('#ind'), pill = $('#pill'), pillT = $('#pillT'), pillB = $('#pillB'), pillN = $('#pillN'), toastEl = $('#toast'), fileIn = $('#file');
const delBtn = $('#delBtn'), delN = $('#delN'), saveBtn = $('#saveBtn'), undoBtn = $('#undoBtn'), fname = $('#fname'), pcount = $('#pcount');
const startEl = $('#start'), startMsg = $('#startMsg'), segBtns = [...R.querySelectorAll('#tools .seg button')];
const dlg = $('#dlg'), dlgT = $('#dlgT'), dlgP = $('#dlgP'), dlgIn = $('#dlgIn'), dlgB = $('#dlgB'), dlgSp = $('#dlgSp');
let TDPR = 2; const TZ0 = 100, TZMIN = 44, BUDGET = 48e6;   // thumbnail pixels per CSS px; default and smallest width; image memory kept

const S = { lib: null, pdf: null, file: null, pw: null, name: '', n: 0, order: [], posOf: new Int32Array(0), sel: new Set(), anchor: -1, anchorOn: true, last: -1, mode: 'range', hist: [], ratio: Math.SQRT2, dirty: false, gen: 0, tz: TZ0, tzKept: true, resizing: false };
const GAP = 4;   // between pages, and around them
const G = { cols: 3, cw: 124, tw: 124, tbh: 175, gy: GAP, pt: GAP, rows: [], rowOf: new Int32Array(0), uniform: true };
const sizes = [], thumbURL = new Map(), thumbRW = new Map(), thumbBytes = new Map(), thumbEl = new Map(), thumbFail = new Set();
let thumbBusy = false, thumbTotal = 0, raf = 0, relayT = 0, indT = 0, toastT = 0, wheelT = 0, dlgDone = null, pz = null;

/* ---------- pdf.js loading (from the CDN; nothing but this page is hosted here) ---------- */
const CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js';
/* Adobe's CJK CMap files can't be fetched from this frame, so equivalents are built here:
   Unicode CMaps pass codes straight through, and legacy ones (Shift-JIS, EUC, GBK, Big5, UHC)
   are decoded with the browser's own TextDecoder. CIDs become Unicode values, which draws the
   right characters for fonts that aren't embedded (the usual case for these encodings).
   Standard fonts and wasm decoders are refused, so pdf.js falls back to system fonts and to
   its JavaScript image decoders from the CDN. */
const hx = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
function legacySpec(n) {
  const one = [[0x00, 0x80]];
  if (/RKSJ/.test(n)) return { enc: 'shift_jis', one: [[0x00, 0x80], [0xA0, 0xDF]], two: [[0x81, 0x9F, 0x40, 0xFC], [0xE0, 0xFC, 0x40, 0xFC]] };
  if (/^((78|Add|Ext)-)?EUC-[HV]$/.test(n)) return { enc: 'euc-jp', one, two: [[0x8E, 0x8E, 0xA0, 0xDF], [0xA1, 0xFE, 0xA1, 0xFE]] };
  if (/^((78|Add|Ext|NWP)-)?[HV]$/.test(n)) return { enc: 'euc-jp', one: [], two: [[0x21, 0x7E, 0x21, 0x7E]], add: 0x80 };
  if (/^GB/.test(n)) return { enc: 'gbk', one, two: [[0x81, 0xFE, 0x40, 0xFE]] };
  if (/B5/.test(n)) return { enc: 'big5', one, two: [[0x81, 0xFE, 0x40, 0xFE]] };
  if (/^KSC(ms|pc)?-(EUC|UHC)/.test(n)) return { enc: 'euc-kr', one, two: [[0x81, 0xFE, 0x41, 0xFE]] };
  return null;
}
function makeCMap(name) {
  const head = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n/CMapName /${name} def /CMapType 1 def /WMode ${/-V$/.test(name) ? 1 : 0} def\n`;
  const tail = 'endcmap CMapName currentdict /CMap defineresource pop end end\n';
  if (/^Adobe-(Japan1|GB1|CNS1|Korea1|KR)-UCS2$/.test(name)) return head + '1 begincodespacerange <0000> <FFFF> endcodespacerange\n1 beginbfrange <0000> <FFFF> <0000> endbfrange\n' + tail;
  if (/^Uni\w+-(UCS2|UTF16)(-HW)?-[HV]$/.test(name)) return head + '1 begincodespacerange <0000> <FFFF> endcodespacerange\n1 begincidrange <0000> <FFFF> 0 endcidrange\n' + tail;
  const sp = legacySpec(name); if (!sp) return null;
  const dec = new TextDecoder(sp.enc), add = sp.add || 0, cs = [], out = [];
  const put = (code, w, bytes) => { const s = dec.decode(bytes); if (s.length === 1 && s !== '\uFFFD') out.push(`<${hx(code, w)}> ${s.charCodeAt(0)}`); };
  for (const [a, b] of sp.one) { cs.push(`<${hx(a, 2)}> <${hx(b, 2)}>`); for (let c = a; c <= b; c++) put(c, 2, new Uint8Array([c])); }
  for (const [l0, l1, t0, t1] of sp.two) {
    cs.push(`<${hx(l0, 2)}${hx(t0, 2)}> <${hx(l1, 2)}${hx(t1, 2)}>`);
    for (let l = l0; l <= l1; l++) for (let t = t0; t <= t1; t++) put(l * 256 + t, 4, new Uint8Array([l + add, t + add]));
  }
  return head + `${cs.length} begincodespacerange ${cs.join(' ')} endcodespacerange\n${out.length} begincidchar\n${out.join('\n')}\nendcidchar\n` + tail;
}
const cmapCache = new Map();
class LocalData {
  constructor() {}
  async fetch({ kind, filename }) {
    if (kind === 'cMapUrl') {
      let b = cmapCache.get(filename);
      if (!b) { const t = makeCMap(filename); if (!t) throw new Error(`no CMap ${filename}`); b = new TextEncoder().encode(t); cmapCache.set(filename, b); }
      return b.slice();
    }
    throw new Error(`not available here: ${filename}`);
  }
}
/* In the iPhone app version (a Scriptable script) pdf.js comes from the CDN as usual; when
   that fails (offline), the script hands over the copy it saved, loaded from blob: URLs. */
const BR = window.__PDFDEL_BRIDGE__ || null;
if (BR) document.documentElement.dataset.host = 'scriptable';
const mark = s => { if (window.__diag) window.__diag.stage = s; };
let libP = null, cdnData = false;
function loadLib() {
  return libP ||= (async () => {
    const lib = await HOST.loadPdfjs();
    mark('lib:local');
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000);
    cdnData = HOST.online ? await fetch(CDN + 'cmaps/LICENSE', { method: 'HEAD', signal: ac.signal }).then(r => r.ok, () => false) : false;
    clearTimeout(t);
    return lib;
  })().catch(e => { libP = null; throw e; });
}
const docOpts = lib => ({ ...(cdnData
  ? { cMapUrl: CDN + 'cmaps/', cMapPacked: true, standardFontDataUrl: CDN + 'standard_fonts/', wasmUrl: HOST.base }
  : { cMapUrl: 'cmaps/', cMapPacked: false, wasmUrl: HOST.base, useWorkerFetch: false, BinaryDataFactory: LocalData }),
  disableWorkerRendering: true, enableXfa: false, verbosity: lib.VerbosityLevel.ERRORS });

/* ---------- geometry: a grid of pages; the columns always fill the width ---------- */
function avail() {   // the width the columns share
  const cs = getComputedStyle(tIn), w = tIn.clientWidth || thumbs.clientWidth || innerWidth;
  return Math.max(TZMIN, w - (parseFloat(cs.paddingLeft) || GAP) - (parseFloat(cs.paddingRight) || GAP));
}
const tzMax = () => avail();
const colW = (C, A) => (A - (C - 1) * GAP) / C;
/* The size asked for (slider, pinch) picks the number of columns whose width is nearest to it;
   the pages then take all the width those columns have. */
function colsFor(tz, A) {
  let best = 1, d = Infinity;
  for (let C = 1; C === 1 || colW(C, A) >= TZMIN; C++) { const e = Math.abs(Math.log(colW(C, A) / tz)); if (e < d) { d = e; best = C; } }
  return best;
}
function layout() {
  const A = avail();
  if (S.tzKept) {   // a kept width: the most columns that still give at least that width
    let C = 1; while (colW(C + 1, A) >= Math.max(TZMIN, S.tz)) C++;
    S.tz = colW(C, A); S.tzKept = false;
  }
  G.cols = colsFor(clamp(S.tz, TZMIN, A), A);
  G.tw = G.cw = colW(G.cols, A);
  G.tbh = clamp(Math.round(G.tw * S.ratio), Math.round(G.tw * 0.5), Math.round(G.tw * 2));
  const st = tIn.style;
  for (const [k, v] of [['cols', G.cols], ['tw', G.tw + 'px'], ['th', G.tbh + 'px']]) st.setProperty('--' + k, v);
  place();
}
const nPages = () => S.order.length;
const pitch = row => row.h + G.gy;
/* Every page is shown at the same width. Each row is as tall as its tallest page, so a row of
   landscape pages takes little height (a very tall page is held to twice the width). */
function place() {
  const n = nPages(), C = G.cols, rows = [], rowOf = new Int32Array(n);
  let top = G.pt, uniform = true;
  for (let p0 = 0; p0 < n; p0 += C) {
    const p1 = Math.min(n, p0 + C);
    let h = 0;
    for (let p = p0; p < p1; p++) {
      const z = sizes[S.order[p]];
      h = Math.max(h, z ? clamp(Math.round(G.tw * z[1] / z[0]), 4, G.tw * 2) : G.tbh);
      rowOf[p] = rows.length;
    }
    if (Math.abs(h - G.tbh) <= 1) h = G.tbh;
    rows.push({ p0, p1, top, h }); top += h + G.gy;
    if (h !== G.tbh) uniform = false;
  }
  Object.assign(G, { rows, rowOf, uniform });
  // rows all alike: one height for all; otherwise one for each row
  tIn.style.gridTemplateRows = uniform ? '' : rows.map(r => `${r.h}px`).join(' ');
  for (let p = 0; p < n; p++) applySize(S.order[p]);
}
function rowAt(y) {   // the row at a height y of the list
  const R = G.rows; let lo = 0, hi = R.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m].top <= y) lo = m; else hi = m - 1; }
  return Math.max(0, lo);
}
/* The page's box (its column, as tall as its row), and the width the page is shown at in it. */
function boxOf(o) {
  const p = S.posOf[o], row = p >= 0 ? G.rows[G.rowOf[p]] : null;
  const w = G.tw, h = row ? row.h : G.tbh, z = sizes[o];
  return { w, h, shown: z ? Math.min(w, h * z[0] / z[1]) : w };
}
function applySize(o) {
  const t = thumbEl.get(o); if (!t) return;
  const pg = t.firstChild.firstChild, z = sizes[o];
  let w = '100%', h = '100%';
  if (z) {
    const b = boxOf(o), k = (z[1] / z[0]) / (b.h / b.w);   // the page's shape against the box's
    if (k > 1.02) w = (100 / k).toFixed(2) + '%'; else if (k < 0.98) h = (100 * k).toFixed(2) + '%';
  }
  if (pg._w !== w || pg._h !== h) { pg.style.width = w; pg.style.height = h; pg._w = w; pg._h = h; }
}
function noteSize(o, w, h) {
  if (sizes[o]) return;
  sizes[o] = [w, h];
  if (Math.abs(h / w / S.ratio - 1) > 0.02) relayoutSoon(); else applySize(o);
}
/* Page sizes found later change the rows: keep the page in view where it is. */
function relayoutSoon() {
  clearTimeout(relayT);
  relayT = setTimeout(function go() {
    if (!S.pdf) return;
    if (S.resizing) { relayT = setTimeout(go, 300); return; }
    const k = capture(); layout(); restore(k);
  }, 120);
}
/* Every page's size, read in the background right after opening. */
async function scanSizes(gen) {
  const pdf = S.pdf, n = S.n, B = 32;
  for (let i = 0; i < n; i += B) {
    const got = await Promise.all(Array.from({ length: Math.min(B, n - i) }, (_, k) => sizes[i + k] ? null
      : pdf.getPage(i + k + 1).then(pg => [i + k, pg.getViewport({ scale: 1 })], () => null)));
    if (gen !== S.gen) return;
    let odd = false;
    for (const g of got) if (g && !sizes[g[0]]) { sizes[g[0]] = [g[1].width, g[1].height]; odd ||= Math.abs(g[1].height / g[1].width / S.ratio - 1) > 0.02; }
    if (i === 0 || i + B >= n) odd = settleBase() || odd;
    if (odd) relayoutSoon();
  }
}
function settleBase() {   // the most common page shape sets the box; true when it changed
  const count = new Map(); let best = null, most = 0;
  for (const z of sizes) if (z) { const k = Math.round(z[1] / z[0] * 50), c = (count.get(k) || 0) + 1; count.set(k, c); if (c > most) { most = c; best = z; } }
  if (!best) return false;
  const r = clamp(best[1] / best[0], 0.3, 3);
  if (Math.abs(r / S.ratio - 1) < 0.01) return false;
  S.ratio = r; return true;
}

/* ---------- DOM for pages ---------- */
const tplT = document.createElement('div');
tplT.className = 'th'; tplT.setAttribute('role', 'button'); tplT.setAttribute('aria-pressed', 'false');
tplT.innerHTML = '<div class="tb0"><div class="pg"><span class="num"></span></div></div>';
function makeThumb(o) {
  const t = tplT.cloneNode(true); t.dataset.o = o; thumbEl.set(o, t);
  const u = thumbURL.get(o); if (u) setThumbImg(t, u);
  return t;
}
function setThumbImg(t, url) {
  const img = new Image(), pg = t.firstChild.firstChild; img.alt = ''; img.decoding = 'async'; img.draggable = false; img.src = url;
  pg.querySelector('img')?.remove(); pg.prepend(img);
}
function rebuild() {   // the order changed: a range kept for thinning no longer points at the same pages
  thinClose(true); S.range = null;
  const n = nPages(); S.posOf = new Int32Array(S.n).fill(-1);
  const tf = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const o = S.order[i]; S.posOf[o] = i;
    const t = thumbEl.get(o) || makeThumb(o);
    t.querySelector('.num').textContent = i + 1; tf.appendChild(t);
  }
  tIn.replaceChildren(tf);
  place(); syncSel(); updateCounts();
}
function syncSel() {
  for (const o of S.order) {
    const on = S.sel.has(o), t = thumbEl.get(o);
    t.classList.toggle('sel', on); t.setAttribute('aria-pressed', on);
    t.classList.toggle('anc', o === S.anchor);
  }
}
function updateCounts() {
  const n = nPages();
  pcount.textContent = S.pdf ? (n < S.n ? `${n}ページ（元${S.n}）` : `${n}ページ`) : '';
  fname.textContent = S.pdf ? S.name : 'PDFページ削除';
  const nn = S.pdf && S.file && HOST.name && HOST.later && HOST.later.can() ? HOST.name.get(S.file) : null;   // 名前を変える予定なら、その名前も
  if (nn && nn.name.normalize('NFC') !== String(S.name).normalize('NFC')) pcount.textContent += `・名前変更予定「${nn.name}」`;
  const dd = S.pdf && S.file && HOST.del && HOST.later && HOST.later.can() ? HOST.del.get(S.file) : null;
  if (dd && dd.on) pcount.textContent += '・削除予定';
  saveBtn.disabled = !S.pdf || n === S.n;
  { const sab = $('#saveAsBtn'); if (sab) sab.disabled = saveBtn.disabled; }
  undoBtn.disabled = !S.hist.length;
}

/* ---------- rendering ---------- */
function schedule() { if (!raf) raf = requestAnimationFrame(tick); }
function tick() {
  raf = 0; if (!S.pdf || !nPages()) return;
  ind.textContent = `${(G.rows[rowAt(thumbs.scrollTop + 8)]?.p0 || 0) + 1} / ${nPages()}`;
  pumpThumbs();
}
let tcv = document.createElement('canvas');
function pumpThumbs() {
  if (thumbBusy) return;
  const st = thumbs.scrollTop, h = thumbs.clientHeight, R = G.rows, last = R.length - 1;
  const r0 = rowAt(st), r1 = rowAt(st + h);
  const a = R[Math.max(0, r0 - 1)].p0, b = R[Math.min(last, r1 + 2)].p1 - 1, mid = clamp(R[Math.min(last, (r0 + r1 + 1) >> 1)].p0, a, b);
  let o = -1;
  for (let d = 0; d <= b - a && o < 0; d++) for (const p of [mid - d, mid + d]) {
    if (p < a || p > b) continue;
    // missing, or drawn smaller than it is shown now (redrawn once a size change ends)
    const x = S.order[p]; if (!thumbFail.has(x) && (!thumbURL.has(x) || (!S.resizing && (thumbRW.get(x) || 0) < boxOf(x).shown * 0.85))) { o = x; break; }
  }
  if (o < 0) return;
  const gen = S.gen; thumbBusy = true;
  renderThumb(o).then(() => { if (gen === S.gen) trim(a, b); })
    .catch(e => { if (gen === S.gen && e?.name !== 'RenderingCancelledException') { thumbFail.add(o); console.warn('thumb failed', o + 1, e); } })
    .finally(() => { if (gen === S.gen) thumbBusy = false; schedule(); });
}
async function renderThumb(o) {
  const gen = S.gen, page = await S.pdf.getPage(o + 1);
  if (gen !== S.gen) return;
  const v1 = page.getViewport({ scale: 1 });
  noteSize(o, v1.width, v1.height);
  const box = boxOf(o), vp = page.getViewport({ scale: Math.min(box.w * TDPR / v1.width, box.h * TDPR / v1.height) });
  tcv.width = Math.max(1, Math.round(vp.width)); tcv.height = Math.max(1, Math.round(vp.height));
  await page.render({ canvas: tcv, viewport: vp, background: '#fff' }).promise;
  const blob = await new Promise(r => tcv.toBlob(r, 'image/jpeg', 0.82));
  if (!blob) throw new Error('toBlob failed');
  if (gen !== S.gen) return;
  const url = URL.createObjectURL(blob), old = thumbURL.get(o);
  thumbURL.set(o, url); thumbRW.set(o, box.shown);
  thumbTotal += blob.size - (thumbBytes.get(o) || 0); thumbBytes.delete(o); thumbBytes.set(o, blob.size);
  const t = thumbEl.get(o); if (t) setThumbImg(t, url);
  if (old) URL.revokeObjectURL(old);
  page.cleanup();
}
/* Large thumbnails of a long PDF add up: past the budget, drop the oldest ones out of view
   (they are drawn again when scrolled back into view). */
function trim(a, b) {
  for (const o of thumbBytes.keys()) {
    if (thumbTotal <= BUDGET) break;
    const p = S.posOf[o]; if (p >= a && p <= b) continue;
    thumbTotal -= thumbBytes.get(o); thumbBytes.delete(o);
    URL.revokeObjectURL(thumbURL.get(o)); thumbURL.delete(o); thumbRW.delete(o);
    const t = thumbEl.get(o);
    if (t) t.firstChild.firstChild.querySelector('img')?.remove();
  }
}

/* ---------- position keeping ---------- */
/* Keep the page at height fy of the list in place while the grid changes. */
function capture(fy = 0) {
  const n = nPages(); if (!n) return null;
  const y = thumbs.scrollTop + fy, row = G.rows[rowAt(y)]; if (!row) return null;
  const p = row.p0;
  return { list: S.order, p, o: S.order[p], f: (y - row.top) / pitch(row), fy };
}
function restore(k) {
  if (!k) return;
  let p = S.posOf[k.o], same = p >= 0;
  if (!same) {
    p = -1;
    for (let i = k.p; i < k.list.length && p < 0; i++) if (S.posOf[k.list[i]] >= 0) p = S.posOf[k.list[i]];
    for (let i = k.p; i >= 0 && p < 0; i--) if (S.posOf[k.list[i]] >= 0) p = S.posOf[k.list[i]];
    if (p < 0) p = 0;
  }
  const row = G.rows[G.rowOf[p]] || G.rows[0];
  thumbs.scrollTop = row.top + (same ? k.f * pitch(row) : 0) - k.fy;
  schedule();
}
/* the thumbnail size: slider and pinch; kept between visits */
const tzOf = v => TZMIN * Math.pow(tzMax() / TZMIN, v / 1000);
const syncZoom = () => { zoom.value = String(Math.round(1000 * Math.log(clamp(S.tz, TZMIN, tzMax()) / TZMIN) / Math.log(Math.max(1.01, tzMax() / TZMIN)))); };
function setTZ(v, fy = thumbs.clientHeight / 2) {
  const k = S.pdf ? capture(fy) : null;
  S.tz = clamp(v, TZMIN, tzMax());
  layout(); if (k) restore(k);
  syncZoom();
}
function savedTZ() {
  let v = BR ? Number(B.prefs.tz) : NaN;
  if (!(v > 0)) { try { v = Number(localStorage.getItem('pdfdel.tz')); } catch {} }
  return v > 0 ? v : TZ0;
}
function keepTZ() {   // the width shown, which brings back the same columns
  if (S.view) { S.tz = G.tw; syncZoom(); return; }
  S.tz = G.tw; syncZoom();
  const w = Math.floor(G.tw);   // rounded down: read back, it still gives these columns
  try { localStorage.setItem('pdfdel.tz', String(w)); } catch {}
  emit({ type: 'pref', tz: w });
}

/* ---------- selection ---------- */
function setSel(o, on) {
  if (on) S.sel.add(o); else S.sel.delete(o);
  const t = thumbEl.get(o); if (t) { t.classList.toggle('sel', on); t.setAttribute('aria-pressed', on); }
}
function selRange(o1, o2, on) { let a = S.posOf[o1], b = S.posOf[o2]; if (a > b) [a, b] = [b, a]; for (let p = a; p <= b; p++) setSel(S.order[p], on); return [a, b]; }
function markAnchor(o, on) { thumbEl.get(o)?.classList.toggle('anc', on); }
function dropAnchor(revert) {
  if (S.anchor < 0) return;
  const a = S.anchor; markAnchor(a, false); S.anchor = -1;
  if (revert) setSel(a, !S.anchorOn);
}
function clearSel() { thinClose(true); S.range = null; dropAnchor(false); for (const o of [...S.sel]) setSel(o, false); updateSelUI(); }
function setMode(m) {
  dropAnchor(false); S.mode = m; app.dataset.mode = m;
  for (const b of segBtns) b.setAttribute('aria-checked', b.dataset.m === m);
  updateSelUI();
}
function updateSelUI() {
  const k = S.sel.size; let t = '', act = '';
  delBtn.disabled = !k; delN.textContent = k ? String(k) : '';
  if (S.mode === 'range') {
    if (S.anchor >= 0) { t = `${S.posOf[S.anchor] + 1}ページ目から → 終点をタップ`; act = 'cancel'; }
    else t = k ? (S.range && !T.open ? `${k}ページ選択中` : `${k}ページ選択中・次の始点をタップ`) : '始点のページをタップ';
  } else if (S.mode === 'select') t = k ? `${k}ページ選択中` : 'ページをタップして選択';
  else if (k) t = `${k}ページ選択中`;
  if (!act && k) act = 'clear';
  pillT.textContent = t; pillB.textContent = act === 'cancel' ? '取消' : '解除'; pillB.dataset.act = act;
  pillB.hidden = !act; pill.classList.toggle('nob', !act); pill.hidden = !t || !S.pdf;
  pillN.hidden = !(S.range && S.anchor < 0 && !T.open);
}
function onThumb(e) {
  if (S.view) return;
  const t = e.target.closest('.th'); if (!t || !S.pdf) return;
  const o = +t.dataset.o; if (S.posOf[o] < 0) return;
  if (T.open) thinClose(true);
  S.range = null;
  if (e.shiftKey && S.last >= 0 && S.posOf[S.last] >= 0) { dropAnchor(false); selRange(S.last, o, true); }
  else if (S.mode === 'select') setSel(o, !S.sel.has(o));
  else if (S.mode === 'range') {
    if (S.anchor < 0) { S.anchor = o; S.anchorOn = !S.sel.has(o); setSel(o, S.anchorOn); markAnchor(o, true); }
    else {
      const a = S.anchor, on = S.anchorOn; dropAnchor(false);
      const [p1, p2] = selRange(a, o, on);
      if (on && p2 > p1) S.range = [p1, p2];   // can be thinned out
      toast(`${p1 + 1}〜${p2 + 1}ページを${on ? '選択' : '選択解除'}（${p2 - p1 + 1}ページ）`);
    }
  }
  S.last = o; updateSelUI();
}

/* ---------- thinning out the last range: n tenths of it stay selected ---------- */
const thinEl = $('#thin'), thinT = $('#thinT'), thinN = $('.thinN'), thinHow = [...thinEl.querySelectorAll('.seg button')], thinS = $('#thinS');
const T = { open: false, a: 0, b: 0, n: 5, how: 'cycle', shift: 0, perm: null };
for (let n = 1; n <= 9; n++) { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.dataset.n = n; b.textContent = `${n}割`; thinN.appendChild(b); }
const gcd = (x, y) => y ? gcd(y, x % y) : x;
const tenthUp = v => Math.floor((v + 9) / 10);   // v / 10 rounded up, for whole v
function thinPicks(L) {   // which pages of the range stay selected
  const on = new Uint8Array(L), n = T.n;
  if (T.how === 'cycle') {   // evenly spread: n in every 10, from the first page (or later, after ずらす)
    for (let i = 0; i < L; i++) { const x = i + T.shift; on[i] = tenthUp((x + 1) * n) - tenthUp(x * n); }
  } else {   // at random: the first n tenths of a shuffle, so that more 割 adds pages to the same ones
    const k = Math.max(1, Math.round(L * n / 10));
    for (let i = 0; i < k; i++) on[T.perm[i]] = 1;
  }
  return on;
}
function shuffled(L) {
  const a = new Uint32Array(L); for (let i = 0; i < L; i++) a[i] = i;
  for (let i = L - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function thinApply() {
  const L = T.b - T.a + 1, on = thinPicks(L);
  let c = 0;
  for (let i = 0; i < L; i++) { setSel(S.order[T.a + i], !!on[i]); c += on[i]; }
  thinT.textContent = `${T.a + 1}〜${T.b + 1}ページ（${L}ページ）のうち ${c}ページを選択`;
  for (const b of thinN.children) b.setAttribute('aria-checked', +b.dataset.n === T.n);
  for (const b of thinHow) b.setAttribute('aria-checked', b.dataset.h === T.how);
  thinS.textContent = T.how === 'cycle' ? 'ずらす' : '引き直す';
  updateSelUI();
}
function thinOpen() {
  if (!S.range || !S.pdf) return;
  dropAnchor(false);
  [T.a, T.b] = S.range; T.shift = 0; T.perm = shuffled(T.b - T.a + 1);
  T.open = true; thinEl.hidden = false; app.classList.add('thinning'); hideToast();
  thinApply();
}
function thinClose(keep) {   // keep: leave the pages as picked; otherwise the whole range again
  if (!T.open) return;
  if (!keep) for (let p = T.a; p <= T.b; p++) setSel(S.order[p], true);
  T.open = false; thinEl.hidden = true; app.classList.remove('thinning');
  updateSelUI();
}

/* ---------- delete / undo ---------- */
function del() {
  thinClose(true);
  const k = S.sel.size; if (!S.pdf || !k) return;
  S.range = null;
  if (k >= nPages()) { toast('すべてのページは削除できません'); return; }
  const pos = capture();
  S.hist.push({ order: S.order, sel: [...S.sel] }); if (S.hist.length > 100) S.hist.shift();
  dropAnchor(false);
  S.order = S.order.filter(o => !S.sel.has(o));
  for (const o of S.sel) setSel(o, false);
  S.sel.clear(); setDirty(true);
  rebuild(); restore(pos); updateSelUI(); noteEdits();
  toast(`${k}ページを削除しました`, '元に戻す', undo);
}
function undo() {
  const h = S.hist.pop(); if (!h || !S.pdf) return;
  thinClose(true); S.range = null;
  const pos = capture();
  dropAnchor(false);
  for (const o of [...S.sel]) setSel(o, false);
  S.order = h.order; S.sel = new Set(h.sel); setDirty(nPages() < S.n);
  rebuild(); restore(pos); updateSelUI(); noteEdits();
  toast('元に戻しました');
}

/* ---------- open / close ---------- */
function setStart(state, msg = '') {
  startEl.dataset.state = state; startMsg.textContent = msg;
  if (state === 'error') { mark(`error: ${msg}`); emit({ type: 'openfail', msg }); }
}
function closeDoc() {
  thinClose(true); S.range = null;
  S.gen++; thumbBusy = false; clearTimeout(relayT); tcv = document.createElement('canvas');
  S.pdf?.loadingTask.destroy(); S.pdf = null;
  for (const u of thumbURL.values()) URL.revokeObjectURL(u);
  thumbURL.clear(); thumbRW.clear(); thumbBytes.clear(); thumbTotal = 0; thumbEl.clear(); thumbFail.clear(); sizes.length = 0;
  tIn.replaceChildren();
  Object.assign(S, { file: null, pw: null, name: '', n: 0, order: [], posOf: new Int32Array(0), anchor: -1, last: -1, hist: [], dirty: false });
  S.sel.clear(); updateCounts(); updateSelUI(); hideToast();
}
const openFile = file => openDoc(file.name, async () => new Uint8Array(await file.arrayBuffer()), file);
async function openDoc(name, read, file) {
  if (S.dirty && !(await modal({ title: '別のPDFを開きますか？', text: '保存していない削除は失われます。', buttons: [{ label: 'キャンセル', value: false }, { label: '開く', value: true, cls: 'pri' }] }))) return;
  closeDoc(); app.classList.add('empty');
  const gen = S.gen;
  setStart('loading', `「${name}」を読み込み中…`);
  let lib, data;
  try { lib = await loadLib(); } catch (e) { console.error(e); setStart('error', 'PDFを表示する部品を読み込めませんでした。通信状況を確認して、もう一度お試しください。'); return; }
  try { data = await read(); } catch (e) { setStart('error', 'ファイルを読み込めませんでした。'); return; }
  if (gen !== S.gen) return;
  const task = lib.getDocument({ data, ...docOpts(lib) });
  let cancelled = false, pw = null;
  task.onPassword = (update, reason) => {
    modal({ title: 'パスワードが必要です', text: reason === lib.PasswordResponses.INCORRECT_PASSWORD ? 'パスワードが違います。もう一度入力してください。' : `「${name}」はパスワードで保護されています。`, input: true, buttons: [{ label: 'キャンセル', value: null }, { label: '開く', submit: true, cls: 'pri' }] })
      .then(v => { if (v == null) { cancelled = true; task.destroy(); } else update(pw = v); });
  };
  let pdf;
  try { pdf = await task.promise; } catch (e) {
    if (gen === S.gen) setStart(cancelled && !BR ? 'idle' : 'error', cancelled ? (BR ? 'パスワードが入力されなかったため、開きませんでした。' : '') : (e?.name === 'InvalidPDFException' ? 'PDFとして読み込めませんでした。ファイルが壊れているか、PDFではない可能性があります。' : `読み込めませんでした（${e?.message || e}）`));
    return;
  }
  if (gen !== S.gen) { pdf.loadingTask.destroy(); return; }
  try {
    const v = (await pdf.getPage(1)).getViewport({ scale: 1 });
    S.ratio = clamp(v.height / v.width, 0.3, 3); sizes[0] = [v.width, v.height];
  } catch { S.ratio = Math.SQRT2; }
  Object.assign(S, { lib, pdf, file, pw, name, n: pdf.numPages, order: Array.from({ length: pdf.numPages }, (_, i) => i) });
  app.classList.remove('empty'); setStart('idle');
  layout(); rebuild(); syncZoom();
  thumbs.scrollTop = 0;
  updateSelUI(); schedule(); scanSizes(S.gen);
  const msg = S.n > 1 ? `${S.n}ページを読み込みました` : '';
  if (BR && B.note) toast(msg ? `${msg}。${B.note}` : B.note, null, null, 5000); else if (msg) toast(msg);
  mark('opened'); emit({ type: 'opened', pages: S.n });
  offerRestore();
}

/* ---------- deletions not yet saved survive closing: kept per file (name + size) ---------- */
let editsT = 0;
const editKey = () => `${(S.name || '').normalize('NFC')}|${BR ? B.size : S.file?.size}`;
function noteEdits(clear) {
  clearTimeout(editsT);
  schedulePre();
  const send = () => {
    if (!S.pdf) return;
    const del = [];
    if (!clear) for (let o = 0; o < S.n; o++) if (S.posOf[o] < 0) del.push(o);
    if (BR) { emit({ type: 'edits', del, n: S.n }); return; }
    try {
      const all = JSON.parse(localStorage.getItem('pdfdel.edits') || '{}');
      if (del.length) all[editKey()] = { del, n: S.n, t: Date.now() }; else delete all[editKey()];
      Object.keys(all).sort((a, b) => all[b].t - all[a].t).forEach((k, i) => { if (i >= 30) delete all[k]; });
      localStorage.setItem('pdfdel.edits', JSON.stringify(all));
    } catch {}
  };
  if (clear) send(); else editsT = setTimeout(send, 300);
}
function savedEdits() {
  if (BR) return B.restore;
  try { return JSON.parse(localStorage.getItem('pdfdel.edits') || '{}')[editKey()] || null; } catch { return null; }
}
async function offerRestore() {
  const r = savedEdits(); if (!r || !Array.isArray(r.del) || r.n !== S.n) return;
  const gone = new Set(r.del.filter(o => Number.isInteger(o) && o >= 0 && o < S.n));
  if (!gone.size || gone.size >= S.n) return;
  if (r.auto) {   // the page was reloaded by the script: carry on where it was
    S.order = S.order.filter(o => !gone.has(o));
    setDirty(true); rebuild(); updateSelUI(); schedule(); noteEdits();
    toast('画面を読み込み直しました。削除したページはそのままです');
    return;
  }
  S.hist.push({ order: S.order, sel: [...S.sel] });
  S.order = S.order.filter(o => !gone.has(o));
  setDirty(true); rebuild(); thumbs.scrollTop = 0; updateSelUI(); schedule(); noteEdits();
  toast(`前回の削除（${gone.size}ページ）を戻しました`, '最初から', undo, 6000);
}

/* ---------- export / save ---------- */
let dlP = null;
function downloads() {
  if (!window.claude?.use) return Promise.resolve(undefined);
  dlP ||= Promise.resolve().then(() => window.claude.use('downloads')).catch(() => null);
  return Promise.race([dlP, new Promise(r => setTimeout(() => r(null), 8000))]);
}
async function extract() {
  const ranges = [];
  for (let o = 0; o < S.n; o++) if (S.posOf[o] < 0) { const l = ranges[ranges.length - 1]; if (l && l[1] === o - 1) l[1] = o; else ranges.push([o, o]); }
  const out = ranges.length ? await S.pdf.extractPages([{ document: null, excludePages: ranges }]) : await S.pdf.getData();
  return out?.length ? out : null;
}
async function extractPdfLib() {
  const { PDFDocument } = await import(PDFLIB);
  const src = await PDFDocument.load(S.file ? await S.file.arrayBuffer() : await S.pdf.getData(), { updateMetadata: false });
  const out = await PDFDocument.create({ updateMetadata: false });
  for (const p of await out.copyPages(src, S.order)) out.addPage(p);
  return out.save();
}
async function pageCount(bytes) {
  /* pdf.js keeps a password-protected PDF protected with the same password */
  const t = S.lib.getDocument({ data: bytes, ...(S.pw != null ? { password: S.pw } : {}), ...docOpts(S.lib) });
  try { return (await t.promise).numPages; } catch { return -1; } finally { t.destroy(); }
}
async function save() {
  if (!S.pdf) return;
  if (!BR && !window.claude?.use && pre && pre.k === preKey()) {
    const file = new File([pre.blob], outName(), { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      toast('「ファイルに保存」→ 元のPDFと同じフォルダ →「置き換える」で上書きされます', null, null, 8000);
      navigator.share({ files: [file] }).then(() => savedNow('保存しました'), e => { if (e?.name !== 'AbortError') toast('保存できませんでした'); });
      return;
    }
  }
  const n = nPages(), gen = S.gen;
  modal({ title: '書き出し中…', text: `${n}ページのPDFを作っています`, spin: true });
  let blob = null, err = null;
  for (const make of [extract, extractPdfLib]) {
    try {
      const bytes = await make();
      if (!bytes) continue;
      const b = new Blob([bytes], { type: 'application/pdf' });
      if (await pageCount(bytes) === n) { blob = b; break; }
      err = new Error('ページ数が一致しませんでした');
    } catch (e) { err = e; console.warn('export failed', e); }
  }
  if (gen !== S.gen) return;
  if (!blob) { modal({ title: '書き出せませんでした', text: `このPDFは書き出しに対応していない形式の可能性があります。\n（${err?.message || '不明なエラー'}）`, buttons: [{ label: 'OK', cls: 'pri' }] }); return; }
  if (BR) bridgeSave(blob, S.name || outName(), n); else offerSave(blob, outName(), n);
}
const outName = () => `${(S.name.replace(/\.pdf$/i, '') || 'document').trim()}.pdf`;
const mb = size => `${(size / 1048576).toFixed(size < 1048576 * 10 ? 1 : 0)} MB`;
async function offerSave(blob, name, n) {
  const info = `${name}\n${n}ページ・${mb(blob.size)}`;
  modal({ title: '保存しています…', text: `${info}\n\n元のPDFと同じフォルダに保存して「置き換える」を選ぶと、上書きされます。`, spin: true });
  const r = await saveBlob(blob, name);
  if (r === 'saved' || r === 'shared') { closeModal(null); savedNow('保存しました'); return; }
  const again = await modal({ title: r.title, text: r.text ? `${r.text}\n\n${info}` : info, buttons: r.retry ? [{ label: '閉じる' }, { label: 'もう一度保存', value: 'retry', cls: 'pri' }] : [{ label: '閉じる', cls: 'pri' }] });
  if (again === 'retry') offerSave(blob, name, n);
}
async function saveBlob(blob, name) {
  const dl = await downloads();
  if (dl) {
    try { await dl.save({ filename: name, data: blob }); return 'saved'; }
    catch (e) {
      const code = e?.code;
      if (code === 'declined') return { title: '保存をキャンセルしました', retry: true };
      if (code === 'rate_limited') return { title: '少し待ってから、もう一度保存してください', retry: true };
      if (code === 'host_unavailable') return { title: 'このアプリでは保存できません', text: 'ブラウザかパソコンでこのページを開いて保存してください。' };
      if (code === 'too_large') return { title: 'ファイルが大きすぎて保存できません', text: 'ブラウザかパソコンでこのページを開いて保存してください。' };
      return { title: '保存できませんでした', text: e?.message || '', retry: true };
    }
  }
  if (dl === null) return { title: 'この画面では保存できません', text: 'ブラウザでこのページを開いてから保存してください。' };
  const file = new File([blob], name, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    let shared = null;
    const go = await modal({ title: '書き出しができました', text: `「保存」を押したら「ファイルに保存」を選び、元のPDFと同じフォルダで「置き換える」を選ぶと上書きされます。\n\n${name}`, buttons: [{ label: 'キャンセル' }, { label: '保存', value: 'share', cls: 'pri', act: () => { shared = navigator.share({ files: [file] }); } }] });
    if (go !== 'share' || !shared) return { title: '保存していません', retry: true };
    try { await shared; return 'shared'; }
    catch (e) { return e?.name === 'AbortError' ? { title: '保存をキャンセルしました', retry: true } : { title: '保存できませんでした', text: e?.message || '', retry: true }; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'saved';
}

/* ---------- small UI helpers ---------- */
function toast(msg, act, fn, ms) {
  const s = document.createElement('span'); s.textContent = msg;
  toastEl.replaceChildren(s);
  if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { hideToast(); fn(); }; toastEl.append(b); }
  toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(hideToast, ms || (act ? 6000 : 2400));
}
function hideToast() { toastEl.classList.remove('on'); }
function modal({ title, text = '', input = false, spin = false, stack = false, buttons = [] }) {
  if (dlgDone) { const f = dlgDone; dlgDone = null; f(null); }
  dlgT.textContent = title; dlgP.textContent = text; dlgP.hidden = !text; dlgIn.hidden = !input; dlgIn.value = ''; dlgSp.hidden = !spin;
  dlgB.classList.toggle('stack', stack);
  dlgB.replaceChildren(...buttons.map(b => {
    const e = document.createElement('button'); e.type = b.submit ? 'submit' : 'button'; e.textContent = b.label; e.className = b.cls || '';
    if (!b.submit) e.onclick = () => { b.act?.(); closeModal(b.value === undefined ? null : b.value); };
    return e;
  }));
  dlg.hidden = false;
  if (input) setTimeout(() => dlgIn.focus(), 60); else dlgB.lastChild?.focus?.({ preventScroll: true });
  return new Promise(r => { dlgDone = r; });
}
function closeModal(v) { dlg.hidden = true; const f = dlgDone; dlgDone = null; f?.(v); }
$('#dlgF').addEventListener('submit', e => { e.preventDefault(); if (!dlgIn.hidden) closeModal(dlgIn.value); });
/* ---------- iPhone app version: bridge to the Scriptable script ---------- */
/* The script loads this page into its web view, hands the PDF over in base64 pieces, and
   writes the result back to the original file. Events for the script wait in a queue here
   until it polls for them. */
const TAKE = 3 * 1048576;
const EPOCH = `${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
const B = { q: [], buf: null, name: '', note: '', out: null, done: null, saving: false, lib: null, prefs: {}, seen: 0, step: '', wait: false, stuck: false, show: null };
function savedLib() {
  return new Promise((res, rej) => { B.lib = { res, rej, parts: { lib: [], worker: [] } }; emit({ type: 'needlib' }); });
}
function emit(ev) {
  if (!BR) return;
  if (ev.type === 'dirty') B.q = B.q.filter(x => x.type !== 'dirty');
  B.q.push(ev);
}
function setDirty(v) { if (S.dirty !== v) { S.dirty = v; emit({ type: 'dirty', value: v }); } }
const fromB64 = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const toB64 = u => { if (u.toBase64) return u.toBase64(); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function bridgeSave(blob, name, n) {
  const info = `${n}ページ・${mb(blob.size)}`;
  Object.assign(B, { saving: true, step: '', wait: false, stuck: false, seen: Date.now() });
  /* what the script is doing; if it stops answering, say so and let the dialog be closed */
  const text = () => [name, B.step, B.stuck ? `Scriptableから${Math.round((Date.now() - B.seen) / 1000)}秒以上応答がありません。このまま待つか、画面を閉じて開き直してください。削除したページは、次に開いたときに戻せます。` : ''].filter(Boolean).join('\n\n');
  B.show = () => modal({ title: '保存しています…', text: text(), spin: true, buttons: B.stuck ? [{ label: '閉じる' }] : [] });
  B.show();
  const dog = setInterval(() => {
    if (B.wait || dlg.hidden || dlgT.textContent !== '保存しています…') return;
    if (Date.now() - B.seen > 30000) { if (!B.stuck) { B.stuck = true; B.show(); } else dlgP.textContent = text(); }
  }, 1000);
  B.out = new Uint8Array(await blob.arrayBuffer());
  const r = await new Promise(res => { B.done = res; emit({ type: 'save', name, size: B.out.length, pages: n, chunks: Math.ceil(B.out.length / TAKE) }); });
  clearInterval(dog);
  B.out = null; B.saving = false; B.show = null;
  if (r.ok) {
    setDirty(false); noteEdits(true);
    modal({ title: r.mode === 'overwrite' ? '上書き保存しました' : '保存しました', text: `${r.where || name}\n${info}${r.note ? `\n\n${r.note}` : ''}`, buttons: [{ label: 'OK', cls: 'pri' }] });
    return;
  }
  const again = await modal({ title: r.cancel ? '保存をキャンセルしました' : '保存できませんでした', text: r.message || '', buttons: [{ label: '閉じる' }, { label: 'もう一度保存', value: 'retry', cls: 'pri' }] });
  if (again === 'retry') bridgeSave(blob, name, n);
}
if (BR) {
  window.__bridge = {
    ping: () => 'ok',
    epoch: () => EPOCH,
    begin(json) {
      const m = JSON.parse(json);
      if (dlgDone || !dlg.hidden) closeModal(null);
      if (S.pdf) { closeDoc(); app.classList.add('empty'); }
      B.q = []; B.out = null; B.gen = (B.gen || 0) + 1; clearTimeout(editsT);
      B.buf = new Uint8Array(m.size); B.name = m.name; B.size = m.size; B.note = m.note || ''; B.prefs = m.prefs || {}; B.restore = m.restore || null; S.tz = savedTZ(); S.tzKept = true;
      setStart('loading', `「${m.name}」を読み込み中…`); mark('begin');
      loadLib().catch(() => {});
      return 'ok';
    },
    feed(off, b64) {
      const u = fromB64(b64); B.buf.set(u, off); mark(`feed ${off + u.length}`);
      setStart('loading', `「${B.name}」を読み込み中… ${Math.floor((off + u.length) / Math.max(1, B.buf.length) * 100)}%`);
      return String(off + u.length);
    },
    open() { const d = B.buf; B.buf = null; mark('open'); openDoc(B.name, async () => d, null); return 'ok'; },
    libPart(kind, s) { B.lib?.parts[kind].push(s); return 'ok'; },
    libEnd(ok) {
      const w = B.lib; B.lib = null;
      if (w) { if (ok) w.res({ lib: w.parts.lib.join(''), worker: w.parts.worker.join('') }); else w.rej(new Error('no saved pdf.js')); }
      return 'ok';
    },
    diag() {
      const d = window.__diag || {};
      return JSON.stringify({ stage: d.stage || '', raf: d.raf || 0, w: innerWidth, h: innerHeight, sat: d.sat, vis: document.visibilityState, errs: (d.errs || []).slice(-3) });
    },
    poll(ep) {
      B.seen = Date.now();
      if (ep && ep !== EPOCH) return JSON.stringify({ type: 'reloaded' });
      return B.q.length ? JSON.stringify(B.q.shift()) : '';
    },
    progress(msg, wait) { B.seen = Date.now(); B.step = msg; B.wait = !!wait; if (B.stuck) B.stuck = false; if (B.show && dlgT.textContent === '保存しています…') B.show(); return 'ok'; },
    take(i) { B.seen = Date.now(); return toB64(B.out.subarray(i * TAKE, (i + 1) * TAKE)); },
    saved(json) { const f = B.done; B.done = null; f?.(JSON.parse(json)); return 'ok'; },
    choose(json) {
      const m = JSON.parse(json), gen = B.gen;
      modal({ title: m.title, text: m.text || '', stack: true, buttons: [...m.labels.map((label, i) => ({ label, value: i })), { label: 'キャンセル', value: -1 }] })
        .then(v => {
          if (gen !== B.gen) return;
          const wait = m.wait === undefined ? '保存しています…' : (v ?? -1) >= 0 ? m.wait : '';
          if (wait) modal({ title: wait, spin: true });
          emit({ type: 'choice', index: v ?? -1 });
        });
      return 'ok';
    },
    busy(msg) { modal({ title: msg, spin: true }); return 'ok'; },
    dismiss() { if (dlgDone || !dlg.hidden) closeModal(null); return 'ok'; },
    fail(msg) { if (!dlg.hidden) closeModal(null); closeDoc(); app.classList.add('empty'); setStart('error', msg); return 'ok'; },
    state() { const del = []; if (S.pdf) for (let o = 0; o < S.n; o++) if (S.posOf[o] < 0) del.push(o); return JSON.stringify({ dirty: S.dirty, pages: nPages(), of: S.n, open: !!S.pdf, del }); },
    save() { if (S.pdf && !saveBtn.disabled && !B.saving) save(); return 'ok'; },
  };
  setStart('loading', 'PDFを受け取っています…');
  fitBar(); addEventListener('resize', fitBar);
}
/* Scriptable puts its own bar with the × and share buttons at the top and counts it in the
   top safe area. When it does (an area taller than a status bar), put the page's bar in the same
   row: those buttons sit about 32 pt above that area's bottom edge. */
function fitBar() {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
  document.body.append(p);
  const top = p.getBoundingClientRect().height; p.remove();
  document.documentElement.style.setProperty('--bartop', `${top >= 60 ? top - 54 : top + 4}px`);
  if (window.__diag) window.__diag.sat = top;
}

/* ---------- events ---------- */
fileIn.addEventListener('change', () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) openFile(f); });
tIn.addEventListener('click', onThumb);
tIn.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.th')) { e.preventDefault(); onThumb(e); } });
thumbs.addEventListener('scroll', () => { ind.classList.add('on'); clearTimeout(indT); indT = setTimeout(() => ind.classList.remove('on'), 1200); schedule(); }, { passive: true });
for (const b of segBtns) b.addEventListener('click', () => setMode(b.dataset.m));
pillB.addEventListener('click', () => { if (pillB.dataset.act === 'cancel') dropAnchor(true); else clearSel(); updateSelUI(); });
pillN.addEventListener('click', thinOpen);
thinN.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; T.n = +b.dataset.n; T.shift %= 10 / gcd(T.n, 10); thinApply(); });
for (const b of thinHow) b.addEventListener('click', () => { T.how = b.dataset.h; thinApply(); });
thinS.addEventListener('click', () => {
  if (T.how === 'cycle') T.shift = (T.shift + 1) % (10 / gcd(T.n, 10));   // one page further on
  else T.perm = shuffled(T.b - T.a + 1);
  thinApply();
});
$('#thinX').addEventListener('click', () => thinClose(false));
$('#thinOK').addEventListener('click', () => thinClose(true));
$('#invBtn').addEventListener('click', () => { if (!S.pdf) return; thinClose(true); S.range = null; dropAnchor(false); for (const o of S.order) setSel(o, !S.sel.has(o)); updateSelUI(); });
delBtn.addEventListener('click', del);
undoBtn.addEventListener('click', undo);
saveBtn.addEventListener('click', () => { if (laterOK()) saveLater(null); else save(); });
/* size: the slider, or pinch the list */
zoom.addEventListener('input', () => { S.resizing = true; setTZ(tzOf(+zoom.value)); });
zoom.addEventListener('change', () => { S.resizing = false; keepTZ(); schedule(); });
thumbs.addEventListener('touchstart', e => {
  if (e.touches.length !== 2 || !S.pdf) return;
  const [a, b] = e.touches, r = thumbs.getBoundingClientRect();
  pz = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, tz: S.tz, fy: (a.clientY + b.clientY) / 2 - r.top, want: S.tz, raf: 0 };
  S.resizing = true;
}, { passive: true });
thumbs.addEventListener('touchmove', e => {
  if (!pz || e.touches.length !== 2) return;
  if (e.cancelable) e.preventDefault();
  const [a, b] = e.touches;
  pz.want = pz.tz * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pz.d;
  if (!pz.raf) pz.raf = requestAnimationFrame(() => { if (pz) { pz.raf = 0; setTZ(pz.want, pz.fy); } });
}, { passive: false });
const endPinch = () => { if (!pz) return; pz = null; S.resizing = false; keepTZ(); schedule(); };
thumbs.addEventListener('touchend', e => { if (pz && e.touches.length < 2) endPinch(); });
thumbs.addEventListener('touchcancel', endPinch);
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) thumbs.addEventListener(t, e => e.preventDefault(), { passive: false });
thumbs.addEventListener('wheel', e => { if (!e.ctrlKey || !S.pdf) return; e.preventDefault(); setTZ(S.tz * Math.exp(-e.deltaY * 0.01), e.clientY - thumbs.getBoundingClientRect().top); clearTimeout(wheelT); wheelT = setTimeout(keepTZ, 400); }, { passive: false });
document.addEventListener('keydown', e => {
  if (hostEl.hidden) return;
  if (!dlg.hidden || !S.pdf || e.target === dlgIn || !nm.hidden) return;
  const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
  if ((k === 'delete' || k === 'backspace') && S.sel.size) { e.preventDefault(); del(); }
  else if (mod && k === 'z') { e.preventDefault(); undo(); }
  else if (mod && k === 'a') { e.preventDefault(); for (const o of S.order) setSel(o, true); updateSelUI(); }
  else if (k === 'escape') { if (S.anchor >= 0) dropAnchor(true); else clearSel(); updateSelUI(); }
});
new ResizeObserver(() => { if (!S.pdf) return; const k = capture(); layout(); restore(k); syncZoom(); }).observe(thumbs);
S.tz = savedTZ(); S.tzKept = true; syncZoom();
if (!BR) setTimeout(downloads, 0);
updateCounts(); updateSelUI();

/* ---------- 動画カッターの中で使うための追加：閲覧と編集の切り替え、一覧に戻る ---------- */
S.view = true;
const editTgl = $('#editTgl'), backBtn = $('#backBtn');
const sharp = () => Math.min(3, Math.max(2, window.devicePixelRatio || 2));
function setView(on) {
  thinClose(true); S.range = null; dropAnchor(false);
  S.view = on; app.classList.toggle('view', on);
  editTgl.textContent = on ? '編集' : '完了';
  TDPR = on ? sharp() : 2;
  if (S.pdf) {
    if (on) { S.editTz = S.tz; setTZ(tzMax()); }
    else setTZ(S.editTz || savedTZ());
  }
  updateSelUI(); schedule();
}
editTgl.addEventListener('click', () => {
  if (!S.pdf) return;
  if (S.view && delOf() && delOf().on) { toast('削除する予定のPDFです。編集するときは、先に上の「削除をやめる」', null, null, 4000); return; }
  if (!S.view && laterOK() && (S.dirty || S.laterMode)) { saveLater(undefined); return; }   // フォルダの中では「完了」で、いまの予定（上書き保存か別名で保存）に入れて閉じる
  setView(!S.view);
});
/* フォルダから開いたPDF：削除したページを、動画カッターの整理の予定に入れる（整理の「実行」でまとめて保存）。
   上書き保存（元のPDFを置き換える）と、別名で保存（元はそのまま、同じフォルダに新しいPDF）。共有シートも確認も出さない */
const laterOK = () => !!(HOST.later && HOST.later.can() && S.file);
const saveAsBtn = $('#saveAsBtn');
const delPages = () => { const del = []; for (let o = 0; o < S.n; o++) if (S.posOf[o] < 0) del.push(o); return del; };
function keepLater(as) {   // as：null＝上書き保存、名前＝別名で保存、なし＝いまの予定のまま
  const del = delPages();
  if (del.length) HOST.later.set(S.file, del, S.n, as); else HOST.later.clear(S.file);
  setDirty(false);
  noteEdits(true);   // 「前回の編集を戻す」用の控えは消す（予定の方に入っている）
  return del.length;
}
const laterAs = () => { const r = HOST.later && S.file && HOST.later.get(S.file); return r && r.as ? r.as : null; };
const laterMsg = n => { const as = laterAs(); return as ? `${n}ページ削除したものを「${as}」として別名で保存する予定にしました` : `${n}ページの削除を上書き保存の予定にしました`; };
function saveLater(as) {   // 「上書き保存」は as = null、「完了」はいまの予定のまま
  if (!S.pdf) return;
  const was = S.laterMode, changed = S.dirty || !was || (as === null && !!laterAs());
  const n = keepLater(as);
  S.laterMode = n > 0;
  if (changed && n) toast(laterMsg(n) + '（整理の「実行」でまとめて保存）', null, null, 3500);
  else if (changed && was) toast('保存の予定から外しました', null, null, 3500);
  syncSaveLabel();
  if (!S.view) setView(true);   // 保存したら編集を閉じる
}
/* 別名で保存：名前を聞いてから（はじめは「名前（編集）.pdf」。同じ名前があれば言う） */
async function saveAs() {
  if (!S.pdf || !laterOK()) return;
  const del = delPages();
  if (!del.length) return;
  const base = `「${S.name}」はそのまま残し、ページを削除したものを同じフォルダに新しいPDFとして保存します（整理の「実行」でまとめて保存）。`;
  let name = laterAs() || HOST.later.defName(S.file), err = '';
  dlgIn.type = 'text'; dlgIn.setAttribute('aria-label', '名前'); dlgIn.setAttribute('autocapitalize', 'off');
  try {
    for (;;) {
      const p = modal({ title: '別名で保存', text: (err ? err + '\n\n' : '') + base, input: true,
        buttons: [{ label: 'やめる', value: null }, { label: '保存', submit: true, cls: 'pri' }] });
      dlgIn.value = name;
      const k = /\.pdf$/i.test(name) ? name.length - 4 : name.length;
      setTimeout(() => { try { dlgIn.setSelectionRange(0, k); } catch {} }, 80);
      let v = await p;
      if (v == null) return;
      v = String(v).trim().normalize('NFC');
      if (v && !/\.pdf$/i.test(v)) v += '.pdf';
      err = HOST.later.check(S.file, v);
      if (!err) {
        HOST.later.set(S.file, del, S.n, v);
        setDirty(false); noteEdits(true);
        S.laterMode = true;
        toast(laterMsg(del.length) + '（整理の「実行」でまとめて保存）', null, null, 3500);
        syncSaveLabel();
        if (!S.view) setView(true);
        return;
      }
      name = v || name;
    }
  } finally { dlgIn.type = 'password'; dlgIn.setAttribute('aria-label', 'パスワード'); }
}
saveAsBtn.addEventListener('click', saveAs);
/* 右のスクロールバー：大きめ。スクロールすると出て、つかんで上下に動かせる（動かす間はページの番号が出る） */
{
  const work = $('#work'), bar = document.createElement('div');
  bar.className = 'fs'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<div class="fsT"><span class="fsB"></span></div>';
  work.appendChild(bar);
  const th = bar.firstChild, bub = th.firstChild;
  let hideT = 0, drag = null, H = 0, h = 0;
  const maxY = () => Math.max(0, thumbs.scrollHeight - thumbs.clientHeight);
  const place = () => {
    const m = maxY();
    H = Math.max(60, work.clientHeight - 16);
    h = Math.max(52, Math.min(H, H * thumbs.clientHeight / Math.max(1, thumbs.scrollHeight)));
    bar.style.height = H + 'px'; th.style.height = h + 'px';
    th.style.transform = `translateY(${m > 0 ? (H - h) * Math.min(1, Math.max(0, thumbs.scrollTop / m)) : 0}px)`;
    if (drag && nPages()) bub.textContent = `${(G.rows[rowAt(thumbs.scrollTop + 8)]?.p0 || 0) + 1} / ${nPages()}`;
  };
  const show = () => {
    if (!S.pdf || maxY() < 40) { bar.classList.remove('on'); return; }   // スクロールできないときは出さない
    place(); bar.classList.add('on'); clearTimeout(hideT);
    if (!drag) hideT = setTimeout(() => bar.classList.remove('on'), 1800);
  };
  th.addEventListener('pointerdown', e => {
    if (!bar.classList.contains('on')) return;
    e.preventDefault(); e.stopPropagation();
    try { th.setPointerCapture(e.pointerId); } catch {}
    drag = { y0: e.clientY, t0: (H - h) * Math.min(1, thumbs.scrollTop / Math.max(1, maxY())), moved: false };
    clearTimeout(hideT);
  });
  th.addEventListener('pointermove', e => {
    if (!drag) return;
    e.preventDefault();
    if (!drag.moved && Math.abs(e.clientY - drag.y0) < 6) return;   // 少し動かしてから、つかんだことにする
    drag.moved = true; bar.classList.add('drag');
    const t = Math.min(H - h, Math.max(0, drag.t0 + e.clientY - drag.y0));
    thumbs.scrollTop = t / Math.max(1, H - h) * maxY();
    place();
  });
  const end = e => {
    const g = drag; if (!g) return;
    drag = null; bar.classList.remove('drag');
    if (!g.moved && e && e.type === 'pointerup') {   // 動かさずに離した：下のページを押したことにする
      bar.style.visibility = 'hidden';
      const el = bar.getRootNode().elementFromPoint(e.clientX, e.clientY);
      bar.style.visibility = '';
      const t = el && el.closest('.th, button, [role=button], label');
      if (t) t.click();
    }
    show();
  };
  th.addEventListener('pointerup', end); th.addEventListener('pointercancel', end);
  thumbs.addEventListener('scroll', show, { passive: true });
}
function syncSaveLabel() {
  const ok = laterOK(), as = ok && laterAs();
  saveBtn.textContent = ok ? '上書き保存' : '保存';
  nameBtn.hidden = !HOST.name;
  fdelSync();
  saveAsBtn.hidden = !ok;
  saveBtn.classList.toggle('alt', !!as);   // いまの予定の方を目立たせる
  saveAsBtn.classList.toggle('pri', !!as);
}
function flushEdits() {   // 閉じる前に、削除したページの控えをすぐ書く（ふだんは少し待ってから書く）
  clearTimeout(editsT);
  if (!S.pdf || BR) return;
  const del = [];
  for (let o = 0; o < S.n; o++) if (S.posOf[o] < 0) del.push(o);
  try {
    const all = JSON.parse(localStorage.getItem('pdfdel.edits') || '{}');
    if (del.length) all[editKey()] = { del, n: S.n, t: Date.now() }; else delete all[editKey()];
    localStorage.setItem('pdfdel.edits', JSON.stringify(all));
  } catch {}
}
function applyLater() {   // 予定に入っているPDFを開いたら、その削除を表示しておく
  S.laterMode = false;
  const r = HOST.later && S.file && HOST.later.get(S.file);
  if (!r || !S.pdf || r.n !== S.n) return;
  const gone = new Set(r.del.filter(o => Number.isInteger(o) && o >= 0 && o < S.n));
  if (!gone.size || gone.size >= S.n) return;
  S.order = S.order.filter(o => !gone.has(o));
  setDirty(true); rebuild(); updateSelUI(); schedule();
  S.laterMode = true;
  toast(r.as ? `「${r.as}」として別名で保存する予定の削除（${gone.size}ページ）を表示しています` : `上書き保存する予定の削除（${gone.size}ページ）を表示しています`);
}
/* 閉じる・次へ移るときは聞かない。フォルダから開いたPDFは、削除を保存の予定（上書き保存か、決めてあれば別名で保存）に入れる（整理の「実行」でまとめて保存）。
   それ以外は、次に開いたときに戻せるように控えておく。どうしたかは短いお知らせで伝える */
let leaveMsg = '';
async function leaveOK() {
  leaveMsg = '';
  if (laterOK() && (S.laterMode || S.dirty)) {
    const had = S.laterMode, n = keepLater();
    if (n && !had) leaveMsg = `「${S.name}」：` + laterMsg(n) + '（整理の「実行」でまとめて保存）';
    return true;
  }
  if (S.dirty) { flushEdits(); leaveMsg = '保存していない削除は、次にこのPDFを開くと戻ります'; }
  return true;
}
async function goBack() {
  nmClose();
  if (!(await leaveOK())) return false;
  if (dlgDone || !dlg.hidden) closeModal(null);
  const msg = leaveMsg;
  closeDoc(); app.classList.add('empty');
  hostEl.hidden = true;
  HOST.onClose();
  if (msg && HOST.note) HOST.note(msg);
  return true;
}
backBtn.addEventListener('click', goBack);

/* 指の操作（動画と同じ）：左右にはらうと同じフォルダの前・次のPDF（閲覧のとき）。いちばん上で下に引くと一覧へ */
const work = $('#work'), wait = ms => new Promise(r => setTimeout(r, ms));
const sibling = d => (HOST.sibling ? HOST.sibling(d) : null);
function slide(x, y, op, ms) {
  work.style.transition = ms ? `transform ${ms}ms ease, opacity ${ms}ms ease` : '';
  work.style.transform = x || y ? `translate(${Math.round(x)}px, ${Math.round(y)}px)` : '';
  work.style.opacity = op >= 1 ? '' : String(op);
}
async function goTo(f, d) {   // d: 1 = 次（左へ出ていく）, -1 = 前
  if (!(await leaveOK())) { slide(0, 0, 1, 180); return; }
  const msg = leaveMsg;
  const w = work.clientWidth || innerWidth;
  slide(-d * w, 0, 0, 160); await wait(160);
  if (dlgDone || !dlg.hidden) closeModal(null);
  closeDoc(); app.classList.add('empty');
  slide(d * w * 0.3, 0, 0, 0);
  if (HOST.opened) HOST.opened(f);
  await openFile(f);
  applyLater();
  syncSaveLabel();
  if (msg) toast(msg, null, null, 4500);
  void work.offsetWidth;
  slide(0, 0, 1, 200); await wait(200); slide(0, 0, 1, 0);
}
let sw = null;
thumbs.addEventListener('touchstart', e => {
  sw = null;
  if (e.touches.length !== 1 || !S.pdf || !dlg.hidden || hostEl.hidden) return;
  const t = e.touches[0], now = performance.now();
  sw = { x: t.clientX, y: t.clientY, top: thumbs.scrollTop <= 0, dir: '', dx: 0, dy: 0, v: 0, lx: t.clientX, lt: now };
}, { passive: true });
thumbs.addEventListener('touchmove', e => {
  if (!sw) return;
  if (e.touches.length !== 1) { if (sw.dir) slide(0, 0, 1, 180); sw = null; return; }
  const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (!sw.firm) {   // 10px動くまでに向きを決める。いちばん上で下へ動いたら、最初から画面を押さえる（ページの跳ね返りを出さない）
    const big = ax >= 10 || ay >= 10;
    if (S.view && big && ax > ay * 1.2) sw.dir = 'x';
    else if (sw.top && dy > 0 && dy >= ax) sw.dir = 'y';
    else if (big) { if (sw.dir) slide(0, 0, 1, 120); work.classList.remove('moving'); sw = null; return; }   // ふつうのスクロール
    else if (!sw.dir) return;
    if (big) sw.firm = true;
    work.classList.add('moving');
  }
  if (e.cancelable) e.preventDefault();
  const now = performance.now();
  sw.v = (t.clientX - sw.lx) / Math.max(1, now - sw.lt); sw.lx = t.clientX; sw.lt = now;
  sw.dx = dx; sw.dy = dy;
  if (sw.dir === 'x') slide(sibling(dx < 0 ? 1 : -1) ? dx : dx * 0.3, 0, 1, 0);   // 先がないときは重く
  else { const p = Math.max(0, dy); slide(0, p, Math.max(0.3, 1 - p / 420), 0); }
}, { passive: false });
thumbs.addEventListener('touchcancel', () => { if (sw && sw.dir) { work.classList.remove('moving'); slide(0, 0, 1, 180); } sw = null; });
thumbs.addEventListener('touchend', async e => {
  const g = sw;
  if (!g || e.touches.length) return;
  sw = null;
  if (!g.dir) return;
  work.classList.remove('moving');
  const w = work.clientWidth || innerWidth, h = work.clientHeight || innerHeight;
  if (g.dir === 'x') {
    const d = g.dx < 0 ? 1 : -1, f = sibling(d);
    const go = f && (Math.abs(g.dx) > Math.min(110, w * 0.28) || (Math.abs(g.dx) > 40 && Math.abs(g.v) > 0.45 && Math.sign(g.v) === Math.sign(g.dx)));
    if (go) await goTo(f, d); else slide(0, 0, 1, 180);
    return;
  }
  if (g.dy <= Math.min(110, h * 0.28)) { slide(0, 0, 1, 180); return; }
  if (S.dirty) { slide(0, 0, 1, 160); await goBack(); return; }   // 確かめてから閉じる
  slide(0, Math.round(h * 0.6), 0, 180); await wait(180);
  await goBack();
  slide(0, 0, 1, 0);
});
/* 保存の準備：削除を変えるたびに、少し待ってから書き出しておく。「保存」を押したらすぐ共有シートを出せる */
let pre = null, preT = 0;
const preKey = () => S.gen + '|' + S.order.join(',');
function schedulePre() {
  clearTimeout(preT);
  if (pre && pre.k !== preKey()) pre = null;
  if (!S.pdf || BR || !S.dirty || window.claude?.use || laterOK()) return;   // フォルダの中では整理の予定に入れるので作らない
  const k = preKey();
  preT = setTimeout(async () => {
    try {
      const bytes = await extract();
      if (!bytes || k !== preKey()) return;
      const blob = new Blob([bytes], { type: 'application/pdf' });   // 先に写しを取る（ページ数を確かめると、元のデータは pdf.js に渡って空になる）
      if (await pageCount(bytes) === nPages() && k === preKey()) pre = { k, blob };
    } catch {}
  }, 600);
}
function savedNow(how) {   // 保存できたあと：予定からも外し、短いお知らせだけ
  setDirty(false); noteEdits(true); pre = null;
  if (laterOK()) HOST.later.clear(S.file);
  S.laterMode = false;
  toast(how);
}

/* 上のタイトル：タップで1ページ目へ。下にはらうと一覧へ（どこを読んでいても） */
const barEl = $('#bar'), ttlEl = $('#ttl');
ttlEl.addEventListener('click', () => { if (S.pdf) thumbs.scrollTo({ top: 0, behavior: 'smooth' }); });
function appSlide(y, op, ms) {
  app.style.transition = ms ? `transform ${ms}ms ease, opacity ${ms}ms ease` : '';
  app.style.transform = y ? `translateY(${Math.round(y)}px)` : '';
  app.style.opacity = op >= 1 ? '' : String(op);
}
let tb = null;
barEl.addEventListener('touchstart', e => {
  tb = null;
  if (e.touches.length !== 1 || hostEl.hidden || !dlg.hidden) return;
  const t = e.touches[0];
  tb = { x: t.clientX, y: t.clientY, on: false, dy: 0 };
}, { passive: true });
barEl.addEventListener('touchmove', e => {
  if (!tb) return;
  const t = e.touches[0], dx = t.clientX - tb.x, dy = t.clientY - tb.y;
  if (!tb.on) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (dy > 0 && dy > Math.abs(dx) * 1.2) tb.on = true; else { tb = null; return; }
  }
  if (e.cancelable) e.preventDefault();
  tb.dy = Math.max(0, dy);
  appSlide(tb.dy, Math.max(0.35, 1 - tb.dy / 500), 0);
}, { passive: false });
barEl.addEventListener('touchcancel', () => { if (tb && tb.on) appSlide(0, 1, 180); tb = null; });
barEl.addEventListener('touchend', async e => {
  const g = tb;
  if (!g || e.touches.length) return;
  tb = null;
  if (!g.on) return;
  if (g.dy < Math.min(100, innerHeight * 0.18)) { appSlide(0, 1, 180); return; }
  if (S.dirty) { appSlide(0, 1, 160); await goBack(); return; }   // 確かめてから閉じる
  appSlide(innerHeight * 0.7, 0, 200); await wait(200);
  await goBack();
  appSlide(0, 1, 0);
});
document.addEventListener('keydown', e => {   // キーボードでは ← → で前・次のPDF
  if (hostEl.hidden || !dlg.hidden || !nm.hidden || !S.pdf || !S.view || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const d = e.key === 'ArrowRight' ? 1 : -1, f = sibling(d);
  if (f) { e.preventDefault(); goTo(f, d); }
});
/* ---------- 名前を付ける（フォルダから開いたPDF。「編集」のとき上の「名前」） ----------
   表紙の文字から名前の候補を出し、タップして直して「決める」。名前の変更は整理の予定に入り、整理の「実行」でScriptableが変える。
   候補は、PDFの中の文字（大きい順）・PDFに入っている題名・表紙の画像の読み取り（Tesseract.js。同じフォルダの tesseract*.js と jpn*.traineddata.gz。どこにも送らない）。
   表紙を指でなぞって囲むと、そこだけ読み取る（横書きか縦書きかは、囲んだ形と読めぐあいで決める） */
const NM_PX = 1600;   // 表紙を描く大きさ（長い辺）。囲んだところはここから切り出して読む
const nameOf = () => (HOST.name && S.pdf && S.file && laterOK() ? HOST.name.get(S.file) : null);
const nameBtn = document.createElement('button');
nameBtn.className = 'tb'; nameBtn.id = 'nameBtn'; nameBtn.textContent = '名前'; nameBtn.hidden = !HOST.name;
editTgl.before(nameBtn);
/* ---------- ファイルの削除（見るときの上の「削除」。フォルダから開いたPDF） ----------
   削除する予定に入れて、次のPDFへ（なければ前のPDF、どちらもなければそのまま）。「取り消す」で戻せる（ほかの予定も元どおり）。
   本当に消すのは整理の「実行」（Scriptable。そこで1回確かめる）。削除予定のPDFを開くと「削除をやめる」になる */
const fdelBtn = document.createElement('button');
fdelBtn.className = 'tb'; fdelBtn.id = 'fdelBtn'; fdelBtn.textContent = '削除'; fdelBtn.hidden = !HOST.del;
editTgl.before(fdelBtn);
{
  const st = document.createElement('style');
  st.textContent = '#fdelBtn{color:var(--red)}#fdelBtn[hidden],#app:not(.view) #fdelBtn{display:none}#app.empty #fdelBtn{visibility:hidden}';
  R.appendChild(st);
}
function delOf() { return HOST.del && S.pdf && S.file && laterOK() ? HOST.del.get(S.file) : null; }
function fdelSync() { const r = delOf(); fdelBtn.textContent = r && r.on && !r.why ? '削除をやめる' : '削除'; }
fdelBtn.addEventListener('click', async () => {
  if (!S.pdf || !dlg.hidden) return;
  const r = delOf();
  if (!r) { toast('削除できるのは、「フォルダを開く」で開いたPDFです（ファイルは整理の「実行」でScriptableが消すため）。このPDFのあるフォルダを開いてから、もう一度', null, null, 6000); return; }
  if (r.why) { toast(r.why, null, null, 4500); return; }
  const f = S.file, name = S.name;
  if (r.on) { HOST.del.set(f, false); updateCounts(); fdelSync(); toast(`「${name}」の削除をやめました`, null, null, 3000); return; }
  S.laterMode = false; setDirty(false);   // このPDFのページの削除は、もう要らない（閉じるときに予定へ入れ直さない）
  const undo = HOST.del.set(f, true), nx = sibling(1), pv = nx ? null : sibling(-1);
  if (nx || pv) await goTo(nx || pv, nx ? 1 : -1);
  else { updateCounts(); fdelSync(); }
  toast(`「${name}」を削除する予定にしました（整理の「実行」で消えます）`, '取り消す', () => {
    if (undo) undo();
    if (S.file !== f && (nx || pv)) goTo(f, nx ? -1 : 1);
    else { updateCounts(); fdelSync(); }
  }, 7000);
});
{
  const st = document.createElement('style');
  st.textContent = `
#nameBtn[hidden],#app.view #nameBtn{display:none}
#nm{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;background:var(--bg);color:var(--ink)}
#nm[hidden]{display:none}
#nmBar{flex:none;display:flex;align-items:center;gap:4px;padding:calc(env(safe-area-inset-top) + 4px) max(6px,env(safe-area-inset-right)) 4px max(6px,env(safe-area-inset-left));background:var(--bar);border-bottom:.5px solid var(--line)}
#nmT{flex:1;margin:0;text-align:center;font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nmOK{background:var(--blue);color:#fff}
#nmBody{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:12px max(14px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
#nmF{display:flex;align-items:center;gap:2px;height:50px;margin:0;padding:0 4px 0 12px;border-radius:12px;background:var(--sheet);box-shadow:0 0 0 1px var(--line)}
#nmF:focus-within{box-shadow:0 0 0 2px var(--blue)}
#nmName{flex:1;width:100%;height:46px;margin:0;padding:0;border:0;background:none;color:var(--ink);font:inherit;font-size:17px;outline:none;-webkit-user-select:text;user-select:text}
#nmExt{flex:none;color:var(--sub);font-size:15px}
#nmClr{flex:none;width:38px;height:38px;border-radius:19px;color:var(--sub)}
#nmClr svg{width:20px;height:20px}
#nmErr{margin:6px 4px 0;color:var(--red);font-size:13px;font-weight:600}
#nmOrig{margin:6px 4px 0;color:var(--sub);font-size:12px;overflow-wrap:anywhere}
#nmErr:empty,#nmOrig:empty{display:none}
#nmChips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}
#nmChips:empty{display:none}
#nmChips button{max-width:100%;min-height:36px;padding:6px 13px;border-radius:18px;background:var(--ctl);color:var(--ink);font-size:15px;line-height:1.3;white-space:normal;text-align:left;overflow-wrap:anywhere}
#nmChips button:active{background:var(--blue);color:#fff}
#nmSt{display:flex;align-items:center;gap:8px;margin:10px 4px 0;color:var(--sub);font-size:13px}
#nmSt:empty{display:none}
#nmSt.busy::before{content:"";flex:none;width:14px;height:14px;border:2px solid var(--ctl);border-top-color:var(--blue);border-radius:50%;animation:sp .8s linear infinite}
#nmCov{position:relative;width:fit-content;max-width:100%;margin:12px auto 0;touch-action:none;-webkit-touch-callout:none;cursor:crosshair}
#nmCv{display:block;width:auto;height:auto;max-width:100%;max-height:min(56vh,640px);background:#fff;box-shadow:var(--shadow)}
#nmBox{position:absolute;border:2px solid var(--blue);border-radius:3px;background:rgba(0,122,255,.14);pointer-events:none}
#nmBox[hidden]{display:none}
.nmPg{display:flex;align-items:center;justify-content:center;gap:6px;margin:6px 0 0;color:var(--sub);font-size:13px;font-variant-numeric:tabular-nums}
.nmPg button{width:44px;height:36px;border-radius:9px;color:var(--blue)}
.nmPg svg{width:20px;height:20px}
.nmHelp{margin:2px 4px 0;color:var(--sub);font-size:13px;text-align:center}
#nmBack{display:flex;margin:16px auto 0;height:40px;padding:0 16px;border-radius:10px;background:var(--ctl);color:var(--blue);font-weight:600}
#nmBack[hidden]{display:none}
`;
  R.appendChild(st);
}
const nm = document.createElement('div');
nm.id = 'nm'; nm.hidden = true;
nm.setAttribute('role', 'dialog'); nm.setAttribute('aria-modal', 'true'); nm.setAttribute('aria-labelledby', 'nmT');
nm.innerHTML = '<header id="nmBar"><button type="button" class="tb" id="nmX">やめる</button><h2 id="nmT">名前を付ける</h2><button type="button" class="tb" id="nmOK">決める</button></header>'
  + '<div id="nmBody">'
  + '<form id="nmF" autocomplete="off"><input id="nmName" type="text" maxlength="120" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="新しい名前"><span id="nmExt">.pdf</span>'
  + '<button type="button" id="nmClr" aria-label="名前を消す"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm3.8 12-1.3 1.3L12 13.3l-2.5 2.5-1.3-1.3 2.5-2.5-2.5-2.5 1.3-1.3 2.5 2.5 2.5-2.5 1.3 1.3-2.5 2.5z"/></svg></button></form>'
  + '<p id="nmErr" role="alert"></p><p id="nmOrig"></p>'
  + '<div id="nmChips" role="group" aria-label="名前の候補"></div>'
  + '<p id="nmSt" role="status"></p>'
  + '<div id="nmCov"><canvas id="nmCv" width="12" height="17" role="img" aria-label="表紙。指でなぞって囲むと、そこを読み取ります"></canvas><div id="nmBox" hidden></div></div>'
  + '<div class="nmPg"><button type="button" id="nmPrev" aria-label="前のページ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6 8.5 12l6 6"/></svg></button>'
  + '<span id="nmPgN"></span><button type="button" id="nmNext" aria-label="次のページ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg></button></div>'
  + '<p class="nmHelp">タイトルのところを指でなぞって囲むと、そこだけ読み取ります</p>'
  + '<button type="button" id="nmBack" hidden>元の名前に戻す</button>'
  + '</div>';
app.appendChild(nm);
const nmName = $('#nmName'), nmExt = $('#nmExt'), nmErr = $('#nmErr'), nmOrig = $('#nmOrig'), nmChips = $('#nmChips'), nmSt = $('#nmSt'),
  nmCov = $('#nmCov'), nmCv = $('#nmCv'), nmBox = $('#nmBox'), nmPgN = $('#nmPgN'), nmPrev = $('#nmPrev'), nmNext = $('#nmNext'), nmBack = $('#nmBack'), nmBody = $('#nmBody');
const N = { gen: 0, pos: 0, img: null, f: null, ext: '.pdf', region: [], text: [], ocr: [], meta: '', auto: 0, ocrPages: new Set() };

/* 文字の整え方：全角英数は半角に、日本語の文字のあいだの空白は詰める。ファイル名に使えない「/」「:」は全角に */
const JA = '\\u3005\\u3006\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff';
const jaRe = new RegExp('[' + JA + ']');
const jaGap = new RegExp('([' + JA + '\\u3000-\\u303f])\\s+(?=[' + JA + '\\u3000-\\u303f])', 'g');
const edgeRe = /^[\s|_\-~=.,'"`*#・、。:;]+|[\s|_\-~=,'"`*#・、:;]+$/g;
function tidy(s) {
  s = String(s || '').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\ufffd\u200b-\u200f\u2028\u2029\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(jaGap, '$1').replace(jaGap, '$1');
  s = s.replace(/\//g, '／').replace(/\\/g, '＼').replace(/:/g, '：');
  return s.replace(edgeRe, '').replace(/\s+/g, ' ').trim().slice(0, 80);
}
const jaJoin = (a, b) => (jaRe.test(a.slice(-1)) && jaRe.test(b.charAt(0)) ? a + b : a + ' ' + b);   // 2行に分かれた題名をつなぐ
const KEEP = new RegExp('[0-9A-Za-z' + JA + ']', 'g');
function junk(s) {   // 名前にならないもの：記号ばかり・数字だけ・値段・ISBN・URL など
  if (!s) return true;
  const all = s.replace(/\s/g, ''), keep = (all.match(KEEP) || []).length;
  if (!keep || keep < all.length * 0.6) return true;
  if (keep < 2 && !jaRe.test(all)) return true;
  if (/^[\d.\-]+$/.test(all)) return true;
  return /ISBN|C\d{4}|[¥￥]|\d円|定価|本体価格|税込|税別|https?：|www\.|\.(com|co\.jp|jp|net|org)\b|©|copyright|all rights/i.test(s);
}
const keyOf = (t) => t.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
function drawChips() {
  const seen = new Set(), out = [];
  const add = (t) => { const k = t && keyOf(t); if (k && !seen.has(k)) { seen.add(k); out.push(t); } };
  N.region.forEach(add); N.text.forEach(add);
  N.ocr.slice().sort((a, b) => b.s - a.s).forEach((c) => add(c.t));
  add(N.meta);
  nmChips.textContent = '';
  for (const t of out.slice(0, 12)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; nmChips.appendChild(b); }
}
function nmSay(t, busy) { nmSt.textContent = t || ''; nmSt.classList.toggle('busy', !!busy); }
const SAY_PICK = '候補をタップすると名前の欄に入ります。違うときは、表紙のタイトルのところを指でなぞって囲んでください';
const SAY_NONE = '表紙から文字を見つけられませんでした。タイトルのところを指でなぞって囲むと、そこだけ読み取ります';

/* PDFの中の文字（大きい順。同じ大きさで続く行は、つないだものも）と、PDFに入っている題名 */
async function pageText(o) {
  const page = await S.pdf.getPage(o + 1);
  const tc = await page.getTextContent();
  const lines = [];
  let cur = null;
  for (const it of tc.items) {
    if (typeof it.str !== 'string') continue;
    if (!it.str.trim()) { if (cur) cur.t += ' '; if (it.hasEOL) cur = null; continue; }
    const [a, b, c, d, e, f] = it.transform, st = tc.styles && tc.styles[it.fontName], vert = !!(st && st.vertical);
    const size = Math.max(Math.hypot(a, b), Math.hypot(c, d)) || it.height || 0;
    if (cur && cur.vert === vert && Math.abs(size - cur.size) <= cur.size * 0.2 && (vert ? Math.abs(e - cur.e) : Math.abs(f - cur.f)) < size * 0.7) cur.t += it.str;
    else { cur = { t: it.str, size, vert, e, f }; lines.push(cur); }
    if (it.hasEOL) cur = null;
  }
  page.cleanup();
  const L = lines.map((l) => ({ t: tidy(l.t), size: l.size })).filter((l) => l.size > 0 && !junk(l.t));
  const all = L.slice();
  for (let i = 0; i < L.length; i++) {
    let t = L[i].t;
    for (let j = i + 1; j < L.length && j < i + 3 && Math.abs(L[j].size - L[i].size) <= L[i].size * 0.15; j++) {
      t = jaJoin(t, L[j].t);
      all.push({ t: t.slice(0, 80), size: L[i].size * (1 + 0.001 * (j - i)) });
    }
  }
  all.sort((x, y) => y.size - x.size);
  return all.slice(0, 6).map((l) => l.t);
}
async function metaTitle() {
  try {
    const m = await S.pdf.getMetadata();
    let t = (m && m.metadata && typeof m.metadata.get === 'function' && m.metadata.get('dc:title')) || (m && m.info && m.info.Title) || '';
    t = tidy(String(t).replace(/^Microsoft (Word|PowerPoint|Excel) - /i, '').replace(/\.(docx?|pptx?|xlsx?|pdf|indd|ai|psd|jpe?g|png|tiff?|txt|pages|key)$/i, ''));
    const stem = S.name.replace(/\.[^.]+$/, '');
    if (junk(t) || keyOf(t) === keyOf(tidy(stem)) || /^(untitled|無題|ドキュメント|document|scan|img|dsc|image|microsoft word)[\s_\-\d]*$/i.test(t)) return '';
    return t;
  } catch { return ''; }
}

/* 表紙の画像の読み取り（Tesseract.js）：横書き（jpn）と縦書き（jpn_vert）。部品は使うときに読み込み、しばらく使わなければ片付ける */
const OCR = (() => {
  const dir = new URL('.', HOST.base || document.baseURI).href;   // アプリと同じフォルダ（手でアップロードしやすいよう、フォルダに分けない）
  const ws = new Map(), q = new Map();
  let libP = null, idleT = 0, say = null;
  const lib = () => libP || (libP = new Promise((ok, ng) => {
    if (window.Tesseract) { ok(window.Tesseract); return; }
    const s = document.createElement('script');
    s.src = dir + 'tesseract.min.js'; s.async = true;
    s.onload = () => (window.Tesseract ? ok(window.Tesseract) : ng(new Error('ocr-lib')));
    s.onerror = () => ng(new Error('ocr-lib'));
    document.head.appendChild(s);
  }).catch((e) => { libP = null; throw e; }));
  function worker(lang) {
    if (!ws.has(lang)) {
      let tm = 0;
      const p = lib().then((T) => Promise.race([
        T.createWorker(lang, 1, { workerPath: dir + 'tesseract-worker.min.js', corePath: dir + 'tesseract-core-simd-lstm.wasm.js', langPath: dir.replace(/\/$/, ''),
          workerBlobURL: false, cacheMethod: 'none', gzip: true, logger: (m) => { if (say && m && m.status && m.status !== 'recognizing text') say(m); } }),
        new Promise((_, ng) => { tm = setTimeout(() => ng(new Error('ocr-timeout')), 150000); }),
      ])).finally(() => clearTimeout(tm));
      p.catch(() => { if (ws.get(lang) === p) ws.delete(lang); });
      ws.set(lang, p);
    }
    return ws.get(lang);
  }
  const job = (lang, fn) => { const p = (q.get(lang) || Promise.resolve()).then(fn, fn); q.set(lang, p.catch(() => {})); return p; };   // 1つの読み取り部品は、1つずつ順に
  function lines(img, lang, psm) {
    clearTimeout(idleT);
    return job(lang, async () => {
      const w = await worker(lang);
      await w.setParameters({ tessedit_pageseg_mode: psm });
      const r = await w.recognize(img, {}, { blocks: true, text: false });
      const out = [];
      let pi = 0;
      for (const b of (r && r.data && r.data.blocks) || []) for (const p of b.paragraphs || []) { pi++; for (const l of p.lines || []) if (l.bbox) out.push({ t: l.text || '', c: l.confidence || 0, b: l.bbox, p: pi }); }
      return out;
    }).finally(() => { clearTimeout(idleT); idleT = setTimeout(end, 180000); });
  }
  function end() { clearTimeout(idleT); for (const p of ws.values()) p.then((w) => w.terminate(), () => {}); ws.clear(); q.clear(); }
  const why = (e) => {
    const m = String((e && e.message) || e);
    return /ocr-lib/.test(m) ? '表紙を読み取る部品を読み込めませんでした（通信できるところで、もう一度開いてください）。名前は手で入れられます'
      : /ocr-timeout/.test(m) ? '表紙を読み取る準備が終わりませんでした（通信を確かめて、もう一度）。名前は手で入れられます'
        : 'この画面では表紙の画像を読み取れませんでした。名前は手で入れられます';
  };
  return { lines, end, why, set say(f) { say = f; } };
})();
OCR.say = (m) => { if (!nm.hidden && nmSt.classList.contains('busy')) nmSay(/language|core|initializ/.test(m.status) ? '表紙を読み取る準備をしています…（はじめてのときは、部品を約8MB読み込みます）' : nmSt.textContent, true); };
function scaledOf(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  if (k >= 1) return src;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const pngOf = (c) => new Promise((ok, ng) => c.toBlob((b) => (b ? ok(b) : ng(new Error('toBlob'))), 'image/png'));
function edgeOf(src, x, y, w, h) {   // 囲んだところのふちの色（読み取り用に余白を足すときの色）
  try {
    const g = src.getContext('2d'), R = [], G = [], B = [];
    const take = (a, b, c, d) => { const D = g.getImageData(a, b, c, d).data; for (let i = 0; i < D.length; i += 4) { R.push(D[i]); G.push(D[i + 1]); B.push(D[i + 2]); } };
    take(x, y, w, 1); take(x, y + h - 1, w, 1); take(x, y, 1, h); take(x + w - 1, y, 1, h);
    const mid = (A) => A.sort((p, q) => p - q)[A.length >> 1];
    return `rgb(${mid(R)},${mid(G)},${mid(B)})`;
  } catch { return '#fff'; }
}
function cropOf(src, fr) {
  const W = src.width, H = src.height;
  const x = Math.max(0, Math.floor(fr.x * W)), y = Math.max(0, Math.floor(fr.y * H));
  const w = Math.max(2, Math.min(W - x, Math.ceil(fr.w * W))), h = Math.max(2, Math.min(H - y, Math.ceil(fr.h * H)));
  const big = Math.max(w, h), k = big < 800 ? Math.min(3, 800 / big) : big > 2000 ? 2000 / big : 1;
  const pad = Math.round((Math.min(w, h) * 0.15 + 8) * k), cw = Math.round(w * k), ch = Math.round(h * k);
  const c = document.createElement('canvas');
  c.width = cw + pad * 2; c.height = ch + pad * 2;
  const g = c.getContext('2d');
  g.fillStyle = edgeOf(src, x, y, w, h); g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, x, y, w, h, pad, pad, cw, ch);
  return c;
}
/* 表紙ぜんぶを読んだ結果から候補：大きい文字ほど上。向きの合わない行・自信のない行は使わない */
function wholeCands(ls, vert, W, H) {
  const big = Math.max(W, H), out = [];
  const L = ls.map((l) => {
    const t = tidy(l.t), w = l.b.x1 - l.b.x0, h = l.b.y1 - l.b.y0, n = t.replace(/\s/g, '').length;
    const g = (vert ? w : h) / big;
    const ok = l.c >= 55 && !junk(t) && (n >= 2 ? (vert ? h >= w * 0.9 : w >= h * 0.9) : l.c >= 90 && g >= 0.06);
    return { t, g, c: l.c, p: l.p, ok, s: g * (l.c / 100) * (l.c / 100) };
  });
  L.forEach((l, i) => {
    if (!l.ok) return;
    out.push({ t: l.t, s: l.s });
    const m = L[i + 1];   // 同じかたまりで大きさのそろう次の行（2行に分かれた題名）
    if (m && m.ok && m.p === l.p && m.g / l.g > 0.75 && m.g / l.g < 1.33) out.push({ t: jaJoin(l.t, m.t).slice(0, 80), s: Math.max(l.s, m.s) * 1.05 });
  });
  return out;
}
/* 囲んだところを読んだ結果：行をつないで1つに（大きさのそろう日本語の行は詰めて、ほかは空白で） */
function boxText(ls, vert) {
  const L = ls.map((l) => ({ t: tidy(l.t), c: l.c, g: vert ? l.b.x1 - l.b.x0 : l.b.y1 - l.b.y0 })).filter((l) => l.t && l.c >= 25);
  if (!L.length) return null;
  let t = '', g0 = 0;
  for (const l of L) { t = !t ? l.t : g0 && l.g / g0 > 0.7 && l.g / g0 < 1.43 ? jaJoin(t, l.t) : t + ' ' + l.t; g0 = l.g; }
  const len = (x) => x.replace(/\s/g, '').length, n = L.reduce((a, l) => a + len(l.t), 0);
  const conf = L.reduce((a, l) => a + l.c * len(l.t), 0) / Math.max(1, n);
  return { t: tidy(t), lines: L.map((l) => l.t), score: conf * Math.min(4, n / L.length) };
}
async function readWhole(gen) {
  const pos = N.pos;
  N.auto = gen; N.ocrPages.add(pos);
  nmSay('表紙の画像から文字を読み取っています…', true);
  try {
    const src = scaledOf(N.img, 1100), img = await pngOf(src);
    let found = 0;
    for (const [lang, psm, vert] of [['jpn', '11', false], ['jpn_vert', '3', true]]) {
      if (gen !== N.gen || N.auto !== gen || nm.hidden) return;   // 別のページへ移った・囲んで読むほうを先に
      const c = wholeCands(await OCR.lines(img, lang, psm), vert, src.width, src.height);
      if (gen !== N.gen || nm.hidden) return;
      found += c.length; N.ocr.push(...c); drawChips();
    }
    if (N.auto === gen) nmSay(found ? SAY_PICK : SAY_NONE);
  } catch (e) { if (gen === N.gen && N.auto === gen) nmSay(OCR.why(e)); }
}
async function readBox(fr) {
  const gen = N.gen, img0 = N.img;
  if (!img0) return;
  N.auto = 0;
  const asp = (fr.w * img0.width) / Math.max(1, fr.h * img0.height);   // 横長なら横書き、縦長なら縦書き、どちらでもなければ両方読んでよいほう
  const tries = asp >= 1.4 ? [['jpn', '6', false]] : asp <= 0.71 ? [['jpn_vert', '5', true]] : [['jpn', '6', false], ['jpn_vert', '5', true]];
  nmSay('囲んだところを読み取っています…', true);
  try {
    const img = await pngOf(cropOf(img0, fr)), got = [];
    for (const [lang, psm, vert] of tries) {
      const r = boxText(await OCR.lines(img, lang, psm), vert);
      if (gen !== N.gen || nm.hidden) return;
      if (r && r.t) got.push(r);
    }
    got.sort((a, b) => b.score - a.score);
    if (!got.length) { nmSay('読み取れませんでした。タイトルだけを、少し余白をつけて囲み直してみてください'); return; }
    const best = got[0];
    nmName.value = best.t; nmErr.textContent = '';
    const more = [best.t].concat(best.lines.length > 1 ? best.lines : [], got.slice(1).filter((r) => r.score >= best.score * 0.8).map((r) => r.t));
    N.region = more.concat(N.region).slice(0, 6);
    drawChips();
    nmSay('読み取った文字を名前の欄に入れました。直してから「決める」。違うときは囲み直すか、候補をタップ');
  } catch (e) { if (gen === N.gen) nmSay(OCR.why(e)); }
}
/* 表紙（いまの並びの1ページ目。‹ › でほかのページも）を描いて、候補を集める */
async function nmShow(pos) {
  const gen = ++N.gen, n = nPages();
  N.pos = pos = clamp(pos, 0, n - 1); N.img = null; N.auto = 0;
  nmBox.hidden = true;
  nmPgN.textContent = `${pos + 1} / ${n}ページ`;
  nmPrev.disabled = pos <= 0; nmNext.disabled = pos >= n - 1;
  nmSay('表紙を表示しています…', true);
  const o = S.order[pos];
  try {
    const page = await S.pdf.getPage(o + 1);
    const v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(8, NM_PX / Math.max(v1.width, v1.height)) });
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
    await page.render({ canvas: c, viewport: vp, background: '#fff' }).promise;
    if (gen !== N.gen || nm.hidden) return;
    nmCv.width = c.width; nmCv.height = c.height;
    nmCv.getContext('2d').drawImage(c, 0, 0);
    c.width = c.height = 1;
    N.img = nmCv;
  } catch (e) {
    if (gen === N.gen) nmSay('このページを表示できませんでした。名前は手で入れられます');
    return;
  }
  let t = [];
  try { t = await pageText(o); } catch {}
  if (gen !== N.gen || nm.hidden) return;
  N.text = N.text.concat(t.filter((x) => !N.text.includes(x)));
  drawChips();
  if (!t.length && !N.ocrPages.has(pos)) readWhole(gen);   // 文字の入っていない（スキャンした）表紙は、画像から読む
  else nmSay(t.length || N.region.length || N.ocr.length ? SAY_PICK : SAY_NONE);
}
function nmOpen() {
  const r = nameOf();
  if (!r) { toast('名前を変えられるのは、「フォルダを開く」で開いたPDFです（名前は整理の「実行」でScriptableが変えるため）。このPDFのあるフォルダを開いてから、もう一度', null, null, 6000); return; }
  if (r.why) { toast(r.why, null, null, 3500); return; }
  thinClose(true);
  const m = /\.[^./]+$/.exec(r.name);
  Object.assign(N, { f: S.file, ext: m ? m[0] : '', region: [], text: [], ocr: [], meta: '', auto: 0, ocrPages: new Set() });
  nmExt.textContent = N.ext;
  nmName.value = N.ext ? r.name.slice(0, -N.ext.length) : r.name;
  nmErr.textContent = '';
  nmOrig.textContent = r.name !== r.orig ? `元の名前：${r.orig}` : '';
  nmBack.hidden = r.name === r.orig;
  nmChips.textContent = '';
  nm.hidden = false;
  nmBody.scrollTop = 0;
  metaTitle().then((t) => { if (t && !nm.hidden && N.f === S.file) { N.meta = t; drawChips(); } });
  nmShow(0);
}
function nmClose() {
  if (nm.hidden) return;
  nm.hidden = true; N.gen++; N.auto = 0; N.img = null; drag = null;
  nmCv.width = 12; nmCv.height = 17;
  try { nmName.blur(); } catch {}
}
function nmDone(msg) {
  nmClose();
  updateCounts();
  if (msg) toast(msg, null, null, 3500);
}
function nmApply() {
  const r = nameOf();
  if (!r) { nmClose(); return; }
  let v = nmName.value.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (N.ext && v.toLowerCase().endsWith(N.ext.toLowerCase())) v = v.slice(0, -N.ext.length).trim();
  if (!v) { nmErr.textContent = '名前を入れてください'; return; }
  const name = v + N.ext;
  if (name === r.name) { nmClose(); return; }
  const err = HOST.name.check(S.file, name);
  if (err) { nmErr.textContent = err; return; }
  nmDone(HOST.name.set(S.file, name));
}
nameBtn.addEventListener('click', nmOpen);
$('#nmX').addEventListener('click', nmClose);
$('#nmOK').addEventListener('click', nmApply);
let nmIME = false, nmIMEt = 0;   // 日本語入力の変換を確定する Enter では決めない
nmName.addEventListener('compositionstart', () => { nmIME = true; });
nmName.addEventListener('compositionend', () => { nmIME = false; nmIMEt = Date.now(); });
$('#nmF').addEventListener('submit', (e) => { e.preventDefault(); if (nmIME || Date.now() - nmIMEt < 200) return; nmApply(); });
$('#nmClr').addEventListener('click', () => { nmName.value = ''; nmErr.textContent = ''; nmName.focus(); });
nmName.addEventListener('input', () => { nmErr.textContent = ''; });
nmChips.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  nmName.value = b.textContent; nmErr.textContent = '';
  nmName.focus();
  try { const k = nmName.value.length; nmName.setSelectionRange(k, k); } catch {}
});
nmPrev.addEventListener('click', () => nmShow(N.pos - 1));
nmNext.addEventListener('click', () => nmShow(N.pos + 1));
nmBack.addEventListener('click', () => {
  const r = nameOf();
  if (!r) { nmClose(); return; }
  const err = HOST.name.check(S.file, r.orig);
  if (err) { nmErr.textContent = err; return; }
  nmDone(HOST.name.set(S.file, null));
});
/* 表紙を指でなぞって囲む：離したら、そこを読み取る */
let drag = null;
function boxShow(d) {
  const r = d.r, cx = (v, a, b) => Math.min(b, Math.max(a, v));
  const x0 = cx(Math.min(d.x0, d.x1), r.left, r.right) - r.left, x1 = cx(Math.max(d.x0, d.x1), r.left, r.right) - r.left;
  const y0 = cx(Math.min(d.y0, d.y1), r.top, r.bottom) - r.top, y1 = cx(Math.max(d.y0, d.y1), r.top, r.bottom) - r.top;
  Object.assign(nmBox.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
  nmBox.hidden = false;
  return { x: x0 / r.width, y: y0 / r.height, w: (x1 - x0) / r.width, h: (y1 - y0) / r.height, pw: x1 - x0, ph: y1 - y0 };
}
nmCov.addEventListener('pointerdown', (e) => {
  if (!N.img || e.button > 0 || drag) return;
  e.preventDefault();
  if (R.activeElement === nmName) nmName.blur();
  drag = { r: nmCv.getBoundingClientRect(), x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, id: e.pointerId, on: false };
  try { nmCov.setPointerCapture(e.pointerId); } catch {}
});
nmCov.addEventListener('pointermove', (e) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  e.preventDefault();
  d.x1 = e.clientX; d.y1 = e.clientY;
  if (!d.on && Math.hypot(d.x1 - d.x0, d.y1 - d.y0) < 8) return;
  d.on = true; boxShow(d);
});
const dragEnd = (e) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = null;
  if (!d.on) return;
  if (e.type === 'pointercancel') { nmBox.hidden = true; return; }
  const fr = boxShow(d);
  if (fr.pw < 14 || fr.ph < 10) { nmBox.hidden = true; return; }
  readBox(fr);
};
nmCov.addEventListener('pointerup', dragEnd);
nmCov.addEventListener('pointercancel', dragEnd);
document.addEventListener('keydown', (e) => { if (!nm.hidden && e.key === 'Escape') { e.preventDefault(); nmClose(); } });

return {
  element: hostEl,
  lib: loadLib,
  docOpts: lib => docOpts(lib),
  async open(file) {
    slide(0, 0, 1, 0);
    appSlide(0, 1, 0);
    hostEl.hidden = false;
    S.view = true; app.classList.add('view'); editTgl.textContent = '編集'; TDPR = sharp();
    S.editTz = 0; S.tz = 1e9; S.tzKept = true;
    await openFile(file);
    applyLater();
    syncSaveLabel();
  },
  get open_() { return !hostEl.hidden; },
};
}
};
window.PdfView.VERSION = '2026.12.25 12:59';   // index.html の APP_VERSION と同じ（tools/stamp.py で入れる）
