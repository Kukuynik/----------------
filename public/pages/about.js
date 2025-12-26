window.AboutPage = function AboutPage() {
  const el = document.createElement('div');
  el.innerHTML = `
    <div class="card">
      <h2 style="margin-top:0;">О проекте</h2>
      <p>
        TypeSprint — учебный проект тренажёра слепой печати с режимом онлайн-гонки.
        Данные тренировок сохраняются локально в вашем браузере.
      </p>
      <p class="small">Технологии: HTML, CSS, JavaScript (без фреймворков), Node (Express + ws).</p>
    </div>
  `;
  return el;
};