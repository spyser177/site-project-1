# TECHNICAL_SPEC.md — техническое задание и фактическая архитектура feminform.com

> Секреты в файле заменены: `<NL_ORIGIN_IP>` (голландский origin), `<ADMIN_PATH>` (скрытый путь админки), `<SECRET>`. Реальные значения хранит владелец.
> Метки: **[подтверждено]** - отчёт opencode/скрин; **[со слов ИИ]** - сказал DeepSeek, отчёта нет; **[не проверено]**.

## 1. Стек

| Слой | Технология |
|---|---|
| Фронтенд | Next.js **15.4.x** (App Router). Не обновлять до 15.5: конфликт с Payload 3 **[со слов ИИ]** |
| CMS | Payload CMS **3.x** (Postgres adapter), встроена в тот же проект |
| БД | PostgreSQL 16 (Docker), БД `feminform_db`, пользователь `feminform`, контейнер `feminformcom-db-1` |
| Стили | Tailwind CSS (кастомная палитра, без стандартных цветов) |
| Контейнеры | Docker, multi-stage build. Контейнеры приложения `feminform-app-3001` / `feminform-app-3002` (blue-green) |
| Изображения | Payload Media + `sharp`, WebP, адаптивный `srcset`, отдельные мобильные размеры |
| Шрифты | локально (`next/font/local`), без Google Fonts; preload только `lora-cyrillic-600.woff2` |
| Анимации | не используются (в мануале автора были, владелец отказался); если нужны - только `transform` и `opacity` |
| Веб-сервер | Nginx (reverse proxy) + Apache2 backend под HestiaCP на голландском VPS |
| SSL | Let's Encrypt (Certbot) на российском VPS (фасад) |
| Git | GitHub `spyser177/site-project-1`, ветка `main` |

## 2. Инфраструктура

```
Пользователь (РФ, без VPN)
        │ HTTPS
        ▼
Российский VPS (AdminVPS, 168.113.170.100, Ubuntu 24.04)
  Nginx + Certbot, Rate Limiting, фильтр User-Agent, кэш статики
        │ proxy_pass (HTTP/HTTPS)
        ▼
Голландский VPS = origin (<NL_ORIGIN_IP>, Ubuntu, HestiaCP + Docker)
  фаервол Hestia: 80/443 открыты ТОЛЬКО для 168.113.170.100
  Nginx upstream -> контейнер feminform-app-3001|3002 -> Payload/Next + PostgreSQL
  /var/www/feminform.com  (проект на сервере)

DNS: зона у Gcore (NS ns1.gcorelabs.net, ns2.gcdn.services),
     A-записи @ и www -> 168.113.170.100
Gcore CDN: ПРИОСТАНОВЛЕН (Suspend), не удалён; CDN Integration отвязана от DNS.
Бэкапы: pg_dump -> gzip -> rclone -> Backblaze B2 (bucket feminform-backups/db-backups/)
```

### Зачем такая схема
ТСПУ (DPI на границе РФ) рвёт HTTPS к зарубежным CDN и серверам при передаче файлов больше примерно 25 КБ: у пользователей в РФ без VPN не грузились JS/CSS. Российский VPS-«фасад» терминирует TLS внутри РФ, а трафик между серверами идёт вне пользовательского канала. Российский IP считается **расходником**: при блокировке покупается новый VPS и меняется A-запись (около 15 минут).

### Доступы
- SSH на оба сервера по ключу (имя ключа `adminvps-pro`). Пароли отключать / порт менять - предложено, факт выполнения **[не проверено]**.
- **MCP-сервер `vps` (`ssh-vps-mcp`) у opencode настроен только на голландский VPS.** Для российского VPS - ручной SSH или скрипт, который запускает владелец.
- Конфиг MCP: `opencode.jsonc` (папка opencode пользователя Windows) с блоком `mcpServers -> vps -> command: ssh-vps-mcp, args: --host <NL_ORIGIN_IP> --user root --key <path>`.

## 3. Локальная среда владельца (Windows)

- Папка проекта: `D:\site-project\site-project-1` (для следующих сайтов: `site-project-2`, `-3`...).
- В корне проекта: `CLAUDE.md`, `Design System Template.md`, `Engineering Guide.md`, `PLAYBOOK.md`, `deploy_nginx_protection.sh`, `content/` (тексты FAQ-страниц), `docs/hestia-templates/`.
- Терминал: **CMD** (PowerShell и Windows Terminal сбоили). версия, которую назвал владелец при проверке, 18.14.2 (скорее всего Node.js; уточнить командой `node -v`).
- OpenRouter: ключ в переменной окружения / настройках провайдера OpenCode; провайдер Anthropic через OpenRouter, **модель Claude Sonnet 5** (не Opus). Баланс пополняется вручную (бывали сбои платёжного сервиса).
- Docker Desktop на ПК **не используется** (проблемы с виртуализацией в BIOS).

## 4. «Мозг проекта» для Claude Code

Три файла в корне проекта (создаются при старте нового сайта):

**CLAUDE.md**
- Цель проекта (сайт-лендинг на тему «Медикаментозное прерывание беременности: Мифепристон и Мизопростол»).
- Страницы, технологии (Next.js, Tailwind, VPS Ubuntu).
- Правила: дизайн по Design System Template.md, код по Engineering Guide.md, чистый код с комментариями на русском.

**Design System Template.md**
- Основной цвет `#2C3E50`, акцент `#E74C3C`, фон `#F8F9FA`, текст `#333333`.
- Шрифты локально. Кнопки: скругление 8px, мягкие тени.
- Анимации: только `transform`, `opacity`; без `transition-all`.
- Мобильная версия: **нижний таб-бар** вместо бургера, одна колонка.

**Engineering Guide.md**
- App Router, компонентный подход, Tailwind.
- Производительность: WebP, lazy loading, hero до 200 КБ.
- Безопасность (упрощённо): SSL Let's Encrypt, скрытый URL админки, пароль 12+ символов, блокировка после 5 неудачных входов.
- Код-стайл: без дублирования, комментарии на русском.

> Актуальные тексты файлов лежат в репозитории; здесь пересказаны по переписке.

## 5. Структура проекта (Next.js + Payload)

```
/var/www/feminform.com  (= D:\site-project\site-project-1 локально)
├── src/
│   ├── app/
│   │   ├── (site)/                публичные страницы (layout.tsx, page.tsx, stati/[slug], o-nas, kontakty,
│   │   │                          calculators, kalculator-beremennosti, test-na-beremennost,
│   │   │                          medikamentoznyj-abort/(sroki|posle|preparaty|bez-recepta|protivopokazaniya))
│   │   ├── (payload)/             админка и API Payload (путь админки скрыт: /cms-<hash>/admin)
│   │   └── sitemap.ts             динамический sitemap
│   ├── components/                Header.tsx, Footer.tsx, MobileTabBar.tsx, формы/кнопки/аккордеоны
│   ├── lib/fonts.ts               4 группы шрифтов, preload отключён, отдельный localFont для lora-cyrillic-600
│   └── payload/
│       ├── collections/           Articles, Pages, Media, Users
│       └── globals/               SiteSettings, HomePage, HeaderSettings, FooterSettings
├── content/                       md-тексты FAQ (hub, sroki, posle, preparaty, bez-recepta, protivopokazaniya)
├── scripts/zero-downtime-deploy.sh
├── next.config.ts                 редиректы (/glavnaya -> /, старые slug статей -> актуальные)
├── PLAYBOOK.md, deploy_nginx_protection.sh, docs/hestia-templates/feminform-proxy.{tpl,stpl}
└── .env                           (секреты, в git не коммитится)
```

**Добавлено 15.12.2026:**

| Файл | Назначение |
|---|---|
| src/lib/seo.ts | withSocial: OG/Twitter-метаданные |
| src/lib/jsonld.tsx | хелперы JSON-LD |
| src/app/robots.ts | динамический robots.txt |
| src/lib/config.ts | siteConfig: контакты, email |

### Основные таблицы БД
`articles`, `pages`, `media`, `users`, `home_page`, `home_page_advantages`, `home_page_faq`, `home_page_reviews`, `header_settings`, `footer_settings`, `site_settings`. Редактирование прямым SQL допустимо (так делали для отзывов/CTA/тире), но **только после `pg_dump`**.

### Переменные окружения (только имена; точные имена сверить с `.env.example`/`.env`)
`DATABASE_URL` (без кавычек), `PAYLOAD_SECRET` / `JWT_SECRET`, `NEXT_PUBLIC_SITE_URL` (без кавычек), `NEXT_PUBLIC_SITE_PHONE`, `ADMIN_*` (старые от первой админки), `ADMIN_PANEL_UUID` (старая схема). `.env` не коммитить; `.gitignore` почищен.


---

## 5a. Динамический маршрут и Mermaid (обновление от 08.12.2026)

**Динамический маршрут для Справочника:**
- Путь: `src/app/(site)/medikamentoznyj-abort/[slug]/page.tsx`
- Читает записи из коллекции Payload `pages` по slug.
- Slug в БД хранится с префиксом: `medikamentoznyj-abort/<slug>` (например, `medikamentoznyj-abort/preparaty`).
- Благодаря слэшу не пересекается с корневым маршрутом `/[slug]`.

**Рендер Mermaid:**
- Компонент: `src/components/MermaidEnhancer.tsx`
- Подключен в `src/components/RichText.tsx`.
- Загружает `mermaid` через динамический `import()` внутри `useEffect` (не ломает SSR).
- Блоки `code.language-mermaid` заменяются на SVG, при ошибке остается исходный код.
- Пакет `react-mermaid2` не используется (плохая поддержка React 19).

**Таблицы:**
- Payload уже оборачивает таблицы в `.lexical-table-container`.
- Стили добавлены в `globals.css` (переопределение через `!important`).
- Добавлена горизонтальная прокрутка на мобильных.

**Флаг PAYLOAD_NO_PUSH=1:**
- Используется во всех скриптах импорта (`import-*.ts`), чтобы Payload не пытался синхронизировать схему БД (делать `push`) и не вызывал `DATA LOSS WARNING`.
- Пример запуска:
  ```bash
  docker run --rm --network feminformcom_default -v /var/www/feminform.com:/app -w /app --env-file .env -e PAYLOAD_NO_PUSH=1 node:20-alpine sh -c "npx tsx scripts/import-preparaty.ts"

## 6. Деплой (blue-green, zero-downtime)

`bash scripts/zero-downtime-deploy.sh` на голландском VPS в `/var/www/feminform.com`:
1. Сборка нового Docker-образа.
2. Запуск нового контейнера на свободном порту (3001 или 3002).
3. Healthcheck (ожидание 200).
4. Копирование статики в `static-cache/<buildId>/chunks/...` (важно: путь с buildId).
5. Переключение Nginx upstream на новый порт.
6. Остановка и удаление старого контейнера.
7. Чистка старой статики (старше 24 ч).

Типичный цикл: промт в opencode -> правка кода -> `git commit/push` -> на VPS `git pull` (или `git reset --hard origin/main`) -> деплой-скрипт -> проверка `curl -sI https://feminform.com/ -A "Mozilla/5.0"`.

**Нюансы деплоя:**
- Если opencode только закоммитил, деплой не запускается сам - нужен отдельный запуск (в нескольких отчётах прямо так).
- Простая перезагрузка контейнера нужна, чтобы сбросить кэш Next.js после прямых SQL-правок.
- Проблема кэша `.next` («повреждённый кэш») в dev-режиме лечится очисткой `.next`.

## 7. Nginx и HestiaCP

### Российский VPS (фасад)
- Nginx, Certbot (Let's Encrypt, автопродление).
- `proxy_pass` на голландский origin, `proxy_set_header Host / X-Real-IP / X-Forwarded-For`.
- `limit_req_zone ... rate=10r/s` (burst 20 в промте / 50 в паспорте: **[уточнить]** в конфиге), отдельная зона `api` 2r/s для `/api` и админки.
- Мягкий фильтр User-Agent: `curl|wget|python|go-http` получают **403** (боты Googlebot/YandexBot/Bingbot разрешены). Поэтому curl без `-A "Mozilla/5.0"` на проде всегда даёт 403 - это норма.
- `server_tokens off`.
- **ASN-блокировки нет** (сознательное решение).
- Скрипт установки защиты: `deploy_nginx_protection.sh` (хранится в репозитории).

### Голландский VPS (origin, HestiaCP)
- Фаервол: 80/443 только с `168.113.170.100`, всё остальное DROP.
- Связка Apache2 (backend) + Nginx (reverse proxy). Hestia при пересборке домена **перезаписывала правки в `/home/sites1/conf/web/feminform.com/nginx.conf`** -> 502. Решено кастомным шаблоном **`feminform-proxy`** (`.tpl` и `.stpl`, каталог `/usr/local/hestia/data/templates/web/nginx/`), назначен через `v-change-web-domain-proxy-tpl`. Автообновление Hestia отключено (`v-delete-cron-hestia-autoupdate`). Копии шаблонов лежат в `docs/hestia-templates/`.
- `unattended-upgrades` ОС оставлены включёнными.
- Администрирование Hestia ломать нельзя: все правки Nginx - только через шаблон.

## 8. Бэкапы

- Скрипт `/root/backup-db.sh` на голландском VPS: `docker exec feminformcom-db-1 pg_dump -U feminform feminform_db | gzip` -> `rclone copy` в `b2:feminform-backups/db-backups/`.
- Cron: `0 3 * * * /root/backup-db.sh >> /var/log/backup-db.log 2>&1` (03:00 UTC).
- Хранение: удаление файлов старше 14 дней.
- Первый тест: `feminform-db-2026-10-21_14-06.sql.gz` (66 КБ) загружен **[подтверждено]**.
- Ручные дампы перед правками: `/root/backup-before-reviews.sql`, `/root/backup-before-final-dash.sql` (около 417 КБ), `/root/backup-before-humanize.sql`.
- **Восстановление из дампа ни разу не тестировалось** - открытая задача.
- Медиа-файлы (загруженные фото) в B2 **не бэкапятся** (только БД) **[не проверено / уточнить]**.

## 9. Функциональные требования (сводка)

| Область | Требование |
|---|---|
| Админка | Редактирование 100% сайта: страницы, статьи (H1-H3, SEO-теги, slug), фото + alt, главная (Hero, преимущества, FAQ, отзывы, CTA), шапка, подвал, контакты, реквизиты; создание новых страниц |
| Контакты | Телефон кликабельный (`tel:`), иконки Telegram (`@username`), WhatsApp (`wa.me/<номер>`), Email (`mailto:`, адрес текстом не показывать). Иконки в шапке, подвале и на странице Контактов, настраиваются в админке |
| Формы | Контактная форма **отключена**. Под блоком контактов - фраза о согласии на обработку персональных данных |
| Мобильная версия | Нижняя панель-таб (Главная, Статьи, Инфо, Калькуляторы и т.д.), одна колонка, подписи 9px |
| Производительность | PageSpeed mobile 100/100 (цель), LCP до 2.5 с, WebP, ленивая загрузка, один preload шрифта |
| Безопасность | HTTPS везде, скрытый путь админки, Rate Limiting на API/админку, security-заголовки Nginx (X-Frame-Options, X-Content-Type-Options, HSTS), блок curl-ботов |
| Кэш | `Cache-Control: no-store` для HTML, чтобы правки из CMS были мгновенны; страницы с динамикой (телефон, цены) - `export const dynamic = "force-dynamic"` |
| Аналитика | Яндекс.Метрика (счётчик в layout), мета `yandex-verification` в `layout.tsx` (локальный патч на VPS - при merge не потерять) |
| SEO-разметка | JSON-LD `MedicalWebPage` на страницах Справочника; `Article` для статей **[не проверено]** |

## 10. Известные ловушки (из опыта)

1. **`NEXT_PUBLIC_*` вшивается в JS при сборке.** Сменили телефон в CMS/.env - нужен новый деплой, иначе на клиентских страницах (Калькулятор) будет старый номер.
2. **Не включать `preload: true` для всех шрифтов** - LCP падает (17 preload -> LCP 5.0 с).
3. **Правки Nginx на origin только через шаблон Hestia**, иначе при пересборке домена они пропадут (502).
4. **Не оставлять кавычки в `.env`** у `DATABASE_URL` и `NEXT_PUBLIC_SITE_URL`.
5. **Миграции Payload** - через Local API или прямой SQL; тяжёлые миграции через MCP могут зависать по таймауту.
6. **MCP VPS иногда «подвисает»** - перезапустить OpenCode (закрыть `npx opencode-ai web`, снова запустить, новую сессию).
7. **При смене slug статьи** в админке сразу добавлять редирект в `next.config.ts`, иначе 404 в Вебмастере.
8. **Ограниченная ширина `MobileTabBar`:** длинные подписи слипаются; нужны короткие слова.
9. **curl без User-Agent -> 403** (это защита, а не поломка).
10. **Gcore** хранит DNS-зону: не удалять аккаунт. Для возврата CDN - включить ресурс и вернуть A-записи.
11. **Кэш браузера:** после смены номера и т.п. в Chrome помогало открытие новой вкладки/инкогнито; жёсткая перезагрузка (Ctrl+F5) не всегда.
12. **Docker Desktop на ПК не ставить без включённой виртуализации** (синий экран).

## 11. Полезные команды (по переписке)

```
# подключение / проверка
ssh -p <PORT> root@<NL_ORIGIN_IP>
cd /var/www/feminform.com && git status
bash scripts/zero-downtime-deploy.sh

# проверка прод-страницы
curl -s https://feminform.com/ -A "Mozilla/5.0" | grep -o "…"

# бэкап БД вручную
docker exec feminformcom-db-1 pg_dump -U feminform feminform_db > /root/backup-before-<что>.sql

# Hestia
v-change-web-domain-proxy-tpl sites1 feminform.com feminform-proxy
v-rebuild-web-domain sites1 feminform.com
```

## 12. Что не реализовано (по плану, но не сделано)

- Мониторинг доступности (UptimeRobot + Telegram).
- Капча / «проверка, что вы человек» (обсуждали Yandex SmartCaptcha, отклонили как ухудшающую UX/SEO).
- AmneziaWG / VPN-каскад между серверами (запасной вариант, если reverse proxy перестанет работать).
- Проверка IP российского VPS в Censys/Shodan раз в месяц.
- Второй российский VPS «про запас».
- Telegram-уведомления о заявках (формы нет, не нужны).

---


---

## 5b. SEO-аудит 15.12.2026

- **Каноническая форма URL:** без слеша (canonical, og:url, sitemap, внутренние ссылки); петля редиректов устранена. Коммит `4efbd46`.
- **Sitemap:** 31 URL (13 статических, 8 из БД, 10 статей), собирается из всех маршрутов с дедупликацией; lastmod из БД. Включены файловые подстраницы /medikamentoznyj-abort/*.
- **Контакты:** единый источник `siteConfig` (src/lib/config.ts) + `.env`; плейсхолдеры убраны. Email: mifepriston77@gmail.com (SMTP_USER не менялся).
- **OG/Twitter:** хелпер `withSocial` (src/lib/seo.ts), уникальные теги на каждой странице.
- **Title:** бренд добавляет только template; на главной бренда в title нет (осознанно).
- **JSON-LD:** хелперы в src/lib/jsonld.tsx: BreadcrumbList, WebApplication, CollectionPage. FAQPage не добавляется без видимого FAQ. На /calculators title и JSON-LD синхронизированы с H1. Валидация не проверена.
- **Alt:** нейтральные описания; добавлен alt для картинок страниц.
- **robots.txt:** динамический (src/app/robots.ts); скрытый путь админки убран.
- **Мелочи:** убран пустой якорь # на /kontakty; H1 на /calculators уточнён.
