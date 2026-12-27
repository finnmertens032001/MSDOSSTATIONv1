import { CLASS_LIST } from './classes';
import { MAP_ORDER } from './maps';
import { QUEST_DEFS } from './monsters';
import { MuAsciiRenderer } from './renderer';
import {
  adjustPendingStat,
  attemptEquipmentUpgrade,
  buyShopItem,
  claimQuestReward,
  confirmAttributeAllocation,
  createCharacterSave,
  createInitialMuState,
  enterCharacter,
  equipInventoryItem,
  getShopItemsForNpc,
  getUpgradeableItems,
  loadMuSaveBundle,
  movePlayer,
  openAttributePanel,
  persistActiveCharacter,
  pushLog,
  saveMuBundle,
  sellInventoryItem,
  stepMuSimulation,
  teleportToMap,
  transferVaultItem,
  triggerPlayerAttack,
  triggerPlayerSkill,
  unequipSlot,
  useInventoryItem,
  useQuickPotion,
} from './simulation';
import type { CharacterClassId, MuGameState, MuPanel, StatKey } from './types';
import { EQUIP_SLOT_ORDER } from './items';

const STAT_KEYS: readonly StatKey[] = ['str', 'agi', 'vit', 'ene'];

export class MuAsciiController {
  readonly state: MuGameState;
  readonly renderer: MuAsciiRenderer;
  private lastTickPerfMs = 0;
  private lastSaveWallMs = 0;

  constructor(nowWallMs = Date.now(), nowPerfMs = performance.now()) {
    const bundle = loadMuSaveBundle();
    this.state = createInitialMuState(bundle);
    this.renderer = new MuAsciiRenderer();
    this.lastTickPerfMs = nowPerfMs;
    this.lastSaveWallMs = nowWallMs;
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.canvas;
  }

  saveNow(): void {
    if (this.state.character) {
      persistActiveCharacter(this.state, Date.now());
    } else {
      saveMuBundle(this.state.save);
    }
  }

  renderNow(nowMs = Date.now()): HTMLCanvasElement {
    return this.renderer.render(this.state, nowMs);
  }

  tick(nowWallMs = Date.now(), nowPerfMs = performance.now()): void {
    const dt = Math.min(0.25, Math.max(0, (nowPerfMs - this.lastTickPerfMs) / 1000));
    this.lastTickPerfMs = nowPerfMs;

    stepMuSimulation(this.state, dt);

    if (nowWallMs - this.lastSaveWallMs >= 15000) {
      this.saveNow();
      this.lastSaveWallMs = nowWallMs;
    }

    this.renderer.render(this.state, nowWallMs);
  }

  openPanel(panel: MuPanel, nowWallMs = Date.now()): void {
    if (!this.state.character) return;
    if (panel === 'character') {
      openAttributePanel(this.state);
    } else {
      this.state.ui.panel = panel;
    }
    if (panel === 'upgrade') {
      this.state.ui.upgradeLastResult = null;
      this.state.ui.upgradeItemCursor = 0;
    }
    if (panel === 'map') {
      this.state.ui.mapCursor = Math.max(0, MAP_ORDER.indexOf(this.state.character.mapId));
    }
    this.renderNow(nowWallMs);
  }

  /**
   * Starts or resumes a hero directly (used by optional ?autostart=1 test URL).
   */
  quickStartHero(classId: CharacterClassId = 'dark-knight', name = 'Arthur'): void {
    const existing = this.state.save.slots[0];
    if (existing) {
      enterCharacter(this.state, existing);
    } else {
      const ch = createCharacterSave(0, name, classId);
      enterCharacter(this.state, ch);
      this.saveNow();
    }
    this.renderNow();
  }

  handleKey(key: string, nowWallMs = Date.now(), _shiftKey = false): 'consumed' | 'exit-to-hub' {
    const ui = this.state.ui;
    const lower = key.length === 1 ? key.toLowerCase() : key;

    // Exit confirmation dialog
    if (ui.screen === 'exit-confirm') {
      if (lower === 'y' || key === 'Enter') {
        this.saveNow();
        return 'exit-to-hub';
      }
      if (lower === 'n' || key === 'Escape') {
        ui.screen = this.state.character ? 'play' : 'title';
        this.renderNow(nowWallMs);
      }
      return 'consumed';
    }

    // ---- Title / Save Slot Screen ----
    if (ui.screen === 'title') {
      if (key === 'ArrowUp' || lower === 'w') {
        ui.titleCursor = (ui.titleCursor + 2) % 3;
      } else if (key === 'ArrowDown' || lower === 's') {
        ui.titleCursor = (ui.titleCursor + 1) % 3;
      } else if (key === 'Enter') {
        const existing = this.state.save.slots[ui.titleCursor];
        if (existing) {
          enterCharacter(this.state, existing);
        } else {
          ui.screen = 'create';
          ui.createName = `Hero${ui.titleCursor + 1}`;
          ui.createClassIndex = 0;
          ui.createFocus = 'class';
        }
      } else if (key === 'Delete') {
        this.state.save.slots[ui.titleCursor] = null;
        saveMuBundle(this.state.save);
      } else if (key === 'Escape') {
        this.saveNow();
        return 'exit-to-hub';
      }
      this.renderNow(nowWallMs);
      return 'consumed';
    }

    // ---- Character Creation Screen ----
    if (ui.screen === 'create') {
      if (key === 'Escape') {
        ui.screen = 'title';
      } else if (key === 'Tab') {
        ui.createFocus = ui.createFocus === 'class' ? 'name' : 'class';
      } else if (key === 'ArrowUp' && ui.createFocus === 'class') {
        ui.createClassIndex = (ui.createClassIndex - 1 + CLASS_LIST.length) % CLASS_LIST.length;
      } else if (key === 'ArrowDown' && ui.createFocus === 'class') {
        ui.createClassIndex = (ui.createClassIndex + 1) % CLASS_LIST.length;
      } else if (key === 'Backspace' && ui.createFocus === 'name') {
        ui.createName = ui.createName.slice(0, -1);
      } else if (key === 'Enter') {
        const cls = CLASS_LIST[ui.createClassIndex] ?? CLASS_LIST[0];
        const ch = createCharacterSave(ui.titleCursor, ui.createName, cls.id, nowWallMs);
        enterCharacter(this.state, ch);
        this.saveNow();
      } else if (key.length === 1 && /[a-zA-Z0-9 ]/.test(key) && ui.createFocus === 'name') {
        if (ui.createName.length < 12) ui.createName += key;
      } else if (key.length === 1 && /[1-4]/.test(key) && ui.createFocus === 'class') {
        ui.createClassIndex = Number(key) - 1;
      }
      this.renderNow(nowWallMs);
      return 'consumed';
    }

    const ch = this.state.character;
    if (!ch) return 'consumed';

    // ---- Active Modal Panels ----
    if (ui.panel !== 'none') {
      if (key === 'Escape') {
        ui.panel = 'none';
        this.saveNow();
        this.renderNow(nowWallMs);
        return 'consumed';
      }

      const res = this.handlePanelKey(key, lower, nowWallMs);
      this.saveNow();
      this.renderNow(nowWallMs);
      return res;
    }

    // ---- Active World Play ----
    switch (lower) {
      case 'arrowup':
      case 'w':
        movePlayer(this.state, 0, -1);
        break;
      case 'arrowdown':
      case 's':
        movePlayer(this.state, 0, 1);
        break;
      case 'arrowleft':
      case 'a':
        movePlayer(this.state, -1, 0);
        break;
      case 'arrowright':
      case 'd':
        movePlayer(this.state, 1, 0);
        break;
      case ' ':
        triggerPlayerAttack(this.state);
        break;
      case '1':
        triggerPlayerSkill(this.state, 0);
        break;
      case '2':
        triggerPlayerSkill(this.state, 1);
        break;
      case 'p':
        useQuickPotion(this.state, 'potion-hp');
        break;
      case 'o':
        useQuickPotion(this.state, 'potion-mp');
        break;
      case 'i':
        ui.panel = 'inventory';
        ui.invCursor = Math.min(ui.invCursor, Math.max(0, ch.inventory.length - 1));
        break;
      case 'c':
        openAttributePanel(this.state);
        break;
      case 'e':
        ui.panel = 'equipment';
        break;
      case 'm':
      case 't':
        ui.panel = 'map';
        ui.mapCursor = Math.max(0, MAP_ORDER.indexOf(ch.mapId));
        break;
      case 'q':
        ui.panel = 'quests';
        break;
      case 'escape':
        ui.panel = 'menu';
        ui.menuCursor = 0;
        break;
      default:
        break;
    }

    this.renderNow(nowWallMs);
    return 'consumed';
  }

  private handlePanelKey(key: string, lower: string, _nowWallMs: number): 'consumed' | 'exit-to-hub' {
    const ch = this.state.character;
    if (!ch) return 'consumed';
    const ui = this.state.ui;

    switch (ui.panel) {
      case 'character':
        if (key === 'ArrowUp' || lower === 'w') ui.charCursor = (ui.charCursor + 5) % 6;
        else if (key === 'ArrowDown' || lower === 's') ui.charCursor = (ui.charCursor + 1) % 6;
        else if ((key === 'ArrowRight' || lower === 'd') && ui.charCursor < 4) {
          adjustPendingStat(this.state, STAT_KEYS[ui.charCursor], 1);
        } else if ((key === 'ArrowLeft' || lower === 'a') && ui.charCursor < 4) {
          adjustPendingStat(this.state, STAT_KEYS[ui.charCursor], -1);
        } else if (key === 'Enter') {
          if (ui.charCursor < 4) {
            adjustPendingStat(this.state, STAT_KEYS[ui.charCursor], 1);
          } else if (ui.charCursor === 4) {
            confirmAttributeAllocation(this.state);
          } else if (ui.charCursor === 5) {
            ui.pendingStats = { ...ch.stats };
            ui.pendingSpent = 0;
          }
        }
        break;

      case 'inventory':
        if (key === 'ArrowUp' || lower === 'w') {
          ui.invCursor = Math.max(0, ui.invCursor - 1);
          if (ui.invCursor < ui.invScroll) ui.invScroll = ui.invCursor;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.invCursor = Math.min(Math.max(0, ch.inventory.length - 1), ui.invCursor + 1);
          if (ui.invCursor >= ui.invScroll + 14) ui.invScroll = ui.invCursor - 13;
        } else if (key === 'Enter') {
          useInventoryItem(this.state, ui.invCursor);
          ui.invCursor = Math.min(ui.invCursor, Math.max(0, ch.inventory.length - 1));
        } else if (lower === 'e') {
          ui.panel = 'equipment';
        }
        break;

      case 'equipment':
        if (key === 'ArrowUp' || lower === 'w') {
          ui.equipCursor = (ui.equipCursor - 1 + EQUIP_SLOT_ORDER.length) % EQUIP_SLOT_ORDER.length;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.equipCursor = (ui.equipCursor + 1) % EQUIP_SLOT_ORDER.length;
        } else if (key === 'Enter') {
          unequipSlot(this.state, EQUIP_SLOT_ORDER[ui.equipCursor]);
        } else if (lower === 'i') {
          ui.panel = 'inventory';
        }
        break;

      case 'map':
        if (key === 'ArrowUp' || lower === 'w') {
          ui.mapCursor = (ui.mapCursor - 1 + MAP_ORDER.length) % MAP_ORDER.length;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.mapCursor = (ui.mapCursor + 1) % MAP_ORDER.length;
        } else if (key === 'Enter') {
          teleportToMap(this.state, MAP_ORDER[ui.mapCursor]);
        }
        break;

      case 'shop': {
        const npc = null;
        const stock = getShopItemsForNpc(
          ui.activeNpcId
            ? { id: ui.activeNpcId, name: '', title: '', role: this.guessNpcRole(ui.activeNpcId), glyph: '', color: '', x: 0, y: 0, greeting: '' }
            : npc
        );
        const total = ui.shopMode === 'buy' ? stock.length : ch.inventory.length;
        if (key === 'Tab') {
          ui.shopMode = ui.shopMode === 'buy' ? 'sell' : 'buy';
          ui.shopCursor = 0;
          ui.shopScroll = 0;
        } else if (key === 'ArrowUp' || lower === 'w') {
          ui.shopCursor = Math.max(0, ui.shopCursor - 1);
          if (ui.shopCursor < ui.shopScroll) ui.shopScroll = ui.shopCursor;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.shopCursor = Math.min(Math.max(0, total - 1), ui.shopCursor + 1);
          if (ui.shopCursor >= ui.shopScroll + 13) ui.shopScroll = ui.shopCursor - 12;
        } else if (key === 'Enter') {
          if (ui.shopMode === 'buy' && stock[ui.shopCursor]) {
            buyShopItem(this.state, stock[ui.shopCursor]);
          } else if (ui.shopMode === 'sell') {
            sellInventoryItem(this.state, ui.shopCursor);
            ui.shopCursor = Math.min(ui.shopCursor, Math.max(0, ch.inventory.length - 1));
          }
        }
        break;
      }

      case 'vault': {
        const list = ui.vaultMode === 'deposit' ? ch.inventory : ch.vault;
        if (key === 'Tab') {
          ui.vaultMode = ui.vaultMode === 'deposit' ? 'withdraw' : 'deposit';
          ui.vaultCursor = 0;
          ui.vaultScroll = 0;
        } else if (key === 'ArrowUp' || lower === 'w') {
          ui.vaultCursor = Math.max(0, ui.vaultCursor - 1);
          if (ui.vaultCursor < ui.vaultScroll) ui.vaultScroll = ui.vaultCursor;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.vaultCursor = Math.min(Math.max(0, list.length - 1), ui.vaultCursor + 1);
          if (ui.vaultCursor >= ui.vaultScroll + 12) ui.vaultScroll = ui.vaultCursor - 11;
        } else if (key === 'Enter' && list[ui.vaultCursor]) {
          transferVaultItem(this.state, ui.vaultMode, ui.vaultCursor);
          const nextLen = (ui.vaultMode === 'deposit' ? ch.inventory : ch.vault).length;
          ui.vaultCursor = Math.min(ui.vaultCursor, Math.max(0, nextLen - 1));
        }
        break;
      }

      case 'upgrade': {
        const gear = getUpgradeableItems(ch);
        if (key === 'Tab') {
          ui.upgradeJewel = ui.upgradeJewel === 'jewel-bless' ? 'jewel-soul' : 'jewel-bless';
        } else if (key === 'ArrowUp' || lower === 'w') {
          ui.upgradeItemCursor = Math.max(0, ui.upgradeItemCursor - 1);
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.upgradeItemCursor = Math.min(Math.max(0, gear.length - 1), ui.upgradeItemCursor + 1);
        } else if (key === 'Enter' && gear.length > 0) {
          attemptEquipmentUpgrade(this.state, ui.upgradeItemCursor, ui.upgradeJewel);
        }
        break;
      }

      case 'quests':
        if (key === 'ArrowUp' || lower === 'w') {
          ui.questCursor = (ui.questCursor - 1 + QUEST_DEFS.length) % QUEST_DEFS.length;
        } else if (key === 'ArrowDown' || lower === 's') {
          ui.questCursor = (ui.questCursor + 1) % QUEST_DEFS.length;
        } else if (key === 'Enter') {
          claimQuestReward(this.state, QUEST_DEFS[ui.questCursor].id);
        }
        break;

      case 'menu':
        if (key === 'ArrowUp' || lower === 'w') ui.menuCursor = (ui.menuCursor + 3) % 4;
        else if (key === 'ArrowDown' || lower === 's') ui.menuCursor = (ui.menuCursor + 1) % 4;
        else if (key === 'Enter') {
          if (ui.menuCursor === 0) {
            ui.panel = 'none';
          } else if (ui.menuCursor === 1) {
            this.saveNow();
            pushLog(this.state, 'Game progress saved to local slot.', '#55FF66');
            ui.panel = 'none';
          } else if (ui.menuCursor === 2) {
            this.saveNow();
            this.state.character = null;
            ui.panel = 'none';
            ui.screen = 'title';
          } else {
            ui.panel = 'none';
            ui.screen = 'exit-confirm';
          }
        }
        break;
    }

    return 'consumed';
  }

  private guessNpcRole(npcId: string): 'weapon' | 'armor' | 'potion' | 'general' {
    if (npcId === 'hanzo') return 'weapon';
    if (npcId === 'pasi') return 'armor';
    if (npcId === 'amy') return 'potion';
    return 'general';
  }
}

export { equipInventoryItem };
