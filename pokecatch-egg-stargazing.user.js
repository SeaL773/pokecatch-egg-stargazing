// ==UserScript==
// @name         Egg Stargazing
// @name:zh-CN   孵蛋观星
// @namespace    seal.pokecatch.shinyegg
// @version      1.6.1
// @description  Poke'Catch daycare helper: see which eggs will hatch shiny and what Pokémon is inside. Read-only.
// @description:zh-CN  Poke'Catch 培育屋助手：提前算出每颗蛋是不是异色、会孵出什么宝可梦。只读，不改存档。
// @license      MIT
// @author       SeaL773
// @match        https://pokecatch-online.app/*
// @match        https://pokecatch-online.pages.dev/*
// @icon         https://pokecatch-online.app/assets/items/mystery-egg.png
// @grant        none
// @run-at       document-start
// @noframes
// @homepageURL  https://github.com/SeaL773/pokecatch-egg-stargazing
// @supportURL   https://github.com/SeaL773/pokecatch-egg-stargazing/issues
// @downloadURL  https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js
// @updateURL    https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js
// ==/UserScript==

(function runOnVerifiedBuild(start) {
  'use strict';
  // Decide when the verified main script is inserted, before it executes; start() itself runs one task later.
  // BUILD and URL are deployment identifiers, not a digest of the response bytes.
  const BUILD = '451b9f1a63';
  // Both bundles carry this BUILD; the second only re-obfuscates the game's domain-lock code.
  const MAINS = ['https://pokecatch-online.app/bundle/app.6cf4932077.js', 'https://pokecatch-online.app/bundle/app.d9070633e4.js'];
  const GAME_ORIGIN = 'https://pokecatch-online.app';
  // Covers slow CSS, vendor and language downloads plus boot.js's bounded waits.
  const MAX_WAIT_MS = 180000;
  if (location.origin !== GAME_ORIGIN) return; // pages.dev only redirects to the game origin.
  const mainURL = (node) => {
    const raw = node.tagName === 'SCRIPT' ? node.src
      : node.tagName === 'LINK' && node.rel === 'preload' && node.as === 'script' ? node.href : '';
    if (!raw) return null;
    try {
      const url = new URL(raw);
      return /^\/bundle\/app(?:[.-][^/]*)?\.js$/.test(url.pathname) ? url : null;
    } catch { return null; }
  };
  const verified = (url, script) => window.BUILD === BUILD &&
    MAINS.some((main) => url.href === main || (script && url.href === main + '?r=' + BUILD));
  const warn = () => console.warn('[Egg Stargazing / 孵蛋观星] 已停用：游戏构建未验证、加载超时或脚本启动过晚。请更新插件并刷新。Disabled: unverified game build, load timeout or late injection. Update the userscript and reload.');
  if ([...document.scripts].some(mainURL)) { warn(); return; }

  let settled = false;
  let observer = null;
  let deadline = 0;
  const finish = (allowed, quiet) => {
    if (settled) return;
    settled = true;
    if (observer) observer.disconnect();
    clearTimeout(deadline);
    // PokeCatch Tools uses the same guard and starts synchronously in its own observer callback. Callbacks for
    // one insertion all run in the same microtask checkpoint, so a task later it has started whatever the install order.
    if (allowed) setTimeout(start); else if (!quiet) warn();
  };
  // Pages without the game's boot script (such as /privacy) are not the game: stop quietly.
  const checkGamePage = () => {
    if (window.BUILD === undefined && !document.querySelector('script[src*="/boot.js"]')) finish(false, true);
  };
  // Returns true once a verdict has been reached.
  const inspect = (nodes) => {
    let found = false;
    for (const node of nodes) {
      if (!node.isConnected) continue;
      const url = mainURL(node);
      if (!url) continue;
      const script = node.tagName === 'SCRIPT';
      if (!verified(url, script) || (script && found)) { finish(false); return true; }
      if (script) found = true;
    }
    if (found) finish(true);
    return found;
  };
  // A userscript-manager start after boot.js but before the main script is still early enough.
  if (inspect(document.querySelectorAll('link[rel="preload"][as="script"]'))) return;
  observer = new MutationObserver((records) => {
    const nodes = new Set();
    for (const record of records) {
      if (record.type === 'attributes') nodes.add(record.target);
      else for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        nodes.add(node);
        node.querySelectorAll('script[src], link[rel="preload"][as="script"]').forEach((child) => nodes.add(child));
      }
    }
    inspect(nodes);
  });
  deadline = setTimeout(() => finish(false), MAX_WAIT_MS);
  observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href', 'rel', 'as'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkGamePage, { once: true });
  else checkGamePage();
})(function () {
  'use strict';
  // Merged into PokeCatch Tools (its Eggs tab). PokeCatch Tools also sets __eggQuery, so check it first.
  if (window.__pcTools) {
    console.info('[Egg Stargazing / 孵蛋观星] 已并入 PokeCatch 工具箱（原按图索骥），本脚本不再运行，可在脚本管理器里卸载。' +
      'Merged into PokeCatch Tools (formerly Catch Compass); this script stands down and can be uninstalled.');
    return;
  }
  if (window.__eggQuery) return;
  window.__eggQuery = true;
  // After a server tool warning the script stays off for good: no panel, no timer
  if (isOff()) { offNotice(); return; }

  // ---------- Game data (from the game's PENSION config) ----------
  const SAVE_KEY = 'gachamon-save-v1';
  const DITTO = 132;
  const BASE = 1 / 512;     // base shiny rate
  const PARENT = 1 / 16;    // the laying parent is shiny (including a second Ditto)
  const PARENT_OLD = 0.1;   // eggs laid by older game versions
  const BERRY = 2;          // Ditto ate a Belue Berry: rate x2
  const NO_EGG = new Set([137, 233, 474, 442, 479, 47901, 47902, 47903, 47904, 47905, 556]);
  // v0.5.21 QUEST_EGG exceptions, keyed by the HABITATS quest recorded in adv.gifts.
  const QUEST_EGG = { 442: 'spiritomb', 479: 'rotom-tv', 47901: 'rotom-heat', 47902: 'rotom-wash', 47903: 'rotom-frost', 47904: 'rotom-fan', 47905: 'rotom-mow' };
  const LAYS = { 490: 489, 489: 489 };
  const FORM_EGG = { 41201: 41201, 41202: 41202, 41301: 41201, 41302: 41202, 47901: 47901, 47902: 47902, 47903: 47903, 47904: 47904, 47905: 47905, 58501: 58501, 58502: 58502, 58503: 58503, 58601: 58501, 58602: 58502, 58603: 58503 };
  const REGIONS = { kanto: [1, 151], johto: [152, 251], hoenn: [252, 386], sinnoh: [387, 493], unova: [494, 649] };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const LEGEND = new Set([...range(144, 146), 150, 151, ...range(243, 245), ...range(249, 251), ...range(377, 386), ...range(480, 494), ...range(638, 649)]);
  // Pre-evolution map (child:parent, from the game's EVOLUTIONS), used to work out what hatches
  const FROM = Object.fromEntries('2:1,3:2,5:4,6:5,8:7,9:8,11:10,12:11,14:13,15:14,17:16,18:17,20:19,22:21,24:23,25:172,26:25,28:27,30:29,31:30,33:32,34:33,35:173,36:35,38:37,39:174,40:39,42:41,44:43,45:44,47:46,49:48,51:50,53:52,55:54,57:56,59:58,61:60,62:61,64:63,65:64,67:66,68:67,70:69,71:70,73:72,75:74,76:75,78:77,80:79,82:81,85:84,87:86,89:88,91:90,93:92,94:93,97:96,99:98,101:100,103:102,105:104,106:236,107:236,110:109,112:111,113:440,117:116,119:118,121:120,122:439,124:238,125:239,126:240,130:129,134:133,135:133,136:133,139:138,141:140,143:446,148:147,149:148,153:152,154:153,156:155,157:156,159:158,160:159,162:161,164:163,166:165,168:167,169:42,171:170,176:175,178:177,180:179,181:180,182:44,183:298,184:183,185:438,186:61,188:187,189:188,192:191,195:194,196:133,197:133,199:79,202:360,205:204,208:95,210:209,212:123,217:216,219:218,221:220,224:223,226:458,229:228,230:117,232:231,233:137,237:236,242:113,247:246,248:247,253:252,254:253,256:255,257:256,259:258,260:259,262:261,264:263,266:265,267:266,268:265,269:268,271:270,272:271,274:273,275:274,277:276,279:278,281:280,282:281,284:283,286:285,288:287,289:288,291:290,292:290,294:293,295:294,297:296,301:300,305:304,306:305,308:307,310:309,315:406,317:316,319:318,321:320,323:322,326:325,329:328,330:329,332:331,334:333,340:339,342:341,344:343,346:345,348:347,350:349,354:353,356:355,358:433,362:361,364:363,365:364,367:366,368:366,372:371,373:372,375:374,376:375,388:387,389:388,391:390,392:391,394:393,395:394,397:396,398:397,400:399,402:401,404:403,405:404,407:315,409:408,411:410,413:412,414:412,416:415,419:418,421:420,423:422,424:190,426:425,428:427,429:200,430:198,432:431,435:434,437:436,444:443,445:444,448:447,450:449,452:451,454:453,457:456,460:459,461:215,462:82,463:108,464:112,465:114,466:125,467:126,468:176,469:193,470:133,471:133,472:207,473:221,475:281,476:299,477:356,478:361,496:495,497:496,499:498,500:499,502:501,503:502,505:504,507:506,508:507,510:509,512:511,514:513,516:515,518:517,520:519,521:520,523:522,525:524,526:525,528:527,530:529,533:532,534:533,536:535,537:536,541:540,542:541,544:543,545:544,547:546,549:548,552:551,553:552,555:554,558:557,560:559,563:562,565:564,567:566,569:568,571:570,573:572,575:574,576:575,578:577,579:578,581:580,583:582,584:583,586:585,589:588,591:590,593:592,596:595,598:597,600:599,601:600,603:602,604:603,606:605,608:607,609:608,611:610,612:611,614:613,617:616,620:619,623:622,625:624,628:627,630:629,634:633,635:634,637:636'
    .split(',').map((p) => p.split(':').map(Number)));

  const ICON = { egg: 'assets/items/mystery-egg.png', sparkle: 'assets/ui/sparkle.svg' };
  const TIER_MAX = [BASE, BASE * BERRY, PARENT, PARENT * BERRY, Infinity];
  const tierOf = (v) => TIER_MAX.findIndex((m) => v < m);
  // Save fields are untrusted (imports, other tools): ids and egg numbers end up in markup and loops
  const arr = (v) => (Array.isArray(v) ? v : []);
  const isId = (v) => Number.isInteger(v) && v > 0;
  const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
  const GRID = 60;

  const TEXT = {
    zh: {
      title: '孵蛋观星', incubator: '孵化器', empty: '孵化器空着', ready: '可孵化',
      next: '下一颗', nextShiny: '下一只异色', afterShiny: '再下一只', away: (n) => `再生 ${n} 颗`,
      shiny: '异色', normal: '普通', grid: `接下来 ${GRID} 颗`, now: '现在会出', parent: '父母',
      noSave: '没有读到存档，进游戏后再打开', noParent: '培育屋里没有能生蛋的宝可梦', never: '暂时没有',
      tiers: ['必中', '喂果', '异色父母', '父母+果'],
      tips: ['随便放都是异色', '百变怪吃靛莓果就是异色', '父母是异色才是异色', '异色父母加靛莓果才是异色'],
      predShiny: '预测异色', predNormal: '预测普通', pending: '待开蛋',
      predTip: '本地公式预测，服务器结果未确认',
      serverNote: '已绑定账号：开蛋时由服务器决定是否异色。下面的异色标记是本地公式预测，未经服务器验证。',
      predOff: '服务器结果与本地公式不符，异色预测已停用，只显示蛋的种类。',
      check: '服务器对照', checkNone: '还没有服务器孵化的记录。正常孵蛋后会自动对照。',
      checkSum: (n, a, d) => `已记录 ${n} 只服务器孵化的宝可梦：${a} 只与本地公式一致，${d} 只不一致`,
      checkShiny: (p, s) => `本地公式判为异色 ${p} 只，实际异色 ${s} 只`,
      checkOk: '目前全部一致，但样本有限，不能证明服务器一直使用同一公式。',
      checkBad: '已出现不一致：本地公式不能预测服务器结果。',
      checkRow: (k, name, p, s) => `#${k} ${name}：公式${p ? '异色' : '普通'}，实际${s ? '异色' : '普通'}`,
      checkLocal: (a, n) => `本地孵化对照：${a}/${n} 一致`,
    },
    en: {
      title: 'Egg Stargazing', incubator: 'Incubator', empty: 'Incubator is empty', ready: 'Ready',
      next: 'Next egg', nextShiny: 'Next shiny', afterShiny: 'After that', away: (n) => `${n} to go`,
      shiny: 'Shiny', normal: 'Normal', grid: `Next ${GRID} eggs`, now: 'Shiny now', parent: 'Parent',
      noSave: 'No save found. Open the game first.', noParent: 'No Pokémon here can breed', never: 'None soon',
      tiers: ['Sure', 'Berry', 'Shiny parent', 'Both'],
      tips: ['Shiny with any parent', 'Shiny if Ditto eats a Belue Berry', 'Shiny only from a shiny parent', 'Needs a shiny parent and a Belue Berry'],
      predShiny: 'Shiny?', predNormal: 'Normal?', pending: 'Pending',
      predTip: 'Local formula prediction, not confirmed by the server',
      serverNote: 'Linked account: the server decides shiny when an egg is opened. Shiny marks below are local-formula predictions the server has not confirmed.',
      predOff: 'The server disagrees with the local formula. Shiny predictions are off; only species are shown.',
      check: 'Server check', checkNone: 'No server hatches recorded yet. Hatch eggs as usual and they are compared here.',
      checkSum: (n, a, d) => `${n} server-hatched Pokémon recorded: ${a} match the local formula, ${d} do not`,
      checkShiny: (p, s) => `The formula said shiny for ${p}; ${s} hatched shiny`,
      checkOk: 'All match so far, but a few samples cannot prove the server always uses the same formula.',
      checkBad: 'Mismatch found: the local formula cannot predict the server result.',
      checkRow: (k, name, p, s) => `#${k} ${name}: formula ${p ? 'shiny' : 'normal'}, hatched ${s ? 'shiny' : 'normal'}`,
      checkLocal: (a, n) => `Local hatches: ${a}/${n} match`,
    },
  };

  // ---------- The game's deterministic hash (cyrb53-style, returns [0, 1)) ----------
  const SEED = [24348, 41597, 15337, 49222];
  function hash01(str) {
    let a = 1779033703 ^ ((SEED[0] << 16) | SEED[1]);
    let b = 3144134277 ^ ((SEED[2] << 16) | SEED[3]);
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)) / 9007199254740992;
  }

  // ---------- Rules ----------
  // Egg #k is shiny when hash(trainer | "egg" | k | 0) < rate; slot 1 of the same hash picks the parent.
  const baseId = (id) => (id >= 10000 ? Math.floor(id / 100) : id);
  const root = (id) => { let k = baseId(id); while (FROM[k]) k = FROM[k]; return k; };
  function canLay(m, breeder, gifts) {
    if (m === breeder || m.noEgg) return false;
    const blocked = NO_EGG.has(m.id) || NO_EGG.has(root(m.id));
    // Quest eligibility uses the base-form root, independently of FORM_EGG's laid species.
    // A Rotom appliance needs both its own quest and the base Rotom quest, not just ownership.
    const questReady = QUEST_EGG[m.id] && gifts?.[QUEST_EGG[m.id]] && gifts?.[QUEST_EGG[baseId(m.id)]];
    return (!blocked || !!questReady) && (!LEGEND.has(root(m.id)) || LAYS[m.id] != null);
  }

  // Since v0.5.192 a game linked to an account asks the server for the shiny result of a numbered egg.
  // These are the game's own account keys; the script only checks whether they exist.
  const CLOUD_KEYS = ['pokecatch-cloud-user', 'sb-qglircqqrtgdvxawisoz-auth-token'];
  const linked = () => CLOUD_KEYS.some((k) => { try { return !!localStorage.getItem(k); } catch { return false; } });

  function read() {
    let s;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
    if (!s || typeof s !== 'object') return null;
    const p = s.pension && typeof s.pension === 'object' ? s.pension : {};
    const laid = arr(p.eggs);
    const eggs = laid.filter((e) => e && typeof e === 'object' && isId(e.id));
    const me = `${s.trainer?.since ?? ''}:${s.trainer?.id ?? ''}`;
    const ranges = ['kanto', ...arr(s.travel?.to), s.link?.to].filter((k) => typeof k === 'string' && Object.hasOwn(REGIONS, k)).map((k) => REGIONS[k]);
    const mons = arr(p.mons).map((x) => x && x.mon).filter((m) => m && typeof m === 'object' && isId(m.id));
    // v0.5.20 reserves only the first Ditto in saved daycare order for breeding.
    const breeder = mons.find((m) => m.id === DITTO);
    return {
      save: s,
      me,
      server: linked(),
      eggs,
      roll: (k, slot = 0) => hash01(`${me}|egg|${k}|${slot}`),
      next: count(p.laid) ?? count((+s.stats?.hatched || 0) + laid.length) ?? 0,
      parents: mons.filter((m) => canLay(m, breeder, s.adv?.gifts)),
      charges: +p.bx || 0,
      isOpen: (id) => { const n = baseId(id); return ranges.some(([a, b]) => n >= a && n <= b); },
      warned: !!s.toolWarn,
    };
  }

  // ---------- Server tool warning ----------
  // The server can send a warning that names a tool and sets a ban date; the game keeps it in the save (toolWarn)
  // and shows a red banner (#tool-warn). What the server bases it on is not visible here. Once any such warning
  // shows, Egg Stargazing stops work immediately, removes its panel and records seal-pc-off, shared with Catch
  // Compass. A static notice stays for two to five minutes; no reads or predictions continue during this grace period.
  // Function declarations hoist: the startup check calls isOff and offNotice before this section runs.
  function isOff() { try { return localStorage.getItem('seal-pc-off') != null; } catch { return false; } }
  function offNotice() {
    console.warn('[Egg Stargazing] Off for good after a server tool warning. Remove it in your userscript manager. / ' +
      '收到服务器的违规插件警告后，孵蛋观星已永久停用，请在脚本管理器里删除它。');
  }
  const cleanups = [];   // undo the panel and timer; run newest first
  let off = false;
  function shutDown() {
    if (off) return;
    off = true;
    try { if (!isOff()) localStorage.setItem('seal-pc-off', new Date().toISOString()); } catch {}
    while (cleanups.length) { try { cleanups.pop()(); } catch {} }
    offNotice();
    const root = document.getElementById('app');
    let notice = document.getElementById('seal-pc-off-notice');
    const now = Date.now(), until = Number(notice?.dataset?.until);
    const delay = Number.isFinite(until) && until >= now && until <= now + 300000 ? until - now : 120000 + Math.floor(Math.random() * 180001);
    if (root && !notice) {
      notice = document.createElement('div');
      notice.id = 'seal-pc-off-notice';
      notice.dataset.until = String(now + delay);
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:10001;max-width:320px;padding:16px;border:1px solid #9aa3bb;border-radius:12px;background:#1c2030;color:#eef1f8;font:14px/1.5 system-ui';
      notice.textContent = '收到服务器警告，插件已停用，不再自动操作。请在脚本管理器里卸载。提示将在 2–5 分钟后关闭；若按图索骥正在运行，届时会刷新页面。 / Server warning: helpers disabled, no more automation. Uninstall them in your userscript manager. This notice closes in 2–5 minutes; Catch Compass, if running, will then reload the page.';
      root.append(notice);
    }
    setTimeout(() => notice?.remove(), delay);
  }

  const parentAt = (st, k) => (st.parents.length ? st.parents[Math.floor(st.roll(k, 1) * st.parents.length)] : null);
  function speciesOf(st, pid) {
    if (LAYS[pid] != null) return LAYS[pid];
    if (FORM_EGG[pid] != null) return FORM_EGG[pid];
    let k = baseId(pid);
    while (FROM[k] && st.isOpen(FROM[k])) k = FROM[k];
    return k;
  }
  function willBeShiny(st, k) {
    const p = parentAt(st, k);
    if (!p) return false;
    return st.roll(k) < (p.shiny ? PARENT : BASE) * (k - st.next < st.charges ? BERRY : 1);
  }
  const rateOf = (sp, bx) => Math.max(sp ? (+sp === 2 ? PARENT : PARENT_OLD) : 0, BASE) * (bx ? BERRY : 1);
  // The local formula for an egg already laid (the game's own fallback when it does not ask the server)
  const formulaShiny = (st, e) => (Number.isInteger(e.k) ? st.roll(e.k) : hash01(String(e.uid ?? e.laidAt))) < rateOf(e.sp, e.bx);
  // Settled result: the server's answer (so), a fixed result, or the formula when the game rolls locally.
  // null while a linked game still has to ask the server.
  function eggResult(st, e) {
    if (Number.isInteger(e.so)) return e.so === 1;
    if ('shiny' in e) return !!e.shiny;
    if (st.server && Number.isInteger(e.k)) return null;
    return formulaShiny(st, e);
  }
  // Counts steps instead of comparing k with from + limit, so even a huge egg number terminates
  function findNext(st, test, n = 1, from = st.next, limit = 30000) {
    const out = [];
    for (let i = 0; out.length < n && i < limit; i++) if (test(from + i)) out.push(from + i);
    return out;
  }

  // ---------- Server check: hatched Pokémon against the local formula ----------
  // A hatched Pokémon keeps its egg's number and inputs (ek, esp, ebx); es exists only when the
  // server decided its shiny result. Server samples are kept under the script's own key, because
  // the Pokémon may later be released or traded away. Duplicates the game turns into candy are never seen.
  const CHECK_KEY = 'eggq-check', CHECK_MAX = 5000;
  let checkLog = null;
  addEventListener('storage', (e) => { if (e.key === CHECK_KEY || e.key === null) checkLog = null; });
  const validRow = (r) => !!r && typeof r === 'object' && Number.isInteger(r.k) && Number.isFinite(r.at);
  function loadCheck() {
    if (checkLog) return checkLog;
    try { checkLog = JSON.parse(localStorage.getItem(CHECK_KEY) || 'null'); } catch {}
    if (!checkLog || checkLog.v !== 1 || typeof checkLog.by !== 'object' || !checkLog.by) checkLog = { v: 1, by: {} };
    // Rows are shown in the panel: drop anything another script could have written malformed
    for (const [who, rows] of Object.entries(checkLog.by)) {
      if (!rows || typeof rows !== 'object') { delete checkLog.by[who]; continue; }
      for (const [uid, r] of Object.entries(rows)) if (!validRow(r)) delete rows[uid];
    }
    return checkLog;
  }
  // Own Pokémon only: ones received from other players are rebuilt by the game without egg fields
  const hatchedMons = (s) => [...new Map([...arr(s.mons), ...arr(s.pension?.mons).map((x) => x && x.mon),
    ...arr(s.under?.slots).flatMap((x) => arr(x && x.mons)), s.tradeOut?.mon, ...arr(s.mktOut).map((x) => x && x.mon)]
    .filter((m) => m && typeof m === 'object' && Number.isInteger(m.ek) && !m.ot).map((m) => [m.uid ?? m, m])).values()];
  function checkSamples(st) {
    const log = loadCheck();
    const mine = log.by[st.me] || (log.by[st.me] = {});
    let added = 0, local = 0, localOk = 0;
    for (const m of hatchedMons(st.save)) {
      const pred = st.roll(m.ek) < rateOf(m.esp, m.ebx);
      if (!Number.isInteger(m.es)) { local++; if (pred === !!m.shiny) localOk++; continue; }
      if (typeof m.uid !== 'string' || mine[m.uid]) continue;
      mine[m.uid] = { k: m.ek, id: m.id, g: m.es, p: pred ? 1 : 0, s: m.shiny ? 1 : 0, at: Date.now() };
      added++;
    }
    if (added) {
      // One cap for the whole log, which shares the game's storage quota: other trainers go first,
      // then the oldest matching samples; mismatches go last
      const rows = Object.entries(log.by).flatMap(([who, r]) => Object.entries(r).map(([uid, e]) => [who, uid, e]));
      if (rows.length > CHECK_MAX) {
        rows.sort(([wa, , a], [wb, , b]) => (wa === st.me) - (wb === st.me) || (a.p !== a.s) - (b.p !== b.s) || a.at - b.at)
          .slice(0, rows.length - CHECK_MAX).forEach(([who, uid]) => delete log.by[who][uid]);
        for (const who of Object.keys(log.by)) if (!Object.keys(log.by[who]).length) delete log.by[who];
      }
      try { localStorage.setItem(CHECK_KEY, JSON.stringify(log)); } catch {}
    }
    const list = Object.values(mine);
    return {
      n: list.length, diff: list.filter((r) => r.p !== r.s).sort((a, b) => a.at - b.at),
      predShiny: list.filter((r) => r.p).length, shiny: list.filter((r) => r.s).length, local, localOk,
    };
  }

  // ---------- Pokémon names, read from the game's own language packs ----------
  const NAME_LANG = { zh: 'zh-Hans', en: 'en' };
  const names = {};
  const loading = {};
  function loadNames(lang) {
    const key = NAME_LANG[lang];
    const live = window.I18N_DATA?.[key]?.pokemon;
    if (live) { names[lang] = (id) => (live[id] || [])[0]; return Promise.resolve(); }
    try {
      const c = JSON.parse(localStorage.getItem('eggq-names-' + key) || 'null');
      if (c && Object.keys(c).length > 100) { names[lang] = (id) => c[id]; return Promise.resolve(); }
    } catch {}
    if (loading[lang]) return loading[lang];
    // The game's boot script lists its language files; fetch one only from the game's own origin
    const src = window.LANG_FILES?.[key]?.[0];
    let url = null;
    try { url = typeof src === 'string' ? new URL(src, location.href) : null; } catch {}
    if (!url || url.origin !== location.origin) return Promise.resolve();   // list not on the page yet; a later render tries again
    return (loading[lang] = (async () => {
      const txt = await fetch(url.href).then((r) => r.text());
      const out = {};
      const st = txt.indexOf('pokemon:{');
      if (st < 0) return;
      const re = /(\d+):\["((?:[^"\\]|\\.)*)"/g;
      re.lastIndex = st;
      let m, last = st;
      while ((m = re.exec(txt))) {
        if (m.index - last > 3000) break;
        try { out[m[1]] = JSON.parse(`"${m[2]}"`); } catch {}
        last = m.index;
      }
      names[lang] = (id) => out[id];
      try { localStorage.setItem('eggq-names-' + key, JSON.stringify(out)); } catch {}
    })().catch(() => {}));
  }

  // ---------- Static sprites: trim transparent padding so they render larger ----------
  const sprites = new Map();   // src -> { url, w, h }
  const pending = new Map();
  const BOX_W = 40, BOX_H = 32;
  function crop(src) {
    if (pending.has(src)) return pending.get(src);
    const job = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth, h = img.naturalHeight;
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(0, 0, w, h).data;
          let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 < 0) return resolve({ url: src, w, h });
          const o = document.createElement('canvas');
          o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
          o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
          resolve({ url: o.toDataURL(), w: o.width, h: o.height });
        } catch { resolve({ url: src, w: img.naturalWidth, h: img.naturalHeight }); }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    }).then((s) => { if (s) sprites.set(src, s); return s; });
    pending.set(src, job);
    return job;
  }
  function paint(img, s) {
    if (!s) { img.style.visibility = 'hidden'; return; }
    const k = Math.min(BOX_W / s.w, BOX_H / s.h);
    img.src = s.url;
    img.style.width = Math.round(s.w * k) + 'px';
    img.style.height = Math.round(s.h * k) + 'px';
  }
  function hydrate(root) {
    root.querySelectorAll('img[data-spr]').forEach((img) => {
      const src = img.dataset.spr;
      if (sprites.has(src)) paint(img, sprites.get(src));
      else crop(src).then((s) => paint(img, s));
    });
  }

  // ---------- UI ----------
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };
  const savedLang = store.get('eggq-lang');
  let lang = savedLang === 'zh' || savedLang === 'en' ? savedLang : (/^zh/.test(store.get('pokecatch.lang') || navigator.language) ? 'zh' : 'en');
  const T = () => TEXT[lang];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nameOf = (id) => esc((names[lang] && (names[lang](id) || names[lang](baseId(id)))) || `#${id}`);
  const spr = (id, shiny) => `<span class="eq-spr">${isId(id) ? `<img data-spr="assets/pokemon/${shiny ? 'shiny/' : ''}${id}.png" alt="">` : ''}</span>`;
  const status = (sh) => (sh ? `<span class="eq-st eq-y"><img src="${ICON.sparkle}" alt="">${T().shiny}</span>` : `<span class="eq-st">${T().normal}</span>`);
  // A shiny guess the server has not confirmed: italic, never the solid shiny badge
  const guessed = (sh) => `<span class="eq-st eq-p${sh ? ' eq-y' : ''}" title="${esc(T().predTip)}">${sh ? `<img src="${ICON.sparkle}" alt="">` : ''}${sh ? T().predShiny : T().predNormal}</span>`;
  const pendingLabel = () => `<span class="eq-st" title="${esc(T().predTip)}">${T().pending}</span>`;
  const fmt = (ms) => { const m = Math.ceil(ms / 60000); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

  const style = document.createElement('style');
  style.textContent = `
#eq-btn{position:fixed;right:18px;bottom:18px;z-index:99998;width:48px;height:48px;padding:0;border-radius:10px;border:1px solid #333a52;background:#1c2030;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 12px rgba(0,0,0,.4)}
#eq-btn:hover{border-color:#f4c430}
#eq-btn:focus-visible{outline:2px solid #f4c430;outline-offset:2px}
#eq-btn>img{width:34px;height:34px;image-rendering:pixelated}
#eq-btn.eq-has::after{content:"";position:absolute;top:-7px;right:-7px;width:18px;height:18px;background:url(assets/ui/sparkle.svg) center/contain no-repeat}
#eq-panel{position:fixed;right:18px;bottom:76px;z-index:99999;width:344px;max-height:calc(100vh - 96px);overflow:auto;display:none;background:#141826;color:#eef1f8;border:1px solid #333a52;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.5);font:13px/1.4 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;text-align:left}
#eq-panel.eq-open{display:block}
#eq-panel *{box-sizing:border-box}
#eq-panel img{image-rendering:pixelated}
#eq-panel button:focus-visible{outline:2px solid #f4c430;outline-offset:1px}
#eq-panel .eq-head{display:flex;align-items:center;gap:8px;height:38px;padding:0 6px 0 10px;border-bottom:1px solid #333a52;cursor:move;user-select:none}
#eq-panel .eq-head>img{width:22px;height:22px}
#eq-panel .eq-title{flex:1;font:600 13px/1 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;color:#c3c9d8;letter-spacing:.5px}
#eq-panel .eq-head button{background:none;border:0;color:#9aa3bb;font:600 12px/1 system-ui;padding:6px 5px;cursor:pointer}
#eq-panel .eq-head button.eq-on{color:#eef1f8;box-shadow:inset 0 -2px 0 #f4c430}
#eq-panel .eq-head .eq-x{font-size:15px;margin-left:2px}
#eq-panel .eq-sec{padding:8px 10px;border-bottom:1px solid #252a3d}
#eq-panel .eq-sec:last-child{border-bottom:0}
#eq-panel .eq-label{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#9aa3bb;margin-bottom:2px}
#eq-panel .eq-label img{width:11px;height:11px;margin-right:3px;vertical-align:-1px}
#eq-panel .eq-row{display:grid;align-items:center;column-gap:8px;min-height:36px}
#eq-panel .eq-inc{grid-template-columns:40px minmax(0,1fr) auto 38px;position:relative}
#eq-panel .eq-prog{position:absolute;left:48px;right:0;bottom:2px;height:2px;background:#252a3d;border-radius:1px}
#eq-panel .eq-prog i{display:block;height:100%;background:#6b7594;border-radius:1px}
#eq-panel .eq-nx{grid-template-columns:62px 34px 40px minmax(0,1fr) auto}
#eq-panel .eq-spr{width:40px;height:32px;display:flex;align-items:center;justify-content:center;overflow:hidden}
#eq-panel .eq-spr img{max-width:none;max-height:none;flex:none}
#eq-panel .eq-k{font:18px/1 "Jersey 10",system-ui;color:#9aa3bb;margin-right:5px}
#eq-panel .eq-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
#eq-panel .eq-sub{display:block;font-size:11px;font-weight:400;color:#9aa3bb}
#eq-panel .eq-st{display:inline-flex;align-items:center;gap:3px;font-size:12px;color:#9aa3bb;white-space:nowrap}
#eq-panel .eq-st.eq-y{color:#f4c430;font-weight:700}
#eq-panel .eq-st img{width:12px;height:12px}
#eq-panel .eq-time{font:17px/1 "Jersey 10",system-ui;color:#c3c9d8;text-align:right}
#eq-panel .eq-lab{font-size:12px;color:#9aa3bb;white-space:nowrap}
#eq-panel .eq-n{font:22px/1 "Jersey 10",system-ui}
#eq-panel .eq-gold .eq-n{color:#f4c430}
#eq-panel .eq-empty{font-size:12px;color:#9aa3bb;padding:6px 0}
#eq-panel .eq-grid{display:grid;grid-template-columns:repeat(15,1fr);gap:2px;margin-top:4px}
#eq-panel .eq-c{position:relative;height:19px;display:grid;place-items:center;border-radius:3px;background:#1c2030;color:#5b6482;font:14px/1 "Jersey 10",system-ui}
#eq-panel .eq-t0,#eq-panel .eq-sw0{background:#f4c430}
#eq-panel .eq-t1,#eq-panel .eq-sw1{background:#8b7be8}
#eq-panel .eq-t2,#eq-panel .eq-sw2{background:#45c4d9}
#eq-panel .eq-t3,#eq-panel .eq-sw3{background:linear-gradient(135deg,#8b7be8 50%,#45c4d9 50%)}
#eq-panel .eq-c.eq-t0,#eq-panel .eq-c.eq-t1,#eq-panel .eq-c.eq-t2,#eq-panel .eq-c.eq-t3{color:#141826}
#eq-panel .eq-c.eq-cur{outline:1px solid #eef1f8;outline-offset:1px}
#eq-panel .eq-c.eq-now::after{content:"";position:absolute;top:-5px;right:-4px;width:11px;height:11px;background:url(assets/ui/sparkle.svg) center/contain no-repeat}
#eq-panel .eq-key{display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:6px;margin-top:10px}
#eq-panel .eq-tile{min-width:0}
#eq-panel .eq-tn{display:flex;align-items:center;gap:4px;font-size:12px;color:#c3c9d8;white-space:nowrap}
#eq-panel .eq-sw{width:9px;height:9px;border-radius:2px;flex:none}
#eq-panel .eq-big{display:block;font:24px/1.1 "Jersey 10",system-ui;margin-top:2px}
#eq-panel .eq-more{display:block;font:15px/1 "Jersey 10",system-ui;color:#9aa3bb;word-spacing:3px}
#eq-panel .eq-st.eq-p{font-style:italic}
#eq-panel .eq-note{font-size:12px;color:#c3c9d8;background:#1c2030}
#eq-panel .eq-line{font-size:12px;color:#c3c9d8;padding:1px 0}
#eq-panel .eq-dim{color:#9aa3bb}
#eq-panel .eq-bad{color:#ff8a7a;font-weight:600}
`;
  document.head.appendChild(style);
  cleanups.push(() => style.remove());

  const btn = document.createElement('button');
  btn.id = 'eq-btn';
  btn.innerHTML = `<img src="${ICON.egg}" alt="">`;
  const panel = document.createElement('div');
  panel.id = 'eq-panel';
  panel.innerHTML = `<div class="eq-head"><img src="${ICON.egg}" alt=""><span class="eq-title"></span>
<button data-l="zh">中</button><button data-l="en">EN</button><button class="eq-x" data-x aria-label="close">✕</button></div>
<div class="eq-body"></div>`;
  const body = panel.querySelector('.eq-body');

  const OPEN_KEY = 'eggq-open', POS_KEY = 'eggq-pos3';
  // Keep a dragged panel inside the window (it can end up off-screen after the window shrinks)
  const keepOnScreen = () => {
    if (!panel.style.left) return;
    const w = panel.offsetWidth || 344, h = panel.offsetHeight || 200;
    const x = Math.max(0, Math.min(innerWidth - w, parseFloat(panel.style.left) || 0));
    const y = Math.max(0, Math.min(innerHeight - Math.min(h, 120), parseFloat(panel.style.top) || 0));
    Object.assign(panel.style, { left: x + 'px', top: y + 'px' });
  };
  // Whichever Poke'Catch panel was used last sits on top
  const toFront = () => { window.__pcZ = (window.__pcZ || 100000) + 1; panel.style.zIndex = window.__pcZ; };
  addEventListener('resize', keepOnScreen);
  panel.addEventListener('mousedown', toFront);
  const setOpen = (on) => {
    panel.classList.toggle('eq-open', on);
    store.set(OPEN_KEY, on ? '1' : '0');
    if (on) { toFront(); render(true); keepOnScreen(); }
  };
  btn.onclick = () => setOpen(!panel.classList.contains('eq-open'));
  panel.querySelector('[data-x]').onclick = () => setOpen(false);
  panel.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
    lang = b.dataset.l;
    store.set('eggq-lang', lang);
    render(true);
    loadNames(lang).then(() => render(true));
  }));

  try {
    const pos = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    if (pos) Object.assign(panel.style, { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto' });
  } catch {}
  panel.querySelector('.eq-head').addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => Object.assign(panel.style, {
      left: Math.max(0, Math.min(innerWidth - 80, ev.clientX - dx)) + 'px',
      top: Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)) + 'px', right: 'auto', bottom: 'auto',
    });
    const up = () => {
      removeEventListener('mousemove', move); removeEventListener('mouseup', up);
      const r2 = panel.getBoundingClientRect();
      store.set(POS_KEY, JSON.stringify({ x: r2.left, y: r2.top }));
    };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
    e.preventDefault();
  });

  // mode: 'sure' (the game settles it locally), 'guess' (the server decides), 'off' (the server disproved the formula)
  function nextRow(label, k, sp, sh, sub, mode) {
    const gold = sh && mode === 'sure';
    const st = mode === 'off' ? '' : mode === 'guess' ? guessed(sh) : status(sh);
    return `<div class="eq-row eq-nx${gold ? ' eq-gold' : ''}"><span class="eq-lab">${label}</span><span class="eq-n">#${k}</span>${spr(sp, gold)}
<span class="eq-name">${nameOf(sp)}${sub ? `<span class="eq-sub">${sub}</span>` : ''}</span>${st}</div>`;
  }

  function checkHTML(c, st) {
    const t = T();
    let h = `<div class="eq-label">${t.check}</div>`;
    if (!c.n) h += `<div class="eq-empty">${t.checkNone}</div>`;
    else {
      h += `<div class="eq-line">${t.checkSum(c.n, c.n - c.diff.length, c.diff.length)}</div>`;
      h += `<div class="eq-line">${t.checkShiny(c.predShiny, c.shiny)}</div>`;
      if (c.diff.length) {
        h += `<div class="eq-line eq-bad">${t.checkBad}</div>`;
        h += c.diff.slice(-3).map((r) => `<div class="eq-line eq-dim">${t.checkRow(r.k, nameOf(r.id), r.p, r.s)}</div>`).join('');
      } else h += `<div class="eq-line eq-dim">${t.checkOk}</div>`;
    }
    if (c.local) h += `<div class="eq-line eq-dim">${t.checkLocal(c.localOk, c.local)}</div>`;
    return st.server || c.n ? `<div class="eq-sec">${h}</div>` : '';
  }

  let lastHtml = '';
  function render(force) {
    if (off) return;
    const st = read();
    if (st?.warned || isOff() || document.getElementById('tool-warn')) { shutDown(); return; }
    const chk = st && checkSamples(st);
    // Only a settled shiny lights the button; an unconfirmed server egg never does
    btn.classList.toggle('eq-has', !!st && st.eggs.some((e) => eggResult(st, e) === true));
    if (!panel.classList.contains('eq-open')) return;
    const t = T();
    panel.querySelector('.eq-title').textContent = t.title;
    panel.querySelectorAll('[data-l]').forEach((b) => b.classList.toggle('eq-on', b.dataset.l === lang));
    if (!names[lang]) loadNames(lang).then(() => { if (names[lang]) render(true); });

    let html;
    if (!st) html = `<div class="eq-sec eq-empty">${t.noSave}</div>`;
    else {
      const now = Date.now();
      const mode = !st.server ? 'sure' : chk.diff.length ? 'off' : 'guess';

      // Incubator
      const inc = st.eggs.length ? st.eggs.map((e) => {
        const r = eggResult(st, e);
        const sh = r === true;
        const label = r !== null ? status(r) : mode === 'off' ? pendingLabel() : guessed(formulaShiny(st, e));
        const span = (+e.hatchAt || 0) - (+e.laidAt || 0), left = (+e.hatchAt || 0) - now;
        const pct = span > 0 ? Math.max(0, Math.min(100, Math.round((1 - left / span) * 100))) : 100;
        return `<div class="eq-row eq-inc${sh ? ' eq-gold' : ''}">${spr(e.id, sh)}
<span class="eq-name"><span class="eq-k">#${Number.isInteger(e.k) ? e.k : '?'}</span>${nameOf(e.id)}</span>${label}
<span class="eq-time">${left <= 0 ? t.ready : fmt(left)}</span><span class="eq-prog"><i style="width:${pct}%"></i></span></div>`;
      }).join('') : `<div class="eq-empty">${t.empty}</div>`;

      // Next egg / next shiny (the species and parent are still rolled locally when the egg is laid)
      let nx;
      const p0 = parentAt(st, st.next);
      if (!p0) nx = `<div class="eq-empty">${t.noParent}</div>`;
      else {
        const sh0 = mode !== 'off' && willBeShiny(st, st.next);
        nx = nextRow(t.next, st.next, speciesOf(st, p0.id), sh0, `${t.parent} ${nameOf(p0.id)}`, mode);
        if (mode !== 'off') {
          const ks = findNext(st, (k) => willBeShiny(st, k), 1, st.next + 1)[0];
          nx += ks
            ? nextRow(sh0 ? t.afterShiny : t.nextShiny, ks, speciesOf(st, parentAt(st, ks).id), true, t.away(ks - st.next + 1), mode)
            : `<div class="eq-empty">${t.nextShiny}: ${t.never}</div>`;
        }
      }

      // Upcoming egg numbers
      let grid;
      if (mode === 'off') grid = `<div class="eq-line eq-bad">${t.predOff}</div>`;
      else {
        let cells = '';
        for (let i = 0; i < GRID; i++) {
          const k = st.next + i;
          const ti = tierOf(st.roll(k)), pk = parentAt(st, k);
          const tip = `#${k}${pk ? ' ' + nameOf(speciesOf(st, pk.id)) : ''}${ti < 4 ? ', ' + t.tiers[ti] : ''}`;
          cells += `<span class="eq-c${ti < 4 ? ' eq-t' + ti : ''}${k === st.next ? ' eq-cur' : ''}${willBeShiny(st, k) ? ' eq-now' : ''}" title="${tip}">${k}</span>`;
        }
        const key = [0, 1, 2, 3].map((i) => {
          const ks = findNext(st, (k) => tierOf(st.roll(k)) === i, 3);
          return `<div class="eq-tile" title="${t.tips[i]}"><span class="eq-tn"><span class="eq-sw eq-sw${i}"></span>${t.tiers[i]}</span>
<span class="eq-big">${ks.length ? '#' + ks[0] : '—'}</span><span class="eq-more">${ks.slice(1).join(' ')}</span></div>`;
        }).join('');
        grid = `${mode === 'guess' ? `<div class="eq-line eq-dim">${t.predTip}</div>` : ''}<div class="eq-grid">${cells}</div><div class="eq-key">${key}</div>`;
      }

      html = `${st.server ? `<div class="eq-sec eq-note">${t.serverNote}</div>` : ''}
<div class="eq-sec"><div class="eq-label">${t.incubator}</div>${inc}</div>
<div class="eq-sec">${nx}</div>
<div class="eq-sec"><div class="eq-label"><span>${t.grid}</span>${mode === 'off' ? '' : `<span><img src="${ICON.sparkle}" alt="">${t.now}</span>`}</div>${grid}</div>
${checkHTML(chk, st)}`;
    }
    if (force || html !== lastHtml) { body.innerHTML = html; lastHtml = html; hydrate(body); }
  }

  function mount() {
    if (off) return true;
    const app = document.getElementById('app');
    if (!app) return false;
    app.append(btn, panel);
    const timer = setInterval(() => { try { render(false); } catch {} }, 3000);
    cleanups.push(() => { clearInterval(timer); btn.remove(); panel.remove(); removeEventListener('resize', keepOnScreen); });
    loadNames(lang);
    if (store.get(OPEN_KEY) === '1') setOpen(true); else render(false);
    return true;
  }
  if (!mount()) {
    const observer = new MutationObserver(() => {
      if (mount()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true });
  }
});
