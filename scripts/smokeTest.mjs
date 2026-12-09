import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { URL } from 'node:url'

const DIST_DIR = path.resolve('dist')
function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean)
  const cacheDir = path.join(os.homedir(), '.cache', 'ms-playwright')
  if (fs.existsSync(cacheDir)) {
    for (const folder of fs.readdirSync(cacheDir).filter((name) => name.startsWith('chromium-'))) {
      for (const relative of [
        'chrome-linux64/chrome',
        'chrome-linux/chrome',
        'chrome-win/chrome.exe',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      ]) candidates.push(path.join(cacheDir, folder, relative))
    }
  }
  return candidates.find((candidate) => fs.existsSync(candidate))
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let reqPath
      try {
        reqPath = decodeURIComponent((req.url || '/').split('?')[0])
      } catch {
        res.writeHead(400).end('Bad request')
        return
      }
      const relativePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '')
      let filePath = path.resolve(DIST_DIR, relativePath)
      if (!filePath.startsWith(DIST_DIR + path.sep) && filePath !== path.join(DIST_DIR, 'index.html')) {
        res.writeHead(403).end('Forbidden')
        return
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (!path.extname(reqPath)) filePath = path.join(DIST_DIR, 'index.html')
        else {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
          return
        }
      }
      const ext = path.extname(filePath)
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
      fs.createReadStream(filePath).pipe(res)
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` })
    })
  })
}

async function waitForCdp(port, timeoutMs = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await res.json()
      const page = list.find((t) => t.type === 'page')
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('Timed out waiting for Chrome DevTools Protocol')
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.nextId = 1
    this.pending = new Map()
    this.events = []
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve)
      this.ws.addEventListener('error', reject)
    })
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data))
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      } else if (msg.method) {
        this.events.push(msg)
      }
    })
  }

  async connect() {
    await this.ready
    await this.send('Page.enable')
    await this.send('Runtime.enable')
    await this.send('DOM.enable')
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Runtime evaluation error',
      )
    }
    return res.result?.value
  }

  async waitFor(fnExpr, timeoutMs = 15000) {
    const start = Date.now()
    while (Date.now() - start < timeoutMs) {
      const ok = await this.evaluate(fnExpr)
      if (ok) return ok
      await new Promise((r) => setTimeout(r, 120))
    }
    throw new Error(`Timed out waiting for: ${fnExpr}`)
  }

  async clickText(text) {
    const clicked = await this.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const target = btns.find(b => b.textContent && b.textContent.includes(${JSON.stringify(text)}) && b.offsetParent !== null);
      if (!target) return false;
      target.click();
      return true;
    })()`)
    assert.equal(clicked, true, `Expected visible button containing "${text}"`)
  }

  close() {
    this.ws.close()
  }
}

async function measureFps(cdp, durationMs = 1200) {
  return cdp.evaluate(`new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick() {
      frames++;
      const elapsed = performance.now() - t0;
      if (elapsed >= ${durationMs}) {
        resolve({ frames, elapsedMs: Math.round(elapsed), fps: Math.round((frames / elapsed) * 1000) });
      } else {
        requestAnimationFrame(tick);
      }
    }
    requestAnimationFrame(tick);
  })`)
}

async function run() {
  assert.ok(fs.existsSync(DIST_DIR), 'dist/ missing — run npm run build first')
  const chromePath = findChromePath()
  assert.ok(chromePath, 'Chrome/Chromium not found. Set CHROME_PATH or install Chromium with Playwright.')

  const { server, url } = await startStaticServer()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moke-smoke-'))
  const portProbe = http.createServer()
  await new Promise((resolve) => portProbe.listen(0, '127.0.0.1', resolve))
  const debugPort = portProbe.address().port
  await new Promise((resolve) => portProbe.close(resolve))
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--enable-webgl',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )

  let chromeStderr = ''
  chrome.stderr.setEncoding('utf8')
  chrome.stderr.on('data', (chunk) => { chromeStderr += chunk })
  let cdp
  try {
    const missingAsset = await fetch(new URL('__smoke_missing_asset__.js', url))
    assert.equal(missingAsset.status, 404, 'Missing assets must not receive an index.html 200 fallback')
    const wsUrl = await waitForCdp(debugPort)
    cdp = new CdpClient(wsUrl)
    await cdp.connect()

    const consoleErrors = []
    const pageErrors = []
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data))
      if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception')
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ')
        consoleErrors.push(text)
      }
    })

    // 1. Desktop Smoke Test (1280x800)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    })

    const navStart = Date.now()
    await cdp.send('Page.navigate', { url })

    // Verify branded first screen
    await cdp.waitFor(`Boolean(document.querySelector('#splash-title'))`)
    const firstVisualMs = Date.now() - navStart
    const splashText = await cdp.evaluate(`document.querySelector('.splash-card')?.innerText || ''`)
    assert.ok(splashText.includes('MOKE GARDENS'), 'Splash must show MOKE GARDENS')
    assert.ok(splashText.includes('Explore the development in interactive 3D.'), 'Splash must show primary subtitle')
    for (const action of ['Explore Estate', 'View Buildings', 'Start 3D Visit', 'Reset View']) {
      assert.ok(splashText.includes(action), `Splash missing action: ${action}`)
    }

    // Wait for 3D scene & renderer stats to become ready
    await cdp.waitFor(`typeof window.__SHOWROOM_RENDERER_INFO__ === 'function'`, 20000)
    await cdp.waitFor(`!document.querySelector('.loading-overlay')`, 20000)
    const sceneReadyMs = Date.now() - navStart

    // Click Explore Estate -> Aerial default
    await cdp.clickText('Explore Estate')
    await cdp.waitFor(`!document.querySelector('#splash-title')`)
    const initialStats = await cdp.evaluate(`window.__SHOWROOM_RENDERER_INFO__()`)
    assert.ok(initialStats.calls > 0 && initialStats.triangles > 0, 'WebGL canvas must render geometry')

    const desktopFps = await measureFps(cdp, 1000)

    // 2. Guided apartment visit from the experience dock
    await cdp.clickText('Start 3D visit')
    await cdp.waitFor(`Boolean(document.querySelector('.interior-visit'))`)
    assert.equal(await cdp.evaluate(`document.querySelector('.interior-visit h2')?.textContent`), 'Ground Lobby')
    await cdp.clickText('Next room')
    await cdp.waitFor(`document.querySelector('.interior-visit h2')?.textContent === '1st Floor Corridor'`)
    await cdp.clickText('Previous')
    await cdp.waitFor(`document.querySelector('.interior-visit h2')?.textContent === 'Ground Lobby'`)
    for (const room of ['1st Floor Corridor', 'Living Room', 'Dining Area', 'Kitchen', 'Bedroom', 'Bathroom', 'Balcony']) {
      await cdp.clickText('Next room')
      await cdp.waitFor(`document.querySelector('.interior-visit h2')?.textContent === ${JSON.stringify(room)}`)
    }
    assert.equal(await cdp.evaluate(`document.querySelector('.interior-visit-actions button:last-child')?.textContent.includes('Finish visit')`), true)
    await cdp.clickText('Finish visit')
    await cdp.waitFor(`!document.querySelector('.interior-visit')`)
    await cdp.clickText('Aerial')

    // 3. Test selecting all 6 buildings & Inspect mode
    await cdp.clickText('Buildings')
    await cdp.waitFor(`document.querySelectorAll('.building-list button').length === 6`)
    const blockNames = [
      'Acacia Court',
      'Jacaranda Residence',
      'Cedar Heights',
      'Olive Terrace',
      'Moke Pavilion',
      'Savanna View',
    ]
    for (const name of blockNames) {
      await cdp.clickText(name)
      const activeInspect = await cdp.evaluate(`(() => {
        const activeBtn = document.querySelector('.building-list button.active');
        const note = document.querySelector('.bottom-note')?.textContent || '';
        return Boolean(activeBtn && activeBtn.textContent.includes(${JSON.stringify(name)}) && note.includes('Inspect mode'));
      })()`)
      assert.equal(activeInspect, true, `Inspect mode failed for ${name}`)
    }

    // 4. Test Interior Navigation across all six blocks
    await cdp.clickText('Explore Interiors')
    await cdp.waitFor(`document.querySelectorAll('.interior-block-card').length === 6`)

    // Enter Jacaranda Residence (Block 02), one of the two furnished show apartments.
    const enteredJacaranda = await cdp.evaluate(`(() => {
      const cards = Array.from(document.querySelectorAll('.interior-block-card'));
      const card = cards.find((item) => item.textContent.includes('Jacaranda Residence'));
      const btn = card?.querySelector('button');
      if (!btn) return false;
      btn.click();
      return true;
    })()`)
    assert.equal(enteredJacaranda, true, 'Jacaranda Residence interior card must be available')
    await cdp.waitFor(`(document.querySelector('.zone-pill')?.textContent || '').includes('Jacaranda Residence')`)

    // All other blocks expose a lobby and clearly labelled first-floor concept visit.
    for (const name of ['Acacia Court', 'Cedar Heights', 'Olive Terrace', 'Savanna View']) {
      const entered = await cdp.evaluate(`(() => {
        const cards = Array.from(document.querySelectorAll('.interior-block-card'));
        const card = cards.find((item) => item.textContent.includes(${JSON.stringify(name)}));
        const button = card?.querySelector('button');
        if (!button) return false;
        button.click();
        return true;
      })()`)
      assert.equal(entered, true, `${name} concept interior card must be available`)
      await cdp.waitFor(`(document.querySelector('.zone-pill')?.textContent || '').includes(${JSON.stringify(name)})`)
      const openedConceptFloor = await cdp.evaluate(`(() => {
        const cards = Array.from(document.querySelectorAll('.interior-block-card'));
        const card = cards.find((item) => item.textContent.includes(${JSON.stringify(name)}));
        const button = card?.querySelectorAll('button')[1];
        if (!button) return false;
        button.click();
        return true;
      })()`)
      assert.equal(openedConceptFloor, true, `${name} first-floor concept destination must be available`)
      await cdp.waitFor(`(document.querySelector('.zone-pill')?.textContent || '').includes('Floor 1 Concept Layout')`)
    }

    // Switch to Third-person & back to First-person
    await cdp.clickText('3rd Person')
    await cdp.clickText('1st Person')

    // Enter Moke Pavilion (Block 05), the second furnished show apartment.
    const enteredPavilion = await cdp.evaluate(`(() => {
      const cards = Array.from(document.querySelectorAll('.interior-block-card'));
      const card = cards.find((item) => item.textContent.includes('Moke Pavilion'));
      const btn = card?.querySelector('button');
      if (!btn) return false;
      btn.click();
      return true;
    })()`)
    assert.equal(enteredPavilion, true, 'Moke Pavilion interior card must be available')
    await cdp.waitFor(`(document.querySelector('.zone-pill')?.textContent || '').includes('Moke Pavilion')`)

    // 5. Test Environment lighting presets & time slider
    await cdp.clickText('Environment')
    await cdp.clickText('Night')
    await cdp.waitFor(`(document.querySelector('.time-row')?.textContent || '').includes('Night')`)
    await cdp.clickText('Midday')
    await cdp.waitFor(`(document.querySelector('.time-row')?.textContent || '').includes('Midday')`)

    // Test time slider change
    await cdp.evaluate(`(() => {
      const slider = document.querySelector('input[aria-label="Time of day"]');
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(slider, '17.25');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    })()`)
    await cdp.waitFor(`(document.querySelector('.time-row')?.textContent || '').includes('Golden hour')`)

    // 6. Reset to Aerial overview so entire estate is in frustum, then test Advanced Settings & Scene Layer toggles
    await cdp.clickText('Reset View')
    await cdp.waitFor(`(document.querySelector('.bottom-note')?.textContent || '').includes('Aerial overview')`)
    await cdp.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`)

    await cdp.clickText('Advanced Settings')
    // Test Quality selector -> switch to Low so direct WebGL scene draw calls are observable (no postprocessing pass overwrite)
    await cdp.clickText('Low')
    await cdp.waitFor(`(document.querySelector('.quality-pills button.active')?.textContent || '') === 'Low'`)
    await cdp.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`)
    await new Promise((r) => setTimeout(r, 300))

    const statsBeforeToggle = await cdp.evaluate(`window.__SHOWROOM_RENDERER_INFO__()`)
    await cdp.clickText('Vehicles & parking')
    await cdp.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`)
    await new Promise((r) => setTimeout(r, 300))
    const statsAfterVehiclesOff = await cdp.evaluate(`window.__SHOWROOM_RENDERER_INFO__()`)
    assert.ok(
      statsAfterVehiclesOff.geometries < statsBeforeToggle.geometries ||
        statsAfterVehiclesOff.calls < statsBeforeToggle.calls,
      `Toggling vehicles off should reduce draw calls or geometries (${JSON.stringify(statsBeforeToggle)} -> ${JSON.stringify(statsAfterVehiclesOff)})`,
    )
    await cdp.clickText('Vehicles & parking')

    // Toggle Pedestrians, Roads, Landscape, Buildings off & back on
    for (const layerLabel of ['Pedestrians', 'Roads & crosswalks', 'Landscape & trees', 'Buildings & interiors']) {
      await cdp.clickText(layerLabel)
      await cdp.clickText(layerLabel)
    }
    await cdp.clickText('Auto')

    // 7. Test Reset View
    await cdp.clickText('Reset View')
    await cdp.waitFor(`(document.querySelector('.bottom-note')?.textContent || '').includes('Aerial overview')`)

    // 8. Mobile Viewport & Virtual Joystick Smoke Test (390x844)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    })
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    await cdp.send('Page.reload', { ignoreCache: true })
    await cdp.waitFor(`Boolean(document.querySelector('#splash-title'))`)
    await cdp.waitFor(`!document.querySelector('.loading-overlay')`, 20000)

    const mobileNoOverflow = await cdp.evaluate(
      `document.documentElement.scrollWidth <= window.innerWidth`,
    )
    assert.equal(mobileNoOverflow, true, 'Mobile layout must not overflow horizontally')

    // Enter Interiors on mobile -> verify Virtual Joystick & no overlap with mobile dock
    await cdp.clickText('Start 3D Visit')
    await cdp.waitFor(`Boolean(document.querySelector('.joystick-base'))`)
    await cdp.waitFor(`Boolean(document.querySelector('.interior-visit'))`)
    const mobileVisitLayout = await cdp.evaluate(`(() => {
      const visit = document.querySelector('.interior-visit')?.getBoundingClientRect();
      const joy = document.querySelector('.joystick-base')?.getBoundingClientRect();
      if (!visit || !joy) return { ok: false, reason: 'missing visit overlay or joystick' };
      return { ok: visit.bottom <= joy.top, visitBottom: visit.bottom, joystickTop: joy.top };
    })()`)
    assert.equal(mobileVisitLayout.ok, true, `Guided visit overlay overlaps joystick: ${JSON.stringify(mobileVisitLayout)}`)
    await cdp.evaluate(`document.querySelector('button[aria-label="Close guided visit"]')?.click()`)
    await cdp.waitFor(`!document.querySelector('.interior-visit')`)

    const mobileLayoutCheck = await cdp.evaluate(`(() => {
      const joy = document.querySelector('.joystick-base')?.getBoundingClientRect();
      const dock = document.querySelector('.mobile-nav-dock')?.getBoundingClientRect();
      if (!joy || !dock) return { ok: false, reason: 'missing joystick or dock' };
      const noOverlap = joy.bottom <= dock.top + 1;
      return { ok: noOverlap, joyBottom: joy.bottom, dockTop: dock.top };
    })()`)
    assert.equal(mobileLayoutCheck.ok, true, `Joystick overlaps mobile dock: ${JSON.stringify(mobileLayoutCheck)}`)

    // Simulate pointer drag on joystick
    const joyDrag = await cdp.evaluate(`(() => {
      const base = document.querySelector('.joystick-base');
      const knob = document.querySelector('.joystick-knob');
      const r = base.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      base.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: cx, clientY: cy }));
      base.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: cx + 25, clientY: cy - 20 }));
      const transformDuring = knob.style.transform;
      base.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: cx + 25, clientY: cy - 20 }));
      return { transformDuring, transformAfter: knob.style.transform };
    })()`)
    assert.ok(joyDrag.transformDuring.includes('translate3d('), 'Joystick knob should move on drag')

    const mobileFps = await measureFps(cdp, 1000)

    // Verify mobile bottom drawer stays <= 50% of viewport height
    await cdp.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('.mobile-nav-dock button'));
      btns.find(b => b.textContent.includes('Buildings')).click();
    })()`)
    await cdp.waitFor(`Boolean(document.querySelector('.control-panel'))`)
    const drawerRatio = await cdp.evaluate(`(() => {
      const p = document.querySelector('.control-panel').getBoundingClientRect();
      return p.height / window.innerHeight;
    })()`)
    assert.ok(drawerRatio <= 0.5, `Mobile drawer too tall: ${(drawerRatio * 100).toFixed(1)}%`)

    // 9. WebGL Unavailable Fallback Test
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          if (type === 'webgl' || type === 'webgl2') return null;
          return origGetContext.call(this, type, ...args);
        };
      `,
    })
    await cdp.send('Page.reload', { ignoreCache: true })
    await cdp.waitFor(`Boolean(document.querySelector('.scene-fallback'))`)
    const fallbackText = await cdp.evaluate(`document.querySelector('.scene-fallback')?.innerText || ''`)
    assert.ok(fallbackText.includes('Interactive 3D viewport unavailable'))
    assert.ok(fallbackText.includes('Retry 3D view'))

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`)
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)

    console.log('SMOKE TEST PASS SUMMARY:')
    console.log(
      JSON.stringify(
        {
          firstVisualMs,
          sceneReadyMs,
          desktopStats: initialStats,
          desktopFpsSwiftShader: desktopFps.fps,
          mobileFpsSwiftShader: mobileFps.fps,
          mobileDrawerViewportRatio: Number(drawerRatio.toFixed(2)),
          consoleErrors: consoleErrors.length,
          pageErrors: pageErrors.length,
        },
        null,
        2,
      ),
    )
  } finally {
    if (!cdp && chromeStderr.trim()) console.error('Chrome startup output:', chromeStderr.trim().slice(-3000))
    cdp?.close()
    try {
      chrome.kill()
    } catch {
      // ignore
    }
    server.close()
    await new Promise((r) => setTimeout(r, 400))
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true })
    } catch {
      // Windows Chrome subprocesses may hold temp files briefly
    }
  }
}

run().catch((err) => {
  console.error('SMOKE TEST FAILED:', err)
  process.exit(1)
})
