window.SettingsPage = function SettingsPage() {
  const el = document.createElement('div');

  const defaultWs = (window.Utils && Utils.wsUrlAuto) ? Utils.wsUrlAuto() : 'ws://localhost:3000';
  const wsUrl = localStorage.getItem('ws_url') || defaultWs;

  const currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';

  el.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h2 style="margin-top:0;">Интерфейс</h2>
        <label class="label">Тема</label>
        <select id="themeSel" class="select">
          <option value="dark">Тёмная</option>
          <option value="light">Светлая</option>
        </select>
        <div class="small" style="margin-top:8px;">
          Переключение темы использует CSS-переменные, поля не “залипают” в чёрном.
        </div>
      </div>

      <div class="card">
        <h2 style="margin-top:0;">Сеть</h2>
        <label class="label">WebSocket сервер гонки</label>
        <input id="ws" class="input" value="${wsUrl}" />
        <div style="margin-top:8px;">
          <button id="save" class="btn">Сохранить</button>
          <button id="test" class="btn secondary">Тест соединения</button>
        </div>
        <div class="small" style="margin-top:8px;">
          Рекомендуется оставить значение по умолчанию (тот же домен/порт).
        </div>
      </div>

      <div class="card">
        <h2 style="margin-top:0;">Приватность</h2>
        <button id="clear" class="btn danger">Очистить историю</button>
        <div class="small" style="margin-top:8px;">
          История хранится локально в браузере (localStorage).
        </div>
      </div>
    </div>
  `;

  el.querySelector('#themeSel').value = currentTheme;
  el.querySelector('#themeSel').onchange = (e) => {
    const v = e.target.value;
    if (window.setTheme) window.setTheme(v);
  };

  el.querySelector('#save').onclick = () => {
    const v = el.querySelector('#ws').value.trim();
    localStorage.setItem('ws_url', v);
    alert('Сохранено');
  };

  el.querySelector('#test').onclick = () => {
    const v = el.querySelector('#ws').value.trim();
    try {
      const test = new WebSocket(v);
      test.onopen = () => { alert('Подключение успешно'); test.close(); };
      test.onerror = () => { alert('Ошибка подключения'); };
    } catch {
      alert('Некорректный URL');
    }
  };

  el.querySelector('#clear').onclick = () => {
    if (confirm('Удалить всю историю?')) {
      localStorage.removeItem('history');
      alert('Готово');
    }
  };

  return el;
};