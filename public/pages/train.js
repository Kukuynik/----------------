(function () {
  const letters = 'фывапролджэйцукенгшщзхъячсмитьбю';

  function genText(len = 250) {
    let s = '', out = [];
    for (let i = 0; i < len; i++) {
      s += letters[Math.floor(Math.random() * letters.length)];
      if (s.length >= 4 + Math.floor(Math.random() * 5)) { out.push(s); s = ''; }
    }
    return out.join(' ');
  }

  function renderText(target, pos, errors) {
    const pre = target.slice(0, pos);
    const cur = target[pos] || '';
    const post = target.slice(pos + 1);
    const err = errors.has(pos);
    return `
      <span class="text-ok">${escapeHtml(pre)}</span>
      ${cur ? `<span class="${err ? 'text-err' : 'text-caret'}">${cur === ' ' ? '·' : escapeHtml(cur)}</span>` : ''}
      <span>${escapeHtml(post)}</span>
    `;
  }

  function escapeHtml(s) {
    return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }

  window.TrainPage = function TrainPage() {
    const root = document.createElement('div');
    root.innerHTML = `
      <div class="row">
        <div class="col card">
          <div class="row">
            <div class="col">
              <label class="label">Длина текста</label>
              <select id="len" class="select">
                <option value="150">Короткий</option>
                <option value="250" selected>Средний</option>
                <option value="400">Длинный</option>
              </select>
            </div>
            <div class="col">
              <label class="label">&nbsp;</label>
              <button id="gen" class="btn secondary">Сгенерировать</button>
              <button id="start" class="btn">Старт</button>
              <button id="reset" class="btn ghost">Сброс</button>
            </div>
          </div>
        </div>
      </div>

      <div class="row">
        <div class="col card">
          <div id="text" class="text-target" tabindex="0" title="Кликните сюда и печатайте"></div>
          <input id="hiddenInput" class="input" style="position:absolute;opacity:0;pointer-events:none;height:0;width:0;" />

          <div class="row" style="margin-top:12px;">
            <div class="col"><div class="label">WPM</div><div id="wpm" class="kpi">0</div></div>
            <div class="col"><div class="label">Accuracy</div><div id="acc" class="kpi">100%</div></div>
            <div class="col">
              <div class="label">Прогресс</div>
              <div class="progress"><span id="prog"></span></div>
            </div>
            <div class="col"><div class="label">Таймер</div><div id="timer" class="kpi">0.0 c</div></div>
          </div>

          <div id="result" class="card" style="display:none;margin-top:12px;"></div>
        </div>
      </div>
    `;

    const lenSel = root.querySelector('#len');
    const textEl = root.querySelector('#text');
    const input = root.querySelector('#hiddenInput');
    const wpmEl = root.querySelector('#wpm');
    const accEl = root.querySelector('#acc');
    const progBar = root.querySelector('#prog');
    const timerEl = root.querySelector('#timer');
    const resultEl = root.querySelector('#result');

    let target = genText(Number(lenSel.value));
    let typed = '';
    let started = false;
    let pos = 0;
    let errors = new Set();
    let startMs = 0;
    let raf = 0;

    function updateView() {
      textEl.innerHTML = renderText(target, pos, errors);

      const ms = started ? (performance.now() - startMs) : 0;
      const wpm = Utils.computeWPM(pos, ms);

      // Accuracy без NaN: если pos=0 -> 100%
      const acc = pos === 0 ? 100 : Math.round(((pos - errors.size) / pos) * 1000) / 10;

      wpmEl.textContent = String(wpm);
      accEl.textContent = `${acc}%`;
      progBar.style.width = `${Math.floor((pos / target.length) * 100)}%`;
      timerEl.textContent = `${(ms / 1000).toFixed(1)} c`;
    }

    function loop() {
      updateView();
      raf = requestAnimationFrame(loop);
    }

    function reset(newText = null) {
      started = false;
      cancelAnimationFrame(raf);
      pos = 0;
      typed = '';
      errors = new Set();
      if (newText) target = newText;
      resultEl.style.display = 'none';
      updateView();
    }

    textEl.addEventListener('click', () => input.focus());

    root.querySelector('#gen').onclick = () => reset(genText(Number(lenSel.value)));
    root.querySelector('#reset').onclick = () => reset();

    root.querySelector('#start').onclick = () => {
      if (started) return;
      started = true;
      startMs = performance.now();
      input.focus();
      loop();
    };

    input.addEventListener('keydown', (e) => {
      if (!started) return;

      if (e.key.length === 1) {
        const expected = target[pos] || '';
        const given = e.key;

        typed += given;

        if (given === expected) pos++;
        else { errors.add(pos); pos++; }

        if (pos >= target.length) {
          started = false;
          cancelAnimationFrame(raf);
          const totalMs = performance.now() - startMs;
          const wpm = Utils.computeWPM(target.length, totalMs);
          const acc = Math.round(((target.length - errors.size) / target.length) * 1000) / 10;
          showResult(wpm, acc, totalMs);
        }

        e.preventDefault();
      } else if (e.key === 'Backspace') {
        if (pos > 0) {
          pos--;
          errors.delete(pos);
          typed = typed.slice(0, -1);
        }
        e.preventDefault();
      }
    });

    function showResult(wpm, acc, totalMs) {
      resultEl.style.display = 'block';
      resultEl.innerHTML = `
        <h3 style="margin-top:0;">Результат</h3>
        <div class="row">
          <div class="col"><div class="label">WPM</div><div class="kpi">${wpm}</div></div>
          <div class="col"><div class="label">Accuracy</div><div class="kpi">${acc}%</div></div>
          <div class="col"><div class="label">Время</div><div class="kpi">${(totalMs/1000).toFixed(1)} c</div></div>
        </div>
        <div style="margin-top:12px;">
          <button id="save" class="btn">Сохранить в историю</button>
          <button id="new" class="btn secondary">Новый текст</button>
        </div>
      `;

      resultEl.querySelector('#save').onclick = () => {
        const hist = JSON.parse(localStorage.getItem('history') || '[]');
        hist.push({
          id: Date.now(),
          mode: 'train',
          date: new Date().toISOString(),
          length: target.length,
          wpm,
          acc,
          timeMs: totalMs
        });
        localStorage.setItem('history', JSON.stringify(hist));
        alert('Сохранено');
      };

      resultEl.querySelector('#new').onclick = () => reset(genText(Number(lenSel.value)));
    }

    reset(target);
    return root;
  };
})();