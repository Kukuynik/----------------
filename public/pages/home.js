window.HomePage = function HomePage() {
  const el = document.createElement('div');
  el.innerHTML = `
    <section class="row">
      <div class="col card">
        <h1 style="margin-top:0;">Тренажёр слепой печати + онлайн-гонки</h1>
        <p class="small">
          Проект для конкурса «Юниор-2026»: тренируйте скорость и точность, соревнуйтесь с друзьями.
        </p>
        <div class="row" style="margin-top:10px;">
          <a href="/train" data-link class="btn">Начать тренировку</a>
          <a href="/race" data-link class="btn secondary">Гонка онлайн</a>
        </div>
      </div>

      <div class="col card">
        <h3 style="margin-top:0;">Последние результаты</h3>
        <div id="lastResults" class="small">Загрузка…</div>
      </div>
    </section>
  `;

  const wrap = el.querySelector('#lastResults');
  const hist = JSON.parse(localStorage.getItem('history') || '[]').slice(-5).reverse();
  if (!hist.length) {
    wrap.textContent = 'Пока нет данных. Пройдите тренировку.';
  } else {
    wrap.innerHTML = hist.map(s =>
      `<div>• ${new Date(s.date).toLocaleString()} — ${s.mode} — WPM ${s.wpm}, Acc ${s.acc}%</div>`
    ).join('');
  }
  return el;
};