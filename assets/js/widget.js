/* ==========================================================
   FrameBoost — віджет оцінки bottleneck (ЛР №11)
   Vanilla JS, без бібліотек.

   ВАЖЛИВО: числа FPS нижче — умовні коефіцієнти навчальної моделі,
   а не результати бенчмарків. Реальний FPS залежить від гри та налаштувань.
   ========================================================== */
(() => {
  'use strict';

  /* ---------- 0. Автомонтаж ----------
     Якщо на сторінці ще старий статичний блок (без #target-fps), замінюємо його
     на робочу розмітку віджета. Це довірений статичний HTML, без даних користувача. */
  const FORM_HTML = `<form class="flex flex-col gap-4 rounded-2xl border border-primary/30 bg-surface p-6 shadow-lg shadow-black/40" id="configurator" action="#" novalidate aria-labelledby="config-title">
            <h3 id="config-title" class="text-xl font-semibold">Ваша конфігурація</h3>

            <div class="flex min-w-0 flex-col gap-2">
              <label class="text-sm font-medium" for="cpu">Процесор (CPU)</label>
              <select id="cpu" name="cpu" class="min-h-11 w-full rounded-lg border-[1.5px] border-line bg-ink px-3 py-2 shadow-sm">
                <option value="r5-7600">AMD Ryzen 5 7600</option>
                <option value="i5-13400f">Intel Core i5-13400F</option>
                <option value="r7-7800x3d">AMD Ryzen 7 7800X3D</option>
              </select>
              <p id="cpu-info" class="text-xs text-muted">6 ядер / 12 потоків · AM5</p>
            </div>

            <div class="flex min-w-0 flex-col gap-2">
              <label class="text-sm font-medium" for="gpu">Відеокарта (GPU)</label>
              <select id="gpu" name="gpu" class="min-h-11 w-full rounded-lg border-[1.5px] border-line bg-ink px-3 py-2 shadow-sm">
                <option value="rtx-4070s">NVIDIA GeForce RTX 4070 SUPER</option>
                <option value="rx-7800xt">AMD Radeon RX 7800 XT</option>
                <option value="rtx-4060">NVIDIA GeForce RTX 4060</option>
              </select>
              <p id="gpu-info" class="text-xs text-muted">12 ГБ GDDR6X · 220 Вт</p>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="flex min-w-0 flex-col gap-2">
                <label class="text-sm font-medium" for="resolution">Роздільна здатність</label>
                <select id="resolution" name="resolution" class="min-h-11 w-full rounded-lg border-[1.5px] border-line bg-ink px-3 py-2 shadow-sm">
                  <option value="1080p">1920 × 1080</option>
                  <option value="1440p" selected>2560 × 1440</option>
                  <option value="2160p">3840 × 2160</option>
                </select>
              </div>
              <div class="flex min-w-0 flex-col gap-2">
                <label class="text-sm font-medium" for="refresh">Частота монітора</label>
                <select id="refresh" name="refresh" class="min-h-11 w-full rounded-lg border-[1.5px] border-line bg-ink px-3 py-2 shadow-sm">
                  <option value="60">60 Гц</option>
                  <option value="144" selected>144 Гц</option>
                  <option value="240">240 Гц</option>
                </select>
              </div>
            </div>

            <fieldset class="flex min-w-0 flex-wrap gap-2">
              <legend class="mb-2 w-full text-sm font-medium">Тип навантаження</legend>
              <label class="relative flex-1">
                <input class="peer sr-only" type="radio" name="load" value="esports">
                <span class="block min-h-11 cursor-pointer rounded-lg border-[1.5px] border-line p-3 text-center transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary/15 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink">Кіберспорт</span>
              </label>
              <label class="relative flex-1">
                <input class="peer sr-only" type="radio" name="load" value="aaa" checked>
                <span class="block min-h-11 cursor-pointer rounded-lg border-[1.5px] border-line p-3 text-center transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary/15 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink">AAA</span>
              </label>
              <label class="relative flex-1">
                <input class="peer sr-only" type="radio" name="load" value="4k">
                <span class="block min-h-11 cursor-pointer rounded-lg border-[1.5px] border-line p-3 text-center transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary/15 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink">4K+</span>
              </label>
            </fieldset>
            <p class="text-xs text-muted">Вибір впливає на те, наскільки сильно гра навантажує CPU та GPU.</p>

            <div class="flex min-w-0 flex-col gap-2">
              <label class="text-sm font-medium" for="target-fps">Цільовий FPS <span class="text-error" aria-hidden="true">*</span></label>
              <input id="target-fps" name="targetFps" type="number" inputmode="numeric" min="30" max="500" step="1" value="144" required
                aria-describedby="target-fps-hint target-fps-error" aria-invalid="false"
                class="field min-h-11 w-full rounded-lg border-[1.5px] border-line bg-ink px-3 py-2 text-base text-white shadow-sm">
              <p id="target-fps-hint" class="text-xs text-muted">Ціле число від 30 до 500.</p>
              <p id="target-fps-error" class="hidden text-sm text-error" aria-live="polite"></p>
              <p id="target-fps-note" class="hidden text-sm text-warning" aria-live="polite"></p>
            </div>

            <label class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border-[1.5px] border-line p-3" for="upscaling">
              <input id="upscaling" name="upscaling" type="checkbox" class="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-primary">
              <span class="text-sm">Апскейлінг (DLSS / FSR / XeSS)<span class="block text-xs text-muted">У моделі підвищує лише межу FPS відеокарти.</span></span>
            </label>

            <p id="config-error" class="hidden text-sm text-error" role="alert"></p>

            <button id="calc-button" class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-ink transition-colors duration-150 hover:bg-primary-hover hover:shadow-[0_0_12px_rgba(0,180,255,0.45)] active:bg-primary-pressed disabled:cursor-not-allowed disabled:opacity-50" type="submit">Показати результат</button>
          </form>`;
  const CARD_HTML = `<article id="result-card" tabindex="-1" class="flex min-w-0 flex-col gap-3 rounded-2xl border border-primary/30 bg-surface p-6 shadow-lg shadow-black/40" aria-labelledby="result-title">
            <header class="flex flex-wrap items-center justify-between gap-3">
              <h3 id="result-title" class="text-xl font-semibold">Результат оцінки</h3>
              <p class="rounded border border-primary/30 px-3 py-1 text-xs text-primary">Навчальна модель</p>
            </header>

            <p id="result-verdict" class="text-xl font-semibold">Немає розрахунку</p>
            <p id="result-summary" class="text-muted">Для розрахунку потрібен JavaScript.</p>

            <p class="text-4xl font-bold leading-tight md:text-5xl"><span id="result-fps">—</span> <span class="text-sm font-normal text-muted">FPS · орієнтовно</span></p>

            <div id="result-bar" class="h-2.5 overflow-hidden rounded-lg border border-line bg-ink" role="img" aria-label="Виконання цілі: немає даних">
              <span id="result-bar-fill" class="block h-full bg-primary" style="width: 0%"></span>
            </div>
            <p class="flex flex-wrap justify-between gap-2 text-xs text-muted"><span>0 FPS</span><span id="result-goal">Ціль: —</span></p>

            <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><dt class="text-xs text-muted">Процесор · CPU</dt><dd id="result-cpu" class="font-semibold">—</dd></div>
              <div><dt class="text-xs text-muted">Відеокарта · GPU</dt><dd id="result-gpu" class="font-semibold">—</dd></div>
            </dl>

            <aside class="rounded-lg border border-primary/30 bg-primary/10 p-4">
              <h4 class="font-semibold">Що з цим робити</h4>
              <p id="result-advice" class="text-sm text-muted">—</p>
            </aside>
            <p id="result-live" class="sr-only" role="status"></p>
          </article>`;
  if (!document.getElementById('target-fps')) {
    const oldForm = document.getElementById('configurator');
    const oldCard = document.querySelector('#calculator article[aria-labelledby="result-title"]');
    if (oldForm && oldCard) {
      oldForm.insertAdjacentHTML('beforebegin', FORM_HTML);
      oldCard.insertAdjacentHTML('beforebegin', CARD_HTML);
      oldForm.remove();
      oldCard.remove();
    }
  }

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
