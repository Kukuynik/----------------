window.StatsPage = function StatsPage() {
  const el = document.createElement('div');
  const data = JSON.parse(localStorage.getItem('history') || '[]');
  const train = data.filter(x => x.mode === 'train');

  const avgWPM = train.length ? Math.round(train.reduce((a, b) => a + b.wpm, 0) / train.length) : 0;
  const avgAcc = train.length ? Math.round(train.reduce((a, b) => a + b.acc, 0) / train.length) : 0;

  el.innerHTML = `
    <div class="row">
      <div class="col card">
        <h2 style="margin-top:0;">Статистика</h2>
        ${data.length ? '' : '<div class="small">Нет данных. Пройдите тренировку.</div>'}

        <div class="row" style="margin-top:8px;">
          <div class="col"><div class="label">Средний WPM</div><div class="kpi">${avgWPM}</div></div>
          <div class="col"><div class="label">Средняя Accuracy</div><div class="kpi">${avgAcc}%</div></div>
          <div class="col"><div class="label">Сессий</div><div class="kpi">${data.length}</div></div>
        </div>

        <div style="margin-top:12px;">
          <button id="export" class="btn secondary">Экспорт JSON</button>
          <input id="importFile" type="file" accept="application/json" style="display:none" />
          <button id="import" class="btn secondary">Импорт JSON</button>
        </div>
      </div>

      <div class="col card">
        <h3 style="margin-top:0;">Последние 10</h3>
        <table class="table">
          <thead><tr><th>Дата</th><th>Режим</th><th>WPM</th><th>Acc</th><th>Время</th></tr></thead>
          <tbody>
            ${data.slice(-10).reverse().map(s => `
              <tr>
                <td>${new Date(s.date).toLocaleString()}</td>
                <td>${s.mode}</td>
                <td>${s.wpm}</td>
                <td>${s.acc}%</td>
                <td>${(s.timeMs/1000).toFixed(1)} c</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el.querySelector('#export').onclick = () => {
    const blob = new Blob([localStorage.getItem('history') || '[]'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'typesprint-history.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  el.querySelector('#import').onclick = () => {
    const f = el.querySelector('#importFile');
    f.onchange = async () => {
      const file = f.files[0];
      if (!file) return;
      const text = await file.text();
      localStorage.setItem('history', text);
      alert('Импортировано');
      location.reload();
    };
    f.click();
  };

  return el;
};