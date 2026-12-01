/* 세금 30초 — 계산 엔진 (의존성 없음, 모든 계산은 브라우저에서) */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 숫자 도우미 ---------- */
  function digits(el) {
    var v = (el && el.value ? el.value : '').replace(/[^\d]/g, '');
    return v ? parseInt(v, 10) : 0;
  }
  function comma(el) {
    el.addEventListener('input', function () {
      var d = el.value.replace(/[^\d]/g, '');
      if (d.length > 15) d = d.slice(0, 15);
      el.value = d ? Number(d).toLocaleString('ko-KR') : '';
      if (typeof el._onchange === 'function') el._onchange();
    });
  }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function manwon(n) {
    if (n >= 100000000) {
      var e = n / 100000000;
      return (e >= 10 ? Math.round(e) : Math.round(e * 10) / 10).toLocaleString('ko-KR') + '억원';
    }
    return Math.round(n / 10000).toLocaleString('ko-KR') + '만원';
  }

  /* ---------- 탭 ---------- */
  var tabBtns = $$('.tabs button');
  tabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      tabBtns.forEach(function (b) {
        var on = b === btn;
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        var panel = document.getElementById(b.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    });
  });

  /* ---------- 금액 칩 ---------- */
  $$('.chips').forEach(function (box) {
    var target = document.getElementById(box.getAttribute('data-target'));
    if (!target) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-val]');
      if (!b) return;
      target.value = Number(b.getAttribute('data-val')).toLocaleString('ko-KR');
      if (typeof target._onchange === 'function') target._onchange();
    });
  });

  /* =========================================================
     1. 월세 세액공제
     ========================================================= */
  var rent = $('#rent'), months = $('#months'), salary = $('#salary');
  var over45 = $('#over45'), over70 = $('#over70');
  var CAP = 10000000;          // 월세액 공제 한도
  var BRACKET_HIGH = 55000000; // 17% 구간 총급여 상한
  var BRACKET_TOP = 80000000;  // 대상 총급여 상한

  var rTotal = $('#r-total'), rSub = $('#r-sub'), rBars = $('#r-bars'), rRows = $('#r-rows');
  var rTax = $('#r-tax'), rLocal = $('#r-local'), rAnnual = $('#r-annual');
  var rBase = $('#r-base'), rRate = $('#r-rate'), rMonthly = $('#r-monthly'), rNote = $('#r-note');

  var lastRent = null;

  function calcRent() {
    var m = digits(rent), n = parseInt(months.value, 10) || 0, pay = digits(salary);
    var cls = 'primary';
    rTotal.classList.remove('muted');

    if (m <= 0) {
      rTotal.innerHTML = '<span class="ph">—</span>';
      rSub.textContent = '월세와 총급여를 넣으면 바로 계산됩니다.';
      rBars.hidden = true; rRows.hidden = true;
      rNote.textContent = "실제 환급액은 ① 12월 31일 기준 무주택 여부 ② 내 결정세액 ③ 회사 연말정산 처리에 따라 달라집니다. 여기 숫자는 '내야 할 세금이 그만큼 줄어든다'는 뜻입니다.";
      lastRent = null;
      return;
    }

    var annual = m * n;
    var base = Math.min(annual, CAP);
    var rate = 0;
    if (pay <= 0) {
      // 총급여를 모르면 공제율을 정할 수 없습니다. 숫자를 먼저 보여주지 않습니다.
      rTotal.innerHTML = '<span class="ph">—</span>';
      rSub.textContent = '연 총급여를 넣으면 공제율(17%·15%)이 정해지고 금액이 나옵니다.';
      rBars.hidden = true; rRows.hidden = true;
      rNote.textContent = '총급여는 원천징수영수증이나 회사 급여명세서의 과세 대상 급여 합계입니다.';
      lastRent = null;
      return;
    }
    if (pay > BRACKET_TOP || over70.checked) rate = 0;
    else if (pay <= BRACKET_HIGH && !over45.checked) rate = 0.17;
    else rate = 0.15;

    if (rate === 0) {
      rTotal.innerHTML = '대상 아님';
      rSub.textContent = pay > BRACKET_TOP
        ? '총급여 ' + manwon(pay) + '은 기준(8,000만원)을 넘습니다.'
        : '종합소득금액이 7,000만원을 넘으면 총급여가 낮아도 대상이 아닙니다.';
      rBars.hidden = true; rRows.hidden = true;
      rNote.textContent = '대신 배우자가 요건을 갖추면 배우자 이름으로 공제받을 수 있습니다. 2026년 귀속부터 적용되는 제도입니다.';
      lastRent = { annual: annual, base: base, rate: 0, tax: 0, total: 0, m: m, n: n };
      return;
    }

    var tax = Math.floor(base * rate);
    var local = Math.floor(tax * 0.1);
    var total = tax + local;

    rTotal.innerHTML = Math.round(total).toLocaleString('ko-KR') + '<small>원</small>';
    var pct = Math.round(rate * 100) + '%';
    rSub.textContent = (annual > CAP
        ? '1년에 낸 ' + manwon(annual) + ' 중 한도 적용 ' + manwon(base) + '의 ' + pct
        : '1년에 낸 ' + manwon(annual) + '의 ' + pct)
      + ' — 소득세 ' + won(tax) + ' + 지방소득세 ' + won(local);

    rTax.textContent = won(tax);
    rLocal.textContent = won(local);
    rBars.hidden = false;
    rRows.hidden = false;
    rAnnual.textContent = won(annual);
    rBase.textContent = won(base) + (annual > CAP ? ' (한도 적용)' : '');
    rRate.textContent = Math.round(rate * 100) + '%' + (pay <= BRACKET_HIGH && !over45.checked ? ' · 총급여 5,500만 이하' : ' · 총급여 8,000만 이하');
    rMonthly.textContent = won(total / 12);
    rNote.textContent = "결정세액이 공제액보다 적으면 결정세액까지만 줄어듭니다. 2027년 2월분 급여를 받기 전까지 회사에 서류를 내면 됩니다.";
    lastRent = { annual: annual, base: base, rate: rate, tax: tax, local: local, total: total, m: m, n: n };
  }

  [rent, salary].forEach(function (el) { comma(el); el._onchange = calcRent; });
  months.addEventListener('change', calcRent);
  over45.addEventListener('change', calcRent);
  over70.addEventListener('change', calcRent);

  /* 서류 체크리스트 */
  var docBoxes = $$('.docbox'), docCount = $('#docCount');
  function countDocs() {
    var n = docBoxes.filter(function (b) { return b.checked; }).length;
    if (docCount) docCount.textContent = n + ' / 3';
  }
  docBoxes.forEach(function (b) { b.addEventListener('change', countDocs); });
  countDocs();

  /* 자가 점검 경고 */
  var reqBoxes = $$('.req'), reqWarn = $('#reqWarn');
  function checkReq() {
    // 넷 중 하나라도 비어 있으면 경고를 띄웁니다.
    reqWarn.hidden = reqBoxes.every(function (b) { return b.checked; });
  }
  reqBoxes.forEach(function (b) { b.addEventListener('change', checkReq); });

  /* =========================================================
     2. 피부양자
     ========================================================= */
  var fin = $('#fin'), pen = $('#pen'), biz = $('#biz'), prop = $('#prop');
  var work = $('#work'), etc = $('#etc'), bizReg = $('#bizReg');

  var hBadge = $('#h-badge'), hMain = $('#h-main'), hMeter = $('#h-meter'),
      hFill = $('#h-fill'), hCap = $('#h-cap'), hReasons = $('#h-reasons'), hNote = $('#h-note');

  var INCOME_LIMIT = 20000000, FIN_TRIGGER = 10000000;
  var PROP_HIGH = 540000000, PROP_TOP = 900000000;

  var lastHealth = null;

  function calcHealth() {
    var f = digits(fin), p = digits(pen), b = digits(biz), pr = digits(prop),
        w = digits(work), e = digits(etc);

    var touched = f + p + b + pr + w + e > 0;
    if (!touched) {
      hBadge.innerHTML = '<span class="badge wait">입력 대기</span>';
      hMain.textContent = '소득과 재산을 넣으면 바로 판정합니다.';
      hMeter.hidden = true; hReasons.hidden = true;
      hNote.textContent = '최종 판정은 국민건강보험공단이 합니다. 소득은 11월에 전년도 자료로, 재산은 6월 1일 기준으로 반영됩니다.';
      lastHealth = null;
      return;
    }

    var finIn = f > FIN_TRIGGER ? f : 0;
    var income = finIn + p + b + w + e;
    var limit = pr > PROP_HIGH ? FIN_TRIGGER : INCOME_LIMIT;
    var fails = [], goods = [];

    if (income > INCOME_LIMIT || (pr > PROP_HIGH && income > FIN_TRIGGER)) {
      if (pr > PROP_HIGH) fails.push('<b>재산 ' + manwon(pr) + ' 구간</b>에서는 소득이 1,000만원 이하여야 하는데 ' + manwon(income) + '입니다.');
      else fails.push('<b>소득 합계 ' + manwon(income) + '</b>이 기준(2,000만원)을 넘습니다.');
    }
    if (pr > PROP_TOP) fails.push('<b>재산세 과세표준 ' + manwon(pr) + '</b>은 9억원을 넘어 소득과 관계없이 재산요건을 못 채웁니다.');
    if (b > 0) {
      if (bizReg.checked) fails.push('<b>사업자등록이 있는 사업소득 ' + manwon(b) + '</b>은 인정되지 않습니다. 등록된 사업소득은 0원이어야 합니다.');
      else if (b > 5000000) fails.push('<b>사업소득 ' + manwon(b) + '</b>은 미등록이어도 500만원까지만 인정됩니다.');
      else goods.push('사업소득 ' + manwon(b) + ' — 미등록이라 500만원 이하까지 인정됩니다.');
    }

    if (f > 0) {
      if (f > FIN_TRIGGER) goods.push('금융소득 ' + manwon(f) + ' — 1,000만원을 넘어 <b>전액</b>이 소득에 잡혔습니다.');
      else goods.push('금융소득 ' + manwon(f) + ' — 1,000만원 이하라 소득 합계에서 빠졌습니다.');
    }
    if (pr === 0) goods.push('재산 과세표준 0원 — 재산요건 충족.');
    else if (pr <= PROP_HIGH) goods.push('재산 과세표준 ' + manwon(pr) + ' — 5억 4,000만원 이하 구간.');
    else if (pr <= PROP_TOP) goods.push('재산 과세표준 ' + manwon(pr) + ' — 5.4억~9억 구간, 소득 1,000만원 기준 적용.');

    var margin = limit - income;
    var badge, cls;
    if (fails.length) {
      cls = 'bad';
      badge = (pr > PROP_TOP || income > INCOME_LIMIT) ? '탈락' : '탈락 위험';
    } else if (margin < 2000000) {
      cls = 'warn'; badge = '유지 가능 · 여유 적음';
    } else {
      cls = 'ok'; badge = '유지 가능';
    }

    hBadge.innerHTML = '<span class="badge ' + cls + '">' + badge + '</span>';
    hMain.innerHTML = '반영 소득 <b>' + won(income) + '</b> / 기준 ' + won(limit) +
      (fails.length ? '' : ' · 여유 ' + won(margin));

    var pct = Math.max(3, Math.min(100, (income / limit) * 100));
    hFill.style.width = pct + '%';
    hFill.className = cls === 'bad' ? 'is-bad' : (cls === 'warn' ? 'is-warn' : '');
    hCap.textContent = '기준 ' + manwon(limit);
    hMeter.hidden = false;

    hReasons.innerHTML = fails.map(function (t) { return '<li class="bad">' + t + '</li>'; })
      .concat(goods.map(function (t) { return '<li class="good">' + t + '</li>'; }))
      .join('');
    hReasons.hidden = false;

    if (fails.length) {
      hNote.innerHTML = '탈락하면 다음 달부터 지역가입자로 보험료가 나옵니다. 아래 <a href="#cont" style="color:#1B64DA;font-weight:700">임의계속가입 비교</a>에서 두 금액을 먼저 확인하세요. 공단(1577-1000)에 소득·재산 자료 확인 요청도 할 수 있습니다.';
    } else if (cls === 'warn') {
      hNote.textContent = '여유가 200만원 미만입니다. 연금이 오르거나 예금 이자가 늘면 다음 판정에서 뒤집힐 수 있어요.';
    } else {
      hNote.textContent = '다만 직장가입자와의 부양관계(배우자·부모·자녀 등)가 인정되어야 합니다. 소득은 11월에 전년도 자료로, 재산은 6월 1일 기준으로 반영됩니다.';
    }

    lastHealth = { income: income, limit: limit, badge: badge, fails: fails.length, prop: pr, fin: f, biz: b, pen: p };
  }

  [fin, pen, biz, prop, work, etc].forEach(function (el) { comma(el); el._onchange = calcHealth; });
  bizReg.addEventListener('change', calcHealth);

  /* =========================================================
     3. 임의계속가입
     ========================================================= */
  var avgPay = $('#avgPay'), localPrem = $('#localPrem');
  var cVol = $('#c-vol'), cDiff = $('#c-diff'), cVerdict = $('#contVerdict');
  var RATE = 0.0719;

  function calcCont() {
    var pay = digits(avgPay), loc = digits(localPrem);
    if (pay <= 0) {
      cVol.innerHTML = '<span class="ph-sm">금액을 넣으면 계산됩니다</span>';
      cDiff.textContent = '두 금액을 넣으면 매달 차이를 계산합니다.';
      cVerdict.textContent = '';
      return;
    }
    var full = Math.floor(pay * RATE);
    var vol = Math.floor(full * 0.5 / 10) * 10;
    cVol.textContent = won(vol);

    if (loc <= 0) {
      cDiff.innerHTML = '지역가입자 첫 고지서의 건강보험료를 넣으면 어느 쪽이 싼지 알려드립니다. 임의계속가입은 <b>재산이 보험료에 들어가지 않습니다</b>.';
      cVerdict.textContent = '';
      return;
    }

    var diff = loc - vol;
    if (diff > 0) {
      cDiff.innerHTML = '지역가입자가 매달 <b>' + won(diff) + '</b> 더 비쌉니다. 36개월이면 <b>' + won(diff * 36) + '</b> 차이 — <span class="win">임의계속가입이 유리</span>.';
      cVerdict.textContent = '임의계속가입이 유리';
    } else if (diff < 0) {
      cDiff.innerHTML = '임의계속가입이 매달 <b>' + won(-diff) + '</b> 더 비쌉니다. 이 경우 신청하지 않고 <span class="win">지역가입자로 남는 편이 낫습니다</span>.';
      cVerdict.textContent = '지역가입자가 유리';
    } else {
      cDiff.innerHTML = '두 금액이 같습니다. 재산이 늘거나 소득이 생기면 지역보험료가 오르니 임의계속가입 쪽이 안전합니다.';
      cVerdict.textContent = '차이 없음';
    }
  }
  [avgPay, localPrem].forEach(function (el) { comma(el); el._onchange = calcCont; });

  /* ---------- 복사 ---------- */
  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = '복사됨';
      btn.classList.add('done');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('done'); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
    } else { fallback(text); done(); }
  }
  function fallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  var copyBtn = $('#copyBtn');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var d = lastRent;
    if (!d) { copyText('세금 30초 — 월세 세액공제 계산기\nhttps://dg4708-cmd.github.io/Balhaengjeon/tax/', copyBtn); return; }
    var lines = [
      '[월세 세액공제 계산 결과]',
      '월세 ' + won(d.m) + ' × ' + d.n + '개월 = ' + won(d.annual),
      d.rate === 0 ? '총급여 기준 초과로 대상 아님' : '공제 대상 ' + won(d.base) + ' × ' + Math.round(d.rate * 100) + '%',
      d.rate === 0 ? '' : '예상 세금 감소: ' + won(d.total) + ' (소득세 ' + won(d.tax) + ' + 지방소득세 ' + won(d.local) + ')',
      '출처: 세금 30초 https://dg4708-cmd.github.io/Balhaengjeon/tax/'
    ];
    copyText(lines.filter(Boolean).join('\n'), copyBtn);
  });

  var hCopy = $('#hCopy');
  if (hCopy) hCopy.addEventListener('click', function () {
    var d = lastHealth;
    if (!d) { copyText('세금 30초 — 피부양자 자가진단\nhttps://dg4708-cmd.github.io/Balhaengjeon/tax/', hCopy); return; }
    copyText([
      '[건강보험 피부양자 판정]',
      '결과: ' + d.badge,
      '반영 소득 ' + won(d.income) + ' / 기준 ' + won(d.limit),
      '재산 과세표준 ' + won(d.prop),
      '참고용 — 최종 판정은 국민건강보험공단(1577-1000)',
      '출처: 세금 30초 https://dg4708-cmd.github.io/Balhaengjeon/tax/'
    ].join('\n'), hCopy);
  });

  /* 첫 계산 */
  calcRent(); calcHealth(); calcCont();
})();
