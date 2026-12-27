import { FOOD_LIST, MEDICINE_PRICE, THEME_DEFS } from './catalog';
import { getDecorationArt } from './fishArt';
import { AquariumRenderer, SHOP_CATEGORIES } from './renderer';
import {
  administerMedicineAction,
  applyOfflineProgression,
  cleanFilterAction,
  cleanGlassAction,
  clearAquariumSave,
  createInitialAquariumState,
  feedAquarium,
  getShopEntries,
  loadAquariumSave,
  markFishInspected,
  moveDecorOrPlantAtCursor,
  refillAutoFeederAction,
  saveAquariumData,
  stepAquariumSimulation,
  toggleDecorAtCursor,
  vacuumWasteAction,
  waterChangeAction,
} from './simulation';
import type { AquariumPanel, AquariumState } from './types';

export class AquariumController {
  readonly state: AquariumState;
  readonly renderer: AquariumRenderer;
  private lastTickPerfMs = 0;
  private lastSaveWallMs = 0;

  constructor(nowWallMs = Date.now(), nowPerfMs = performance.now()) {
    const saved = loadAquariumSave(nowWallMs);
    this.state = createInitialAquariumState(saved ?? undefined, nowWallMs);
    if (saved) {
      applyOfflineProgression(this.state, nowWallMs);
    }
    this.renderer = new AquariumRenderer();
    this.lastTickPerfMs = nowPerfMs;
    this.lastSaveWallMs = nowWallMs;
    saveAquariumData(this.state.data);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.canvas;
  }

  tick(nowWallMs = Date.now(), nowPerfMs = performance.now()): boolean {
    const dt = Math.min(0.25, Math.max(0, (nowPerfMs - this.lastTickPerfMs) / 1000));
    this.lastTickPerfMs = nowPerfMs;

    if (!this.state.data.paused) {
      stepAquariumSimulation(this.state, dt, nowWallMs);
    }

    // Periodic autosave every 15s while open
    if (nowWallMs - this.lastSaveWallMs >= 15000) {
      this.saveNow();
      this.lastSaveWallMs = nowWallMs;
    }

    this.renderer.render(this.state, nowWallMs);
    return !this.state.data.paused;
  }

  renderNow(nowWallMs = Date.now()): HTMLCanvasElement {
    return this.renderer.render(this.state, nowWallMs);
  }

  saveNow(): void {
    this.state.data.lastSimTimestampMs = Date.now();
    saveAquariumData(this.state.data);
  }

  openPanel(panel: AquariumPanel, nowWallMs = Date.now()): void {
    this.state.ui.panel = panel;
    this.state.ui.resetConfirmArmed = false;
    if (panel === 'fish') {
      this.state.ui.selectedFishIndex = Math.min(
        this.state.ui.selectedFishIndex,
        Math.max(0, this.state.data.fish.length - 1)
      );
      markFishInspected(this.state, nowWallMs);
      this.saveNow();
    }
    this.renderNow(nowWallMs);
  }

  /**
   * Handles keyboard events. Returns 'exit-to-hub' when the user confirms exiting.
   */
  handleKey(key: string, nowWallMs = Date.now(), shiftKey = false): 'consumed' | 'exit-to-hub' {
    const ui = this.state.ui;
    const lower = key.length === 1 ? key.toLowerCase() : key;

    // Exit confirmation dialog
    if (ui.panel === 'exit-confirm') {
      if (lower === 'y' || key === 'Enter') {
        this.saveNow();
        return 'exit-to-hub';
      }
      if (lower === 'n' || key === 'Escape') {
        ui.panel = 'none';
        this.renderNow(nowWallMs);
        return 'consumed';
      }
      return 'consumed';
    }

    // ESC closes active sub-panel or opens exit confirmation from tank view
    if (key === 'Escape') {
      if (ui.panel !== 'none') {
        ui.panel = 'none';
        ui.resetConfirmArmed = false;
      } else {
        ui.panel = 'exit-confirm';
      }
      this.renderNow(nowWallMs);
      return 'consumed';
    }

    // Global hotkeys when on main tank view
    if (ui.panel === 'none') {
      switch (lower) {
        case 'f':
          this.openPanel('feed', nowWallMs);
          return 'consumed';
        case 'c':
          this.openPanel('clean', nowWallMs);
          return 'consumed';
        case 'i':
          this.openPanel('fish', nowWallMs);
          return 'consumed';
        case 's':
          this.openPanel('shop', nowWallMs);
          return 'consumed';
        case 'e':
          this.openPanel('equip', nowWallMs);
          return 'consumed';
        case 'd':
          this.openPanel('decor', nowWallMs);
          return 'consumed';
        case 'k':
          this.openPanel('tasks', nowWallMs);
          return 'consumed';
        case 't':
          this.openPanel('settings', nowWallMs);
          return 'consumed';
        case 'm':
          administerMedicineAction(this.state, nowWallMs);
          this.saveNow();
          this.renderNow(nowWallMs);
          return 'consumed';
        case 'p':
          this.state.data.paused = !this.state.data.paused;
          this.state.ui.statusMessage = this.state.data.paused ? 'Simulation paused' : 'Simulation resumed';
          this.state.ui.statusUntilMs = nowWallMs + 2200;
          this.saveNow();
          this.renderNow(nowWallMs);
          return 'consumed';
        default:
          return 'consumed';
      }
    }

    // Panel-specific controls
    switch (ui.panel) {
      case 'feed':
        if (key === 'ArrowUp') ui.feedFoodIndex = (ui.feedFoodIndex - 1 + FOOD_LIST.length) % FOOD_LIST.length;
        else if (key === 'ArrowDown') ui.feedFoodIndex = (ui.feedFoodIndex + 1) % FOOD_LIST.length;
        else if (key === 'ArrowLeft') ui.feedQtyIndex = (ui.feedQtyIndex + 2) % 3;
        else if (key === 'ArrowRight') ui.feedQtyIndex = (ui.feedQtyIndex + 1) % 3;
        else if (key === 'Enter') {
          const ok = feedAquarium(this.state, FOOD_LIST[ui.feedFoodIndex].id, ui.feedQtyIndex, nowWallMs);
          if (ok) {
            this.saveNow();
            ui.panel = 'none';
          }
        }
        break;

      case 'clean':
        if (key === 'ArrowUp') ui.cleanCursor = (ui.cleanCursor + 4) % 5;
        else if (key === 'ArrowDown') ui.cleanCursor = (ui.cleanCursor + 1) % 5;
        else if (key === 'Enter') {
          if (ui.cleanCursor === 0) cleanGlassAction(this.state, nowWallMs);
          else if (ui.cleanCursor === 1) vacuumWasteAction(this.state, nowWallMs);
          else if (ui.cleanCursor === 2) waterChangeAction(this.state, nowWallMs);
          else if (ui.cleanCursor === 3) cleanFilterAction(this.state, nowWallMs);
          else administerMedicineAction(this.state, nowWallMs);
          this.saveNow();
        }
        break;

      case 'fish':
        if (key === 'ArrowLeft' || key === 'ArrowUp') {
          ui.selectedFishIndex =
            (ui.selectedFishIndex - 1 + this.state.data.fish.length) %
            Math.max(1, this.state.data.fish.length);
        } else if (key === 'ArrowRight' || key === 'ArrowDown') {
          ui.selectedFishIndex =
            (ui.selectedFishIndex + 1) % Math.max(1, this.state.data.fish.length);
        } else if (lower === 'm') {
          administerMedicineAction(this.state, nowWallMs);
          this.saveNow();
        }
        break;

      case 'shop': {
        const catIdx = SHOP_CATEGORIES.findIndex((c) => c.id === ui.shopCategory);
        const entries = getShopEntries(this.state, ui.shopCategory, nowWallMs);
        if (key === 'ArrowLeft') {
          ui.shopCategory = SHOP_CATEGORIES[(catIdx - 1 + SHOP_CATEGORIES.length) % SHOP_CATEGORIES.length].id;
          ui.shopCursor = 0;
          ui.shopScroll = 0;
        } else if (key === 'ArrowRight') {
          ui.shopCategory = SHOP_CATEGORIES[(catIdx + 1) % SHOP_CATEGORIES.length].id;
          ui.shopCursor = 0;
          ui.shopScroll = 0;
        } else if (key === 'ArrowUp') {
          ui.shopCursor = Math.max(0, ui.shopCursor - 1);
          if (ui.shopCursor < ui.shopScroll) ui.shopScroll = ui.shopCursor;
        } else if (key === 'ArrowDown') {
          ui.shopCursor = Math.min(Math.max(0, entries.length - 1), ui.shopCursor + 1);
          if (ui.shopCursor >= ui.shopScroll + 10) ui.shopScroll = ui.shopCursor - 9;
        } else if (key === 'Enter' && entries[ui.shopCursor]) {
          if (entries[ui.shopCursor].buyAction()) {
            this.saveNow();
          }
        }
        break;
      }

      case 'equip':
        if (key === 'ArrowUp') ui.equipCursor = (ui.equipCursor + 6) % 7;
        else if (key === 'ArrowDown') ui.equipCursor = (ui.equipCursor + 1) % 7;
        else if (lower === 'r') {
          refillAutoFeederAction(this.state, nowWallMs);
          this.saveNow();
        } else if (lower === 's') {
          ui.shopCategory = 'equip';
          ui.shopCursor = 0;
          ui.shopScroll = 0;
          ui.panel = 'shop';
        }
        break;

      case 'decor': {
        const total = this.state.data.decorations.length + this.state.data.plants.length;
        if (key === 'ArrowUp' && total > 0) ui.decorCursor = (ui.decorCursor - 1 + total) % total;
        else if (key === 'ArrowDown' && total > 0) ui.decorCursor = (ui.decorCursor + 1) % total;
        else if ((key === 'Enter' || lower === 'm') && total > 0) {
          ui.panel = 'decor-place';
          ui.statusMessage = null;
        } else if ((key === 'Enter' || lower === 'm') && total === 0) {
          ui.statusMessage = 'Buy plants or decor in Shop (S) first';
          ui.statusUntilMs = nowWallMs + 2200;
        } else if (lower === 'v' || key === ' ') {
          if (toggleDecorAtCursor(this.state, nowWallMs)) this.saveNow();
        } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && total > 0) {
          ui.panel = 'decor-place';
          ui.statusMessage = null;
          const step = shiftKey ? 4 : 1;
          const delta = key === 'ArrowLeft' ? -step : step;
          const curDec = this.state.data.decorations[ui.decorCursor];
          const w = curDec ? getDecorationArt(curDec.type)[0]?.chars.length ?? 12 : 1;
          if (moveDecorOrPlantAtCursor(this.state, delta, w)) this.saveNow();
        }
        break;
      }

      case 'decor-place': {
        const total = this.state.data.decorations.length + this.state.data.plants.length;
        if (total === 0) {
          ui.panel = 'none';
          break;
        }
        if (key === 'ArrowUp') {
          ui.decorCursor = (ui.decorCursor - 1 + total) % total;
        } else if (key === 'ArrowDown') {
          ui.decorCursor = (ui.decorCursor + 1) % total;
        } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
          const step = shiftKey ? 4 : 1;
          const delta = key === 'ArrowLeft' ? -step : step;
          const curDec = this.state.data.decorations[ui.decorCursor];
          const w = curDec ? getDecorationArt(curDec.type)[0]?.chars.length ?? 12 : 1;
          if (moveDecorOrPlantAtCursor(this.state, delta, w)) this.saveNow();
        } else if (lower === 'v' || key === ' ') {
          if (toggleDecorAtCursor(this.state, nowWallMs)) this.saveNow();
        } else if (lower === 'd') {
          ui.panel = 'decor';
        } else if (key === 'Enter') {
          ui.panel = 'none';
          ui.statusMessage = 'Placement saved';
          ui.statusUntilMs = nowWallMs + 1800;
          this.saveNow();
        }
        break;
      }

      case 'settings':
        if (key === 'ArrowUp') {
          ui.settingsCursor = (ui.settingsCursor + 3) % 4;
          ui.resetConfirmArmed = false;
        } else if (key === 'ArrowDown') {
          ui.settingsCursor = (ui.settingsCursor + 1) % 4;
          ui.resetConfirmArmed = false;
        } else if (key === 'Enter' || key === 'ArrowLeft' || key === 'ArrowRight') {
          if (ui.settingsCursor === 0) {
            const owned = this.state.data.ownedThemes;
            const cur = owned.indexOf(this.state.data.theme);
            const delta = key === 'ArrowLeft' ? -1 : 1;
            const nextTheme = owned[(cur + delta + owned.length) % owned.length];
            this.state.data.theme = nextTheme;
            ui.statusMessage = `Theme: ${THEME_DEFS[nextTheme].name}`;
            ui.statusUntilMs = nowWallMs + 2200;
            this.saveNow();
          } else if (ui.settingsCursor === 1) {
            this.state.data.paused = !this.state.data.paused;
            this.saveNow();
          } else if (ui.settingsCursor === 2 && key === 'Enter') {
            if (this.state.data.coins >= MEDICINE_PRICE) {
              this.state.data.coins -= MEDICINE_PRICE;
              this.state.data.medicineCount++;
              ui.statusMessage = 'Purchased 1 Fish Tonic dose';
              ui.statusUntilMs = nowWallMs + 2200;
              this.saveNow();
            } else {
              ui.statusMessage = `Need ${MEDICINE_PRICE}c for Fish Tonic`;
              ui.statusUntilMs = nowWallMs + 2200;
            }
          } else if (ui.settingsCursor === 3 && key === 'Enter') {
            if (!ui.resetConfirmArmed) {
              ui.resetConfirmArmed = true;
            } else {
              clearAquariumSave();
              const fresh = createInitialAquariumState(undefined, nowWallMs);
              this.state.data = fresh.data;
              this.state.foodParticles = [];
              this.state.bubbles = fresh.bubbles;
              this.state.ambientParticles = fresh.ambientParticles;
              ui.resetConfirmArmed = false;
              ui.panel = 'none';
              ui.statusMessage = 'New starter aquarium created!';
              ui.statusUntilMs = nowWallMs + 3000;
              this.saveNow();
            }
          }
        }
        break;
    }

    this.renderNow(nowWallMs);
    return 'consumed';
  }
}
