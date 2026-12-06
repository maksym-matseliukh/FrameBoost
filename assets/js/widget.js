/* FrameBoost — калькулятор блока живлення (ЛР №11). Vanilla JS, захисне програмування.
   Значення потужності орієнтовні, модель навчальна. */
(() => {
  'use strict';

  const CPU = Object.freeze({ 'r5-7600': 88, 'i5-13400f': 148, 'r7-7800x3d': 162 });
  const GPU = Object.freeze({ rtx4060: 115, rtx4070s: 220, rx7800xt: 263 });
  const RESERVE = Object.freeze({ 20: 20, 30: 30, 40: 40 });
  const LIMITS = Object.freeze({ drives: { min: 0, max: 8 }, fans: { min: 0, max: 15 } });
  const BASE_W = 60;
  const DRIVE_W = 8;
  const FAN_W = 3;
  const OC_FACTOR = 0.1;
  const STEP_W = 50;
  const OWN = Object.freeze({ min: 200, max: 2000 });
  const PRESETS = Object.freeze({
    esports: { cpu: 'r5-7600', gpu: 'rtx4060', drives: 1, fans: 3, reserve: '30', own: 550, oc: false },
    aaa: { cpu: 'r7-7800x3d', gpu: 'rtx4070s', drives: 2, fans: 6, reserve: '30', own: 650, oc: false },
    max: { cpu: 'r7-7800x3d', gpu: 'rx7800xt', drives: 4, fans: 10, reserve: '40', own: 650, oc: true },
  });

  function init(root) {
    const find = (selector) => root.querySelector(selector);
    const el = {
      form: find('#psu-form'),
      cpu: find('#psu-cpu'),
      gpu: find('#psu-gpu'),
      drives: find('#psu-drives'),
      fans: find('#psu-fans'),
      reserve: find('#psu-reserve'),
      oc: find('#psu-oc'),
      total: find('#psu-total'),
      load: find('#psu-load'),
      status: find('#psu-status'),
      own: find('#psu-own'),
      verdict: find('#psu-verdict'),
      formula: find('#psu-formula'),
    };

    // Fail-safe: без потрібних елементів віджет не запускається і не ламає сторінку.
    const missing = Object.keys(el).filter((key) => !el[key]);
    if (missing.length) {
      console.warn(`Віджет БЖ не запущено, немає елементів: ${missing.join(', ')}`);
      return;
    }

    function showError(input, message) {
      const box = find(`#${input.id}-error`);
      if (box) box.textContent = message;
      input.setAttribute('aria-invalid', String(Boolean(message)));
      if (message) input.dataset.state = 'error';
      else delete input.dataset.state;
    }

    // Приймаємо лише значення з білого списку (захист від підміни option).
    function readOption(select, table) {
      const ok = Object.prototype.hasOwnProperty.call(table, select.value);
      showError(select, ok ? '' : 'Оберіть значення зі списку.');
      return ok ? table[select.value] : null;
    }

    function readCount(input, { min, max }) {
      const raw = input.value.trim();
      const value = Number(raw);
      const ok = raw !== '' && Number.isFinite(value) && value >= min && value <= max;
      showError(input, ok ? '' : `Введіть число від ${min} до ${max}.`);
      return ok ? Math.round(value) : null; // дробове значення округлюємо
    }

    // Шкала та список: з чого складається навантаження.
    function drawParts(parts, load) {
      root.querySelectorAll('[data-seg]').forEach((node) => {
        if (node.classList.contains('psu-dot')) return;
        const watts = parts ? parts[node.dataset.seg] : 0;
        node.style.width = parts ? `${(watts / load) * 100}%` : '0';
      });
      root.querySelectorAll('[data-part]').forEach((node) => {
        node.textContent = parts ? `${Math.round(parts[node.dataset.part])} Вт` : '—';
      });
    }

    function setVerdict(level, text) {
      el.verdict.dataset.level = level;
      el.verdict.textContent = text;
    }

    // Чи вистачить власного блока. Помилка тут не ховає основний результат.
    function judge(load, total) {
      const value = Number(el.own.value);
      const ok = el.own.value !== '' && Number.isFinite(value) && value >= OWN.min && value <= OWN.max;
      showError(el.own, ok ? '' : `Введіть число від ${OWN.min} до ${OWN.max}.`);
      if (!ok) return setVerdict('none', 'Вкажіть потужність свого блока.');
      const percent = Math.round((load / value) * 100);
      if (value >= total) return setVerdict('ok', `✅ ${value} Вт вистачає. Завантаження ${percent}%.`);
      if (value >= load) return setVerdict('warn', `⚠️ ${value} Вт впритик: завантаження ${percent}%, запасу замало.`);
      return setVerdict('bad', `⛔ ${value} Вт не вистачає: потрібно щонайменше ${total} Вт.`);
    }

    function render() {
      const cpu = readOption(el.cpu, CPU);
      const gpu = readOption(el.gpu, GPU);
      const reserve = readOption(el.reserve, RESERVE);
      const drives = readCount(el.drives, LIMITS.drives);
      const fans = readCount(el.fans, LIMITS.fans);

      if ([cpu, gpu, reserve, drives, fans].includes(null)) {
        el.total.textContent = '—';
        el.load.textContent = '—';
        el.status.textContent = 'Виправте позначені поля, щоб побачити результат.';
        el.formula.textContent = '—';
        drawParts(null);
        setVerdict('none', 'Спочатку виправте помилки.');
        return;
      }

      const overclock = el.oc.checked ? (cpu + gpu) * OC_FACTOR : 0;
      const load = BASE_W + cpu + gpu + drives * DRIVE_W + fans * FAN_W + overclock;
      // Спочатку множимо цілі, щоб похибка дробів не додала зайвий крок 50 Вт.
      const total = Math.ceil((load * (100 + reserve)) / (100 * STEP_W)) * STEP_W;

      el.total.textContent = `${total} Вт`;
      el.load.textContent = `${Math.round(load)} Вт`;

      const extra = drives * DRIVE_W + fans * FAN_W;
      drawParts({ base: BASE_W, cpu, gpu, extra, oc: overclock }, load);
      const num = (n) => n.toLocaleString('uk-UA', { maximumFractionDigits: 1 });
      el.formula.textContent =
        `${BASE_W} + ${cpu} + ${gpu} + ${drives}×${DRIVE_W} + ${fans}×${FAN_W}` +
        `${overclock ? ` + ${num(overclock)}` : ''} = ${num(load)} Вт. ` +
        `${num(load)} × ${num(1 + reserve / 100)} = ${num((load * (100 + reserve)) / 100)} Вт, ` +
        `округлюємо вгору до кроку ${STEP_W}: ${total} Вт.`;
      judge(load, total);

      const rounded = [el.drives, el.fans].some((input) => !Number.isInteger(Number(input.value)));
      el.status.textContent = rounded
        ? 'Дробову кількість округлено до цілого.'
        : `Враховано запас ${reserve}%.`;
    }

    el.form.addEventListener('input', render);
    el.form.addEventListener('change', render);
    el.form.addEventListener('submit', (event) => event.preventDefault());
    // reset змінює поля вже після події, тому перераховуємо в наступному такті
    el.form.addEventListener('reset', () => setTimeout(render, 0));
    root.querySelectorAll('[data-preset]').forEach((button) => {
      button.addEventListener('click', () => {
        const preset = PRESETS[button.dataset.preset];
        if (!preset) return;
        ['cpu', 'gpu', 'drives', 'fans', 'reserve', 'own'].forEach((key) => { el[key].value = preset[key]; });
        el.oc.checked = preset.oc;
        render();
      });
    });

    render();
  }

  document.querySelectorAll('[data-psu-widget]').forEach(init);
})();
