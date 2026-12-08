/* ==========================================================
   FrameBoost — віджет оцінки bottleneck (ЛР №11)
   Vanilla JS, без бібліотек.

   ВАЖЛИВО: числа FPS нижче — умовні коефіцієнти навчальної моделі,
   а не результати бенчмарків. Реальний FPS залежить від гри та налаштувань.
   ========================================================== */
(() => {
  'use strict';

  /* ---------- 1. Бізнес-правила ---------- */

  const CPU = {
    'r5-7600':    { fps: 150, info: '6 ядер / 12 потоків · AM5' },
    'i5-13400f':  { fps: 140, info: '10 ядер / 16 потоків · LGA1700' },
    'r7-7800x3d': { fps: 195, info: '8 ядер / 16 потоків · AM5' },
  };
  const GPU = {
    'rtx-4070s': { fps: 135, info: '12 ГБ GDDR6X · 220 Вт' },
    'rx-7800xt': { fps: 125, info: '16 ГБ GDDR6 · 263 Вт' },
    'rtx-4060':  { fps: 78,  info: '8 ГБ GDDR6 · 115 Вт' },
  };
  const RESOLUTION = { '1080p': 1.35, '1440p': 1, '2160p': 0.58 }; // впливає лише на GPU
  const LOAD = {
    esports: { cpu: 1.6,  gpu: 2.2 },
    aaa:     { cpu: 1,    gpu: 1 },
    '4k':    { cpu: 0.95, gpu: 0.85 }, // кнопка «4K+»: максимально важка графіка
  };
  const REFRESH = { 60: 60, 144: 144, 240: 240 };
  const UPSCALING_GPU = 1.3;
  const BALANCE_LIMIT = 10; // різниця меж CPU/GPU у %, яку вважаємо балансом
  const TARGET = { min: 30, max: 500 };
  const TARGET_MESSAGE = `Введіть цільовий FPS від ${TARGET.min} до ${TARGET.max}.`;

  /* ---------- 2. Чисті функції (без DOM) ---------- */

  // Лише власні ключі об'єкта: "toString" чи "__proto__" не пройдуть.
  const pick = (table, key) => (Object.hasOwn(table, key) ? table[key] : null);

  // raw — рядок з поля; badInput — браузер не зміг прочитати введене як число.
  function parseTarget(raw, badInput) {
    const text = String(raw ?? '').trim();
    if (badInput) return { error: `Це не число. ${TARGET_MESSAGE}` };
    if (!text) return { error: `Поле порожнє. ${TARGET_MESSAGE}` };

    // Number, а не parseInt: parseInt('1e3') дає 1, а parseInt('50abc') — 50.
    const number = Number(text);
    // Діапазон перевіряємо ДО округлення, щоб 29.6 не стало «дозволеним» 30.
    if (!Number.isFinite(number) || number < TARGET.min || number > TARGET.max) {
      return { error: TARGET_MESSAGE };
    }
    const value = Math.round(number);
    return { value, rounded: value !== number };
  }

  function calculate({ cpu, gpu, resolution, load, upscaling, target }) {
    const cpuFps = Math.round(cpu.fps * load.cpu);
    const gpuFps = Math.round(gpu.fps * resolution * load.gpu * (upscaling ? UPSCALING_GPU : 1));
    const fps = Math.min(cpuFps, gpuFps);
    const gap = Math.round((1 - fps / Math.max(cpuFps, gpuFps)) * 100);
    let limit = 'balanced';
    if (gap > BALANCE_LIMIT) limit = cpuFps < gpuFps ? 'cpu' : 'gpu';
    return {
      cpuFps, gpuFps, fps, gap, limit,
      percent: Math.round((fps / target) * 100),
      missing: Math.max(0, target - fps),
    };
  }

  function buildAdvice(result, target, refresh) {
    const { cpuFps, gpuFps, fps } = result;
    const weak = [];
    if (cpuFps < target) weak.push('процесор');
    if (gpuFps < target) weak.push('відеокарту');

    let text = weak.length
      ? `Щоб отримати ${target} FPS, посиліть ${weak.join(' і ')} або знизьте відповідне навантаження.`
      : 'Ціль досягається: апгрейд заради цього FPS не потрібен.';
    if (fps > refresh) text += ` Монітор ${refresh} Гц покаже не більше ${refresh} кадрів за секунду.`;
    else if (target > refresh) text += ` Ціль вища за частоту монітора (${refresh} Гц).`;
    return text;
  }

  /* ---------- 3. DOM ---------- */

  const IDS = [
    'configurator', 'cpu', 'gpu', 'resolution', 'refresh', 'target-fps', 'upscaling',
    'cpu-info', 'gpu-info', 'target-fps-error', 'target-fps-note', 'config-error', 'calc-button',
    'result-card', 'result-verdict', 'result-summary', 'result-fps', 'result-bar', 'result-bar-fill',
    'result-goal', 'result-cpu', 'result-gpu', 'result-advice', 'result-live',
  ];
  const ui = {};
  const missingIds = [];
  IDS.forEach((id) => {
    ui[id] = document.getElementById(id);
    if (!ui[id]) missingIds.push(id);
  });
  // Fail-safe: без повної розмітки віджет не запускається, але решта сторінки працює.
  if (missingIds.length) {
    console.warn(`FrameBoost widget: немає елементів: ${missingIds.join(', ')}`);
    return;
  }

  const form = ui.configurator;
  const targetInput = ui['target-fps'];

  // textContent: жодного innerHTML. Однакове значення повторно не записуємо,
  // щоб екранний диктор не озвучував його ще раз.
  const setText = (id, text) => {
    if (ui[id].textContent !== text) ui[id].textContent = text;
  };

  function showMessage(id, message) {
    setText(id, message);
    ui[id].classList.toggle('hidden', !message);
  }

  function setTargetState(error) {
    if (error) targetInput.dataset.state = 'error';
    else delete targetInput.dataset.state;
    targetInput.setAttribute('aria-invalid', String(Boolean(error)));
    showMessage('target-fps-error', error);
  }

  function setComponent(id, text, isLimit) {
    setText(id, text);
    ui[id].classList.toggle('text-warning', isLimit);
  }

  function setBar(percent, label) {
    ui['result-bar-fill'].style.width = `${percent}%`;
    ui['result-bar'].setAttribute('aria-label', label);
  }

  // Старий результат не можна залишати поруч із некоректними даними.
  function renderEmpty() {
    ui['calc-button'].disabled = true;
    setText('result-verdict', 'Немає розрахунку');
    setText('result-summary', 'Виправте дані в конфігурації, щоб побачити оцінку.');
    setText('result-fps', '—');
    setText('result-goal', 'Ціль: —');
    setText('result-advice', '—');
    setText('result-live', '');
    setComponent('result-cpu', '—', false);
    setComponent('result-gpu', '—', false);
    setBar(0, 'Виконання цілі: немає даних');
  }

  function renderResult(result, target, refresh) {
    const verdicts = {
      cpu: 'CPU є основним обмеженням',
      gpu: 'GPU є основним обмеженням',
      balanced: 'Збірка збалансована',
    };
    const goal = result.missing
      ? `До цілі бракує ${result.missing} FPS.`
      : 'Ціль досягнуто.';

    ui['calc-button'].disabled = false;
    setText('result-verdict', verdicts[result.limit]);
    setText('result-summary', `Виконання цілі: ${result.percent}%. ${goal} Різниця меж CPU та GPU: ${result.gap}%.`);
    setText('result-fps', `≈ ${result.fps}`);
    setText('result-goal', `Ціль: ${target} FPS`);
    setText('result-advice', buildAdvice(result, target, refresh));
    setText('result-live', `${verdicts[result.limit]}. Приблизно ${result.fps} FPS. ${goal}`);
    setComponent('result-cpu', `До ${result.cpuFps} FPS${result.limit === 'cpu' ? ' · обмежує' : ''}`, result.limit === 'cpu');
    setComponent('result-gpu', `До ${result.gpuFps} FPS${result.limit === 'gpu' ? ' · обмежує' : ''}`, result.limit === 'gpu');
    setBar(Math.min(100, result.percent), `Виконання цілі: ${result.percent}%`);
  }

  /* ---------- 4. Головний цикл: прочитати → перевірити → порахувати → показати ---------- */

  function update() {
    const cpu = pick(CPU, ui.cpu.value);
    const gpu = pick(GPU, ui.gpu.value);
    const resolution = pick(RESOLUTION, ui.resolution.value);
    const refresh = pick(REFRESH, ui.refresh.value);
    const load = pick(LOAD, form.querySelector('input[name="load"]:checked')?.value);
    const target = parseTarget(targetInput.value, targetInput.validity.badInput);

    setText('cpu-info', cpu ? cpu.info : '');
    setText('gpu-info', gpu ? gpu.info : '');

    const configOk = Boolean(cpu && gpu && resolution && refresh && load);
    showMessage('config-error', configOk ? '' : 'Оберіть значення зі списку в кожному параметрі або оновіть сторінку.');
    setTargetState(target.error || '');
    showMessage('target-fps-note', target.rounded ? `Дробове значення округлено: для розрахунку взято ${target.value} FPS.` : '');

    if (!configOk || target.error) {
      renderEmpty();
      return;
    }
    const result = calculate({
      cpu, gpu, resolution, load,
      upscaling: ui.upscaling.checked,
      target: target.value,
    });
    renderResult(result, target.value, refresh);
  }

  // input — миттєвий перерахунок під час набору; change — select, radio, checkbox.
  // Події делеговані формі, тож кожна зміна проходить ту саму перевірку.
  form.addEventListener('input', update);
  form.addEventListener('change', update);

  // Після виходу з поля показуємо в ньому те саме ціле число, яке пішло в розрахунок.
  targetInput.addEventListener('blur', () => {
    const target = parseTarget(targetInput.value, targetInput.validity.badInput);
    if (target.rounded) targetInput.value = String(target.value);
  });

  // Сторінка не перезавантажується; кнопка (і Enter) переводить фокус до результату.
  // Обчислення синхронні, тож повторні кліки не створюють умов перегонів.
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    update();
    if (ui['calc-button'].disabled) {
      targetInput.focus();
      return;
    }
    ui['result-card'].focus();
  });

  // Браузер може відновити значення полів після «Назад» — перераховуємо.
  window.addEventListener('pageshow', update);
  update();
})();
