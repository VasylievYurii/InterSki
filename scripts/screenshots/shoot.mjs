// App Store screenshots of the web build running against the seeded emulators, through the
// installed Chrome over the DevTools protocol (no extra packages).
// iPhone 6.9" portrait: 430x932 CSS px at 3x = 1290x2796. The page clock is moved to the demo
// day so "next lesson" and the day timeline show the seeded lessons.
// Usage: node shoot.mjs <out_dir> <user> <name=path> [name=path ...]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.SHOTS_BASE || 'http://localhost:8083/InterSki';
const DEMO_NOW = Date.parse(`${process.env.DEMO_DAY || '2026-12-14'}T08:40:00+02:00`);
const PASSWORD = 'demo-password-123';
const PORT = 9333;

const [outDir, user, ...shots] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'interski-shots-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--hide-scrollbars',
  '--no-first-run',
  '--window-size=430,932',
  'about:blank',
]);

let ws;
let seq = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {}
  }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Fetch.requestPaused') return daytimeWeather(m.params);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
  };

  // The weather is the real Open-Meteo forecast, but its "current" hour is moved to the demo
  // morning, so the hourly strip starts at 08:00 like the shifted clock.
  const day = new Date(DEMO_NOW).toISOString().slice(0, 10);
  async function daytimeWeather({ requestId }) {
    const { body, base64Encoded } = await send('Fetch.getResponseBody', { requestId });
    const j = JSON.parse(base64Encoded ? Buffer.from(body, 'base64').toString() : body);
    const i = j.hourly.time.indexOf(`${day}T08:00`);
    if (i >= 0) {
      j.current = {
        ...j.current,
        time: `${day}T08:30`,
        temperature_2m: j.hourly.temperature_2m[i],
        weather_code: j.hourly.weather_code?.[i] ?? j.current.weather_code,
        wind_speed_10m: j.hourly.wind_speed_10m?.[i] ?? j.current.wind_speed_10m,
        is_day: 1,
      };
    }
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      responseHeaders: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
      ],
      body: Buffer.from(JSON.stringify(j)).toString('base64'),
    });
  }
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*api.open-meteo.com*', requestStage: 'Response' }],
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 430,
    height: 932,
    deviceScaleFactor: 3,
    mobile: true,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Bucharest' });
  // Shift the clock: Date runs from DEMO_NOW at real speed.
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const R = Date, off = ${DEMO_NOW} - R.now();
      class D extends R {
        constructor(...a) { a.length ? super(...a) : super(R.now() + off); }
        static now() { return R.now() + off; }
      }
      globalThis.Date = D;
    })();`,
  });

  const go = async (path, wait = 3500) => {
    await send('Page.navigate', { url: BASE + path });
    await sleep(wait);
  };

  await go('/', 1000);
  for (let i = 0; i < 120; i++) {
    if (await evaluate(`!!document.querySelector('[data-testid="email"]')`)) break;
    await sleep(500);
  }
  if (process.env.DEBUG_SHOTS) {
    console.log(await evaluate('location.href + "\\n" + document.body.innerText.slice(0, 400)'));
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, '_signin.png'), Buffer.from(data, 'base64'));
  }
  await evaluate(`(() => {
    const set = (id, v) => {
      const el = document.querySelector('[data-testid="' + id + '"]');
      const proto = Object.getPrototypeOf(el);
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    set('email', '${user}@demo.test');
    set('password', '${PASSWORD}');
    document.querySelector('[data-testid="sign-in"]').click();
  })()`);
  await sleep(5000);

  for (const s of shots) {
    // name=path or name=path@scrollY (CSS px of the screen's scroll view).
    const [name, rest] = s.split('=');
    const [path, scrollY] = rest.split('@');
    await go(path, 1000);
    // Wait for the real screen: the "no access" page flashes while the profile loads.
    for (let i = 0; i < 80; i++) {
      const ok = await evaluate(`(() => {
        const t = document.body.innerText;
        return t.trim().length > 80 && !/No access|Fără acces/.test(t);
      })()`);
      if (ok) break;
      await sleep(250);
    }
    await sleep(scrollY ? 4500 : 2500);
    if (scrollY) {
      await evaluate(`(() => {
        const s = [...document.querySelectorAll('div')]
          .filter((d) => d.scrollHeight > d.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(d).overflowY))
          .sort((a, b) => b.clientHeight - a.clientHeight)[0];
        if (s) s.scrollTop = ${scrollY};
      })()`);
      await sleep(600);
    }
    // The web-only "notifications are available in the mobile app" banner never shows on iOS.
    await evaluate(`(() => {
      for (const el of document.querySelectorAll('div')) {
        if (el.childElementCount === 0 && /^(Notifications are off|Notificările sunt oprite)/.test(el.textContent)) {
          el.parentElement.style.display = 'none';
        }
      }
    })()`);
    await sleep(300);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
    console.log('shot', name);
  }
} finally {
  ws?.close();
  chrome.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
