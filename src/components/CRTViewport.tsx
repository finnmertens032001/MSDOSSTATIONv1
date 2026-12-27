import { useEffect, useRef, useState } from 'react';
import { CRTEngine } from '../crt/CRTEngine';
import { TestPatternRenderer } from '../crt/patternRenderer';
import {
  getPatternByKey,
  getPatternInfo,
  parseInitialURLParams,
  stepMask,
  stepPattern,
  TEST_PATTERNS,
} from '../crt/patterns';
import {
  type CRTConfig,
  type CRTViewportHandle,
  type TestPatternId,
} from '../crt/types';
import { AquariumController } from '../games/aquarium/controller';
import type { AquariumPanel } from '../games/aquarium/types';
import { MuAsciiController } from '../games/mu-ascii/controller';
import type { MuPanel } from '../games/mu-ascii/types';
import {
  LAUNCHER_THEMES,
  loadGameCatalogWithStats,
  loadLauncherConfig,
  saveGameStats,
  saveLauncherConfig,
} from '../launcher/games';
import { LauncherRenderer } from '../launcher/renderer';
import { createLauncherState, launcherReducer } from '../launcher/state';
import type {
  LauncherAction,
  LauncherScreen,
  LauncherState,
  LauncherThemeId,
} from '../launcher/types';
import {
  computeCalibratedUniforms,
  loadOSDSettings,
  OSD_CATEGORIES,
  saveOSDSettings,
} from '../osd/calibration';
import { OSDRenderer } from '../osd/osdRenderer';
import {
  createOSDState,
  getActiveCategoryId,
  OSD_AUTO_CLOSE_MS,
  osdReducer,
} from '../osd/state';
import type { OSDAction, OSDCategoryId, OSDState } from '../osd/types';

declare global {
  interface Window {
    __CRT_TEST__?: CRTViewportHandle;
  }
}

const VALID_LAUNCHER_SCREENS: ReadonlySet<string> = new Set([
  'boot',
  'library',
  'search',
  'categories',
  'sort',
  'help',
  'config',
  'about',
  'exit',
  'dos-prompt',
  'launch',
]);

export function CRTViewport() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CRTEngine | null>(null);
  const patternRendererRef = useRef<TestPatternRenderer | null>(null);
  const launcherRendererRef = useRef<LauncherRenderer | null>(null);
  const aquariumRef = useRef<AquariumController | null>(null);
  const muRef = useRef<MuAsciiController | null>(null);
  const osdRendererRef = useRef<OSDRenderer | null>(null);
  const stateRef = useRef({
    mode: 'launcher' as 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii',
    pattern: 'pixelart' as TestPatternId,
    animated: false,
    dirtyFrames: 4,
    osdTimeoutEnabled: true,
    osd: createOSDState(),
    launcher: createLauncherState(),
    lastBlinkPhase: -1,
  });

  // Purely screen-reader metadata (zero visible DOM pixels outside the CRT)
  const [statusLabel, setStatusLabel] = useState<string>('DiskDeck MS-DOS Gaming Hub');
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const searchParams = new URLSearchParams(window.location.search);
    const initial = parseInitialURLParams(window.location.search);
    const hasExplicitPattern = searchParams.has('pattern');
    const gameParam = searchParams.get('game');
    const aquariumPanelParam = searchParams.get('panel') as AquariumPanel | null;
    const muPanelParam = searchParams.get('panel') as MuPanel | null;
    const autoStartParam = searchParams.get('autostart') === '1' || searchParams.get('autostart') === 'true';
    const initialMode: 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii' =
      gameParam === 'aquarium'
        ? 'aquarium'
        : gameParam === 'mu-ascii'
          ? 'mu-ascii'
          : hasExplicitPattern
            ? 'pattern'
            : 'launcher';
    const skipBootParam = searchParams.get('skipBoot') === '1' || searchParams.get('skipBoot') === 'true';
    const bootHoldParam = searchParams.get('bootHold') === '1' || searchParams.get('bootHold') === 'true';
    const screenParam = searchParams.get('screen');
    const themeParam = searchParams.get('theme');
    const osdTimeoutDisabled = searchParams.get('osdTimeout') === '0';

    const canvas = document.createElement('canvas');
    canvas.className = 'w-full h-full block';
    canvas.setAttribute('data-testid', 'crt-canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Vintage 4:3 CRT display running DiskDeck MS-DOS gaming hub');
    container.innerHTML = '';
    container.appendChild(canvas);

    let engine: CRTEngine;
    let patternRenderer: TestPatternRenderer;
    let launcherRenderer: LauncherRenderer;
    let osdRenderer: OSDRenderer;
    try {
      patternRenderer = new TestPatternRenderer(640, 480);
      launcherRenderer = new LauncherRenderer(640, 480);
      osdRenderer = new OSDRenderer(640, 480);
      engine = new CRTEngine(canvas, {
        maskType: initial.mask,
        zoom: initial.zoom,
        panX: initial.panX,
        panY: initial.panY,
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to initialize WebGL2');
      return;
    }

    engineRef.current = engine;
    patternRendererRef.current = patternRenderer;
    launcherRendererRef.current = launcherRenderer;
    osdRendererRef.current = osdRenderer;

    const isSw = engine.getIsSoftwareGl();
    const initialInfo = getPatternInfo(initial.pattern);
    const defaultAnimated =
      initial.animate !== null
        ? initial.animate
        : Boolean(initialInfo.animatedByDefault) && !isSw;

    const startNow = performance.now();
    const savedSettings = loadOSDSettings();
    let initialOsd = createOSDState(savedSettings, startNow);

    const openOsdParam = searchParams.get('osd');
    const osdCatParam = searchParams.get('osdCat') as OSDCategoryId | null;
    if (openOsdParam === '1' || openOsdParam === 'true') {
      initialOsd = osdReducer(initialOsd, { type: 'OPEN', nowMs: startNow - 200 });
      if (osdCatParam && OSD_CATEGORIES.some((c) => c.id === osdCatParam)) {
        initialOsd = osdReducer(initialOsd, {
          type: 'SELECT_CATEGORY',
          categoryId: osdCatParam,
          enterPanel: searchParams.get('osdPanel') !== '0',
          nowMs: startNow - 200,
        });
      }
    }

    const catalog = loadGameCatalogWithStats();
    const launcherConfig = loadLauncherConfig();
    if (themeParam && LAUNCHER_THEMES.some((t) => t.id === themeParam)) {
      launcherConfig.theme = themeParam as LauncherThemeId;
    }
    const forceSkipBoot = skipBootParam || (screenParam !== null && screenParam !== 'boot');
    let initialLauncher: LauncherState = createLauncherState(
      catalog,
      launcherConfig,
      startNow,
      forceSkipBoot
    );
    if (screenParam && VALID_LAUNCHER_SCREENS.has(screenParam)) {
      initialLauncher = launcherReducer(initialLauncher, {
        type: 'OPEN_SCREEN',
        screen: screenParam as LauncherScreen,
        nowMs: startNow,
      });
      if (screenParam === 'boot') {
        initialLauncher = { ...initialLauncher, bootProgress: 0.72, bootStartMs: startNow - 1580 };
      }
    }

    stateRef.current = {
      mode: initialMode,
      pattern: initial.pattern,
      animated: defaultAnimated,
      dirtyFrames: 4,
      osdTimeoutEnabled: !osdTimeoutDisabled,
      osd: initialOsd,
      launcher: initialLauncher,
      lastBlinkPhase: Math.floor(startNow / 460) % 2,
    };

    const syncAria = () => {
      const st = stateRef.current;
      const info = getPatternInfo(st.pattern);
      const cfg = engine.getConfig();
      const osd = st.osd;
      document.body.dataset.crtMode = st.mode;
      document.body.dataset.crtPattern = info.id;
      document.body.dataset.crtMask = cfg.maskType;
      document.body.dataset.crtZoom = cfg.zoom.toFixed(2);
      document.body.dataset.osdOpen = osd.isOpen ? 'true' : 'false';
      document.body.dataset.osdCategory = getActiveCategoryId(osd);
      document.body.dataset.osdFocus = osd.focusMode;
      document.body.dataset.launcherScreen = st.launcher.screen;
      document.body.dataset.launcherTheme = st.launcher.config.theme;
      document.body.dataset.launcherGenre = st.launcher.selectedGenre;
      if (osd.isOpen) {
        const cat = OSD_CATEGORIES[osd.selectedCategoryIndex];
        setStatusLabel(`OSD menu ${cat?.label ?? ''}, ${osd.focusMode} mode`);
      } else if (st.mode === 'aquarium') {
        const aq = aquariumRef.current;
        document.body.dataset.aquariumPanel = aq?.state.ui.panel ?? 'none';
        document.body.dataset.aquariumFish = String(aq?.state.data.fish.length ?? 0);
        document.body.dataset.aquariumCoins = String(aq?.state.data.coins ?? 0);
        setStatusLabel(`ASCII Aquarium, ${aq?.state.data.fish.length ?? 0} fish`);
      } else if (st.mode === 'mu-ascii') {
        const mu = muRef.current;
        document.body.dataset.muScreen = mu?.state.ui.screen ?? 'title';
        document.body.dataset.muPanel = mu?.state.ui.panel ?? 'none';
        document.body.dataset.muMap = mu?.state.character?.mapId ?? 'none';
        setStatusLabel(`MU ASCII, ${mu?.state.character?.name ?? 'title'}`);
      } else if (st.mode === 'launcher') {
        setStatusLabel(`DiskDeck ${st.launcher.screen} screen, ${st.launcher.selectedGenre} filter`);
      } else {
        setStatusLabel(`CRT pattern ${info.label}, ${cfg.maskType} mask`);
      }
    };

    const applyOSDSettingsToEngine = (osd: OSDState) => {
      const uniforms = computeCalibratedUniforms(osd.settings);
      engine.setConfig({
        gamma: uniforms.gamma,
        brightnessOffset: uniforms.brightnessOffset,
        contrastGain: uniforms.contrastGain,
        rgbGain: uniforms.rgbGain,
        saturation: uniforms.saturation,
        sharpness: uniforms.sharpness,
        moireReduction: uniforms.moireReduction,
        rasterOffset: uniforms.rasterOffset,
        rasterScale: uniforms.rasterScale,
        pincushion: uniforms.pincushion,
        hTrapezoid: uniforms.hTrapezoid,
        vTrapezoid: uniforms.vTrapezoid,
        hParallelogram: uniforms.hParallelogram,
        rotationRad: uniforms.rotationRad,
      });
    };

    const redrawOSDOverlay = (nowMs: number) => {
      const osd = stateRef.current.osd;
      const stats = engine.getStats();
      const cfg = engine.getConfig();
      if (osd.isOpen) {
        const osdCanvas = osdRenderer.render(osd, {
          sourceWidth: stats.sourceWidth,
          sourceHeight: stats.sourceHeight,
          scanlineCount: cfg.scanlineCount,
          maskType: cfg.maskType,
          nowMs,
        });
        engine.setOsdCanvas(osdCanvas, true);
      } else {
        osdRenderer.clear();
        engine.setOsdCanvas(osdRenderer.canvas, false);
      }
    };

    const redrawLauncherSource = (nowMs: number) => {
      const texCanvas = launcherRenderer.render(stateRef.current.launcher, nowMs);
      engine.setSource(texCanvas);
    };

    const dispatchOSD = (action: OSDAction) => {
      const prevSettings = stateRef.current.osd.settings;
      const nextOsd = osdReducer(stateRef.current.osd, action);
      stateRef.current.osd = nextOsd;

      if (nextOsd.settings !== prevSettings) {
        saveOSDSettings(nextOsd.settings);
        applyOSDSettingsToEngine(nextOsd);
      }

      redrawOSDOverlay(action.nowMs);
      stateRef.current.dirtyFrames = Math.max(
        stateRef.current.dirtyFrames,
        action.type === 'OPEN' || action.type === 'TOGGLE_OPEN' ? 4 : 3
      );
      syncAria();
    };

    const applyPattern = (id: TestPatternId, resetPersist = true) => {
      stateRef.current.pattern = id;
      stateRef.current.mode = 'pattern';
      engine.setPatternId(id);
      if (resetPersist) {
        engine.resetPersistence();
      }
      const texCanvas = patternRenderer.render(id, performance.now() * 0.001);
      engine.setSource(texCanvas);
      stateRef.current.dirtyFrames = 4;
      syncAria();
    };

    const launchAquarium = (nowMs = performance.now(), initialPanel?: AquariumPanel | null) => {
      if (!aquariumRef.current) {
        aquariumRef.current = new AquariumController(Date.now(), nowMs);
      }
      if (initialPanel) {
        aquariumRef.current.openPanel(initialPanel, Date.now());
      }
      stateRef.current.mode = 'aquarium';
      engine.resetPersistence();
      const aqCanvas = aquariumRef.current.renderNow(Date.now());
      engine.setSource(aqCanvas);
      stateRef.current.dirtyFrames = 4;
      syncAria();
    };

    const launchMuAscii = (
      nowMs = performance.now(),
      autoStart = false,
      initialPanel?: MuPanel | null
    ) => {
      if (!muRef.current) {
        muRef.current = new MuAsciiController(Date.now(), nowMs);
      }
      if (autoStart && !muRef.current.state.character) {
        muRef.current.quickStartHero();
      }
      if (initialPanel && muRef.current.state.character) {
        muRef.current.openPanel(initialPanel, Date.now());
      }
      stateRef.current.mode = 'mu-ascii';
      engine.resetPersistence();
      const muCanvas = muRef.current.renderNow(Date.now());
      engine.setSource(muCanvas);
      stateRef.current.dirtyFrames = 4;
      syncAria();
    };

    const setMode = (mode: 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii', nowMs = performance.now()) => {
      if (mode === 'aquarium') {
        launchAquarium(nowMs);
        return;
      }
      if (mode === 'mu-ascii') {
        launchMuAscii(nowMs);
        return;
      }
      stateRef.current.mode = mode;
      engine.resetPersistence();
      if (mode === 'launcher') {
        stateRef.current.launcher = {
          ...stateRef.current.launcher,
          config: { ...stateRef.current.launcher.config, testPatternActive: false },
        };
        redrawLauncherSource(nowMs);
      } else {
        applyPattern(stateRef.current.pattern, true);
        return;
      }
      stateRef.current.dirtyFrames = 4;
      syncAria();
    };

    const dispatchLauncher = (action: LauncherAction) => {
      const prev = stateRef.current.launcher;
      const next = launcherReducer(prev, action);
      stateRef.current.launcher = next;

      if (next.games !== prev.games) {
        saveGameStats(next.games);
      }
      if (next.config !== prev.config) {
        saveLauncherConfig(next.config);
        if (next.config.testPatternActive && !prev.config.testPatternActive) {
          stateRef.current.launcher = {
            ...next,
            screen: 'library',
            config: { ...next.config, testPatternActive: false },
          };
          applyPattern(stateRef.current.pattern, true);
          return;
        }
      }

      // Direct launch of built-in ASCII Aquarium inside the CRT!
      if (
        next.screen === 'launch' &&
        next.launchedGame?.launchTarget === 'builtin-aquarium'
      ) {
        stateRef.current.launcher = { ...next, screen: 'library', activeLaunch: null };
        launchAquarium('nowMs' in action ? action.nowMs : performance.now());
        return;
      }

      // Direct launch of built-in MU ASCII inside the CRT!
      if (
        next.screen === 'launch' &&
        next.launchedGame?.launchTarget === 'builtin-mu-ascii'
      ) {
        stateRef.current.launcher = { ...next, screen: 'library', activeLaunch: null };
        launchMuAscii('nowMs' in action ? action.nowMs : performance.now());
        return;
      }

      if (stateRef.current.mode === 'launcher') {
        redrawLauncherSource('nowMs' in action ? action.nowMs : performance.now());
        stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
      }
      syncAria();
    };

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      engine.resize(rect.width, rect.height);
      stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 2);
    };

    updateSize();
    applyOSDSettingsToEngine(stateRef.current.osd);
    if (initialMode === 'pattern') {
      applyPattern(initial.pattern, true);
    } else if (initialMode === 'aquarium') {
      launchAquarium(startNow, aquariumPanelParam);
    } else if (initialMode === 'mu-ascii') {
      launchMuAscii(startNow, autoStartParam, muPanelParam);
    } else {
      redrawLauncherSource(startNow);
      syncAria();
    }
    redrawOSDOverlay(startNow);

    // Expose headless control handle for automated evaluation
    window.__CRT_TEST__ = {
      setPattern: (id: TestPatternId) => {
        applyPattern(id, true);
        if (isSw) {
          engine.renderFrame(performance.now(), true);
        }
      },
      getPattern: () => stateRef.current.pattern,
      setConfig: (partial: Partial<CRTConfig>) => {
        engine.setConfig(partial);
        stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
        syncAria();
        if (isSw) {
          engine.renderFrame(performance.now(), false);
        }
      },
      getConfig: () => engine.getConfig(),
      setAnimated: (animated: boolean) => {
        stateRef.current.animated = animated;
      },
      triggerDegauss: () => {
        engine.triggerDegauss();
        stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 45);
      },
      getStats: () => engine.getStats(),
      listPatterns: () => [...TEST_PATTERNS],
      toggleOSD: () => {
        dispatchOSD({ type: 'TOGGLE_OPEN', nowMs: performance.now() });
      },
      openOSDCategory: (categoryId: string, enterPanel = true) => {
        dispatchOSD({
          type: 'SELECT_CATEGORY',
          categoryId: categoryId as OSDCategoryId,
          enterPanel,
          nowMs: performance.now() - 200,
        });
      },
      getOSDState: () => stateRef.current.osd,
      setOSDTimeoutEnabled: (enabled: boolean) => {
        stateRef.current.osdTimeoutEnabled = enabled;
      },
      setMode: (mode: 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii') => {
        setMode(mode, performance.now());
      },
      getMode: () => stateRef.current.mode,
      setLauncherScreen: (screen: string) => {
        if (!VALID_LAUNCHER_SCREENS.has(screen)) return;
        const nowMs = performance.now();
        stateRef.current.mode = 'launcher';
        dispatchLauncher({ type: 'OPEN_SCREEN', screen: screen as LauncherScreen, nowMs });
        if (screen === 'boot') {
          stateRef.current.launcher = {
            ...stateRef.current.launcher,
            bootProgress: 0.72,
            bootStartMs: nowMs - 1580,
          };
          redrawLauncherSource(nowMs);
        }
      },
      setLauncherTheme: (theme: string) => {
        if (!LAUNCHER_THEMES.some((t) => t.id === theme)) return;
        dispatchLauncher({
          type: 'SET_CONFIG',
          partial: { theme: theme as LauncherThemeId },
          nowMs: performance.now(),
        });
      },
      skipBoot: () => {
        dispatchLauncher({ type: 'SKIP_BOOT', nowMs: performance.now() });
      },
      getLauncherState: () => stateRef.current.launcher,
      openAquariumPanel: (panel: string) => {
        if (!aquariumRef.current) launchAquarium(performance.now());
        aquariumRef.current?.openPanel(panel as AquariumPanel, Date.now());
        if (aquariumRef.current) {
          engine.setSource(aquariumRef.current.canvas);
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
        }
        syncAria();
      },
      getAquariumState: () => aquariumRef.current?.state ?? null,
      openMuPanel: (panel: string) => {
        if (!muRef.current) launchMuAscii(performance.now(), true);
        if (muRef.current && !muRef.current.state.character) {
          muRef.current.quickStartHero();
        }
        muRef.current?.openPanel(panel as MuPanel, Date.now());
        if (muRef.current) {
          engine.setSource(muRef.current.canvas);
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
        }
        syncAria();
      },
      getMuState: () => muRef.current?.state ?? null,
    };

    let rafId = 0;
    let swTimerId: number | null = null;
    let unmounted = false;

    const tick = (now: number) => {
      if (unmounted) return;
      const st = stateRef.current;

      // Auto-close OSD after inactivity when enabled
      if (
        st.osd.isOpen &&
        st.osdTimeoutEnabled &&
        now - st.osd.lastActivityMs > OSD_AUTO_CLOSE_MS
      ) {
        dispatchOSD({ type: 'CLOSE', nowMs: now });
      }

      // Expire transient OSD green-bar status feedback cleanly
      if (
        st.osd.isOpen &&
        st.osd.feedback &&
        now >= st.osd.feedbackUntilMs
      ) {
        st.osd = { ...st.osd, feedback: null, feedbackUntilMs: 0 };
        redrawOSDOverlay(now);
        st.dirtyFrames = Math.max(st.dirtyFrames, 2);
      }

      // Advance DiskDeck startup animation smoothly (unless held via ?bootHold=1)
      if (st.mode === 'launcher' && st.launcher.screen === 'boot' && !bootHoldParam) {
        const nextBoot = launcherReducer(st.launcher, { type: 'TICK_BOOT', nowMs: now });
        st.launcher = nextBoot;
        redrawLauncherSource(now);
        st.dirtyFrames = Math.max(st.dirtyFrames, 2);
        if (nextBoot.screen !== 'boot') {
          syncAria();
        }
      }

      // Expire transient launcher status line messages
      if (
        st.mode === 'launcher' &&
        st.launcher.statusMessage &&
        now >= st.launcher.statusMessageUntilMs
      ) {
        st.launcher = launcherReducer(st.launcher, { type: 'CLEAR_STATUS' });
        redrawLauncherSource(now);
        st.dirtyFrames = Math.max(st.dirtyFrames, 2);
      }

      // Refresh blinking VGA cursor on text-entry screens (~460ms cadence)
      if (
        st.mode === 'launcher' &&
        (st.launcher.screen === 'search' || st.launcher.screen === 'dos-prompt')
      ) {
        const phase = Math.floor(now / 460) % 2;
        if (phase !== st.lastBlinkPhase) {
          st.lastBlinkPhase = phase;
          redrawLauncherSource(now);
          st.dirtyFrames = Math.max(st.dirtyFrames, 2);
        }
      }

      // Step live ASCII Aquarium or MU ASCII when active and tab is visible
      if (st.mode === 'aquarium' && aquariumRef.current && !document.hidden) {
        aquariumRef.current.tick(Date.now(), now);
        engine.setSource(aquariumRef.current.canvas);
        engine.renderFrame(now, true);
      } else if (st.mode === 'mu-ascii' && muRef.current && !document.hidden) {
        muRef.current.tick(Date.now(), now);
        engine.setSource(muRef.current.canvas);
        engine.renderFrame(now, true);
      } else if (st.mode === 'pattern' && st.animated) {
        const texCanvas = patternRenderer.render(st.pattern, now * 0.001);
        engine.setSource(texCanvas);
        engine.renderFrame(now, true);
      } else if (st.dirtyFrames > 0 || engine.isDegaussing()) {
        engine.renderFrame(now, false);
        if (st.dirtyFrames > 0) st.dirtyFrames--;
      }

      if (isSw) {
        swTimerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, st.mode === 'aquarium' ? 900 : st.mode === 'mu-ascii' ? 1100 : st.animated || st.launcher.screen === 'boot' ? 140 : 120);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    // Draw first complete frame immediately
    engine.renderFrame(performance.now(), true);
    rafId = requestAnimationFrame(tick);

    const onResize = () => updateSize();
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      const now = performance.now();

      // CTRL + O always toggles the authentic monitor firmware OSD (highest priority, ignore repeat)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        dispatchOSD({ type: 'TOGGLE_OPEN', nowMs: now });
        return;
      }

      // CTRL + SHIFT + T switches between DiskDeck MS-DOS Hub and Phase 1 CRT test patterns
      if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        setMode(stateRef.current.mode === 'launcher' ? 'pattern' : 'launcher', now);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // When OSD is open, route navigation keys exclusively to the monitor firmware
      if (stateRef.current.osd.isOpen) {
        switch (e.key) {
          case 'Escape':
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;
            dispatchOSD({ type: 'BACK_OR_CLOSE', nowMs: now });
            return;
          case 'Enter':
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;
            dispatchOSD({ type: 'ENTER', nowMs: now });
            return;
          case 'ArrowLeft':
            e.preventDefault();
            e.stopPropagation();
            dispatchOSD({ type: 'NAV_LEFT', nowMs: now });
            return;
          case 'ArrowRight':
            e.preventDefault();
            e.stopPropagation();
            dispatchOSD({ type: 'NAV_RIGHT', nowMs: now });
            return;
          case 'ArrowUp':
            e.preventDefault();
            e.stopPropagation();
            dispatchOSD({ type: 'NAV_UP', nowMs: now });
            return;
          case 'ArrowDown':
            e.preventDefault();
            e.stopPropagation();
            dispatchOSD({ type: 'NAV_DOWN', nowMs: now });
            return;
          default:
            return;
        }
      }

      // Route keys to ASCII Aquarium when active
      if (stateRef.current.mode === 'aquarium' && aquariumRef.current) {
        if (
          e.key.startsWith('Arrow') ||
          e.key === 'Tab' ||
          e.key === ' ' ||
          e.key === 'Enter' ||
          e.key === 'Escape'
        ) {
          e.preventDefault();
        }
        const res = aquariumRef.current.handleKey(e.key, Date.now(), e.shiftKey);
        if (res === 'exit-to-hub') {
          setMode('launcher', now);
          return;
        }
        engine.setSource(aquariumRef.current.canvas);
        stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 2);
        syncAria();
        return;
      }

      // Route keys to MU ASCII when active
      if (stateRef.current.mode === 'mu-ascii' && muRef.current) {
        if (
          e.key.startsWith('Arrow') ||
          e.key === 'Tab' ||
          e.key === ' ' ||
          e.key === 'Enter' ||
          e.key === 'Escape' ||
          e.key === 'Backspace' ||
          e.key === 'Delete'
        ) {
          e.preventDefault();
        }
        const res = muRef.current.handleKey(e.key, Date.now(), e.shiftKey);
        if (res === 'exit-to-hub') {
          setMode('launcher', now);
          return;
        }
        engine.setSource(muRef.current.canvas);
        stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 2);
        syncAria();
        return;
      }

      // Route keys to MS-DOS Gaming Hub when active
      if (stateRef.current.mode === 'launcher') {
        switch (e.key) {
          case 'F1':
            e.preventDefault();
            dispatchLauncher({ type: 'OPEN_SCREEN', screen: 'help', nowMs: now });
            return;
          case 'F2':
            e.preventDefault();
            dispatchLauncher({ type: 'OPEN_SCREEN', screen: 'sort', nowMs: now });
            return;
          case 'F3':
            e.preventDefault();
            dispatchLauncher({ type: 'OPEN_SCREEN', screen: 'search', nowMs: now });
            return;
          case 'F5':
            e.preventDefault();
            dispatchLauncher({ type: 'REFRESH_LIBRARY', nowMs: now });
            return;
          case 'F10':
            e.preventDefault();
            dispatchLauncher({ type: 'OPEN_SCREEN', screen: 'exit', nowMs: now });
            return;
          case 'ArrowUp':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_UP', nowMs: now });
            return;
          case 'ArrowDown':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_DOWN', nowMs: now });
            return;
          case 'ArrowLeft':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_LEFT', nowMs: now });
            return;
          case 'ArrowRight':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_RIGHT', nowMs: now });
            return;
          case 'Tab':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_TAB', shift: e.shiftKey, nowMs: now });
            return;
          case 'Enter':
            e.preventDefault();
            if (e.repeat) return;
            dispatchLauncher({ type: 'KEY_ENTER', nowMs: now });
            return;
          case 'Escape':
            e.preventDefault();
            if (e.repeat) return;
            dispatchLauncher({ type: 'KEY_ESC', nowMs: now });
            return;
          case 'Backspace':
            e.preventDefault();
            dispatchLauncher({ type: 'KEY_BACKSPACE', nowMs: now });
            return;
          default:
            if (e.key.length === 1 && e.key >= ' ' && e.key <= '~') {
              if (stateRef.current.launcher.screen === 'boot' || stateRef.current.launcher.screen === 'search') {
                e.preventDefault();
              }
              dispatchLauncher({ type: 'KEY_CHAR', char: e.key, nowMs: now });
            }
            return;
        }
      }

      // Pattern mode shortcuts (Phase 1 CRT diagnostics)
      if (e.key === 'Escape') {
        e.preventDefault();
        setMode('launcher', now);
        return;
      }

      const mapped = getPatternByKey(e.key);
      if (mapped) {
        e.preventDefault();
        applyPattern(mapped, true);
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case ' ':
          e.preventDefault();
          applyPattern(stepPattern(stateRef.current.pattern, 1), true);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          applyPattern(stepPattern(stateRef.current.pattern, -1), true);
          break;
        case 'm':
        case 'M': {
          const nextMask = stepMask(engine.getConfig().maskType);
          engine.setConfig({ maskType: nextMask });
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
          syncAria();
          break;
        }
        case 'z':
        case 'Z': {
          const cur = engine.getConfig().zoom;
          const nextZoom = cur < 1.5 ? 2.4 : cur < 3.2 ? 3.8 : 1.0;
          engine.setConfig({ zoom: nextZoom, panX: 0, panY: 0 });
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
          syncAria();
          break;
        }
        case 'a':
        case 'A':
          stateRef.current.animated = !stateRef.current.animated;
          break;
        case 'd':
        case 'D':
          engine.triggerDegauss();
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 45);
          break;
        case 'r':
        case 'R':
          engine.setConfig({ zoom: 1.0, panX: 0.0, panY: 0.0 });
          stateRef.current.dirtyFrames = Math.max(stateRef.current.dirtyFrames, 3);
          syncAria();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      unmounted = true;
      cancelAnimationFrame(rafId);
      if (swTimerId !== null) clearTimeout(swTimerId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown, true);
      delete window.__CRT_TEST__;
      aquariumRef.current?.saveNow();
      aquariumRef.current = null;
      muRef.current?.saveNow();
      muRef.current = null;
      engine.dispose();
      engineRef.current = null;
      patternRendererRef.current = null;
      launcherRendererRef.current = null;
      osdRendererRef.current = null;
    };
  }, []);

  if (webglError) {
    return (
      <main className="w-screen h-screen bg-black text-neutral-300 flex items-center justify-center p-8">
        <p className="text-sm font-mono">{webglError}</p>
      </main>
    );
  }

  return (
    <main className="w-screen h-screen bg-black overflow-hidden relative">
      <div ref={containerRef} className="w-full h-full bg-black" />
      <span className="sr-only" aria-live="polite">
        {statusLabel}
      </span>
    </main>
  );
}
