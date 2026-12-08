/* ==========================================================
   FrameBoost — медіакомпоненти (ЛР №10)
   Swiper.js 11 · Fancybox 5.0 · Typed.js 2.1 (підключені через CDN).
   Кожен компонент перевіряє наявність своєї бібліотеки: якщо CDN
   недоступний, сторінка залишається читабельною, а решта працює.
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Swiper: приклади збірок ---------- */
  const sliderEl = document.querySelector('.builds-swiper');

  if (sliderEl && typeof Swiper !== 'undefined') {
    const swiper = new Swiper(sliderEl, {
      loop: true,
      speed: reduceMotion ? 0 : 500,
      slidesPerView: 1,
      spaceBetween: 16,
      grabCursor: true,
      autoplay: reduceMotion ? false : {
        delay: 3500,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      },
      keyboard: { enabled: true, onlyInViewport: true },
      pagination: { el: '.builds-pagination', clickable: true },
      navigation: { nextEl: '.builds-next', prevEl: '.builds-prev' },
      breakpoints: {
        768: { slidesPerView: 2, spaceBetween: 24 },
        1024: { slidesPerView: 3, spaceBetween: 24 },
      },
      a11y: {
        prevSlideMessage: 'Попередня збірка',
        nextSlideMessage: 'Наступна збірка',
        paginationBulletMessage: 'Перейти до слайда {{index}}',
        slideLabelMessage: '{{index}} з {{slidesLength}}',
      },
    });

    // Кнопка паузи: автопрокрутку можна зупинити без миші (клавіатура, тач).
    const toggle = document.getElementById('autoplayToggle');
    if (toggle && !reduceMotion) {
      let paused = false;
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        paused = !paused;
        if (paused) swiper.autoplay.stop();
        else swiper.autoplay.start();
        toggle.textContent = paused ? 'Запустити' : 'Пауза';
      });
    }
  }

  /* ---------- 2. Fancybox: галерея в одному альбомі ---------- */
  if (typeof Fancybox !== 'undefined') {
    Fancybox.bind('[data-fancybox="frameboost-gallery"]', {
      Carousel: { transition: 'fade', infinite: true },
      Images: { zoom: true, Panzoom: { maxScale: 3 } },
      l10n: {
        CLOSE: 'Закрити',
        NEXT: 'Далі',
        PREV: 'Назад',
        TOGGLE_ZOOM: 'Змінити масштаб',
      },
    });
  }

  /* ---------- 3. Typed.js: друкований рядок у Hero ---------- */
  const typedEl = document.getElementById('typed-text');

  if (typedEl && typeof Typed !== 'undefined' && !reduceMotion) {
    typedEl.textContent = '';
    new Typed(typedEl, {
      strings: [
        'знайти слабку ланку.',
        'спланувати апгрейд.',
        'порівняти CPU та GPU.',
      ],
      typeSpeed: 50,
      backSpeed: 30,
      backDelay: 1600,
      loop: true,
    });
  }
});
