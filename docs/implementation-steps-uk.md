# Solar OS API: покрокова реалізація

Цей файл описує, як зібрати бекенд за контрактом із [backend-plan-uk.md](backend-plan-uk.md). Контракт той самий: шляхи `/api/v1/...`, назви полів, одиниці, правило балансу. Відрізняється лише рантайм.

> **Рішення щодо рантайму.** `backend-plan-uk.md` описує Next.js App Router. Репозиторій уже побудований на **Express 5 + Mongoose**, і цей план продовжує Express. Для фронтенду нічого не змінюється, бо Angular бачить тільки HTTP-контракт. Розділ «Середовище виконання» в `backend-plan-uk.md` варто оновити, щоб документ не суперечив коду.

Кожен крок закінчується пунктом **Перевірка**. Не переходь до наступного кроку, доки перевірка не пройде.

---

## Крок 0. Прибрати проєкт

1. Видалити дублікати, які зараз відстежуються в git:
   `package 2.json`, `package-lock 2.json`, `tsconfig 2.json`, `eslint.config 2.mjs`, `.gitignore 2`.
   ```bash
   git rm "package 2.json" "package-lock 2.json" "tsconfig 2.json" "eslint.config 2.mjs" ".gitignore 2"
   ```
2. Залишити один конфіг ESLint, `eslint.config.js`. `eslint.config.mjs` налаштований під TypeScript і посилається на `typescript-eslint`, якого немає в залежностях. Його видалити. `tsconfig.json` теж не потрібен, якщо проєкт лишається на JS.
3. `package.json`:
   - `"main": "src/server.js"`
   - скрипти:
     ```json
     "dev": "nodemon src/server.js",
     "start": "node src/server.js",
     "lint": "eslint .",
     "seed": "node src/db/seed.js",
     "test": "node --test"
     ```
   - видалити залежності `router` і `joi`: `Router` береться з `express`, а `Joi` з `celebrate`. Так версія Joi гарантовано збігатиметься з тією, яку використовує celebrate.
   - `cookie-parser` поки не потрібен, бо автентифікації немає. Його можна прибрати.
4. Додати потрібні бібліотеки:
   ```bash
   npm i luxon decimal.js
   ```
   ```bash
   npm i -D supertest mongodb-memory-server
   ```
   - `luxon`: межі годин, днів, тижнів і місяців у часовому поясі майданчика (IANA). Робити це вручну через `Date` дуже легко неправильно, особливо на переході на літній час.
   - `decimal.js`: гроші й тарифи. Двійкові числа з рухомою комою для грошей не використовують.
5. `.env.example`: зараз порожній. Заповнити:
   ```
   PORT=3030
   MONGODB_URI=mongodb://localhost:27017/solar_os
   CORS_ORIGIN=http://localhost:4200
   NODE_ENV=development
   ```
   У [connectToMongoDB.js](../src/db/connectToMongoDB.js) замінити `MONGO_URL` на `MONGODB_URI`, як у плані.

**Перевірка:** `npm run dev` запускається, `npm run lint` проходить без помилок.

---

## Крок 1. Структура папок

```
src/
  server.js              # тільки створення app + listen
  app.js                 # express app (його імпортують тести)
  config.js              # читання env в одному місці
  db/
    connectToMongoDB.js
    seed.js
  models/
    Site.js
    SiteSettings.js
    TariffWindowSchema.js
    PowerSample.js
    PhaseSample.js
    EnergyBucket.js
    Alert.js
  domain/                # чисті функції, без Express і Mongo
    balance.js
    ratios.js            # selfConsumption, gridDependency
    phases.js            # imbalance, overload
    battery.js           # runtime
    cost.js
    status.js            # stale / empty
  utils/
    time.js              # межі бакетів через luxon
    timeAndCurrencyValidation.js
    toJSON.js            # прибрати _id/__v
  validations/
    common.js            # siteId, from/to
    energyValidation.js
    costValidation.js
    alertsValidation.js
    settingsValidation.js
  middleware/
    logger.js
    errorHandler.js
    notFoundHandler.js
    loadSite.js          # 404 для невідомого siteId
  controllers/
    healthController.js
    liveController.js
    energyController.js
    phasesController.js
    batteryController.js
    solarController.js
    costController.js
    alertsController.js
    settingsController.js
  routes/
    index.js             # router /api/v1
    health.js
    sites.js
test/
  domain/*.test.js
  api/*.test.js
```

Правило: **`domain/` нічого не знає про HTTP і базу.** Функції приймають числа й об'єкти та повертають числа. Тоді формули легко покрити тестами, і їх можна звірити з фікстурою фронтенду.

`app.js` винеси окремо від `server.js`, щоб тести через `supertest` могли імпортувати app без `listen`.

---

## Крок 2. Каркас app і формат помилок

1. `config.js`: `PORT`, `MONGODB_URI`, `CORS_ORIGIN`. Якщо `MONGODB_URI` не задано, кидати помилку на старті.
2. `app.js`:
   ```js
   app.use(logger);
   app.use(cors({ origin: config.corsOrigin }));
   app.use(express.json());
   app.use('/api/v1', apiRouter);
   app.use(notFoundHandler);
   app.use(errors());        // або свій обробник celebrate, див. нижче
   app.use(errorHandler);
   ```
3. **Формат тіла помилки** за планом: `{ statusCode, error, message, details }`. Зараз `errorHandler` повертає тільки `{ message }`, а `notFoundHandler` тільки `{ message }`. Треба привести все до одного формату:
   - `HttpError` → `{ statusCode: err.status, error: err.name /* "Not Found" */, message: err.message, details: err.details ?? null }`
   - помилка celebrate (`isCelebrateError(err)`) → 400, а в `details` іде список полів з `err.details`. Зручніше написати це у своєму `errorHandler`, ніж брати стандартний `errors()`, бо `errors()` віддає власний формат з полем `validation`.
   - невалідний JSON у тілі (`err.type === 'entity.parse.failed'`) → 400
   - решта → 500
4. Для 422 (баланс) використовуй `createHttpError(422, 'Balance check failed', { details: { residualW } })`. `http-errors` копіює третій аргумент як властивості помилки.

**Перевірка:** `GET /api/v1/nope` → 404 у форматі `{ statusCode, error, message, details }`.

---

## Крок 3. Health

`GET /api/v1/health`:
```json
{ "status": "ok", "mongo": "ok" }
```
Пінг бази: `await mongoose.connection.db.admin().ping()`. Обгорни в try/catch: якщо ping падає, повертай `mongo: "error"` (можна зі статусом 503). Даних майданчика тут немає.

**Перевірка:** `curl localhost:3030/api/v1/health`.

---

## Крок 4. Моделі

Спільне для всіх моделей:
- `versionKey: false`;
- `toJSON` з `transform`, що прибирає `_id` (або перейменовує в `id` для alerts). Фронтенд не повинен бачити `_id`/`__v`.
- Шаблон `models.X || model(...)` потрібен лише в Next.js з hot reload. В Express достатньо `model(...)`. Залишити теж не страшно.

### 4.1 `Site` (вже є)
- Додати валідацію часового поясу:
  ```js
  validate: { validator: tz => DateTime.now().setZone(tz).isValid, message: 'Invalid IANA timezone' }
  ```

### 4.2 `SiteSettings` (вже є, виправлення в розділі «Помилки»)
- `siteId`: `{ type: String, ref: 'Site', required: true }`.
- `units.energy`: enum `['Wh', 'kWh']`.
- Дефолти: `theme: 'dark'`, `units.power: 'W'`, `units.energy: 'Wh'`, `refreshIntervalSec: 10` (min 1).
- Гроші й ціни: перевіряти рядок регулярним виразом `/^\d+(\.\d+)?$/`. Валюта: `/^[A-Z]{3}$/`.
- Перехресна перевірка в `SiteSettingsSchema.pre('validate')`:
  - `mode === 'dayNight'` → `day` і `night` обов'язкові, `day.startLocal !== night.startLocal`;
  - `mode === 'flat'` → `day` і `night` дорівнюють `null`;
  - `limits.voltageMinV < limits.voltageMaxV`.
- `timestamps: true`.

### 4.3 `PowerSample`
```
siteId: String, required, ref Site
ts: Date, required
consumptionW, solarW, generatorW: Number | null, min 0
gridW, batteryW: Number | null        // зі знаком
batterySoc: Number | null, 0..100
tempC: Number | null
health: Number | null, 0..100
status: enum ['ok','offline','error'], default 'ok'
source: String  // "seed"
```
Індекс: `{ siteId: 1, ts: -1 }`, `unique: true`.

### 4.4 `PhaseSample`
```
siteId, ts
phases: [{ phase: enum L1/L2/L3, voltage, current, activePower, powerFactor (0..1) }]  // _id: false
```
Валідація: фази не повторюються, кількість ≤ 3. Індекс: `{ siteId: 1, ts: -1 }`, unique.

### 4.5 `EnergyBucket`
```
siteId, grain: enum hour/day/week/month/year, start: Date
consumption, solar, gridImport, gridExport, batteryIn, batteryOut, generator: Number, min 0, default 0
```
Індекс: `{ siteId: 1, grain: 1, start: 1 }`, unique.

### 4.6 `Alert`
```
siteId
severity: info/warning/critical
type: high_consumption/phase_overload/voltage_anomaly/low_battery/inverter_offline/sensor_disconnected/grid_loss
message: String
deviceId: String | null, default null
raisedAt: Date, resolvedAt: Date | null
status: open/acknowledged/resolved
```
Індекси:
```js
AlertSchema.index({ siteId: 1, status: 1, raisedAt: -1 });
AlertSchema.index(
  { siteId: 1, type: 1 },
  { unique: true, partialFilterExpression: { status: 'open', deviceId: null } }
);
```
> Увага: `partialFilterExpression` у MongoDB не підтримує `{ deviceId: null }` (рівність з null), і індекс не створиться. Робочий варіант: **не зберігати поле `deviceId`, коли пристрою немає** (у схемі без default), а у фільтрі писати `{ status: 'open', deviceId: { $exists: false } }`. Потім у `toJSON` віддавати `deviceId: null`. Перевір це на своїй версії MongoDB під час кроку 5.

**Перевірка:** після `seed` (крок 5) в `mongosh` команда `db.alerts.getIndexes()` показує всі індекси.

---

## Крок 5. Seed `demo-site`

`src/db/seed.js` запускається командою `npm run seed`. Скрипт видаляє всі документи `siteId: 'demo-site'` і створює їх заново.

1. **Site:** `{ _id: 'demo-site', timezone: 'Europe/Kyiv' }`. Можна залишити `UTC`, але реальний пояс краще перевіряє логіку меж.
2. **Settings:** назва, `phaseCount: 3`, реальні ліміти (наприклад `gridImportW: 15000`, `voltageMinV: 207`, `voltageMaxV: 253`, `currentMaxA: 32`, `phaseImbalanceMax: 0.2`), `capacities`, тариф `dayNight` у `UAH` з `day.startLocal: '07:00'` і `night.startLocal: '23:00'`. Значення краще взяти з фікстури фронтенду, щоб екрани збіглися.
3. **Годинні бакети за останні ~60 днів.** Для кожної години генеруй середні потужності: сонце за синусоїдою вдень, споживання з ранковим і вечірнім піком, батарея заряджається вдень і розряджається ввечері. Тоді:
   ```
   netW = consumptionW + batteryW - solarW - generatorW   // це і є gridW
   gridImport = max(netW, 0) * 1h
   gridExport = max(-netW, 0) * 1h
   batteryIn  = max(batteryW, 0) * 1h
   batteryOut = max(-batteryW, 0) * 1h
   ```
   Так тотожність виконується точно (залишок 0).
4. **Агрегати** `day/week/month/year` рахуються **сумою годинних бакетів**, а не окремою генерацією. Межі беруться з `utils/time.js` (крок 6). Тиждень починається в понеділок о 00:00 за місцевим часом (ISO).
5. **`power_samples`** кожні 5 хвилин за місцеве сьогодні. `gridW` рахуй з тотожності так само, як у пункті 3. `batterySoc` має рухатися послідовно, а не випадково. Останній зразок став на «зараз».
6. **`phase_samples`** на ті самі `ts`: розподіли `gridW` на L1/L2/L3 так, щоб `Σ activePower === gridW`. Додай невеликий дисбаланс.
7. **`alerts`**: 3–5 штук різних типів і статусів, не більше одного `open` на тип.
8. Наприкінці seed проганяє `checkSampleBalance` і `checkBucketBalance` (крок 7) по всіх документах і падає, якщо хоч один не проходить.

> Нюанс: `staleAfterSec` дорівнює 120, тож через 2 хвилини після seed `/live` показуватиме `stale`. Це правильна поведінка за контрактом. Щоб побачити `ok`, перезапусти seed або додай `npm run seed -- --touch`, який дописує один свіжий зразок.

**Перевірка:** у `mongosh` `db.power_samples.countDocuments({siteId:'demo-site'})` > 0, а скрипт завершується без помилки балансу.

---

## Крок 6. Час: `utils/time.js`

Функції через `luxon`:

```js
bucketStart(dateUtc, grain, tz)   // початок локального бакета → UTC Date
bucketEnd(startUtc, grain, tz)    // наступна локальна межа → UTC Date
localDayRange(nowUtc, tz)         // [початок сьогодні, початок завтра) у UTC
localHour(dateUtc, tz)            // 0..23 місцевої години (для тарифу)
```
- `grain: 'week'` → `startOf('week')` (у luxon тиждень починається з понеділка).
- Ліміти діапазону: `hour: 7д, day: 400д, week: 3р, month: 10р, year: 20р`. Тримай їх в одному об'єкті `MAX_RANGE` тут.

**Перевірка:** юніт-тест на дату переходу на літній час у `Europe/Kyiv` (остання неділя березня): день має 23 години, а `bucketEnd(day)` дає правильну наступну північ.

---

## Крок 7. Доменні формули (`domain/`)

Усе тут має бути чистими функціями з тестами в `test/domain`.

### `balance.js`
```js
export function checkSampleBalance({ solarW, generatorW, gridW, consumptionW, batteryW }) {
  const residualW = (solarW + generatorW + gridW) - (consumptionW + batteryW);
  const toleranceW = Math.max(50, 0.02 * Math.max(consumptionW, solarW, generatorW));
  return { residualW, toleranceW, ok: Math.abs(residualW) <= toleranceW };
}

export function checkBucketBalance(b) {
  const residualWh = (b.solar + b.generator + b.gridImport + b.batteryOut)
                   - (b.consumption + b.gridExport + b.batteryIn);
  const toleranceWh = Math.max(10, 0.02 * Math.max(b.consumption, b.solar, b.generator));
  return { residualWh, toleranceWh, ok: Math.abs(residualWh) <= toleranceWh };
}
```
Якщо в зразку є хоч один `null` серед полів формули, баланс не рахують: повертай `null`, а не нуль.

### `ratios.js`
- `selfConsumption({ solar, gridExport })` → `solar > 0 ? clamp((solar - gridExport) / solar, 0, 1) : null`
- `gridDependency({ gridImport, consumption })` → `consumption > 0 ? gridImport / consumption : null`
- Константи `formula`: рядки, які йдуть у `summary.formula`.

### `phases.js`
- `imbalance(phases)`: тільки коли фаз 3 і `mean(current) > 0`, інакше `null`.
- `overload(phases, limits, phaseCount, imbalance)`: усі умови з плану. Пропускай перевірку, якщо ліміт або вимір дорівнює `null`.

### `battery.js`
- `runtimeHours({ soc, reserveSoc, capacityWh, powerW })`: формула з плану, інакше `null`.
- `RUNTIME_ASSUMPTION`: текстовий рядок, який повертається завжди.

### `status.js`
- `readStatus(sample, staleAfterSec, now)` → `'empty' | 'stale' | sample.status`

### `cost.js`
- `priceForHour(tariffs, localHour)` → `{ importPerKwh, exportPerKwh }` (рядки).
  dayNight: година належить `day`, якщо лежить у `[day.start, night.start)` з урахуванням переходу через північ. Інакше вона належить `night`.
- `computeCost(hourBuckets, tariffs, tz)` → `{ importCost, exportCredit }` через `Decimal`:
  ```js
  importCost = importCost.plus(new Decimal(b.gridImport).div(1000).times(price.importPerKwh));
  ```
  Наприкінці `.toFixed(2)`. Округлюй **тільки підсумок**, а не кожну годину.

**Перевірка:** `npm test` проходить для всіх доменних тестів, і кожна формула має хоча б один тест на `null`.

---

## Крок 8. Middleware `loadSite` і валідація

1. `middleware/loadSite.js`: `router.param('siteId', ...)` або звичайний middleware. Шукає `SiteModel.findById(siteId).lean()`, якщо не знаходить, повертає 404 (`createHttpError(404, 'Site not found')`). Знайдений сайт кладе в `req.site`, щоб контролери знали `timezone`.
2. `validations/common.js`:
   ```js
   siteId: Joi.string().pattern(/^[a-z0-9-]{1,64}$/).required()
   from: Joi.date().iso().required(), to: Joi.date().iso().greater(Joi.ref('from')).required()
   ```
3. `energyValidation.js`: `from`, `to`, `grain` (enum). Перевірка «проміжок понад стелю» → 400. Її зручно зробити через `Joi.custom` або в контролері з `createHttpError(400, ...)`.
4. `alertsValidation.js`: `status` (enum, optional), `limit` (int, 1..200, default 50).
5. `settingsValidation.js`: див. крок 12.

Підключай так: `celebrate({ [Segments.PARAMS]: ..., [Segments.QUERY]: ... })`.

> Express 5: `req.query` тепер тільки для читання (getter). celebrate 16 це враховує, але не намагайся сам присвоювати `req.query = ...`. Конвертовані значення (дати, числа з дефолтами) читай із результату `Joi.validate` або повторно парси в контролері.

---

## Крок 9. `GET /sites/:siteId/live`

1. `PowerSampleModel.findOne({ siteId }).sort({ ts: -1 }).lean()`
2. Немає документа → `{ siteId, consumptionW: null, …, status: 'empty', updatedAt: null, balance: null }`
3. Є документ → `status = readStatus(...)`, `balance = checkSampleBalance(...)`, `updatedAt = ts.toISOString()`.

**Перевірка:** відповідь має рівно ті поля, що в контракті. Відразу після seed `status: 'ok'`, через 2 хвилини `'stale'`.

---

## Крок 10. `GET /sites/:siteId/energy`

1. Валідація `from`, `to`, `grain` і стелі діапазону.
2. `EnergyBucketModel.find({ siteId, grain, start: { $gte: from, $lt: to } }).sort({ start: 1 }).lean()`
3. Кожен рядок `series` = поля бакета + `end = bucketEnd(start, grain, tz)`.
4. `summary` рахуй із **сум годинних бакетів** за `[from, to)` (окремий запит або `$group`), а не з сум грубших рядків. Так велить правило з плану: грубші кроки не підсумовують поверх годин.
5. Порожній діапазон → `series: []`, відношення `null`.

**Перевірка:** `?grain=day` за 7 днів дає 7 рядків. `summary` за `grain=day` і `grain=hour` для того самого діапазону однакова.

---

## Крок 11. Phases, battery, solar, cost, alerts

### `/phases/live`
Останній `phase_samples`, той самий `readStatus`, `imbalance`, `overload`, ліміти з settings. Порожньо → `phases: []`, `imbalance: null`, `overload: false`, `status: 'empty'`.

### `/battery`
- Останній `power_samples` дає `soc = batterySoc`, `powerW = batteryW`, `tempC`, `health`.
- Settings дають `capacityWh`, `batteryReserveSoc`.
- `throughputWh`: `$group` по годинних бакетах, `sum(batteryIn + batteryOut)`. План не задає діапазон. Пропоную «місцеве сьогодні» і уточнити з фронтом (див. питання внизу).
- `runtime: { hours, assumption }`.

### `/solar`
- `localDayRange(now, tz)`.
- `todayWh`, `exportWh`: суми `solar` і `gridExport` по годинних бакетах сьогодні.
- `peakW`: `max(solarW)` серед `power_samples` сьогодні (`$group` з `$max`).
- `selfConsumption`: за сьогодні.
- `assumptions`: три рядки з плану.

### `/cost`
- Валідація `from`/`to`.
- Годинні бакети `[from, to)` і `computeCost`.
- `tariff`: віддзеркалення з settings + `timezone`.
- `assumptions`: режим, ціни, пояс, «економію не рахуємо».

### `/alerts`
- `find({ siteId, ...(status && { status }) }).sort({ raisedAt: -1 }).limit(limit)`
- `id` = `_id` рядком, `deviceId: null`, якщо поля немає.

**Перевірка:** кожен ендпоінт для `demo-site` дає 200. Для `nope-site` дає 404.

---

## Крок 12. Settings: GET і PATCH

### GET
`SiteSettingsModel.findOne({ siteId })`, далі `toJSON` без `_id`.

### PATCH
1. **Joi-схема** з усіма полями settings, кожне optional, на всіх рівнях `.unknown(false)` (у Joi це вже дефолт для `object()`). Невідомий ключ → 400. `siteId` у тілі заборонений. `dataSourceMode: Joi.valid('seed')`.
2. **Важливо: часткове оновлення вкладених об'єктів.** Якщо робити `$set: { limits: { gridImportW: 5000 } }`, решта `limits` зітреться. Перед записом розгорни тіло в dot-шляхи:
   ```js
   { limits: { gridImportW: 5000 } } → { 'limits.gridImportW': 5000 }
   ```
   Виняток: `tariffs.day` і `tariffs.night` замінюються цілком (або `null`).
3. Перехресні правила (dayNight ↔ day/night, voltageMin < voltageMax) мають перевірятися **після** злиття. Найпростіше так: завантажити документ → `doc.set(dotPaths)` → `await doc.save()`. Тоді спрацює `pre('validate')` з кроку 4.2. Помилку `ValidationError` від mongoose перетворюй на 400 в `errorHandler`.
4. Відповідь: повний документ після запису.

**Перевірка:**
- `PATCH {"limits":{"gridImportW":5000}}` → решта `limits` не змінилась
- `PATCH {"foo":1}` → 400
- `PATCH {"dataSourceMode":"mqtt"}` → 400
- `PATCH {"tariffs":{"mode":"dayNight","day":null}}` → 400

---

## Крок 13. Запис зразків (422), опційно в першій версії

У контракті немає POST-ендпоінтів, але 422 описаний для «майбутнього запису». Щоб логіка була готова до фази адаптерів:
- сервіс `insertPowerSample(sample)` викликає `checkSampleBalance` і при `!ok` кидає 422 з `details.residualW`;
- те саме `insertEnergyBucket` з `details.residualWh`.

Seed і майбутні адаптери ходять через ці сервіси. HTTP-маршрут на запис можна не відкривати.

---

## Крок 14. Тести API

`test/api/*.test.js` з `node:test` + `supertest` + `mongodb-memory-server`:
- `before`: підняти in-memory Mongo, підключитися, запустити seed-функцію (експортуй її з `seed.js` окремо від CLI).
- По одному тесту на кожен ендпоінт: форма відповіді, 404, 400, порожній стан (майданчик без зразків → `status: 'empty'`, значення `null`).
- Перевірка балансу: для кожного рядка `/energy?grain=hour` має виконуватися `checkBucketBalance(row).ok`.

---

## Крок 15. Підключення фронтенду

1. CORS: `CORS_ORIGIN=http://localhost:4200`.
2. В Angular: `environment.apiUrl = 'http://localhost:3030/api/v1'`, а потім замінити клас фікстури на HTTP-реалізацію тих самих інтерфейсів.
3. Пройти кожен екран (огляд, потік, аналітика, фази, батарея, сонце, вартість, сповіщення, налаштування) і звірити числа.

---

## Порядок комітів (рекомендований)

1. `chore: cleanup duplicates, scripts, env` (крок 0)
2. `feat: app skeleton, error format, health` (кроки 1–3)
3. `feat: mongoose models` (крок 4)
4. `feat: time utils and domain formulas + tests` (кроки 6–7)
5. `feat: demo-site seed` (крок 5)
6. `feat: live/energy endpoints` (кроки 8–10)
7. `feat: phases/battery/solar/cost/alerts` (крок 11)
8. `feat: settings GET/PATCH` (крок 12)
9. `test: API tests` (крок 14)

---

## Відкриті питання до фронтенду

Ці пункти краще звірити з кодом Angular (`solar_os`):

1. Точні TypeScript-інтерфейси сервісів. Чи збігаються назви полів з контрактом один в один?
2. За який період фронт показує `throughputWh` батареї: сьогодні, весь час, обраний діапазон?
3. Які `grain` і діапазони реально запитує екран аналітики?
4. Чи потрібен фронту `PATCH` для статусу сповіщень (acknowledge/resolve)? У контракті його немає.
5. Значення фікстури (ліміти, ємності, тарифи, валюта), щоб seed їх повторив.
