# 🎄 Новогодняя раскраска (React + Vite)

Веб-приложение для раскрашивания новогодних SVG-картинок.

## Возможности

- **Главный экран** — выбор картинки (4 встроенные + все загруженные).
- **Экран раскраски** — палитра из 24 цветов + свой цвет, заливка области кликом, ластик,
  отмена (кнопка или `Ctrl+Z`), очистка.
- **Снежинки** — вырезание бумажной снежинки на сложенном клине (ножницы, по точкам,
  готовые фигуры, правка), 4/5/6/8 лучей, случайная снежинка, печать шаблона на A4.
- **Сохранение с подписью** — работа сохраняется в общую галерею на сервере.
- **Общая галерея** — работы всех посетителей (вкладки «Раскраски» и «Снежинки»), новые
  появляются без перезагрузки; просмотр на весь экран, листание (← →), скачивание в PNG.
  Свою работу автор может удалить сам (из того же браузера, где сохранял), чужие — нет.
  Администратор может удалить любую работу или очистить всю галерею.
- **Страница «Загрузка»** (для администратора) — загрузка SVG-картинок и mp3 для плеера,
  их видят все посетители. В меню её нет — она открывается только по ссылке
  `/snowflakes/zagruzka-kartinok-ded-moroz` (адрес задан в `UPLOAD_PATH` в `src/lib/router.js`)
  и просит ключ администратора.
- **Плеер** — всегда виден внизу экрана, музыка не прерывается при переходах между экранами.
  Встроенный трек «Jingle Bells» синтезируется в браузере (Web Audio API), файлы не нужны.
- Падающий снег, адаптивная вёрстка для телефона.

## Запуск на сервере

```bash
npm install
npm start         # собрать сайт и запустить сервер → http://localhost:3000/snowflakes
```

Нужен Node.js 22+. Сервер (`server/server.js`) без зависимостей: раздаёт сайт из `dist/snowflakes/`
и хранит общие данные. Настройки — переменные окружения:

| Переменная  | По умолчанию | Что это |
|-------------|--------------|---------|
| `PORT`      | `3000`       | порт |
| `DATA_DIR`  | `./data`     | папка с работами, картинками и музыкой |
| `ADMIN_KEY` | —            | другой ключ администратора; если не задан, действует постоянный ключ |
| `CORS_ORIGIN` | —          | сайты с другого адреса (GitHub Pages), которым открыт API, через запятую |
| `TRUST_PROXY` | —          | `1` за nginx/Caddy: IP посетителя для ограничения частоты — из `X-Forwarded-For` |

**Данные** лежат в `data/` обычными файлами (`gallery/`, `pages/`, `tracks/`) — для резервной
копии достаточно скопировать эту папку. В git она не попадает.

**Администратор**: откройте `/snowflakes/zagruzka-kartinok-ded-moroz`, введите ключ — после этого в этом
браузере можно загружать картинки и музыку и удалять любые работы в галерее (кнопка 🗑),
а на этой же странице — очистить всю галерею разом.
Ключ постоянный и одинаковый на любом сервере. В коде хранится только его отпечаток SHA-256
(`DEFAULT_ADMIN_KEY_SHA256` в `server/server.js`), сам ключ в репозитории не лежит.
Сменить ключ: `printf %s 'новый-ключ' | shasum -a 256` и вставить результат в эту константу.

## Сайт на GitHub Pages + свой сервер

Главная страница открывается по `/snowflakes`, остальные страницы — по `/snowflakes/…`.
Для релиза на GitHub Pages подключите собственный домен к проекту. Стандартный адрес
`dezzorden.github.io/ng2027/` содержит префикс репозитория и не подходит для этого пути.
`npm run build` создаёт `dist/snowflakes/index.html` и `dist/snowflakes/assets/`.
На статическом хостинге публикуйте содержимое всей папки `dist/` в корень сайта и
направляйте запросы к страницам `/snowflakes/…` на `/snowflakes/index.html`.
Файлы из `/snowflakes/assets/…` хостинг должен отдавать напрямую.
Публикуйте HTML и файлы сборки вместе. GitHub Pages использует `404.html` для прямых ссылок.
При раздаче через Node.js (`npm start`) прямые ссылки возвращают HTTP 200.
Общие данные — галерею, загруженные картинки и треки — хранит `server/server.js` на сервере
2.56.120.241. API доступен по `https://yourherostickers.ru/ng/` через уже работающий там nginx
и его сертификат Let's Encrypt.

```
браузер → GitHub Pages (сайт)
        → https://yourherostickers.ru/ng/api/… → nginx → 127.0.0.1:3000 (служба ng) → /var/lib/ng
```

### Сервер (как сейчас настроено)

- Node.js 22 (`apt install nodejs`); сборка на сервере не нужна — у `server/server.js` нет зависимостей.
- Код: `/opt/ng` — клон ветки `server`. Данные: `/var/lib/ng` (владелец — системный пользователь `ng`).
- Служба `/etc/systemd/system/ng.service`:

```ini
[Unit]
Description=Новогодняя раскраска — API (GitHub Pages)
After=network.target

[Service]
User=ng
Group=ng
WorkingDirectory=/opt/ng
ExecStart=/usr/bin/node server/server.js
Environment=PORT=3000
Environment=DATA_DIR=/var/lib/ng
Environment=CORS_ORIGIN=https://dezzorden.github.io
Environment=TRUST_PROXY=1
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/ng
PrivateTmp=true
# только nginx на этой же машине: снаружи порт 3000 недоступен
IPAddressAllow=localhost
IPAddressDeny=any

[Install]
WantedBy=multi-user.target
```

`CORS_ORIGIN` — адрес сайта на Pages **без пути** (не `.../ng2027/`), можно несколько через запятую.

- nginx: существующие настройки не менялись, кроме одной строки
  `include /etc/nginx/snippets/ng.conf;` в блоке `server_name yourherostickers.ru` (443),
  перед `location /` в `/etc/nginx/sites-available/hive-proxy`.
  Файл `/etc/nginx/snippets/ng.conf`:

```nginx
location ^~ /ng/ {
    proxy_pass http://127.0.0.1:3000/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 32m;   # треки до 30 МБ
    proxy_read_timeout 60s;
}
```

Чтобы отключить API, уберите строку `include` и выполните `nginx -t && systemctl reload nginx`.

### GitHub

- Settings → Pages → Source: **GitHub Actions**.
- Settings → Secrets and variables → Actions → **Variables**: `API_URL` = `https://yourherostickers.ru/ng`.
  Адрес встраивается в сайт при сборке — после смены переменной запустите
  Actions → Deploy to GitHub Pages → **Run workflow**.

### Обновления и проверка

- Сайт: влить `server` в `main` и запушить — сборка запустится сама. GitHub Pages кэширует
  страницу до 10 минут: после выкладки обновляйте без кэша (Cmd/Ctrl + Shift + R).
- Сервер (если менялся `server/server.js`):
  ```bash
  ssh root@2.56.120.241 'cd /opt/ng && git pull && systemctl restart ng'
  ```
- Проверить, что API жив: `curl https://yourherostickers.ru/ng/api/gallery` — список работ.
- Журнал: `ssh root@2.56.120.241 'journalctl -u ng -n 50 --no-pager'`.
- Резервная копия данных:
  ```bash
  scp -r root@2.56.120.241:/var/lib/ng ~/ng-backup-$(date +%F)
  ```

## Публикация на IIS

В IIS Manager проверьте **Physical Path** для `/snowflakes`. Если это виртуальный каталог
или приложение, его физическая папка должна содержать `index.html`, `assets/` и `music/`
из `dist/snowflakes/`. Если `/snowflakes` — обычный каталог внутри сайта, скопируйте
папку `dist/snowflakes` в физический корень сайта целиком. Сверьте имена файлов JS и CSS
из HTML на сервере с файлами в его каталоге `assets/`.

Когда фронтенд раздаёт IIS, а API работает на другом адресе, задайте `VITE_API_URL`
перед сборкой и добавьте домен фронтенда в `CORS_ORIGIN` на сервере API. Если IIS проксирует
всё приложение в Node.js, передавайте путь `/snowflakes/…` вместе с префиксом.

При статической раздаче для прямых ссылок добавьте это правило в
`system.webServer/rewrite/rules` существующего **корневого** `web.config` сайта,
перед общим правилом приложения. Для правила нужен установленный модуль IIS URL Rewrite.

```xml
<rule name="Snowflakes pages" stopProcessing="true">
  <match url="^snowflakes(?:/?|/(?:color/[^/]+|gallery(?:/(?:[^/]+|coloring/[^/]+/edit))?|snowflake(?:/[^/]+)?|fair|snowfall|zagruzka-kartinok-ded-moroz)/?)$" />
  <conditions>
    <add input="{REQUEST_METHOD}" pattern="^(GET|HEAD)$" />
  </conditions>
  <action type="Rewrite" url="snowflakes/index.html" />
</rule>
```

Если файл присутствует, но IIS возвращает 404, проверьте `sc-status`, `sc-substatus`
и `sc-win32-status` для запроса к `/snowflakes/assets/…` в журнале IIS.
`404.0` требует проверки пути к файлу и правил маршрутизации, `404.3` — MIME-типов,
`404.4` — обработчика статических файлов.

## Разработка

```bash
npm run server    # API и данные → http://localhost:3000 (в одном терминале)
npm run dev       # сайт с горячей перезагрузкой → http://localhost:5173/snowflakes (в другом)
```

В режиме разработки Vite пересылает запросы `/snowflakes/api` на сервер (порт можно сменить через `API_PORT`).

## Структура

```
src/
  App.jsx                 — роутинг (hash-роутер, без зависимостей) и общий каркас
  pages/
    HomePage.jsx          — выбор картинки
    ColorPage.jsx         — раскраска + диалог сохранения
    GalleryPage.jsx       — галерея и полноэкранный просмотр
    UploadPage.jsx        — загрузка SVG и музыки
  components/             — Header, MusicPlayer, Snow, Modal, Toasts
  lib/
    svg.js                — подготовка/очистка SVG, поиск области по клику, экспорт в PNG
    db.js                 — запросы к серверу (pages / gallery / tracks), ключ администратора
    snowflake.js          — геометрия снежинки, отпавшие кусочки, случайная снежинка
    snowflakePrint.js     — печать шаблона снежинки
    jingleSynth.js        — синтезатор встроенной мелодии
    router.js
  samples/index.js        — встроенные картинки
  config/music.js         — список mp3 из папки public/music
```

## Требования к SVG

Заливка работает по **отдельным замкнутым фигурам**: `path`, `rect`, `circle`, `ellipse`, `polygon`.

- Лучший вариант — белая заливка и тёмный контур: `fill="#fff" stroke="#222"`.
- Фигуры с `fill="none"` (контурные рисунки) тоже кликабельны.
- Если картинка нарисована одним сплошным контуром, она будет закрашиваться целиком —
  такие файлы нужно предварительно разбить на области (например, в Inkscape: Path → Break Apart).
- Чтобы фигура не закрашивалась (усы, тонкие линии), добавьте `data-locked="true"` или класс `no-fill`.
- При загрузке из SVG удаляются скрипты и обработчики событий.

## Своя музыка

Вариант 1 — в приложении: страница загрузки (`/snowflakes/zagruzka-kartinok-ded-moroz`) → «Добавить аудиофайлы» (хранится на сервере, играет у всех).

Вариант 2 — в проекте: положите файл в `public/music/` и добавьте его в `src/config/music.js`:

```js
const MUSIC = [{ id: 'ny', title: 'Новогодняя песня', src: 'music/new-year.mp3' }];
```

Учтите авторские права: для публичного сайта берите музыку со свободной лицензией.

## Где хранятся данные

Всё хранится локально в браузере пользователя (IndexedDB), сервер не нужен.
Если нужна общая галерея для всех пользователей, замените функции в `src/lib/db.js`
на запросы к своему API — интерфейс (`all / get / put / remove`) останется тем же.
# ng2027
