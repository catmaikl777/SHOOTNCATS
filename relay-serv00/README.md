# Relay для SHOOT'N'CATS на Serv00

Резервный WebSocket-релей игровых комнат для бесплатного хостинга
[serv00.com](https://serv00.com/) (Node.js через Phusion Passenger).
Включается только если прямой P2P-канал между игроками не открылся;
если Serv00 недоступен или даёт ошибку — клиент автоматически переходит
на Layero-релей (`../relay-layero/`, `wss://shootncats-relay.layero.app/ws`).

## Что нужно

- Аккаунт Serv00 и добавленный сайт типа **Node.js** на домене/поддомене
  (например, `логин.serv00.net`) — раздел **WWW → Add website** в панели.
- Домен должен открываться по **HTTPS** (сертификат Let's Encrypt в панели
  Serv00), иначе браузер не даст открыть `wss://`.

## Выкладка (SSH)

1. Подключиться: `ssh ЛОГИН@sXX.serv00.com -p 2222` (адрес и порт — в панели).
2. При необходимости один раз настроить npm (по документации Serv00):
   ```
   mkdir -p ~/.npm-global
   npm config set prefix '~/.npm-global'
   echo 'export PATH=~/.npm-global/bin:~/bin:$PATH' >> ~/.bash_profile
   source ~/.bash_profile
   ```
3. Перейти в папку приложения и загрузить туда `app.js` и `package.json`
   (scp/sftp или через файловый менеджер панели):
   ```
   cd /usr/home/ЛОГИН/domains/ДОМЕН/public_nodejs
   rm -f public/index.html
   ```
4. Установить зависимости и перезапустить приложение:
   ```
   npm install
   devil www restart ДОМЕН
   ```
   Версия Node на Serv00 по умолчанию v22 (подходит); при необходимости
   переключить: `ln -fs /usr/local/bin/node20 ~/bin/node`.
5. Проверить: `curl https://ДОМЕН/health` должен вернуть
   `{"ok":true,"service":"shootncats-relay",...}`.

## Адрес в клиенте

В `js/relay-config.js` первым в списке `wsUrls` указать:
`wss://ДОМЕН/ws` — тогда он станет основным релеем, а Layero останется
резервом при ошибке/таймауте/обрыве.

## Особенности Serv00

- Приложение засыпает после 24 часов без запросов и автоматически
  поднимается при первом обращении (первое подключение может занять пару секунд).
- Логов приложения: `/usr/home/ЛОГИН/domains/ДОМЕН/logs/error.log`.
- Перезапуск после правок: `devil www restart ДОМЕН` или кнопка в панели.
- Протокол полностью совпадает с `relay-layero/server.mjs` (комнаты
  `/ws?room=...&id=...`, пересылка остальным, `__ping` → `__pong`).
