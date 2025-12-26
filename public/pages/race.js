(function () {
  let ws = null;
  let roomId = '';
  let startAt = 0;
  let myPos = 0;
  let target = '';
  let opponents = {}; // id -> {pos,wpm,acc,finished}

  function wsConnect(url) {
    if (ws) try { ws.close(); } catch {}
    ws = new WebSocket(url);

    ws.onopen = () => console.log('WS open', url);

    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);

      if (m.type === 'room-state') renderLobby(m.users);
      if (m.type === 'text') {
        target = m.text;
        const tEl = document.getElementById('race_text');
        if (tEl) tEl.textContent = target;
      }
      if (m.type === 'start') {
        startAt = m.startAt;
        renderCountdown();
        setTimeout(() => renderRace(), Math.max(0, startAt - Date.now()));
      }
      if (m.type === 'progress') {
        if (!opponents[m.id]) opponents[m.id] = {};
        opponents[m.id].pos = m.pos;
        opponents[m.id].wpm = m.wpm;
        opponents[m.id].acc = m.acc;
        updateTracks();
      }
      if (m.type === 'finish') {
        if (!opponents[m.id]) opponents[m.id] = {};
        opponents[m.id].finished = true;
        updateTracks();
      }
      if (m.type === 'error') alert('Ошибка: ' + m.code);
    };

    ws.onclose = () => console.log('WS closed');
  }

  function send(msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  }

  function renderLobby(users) {
    const list = document.getElementById('lobby_users');
    if (!list) return;
    list.innerHTML = users.map(u => `<tr><td>${u.nick || u.id}</td><td>${u.ready ? 'Готов' : '…'}</td></tr>`).join('');
  }

  function renderCountdown() {
    const c = document.getElementById('race_stage');
    if (!c) return;
    const remain = Math.max(0, startAt - Date.now());
    c.innerHTML = `<div class="card"><h3 style="margin:0;">Старт через ${(remain/1000).toFixed(1)} c</h3></div>`;
  }

  function renderRace() {
    const c = document.getElementById('race_stage');
    if (!c) return;

    myPos = 0;
    const errors = new Set();
    const startMs = startAt;

    c.innerHTML = `
      <div class="card">
        <div class="label">Печатайте текст</div>
        <div id="raceTarget" class="text-target"></div>
        <input id="raceInput" class="input" style="position:absolute;opacity:0;height:0;width:0;" />
        <div class="row" style="margin-top:12px;">
          <div class="col"><div class="label">Мой WPM</div><div id="rwpm" class="kpi">0</div></div>
          <div class="col"><div class="label">Accuracy</div><div id="racc" class="kpi">100%</div></div>
        </div>
      </div>

      <div class="card" style="margin-top:12px;">
        <div class="label">Игроки</div>
        <div id="tracks"></div>
      </div>
    `;

    const raceTarget = c.querySelector('#raceTarget');
    const raceInput = c.querySelector('#raceInput');

    function renderText() {
      const pre = target.slice(0, myPos);
      const cur = target[myPos] || '';
      const post = target.slice(myPos + 1);
      raceTarget.innerHTML = `
        <span class="text-ok">${escapeHtml(pre)}</span>
        ${cur ? `<span class="text-caret">${cur === ' ' ? '·' : escapeHtml(cur)}</span>` : ''}
        <span>${escapeHtml(post)}</span>
      `;
    }

    function escapeHtml(s) {
      return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    }

    function computeAndSend() {
      const ms = Date.now() - startMs;
      const wpm = Utils.computeWPM(myPos, ms);
      const acc = myPos === 0 ? 100 : Math.round(((myPos - errors.size) / myPos) * 1000) / 10;

      c.querySelector('#rwpm').textContent = String(wpm);
      c.querySelector('#racc').textContent = `${acc}%`;

      send({ type: 'progress', pos: myPos, wpm, acc });
    }

    raceTarget.addEventListener('click', () => raceInput.focus());

    raceInput.addEventListener('keydown', (e) => {
      if (e.key.length === 1) {
        if (e.key === (target[myPos] || '')) myPos++;
        else { errors.add(myPos); myPos++; }

        renderText();
        computeAndSend();

        if (myPos >= target.length) {
          const ms = Date.now() - startMs;
          const wpm = Utils.computeWPM(target.length, ms);
          const acc = Math.round(((target.length - errors.size) / target.length) * 1000) / 10;
          send({ type: 'finish', wpm, acc, timeMs: ms });
        }

        e.preventDefault();
      } else if (e.key === 'Backspace') {
        if (myPos > 0) { myPos--; errors.delete(myPos); renderText(); computeAndSend(); }
        e.preventDefault();
      }
    });

    renderText();
    raceInput.focus();
    updateTracks();
  }

  function updateTracks() {
    const tracks = document.getElementById('tracks');
    if (!tracks) return;

    const entries = Object.entries(opponents);
    if (!entries.length) {
      tracks.innerHTML = `<div class="small">Ожидаем соперников…</div>`;
      return;
    }

    tracks.innerHTML = entries.map(([id, o]) => {
      const pct = target.length ? Math.floor(((o.pos || 0) / target.length) * 100) : 0;
      return `
        <div style="margin:8px 0;">
          <div class="small">${id} ${o.finished ? '🏁' : ''}</div>
          <div class="progress"><span style="width:${pct}%"></span></div>
          <div class="small">WPM ${o.wpm || 0} • Acc ${o.acc || 0}%</div>
        </div>
      `;
    }).join('');
  }

  window.RacePage = function RacePage() {
    const el = document.createElement('div');

    // по умолчанию — WS на том же домене/порту
    const defaultWs = Utils.wsUrlAuto();
    const serverUrl = localStorage.getItem('ws_url') || defaultWs;

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h2 style="margin-top:0;">Создать комнату</h2>
          <label class="label">Ник</label>
          <input id="nickCreate" class="input" placeholder="Ваш ник" />
          <label class="label">Текст (опционально)</label>
          <textarea id="textCreate" class="textarea" rows="3" placeholder="Оставьте пустым — сервер даст свой"></textarea>
          <button id="createBtn" class="btn" style="margin-top:8px;">Создать</button>
        </div>

        <div class="card">
          <h2 style="margin-top:0;">Присоединиться</h2>
          <label class="label">Ник</label>
          <input id="nickJoin" class="input" placeholder="Ваш ник" />
          <label class="label">Код комнаты</label>
          <input id="roomJoin" class="input" placeholder="Напр. ABC123" />
          <button id="joinBtn" class="btn" style="margin-top:8px;">Войти</button>
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
        <div class="row" style="align-items:center;">
          <div class="col">
            <div class="label">WebSocket сервер</div>
            <div class="badge" id="wsBadge">${serverUrl}</div>
          </div>
          <div class="col" style="text-align:right;">
            <button id="connectBtn" class="btn secondary">Подключиться</button>
          </div>
        </div>
        <div class="small" style="margin-top:8px;">
          Подсказка: сервер по умолчанию совпадает с адресом сайта.
        </div>
      </div>

      <div id="lobby" class="card" style="margin-top:16px; display:none;">
        <div class="row" style="align-items:center;">
          <div class="col"><h3 style="margin:0;">Комната <span id="roomCode"></span></h3></div>
          <div class="col" style="text-align:right;">
            <label class="label" style="display:inline-block;margin-right:8px;">Я готов</label>
            <input id="ready" type="checkbox" />
          </div>
        </div>

        <div class="grid-2" style="margin-top:12px;">
          <div>
            <div class="label">Участники</div>
            <table class="table">
              <thead><tr><th>Ник</th><th>Статус</th></tr></thead>
              <tbody id="lobby_users"></tbody>
            </table>
          </div>
          <div>
            <div class="label">Текст</div>
            <div id="race_text" class="text-target small"></div>
          </div>
        </div>

        <div id="race_stage" style="margin-top:12px;"></div>
      </div>`;

    el.querySelector('#connectBtn').onclick = () => {
      wsConnect(serverUrl);
      alert('Подключаемся к серверу гонки…');
    };

    el.querySelector('#createBtn').onclick = () => {
      const nick = el.querySelector('#nickCreate').value.trim() || 'Host';
      const customText = el.querySelector('#textCreate').value.trim();

      roomId = Math.random().toString(36).slice(2, 8).toUpperCase();
      opponents = {};

      send({ type: 'create', roomId, nick, text: customText || undefined });

      const lobby = document.getElementById('lobby');
      lobby.style.display = 'block';
      document.getElementById('roomCode').textContent = roomId;
    };

    el.querySelector('#joinBtn').onclick = () => {
      const nick = el.querySelector('#nickJoin').value.trim() || 'Player';
      const code = el.querySelector('#roomJoin').value.trim();
      if (!code) return alert('Введите код комнаты');

      roomId = code;
      opponents = {};

      send({ type: 'join', roomId, nick });

      const lobby = document.getElementById('lobby');
      lobby.style.display = 'block';
      document.getElementById('roomCode').textContent = roomId;
    };

    el.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'ready') {
        send({ type: 'ready', ready: e.target.checked });
      }
    });

    return el;
  };
})();