import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BattleHeader, FederationOrder } from './models/battle';
import { ReplayFrame, ReplayLaunch, ReplayUnit } from './models/replay';
import {
  ArmyData,
  ArmySide,
  Coordinate,
  FederationUnit,
  MapCell,
  ParsedTurn,
  SetupZone,
} from './models/turn';
import { DraftService } from './services/draft.service';
import { BetaDataService } from './services/beta-data.service';
import { ExcelExportService, SimFileChoice, SimSheetSetup } from './services/excel-export.service';
import { RulesService } from './services/rules.service';
import { ReplayHandoffService } from './services/replay-handoff.service';
import { ReplayParserService } from './services/replay-parser.service';
import { TurnParserService } from './services/turn-parser.service';
import { isPdfTurn, readTurnFile, saveTurnTextFile } from './services/pdf-turn';
import { collectionFolderName, collectionSimFileName, expectedResultsCode, expectedSetupCode, opponentSimFileName, turnArchiveName, turnDisplayLabel, turnFileKinds, turnShortCode, turnShortCodeFromName } from './services/turn-archive-name';
import { simSheetSaveProblemItems, simSheetSaveProblems, type SimSheetValidationRow } from './services/sim-sheet-validation';
import { marchBudget, reachOverRounds, type MarchCosts, type MarchTerrain } from './services/march-reach';
import { outlineSquares } from './services/square-outline';
import { orderWarningItems, orderWarnings } from './services/order-check';
import { commanderInfluenceReach, inCommanderInfluence } from './services/commander-influence';
import { blockedSquares, shotBlocked, type SightCell } from './services/firing-sight';
import { facingRangeBounds, facingRangeSquares, inFacingRange } from './services/facing-range';
import { followLeaderDelta as detachmentDelta, followSquare, isFollowOrder as detachmentFollowOrder } from './services/detachment';
import { meleeBlockReason, orthogonalAdjacent } from './services/hand-to-hand';
import { pioneerWorkProblem } from './services/pioneer-work';
import { planWarningItems } from './services/plan-warnings';
import {
  computeFedNoOrder,
  fedNoProblems,
  hasDuplicateFedNos,
  type FedNoScheme,
  type FedNumberingUnit,
} from './services/fed-numbering';
import {
  labelStrategicPoints,
  sequenceForOrder,
  sequenceIndexes,
  strategicPointLabel,
  type LabeledStrategicPoint,
} from './services/strategic-points';
import { HelpService } from './services/help.service';
import { BoardLayoutService } from './services/board-layout.service';
import { APP_VERSION } from './app-version';
import { OrderHelpPanelComponent } from './order-help-panel';
import {
  additionalChoiceWarning,
  additionalOrderChoices,
  additionalOrderHelp,
  alternativeOrderSentence,
  conditionHelp,
  coordinateHelp,
  formationHelp,
  orderChoiceDetail,
  orderChoiceWarning,
  orderHelp,
  orderIntentSentence,
  orderNeedsAdditional,
  type OrderHelpView,
  type TroopFamily,
} from './services/order-help';

type ChipLabelMode =
  | 'shortName'
  | 'experience'
  | 'men'
  | 'headcount'
  | 'fedNo'
  | 'battalionGroup'
  | 'startAttack'
  | 'order'
  | 'additionalOrder'
  | 'formation'
  | 'altCondition'
  | 'altOrder'
  | 'altAdditionalOrder'
  | 'altFormation';

type ArmyChipMode = 'shortName' | 'experience' | 'men' | 'headcount';

type EditableChipMode = Exclude<ChipLabelMode, ArmyChipMode>;

type ArmyPlanState = {
  placements: Map<number, Coordinate>;
  federationOrders: Map<number, FederationOrder>;
  sheetFedNo: Map<number, number>;
  fortressEntrenchments: Array<{ x: number | null; y: number | null }>;
};

type OrderPlanSnapshot = {
  placements: Map<number, Coordinate>;
  federationOrders: Map<number, FederationOrder>;
  sheetFedNo: Map<number, number>;
  chipPositionOverride: Map<number, Coordinate>;
  heldPosition: Map<number, Coordinate>;
};

type OrderClipboard = {
  sourceId: number;
  startAttack: number | null;
  order: number | null;
  additionalOrder: number | null;
  formation: number | null;
  altCondition: number | null;
  altOrder: number | null;
  altAdditionalOrder: number | null;
  altFormation: number | null;
};

type FedNoOptimizePreview = {
  federationCount: number;
  changedCount: number;
  issuesBefore: number;
  issuesAfter: number;
  duplicatesBefore: boolean;
  duplicatesAfter: boolean;
};

@Component({
  imports: [CommonModule, FormsModule, OrderHelpPanelComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements AfterViewInit {
  protected readonly chipDisplayModes = [
    { value: 'shortName', label: 'Type', short: 'Ty', row: 1 },
    { value: 'experience', label: 'Experience', short: 'EF', row: 1 },
    { value: 'xy', label: 'Start X/Y', short: 'XY', row: 1 },
    { value: 'fedNo', label: 'Fed no', short: 'No', row: 1 },
    { value: 'battalionGroup', label: 'Battalion Group', short: 'BG', row: 1 },
    { value: 'startAttack', label: 'Start Attack', short: 'Start', row: 1 },
    { value: 'order', label: 'Order', short: 'Ord', row: 1 },
    { value: 'additionalOrder', label: 'Additional Order', short: 'Add', row: 1 },
    { value: 'formation', label: 'Formation', short: 'Form', row: 1 },
    { value: 'destination1', label: 'Destination 1', short: 'D1', row: 1 },
    { value: 'destination2', label: 'Destination 2', short: 'D2', row: 1 },
    { value: 'altCondition', label: 'Alternative Condition', short: 'ACond', row: 2 },
    { value: 'altOrder', label: 'Alternative Order', short: 'AOrd', row: 2 },
    { value: 'altAdditionalOrder', label: 'Alternative Additional Order', short: 'AAdd', row: 2 },
    { value: 'altFormation', label: 'Alternative Formation', short: 'AForm', row: 2 },
    { value: 'altDestination1', label: 'Alternative Destination 1', short: 'AD1', row: 2 },
    { value: 'altDestination2', label: 'Alternative Destination 2', short: 'AD2', row: 2 },
  ] as const;
  protected readonly setupZones: Record<ArmySide, SetupZone> = {
    A: { minX: 11, maxX: 35, minY: 1, maxY: 10 },
    B: { minX: 11, maxX: 35, minY: 31, maxY: 40 },
  };
  protected readonly mapWidth = 45;
  protected readonly mapHeight = 40;
  protected parsedTurn: ParsedTurn | null = null;
  private loadedTurnText: string | null = null;
  protected selectedArmySide: ArmySide | null = null;
  protected selectedArmy: ArmyData | null = null;
  protected enemyArmy: ArmyData | null = null;
  protected header: BattleHeader | null = null;
  protected parseError = '';
  protected exportError = '';
  protected missingSimWarning: string | null = null;
  protected savePrompt: { fileName: string; nextName: string } | null = null;
  protected saveNotice: string | null = null;
  private readonly saveNoticeStorageKey = 'ausim.save-notice';
  private pendingSimSaveAs = false;
  protected orderWarning: string[] | null = null;
  protected simFileChoices: SimFileChoice[] | null = null;
  protected turnLoadChoice: { simFiles: SimFileChoice[]; hasDraft: boolean } | null = null;
  protected turnKindChoice: { text: string; fileName: string } | null = null;
  protected clearAllPrompt = false;
  protected get fullWidth(): boolean {
    return true;
  }
  protected statusMessage = '';
  protected bannerInfoOpen = false;
  protected warningMessage: string | null = null;
  protected sheetView: 'header' | 'deploy' | 'plan' = 'header';
  protected sheetPanelOpen = true;
  protected settingsMenuOpen = false;
  protected readonly appVersion = APP_VERSION;
  protected viewMenuOpen = false;
  protected keyboardSettingsOpen = false;
  protected optimizeFedNoOpen = false;
  protected optimizeFedNoScheme: FedNoScheme = 'clearTheWay';
  protected readonly optimizeFedNoChoices: Array<{ value: FedNoScheme; label: string; detail: string }> = [
    {
      value: 'frontToBack',
      label: 'Front to back',
      detail: 'Facing the enemy, then left to right.',
    },
    {
      value: 'clearTheWay',
      label: 'Clear the way',
      detail: 'Vacate-before-occupy for projected movement over rounds 1 to 10.',
    },
    {
      value: 'clearTheWayDetachments',
      label: 'Clear the way, detachments together',
      detail: 'Clear the way plus consecutive numbers for follow groups.',
    },
  ];
  protected showHeightNumbers = false;
  protected showMovementPath = false;
  protected readonly keyboardSettings = [
    { keys: 'Esc', does: 'Cancel a follow pick, map paint, or zoom pick. Close the view menu, Settings, or Keyboard settings. Clear the federation selection. Otherwise open Settings.' },
    { keys: 'F10', does: 'Open Keyboard settings. Press again to close.' },
    { keys: 'F1', does: 'Toggle Help.' },
    { keys: 'F2', does: 'Open Header.' },
    { keys: 'F3', does: 'Open Deploy.' },
    { keys: 'F4', does: 'Open Orders.' },
    { keys: 'F5', does: 'Open the replay when a results file is in memory.' },
    { keys: 'A', does: 'Select Army A.' },
    { keys: 'B', does: 'Select Army B.' },
    { keys: 'H', does: 'Toggle Hide, the same as the Hide button.' },
    { keys: 'C', does: 'Toggle Cmd, the same as the Cmd button.' },
    { keys: 'R', does: 'Toggle Rg, firing range only, the same as the Rg button. Turns Move off.' },
    { keys: 'M', does: 'Toggle Move for the selected federation, the same as the Move button. Turns Rg off.' },
    { keys: 'E', does: 'Toggle Err, the same as the Err button.' },
    { keys: 'N', does: 'Toggle Num, the same as the Num button.' },
    { keys: 'Z', does: 'Toggle Zoom, the same as the Zoom button.' },
    { keys: 'Ctrl+Z', does: 'Undo the last order change.' },
    { keys: 'Ctrl+Y', does: 'Redo the last undo.' },
    { keys: 'Ctrl+S', does: 'Save the current SIM sheet.' },
    { keys: 'Ctrl+Shift+S', does: 'Save the SIM sheet to a folder and name you choose.' },
    { keys: 'Ctrl+C', does: 'Copy orders from the focused own federation, including when several are selected.' },
    { keys: 'Ctrl+V', does: 'Paste copied orders onto the selected federation or federations.' },
    { keys: 'Ctrl+A', does: 'Select every placed own federation.' },
    { keys: 'Delete, Backspace', does: 'Return the selected placed federations to the tray.' },
    { keys: 'Shift', does: 'Hold to preview a tray range or a map select box.' },
    { keys: 'Click', does: 'Select a federation. Click an empty map square to clear the selection. Click a tray federation, then a setup square, to place it.' },
    { keys: 'Shift-click', does: 'Select a tray range or a map box from the last selected federation.' },
    { keys: 'Ctrl-click', does: 'Add or remove one own federation from the selection.' },
    { keys: 'Drag', does: 'Move a placed federation, or place a tray federation. Drag a placed federation back to the tray to return it.' },
    { keys: 'Drag on empty map', does: 'Draw a box and select the own federations inside it.' },
    { keys: 'Shift-drag', does: 'With a map or tray selection, drag a box and paste the selection into it. Federations that do not fit stay selected.' },
    { keys: 'Right-click', does: 'Open federation or paint settings. On an editable order button, clear that value on this federation, on the selected federations, or on every federation.' },
  ] as const;
  private readonly heightNumbersStorageKey = 'ausim.show-height-numbers';
  private readonly movementPathStorageKey = 'ausim.show-movement-path';
  private inspectedSquare: { x: number; y: number } | null = null;
  private laptopRowHeight = 21;
  private laptopRowFitQueued = false;
  private laptopRowFitPasses = 0;
  private laptopRowFitLocked = false;
  private mapFrameObserver: ResizeObserver | null = null;
  private observedMapFrame: HTMLElement | null = null;
  private lastOpenSheetView: 'header' | 'deploy' = 'header';
  private readonly sheetPanelStorageKey = 'ausim.sheet-panel';
  protected chipDisplayMode: (typeof this.chipDisplayModes)[number]['value'] = 'shortName';
  protected rangeOn = false;
  protected moveOn = false;
  protected moveRounds = 10;
  private moveReachCacheKey = '';
  private moveReachCache: Array<{ key: string; d: string; width: number; round: number; color: string; labelX: number; labelY: number }> = [];
  protected tipsOn = false;
  protected cmdOn = true;
  protected errorsOn = false;
  private undoStacks: Record<ArmySide, OrderPlanSnapshot[]> = { A: [], B: [] };
  private redoStacks: Record<ArmySide, OrderPlanSnapshot[]> = { A: [], B: [] };
  private undoOpen: OrderPlanSnapshot | null = null;
  private undoDepth = 0;
  private undoSuspended = 0;
  private undoWalkHeld = false;
  private undoFollowHeld = false;
  protected hoveredFed: { unit: FederationUnit; kind: 'own' | 'enemy' } | null = null;
  private labeledPointCache: LabeledStrategicPoint[] | null = null;
  private detachMarkCache: Map<string, 'ok' | 'miss'> | null = null;
  protected tipLeft = 0;
  protected tipTop = 0;
  protected chipLabelMode: ChipLabelMode = 'shortName';
  private readonly armyChipModes = new Set<ArmyChipMode>(['shortName', 'experience', 'men', 'headcount']);
  protected readonly deployChipModes = [
    { value: 'experience', label: 'EF' },
    { value: 'shortName', label: 'Type' },
    { value: 'men', label: 'Men' },
    { value: 'headcount', label: 'HC%' },
  ] as const;
  protected valueEntry: {
    unitId: number;
    mode: EditableChipMode;
    draft: string;
    error: string;
    hint: string;
    fresh: boolean;
    unitIds: number[] | null;
    paint?: boolean;
    forOrder?: number;
  } | null = null;
  protected valueAction: { unitId: number; mode: EditableChipMode; value: number; fresh?: boolean } | null = null;
  protected chipModeMenu: { unitId?: number; group?: boolean; paint?: boolean } | null = null;
  protected followPick: { unitId: number; order: number; alternative: boolean } | null = null;
  protected mapPaint: { mode: EditableChipMode; value: number; followerId: number | null; additionalOrder: number | null } | null = null;
  private orderClipboard: OrderClipboard | null = null;
  private settingsWalk: { unitId: number; unitIds: number[] | null; paint: boolean; index: number } | null = null;
  protected coordinateClearMenu: 'xy' | EditableChipMode | null = null;
  protected readonly chipSettingModes = this.chipDisplayModes.filter(
    (mode) =>
      !this.armyChipModes.has(mode.value as ArmyChipMode) &&
      mode.value !== 'fedNo' &&
      mode.value !== 'battalionGroup' &&
      mode.value !== 'xy' &&
      mode.value !== 'destination1' &&
      mode.value !== 'destination2' &&
      mode.value !== 'altDestination1' &&
      mode.value !== 'altDestination2',
  );
  protected betaStoreWarning = '';
  private valuePaint: { mode: EditableChipMode; value: number; increment: boolean } | null = null;
  private readonly orderCodes = new Set<number>();
  private readonly additionalOrderCodes = new Set<number>();
  private readonly formationCodes = new Set<number>([0]);
  private readonly conditionCodes = new Set<number>();
  protected mapZoomed = false;
  protected zoomPicking = false;
  private zoomWindowRect: SetupZone | null = null;
  private zoomAnchor: Coordinate | null = null;
  private zoomHover: Coordinate | null = null;
  private zoomDragMoved = false;
  private zoomSkipClick = false;
  protected fedsHidden = false;
  protected awaitingEntrenchment = false;
  protected entrenchmentWarning: string | null = null;
  protected readonly columnNumbers = Array.from({ length: 45 }, (_, index) => index + 1);
  protected fortressForSelectedArmy(): { sizeLabel: string; entrenchments: number; wallStrength: number } | null {
    const fortress = this.parsedTurn?.battleBrief.fortress;
    if (!fortress || this.selectedArmySide !== 'A') {
      return null;
    }
    const allowance = this.rules.fortressAllowance(fortress.size);
    if (!allowance) {
      return null;
    }
    return {
      sizeLabel: fortress.size.charAt(0).toUpperCase() + fortress.size.slice(1),
      entrenchments: allowance.entrenchments,
      wallStrength: allowance.wallStrength,
    };
  }

  protected fortressSlotRows(): number[][] {
    const count = this.fortressForSelectedArmy()?.entrenchments ?? 0;
    const slots = Array.from({ length: count }, (_, index) => index + 1);
    const rows: number[][] = [];
    for (let index = 0; index < slots.length; index += 5) {
      rows.push(slots.slice(index, index + 5));
    }
    return rows;
  }

  protected isAnchored(slot: number): boolean {
    return ((slot - 1) % 5) % 2 === 0;
  }

  protected entrenchmentColumn(slot: number): number {
    return ((slot - 1) % 5) + 2;
  }
  protected fortressEntrenchments: Array<{ x: number | null; y: number | null }> = this.emptyFortressEntrenchments();
  protected loading = false;
  protected exporting = false;
  protected loadingSim = false;
  protected placements = new Map<number, Coordinate>();
  protected federationOrders = new Map<number, FederationOrder>();
  protected highlightedFederationId: number | null = null;
  protected choicePreview: number | null = null;
  protected highlightedFederationKind: 'own' | 'enemy' = 'own';
  private armedFederationId: number | null = null;
  private lastPlacedFederationId: number | null = null;
  private deployRangeAnchor: number | null = null;
  private deployGroup: number[] | null = null;
  private deployAreaAnchor: { x: number; y: number } | null = null;
  private deployAreaHover: { x: number; y: number } | null = null;
  private deployPointer: { x: number; y: number } | null = null;
  private selectedMapFederations: number[] = [];
  private mapDeployAnchor: { x: number; y: number } | null = null;
  private mapDeployHover: { x: number; y: number } | null = null;
  private mapDeployPointer: { x: number; y: number } | null = null;
  private mapSelectAnchor: { x: number; y: number } | null = null;
  private mapSelectionStartId: number | null = null;
  private mapSelectPointer: { x: number; y: number } | null = null;
  private mapSelectHover: { x: number; y: number } | null = null;
  private mapBandStart: { x: number; y: number } | null = null;
  private mapBandMoved = false;
  private mapBandAdditive = false;
  private bandJustFinished = false;
  private pasteBoxStart: { x: number; y: number } | null = null;
  private pasteBoxHover: { x: number; y: number } | null = null;
  private pasteBoxMoved = false;
  private pasteJustFinished = false;
  private sheetFedNo = new Map<number, number>();
  private layoutRevision = 0;
  private readonly chipPositionOverride = new Map<number, Coordinate>();
  private viewCoordinate: 'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' = 'start';
  private readonly coordinateChain: Array<'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'> = [
    'start',
    'destination1',
    'destination2',
    'altDestination1',
    'altDestination2',
  ];
  private readonly heldPosition = new Map<number, Coordinate>();
  private turnLoadGeneration = 0;
  private chipIndexKey = '';
  private readonly chipsByCell = new Map<string, Array<{ unit: FederationUnit; kind: 'own' | 'enemy' }>>();
  private readonly noChips: Array<{ unit: FederationUnit; kind: 'own' | 'enemy' }> = [];
  private lastDropAt = 0;
  private lastPaletteDragAt = 0;
  private draggingUnitId: number | null = null;
  private dropTargetCell: { x: number; y: number } | null = null;
  private dropHandled = false;
  private groupDragPreview: HTMLElement | null = null;
  protected draggingMapGroup = false;
  protected chipDragActive = false;
  private chipPointerDrag: { unitId: number; x: number; y: number; moved: boolean } | null = null;
  private chipDragJustFinished = false;
  private pointerDragPreview: HTMLElement | null = null;
  private pointerDragHotspot = { x: 16, y: 12 };
  private shiftHeld = false;
  private activeBattleId: string | null = null;
  protected rows: MapCell[][] = [];
  protected ownByCoord = new Map<string, FederationUnit>();
  protected enemyByCoord = new Map<string, FederationUnit>();
  private readonly formationByCode = new Map<number, string>();
  private sidePlans: Record<ArmySide, ArmyPlanState | null> = { A: null, B: null };
  private sidePlanSource: Record<ArmySide, 'seed' | 'draft' | 'session'> = { A: 'seed', B: 'seed' };
  private turnOwnerSide: ArmySide | null = null;
  private replayFilledSides = new Set<ArmySide>();
  private replayFillDoneSides = new Set<ArmySide>();
  private opponentSimFilledSides = new Set<ArmySide>();

  constructor(
    private readonly parser: TurnParserService,
    private readonly draft: DraftService,
    private readonly betaData: BetaDataService,
    private readonly excelExport: ExcelExportService,
    private readonly rules: RulesService,
    private readonly router: Router,
    private readonly changeDetector: ChangeDetectorRef,
    private readonly replayHandoff: ReplayHandoffService,
    private readonly replayParser: ReplayParserService,
    protected readonly help: HelpService,
    protected readonly layout: BoardLayoutService,
    private readonly host: ElementRef<HTMLElement>,
  ) {
    const orders = this.rules.getSimBattleStore().orders;
    orders.formationOrders.forEach((item) => {
      this.formationByCode.set(item.code, item.formation);
      this.formationCodes.add(item.code);
    });
    for (const group of [orders.movementAttack, orders.pioneerOnly, orders.detachmentOrders, orders.swapDetachmentOrders]) {
      group.forEach((item) => this.orderCodes.add(item.code));
    }
    this.orderCodes.add(0);
    this.layout.syncToWindow();
    this.sheetPanelOpen = this.readSheetPanelOpen();
    this.showHeightNumbers = this.readShowHeightNumbers();
    this.showMovementPath = this.readShowMovementPath();
    if (!this.sheetPanelOpen) {
      this.sheetView = 'plan';
    }
    orders.additionalOrders.troopTypeFilters.forEach((item) => this.additionalOrderCodes.add(item.code));
    orders.additionalOrders.strategicPointSequence.forEach((item) => this.additionalOrderCodes.add(item.code));
    const rounds = orders.alternativeConditions.roundStartRange;
    for (let round = rounds.min; round <= rounds.max; round += 1) {
      this.conditionCodes.add(round);
    }
    orders.alternativeConditions.headcountDropBelowCodes.forEach((item) => this.conditionCodes.add(item.code));
    orders.alternativeConditions.other.forEach((item) => this.conditionCodes.add(item.code));
    if (this.replayHandoff.setupText) {
      try {
        this.parseTurnText(this.replayHandoff.setupText);
        if (this.storedDraftExists()) {
          this.applyStoredDraft();
        }
        void this.applyOpponentDeployment();
      } catch {
        this.parseError = 'The setup turn could not be restored.';
      }
    }
    this.saveNotice = this.readSaveNotice();
  }

  ngAfterViewInit(): void {
    this.queueLaptopRowFit();
  }

  protected async onTurnFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    this.loading = true;
    this.parseError = '';
    this.exportError = '';
    this.statusMessage = '';
    this.clearSaveNotice();
    this.betaStoreWarning = '';
    this.changeDetector.markForCheck();

    try {
      const uploaded = await readTurnFile(file);
      if (isPdfTurn(file)) {
        saveTurnTextFile(uploaded.fileName, uploaded.text);
      }
      await this.routeTurnFile(uploaded.text, uploaded.fileName);
    } catch (error) {
      this.parseError = error instanceof Error ? error.message : 'Unable to parse this turn file.';
      this.parsedTurn = null;
      this.rows = [];
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  protected queueTurnLoad(input: HTMLInputElement): void {
    input.click();
  }

  protected async chooseTurnKind(kind: 'setup' | 'replay'): Promise<void> {
    const pending = this.turnKindChoice;
    this.turnKindChoice = null;
    if (!pending) {
      return;
    }
    this.loading = true;
    this.parseError = '';
    this.changeDetector.markForCheck();
    try {
      if (kind === 'setup') {
        await this.loadBattlefieldSetup(pending.text, pending.fileName);
      } else {
        await this.loadBattlefieldReplay(pending.text, pending.fileName);
      }
    } catch (error) {
      this.parseError = error instanceof Error ? error.message : 'Unable to read that file.';
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  protected cancelTurnKind(): void {
    this.turnKindChoice = null;
    this.changeDetector.markForCheck();
  }

  protected hasReplay(): boolean {
    return this.replayHandoff.hasResults();
  }

  protected setupTurnLabel(): string {
    return turnDisplayLabel(this.replayHandoff.setupFileName, this.replayHandoff.setupText ?? this.loadedTurnText ?? '');
  }

  protected async openReplay(): Promise<void> {
    if (!this.hasReplay()) {
      return;
    }
    this.saveDraftNow();
    await this.router.navigate(['/replay']);
  }

  protected onArmySelected(army: BattleHeader['army'] | string | null): void {
    if (!this.header) {
      return;
    }
    const normalizedArmy = this.normalizeArmySelection(army);
    this.header.army = normalizedArmy;
    if (normalizedArmy === 'Army A' || normalizedArmy === 'Army B') {
      const side: ArmySide = normalizedArmy === 'Army A' ? 'A' : 'B';
      if (this.parsedTurn?.armies.length) {
        this.pickArmy(side);
        return;
      }
      this.selectedArmySide = side;
    } else {
      this.selectedArmySide = null;
    }
    this.saveDraftNow();
  }

  protected pickArmy(side: ArmySide, options?: { restoreDraft?: boolean; saveDraft?: boolean }): void {
    this.withUndoSuspended(() => this.pickArmyNow(side, options));
  }

  private pickArmyNow(side: ArmySide, options?: { restoreDraft?: boolean; saveDraft?: boolean }): void {
    if (!this.parsedTurn || !this.header) {
      return;
    }
    const outgoingSide = this.selectedArmySide;
    if (outgoingSide && this.selectedArmy && options?.saveDraft !== false) {
      this.captureLivePlan(outgoingSide);
      this.autoSaveDraft();
    }
    const own = this.parsedTurn.armies.find((army) => army.side === side) ?? null;
    const enemy = this.parsedTurn.armies.find((army) => army.side !== side) ?? null;
    if (!own || !enemy) {
      return;
    }

    this.selectedArmySide = side;
    this.selectedArmy = own;
    this.enemyArmy = enemy;
    this.header.army = side === 'A' ? 'Army A' : 'Army B';
    this.placements = new Map<number, Coordinate>();
    this.federationOrders = new Map<number, FederationOrder>();
    this.sheetFedNo = new Map<number, number>();
    this.heldPosition.clear();
    this.highlightedFederationId = null;
    this.clearDeploySelection();
    this.selectedMapFederations = [];
    this.clearMapDeployAreaMark();
    this.clearMapSelectMark();
    this.fortressEntrenchments = this.emptyFortressEntrenchments();
    this.awaitingEntrenchment = false;

    let selectedPlan = this.sidePlans[side];
    if (options?.restoreDraft !== false && this.sidePlanSource[side] !== 'session') {
      const draftPlan = this.planFromDraft(side, own);
      if (draftPlan) {
        selectedPlan = draftPlan;
        this.sidePlans[side] = draftPlan;
        this.sidePlanSource[side] = 'draft';
      }
    }
    if (!selectedPlan) {
      selectedPlan = this.seedPlanFromTurn(side, own);
      this.sidePlans[side] = selectedPlan;
      this.sidePlanSource[side] = 'seed';
    }
    this.applyPlanToLive(side, own, selectedPlan);
    this.ensureSheetNumbersForPlaced();
    void this.applyOpponentDeployment();
    this.rebuildOccupancyMaps();
    if (options?.saveDraft !== false) {
      this.autoSaveDraft();
    }
  }

  protected onUnitDragStart(event: DragEvent, unitId: number): void {
    this.draggingUnitId = unitId;
    this.dropTargetCell = null;
    this.dropHandled = false;
    this.chipDragActive = true;
    event.dataTransfer?.setData('text/plain', String(unitId));
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
    if (this.placements.has(unitId) && !this.selectedMapFederations.includes(unitId)) {
      const unit = this.federationUnit(unitId, 'own');
      const coord = unit ? this.displayedOwnCoordinate(unit) : null;
      if (coord) {
        this.selectOnlyMapFederation(unitId, coord);
      }
    }
    if (this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId)) {
      this.showGroupDragPreview(event, unitId);
    } else {
      this.showChipDragPreview(event, unitId);
    }
    this.changeDetector.markForCheck();
  }

  protected onUnitDragEnd(_event?: DragEvent): void {
    const unitId = this.draggingUnitId;
    const target = this.dropTargetCell;
    if (!this.dropHandled && unitId && target) {
      this.finishCellDrop(unitId, target.x, target.y);
    }
    this.draggingUnitId = null;
    this.dropTargetCell = null;
    this.dropHandled = false;
    this.chipDragActive = false;
    this.lastPaletteDragAt = performance.now();
    this.clearGroupDragPreview();
    this.changeDetector.markForCheck();
  }

  protected onPaletteUnitClick(event: MouseEvent, unitId: number): void {
    if (this.chipDragJustFinished) {
      this.chipDragJustFinished = false;
      return;
    }
    if (this.mapPaint) {
      this.applyMapPaint(unitId, 'own');
      return;
    }
    if (this.followPick) {
      this.chooseFollowLeader(unitId, 'own');
      return;
    }
    if (event.shiftKey) {
      this.shiftSelectDeployUnit(unitId);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      this.toggleDeployUnit(unitId);
      return;
    }
    if (performance.now() - this.lastPaletteDragAt < 400) {
      return;
    }
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    this.clearDeploySelection();
    if (this.beginValueEdit(unitId, event.detail)) {
      return;
    }
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    this.deployRangeAnchor = unitId;
  }

  protected inDeployGroup(unitId: number): boolean {
    return this.deployRangeAnchor === unitId || (this.deployGroup?.includes(unitId) ?? false);
  }

  protected inMapFederationGroup(unitId: number, kind: 'own' | 'enemy'): boolean {
    return kind === 'own' && this.selectedMapFederations.includes(unitId);
  }

  protected isMapSelectStart(unitId: number, kind: 'own' | 'enemy'): boolean {
    return (
      kind === 'own' &&
      this.mapSelectionStartId === unitId &&
      (this.mapSelectAnchor !== null || this.selectedMapFederations.includes(unitId))
    );
  }

  protected isNextDeploy(unitId: number): boolean {
    return this.nextDeployUnitId() === unitId;
  }

  protected isLastPlaced(unitId: number): boolean {
    return this.lastPlacedFederationId === unitId;
  }

  private nextDeployUnitId(): number | null {
    if (this.deployGroup?.length) {
      return this.deployGroup[0];
    }
    if (
      this.deployRangeAnchor !== null &&
      this.getUnplacedUnits().some((unit) => unit.id === this.deployRangeAnchor)
    ) {
      return this.deployRangeAnchor;
    }
    const armed = this.armedFederationId;
    if (armed !== null && this.getUnplacedUnits().some((unit) => unit.id === armed)) {
      return armed;
    }
    const highlighted = this.highlightedFederationKind === 'own' ? this.highlightedFederationId : null;
    if (highlighted !== null && this.getUnplacedUnits().some((unit) => unit.id === highlighted)) {
      return highlighted;
    }
    return null;
  }

  protected onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void {
    event.stopPropagation();
    if (this.chipDragJustFinished) {
      this.chipDragJustFinished = false;
      return;
    }
    if (this.pasteJustFinished) {
      this.pasteJustFinished = false;
      return;
    }
    if (this.zoomPicking) {
      if (this.zoomSkipClick) {
        this.zoomSkipClick = false;
        return;
      }
      const unit = this.federationUnit(unitId, kind);
      const coord = unit ? (kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit)) : null;
      if (coord) {
        if (this.zoomAnchor && this.sameCell(this.zoomAnchor, coord) && !this.zoomDragMoved) {
          return;
        }
        this.pickZoomCorner(coord.x, coord.y);
      }
      return;
    }
    if (this.mapPaint) {
      this.applyMapPaint(unitId, kind);
      return;
    }
    if (this.followPick) {
      this.chooseFollowLeader(unitId, kind);
      return;
    }
    if (kind === 'own' && (event.ctrlKey || event.metaKey)) {
      this.addMapFederationToSelection(unitId);
      return;
    }
    const unit = this.federationUnit(unitId, kind);
    const coord = unit && kind === 'own' ? this.displayedOwnCoordinate(unit) : null;
    if (kind === 'own' && coord && event.shiftKey) {
      if (this.mapSelectAnchor) {
        this.finishMapFederationSelection(coord);
      } else {
        this.beginMapFederationSelection(coord, unitId, true);
      }
      return;
    }
    if (kind === 'own' && coord) {
      this.selectOnlyMapFederation(unitId, coord);
      return;
    }
    if (this.deployRangeAnchor !== null) {
      this.deployRangeAnchor = null;
    }
    if (kind === 'own' && this.beginValueEdit(unitId, event.detail)) {
      return;
    }
    this.selectFederation(unitId, kind);
    if (kind === 'own') {
      this.armedFederationId = unitId;
    }
  }

  protected chooseChipModeMenu(mode: (typeof this.chipDisplayModes)[number]['value']): void {
    const menu = this.chipModeMenu;
    if (menu?.paint) {
      const editable = this.settingChipMode(mode);
      this.chipModeMenu = null;
      if (!editable) {
        return;
      }
      this.valuePaint = null;
      this.mapPaint = null;
      this.openSettingsField(0, editable, true, null);
      return;
    }
    const unitId = menu?.unitId;
    if (!unitId || !menu) {
      this.chipModeMenu = null;
      return;
    }
    const editable = this.settingChipMode(mode);
    if (menu.group && this.selectedMapFederations.length > 1) {
      const groupIds = [...this.selectedMapFederations];
      this.chipModeMenu = null;
      this.selectedMapFederations = groupIds;
      if (!editable) {
        this.statusMessage = 'Choose an editable setting for the selected federations.';
        return;
      }
      this.selectFederation(this.selectedMapFederations[0], 'own');
      this.armedFederationId = this.selectedMapFederations[0];
      this.valuePaint = null;
      this.startSettingsWalk(this.selectedMapFederations[0], editable, groupIds, false);
      return;
    }
    this.chipModeMenu = null;
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    if (!editable) {
      return;
    }
    this.valuePaint = null;
    this.startSettingsWalk(unitId, editable, null, false);
  }

  private copySourceId(): number | null {
    if (this.chipModeMenu?.paint || this.chipModeMenu?.group) {
      return null;
    }
    if (this.chipModeMenu?.unitId) {
      return this.chipModeMenu.unitId;
    }
    if (this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null) {
      if (
        !this.selectedMapFederations.length ||
        this.selectedMapFederations.includes(this.highlightedFederationId)
      ) {
        return this.highlightedFederationId;
      }
    }
    if (this.selectedMapFederations.length) {
      return this.selectedMapFederations[0];
    }
    if (this.deployGroup?.length === 1) {
      return this.deployGroup[0];
    }
    return null;
  }

  private copySelectedOrders(): void {
    const unitId = this.copySourceId();
    if (unitId === null) {
      return;
    }
    this.orderClipboard = this.captureOrderClipboard(unitId);
    this.statusMessage = `Copied orders from federation ${unitId}.`;
    this.changeDetector.markForCheck();
  }

  protected applySettingsWalk(): void {
    const entry = this.valueEntry;
    if (entry && !this.choiceListOpen() && entry.draft.trim()) {
      this.confirmValueEntry(new Event('submit'), true);
      return;
    }
    this.valueEntry = null;
    this.settingsWalk = null;
    this.endSettingsUndo();
    this.statusMessage = 'Settings applied.';
    this.changeDetector.markForCheck();
  }

  protected cancelValueEntry(): void {
    this.valueEntry = null;
    this.settingsWalk = null;
    this.choicePreview = null;
    this.endSettingsUndo();
    this.changeDetector.markForCheck();
  }

  protected settingsWalkHasChange(): boolean {
    return (
      this.settingsWalk !== null &&
      this.undoOpen !== null &&
      !this.orderPlansEqual(this.undoOpen, this.captureOrderPlan())
    );
  }

  private openChipModeMenu(unitId: number, group = false): void {
    this.valueEntry = null;
    this.valueAction = null;
    this.mapPaint = null;
    this.settingsWalk = null;
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    this.chipModeMenu = group ? { unitId, group: true } : { unitId };
    this.endFollowUndo();
    this.endSettingsUndo();
  }

  private closeUnitMenus(): void {
    this.valueEntry = null;
    this.valueAction = null;
    this.chipModeMenu = null;
    this.coordinateClearMenu = null;
    this.followPick = null;
    this.mapPaint = null;
    this.settingsWalk = null;
    this.endFollowUndo();
    this.endSettingsUndo();
  }

  protected onCoordinateModeContextMenu(
    event: MouseEvent,
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): void {
    if (!this.isClearableChipMode(mode)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.closeUnitMenus();
    this.coordinateClearMenu = mode;
  }

  protected clearMenuLabel(mode: 'xy' | EditableChipMode): string {
    return this.chipDisplayModes.find((item) => item.value === mode)?.label ?? mode;
  }

  protected clearCoordinateMenuValue(): void {
    const mode = this.coordinateClearMenu;
    this.coordinateClearMenu = null;
    if (!mode) {
      return;
    }
    const id = this.highlightedFederationId;
    if (id === null || this.highlightedFederationKind !== 'own') {
      this.statusMessage = `Select a federation before clearing ${this.clearMenuLabel(mode)}.`;
      return;
    }
    this.clearChipModeOnFederation(id, mode);
    this.statusMessage = `Cleared ${this.clearMenuLabel(mode)} on federation ${id}.`;
    this.changeDetector.markForCheck();
  }

  protected clearCoordinateMenuSelectedValues(): void {
    const mode = this.coordinateClearMenu;
    this.coordinateClearMenu = null;
    if (!mode) {
      return;
    }
    const ids = this.selectedOwnFederationIds();
    if (!ids.length) {
      this.statusMessage = `Select federations before clearing ${this.clearMenuLabel(mode)}.`;
      this.changeDetector.markForCheck();
      return;
    }
    this.beginUndo();
    try {
      for (const id of ids) {
        this.clearChipModeOnFederation(id, mode, false);
      }
    } finally {
      this.endUndo();
    }
    this.autoSaveDraft();
    this.statusMessage =
      ids.length === 1
        ? `Cleared ${this.clearMenuLabel(mode)} on federation ${ids[0]}.`
        : `Cleared ${this.clearMenuLabel(mode)} on ${ids.length} selected federations.`;
    this.changeDetector.markForCheck();
  }

  protected clearCoordinateMenuAllValues(): void {
    const mode = this.coordinateClearMenu;
    this.coordinateClearMenu = null;
    if (!mode) {
      return;
    }
    const ids = new Set<number>();
    for (const id of this.placements.keys()) {
      ids.add(Number(id));
    }
    for (const id of this.federationOrders.keys()) {
      ids.add(Number(id));
    }
    this.beginUndo();
    try {
      for (const id of ids) {
        if (Number.isFinite(id)) {
          this.clearChipModeOnFederation(id, mode, false);
        }
      }
    } finally {
      this.endUndo();
    }
    this.autoSaveDraft();
    this.statusMessage = `Cleared ${this.clearMenuLabel(mode)} on every federation.`;
    this.changeDetector.markForCheck();
  }

  private selectedOwnFederationIds(): number[] {
    if (this.selectedMapFederations.length) {
      return this.selectedMapFederations.filter((id) => !!this.federationUnit(id, 'own'));
    }
    if (this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null) {
      return [this.highlightedFederationId];
    }
    return [];
  }

  private isClearableChipMode(
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): mode is 'xy' | EditableChipMode {
    return mode === 'xy' || (!this.isArmyChipMode(mode) && mode !== 'fedNo' && mode !== 'battalionGroup');
  }

  private clearChipModeOnFederation(id: number, mode: 'xy' | EditableChipMode, save = true): void {
    if (mode === 'xy' || this.isDestinationMode(mode)) {
      this.writeCoordinate(id, mode, null);
      return;
    }
    this.writeField(id, mode, null, save);
  }

  protected onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void {
    event.preventDefault();
    event.stopPropagation();
    if (kind !== 'own') {
      return;
    }
    const inGroup = this.selectedMapFederations.includes(unitId);
    if (this.selectedMapFederations.length > 1 && inGroup) {
      this.openChipModeMenu(unitId, true);
      return;
    }
    if (!inGroup) {
      const unit = this.federationUnit(unitId, 'own');
      const coord = unit ? this.displayedOwnCoordinate(unit) : null;
      if (coord) {
        this.selectOnlyMapFederation(unitId, coord);
      } else {
        this.clearMapFederationSelection();
      }
    }
    this.openChipModeMenu(unitId);
  }

  protected canAttachGeneral(): boolean {
    if (this.chipModeMenu?.group || this.chipModeMenu?.paint) {
      return false;
    }
    const unitId = this.chipModeMenu?.unitId;
    return !!unitId && this.placements.has(unitId) && this.sheetFedNo.has(unitId);
  }

  protected attachGeneralToFederation(): void {
    const unitId = this.chipModeMenu?.unitId;
    this.chipModeMenu = null;
    if (!unitId || !this.header || !this.placements.has(unitId)) {
      return;
    }
    this.ensureSheetNumbersForPlaced();
    const fedNo = this.sheetFedNo.get(unitId);
    if (fedNo === undefined) {
      return;
    }
    this.header.generalFederation = fedNo;
    this.saveHeaderDraft();
    this.changeDetector.markForCheck();
  }

  protected boardRemovalLabel(): string | null {
    if (this.chipModeMenu?.group && this.selectedMapFederations.length > 1) {
      return 'Remove selected federations from board';
    }
    if (this.chipModeMenu?.group) {
      return null;
    }
    const unitId = this.chipModeMenu?.unitId;
    if (!unitId || !this.placements.has(unitId)) {
      return null;
    }
    return this.sitsOnStart(unitId)
      ? 'Remove federation from board'
      : 'Remove federation from current Destination x/y';
  }

  protected removeFederationFromMenu(): void {
    if (this.chipModeMenu?.group && this.selectedMapFederations.length > 1) {
      this.chipModeMenu = null;
      this.returnSelectedToPool();
      return;
    }
    const unitId = this.chipModeMenu?.unitId;
    const onStart = unitId ? this.sitsOnStart(unitId) : true;
    this.chipModeMenu = null;
    if (!unitId || !this.placements.has(unitId)) {
      return;
    }
    if (onStart) {
      this.returnToPool(unitId);
      return;
    }
    if (!this.isDestinationMode(this.chipDisplayMode)) {
      return;
    }
    this.writeCoordinate(unitId, this.chipDisplayMode, null);
    this.statusMessage = `Cleared ${this.coordinateLabel(this.chipDisplayMode)} on federation ${unitId}.`;
  }

  private sitsOnStart(unitId: number): boolean {
    const unit = this.federationUnit(unitId, 'own');
    const placed = this.placements.get(unitId);
    if (!unit || !placed) {
      return true;
    }
    const displayed = this.displayedOwnCoordinate(unit);
    const start = this.orderCoordinate(unit, 'start') ?? placed;
    if (!displayed) {
      return true;
    }
    return displayed.x === start.x && displayed.y === start.y;
  }

  protected selectedModeValue(mode: (typeof this.chipDisplayModes)[number]['value']): string {
    const id = this.highlightedFederationId;
    if (id === null) {
      return '';
    }
    const unit = this.federationUnit(id, this.highlightedFederationKind);
    if (!unit) {
      return '';
    }
    return this.modeValue(unit, this.highlightedFederationKind, mode);
  }

  private modeValue(
    unit: FederationUnit,
    kind: 'own' | 'enemy',
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): string {
    if (this.isArmyChipMode(mode)) {
      return this.armyChipText(unit, mode, kind);
    }
    if (mode === 'fedNo') {
      return this.fedNoLabel(unit.id, kind);
    }
    const row = kind === 'own' ? this.orderRowFor(unit.id) : this.enemyOrderRowFor(unit.id);
    if (mode === 'xy') {
      if (row && (row.start.x !== null || row.start.y !== null)) {
        return this.formatCoordinate(row.start);
      }
      if (kind === 'own') {
        const placed = this.placements.get(unit.id);
        return placed ? `${placed.x}/${placed.y}` : '';
      }
      const placed = this.enemyStartCoordinate(unit) ?? unit.start;
      return placed ? `${placed.x}/${placed.y}` : '';
    }
    if (!row) {
      if ((mode === 'formation' || mode === 'altFormation') && this.columnFormationOnly(unit)) {
        return 'Co';
      }
      if (mode === 'formation') {
        return 'Co';
      }
      if (mode === 'order') {
        return '0';
      }
      return '';
    }
    switch (mode) {
      case 'battalionGroup':
        return this.displayNumber(row.battalionGroup);
      case 'startAttack':
        return this.displayNumber(row.primary.startAttack);
      case 'order':
        return this.displayNumber(row.primary.order ?? 0);
      case 'additionalOrder':
        return this.displayNumber(row.primary.additionalOrder);
      case 'formation':
        return this.shownFormation(unit, row.primary.formation ?? 1);
      case 'destination1':
        return this.formatCoordinate(row.primary.destination1);
      case 'destination2':
        return this.formatCoordinate(row.primary.destination2);
      case 'altCondition':
        return this.displayNumber(row.alternative.condition);
      case 'altOrder':
        return this.displayNumber(row.alternative.order);
      case 'altAdditionalOrder':
        return this.displayNumber(row.alternative.additionalOrder);
      case 'altFormation':
        return this.shownFormation(unit, row.alternative.formation);
      case 'altDestination1':
        return this.formatCoordinate(row.alternative.destination1);
      case 'altDestination2':
        return this.formatCoordinate(row.alternative.destination2);
      default:
        return '';
    }
  }

  protected selectedModeEditable(mode: (typeof this.chipDisplayModes)[number]['value']): boolean {
    return (
      this.highlightedFederationKind === 'own' &&
      this.highlightedFederationId !== null &&
      !this.isArmyChipMode(mode) &&
      mode !== 'battalionGroup'
    );
  }

  protected commitSelectedModeValue(mode: (typeof this.chipDisplayModes)[number]['value'], event: Event): void {
    const input = event.target as HTMLInputElement;
    const id = this.highlightedFederationId;
    if (id === null || this.highlightedFederationKind !== 'own' || this.isArmyChipMode(mode) || mode === 'battalionGroup') {
      input.value = this.selectedModeValue(mode);
      return;
    }
    const text = input.value.trim();
    if (mode === 'fedNo') {
      if (!text) {
        this.writeFedNo(id, null);
        this.statusMessage = `Cleared Fed No on federation ${id}.`;
        return;
      }
      if (!/^\d+$/.test(text)) {
        this.statusMessage = 'Enter a whole Fed No.';
        input.value = this.selectedModeValue(mode);
        this.changeDetector.markForCheck();
        return;
      }
      const parsedFedNo = Number(text);
      if (!this.fedNoValueAllowed(parsedFedNo)) {
        this.statusMessage = this.fedNoInvalidMessage();
        input.value = this.selectedModeValue(mode);
        this.changeDetector.markForCheck();
        return;
      }
      this.writeFedNo(id, parsedFedNo);
      input.value = String(parsedFedNo);
      this.statusMessage = `Saved Fed No ${parsedFedNo} on federation ${id}.`;
      return;
    }
    if (mode === 'xy' || mode === 'destination1' || mode === 'destination2' || mode === 'altDestination1' || mode === 'altDestination2') {
      if (!text) {
        this.writeCoordinate(id, mode, null);
        input.value = '';
        this.statusMessage = `Cleared ${this.coordinateLabel(mode)} on federation ${id}.`;
        return;
      }
      const coord = this.parseCoordinate(text);
      if (!coord || (mode === 'xy' && !this.inSelectedSetup(coord.x, coord.y))) {
        this.statusMessage = coord
          ? this.setupAreaMessage()
          : 'Enter a coordinate as x/y.';
        input.value = this.selectedModeValue(mode);
        return;
      }
      this.writeCoordinate(id, mode, coord);
      input.value = `${coord.x}/${coord.y}`;
      this.statusMessage = `Saved ${this.coordinateLabel(mode)} ${coord.x}/${coord.y} on federation ${id}.`;
      return;
    }
    if (!text) {
      this.writeField(id, mode, null);
      this.statusMessage = `Cleared ${this.fieldLabel(mode)} on federation ${id}.`;
      return;
    }
    const parsed = this.parseFieldInput(mode, text);
    if (parsed === null || !this.fieldValueAllowed(mode, parsed, id)) {
      this.statusMessage = this.fieldInvalidMessage(mode);
      input.value = this.selectedModeValue(mode);
      this.changeDetector.markForCheck();
      return;
    }
    if ((mode === 'order' || mode === 'altOrder') && this.isFollowOrder(parsed)) {
      this.beginFollowUndo();
    }
    this.writeField(id, mode, parsed);
    input.value = this.displayFieldValue(mode, parsed);
    if ((mode === 'order' || mode === 'altOrder') && this.isFollowOrder(parsed)) {
      this.startFollowPick(id, parsed, mode === 'altOrder');
      return;
    }
    this.statusMessage = `Saved ${this.fieldLabel(mode)} ${this.displayFieldValue(mode, parsed)} on federation ${id}.`;
  }

  private formatCoordinate(value: { x: number | null; y: number | null }): string {
    if (value.x === null && value.y === null) {
      return '';
    }
    if (value.x === null) {
      return String(value.y);
    }
    if (value.y === null) {
      return String(value.x);
    }
    return `${value.x}/${value.y}`;
  }

  private parseCoordinate(text: string): Coordinate | null {
    const match = text.match(/^(\d{1,2})\s*[/,\s]\s*(\d{1,2})$/);
    if (!match) {
      return null;
    }
    const x = Number(match[1]);
    const y = Number(match[2]);
    if (x < 1 || x > this.mapWidth || y < 1 || y > this.mapHeight) {
      return null;
    }
    return { x, y };
  }

  private warn(message: string): void {
    this.warningMessage = message;
    this.statusMessage = message;
  }

  private setupAreaMessage(): string {
    if (!this.selectedArmySide) {
      return 'Coordinate must be inside the setup area.';
    }
    const zone = this.setupZones[this.selectedArmySide];
    return `Coordinate must be inside the setup area (x ${zone.minX}–${zone.maxX}, y ${zone.minY}–${zone.maxY}).`;
  }

  protected coordinateLabel(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'): string {
    return this.chipDisplayModes.find((item) => item.value === mode)?.label ?? mode;
  }

  private coordinateShort(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'): string {
    return this.chipDisplayModes.find((item) => item.value === mode)?.short ?? mode;
  }

  private writeCoordinate(
    unitId: number,
    mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
    coord: Coordinate | null,
  ): void {
    this.beginUndo();
    this.markPlanEdited();
    const orderRow = this.ensureOrderRow(unitId);
    const value = coord ? { x: coord.x, y: coord.y } : { x: null, y: null };
    if (mode === 'xy') {
      orderRow.start = value;
    } else if (mode === 'destination1') {
      orderRow.primary.destination1 = value;
    } else if (mode === 'destination2') {
      orderRow.primary.destination2 = value;
    } else if (mode === 'altDestination1') {
      orderRow.alternative.destination1 = value;
    } else {
      orderRow.alternative.destination2 = value;
    }
    if (coord) {
      this.chipPositionOverride.set(unitId, { x: coord.x, y: coord.y });
      if (mode === 'xy') {
        this.placements.set(unitId, { x: coord.x, y: coord.y });
        this.rebuildOccupancyMaps();
      }
    } else {
      this.chipPositionOverride.delete(unitId);
      this.heldPosition.delete(unitId);
    }
    this.layoutRevision += 1;
    this.autoSaveDraft();
    this.endUndo();
  }

  protected keepShiftClickFromSelectingText(event: MouseEvent): void {
    if (!event.shiftKey) {
      return;
    }
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
  }

  protected onCellMouseDown(event: MouseEvent, x: number, y: number): void {
    if (event.button !== 0) {
      return;
    }
    if (this.beginPasteBox(event, x, y)) {
      return;
    }
    if (this.zoomPicking) {
      this.startZoomDrag(x, y);
      return;
    }
    if (
      this.mapPaint ||
      this.followPick ||
      this.awaitingEntrenchment ||
      this.armedUnitNeedsPlacement() ||
      this.deployGroup?.length
    ) {
      return;
    }
    if (this.cellHasFederation(x, y)) {
      return;
    }
    this.mapBandStart = { x, y };
    this.mapBandMoved = false;
    this.mapBandAdditive = event.ctrlKey || event.metaKey;
    this.mapSelectAnchor = { x, y };
    this.mapSelectPointer = { x, y };
    this.mapSelectHover = { x, y };
  }

  protected onChipMouseDown(event: MouseEvent, unitId?: number, kind?: 'own' | 'enemy'): void {
    event.stopPropagation();
    if (this.zoomPicking && unitId !== undefined && kind && event.button === 0) {
      const unit = this.federationUnit(unitId, kind);
      const coord = unit ? (kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit)) : null;
      if (coord) {
        this.startZoomDrag(coord.x, coord.y);
      }
      return;
    }
    if (unitId === undefined || kind !== 'own' || event.button !== 0) {
      return;
    }
    const unit = this.federationUnit(unitId, 'own');
    const coord = unit ? this.displayedOwnCoordinate(unit) : null;
    if (coord && this.beginPasteBox(event, coord.x, coord.y)) {
      return;
    }
    if (event.shiftKey && this.hasPasteSelection()) {
      return;
    }
    this.chipPointerDrag = { unitId, x: event.clientX, y: event.clientY, moved: false };
  }

  @HostListener('document:mousemove', ['$event'])
  protected onDocumentMouseMove(event: MouseEvent): void {
    const drag = this.chipPointerDrag;
    if (!drag || event.buttons !== 1) {
      return;
    }
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) {
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      this.beginChipPointerDrag(drag.unitId);
    }
    this.updatePointerDropTarget(event);
    this.movePointerDragPreview(event);
  }

  @HostListener('document:mouseup', ['$event'])
  protected onDocumentMouseUp(event?: MouseEvent): void {
    if (this.finishZoomDrag()) {
      return;
    }
    if (this.chipPointerDrag?.moved) {
      this.finishChipPointerDrag(event);
      return;
    }
    this.chipPointerDrag = null;
    if (this.pasteBoxStart) {
      const start = this.pasteBoxStart;
      const end = this.pasteBoxHover ?? start;
      const moved = this.pasteBoxMoved;
      this.clearPasteBox();
      if (moved) {
        this.pasteJustFinished = true;
        this.pasteSelectionIntoBox(start, end);
      }
      this.changeDetector.markForCheck();
      return;
    }
    const start = this.mapBandStart;
    const moved = this.mapBandMoved;
    const additive = this.mapBandAdditive;
    const end = this.mapSelectPointer;
    this.mapBandStart = null;
    this.mapBandMoved = false;
    this.mapBandAdditive = false;
    if (!start || !moved || !end) {
      if (start && !moved) {
        this.clearMapSelectMark();
      }
      return;
    }
    this.bandJustFinished = true;
    this.clearDeploySelection();
    this.selectMapFederationsInArea(start, end, additive);
    this.clearMapSelectMark();
    this.changeDetector.markForCheck();
  }

  protected onCellMouseEnter(event: MouseEvent, x: number, y: number): void {
    this.onPasteBoxMove(x, y);
    this.onDeployPreviewMove(event, x, y);
    this.onMapDeployPreviewMove(event, x, y);
    this.onMapSelectPreviewMove(event, x, y);
    if (this.zoomPicking && this.zoomAnchor && this.onMap(x, y) && !this.sameCell(this.zoomHover, { x, y })) {
      this.zoomHover = { x, y };
      this.zoomDragMoved = true;
      this.changeDetector.markForCheck();
    }
  }

  protected onCellDragOver(event: DragEvent, x: number, y: number): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (!this.sameCell(this.dropTargetCell, { x, y })) {
      this.dropTargetCell = { x, y };
      this.changeDetector.markForCheck();
    }
  }

  protected isDropTarget(x: number, y: number): boolean {
    return this.chipDragActive && this.inDragDestinationBox(x, y);
  }

  private beginChipPointerDrag(unitId: number): void {
    this.draggingUnitId = unitId;
    this.dropTargetCell = null;
    this.dropHandled = false;
    this.chipDragActive = true;
    if (this.placements.has(unitId) && !this.selectedMapFederations.includes(unitId)) {
      const unit = this.federationUnit(unitId, 'own');
      const coord = unit ? this.displayedOwnCoordinate(unit) : null;
      if (coord) {
        this.selectOnlyMapFederation(unitId, coord);
      }
    }
    this.draggingMapGroup = this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId);
    this.showPointerDragPreview(unitId);
    this.changeDetector.markForCheck();
  }

  private updatePointerDropTarget(event: MouseEvent): void {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const cell = hit instanceof Element ? hit.closest('.cell') : null;
    if (cell instanceof HTMLElement) {
      const x = Number(cell.dataset['x']);
      const y = Number(cell.dataset['y']);
      if (this.onMap(x, y) && !this.sameCell(this.dropTargetCell, { x, y })) {
        this.dropTargetCell = { x, y };
        this.changeDetector.markForCheck();
      }
      return;
    }
    if (this.dropTargetCell) {
      this.dropTargetCell = null;
      this.changeDetector.markForCheck();
    }
  }

  private finishChipPointerDrag(event?: MouseEvent): void {
    const unitId = this.chipPointerDrag?.unitId ?? this.draggingUnitId;
    if (event) {
      this.updatePointerDropTarget(event);
    }
    const target = this.dropTargetCell;
    const hit = event ? document.elementFromPoint(event.clientX, event.clientY) : null;
    const overTray = hit instanceof Element && !!hit.closest('#deploy-panel');
    this.chipPointerDrag = null;
    this.chipDragJustFinished = true;
    if (unitId && overTray) {
      this.dropHandled = true;
      if (this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId)) {
        this.returnSelectedToPool();
      } else {
        this.returnToPool(unitId);
      }
    } else if (unitId && target) {
      this.finishCellDrop(unitId, target.x, target.y);
    }
    this.draggingUnitId = null;
    this.dropTargetCell = null;
    this.dropHandled = false;
    this.chipDragActive = false;
    this.draggingMapGroup = false;
    this.lastPaletteDragAt = performance.now();
    this.clearPointerDragPreview();
    this.clearGroupDragPreview();
    this.changeDetector.markForCheck();
  }

  private showPointerDragPreview(unitId: number): void {
    this.clearPointerDragPreview();
    const preview = document.createElement('div');
    preview.className = 'pointer-drag-preview';
    const mapGroup = this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId);
    const trayGroup = !mapGroup && !!this.deployGroup && this.deployGroup.length > 1 && this.deployGroup.includes(unitId);
    if (mapGroup) {
      this.fillMapGroupDragPreview(preview, unitId);
    } else if (trayGroup) {
      this.fillTrayGroupDragPreview(preview, this.deployGroup ?? [unitId], unitId);
    } else {
      this.fillSingleDragPreview(preview, unitId);
    }
    this.stampDragPreview(preview);
    preview.style.position = 'fixed';
    preview.style.zIndex = '40';
    preview.style.pointerEvents = 'none';
    document.body.appendChild(preview);
    this.pointerDragPreview = preview;
  }

  private stampDragPreview(node: HTMLElement): void {
    const sample = this.host.nativeElement.querySelector('*');
    const contentAttr = sample
      ? [...sample.attributes].find((attr) => attr.name.startsWith('_ngcontent'))
      : null;
    if (!contentAttr) {
      return;
    }
    const stamp = (element: Element): void => {
      element.setAttribute(contentAttr.name, contentAttr.value);
      for (const child of element.children) {
        stamp(child);
      }
    };
    stamp(node);
  }

  private fillSingleDragPreview(preview: HTMLElement, unitId: number): void {
    const chip = this.cloneDragChip(unitId);
    const live = this.liveDragChip(unitId);
    const rect = live?.getBoundingClientRect();
    const width = Math.max((rect?.width ?? 44) * 1.35, 52);
    const height = Math.max((rect?.height ?? 28) * 1.35, 34);
    preview.style.width = `${width}px`;
    preview.style.height = `${height}px`;
    if (chip) {
      chip.style.width = '100%';
      chip.style.height = '100%';
      preview.appendChild(chip);
    }
    this.pointerDragHotspot = { x: width / 2, y: height / 2 };
  }

  private fillMapGroupDragPreview(preview: HTMLElement, draggedId: number): void {
    const members: Array<{ unit: FederationUnit; coord: Coordinate }> = [];
    for (const id of this.selectedMapFederations) {
      const unit = this.federationUnit(id, 'own');
      const coord = unit ? this.displayedOwnCoordinate(unit) : null;
      if (unit && coord) {
        members.push({ unit, coord });
      }
    }
    const dragged = members.find((member) => member.unit.id === draggedId);
    const sample = document.querySelector('.map-grid .cell');
    const cellRect = sample?.getBoundingClientRect();
    const cellW = cellRect?.width || 44;
    const cellH = cellRect?.height || 28;
    if (!dragged || members.length < 2) {
      this.fillSingleDragPreview(preview, draggedId);
      return;
    }
    const minX = Math.min(...members.map((member) => member.coord.x));
    const minY = Math.min(...members.map((member) => member.coord.y));
    const maxX = Math.max(...members.map((member) => member.coord.x));
    const maxY = Math.max(...members.map((member) => member.coord.y));
    preview.style.width = `${(maxX - minX + 1) * cellW}px`;
    preview.style.height = `${(maxY - minY + 1) * cellH}px`;
    const byCell = new Map<string, FederationUnit[]>();
    for (const member of members) {
      const key = this.coordKey(member.coord.x, member.coord.y);
      const list = byCell.get(key) ?? [];
      list.push(member.unit);
      byCell.set(key, list);
    }
    for (const [key, units] of byCell) {
      const [xText, yText] = key.split(',');
      const cellBox = document.createElement('div');
      cellBox.className = units.length > 1 ? 'group-drag-cell stacked' : 'group-drag-cell';
      cellBox.style.left = `${(Number(xText) - minX) * cellW}px`;
      cellBox.style.top = `${(Number(yText) - minY) * cellH}px`;
      cellBox.style.width = `${cellW}px`;
      cellBox.style.height = `${cellH}px`;
      for (const unit of units) {
        const chip = this.cloneDragChip(unit.id);
        if (chip) {
          cellBox.appendChild(chip);
        }
      }
      preview.appendChild(cellBox);
    }
    this.pointerDragHotspot = {
      x: (dragged.coord.x - minX) * cellW + cellW / 2,
      y: (dragged.coord.y - minY) * cellH + cellH / 2,
    };
  }

  private fillTrayGroupDragPreview(preview: HTMLElement, ids: number[], draggedId: number): void {
    const live = this.liveDragChip(draggedId);
    const rect = live?.getBoundingClientRect();
    const cellW = Math.max(rect?.width ?? 44, 44);
    const cellH = Math.max(rect?.height ?? 28, 28);
    preview.style.width = `${ids.length * cellW}px`;
    preview.style.height = `${cellH}px`;
    ids.forEach((id, index) => {
      const chip = this.cloneDragChip(id);
      if (!chip) {
        return;
      }
      chip.style.position = 'absolute';
      chip.style.left = `${index * cellW}px`;
      chip.style.top = '0';
      chip.style.width = `${cellW}px`;
      chip.style.height = `${cellH}px`;
      preview.appendChild(chip);
    });
    const draggedIndex = Math.max(0, ids.indexOf(draggedId));
    this.pointerDragHotspot = { x: draggedIndex * cellW + cellW / 2, y: cellH / 2 };
  }

  private liveDragChip(unitId: number): HTMLElement | null {
    const live = document.querySelector(`.unit-card.own[data-unit-id="${unitId}"]`);
    return live instanceof HTMLElement ? live : null;
  }

  private cloneDragChip(unitId: number): HTMLElement | null {
    const live = this.liveDragChip(unitId);
    if (!live) {
      return null;
    }
    const chip = live.cloneNode(true) as HTMLElement;
    chip.removeAttribute('draggable');
    chip.classList.remove('dragging-source', 'group-dragging');
    chip.style.width = '100%';
    chip.style.height = '100%';
    chip.style.opacity = '1';
    return chip;
  }

  private movePointerDragPreview(event: MouseEvent): void {
    if (!this.pointerDragPreview) {
      return;
    }
    this.pointerDragPreview.style.left = `${event.clientX - this.pointerDragHotspot.x}px`;
    this.pointerDragPreview.style.top = `${event.clientY - this.pointerDragHotspot.y}px`;
    const box = this.pointerDragPreview.getBoundingClientRect();
    const left = Math.min(Math.max(0, box.left), Math.max(0, window.innerWidth - box.width));
    const top = Math.min(Math.max(0, box.top), Math.max(0, window.innerHeight - box.height));
    this.pointerDragPreview.style.left = `${left}px`;
    this.pointerDragPreview.style.top = `${top}px`;
  }

  private clearPointerDragPreview(): void {
    this.pointerDragPreview?.remove();
    this.pointerDragPreview = null;
  }

  private inDragDestinationBox(x: number, y: number): boolean {
    const bounds = this.dragDestinationBounds();
    return !!bounds && x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
  }

  private dragDestinationBounds(): { minX: number; maxX: number; minY: number; maxY: number } | null {
    if (!this.chipDragActive || !this.dropTargetCell || this.draggingUnitId === null) {
      return null;
    }
    const ids = this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(this.draggingUnitId)
      ? this.selectedMapFederations
      : [this.draggingUnitId];
    const originUnit = this.federationUnit(this.draggingUnitId, 'own');
    const origin = originUnit ? this.displayedOwnCoordinate(originUnit) : this.dropTargetCell;
    if (!origin) {
      return { minX: this.dropTargetCell.x, maxX: this.dropTargetCell.x, minY: this.dropTargetCell.y, maxY: this.dropTargetCell.y };
    }
    const dx = this.dropTargetCell.x - origin.x;
    const dy = this.dropTargetCell.y - origin.y;
    const coords = ids
      .map((id) => {
        const unit = this.federationUnit(id, 'own');
        return unit ? this.displayedOwnCoordinate(unit) : null;
      })
      .filter((coord): coord is Coordinate => !!coord)
      .map((coord) => ({ x: coord.x + dx, y: coord.y + dy }));
    if (!coords.length) {
      return { minX: this.dropTargetCell.x, maxX: this.dropTargetCell.x, minY: this.dropTargetCell.y, maxY: this.dropTargetCell.y };
    }
    return {
      minX: Math.min(...coords.map((coord) => coord.x)),
      maxX: Math.max(...coords.map((coord) => coord.x)),
      minY: Math.min(...coords.map((coord) => coord.y)),
      maxY: Math.max(...coords.map((coord) => coord.y)),
    };
  }

  private selectedGroupBounds(): { minX: number; maxX: number; minY: number; maxY: number } | null {
    if (this.selectedMapFederations.length < 2) {
      return null;
    }
    const coords = this.selectedMapFederations
      .map((id) => {
        const unit = this.federationUnit(id, 'own');
        return unit ? this.displayedOwnCoordinate(unit) : null;
      })
      .filter((coord): coord is Coordinate => !!coord);
    if (coords.length < 2) {
      return null;
    }
    return {
      minX: Math.min(...coords.map((coord) => coord.x)),
      maxX: Math.max(...coords.map((coord) => coord.x)),
      minY: Math.min(...coords.map((coord) => coord.y)),
      maxY: Math.max(...coords.map((coord) => coord.y)),
    };
  }

  protected isDragSource(unitId: number): boolean {
    if (!this.chipDragActive || this.draggingUnitId === null) {
      return false;
    }
    if (this.draggingUnitId === unitId) {
      return true;
    }
    if (this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId)) {
      return true;
    }
    return !!(this.deployGroup && this.deployGroup.length > 1 && this.deployGroup.includes(unitId));
  }

  protected onCellDrop(event: DragEvent, x: number, y: number): void {
    event.preventDefault();
    const unitId = this.droppedUnitId(event);
    if (!unitId) {
      return;
    }
    this.finishCellDrop(unitId, x, y);
  }

  private finishCellDrop(unitId: number, x: number, y: number): void {
    this.dropHandled = true;
    this.lastDropAt = performance.now();
    const placed = this.placements.has(unitId);
    if (placed && this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId)) {
      this.dropSelectedMapFederations(unitId, x, y);
      this.changeDetector.markForCheck();
      return;
    }
    if (!placed && this.deployGroup && this.deployGroup.length > 1 && this.deployGroup.includes(unitId)) {
      this.dropTrayGroup(x, y);
      this.changeDetector.markForCheck();
      return;
    }
    if (placed && !this.isDestinationMode(this.chipDisplayMode)) {
      if (this.placeFederation(unitId, x, y)) {
        this.clearSelectionAfterMove();
      }
      this.changeDetector.markForCheck();
      return;
    }
    if (this.isDestinationMode(this.chipDisplayMode)) {
      if (this.setDestination(unitId, this.chipDisplayMode, x, y)) {
        this.statusMessage = `Set ${this.coordinateLabel(this.chipDisplayMode)} for federation ${unitId} to ${x}/${y}.`;
        if (placed) {
          this.clearSelectionAfterMove();
        } else {
          this.selectFederation(unitId, 'own');
          this.armedFederationId = unitId;
        }
      }
      if (!placed && this.inSelectedSetup(x, y)) {
        this.placeFederation(unitId, x, y);
      }
      this.changeDetector.markForCheck();
      return;
    }
    this.placeFederation(unitId, x, y);
    this.changeDetector.markForCheck();
  }

  private dropSelectedMapFederations(draggedId: number, x: number, y: number): void {
    const destinationMode = this.isDestinationMode(this.chipDisplayMode) ? this.chipDisplayMode : null;
    const origin = destinationMode
      ? this.groupDragOrigin(draggedId)
      : (this.placements.get(draggedId) ?? null);
    if (!origin) {
      return;
    }
    const dx = x - origin.x;
    const dy = y - origin.y;
    if (dx === 0 && dy === 0) {
      return;
    }
    const moves: Array<{ id: number; to: Coordinate }> = [];
    for (const id of this.selectedMapFederations) {
      const from = destinationMode ? this.groupDragOrigin(id) : (this.placements.get(id) ?? null);
      if (!from) {
        this.warn('Drop rejected: a selected federation has no square to move from.');
        return;
      }
      moves.push({ id, to: { x: from.x + dx, y: from.y + dy } });
    }
    const rejection = destinationMode
      ? this.groupDestinationMoveRejection(moves)
      : this.groupStartMoveRejection(moves);
    if (rejection) {
      this.warn(rejection);
      return;
    }
    this.beginUndo();
    try {
      this.markPlanEdited();
      if (destinationMode) {
        for (const move of moves) {
          this.writeDestinationCoordinate(move.id, destinationMode, move.to);
        }
      } else {
        for (const move of moves) {
          this.placements.set(move.id, { x: move.to.x, y: move.to.y });
          this.syncSetupCoordinate(move.id, move.to);
          this.chipPositionOverride.delete(move.id);
        }
        this.rebuildOccupancyMaps();
      }
      this.layoutRevision += 1;
      this.autoSaveDraft();
    } finally {
      this.endUndo();
    }
    this.clearSelectionAfterMove();
    this.statusMessage = destinationMode
      ? `Set ${this.coordinateLabel(destinationMode)} for ${moves.length} federations.`
      : `Moved ${moves.length} federations.`;
    this.changeDetector.markForCheck();
  }

  private clearSelectionAfterMove(): void {
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    this.highlightedFederationId = null;
    this.armedFederationId = null;
    this.lastPlacedFederationId = null;
    this.clearMapDeployAreaMark();
  }

  private groupDragOrigin(unitId: number): Coordinate | null {
    const unit = this.federationUnit(unitId, 'own');
    return unit ? this.displayedOwnCoordinate(unit) : null;
  }

  private groupDestinationMoveRejection(moves: Array<{ id: number; to: Coordinate }>): string | null {
    if (moves.some((move) => !this.onMap(move.to.x, move.to.y))) {
      return 'Coordinate must be on the battlefield.';
    }
    return null;
  }

  private groupStartMoveRejection(moves: Array<{ id: number; to: Coordinate }>): string | null {
    const moving = new Set(moves.map((move) => move.id));
    const targets = new Set<string>();
    for (const move of moves) {
      if (!this.inSelectedSetup(move.to.x, move.to.y)) {
        return 'Drop rejected: outside setup area.';
      }
      const key = this.coordKey(move.to.x, move.to.y);
      if (targets.has(key)) {
        return 'Drop rejected: two federations cannot share a start square.';
      }
      targets.add(key);
      const terrainMessage = this.terrainPlacementRejection(move.id, move.to.x, move.to.y);
      if (terrainMessage) {
        return terrainMessage;
      }
      const fortressMessage = this.fortressPlacementRejection(move.id, move.to.x, move.to.y);
      if (fortressMessage?.includes('fortress wall')) {
        return fortressMessage;
      }
      const occupant = this.ownByCoord.get(key);
      if (occupant && !moving.has(occupant.id)) {
        return `Drop rejected: ${move.to.x}/${move.to.y} is occupied.`;
      }
    }
    return this.groupFortressMoveRejection(moves, moving);
  }

  private groupFortressMoveRejection(
    moves: Array<{ id: number; to: Coordinate }>,
    moving: Set<number>,
  ): string | null {
    if (!this.parsedTurn?.battleBrief.fortress) {
      return null;
    }
    const plannedOwn = new Map<string, number>();
    for (const [id, coord] of this.placements) {
      if (!moving.has(id)) {
        plannedOwn.set(this.coordKey(coord.x, coord.y), id);
      }
    }
    for (const move of moves) {
      plannedOwn.set(this.coordKey(move.to.x, move.to.y), move.id);
    }
    const zones = new Set<string>();
    for (const move of moves) {
      const role = this.fortressRoles().get(this.coordKey(move.to.x, move.to.y));
      if (role?.role === 'interior' && this.fortressZoneHasInterior(role.zone)) {
        zones.add(role.zone);
      }
    }
    for (const zone of zones) {
      let holders = 0;
      this.fortressRoles().forEach((role, key) => {
        if (role.zone !== zone || role.role !== 'interior') {
          return;
        }
        if (plannedOwn.has(key) || this.enemyByCoord.get(key)) {
          holders += 1;
        }
      });
      if (holders > 1) {
        return 'Drop rejected: the fortress already holds a federation.';
      }
    }
    return null;
  }

  private writeDestinationCoordinate(
    unitId: number,
    mode: 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
    coord: Coordinate,
  ): void {
    const orderRow = this.ensureOrderRow(unitId);
    if (mode === 'destination1') {
      orderRow.primary.destination1 = { x: coord.x, y: coord.y };
    } else if (mode === 'destination2') {
      orderRow.primary.destination2 = { x: coord.x, y: coord.y };
    } else if (mode === 'altDestination1') {
      orderRow.alternative.destination1 = { x: coord.x, y: coord.y };
    } else {
      orderRow.alternative.destination2 = { x: coord.x, y: coord.y };
    }
    this.chipPositionOverride.delete(unitId);
  }

  private showChipDragPreview(event: DragEvent, unitId: number): void {
    this.clearGroupDragPreview();
    const source = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    if (!source || !event.dataTransfer) {
      return;
    }
    const preview = source.cloneNode(true) as HTMLElement;
    preview.classList.add('unit-drag-preview');
    preview.removeAttribute('draggable');
    const rect = source.getBoundingClientRect();
    const width = Math.max(rect.width * 1.7, 52);
    const height = Math.max(rect.height * 1.7, 34);
    preview.style.position = 'fixed';
    preview.style.top = '-2000px';
    preview.style.left = '-2000px';
    preview.style.width = `${width}px`;
    preview.style.height = `${height}px`;
    preview.style.pointerEvents = 'none';
    (source.closest('app-root') ?? document.body).appendChild(preview);
    this.groupDragPreview = preview;
    event.dataTransfer.setDragImage(preview, width / 2, height / 2);
    this.changeDetector.markForCheck();
  }

  private showGroupDragPreview(event: DragEvent, draggedId: number): void {
    this.clearGroupDragPreview();
    const source = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const cell = source?.closest('.cell');
    const cellRect = cell?.getBoundingClientRect();
    if (!source || !cellRect || !event.dataTransfer) {
      return;
    }
    const members: Array<{ unit: FederationUnit; coord: Coordinate }> = [];
    for (const id of this.selectedMapFederations) {
      const unit = this.federationUnit(id, 'own');
      const coord = unit ? this.displayedOwnCoordinate(unit) : null;
      if (unit && coord) {
        members.push({ unit, coord });
      }
    }
    const dragged = members.find((member) => member.unit.id === draggedId);
    if (!dragged || members.length < 2) {
      return;
    }
    const minX = Math.min(...members.map((member) => member.coord.x));
    const minY = Math.min(...members.map((member) => member.coord.y));
    const maxX = Math.max(...members.map((member) => member.coord.x));
    const maxY = Math.max(...members.map((member) => member.coord.y));
    const cellW = cellRect.width;
    const cellH = cellRect.height;
    const preview = document.createElement('div');
    preview.className = 'group-drag-preview';
    preview.style.position = 'fixed';
    preview.style.top = '-2000px';
    preview.style.left = '-2000px';
    preview.style.pointerEvents = 'none';
    preview.style.width = `${(maxX - minX + 1) * cellW}px`;
    preview.style.height = `${(maxY - minY + 1) * cellH}px`;
    const byCell = new Map<string, FederationUnit[]>();
    for (const member of members) {
      const key = this.coordKey(member.coord.x, member.coord.y);
      const list = byCell.get(key) ?? [];
      list.push(member.unit);
      byCell.set(key, list);
    }
    for (const [key, units] of byCell) {
      const [xText, yText] = key.split(',');
      const cellBox = document.createElement('div');
      cellBox.className = units.length > 1 ? 'group-drag-cell stacked' : 'group-drag-cell';
      cellBox.style.position = 'absolute';
      cellBox.style.display = 'grid';
      cellBox.style.left = `${(Number(xText) - minX) * cellW}px`;
      cellBox.style.top = `${(Number(yText) - minY) * cellH}px`;
      cellBox.style.width = `${cellW}px`;
      cellBox.style.height = `${cellH}px`;
      if (units.length > 1) {
        cellBox.style.gridTemplateColumns = '1fr 1fr';
        cellBox.style.gridAutoRows = '1fr';
      }
      for (const unit of units) {
        const chip = this.groupDragChip(unit);
        if (chip) {
          cellBox.appendChild(chip);
        }
      }
      preview.appendChild(cellBox);
    }
    (source.closest('app-root') ?? document.body).appendChild(preview);
    this.groupDragPreview = preview;
    this.draggingMapGroup = true;
    const offsetX = (dragged.coord.x - minX) * cellW + (event.clientX - cellRect.left);
    const offsetY = (dragged.coord.y - minY) * cellH + (event.clientY - cellRect.top);
    event.dataTransfer.setDragImage(preview, offsetX, offsetY);
    this.changeDetector.markForCheck();
  }

  private groupDragChip(unit: FederationUnit): HTMLElement | null {
    const live = document.querySelector(`.cell-chips .unit-card.own[data-unit-id="${unit.id}"]`);
    if (!(live instanceof HTMLElement)) {
      return null;
    }
    const chip = live.cloneNode(true) as HTMLElement;
    chip.removeAttribute('draggable');
    chip.classList.remove('group-dragging');
    chip.style.width = '100%';
    chip.style.height = '100%';
    return chip;
  }

  private clearGroupDragPreview(): void {
    this.groupDragPreview?.remove();
    this.groupDragPreview = null;
    if (this.draggingMapGroup) {
      this.draggingMapGroup = false;
      this.changeDetector.markForCheck();
    }
  }

  private droppedUnitId(event: DragEvent): number {
    const fromEvent = Number(event.dataTransfer?.getData('text/plain') ?? '');
    if (fromEvent) {
      return fromEvent;
    }
    return this.draggingUnitId ?? 0;
  }

  protected onCellClick(event: MouseEvent, x: number, y: number): void {
    if (performance.now() - this.lastDropAt < 400) {
      return;
    }
    if (this.chipDragJustFinished) {
      this.chipDragJustFinished = false;
      return;
    }
    if (this.pasteJustFinished) {
      this.pasteJustFinished = false;
      return;
    }
    if (this.bandJustFinished) {
      this.bandJustFinished = false;
      return;
    }
    if (this.zoomPicking) {
      if (this.zoomSkipClick) {
        this.zoomSkipClick = false;
        return;
      }
      if (this.zoomAnchor && this.sameCell(this.zoomAnchor, { x, y }) && !this.zoomDragMoved) {
        return;
      }
      this.pickZoomCorner(x, y);
      return;
    }
    if (this.mapPaint) {
      const painted = this.ownSetupUnitAt(x, y);
      if (painted) {
        this.applyMapPaint(painted.id, 'own');
        return;
      }
      this.stopMapPaint();
      return;
    }
    if (this.awaitingEntrenchment) {
      if (this.inSelectedSetup(x, y)) {
        this.placeEntrenchment(x, y);
        return;
      }
      this.awaitingEntrenchment = false;
    }
    if (this.deployGroup?.length) {
      this.onDeployAreaClick(event, x, y);
      return;
    }
    if (this.mapSelectAnchor && event.shiftKey) {
      this.finishMapFederationSelection({ x, y });
      return;
    }
    if (this.armedUnitNeedsPlacement()) {
      if (!this.inSelectedSetup(x, y)) {
        this.warn(`This is not allowed. ${this.setupAreaMessage()}`);
        return;
      }
      const unitId = this.armedFederationId;
      if (unitId !== null) {
        this.placeFederation(unitId, x, y);
      }
      return;
    }
    if (
      this.isDestinationMode(this.chipDisplayMode) &&
      this.highlightedFederationKind === 'own' &&
      this.highlightedFederationId !== null &&
      this.selectedMapFederations.length <= 1 &&
      !this.cellHasFederation(x, y)
    ) {
      this.placeDestination(this.chipDisplayMode, x, y);
      return;
    }
    if (!this.cellHasFederation(x, y) && this.hasMapFederationSelection()) {
      this.clearAllFederationSelection();
      this.inspectEmptySquare(x, y);
      return;
    }
    if (this.deployRangeAnchor !== null) {
      this.deployRangeAnchor = null;
    }
    if (!this.cellHasFederation(x, y)) {
      this.inspectEmptySquare(x, y);
    }
  }

  protected onCellContextMenu(event: MouseEvent, x: number, y: number): void {
    event.preventDefault();
    if (this.clearEntrenchmentAt(x, y)) {
      return;
    }
    const own = this.ownSetupUnitAt(x, y);
    if (!own) {
      this.openPaintMenu();
      return;
    }
    if (this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(own.id)) {
      this.openChipModeMenu(own.id, true);
      return;
    }
    const coord = this.displayedOwnCoordinate(own);
    if (coord && !this.selectedMapFederations.includes(own.id)) {
      this.selectOnlyMapFederation(own.id, coord);
    }
    this.openChipModeMenu(own.id);
  }

  private openPaintMenu(): void {
    this.valueEntry = null;
    this.valueAction = null;
    this.followPick = null;
    this.mapPaint = null;
    this.settingsWalk = null;
    this.endFollowUndo();
    this.endSettingsUndo();
    this.chipModeMenu = { paint: true };
  }

  protected beginEntrenchmentPlacement(event: MouseEvent): void {
    event.stopPropagation();
    if (this.awaitingEntrenchment) {
      this.awaitingEntrenchment = false;
      this.statusMessage = 'Entrenchment placement cancelled.';
      return;
    }
    const limit = this.entrenchmentLimit();
    if (limit === 0) {
      return;
    }
    if (this.firstEmptyEntrenchment() < 0) {
      this.entrenchmentWarning = `No free fortress entrenchment. All ${limit} slots are in use.`;
      return;
    }
    this.awaitingEntrenchment = true;
    this.highlightedFederationId = null;
    this.statusMessage = 'Click squares in the deployment area to place entrenchments. Click elsewhere to stop.';
  }

  @HostListener('document:click', ['$event'])
  protected cancelEntrenchmentOnClickElsewhere(event: MouseEvent): void {
    if (this.settingsMenuOpen) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.header-actions')) {
        this.settingsMenuOpen = false;
        this.changeDetector.markForCheck();
      }
    }
    if (this.viewMenuOpen) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.view-switch')) {
        this.viewMenuOpen = false;
        this.changeDetector.markForCheck();
      }
    }
    if (!this.awaitingEntrenchment) {
      this.clearMapSelectionOnOutsideClick(event);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('.cell.deployment')) {
      this.clearMapSelectionOnOutsideClick(event);
      return;
    }
    this.awaitingEntrenchment = false;
    this.clearMapSelectionOnOutsideClick(event);
  }

  private clearMapSelectionOnOutsideClick(event: MouseEvent): void {
    if (!this.selectedMapFederations.length) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('.cell') || target?.closest('.unit-card') || target?.closest('.warning-dialog')) {
      return;
    }
    if (target?.closest('.chip-display-picker')) {
      return;
    }
    this.clearMapFederationSelection();
    this.statusMessage = 'Selection cleared.';
  }

  protected clearEntrenchments(): void {
    this.markPlanEdited();
    this.fortressEntrenchments = this.emptyFortressEntrenchments();
    this.awaitingEntrenchment = false;
    this.statusMessage = 'Fortress entrenchments cleared.';
    this.autoSaveDraft();
  }

  protected clearEntrenchmentSlot(slot: number): void {
    const index = slot - 1;
    if (!this.fortressEntrenchments[index]) {
      return;
    }
    this.markPlanEdited();
    this.fortressEntrenchments[index] = { x: null, y: null };
    this.statusMessage = `Entrenchment ${slot} cleared.`;
    this.autoSaveDraft();
  }

  protected onEntrenchmentEdited(): void {
    this.markPlanEdited();
    this.autoSaveDraft();
  }

  protected hasEntrenchment(x: number, y: number): boolean {
    return this.entrenchmentIndexAt(x, y) >= 0;
  }

  protected onTrayDrop(event: DragEvent): void {
    event.preventDefault();
    this.dropHandled = true;
    this.dropTargetCell = null;
    const unitId = Number(event.dataTransfer?.getData('text/plain') ?? '') || this.draggingUnitId || 0;
    if (this.selectedMapFederations.length > 1 && this.selectedMapFederations.includes(unitId)) {
      this.returnSelectedToPool();
      this.changeDetector.markForCheck();
      return;
    }
    this.returnToPool(unitId);
    this.changeDetector.markForCheck();
  }

  protected onTrayDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  protected getUnplacedUnits(): FederationUnit[] {
    if (!this.selectedArmy) {
      return [];
    }
    return this.selectedArmy.units.filter((unit) => !this.displayedOwnCoordinate(unit));
  }

  protected getPlacedCount(): number {
    return this.placements.size;
  }

  protected getTotalCount(): number {
    return this.getPlacementLimit() ?? 0;
  }

  protected getAvailableCount(): number {
    return this.selectedArmy?.units.length ?? 0;
  }

  protected getArmyLabel(side: ArmySide): string {
    const army = this.parsedTurn?.armies.find((item) => item.side === side);
    return army?.name ?? 'Unknown';
  }

  protected canExport(): boolean {
    return !!this.selectedArmy && !!this.selectedArmySide && !!this.header;
  }

  private turnFileKinds(text: string): { setup: boolean; results: boolean } {
    return turnFileKinds(text);
  }

  private async routeTurnFile(text: string, fileName: string): Promise<void> {
    const kinds = this.turnFileKinds(text);
    if (kinds.setup && kinds.results) {
      this.turnKindChoice = { text, fileName };
      this.changeDetector.markForCheck();
      return;
    }
    if (kinds.setup) {
      await this.loadBattlefieldSetup(text, fileName);
      return;
    }
    if (kinds.results) {
      await this.loadBattlefieldReplay(text, fileName);
      return;
    }
    this.parseError = 'That file has no battlefield setup or replay.';
  }

  private async loadBattlefieldSetup(text: string, fileName: string): Promise<void> {
    if (!this.turnFileKinds(text).setup) {
      this.parseError = 'That file has no battlefield setup.';
      return;
    }
    const setup = this.readSetupLaunch(text);
    if (!setup) {
      this.parseError = 'That battle field could not be read.';
      return;
    }
    this.replayHandoff.rememberSetup(text, fileName, setup);
    this.replayHandoff.clearResults();
    await this.betaData.archiveTurn(fileName, text);
    await this.loadSetupFile(text, fileName);
    const generation = this.turnLoadGeneration;
    if (this.loadedTurnText !== text || generation !== this.turnLoadGeneration) {
      return;
    }
    if (this.turnFileKinds(text).results) {
      this.replayHandoff.rememberResults(text, fileName);
      await this.applyOpponentDeployment();
      this.changeDetector.markForCheck();
      return;
    }
    const code = expectedResultsCode(fileName, text);
    const found = code ? await this.betaData.findTurnFile(code, setup.simNumber) : null;
    if (this.loadedTurnText !== text || generation !== this.turnLoadGeneration) {
      return;
    }
    if (found && this.turnFileKinds(found.turnText).results) {
      this.replayHandoff.rememberResults(found.turnText, found.fileName);
      await this.applyOpponentDeployment();
      this.changeDetector.markForCheck();
      return;
    }
    this.replayHandoff.clearResults();
    await this.applyOpponentDeployment();
    this.changeDetector.markForCheck();
  }

  private async loadBattlefieldReplay(text: string, fileName: string): Promise<void> {
    if (!this.turnFileKinds(text).results) {
      this.parseError = 'That file has no battlefield replay.';
      return;
    }
    this.replayHandoff.rememberResults(text, fileName);
    await this.applyOpponentDeployment();
    await this.betaData.archiveTurn(fileName, text);
    if (this.turnFileKinds(text).setup) {
      const setup = this.readSetupLaunch(text);
      if (setup) {
        this.replayHandoff.rememberSetup(text, fileName, setup);
      }
    } else {
      await this.rememberPreviousSetup(fileName, text);
    }
    await this.openResultsReplay(text, this.replayHandoff.setupText, fileName);
  }

  private async rememberPreviousSetup(fileName: string, text: string): Promise<void> {
    const code = expectedSetupCode(fileName, text);
    const simMatch = text.match(/Simulated battle No\.\s*(\d+)/i);
    const sim = simMatch ? Number(simMatch[1]) : null;
    const found = code ? await this.betaData.findSetupFile(code, sim) : null;
    if (found && this.turnFileKinds(found.turnText).setup) {
      const setup = this.readSetupLaunch(found.turnText);
      if (setup) {
        this.replayHandoff.rememberSetup(found.turnText, found.fileName, setup);
      }
    }
  }

  private async loadSetupFile(text: string, fileName: string): Promise<void> {
    const generation = ++this.turnLoadGeneration;
    this.loading = true;
    this.parseError = '';
    this.exportError = '';
    this.statusMessage = '';
    this.clearSaveNotice();
    this.betaStoreWarning = '';
    this.turnLoadChoice = null;
    this.chipIndexKey = '';
    this.chipsByCell.clear();
    this.changeDetector.markForCheck();

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      if (generation !== this.turnLoadGeneration) {
        return;
      }
      let parseError: string | null = null;
      let gameId: string | null = null;
      let simulationNumber: number | null = null;
      let army: ArmySide | null = null;
      try {
        this.parseTurnText(text);
        gameId = this.header?.gameId ?? null;
        simulationNumber = this.header?.simulationNumber ?? null;
        army = this.selectedArmySide;
        await this.offerMatchingSim(generation);
      } catch (error) {
        parseError = error instanceof Error ? error.message : 'Unable to parse this turn file.';
        this.parseError = parseError;
        this.parsedTurn = null;
        this.rows = [];
      }
      const storedName = turnArchiveName(text, 'Setup') ?? fileName;
      await this.storeTurnForBeta(storedName, text, parseError, gameId, simulationNumber, army);
    } catch (error) {
      if (generation !== this.turnLoadGeneration) {
        return;
      }
      this.parseError = error instanceof Error ? error.message : 'Unable to parse this turn file.';
      this.parsedTurn = null;
      this.rows = [];
    } finally {
      if (generation === this.turnLoadGeneration) {
        this.loading = false;
        this.changeDetector.markForCheck();
        this.queueLaptopRowFit();
      }
    }
  }

  private async openResultsReplay(text: string, setupText: string | null, fileName = 'battle.txt'): Promise<void> {
    const storedName = turnArchiveName(text, 'Battle') ?? fileName;
    await this.storeTurnForBeta(storedName, text, null, null, null, null);
    let battles;
    try {
      battles = this.replayParser.parse(text);
    } catch {
      this.parseError = 'That results file could not be read.';
      this.changeDetector.markForCheck();
      return;
    }
    if (!battles.length) {
      this.parseError = 'No simulated battle was found in that file.';
      this.changeDetector.markForCheck();
      return;
    }

    this.replayHandoff.rememberResults(text, fileName);
    const setup = setupText ? this.readSetupLaunch(setupText) : null;
    if (setup && setupText) {
      this.replayHandoff.rememberSetup(setupText, this.replayHandoff.setupFileName || fileName, setup);
    } else if (!this.replayHandoff.launch) {
      this.replayHandoff.launch = {
        mode: 'different',
        simNumber: null,
        label: null,
        mapCells: null,
        strategicPoints: [],
        mainTerrain: null,
        entrenchments: [],
      };
    }
    await this.router.navigate(['/replay']);
  }

  private readSetupLaunch(text: string): ReplayLaunch | null {
    try {
      const turn = this.parser.parse(text);
      const brief = turn.battleBrief;
      return {
        mode: 'this',
        simNumber: turn.simNumber,
        label: `${turn.header.state ?? 'Sim'} ${turn.simNumber}`,
        mapCells: turn.mapCells.map((cell) => ({ ...cell })),
        strategicPoints: [
          ...labelStrategicPoints('A', brief.deploymentAreaA.strategicPoints),
          ...labelStrategicPoints('B', brief.deploymentAreaB.strategicPoints),
        ],
        mainTerrain: brief.mainTerrain,
        entrenchments: this.fortressEntrenchments
          .filter((slot) => slot.x !== null && slot.y !== null)
          .map((slot) => ({ x: slot.x as number, y: slot.y as number })),
        armySide: turn.header.army === 'Army B' ? 'B' : 'A',
      };
    } catch {
      return null;
    }
  }

  private orderProblems(): string[] {
    if (!this.selectedArmy) {
      return [];
    }
    const troopProblems = orderWarnings(this.selectedArmy.units.flatMap((unit) => {
      const rule = this.rules.getBattalionRuleByShortName(this.selectedArmy?.name, unit.troopCode);
      if (!rule) {
        return [];
      }
      const row = this.orderRowFor(unit.id);
      return [{
        id: unit.id,
        troopCode: unit.troopCode,
        typeName: rule.typeName,
        pioneer: unit.troopCode.trim().toLowerCase() === 'pi',
        allowedFormations: rule.formations,
        order: row?.primary.order ?? null,
        altOrder: row?.alternative.order ?? null,
        formation: row?.primary.formation ?? 1,
        altFormation: row?.alternative.formation ?? null,
      }];
    }));
    return [
      ...troopProblems,
      ...this.commanderSaveProblems(),
      ...this.fedNoSaveProblems(),
      ...this.sheetSaveProblems(),
      ...this.planSaveProblems(),
    ];
  }

  private planSaveProblems(): string[] {
    return this.planSaveProblemItems().map((item) => item.message);
  }

  private planSaveProblemItems(): Array<{ unitId: number; message: string }> {
    if (!this.selectedArmy || !this.selectedArmySide) {
      return [];
    }
    const max = this.parsedTurn?.battleBrief[this.selectedArmySide === 'A' ? 'deploymentAreaA' : 'deploymentAreaB'].maxFederations ?? null;
    return planWarningItems(
      this.selectedArmy.units.map((unit) => {
        const row = this.orderRowFor(unit.id);
        return {
          id: unit.id,
          troopCode: unit.troopCode,
          family: this.marchFamily(unit, this.selectedArmy?.name),
          placed: this.placements.has(unit.id),
          order: row?.primary.order ?? null,
          additionalOrder: row?.primary.additionalOrder ?? null,
          dest1: row?.primary.destination1 ?? { x: null, y: null },
          dest2: row?.primary.destination2 ?? { x: null, y: null },
          altOrder: row?.alternative.order ?? null,
          altAdditional: row?.alternative.additionalOrder ?? null,
          altDest1: row?.alternative.destination1 ?? { x: null, y: null },
          altDest2: row?.alternative.destination2 ?? { x: null, y: null },
          altCondition: row?.alternative.condition ?? null,
        };
      }),
      this.selectedArmySide,
      max,
      (x, y) => this.rows[y - 1]?.[x - 1],
    );
  }

  private commanderSaveProblems(): string[] {
    const federation = this.header?.generalFederation ?? null;
    if (federation === null || !Number.isFinite(federation)) {
      return ['The commander is not deployed.'];
    }
    if (this.commanderUnitId() === null) {
      return [`Commander federation ${federation} is not deployed.`];
    }
    return [];
  }

  private sheetSaveProblems(): string[] {
    if (!this.header) {
      return [];
    }
    this.ensureSheetNumbersForPlaced();
    const exported = this.sheetExportMaps();
    const rows: Array<SimSheetValidationRow & { federation: number }> = [];
    exported.orders.forEach((orderRow, federation) => {
      const placement = exported.placements.get(federation);
      rows.push({
        federation,
        battalionGroup: this.sheetCellText(orderRow.battalionGroup),
        startX: this.sheetCellText(placement?.x ?? orderRow.start.x),
        startY: this.sheetCellText(placement?.y ?? orderRow.start.y),
        startAttack: this.sheetCellText(orderRow.primary.startAttack),
        order: this.sheetCellText(orderRow.primary.order),
        additionalOrder: this.sheetCellText(orderRow.primary.additionalOrder),
        formation: this.sheetCellText(orderRow.primary.formation),
        dest1X: this.sheetCellText(orderRow.primary.destination1.x),
        dest1Y: this.sheetCellText(orderRow.primary.destination1.y),
        dest2X: this.sheetCellText(orderRow.primary.destination2.x),
        dest2Y: this.sheetCellText(orderRow.primary.destination2.y),
        altCondition: this.sheetCellText(orderRow.alternative.condition),
        altOrder: this.sheetCellText(orderRow.alternative.order),
        altAdditional: this.sheetCellText(orderRow.alternative.additionalOrder),
        altFormation: this.sheetCellText(orderRow.alternative.formation),
        altDest1X: this.sheetCellText(orderRow.alternative.destination1.x),
        altDest1Y: this.sheetCellText(orderRow.alternative.destination1.y),
        altDest2X: this.sheetCellText(orderRow.alternative.destination2.x),
        altDest2Y: this.sheetCellText(orderRow.alternative.destination2.y),
      });
    });
    return simSheetSaveProblems(rows, this.header.army === 'Army B' ? 'Army B' : 'Army A');
  }

  private fedNoSaveProblems(): string[] {
    return this.fedNoSaveProblemItems().map((item) => item.message);
  }

  private fedNoSaveProblemItems(): Array<{ unitId: number; message: string }> {
    const max = Math.min(110, this.getPlacementLimit() ?? 110);
    return fedNoProblems([...this.placements.keys()], this.sheetFedNo, max);
  }

  private sheetCellText(value: number | null | undefined): string {
    return value === null || value === undefined ? '' : String(value);
  }

  protected async downloadSimSheet(): Promise<void> {
    this.pendingSimSaveAs = false;
    await this.startSimSave();
  }

  protected async saveSimSheetAs(): Promise<void> {
    this.pendingSimSaveAs = true;
    await this.startSimSave();
  }

  private async startSimSave(): Promise<void> {
    if (!this.selectedArmy || !this.selectedArmySide || !this.header) {
      return;
    }
    const problems = this.orderProblems();
    if (problems.length) {
      this.orderWarning = problems.length > 8
        ? [...problems.slice(0, 8), `And ${problems.length - 8} more.`]
        : problems;
      this.showSaveErrors();
      this.changeDetector.markForCheck();
      return;
    }
    await this.beginSimExport();
  }

  protected async saveDespiteOrderWarnings(): Promise<void> {
    this.orderWarning = null;
    await this.beginSimExport();
  }

  private async beginSimExport(): Promise<void> {
    if (!this.selectedArmy || !this.selectedArmySide || !this.header) {
      return;
    }
    this.exporting = true;
    this.exportError = '';
    this.missingSimWarning = null;
    this.simFileChoices = null;
    try {
      if (this.pendingSimSaveAs) {
        await this.writeSimSheetAs();
        return;
      }
      const existing = await this.excelExport.matchingFileNames(
        this.header,
        this.collectionFolder(),
      );
      const fileName = this.preferredSimFileName(existing);
      if (existing.includes(fileName)) {
        this.savePrompt = { fileName, nextName: this.nextSimFileName(existing) };
        return;
      }
      await this.writeSimSheet(fileName);
    } catch (error) {
      this.exportError = error instanceof Error ? error.message : 'Failed to export sheet.';
    } finally {
      this.exporting = false;
      this.changeDetector.markForCheck();
    }
  }

  protected async confirmSave(choice: 'overwrite' | 'version'): Promise<void> {
    if (!this.savePrompt || !this.selectedArmy || !this.selectedArmySide || !this.header) {
      return;
    }
    const fileName = choice === 'overwrite' ? this.savePrompt.fileName : this.savePrompt.nextName;
    this.savePrompt = null;
    this.exporting = true;
    this.exportError = '';
    try {
      await this.writeSimSheet(fileName);
    } catch (error) {
      this.exportError = error instanceof Error ? error.message : 'Failed to export sheet.';
    } finally {
      this.exporting = false;
      this.changeDetector.markForCheck();
    }
  }

  protected async loadMatchingSim(): Promise<void> {
    if (!this.header) {
      this.exportError = 'Load a turn before loading a SIM sheet.';
      return;
    }

    this.loadingSim = true;
    this.exportError = '';
    this.missingSimWarning = null;
    this.savePrompt = null;
    try {
      const choices = await this.excelExport.matchingSimFiles(
        this.header,
        this.collectionFolder(),
      );
      if (choices.length === 0) {
        if (await this.recreateSetupWhenNoCountrySim()) {
          return;
        }
        this.missingSimWarning = this.preferredSimFileName([]);
        return;
      }
      if (choices.length === 1) {
        await this.readSimFile(choices[0].fileName);
        return;
      }
      this.simFileChoices = choices;
    } catch (error) {
      this.exportError = error instanceof Error ? error.message : 'Unable to read this SIM sheet.';
    } finally {
      this.loadingSim = false;
      this.changeDetector.markForCheck();
    }
  }

  protected async confirmTurnSim(fileName: string): Promise<void> {
    this.turnLoadChoice = null;
    await this.loadChosenSim(fileName);
  }

  protected restoreTurnDraft(): void {
    this.turnLoadChoice = null;
    this.applyStoredDraft();
  }

  protected declineTurnSim(): void {
    this.turnLoadChoice = null;
  }

  private async offerMatchingSim(generation: number): Promise<void> {
    if (!this.header || generation !== this.turnLoadGeneration) {
      return;
    }
    let choices: SimFileChoice[] = [];
    try {
      choices = await this.excelExport.matchingSimFiles(
        this.header,
        this.collectionFolder(),
      );
    } catch (error) {
      if (generation !== this.turnLoadGeneration) {
        return;
      }
      this.exportError = error instanceof Error ? error.message : 'Unable to look for a SIM sheet.';
    }
    if (generation !== this.turnLoadGeneration) {
      return;
    }
    const hasDraft = this.storedDraftExists();
    if (choices.length === 1) {
      await this.loadChosenSim(choices[0].fileName);
      return;
    }
    if (choices.length === 0 && !hasDraft) {
      return;
    }
    this.turnLoadChoice = { simFiles: choices, hasDraft };
  }

  private storedDraftExists(): boolean {
    if (!this.header || !this.selectedArmySide) {
      return false;
    }
    const gameId = this.header.gameId ?? 'unknown';
    const sim = this.header.simulationNumber ?? 0;
    return this.draft.load(gameId, sim, this.selectedArmySide) !== null;
  }

  private applyStoredDraft(): void {
    this.tryRestoreDraft();
    void this.applyOpponentDeployment();
    this.rebuildOccupancyMaps();
    this.autoSaveDraft();
  }

  protected async onSimFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.missingSimWarning = null;
    this.loadingSim = true;
    this.exportError = '';
    this.changeDetector.markForCheck();
    try {
      const setup = await this.excelExport.readSetup(await file.arrayBuffer());
      this.applySimSheet(setup, file.name);
    } catch (error) {
      this.exportError = error instanceof Error ? error.message : 'Unable to read this SIM sheet.';
    } finally {
      this.loadingSim = false;
      this.changeDetector.markForCheck();
    }
  }

  protected simFileTime(modifiedAt: number | null): string {
    if (modifiedAt === null) {
      return '';
    }
    return new Date(modifiedAt).toLocaleString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  protected async loadChosenSim(fileName: string): Promise<void> {
    this.simFileChoices = null;
    this.loadingSim = true;
    this.exportError = '';
    try {
      await this.readSimFile(fileName);
    } catch (error) {
      this.exportError = error instanceof Error ? error.message : 'Unable to read this SIM sheet.';
    } finally {
      this.loadingSim = false;
      this.changeDetector.markForCheck();
    }
  }

  private collectionFolder(): string | null {
    return this.loadedTurnText
      ? collectionFolderName(this.loadedTurnText, this.replayHandoff.setupFileName)
      : collectionFolderName('', this.replayHandoff.setupFileName);
  }

  private collectionTurnCode(): string | null {
    return (this.loadedTurnText ? turnShortCode(this.loadedTurnText) : null)
      ?? turnShortCodeFromName(this.replayHandoff.setupFileName);
  }

  private collectionSimName(suffix: 'S' | 'R' | 'RS', version?: number): string {
    return collectionSimFileName(
      this.header?.state ?? 'Unknown',
      this.header?.simulationNumber ?? 'Unknown',
      suffix,
      version,
      this.collectionTurnCode(),
    );
  }

  private preferredSimFileName(existing: string[]): string {
    const folder = this.collectionFolder();
    if (!folder || !this.header) {
      return this.header ? this.excelExport.fileName(this.header) : 'SIM Sheet.xlsx';
    }
    const rs = this.collectionSimName('RS');
    const setup = this.collectionSimName('S');
    if (existing.includes(rs) || this.hasReplay()) {
      return rs;
    }
    if (existing.includes(setup)) {
      return setup;
    }
    return this.hasReplay() ? rs : setup;
  }

  private nextSimFileName(existing: string[]): string {
    const folder = this.collectionFolder();
    if (!folder || !this.header) {
      return this.header ? this.excelExport.fileName(this.header, this.nextVersion(existing)) : 'SIM Sheet.xlsx';
    }
    const preferred = this.preferredSimFileName(existing);
    const suffix = /_RS(?:_\d+)?\.xlsx$/i.test(preferred) ? 'RS' : /_R(?:_\d+)?\.xlsx$/i.test(preferred) ? 'R' : 'S';
    let version = 1;
    let name = this.collectionSimName(suffix, version);
    while (existing.includes(name)) {
      version += 1;
      name = this.collectionSimName(suffix, version);
    }
    return name;
  }

  private nextVersion(existing: string[]): number {
    let version = 1;
    while (this.header && existing.includes(this.excelExport.fileName(this.header, version))) {
      version += 1;
    }
    return version;
  }

  private async writeSimSheetAs(): Promise<void> {
    if (!this.selectedArmySide || !this.header) {
      return;
    }
    const suggestedName = this.preferredSimFileName([]);
    const picked = await this.excelExport.pickSaveFile(suggestedName);
    if (picked.kind === 'cancelled') {
      this.statusMessage = 'Save cancelled.';
      return;
    }
    this.ensureSheetNumbersForPlaced();
    const exported = this.sheetExportMaps();
    const fileName = picked.kind === 'handle' ? picked.handle.name || suggestedName : suggestedName;
    const workbook = await this.excelExport.exportSetup(
      this.header,
      this.selectedArmySide,
      exported.placements,
      exported.orders,
      this.keptFortressEntrenchments(),
      fileName,
    );
    if (!workbook) {
      throw new Error('Failed to export sheet.');
    }
    const sheetProblems = this.sheetSaveProblems();
    if (picked.kind === 'handle') {
      await this.excelExport.writePickedFile(picked.handle, workbook, fileName);
      this.showSaveNotice(
        sheetProblems.length
          ? `SIM sheet saved as ${fileName} in the folder you chose. Excel will mark ${sheetProblems.length} fail${sheetProblems.length === 1 ? '' : 's'} on this sheet.`
          : `SIM sheet saved as ${fileName} in the folder you chose.`,
      );
    } else {
      this.excelExport.downloadWorkbook(workbook, fileName);
      this.showSaveNotice(`SIM sheet downloaded as ${fileName}. Check the browser Downloads folder.`);
    }
    await this.storeSheetForBeta(fileName);
  }

  private async writeSimSheet(fileName: string): Promise<void> {
    if (!this.selectedArmySide || !this.header) {
      return;
    }
    this.ensureSheetNumbersForPlaced();
    const exported = this.sheetExportMaps();
    const workbook = await this.excelExport.exportSetup(
      this.header,
      this.selectedArmySide,
      exported.placements,
      exported.orders,
      this.keptFortressEntrenchments(),
      fileName,
    );
    const folder = this.collectionFolder();
    const sheetProblems = this.sheetSaveProblems();
    if (folder && workbook) {
      const saved = await this.betaData.saveCollectionSheet(folder, fileName, workbook);
      if (saved.ok) {
        const savedPath = saved.path ?? `Austerlitz-Sim-Battle-Turns/${folder}/${fileName}`;
        this.showSaveNotice(
          sheetProblems.length
            ? `SIM sheet saved to ${savedPath}. Excel will mark ${sheetProblems.length} fail${sheetProblems.length === 1 ? '' : 's'} on this sheet.`
            : `SIM sheet saved to ${savedPath}.`,
        );
        await this.storeSheetForBeta(fileName);
        await this.saveOpponentSimSheet(fileName, savedPath);
        return;
      }
      this.excelExport.downloadWorkbook(workbook, fileName);
      this.exportError = `The SIM sheet could not be written to Austerlitz-Sim-Battle-Turns/${folder}: ${saved.error ?? 'The collection store did not save it.'}`;
      this.showSaveNotice(`SIM sheet downloaded as ${fileName}. Check the browser Downloads folder.`);
      await this.storeSheetForBeta(fileName);
      return;
    }
    if (workbook) {
      this.excelExport.downloadWorkbook(workbook, fileName);
    }
    this.exportError = 'This turn has no collection folder, so the SIM sheet was downloaded instead of saved.';
    this.showSaveNotice(`SIM sheet downloaded as ${fileName}. Check the browser Downloads folder.`);
    await this.storeSheetForBeta(fileName);
  }

  private async saveOpponentSimSheet(ownFileName: string, ownPath: string): Promise<void> {
    if (!this.header || !this.selectedArmySide || !this.parsedTurn) {
      return;
    }
    this.captureLivePlan(this.selectedArmySide);
    const opponentSide: ArmySide = this.selectedArmySide === 'A' ? 'B' : 'A';
    const opponentArmy = this.parsedTurn.armies.find((army) => army.side === opponentSide) ?? null;
    const plan = this.sidePlans[opponentSide];
    if (!opponentArmy || !plan || plan.placements.size === 0) {
      return;
    }
    this.assignPlanSheetNumbers(plan, opponentSide);
    const placements = new Map<number, Coordinate>();
    const orders = new Map<number, FederationOrder>();
    plan.placements.forEach((coord, unitId) => {
      const fedNo = plan.sheetFedNo.get(unitId);
      if (!fedNo) {
        return;
      }
      placements.set(fedNo, coord);
      const orderRow = plan.federationOrders.get(unitId);
      if (orderRow) {
        orders.set(fedNo, { ...this.normalizeFederationOrder(orderRow), federation: fedNo });
      }
    });
    if (placements.size === 0) {
      return;
    }
    const fileName = opponentSimFileName(ownFileName);
    const workbook = await this.excelExport.exportSetup(
      this.header,
      opponentSide,
      placements,
      orders,
      plan.fortressEntrenchments,
      fileName,
    );
    const folder = this.collectionFolder();
    if (!folder || !workbook) {
      return;
    }
    const saved = await this.betaData.saveCollectionSheet(folder, fileName, workbook);
    if (!saved.ok) {
      this.exportError = `The opponent SIM sheet could not be written to Austerlitz-Sim-Battle-Turns/${folder}: ${saved.error ?? 'The collection store did not save it.'}`;
      return;
    }
    const savedPath = saved.path ?? `Austerlitz-Sim-Battle-Turns/${folder}/${fileName}`;
    const notice = this.saveNotice ?? `SIM sheet saved to ${ownPath}.`;
    this.showSaveNotice(`${notice} Opponent SIM sheet saved to ${savedPath}.`);
  }

  private showSaveNotice(message: string): void {
    this.statusMessage = message;
    this.saveNotice = message;
    try {
      sessionStorage.setItem(this.saveNoticeStorageKey, message);
    } catch {
      // The popup still shows for this page even if session storage is blocked.
    }
  }

  protected closeSaveNotice(): void {
    this.clearSaveNotice();
    this.changeDetector.markForCheck();
  }

  private clearSaveNotice(): void {
    this.saveNotice = null;
    try {
      sessionStorage.removeItem(this.saveNoticeStorageKey);
    } catch {
      // Ignore a blocked session store.
    }
  }

  private readSaveNotice(): string | null {
    try {
      return sessionStorage.getItem(this.saveNoticeStorageKey);
    } catch {
      return null;
    }
  }

  private async readSimFile(fileName: string): Promise<void> {
    const buffer = await this.excelExport.readWorkbook(fileName, this.collectionFolder());
    if (!buffer) {
      this.missingSimWarning = fileName;
      return;
    }
    const setup = await this.excelExport.readSetup(buffer);
    this.applySimSheet(setup, fileName);
  }

  protected saveDraftNow(): void {
    this.autoSaveDraft();
    this.statusMessage = 'Draft saved.';
  }

  protected saveHeaderDraft(): void {
    this.markPlanEdited();
    this.saveDraftNow();
  }

  protected cellChips(x: number, y: number): Array<{ unit: FederationUnit; kind: 'own' | 'enemy' }> {
    if (this.fedsHidden) {
      return this.noChips;
    }
    this.ensureChipIndex();
    return this.chipsByCell.get(this.coordKey(x, y)) ?? this.noChips;
  }

  private ensureChipIndex(): void {
    const key = `${this.layoutRevision}:${this.positionSource()}`;
    if (key === this.chipIndexKey) {
      return;
    }
    this.chipIndexKey = key;
    this.chipsByCell.clear();
    if (!this.selectedArmy) {
      return;
    }

    const occupied = new Set<string>();
    for (const unit of this.selectedArmy.units) {
      const coord = this.displayedOwnCoordinate(unit);
      if (!coord) {
        continue;
      }
      this.addOwnChip(occupied, coord.x, coord.y, unit);
    }

    for (const unit of this.enemyArmy?.units ?? []) {
      const coord = this.displayedEnemyCoordinate(unit);
      if (!coord) {
        continue;
      }
      const cellKey = this.coordKey(coord.x, coord.y);
      const existing = this.chipsByCell.get(cellKey);
      if (existing) {
        existing.push({ kind: 'enemy', unit });
        continue;
      }
      this.chipsByCell.set(cellKey, [{ kind: 'enemy', unit }]);
    }
  }

  private addOwnChip(occupied: Set<string>, x: number, y: number, unit: FederationUnit): void {
    const cellKey = this.coordKey(x, y);
    occupied.add(cellKey);
    const existing = this.chipsByCell.get(cellKey);
    if (existing) {
      existing.push({ kind: 'own', unit });
      return;
    }
    this.chipsByCell.set(cellKey, [{ kind: 'own', unit }]);
  }

  protected chipDragEnabled(unit: FederationUnit): boolean {
    if (this.shiftHeld && this.hasPasteSelection()) {
      return false;
    }
    return this.isOwnUnit(unit);
  }

  protected chipHighlight(unitId: number, kind: 'own' | 'enemy'): 'current' | 'next' | null {
    if (this.deployGroup?.length) {
      return null;
    }
    if (this.selectedMapFederations.length > 1) {
      return null;
    }
    if (unitId === this.highlightedFederationId && kind === this.highlightedFederationKind) {
      return 'current';
    }
    if (kind === 'own' && unitId === this.nextHighlightedFederationId()) {
      return 'next';
    }
    return null;
  }

  private nextHighlightedFederationId(): number | null {
    const current = this.highlightedFederationKind === 'own' ? this.highlightedFederationId : null;
    if (current === null) {
      return null;
    }
    if (this.valuePaint) {
      return this.nextEmptyForPaint(current);
    }
    if (this.isDestinationMode(this.chipDisplayMode)) {
      return this.nextBattlefieldFederation(current)?.id ?? null;
    }
    if (this.deployGroup?.length) {
      return null;
    }
    if (this.armedFederationId !== null && this.armedFederationId !== current) {
      return this.armedFederationId;
    }
    const unplaced = this.getUnplacedUnits();
    const next = unplaced.find((unit) => unit.id > current) ?? unplaced[0];
    return next && next.id !== current ? next.id : null;
  }

  private nextEmptyForPaint(afterId: number): number | null {
    const mode = this.valuePaint?.mode;
    const units = this.selectedArmy?.units;
    if (!mode || !units?.length) {
      return null;
    }
    const ordered = [...units.filter((unit) => unit.id > afterId), ...units.filter((unit) => unit.id < afterId)];
    return ordered.find((unit) => this.fieldValue(unit.id, mode) === null)?.id ?? null;
  }

  private armedUnitNeedsPlacement(): boolean {
    const unitId = this.armedFederationId;
    return unitId !== null && !this.placements.has(unitId);
  }

  private ownSetupUnitAt(x: number, y: number): FederationUnit | undefined {
    if (!this.selectedArmy) {
      return undefined;
    }
    if (this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null) {
      const highlighted = this.selectedArmy.units.find((unit) => unit.id === this.highlightedFederationId);
      const highlightedCoord = highlighted ? this.displayedOwnCoordinate(highlighted) : null;
      if (highlightedCoord?.x === x && highlightedCoord.y === y) {
        return highlighted;
      }
    }
    return this.selectedArmy.units.find((unit) => {
      const coord = this.displayedOwnCoordinate(unit);
      return coord?.x === x && coord.y === y;
    });
  }

  private syncSetupCoordinate(unitId: number, coord: Coordinate | null): void {
    if (!coord) {
      const orderRow = this.orderRowFor(unitId);
      if (!orderRow) {
        return;
      }
      orderRow.start = { x: null, y: null };
      return;
    }
    const orderRow = this.ensureOrderRow(unitId);
    if (orderRow.battalionGroup === null) {
      orderRow.battalionGroup = unitId;
    }
    orderRow.start = { x: coord.x, y: coord.y };
  }

  private positionSource(): 'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' {
    return this.viewCoordinate;
  }

  private coordinateView(
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): 'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' | null {
    if (mode === 'xy') {
      return 'start';
    }
    return this.isDestinationMode(mode) ? mode : null;
  }

  private rememberShownPositions(): void {
    for (const unit of this.selectedArmy?.units ?? []) {
      const coord = this.displayedOwnCoordinate(unit);
      if (coord) {
        this.heldPosition.set(unit.id, { x: coord.x, y: coord.y });
      }
    }
  }

  private selectFederation(unitId: number, kind: 'own' | 'enemy'): void {
    this.highlightedFederationId = unitId;
    this.highlightedFederationKind = kind;
    this.inspectedSquare = null;
    this.changeDetector.markForCheck();
  }

  protected toggleHelp(): void {
    this.help.toggle();
    this.laptopRowFitLocked = false;
    this.changeDetector.markForCheck();
    requestAnimationFrame(() => this.changeDetector.markForCheck());
    this.queueLaptopRowFit();
  }

  protected toggleSettingsMenu(event?: Event): void {
    event?.stopPropagation();
    this.viewMenuOpen = false;
    this.settingsMenuOpen = !this.settingsMenuOpen;
    this.changeDetector.markForCheck();
  }

  protected toggleViewMenu(event?: Event): void {
    event?.stopPropagation();
    this.settingsMenuOpen = false;
    this.viewMenuOpen = !this.viewMenuOpen;
    this.changeDetector.markForCheck();
  }

  protected chooseSheetView(view: 'header' | 'deploy' | 'plan'): void {
    this.viewMenuOpen = false;
    this.openSheetView(view);
  }

  protected sheetViewLabel(): string {
    if (!this.sheetPanelOpen || this.sheetView === 'plan') {
      return 'Orders';
    }
    return this.sheetView === 'deploy' ? 'Deploy' : 'Header';
  }

  protected runSettingsAction(action: 'save' | 'saveAs' | 'loadSim' | 'loadTurn' | 'sheet' | 'replay' | 'clear' | 'armyA' | 'armyB' | 'keyboard' | 'optimizeFedNo'): void {
    this.settingsMenuOpen = false;
    if (action === 'save') {
      void this.downloadSimSheet();
    } else if (action === 'saveAs') {
      void this.saveSimSheetAs();
    } else if (action === 'loadSim') {
      void this.loadMatchingSim();
    } else if (action === 'armyA') {
      this.onArmySelected('Army A');
    } else if (action === 'armyB') {
      this.onArmySelected('Army B');
    } else if (action === 'loadTurn') {
      const input = document.getElementById('turnFile') as HTMLInputElement | null;
      if (input) {
        this.queueTurnLoad(input);
      }
    } else if (action === 'sheet') {
      this.toggleSheetPanel();
    } else if (action === 'replay') {
      this.openReplay();
    } else if (action === 'keyboard') {
      this.keyboardSettingsOpen = true;
    } else if (action === 'optimizeFedNo') {
      this.optimizeFedNoOpen = true;
    } else {
      this.askClearAll();
    }
    this.changeDetector.markForCheck();
  }

  protected closeKeyboardSettings(): void {
    this.keyboardSettingsOpen = false;
    this.changeDetector.markForCheck();
  }

  protected closeOptimizeFedNo(): void {
    this.optimizeFedNoOpen = false;
    this.changeDetector.markForCheck();
  }

  protected canOptimizeFedNo(): boolean {
    return !!this.selectedArmySide && this.placements.size > 0;
  }

  protected optimizeFedNoPreview(): FedNoOptimizePreview | null {
    if (!this.selectedArmySide) {
      return null;
    }
    const units = this.fedNumberingUnits();
    if (!units.length) {
      return null;
    }
    const order = computeFedNoOrder(units, this.selectedArmySide, this.optimizeFedNoScheme);
    const placedIds = units.map((unit) => unit.unitId);
    const limit = Math.min(110, this.getPlacementLimit() ?? 110);
    const currentByUnit = new Map<number, number>();
    const nextByUnit = new Map<number, number>();
    for (const unit of units) {
      const current = this.sheetFedNo.get(unit.unitId);
      if (current !== undefined) {
        currentByUnit.set(unit.unitId, current);
      }
    }
    order.forEach((unitId, index) => {
      nextByUnit.set(unitId, index + 1);
    });
    let changedCount = 0;
    for (const unitId of placedIds) {
      if ((currentByUnit.get(unitId) ?? null) !== (nextByUnit.get(unitId) ?? null)) {
        changedCount += 1;
      }
    }
    return {
      federationCount: units.length,
      changedCount,
      issuesBefore: fedNoProblems(placedIds, currentByUnit, limit).length,
      issuesAfter: fedNoProblems(placedIds, nextByUnit, limit).length,
      duplicatesBefore: hasDuplicateFedNos(placedIds, currentByUnit),
      duplicatesAfter: hasDuplicateFedNos(placedIds, nextByUnit),
    };
  }

  protected applyOptimizeFedNo(): void {
    if (!this.selectedArmySide || !this.selectedArmy) {
      this.optimizeFedNoOpen = false;
      this.changeDetector.markForCheck();
      return;
    }
    const units = this.fedNumberingUnits();
    if (!units.length) {
      this.optimizeFedNoOpen = false;
      this.changeDetector.markForCheck();
      return;
    }
    const order = computeFedNoOrder(units, this.selectedArmySide, this.optimizeFedNoScheme);
    this.beginUndo();
    this.markPlanEdited();
    const previousByUnit = new Map(this.sheetFedNo);
    this.sheetFedNo.clear();
    order.forEach((unitId, index) => {
      this.sheetFedNo.set(unitId, index + 1);
      this.ensureOrderRow(unitId).battalionGroup = unitId;
    });
    const fedNoMap = new Map<number, number>();
    for (const [unitId, oldFedNo] of previousByUnit) {
      const nextFedNo = this.sheetFedNo.get(unitId);
      if (nextFedNo !== undefined && oldFedNo !== nextFedNo) {
        fedNoMap.set(oldFedNo, nextFedNo);
      }
    }
    if (fedNoMap.size && !hasDuplicateFedNos([...this.placements.keys()], this.sheetFedNo)) {
      this.rewriteFedNoReferences(fedNoMap);
    }
    this.optimizeFedNoOpen = false;
    this.autoSaveDraft();
    this.endUndo();
    const label = this.optimizeFedNoChoices.find((choice) => choice.value === this.optimizeFedNoScheme)?.label ?? 'Optimise Fed No';
    this.statusMessage = `Renumbered ${order.length} federations: ${label}.`;
    this.changeDetector.markForCheck();
  }

  protected sheetToggleLabel(): string {
    if (this.sheetPanelOpen) {
      return 'Show Orders';
    }
    return this.lastOpenSheetView === 'deploy' ? 'Show Deploy' : 'Show Header';
  }

  protected hideFedsTitle(): string {
    if (this.fedsHidden) {
      return 'Show federations on the map.';
    }
    return 'Hide federations so you can see the terrain.';
  }

  protected chipModeFullName(): string {
    if (this.chipLabelMode === 'men') {
      return 'Men';
    }
    if (this.chipLabelMode === 'headcount') {
      return 'HC%';
    }
    return this.chipDisplayModes.find((item) => item.value === this.chipDisplayMode)?.label ?? this.chipDisplayMode;
  }

  protected selectDeployChipMode(mode: ArmyChipMode): void {
    if (mode === 'men' || mode === 'headcount') {
      if (this.chipLabelMode !== mode) {
        this.valuePaint = null;
        this.valueEntry = null;
        this.valueAction = null;
      }
      if (this.selectedMapFederations.length) {
        this.clearMapFederationSelection();
        this.statusMessage = 'Selection cleared.';
      }
      this.chipLabelMode = mode;
      this.changeDetector.markForCheck();
      return;
    }
    this.selectChipMode(mode);
  }

  private settingsMenuBlocked(): boolean {
    return !!(
      this.missingSimWarning ||
      this.orderWarning ||
      this.savePrompt ||
      this.saveNotice ||
      this.turnLoadChoice ||
      this.turnKindChoice ||
      this.followPick ||
      this.mapPaint ||
      this.valueEntry ||
      this.chipModeMenu ||
      this.coordinateClearMenu ||
      this.valueAction ||
      this.clearAllPrompt ||
      this.simFileChoices ||
      this.warningMessage ||
      this.entrenchmentWarning ||
      this.keyboardSettingsOpen ||
      this.optimizeFedNoOpen
    );
  }

  protected toggleSheetPanel(): void {
    if (this.sheetPanelOpen) {
      this.openSheetView('plan');
      return;
    }
    this.openSheetView(this.lastOpenSheetView);
  }

  protected openSheetView(view: 'header' | 'deploy' | 'plan'): void {
    if (view === 'plan') {
      if (this.sheetView === 'header' || this.sheetView === 'deploy') {
        this.lastOpenSheetView = this.sheetView;
      }
      this.sheetView = 'plan';
      this.sheetPanelOpen = false;
    } else {
      this.sheetView = view;
      this.lastOpenSheetView = view;
      this.sheetPanelOpen = true;
    }
    if (view === 'plan' && (this.chipLabelMode === 'men' || this.chipLabelMode === 'headcount')) {
      this.chipDisplayMode = 'shortName';
      this.chipLabelMode = 'shortName';
    }
    if (
      view === 'deploy' &&
      this.chipLabelMode !== 'shortName' &&
      this.chipLabelMode !== 'experience' &&
      this.chipLabelMode !== 'men' &&
      this.chipLabelMode !== 'headcount'
    ) {
      this.chipDisplayMode = 'shortName';
      this.chipLabelMode = 'shortName';
    }
    this.storeSheetPanelOpen();
    this.laptopRowFitLocked = false;
    this.changeDetector.markForCheck();
    this.queueLaptopRowFit();
  }

  private readSheetPanelOpen(): boolean {
    try {
      const stored = localStorage.getItem(this.sheetPanelStorageKey);
      if (stored === 'open') {
        return true;
      }
      if (stored === 'closed') {
        return false;
      }
    } catch {
      // Ignore a blocked store. Laptop still starts with the sheet closed.
    }
    return !this.layout.laptop();
  }

  private storeSheetPanelOpen(): void {
    try {
      localStorage.setItem(this.sheetPanelStorageKey, this.sheetPanelOpen ? 'open' : 'closed');
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }

  private readShowHeightNumbers(): boolean {
    try {
      return localStorage.getItem(this.heightNumbersStorageKey) === 'on';
    } catch {
      return false;
    }
  }

  private storeShowHeightNumbers(): void {
    try {
      localStorage.setItem(this.heightNumbersStorageKey, this.showHeightNumbers ? 'on' : 'off');
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }

  private readShowMovementPath(): boolean {
    try {
      return localStorage.getItem(this.movementPathStorageKey) === 'on';
    } catch {
      return false;
    }
  }

  private storeShowMovementPath(): void {
    try {
      localStorage.setItem(this.movementPathStorageKey, this.showMovementPath ? 'on' : 'off');
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }

  protected boardCellWidth(): number {
    return this.layout.cellWidth(this.visibleColumns().length, this.help.on());
  }

  protected boardCellHeight(): number {
    return this.laptopRowHeight;
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.laptopRowFitLocked = false;
    this.layout.syncToWindow();
    this.changeDetector.markForCheck();
    requestAnimationFrame(() => this.changeDetector.markForCheck());
    this.queueLaptopRowFit();
  }

  private queueLaptopRowFit(): void {
    if (this.laptopRowFitQueued || typeof requestAnimationFrame !== 'function') {
      return;
    }
    this.laptopRowFitQueued = true;
    requestAnimationFrame(() => {
      this.fitLaptopRowHeight();
      requestAnimationFrame(() => {
        this.laptopRowFitQueued = false;
        this.fitLaptopRowHeight();
      });
    });
  }

  private fitLaptopRowHeight(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const frame = document.querySelector('.map-frame') as HTMLElement | null;
    const map = document.querySelector('.map.panel') as HTMLElement | null;
    const shell = document.querySelector('.app-shell') as HTMLElement | null;
    if (!frame || !map || !shell) {
      return;
    }
    this.watchMapFrame(frame);
    const frameBox = frame.getBoundingClientRect();
    if (frameBox.top < 8 && frameBox.height < 8) {
      return;
    }
    const rows = this.visibleRows().length + 1;
    if (rows < 2) {
      return;
    }
    const mapStyle = getComputedStyle(map);
    const shellStyle = getComputedStyle(shell);
    const windowAvailable =
      window.innerHeight -
      frameBox.top -
      parseFloat(mapStyle.paddingBottom) -
      parseFloat(mapStyle.borderBottomWidth) -
      parseFloat(shellStyle.paddingBottom) -
      2;
    const slot = frameBox.height > 40 ? frameBox.height - 2 : windowAvailable;
    let next = Math.max(16, Math.floor(slot / rows));
    const grid = document.querySelector('.map-grid') as HTMLElement | null;
    if (grid && frameBox.height > 40) {
      const gridH = grid.getBoundingClientRect().height;
      const gap = frameBox.height - gridH;
      if (gridH > frameBox.height + 0.5) {
        next = Math.max(16, this.laptopRowHeight - Math.max(1, Math.ceil((gridH - frameBox.height) / rows)));
        this.laptopRowFitLocked = true;
      } else if (this.laptopRowFitLocked) {
        next = this.laptopRowHeight;
      } else if (2 + rows * (this.laptopRowHeight + 1) <= frameBox.height) {
        next = this.laptopRowHeight + 1;
      }
    }
    if (next !== this.laptopRowHeight) {
      this.laptopRowHeight = next;
      this.changeDetector.markForCheck();
      if (this.laptopRowFitPasses < 3) {
        this.laptopRowFitPasses += 1;
        this.queueLaptopRowFit();
      }
      return;
    }
    this.laptopRowFitPasses = 0;
  }

  private watchMapFrame(frame: HTMLElement): void {
    if (this.observedMapFrame === frame || typeof ResizeObserver === 'undefined') {
      return;
    }
    this.mapFrameObserver?.disconnect();
    this.observedMapFrame = frame;
    this.mapFrameObserver = new ResizeObserver(() => this.queueLaptopRowFit());
    this.mapFrameObserver.observe(frame);
  }

  protected helpView(): OrderHelpView | null {
    const preview = this.choicePreviewHelp();
    if (preview) {
      return preview;
    }
    const unitId = this.valueEntry && !this.valueEntry.paint ? this.valueEntry.unitId : this.highlightedFederationId;
    const kind = this.valueEntry && !this.valueEntry.paint ? 'own' : this.highlightedFederationKind;
    if (unitId === null || !kind) {
      return null;
    }
    const unit = this.federationUnit(unitId, kind);
    if (!unit) {
      return null;
    }
    const row = kind === 'own' ? this.orderRowFor(unit.id) : this.enemyOrderRowFor(unit.id);
    const armyName = kind === 'own' ? this.selectedArmy?.name : this.enemyArmy?.name;
    const heading = `Federation ${unit.id} ${unit.troopCode}${armyName ? ` — ${armyName}` : ''}`;
    const primaryOrder = row?.primary.order ?? 0;
    const primary = orderHelp(primaryOrder);
    const sections = [
      { title: `Order ${primaryOrder}: ${primary.name}`, body: primary.description },
      { title: 'Additional order', body: additionalOrderHelp(primaryOrder, row?.primary.additionalOrder) },
      { title: 'Formation', body: formationHelp(row?.primary.formation ?? 1) },
      {
        title: 'Destinations',
        body: `${coordinateHelp('Destination 1', row?.primary.destination1)} ${coordinateHelp('Destination 2', row?.primary.destination2)}`,
      },
    ];
    if (row && (row.alternative.order !== null || row.alternative.condition !== null)) {
      const alternative = orderHelp(row.alternative.order);
      const alternativeSentence = alternativeOrderSentence(
        row.alternative.condition,
        row.alternative.order,
        row.alternative.additionalOrder,
        row.alternative.formation,
        row.alternative.destination1,
        row.alternative.destination2,
        this.troopFamily(unit, armyName),
      );
      sections.push(
        { title: 'Alternative order', body: alternativeSentence ?? 'No alternative order is written.' },
        { title: 'Alternative condition', body: conditionHelp(row.alternative.condition) },
        { title: `Alternative order ${row.alternative.order ?? '—'}: ${alternative.name}`, body: alternative.description },
        { title: 'Alternative additional order', body: additionalOrderHelp(row.alternative.order, row.alternative.additionalOrder) },
        { title: 'Alternative formation', body: formationHelp(row.alternative.formation) },
        {
          title: 'Alternative destinations',
          body: `${coordinateHelp('Destination 1', row.alternative.destination1)} ${coordinateHelp('Destination 2', row.alternative.destination2)}`,
        },
      );
    }
    return { heading, sections };
  }

  private federationUnit(id: number, kind: 'own' | 'enemy'): FederationUnit | undefined {
    const army = kind === 'own' ? this.selectedArmy : this.enemyArmy;
    return army?.units.find((unit) => unit.id === id);
  }

  private isOwnUnit(unit: FederationUnit): boolean {
    return this.selectedArmy?.units.includes(unit) ?? false;
  }

  private orderRowFor(id: number): FederationOrder | undefined {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      return undefined;
    }
    const stored = this.federationOrders as Map<number | string, FederationOrder>;
    return stored.get(numericId) ?? stored.get(String(numericId));
  }

  protected chipIsFallback(unit: FederationUnit, kind: 'own' | 'enemy'): boolean {
    if (!this.isDestinationMode(this.chipDisplayMode)) {
      return false;
    }
    if (this.orderCoordinate(unit, this.chipDisplayMode, kind)) {
      return false;
    }
    const displayed = kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit);
    return displayed !== null;
  }

  protected currentCoordMode(): 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' {
    return this.viewCoordinate === 'start' ? 'xy' : this.viewCoordinate;
  }

  protected isCurrentCoordField(mode: (typeof this.chipDisplayModes)[number]['value']): boolean {
    return mode === this.currentCoordMode();
  }

  protected altDestViewActive(): boolean {
    return this.viewCoordinate === 'altDestination1' || this.viewCoordinate === 'altDestination2';
  }

  protected chipHasCurrentAltDest(unit: FederationUnit, kind: 'own' | 'enemy'): boolean {
    if (this.viewCoordinate !== 'altDestination1' && this.viewCoordinate !== 'altDestination2') {
      return false;
    }
    return this.orderCoordinate(unit, this.viewCoordinate, kind) !== null;
  }

  private displayedOwnCoordinate(unit: FederationUnit): Coordinate | null {
    const override = this.chipPositionOverride.get(unit.id);
    if (override) {
      return override;
    }
    return this.displayedChainCoordinate(unit, 'own');
  }

  private displayedEnemyCoordinate(unit: FederationUnit): Coordinate | null {
    return this.displayedChainCoordinate(unit, 'enemy');
  }

  private displayedChainCoordinate(unit: FederationUnit, kind: 'own' | 'enemy'): Coordinate | null {
    const viewed = this.viewedCoordinate(unit, this.viewCoordinate, kind);
    if (viewed) {
      return viewed;
    }
    if (this.viewCoordinate === 'start') {
      return kind === 'own' ? (this.heldPosition.get(unit.id) ?? null) : this.enemyFallbackStart(unit);
    }
    if (kind === 'own' && !this.placements.has(unit.id)) {
      return null;
    }
    return this.earlierFilledCoordinate(unit, kind)?.coord ?? null;
  }

  private viewedCoordinate(
    unit: FederationUnit,
    source: 'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
    kind: 'own' | 'enemy',
  ): Coordinate | null {
    const ordered = this.orderCoordinate(unit, source, kind);
    if (ordered) {
      return ordered;
    }
    if (source !== 'start') {
      return null;
    }
    if (kind === 'own') {
      return this.placements.get(unit.id) ?? null;
    }
    return this.enemyFallbackStart(unit);
  }

  private earlierFilledCoordinate(
    unit: FederationUnit,
    kind: 'own' | 'enemy',
  ): { source: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'; coord: Coordinate } | null {
    const index = this.coordinateChain.indexOf(this.viewCoordinate);
    for (let i = index - 1; i >= 0; i -= 1) {
      const source = this.coordinateChain[i];
      const coord = this.viewedCoordinate(unit, source, kind);
      if (coord) {
        return { source: source === 'start' ? 'xy' : source, coord };
      }
    }
    return null;
  }

  private enemyFallbackStart(unit: FederationUnit): Coordinate | null {
    return this.enemyStartCoordinate(unit) ?? unit.start ?? null;
  }

  private announceDestinationFallback(): void {
    if (!this.isDestinationMode(this.chipDisplayMode) || this.highlightedFederationId === null) {
      return;
    }
    const kind = this.highlightedFederationKind;
    const unit = this.federationUnit(this.highlightedFederationId, kind);
    if (!unit || !this.chipIsFallback(unit, kind)) {
      return;
    }
    const shown = this.earlierFilledCoordinate(unit, kind);
    if (!shown) {
      return;
    }
    this.statusMessage = `No ${this.coordinateShort(this.chipDisplayMode)}, showing ${this.coordinateShort(shown.source)} ${shown.coord.x}/${shown.coord.y}.`;
  }

  private orderCoordinate(
    unit: FederationUnit,
    source: 'start' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
    kind: 'own' | 'enemy' = 'own',
  ): Coordinate | null {
    const orderRow = kind === 'own' ? this.orderRowFor(unit.id) : this.enemyOrderRowFor(unit.id);
    if (!orderRow) {
      return null;
    }
    const value =
      source === 'start'
        ? orderRow.start
        : source === 'destination1'
          ? orderRow.primary.destination1
          : source === 'destination2'
            ? orderRow.primary.destination2
            : source === 'altDestination1'
              ? orderRow.alternative.destination1
              : orderRow.alternative.destination2;
    if (value.x === null || value.y === null || value.x < 1 || value.x > this.mapWidth || value.y < 1 || value.y > this.mapHeight) {
      return null;
    }
    return { x: value.x, y: value.y };
  }

  private enemyOrderRowFor(id: number): FederationOrder | undefined {
    const enemySide = this.enemySide();
    if (!enemySide) {
      return undefined;
    }
    return this.sidePlans[enemySide]?.federationOrders.get(id);
  }

  private applyReplayOpponentDeployment(): void {
    this.withUndoSuspended(() => this.applyReplayOpponentDeploymentNow());
  }

  private async applyOpponentDeployment(): Promise<void> {
    if (this.replayInitialFrame()) {
      this.restoreOpponentIfSimFilled();
      this.applyReplayOpponentDeployment();
      return;
    }
    await this.applyOpponentSimDeployment();
  }

  private restoreOpponentIfSimFilled(): void {
    const opponentSide = this.opponentSideForReplay();
    if (!opponentSide || !this.opponentSimFilledSides.has(opponentSide) || !this.parsedTurn) {
      return;
    }
    const army = this.parsedTurn.armies.find((item) => item.side === opponentSide) ?? null;
    if (!army) {
      return;
    }
    const draftPlan = this.planFromDraft(opponentSide, army);
    this.sidePlans[opponentSide] = draftPlan ?? this.seedPlanFromTurn(opponentSide, army);
    this.sidePlanSource[opponentSide] = draftPlan ? 'draft' : 'seed';
    this.opponentSimFilledSides.delete(opponentSide);
    this.replayFillDoneSides.delete(opponentSide);
    this.replayFilledSides.delete(opponentSide);
  }

  private async applyOpponentSimDeployment(): Promise<void> {
    if (!this.header || this.replayInitialFrame()) {
      return;
    }
    const opponentSide = this.opponentSideForReplay();
    if (!opponentSide || this.opponentSimFilledSides.has(opponentSide)) {
      return;
    }
    let names: string[] = [];
    try {
      names = await this.excelExport.matchingOpponentFileNames(this.header, this.collectionFolder());
    } catch {
      return;
    }
    if (this.replayInitialFrame() || names.length === 0) {
      return;
    }
    const preferred =
      names.find((name) => /_RS(?:_\d+)?_saved_opponent_do_not_send\.xlsx$/i.test(name)) ??
      names.find((name) => /_S(?:_\d+)?_saved_opponent_do_not_send\.xlsx$/i.test(name)) ??
      names.find((name) => /_RS(?:_\d+)?_Opp\.xlsx$/i.test(name)) ??
      names.find((name) => /_S(?:_\d+)?_Opp\.xlsx$/i.test(name)) ??
      names[0];
    const buffer = await this.excelExport.readWorkbook(preferred, this.collectionFolder());
    if (!buffer || this.replayInitialFrame()) {
      return;
    }
    try {
      const setup = await this.excelExport.readSetup(buffer);
      this.withUndoSuspended(() => this.applyOpponentSimSetup(setup, preferred, opponentSide));
    } catch {
      return;
    }
  }

  private applyOpponentSimSetup(setup: SimSheetSetup, fileName: string, opponentSide: ArmySide): void {
    const army = this.parsedTurn?.armies.find((item) => item.side === opponentSide) ?? null;
    if (!army) {
      return;
    }
    if (setup.army && setup.army !== opponentSide) {
      return;
    }
    let plan = this.sidePlans[opponentSide] ?? this.seedPlanFromTurn(opponentSide, army);
    if (this.sidePlanSource[opponentSide] !== 'session' && this.sidePlanSource[opponentSide] !== 'draft') {
      const draftPlan = this.planFromDraft(opponentSide, army);
      if (draftPlan) {
        plan = draftPlan;
        this.sidePlanSource[opponentSide] = 'draft';
      }
    }
    const occupied = new Set([...plan.placements.values()].map((coord) => this.coordKey(coord.x, coord.y)));
    const usedFedNos = new Set(plan.sheetFedNo.values());
    const orderBySheetNo = new Map(setup.federationOrders.map((orderRow) => [orderRow.federation, orderRow]));
    const zone = this.setupZones[opponentSide];
    let filled = 0;
    for (const placement of setup.placements) {
      const orderRow = orderBySheetNo.get(placement.id);
      const unitId = this.unitIdForSheetRowOnArmy(army, placement.id, orderRow?.battalionGroup ?? null);
      const onMap = placement.x >= 1 && placement.x <= this.mapWidth && placement.y >= 1 && placement.y <= this.mapHeight;
      const key = this.coordKey(placement.x, placement.y);
      const fedNoFree = placement.id >= 1 && placement.id <= 110 && !usedFedNos.has(placement.id);
      if (
        unitId === null ||
        !onMap ||
        !this.inZone({ x: placement.x, y: placement.y }, zone) ||
        occupied.has(key) ||
        !fedNoFree ||
        plan.placements.has(unitId)
      ) {
        continue;
      }
      plan.placements.set(unitId, { x: placement.x, y: placement.y });
      plan.sheetFedNo.set(unitId, placement.id);
      usedFedNos.add(placement.id);
      occupied.add(key);
      filled += 1;
    }
    setup.federationOrders.forEach((orderRow) => {
      const unitId = this.unitIdForSheetRowOnArmy(army, orderRow.federation, orderRow.battalionGroup);
      if (unitId === null || !plan.placements.has(unitId)) {
        return;
      }
      if (plan.federationOrders.has(unitId) && this.sidePlanSource[opponentSide] === 'draft') {
        return;
      }
      const stored = this.normalizeFederationOrder(orderRow);
      stored.federation = unitId;
      if (stored.battalionGroup === null) {
        stored.battalionGroup = unitId;
      }
      plan.federationOrders.set(unitId, stored);
    });
    this.assignPlanSheetNumbers(plan, opponentSide);
    this.sidePlans[opponentSide] = plan;
    this.sidePlanSource[opponentSide] = 'session';
    this.opponentSimFilledSides.add(opponentSide);
    this.chipIndexKey = '';
    this.rebuildOccupancyMaps();
    if (filled > 0) {
      this.statusMessage = `Opponent deployment taken from ${fileName}.`;
    }
    this.changeDetector.markForCheck();
  }

  private unitIdForSheetRowOnArmy(army: ArmyData, sheetNo: number, battalionGroup: number | null): number | null {
    if (battalionGroup !== null && army.units.some((unit) => unit.id === battalionGroup)) {
      return battalionGroup;
    }
    if (army.units.some((unit) => unit.id === sheetNo)) {
      return sheetNo;
    }
    return null;
  }

  private applyReplayOpponentDeploymentNow(): void {
    const opponentSide = this.opponentSideForReplay();
    if (!opponentSide) {
      return;
    }
    const initial = this.replayInitialFrame();
    if (!initial) {
      return;
    }
    const filled = this.fillReplaySideFromInitial(opponentSide, initial);
    if (filled > 0) {
      this.statusMessage = `Opponent deployment taken from the replay initial deployment.`;
    }
  }

  private async recreateSetupWhenNoCountrySim(): Promise<boolean> {
    if (!this.replayHandoff.resultsText) {
      return false;
    }
    if (await this.eitherCountryHasSim()) {
      return false;
    }
    if (!this.recreateSetupFromReplay()) {
      return false;
    }
    this.statusMessage = 'SIM not found, attempting to recreate setup from replay';
    return true;
  }

  private async eitherCountryHasSim(): Promise<boolean> {
    const folder = this.collectionFolder();
    const gameDigits = folder?.split('_')[0] ?? this.header?.gameId?.split('-')[1] ?? '';
    const sim = this.header?.simulationNumber ?? null;
    if (!gameDigits || sim === null) {
      return false;
    }
    return this.excelExport.gameHasSimSheet(gameDigits, sim);
  }

  private recreateSetupFromReplay(): boolean {
    const initial = this.replayInitialFrame();
    if (!initial) {
      return false;
    }
    this.withUndoSuspended(() => {
      this.fillReplaySideFromInitial('A', initial);
      this.fillReplaySideFromInitial('B', initial);
      if (this.selectedArmySide && this.selectedArmy && this.sidePlans[this.selectedArmySide]) {
        this.applyPlanToLive(this.selectedArmySide, this.selectedArmy, this.sidePlans[this.selectedArmySide]!);
        this.ensureSheetNumbersForPlaced();
      }
      this.rebuildOccupancyMaps();
    });
    return true;
  }

  private replayInitialFrame(): ReplayFrame | null {
    const resultsText = this.replayHandoff.resultsText;
    if (!resultsText || !this.parsedTurn) {
      return null;
    }
    let battles;
    try {
      battles = this.replayParser.parse(resultsText);
    } catch {
      return null;
    }
    const simNumber = this.header?.simulationNumber ?? null;
    const battle = simNumber !== null ? battles.find((item) => item.battleNo === simNumber) ?? null : battles[0];
    const initial = battle?.frames.find((frame) => frame.round === null) ?? battle?.frames[0];
    if (!battle || !initial) {
      return null;
    }
    return initial;
  }

  private fillReplaySideFromInitial(side: ArmySide, initial: ReplayFrame): number {
    const army = this.parsedTurn?.armies.find((item) => item.side === side) ?? null;
    if (!army || this.replayFillDoneSides.has(side)) {
      return 0;
    }
    let plan = this.sidePlans[side] ?? this.seedPlanFromTurn(side, army);
    if (this.sidePlanSource[side] !== 'session' && this.sidePlanSource[side] !== 'draft') {
      const draftPlan = this.planFromDraft(side, army);
      if (draftPlan) {
        plan = draftPlan;
        this.sidePlanSource[side] = 'draft';
      }
    }
    const viewingSide = this.selectedArmySide === side;
    const placed = viewingSide ? this.placements : plan.placements;
    const used = new Set<number>(placed.keys());
    const consumed = new Set<ReplayUnit>();
    for (const unitId of placed.keys()) {
      const placedUnit = army.units.find((item) => item.id === unitId);
      if (!placedUnit) {
        continue;
      }
      const listing = this.matchReplayListing(army.name, placedUnit, initial.units, consumed);
      if (listing) {
        consumed.add(listing);
      }
    }
    let filled = 0;
    for (const listed of initial.units) {
      if (!this.sameArmyName(listed.armyName, army.name) || consumed.has(listed)) {
        continue;
      }
      const unit = this.matchReplaySetupUnit(army, listed, used);
      if (!unit) {
        continue;
      }
      used.add(unit.id);
      unit.men = listed.men;
      if (listed.effectiveness !== null) {
        unit.effectiveness = listed.effectiveness;
      }
      const coord = { x: listed.x, y: listed.y };
      plan.placements.set(unit.id, coord);
      const orderRow = plan.federationOrders.get(unit.id) ?? this.blankFederationOrder(unit.id);
      orderRow.start = { ...coord };
      orderRow.battalionGroup = orderRow.battalionGroup ?? unit.id;
      orderRow.primary.order = listed.order;
      const formation = this.replayFormationCode(listed);
      if (formation !== null) {
        orderRow.primary.formation = formation;
      }
      plan.federationOrders.set(unit.id, orderRow);
      if (viewingSide) {
        this.placements.set(unit.id, { ...coord });
        this.federationOrders.set(unit.id, this.normalizeFederationOrder(orderRow));
      }
      filled += 1;
    }
    this.assignPlanSheetNumbers(plan, side);
    if (viewingSide) {
      this.ensureSheetNumbersForPlaced();
      plan.sheetFedNo = new Map(this.sheetFedNo);
    }
    this.sidePlans[side] = plan;
    this.sidePlanSource[side] = 'session';
    this.replayFillDoneSides.add(side);
    if (filled > 0) {
      this.replayFilledSides.add(side);
      this.chipIndexKey = '';
    }
    this.rebuildOccupancyMaps();
    return filled;
  }

  private opponentSideForReplay(): ArmySide | null {
    if (this.turnOwnerSide) {
      return this.turnOwnerSide === 'A' ? 'B' : 'A';
    }
    if (!this.selectedArmySide) {
      return null;
    }
    return this.selectedArmySide === 'A' ? 'B' : 'A';
  }

  private sameArmyName(left: string, right: string): boolean {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
  }

  private matchReplayListing(
    armyName: string,
    unit: FederationUnit,
    listings: ReplayUnit[],
    consumed: Set<ReplayUnit>,
  ): ReplayUnit | null {
    const code = unit.troopCode.trim().toLowerCase();
    const candidates = listings.filter(
      (listed) =>
        !consumed.has(listed) &&
        this.sameArmyName(listed.armyName, armyName) &&
        listed.troopCode.trim().toLowerCase() === code,
    );
    if (candidates.length === 0) {
      return null;
    }
    candidates.sort((left, right) => {
      const menLeft = Math.abs((unit.men ?? left.men) - left.men);
      const menRight = Math.abs((unit.men ?? right.men) - right.men);
      if (menLeft !== menRight) {
        return menLeft - menRight;
      }
      const efLeft = Math.abs((unit.effectiveness ?? left.effectiveness ?? 0) - (left.effectiveness ?? 0));
      const efRight = Math.abs((unit.effectiveness ?? right.effectiveness ?? 0) - (right.effectiveness ?? 0));
      if (efLeft !== efRight) {
        return efLeft - efRight;
      }
      return left.id - right.id;
    });
    return candidates[0];
  }

  private matchReplaySetupUnit(army: ArmyData, listed: ReplayUnit, used: Set<number>): FederationUnit | null {
    const code = listed.troopCode.trim().toLowerCase();
    const candidates = army.units.filter(
      (unit) => !used.has(unit.id) && unit.troopCode.trim().toLowerCase() === code,
    );
    if (candidates.length === 0) {
      return null;
    }
    candidates.sort((left, right) => {
      const menLeft = Math.abs((left.men ?? listed.men) - listed.men);
      const menRight = Math.abs((right.men ?? listed.men) - listed.men);
      if (menLeft !== menRight) {
        return menLeft - menRight;
      }
      const listedEf = listed.effectiveness ?? 0;
      const efLeft = Math.abs((left.effectiveness ?? listedEf) - listedEf);
      const efRight = Math.abs((right.effectiveness ?? listedEf) - listedEf);
      if (efLeft !== efRight) {
        return efLeft - efRight;
      }
      return left.id - right.id;
    });
    return candidates[0];
  }

  private replayFormationCode(listed: { formation: string | null }): number | null {
    const fromLetter = (letter: string | null): number | null => {
      if (!letter) {
        return null;
      }
      const value = letter.toLowerCase();
      if (value === 'k') {
        return 1;
      }
      if (value === 'l') {
        return 2;
      }
      if (value === 'p') {
        return 3;
      }
      if (letter === '#') {
        return 4;
      }
      return null;
    };
    return fromLetter(listed.formation);
  }

  private blankFederationOrder(unitId: number): FederationOrder {
    const blank = { x: null, y: null };
    return {
      federation: unitId,
      battalionGroup: null,
      start: { ...blank },
      primary: {
        startAttack: null,
        order: 0,
        additionalOrder: null,
        formation: 1,
        destination1: { ...blank },
        destination2: { ...blank },
      },
      alternative: {
        condition: null,
        order: null,
        additionalOrder: null,
        formation: null,
        destination1: { ...blank },
        destination2: { ...blank },
      },
    };
  }

  private markPlanEdited(): void {
    if (this.selectedArmySide) {
      this.replayFilledSides.delete(this.selectedArmySide);
    }
  }

  private beginUndo(): void {
    if (this.undoSuspended > 0 || !this.selectedArmySide) {
      return;
    }
    if (this.undoDepth === 0) {
      this.undoOpen = this.captureOrderPlan();
    }
    this.undoDepth += 1;
  }

  private endUndo(): void {
    if (this.undoSuspended > 0 || this.undoDepth === 0) {
      return;
    }
    this.undoDepth -= 1;
    if (this.undoDepth > 0 || !this.undoOpen || !this.selectedArmySide) {
      return;
    }
    const before = this.undoOpen;
    this.undoOpen = null;
    if (!this.orderPlansEqual(before, this.captureOrderPlan())) {
      this.undoStacks[this.selectedArmySide].push(before);
      this.redoStacks[this.selectedArmySide] = [];
    }
  }

  private beginSettingsUndo(): void {
    if (!this.undoWalkHeld) {
      this.beginUndo();
      this.undoWalkHeld = true;
    }
  }

  private endSettingsUndo(): void {
    if (!this.undoWalkHeld) {
      return;
    }
    this.undoWalkHeld = false;
    this.endUndo();
  }

  private beginFollowUndo(): void {
    if (!this.undoFollowHeld) {
      this.beginUndo();
      this.undoFollowHeld = true;
    }
  }

  private endFollowUndo(): void {
    if (!this.undoFollowHeld) {
      return;
    }
    this.undoFollowHeld = false;
    this.endUndo();
  }

  private clearUndoHistory(): void {
    this.undoStacks = { A: [], B: [] };
    this.redoStacks = { A: [], B: [] };
    this.undoOpen = null;
    this.undoDepth = 0;
    this.undoWalkHeld = false;
    this.undoFollowHeld = false;
  }

  private withUndoSuspended<T>(work: () => T): T {
    this.undoSuspended += 1;
    try {
      return work();
    } finally {
      this.undoSuspended -= 1;
    }
  }

  private captureOrderPlan(): OrderPlanSnapshot {
    return {
      placements: this.cloneCoordinateMap(this.placements),
      federationOrders: this.cloneOrderMap(this.federationOrders),
      sheetFedNo: new Map(this.sheetFedNo),
      chipPositionOverride: this.cloneCoordinateMap(this.chipPositionOverride),
      heldPosition: this.cloneCoordinateMap(this.heldPosition),
    };
  }

  private restoreOrderPlan(snapshot: OrderPlanSnapshot): void {
    this.withUndoSuspended(() => {
      this.placements = this.cloneCoordinateMap(snapshot.placements);
      this.federationOrders = this.cloneOrderMap(snapshot.federationOrders);
      this.sheetFedNo = new Map(snapshot.sheetFedNo);
      this.chipPositionOverride.clear();
      snapshot.chipPositionOverride.forEach((coord, id) => {
        this.chipPositionOverride.set(id, { x: coord.x, y: coord.y });
      });
      this.heldPosition.clear();
      snapshot.heldPosition.forEach((coord, id) => {
        this.heldPosition.set(id, { x: coord.x, y: coord.y });
      });
      this.lastPlacedFederationId = null;
      this.rebuildOccupancyMaps();
      this.layoutRevision += 1;
    });
  }

  private cloneCoordinateMap(source: Map<number, Coordinate>): Map<number, Coordinate> {
    const clone = new Map<number, Coordinate>();
    source.forEach((coord, id) => {
      clone.set(id, { x: coord.x, y: coord.y });
    });
    return clone;
  }

  private cloneOrderMap(source: Map<number, FederationOrder>): Map<number, FederationOrder> {
    const clone = new Map<number, FederationOrder>();
    source.forEach((row, id) => {
      clone.set(id, this.normalizeFederationOrder(row));
    });
    return clone;
  }

  private orderPlansEqual(left: OrderPlanSnapshot, right: OrderPlanSnapshot): boolean {
    return this.orderPlanKey(left) === this.orderPlanKey(right);
  }

  private orderPlanKey(snapshot: OrderPlanSnapshot): string {
    const ids = [
      ...new Set([
        ...snapshot.placements.keys(),
        ...snapshot.federationOrders.keys(),
        ...snapshot.sheetFedNo.keys(),
        ...snapshot.chipPositionOverride.keys(),
        ...snapshot.heldPosition.keys(),
      ]),
    ].sort((leftId, rightId) => leftId - rightId);
    return JSON.stringify(
      ids.map((id) => ({
        id,
        placement: snapshot.placements.get(id) ?? null,
        order: snapshot.federationOrders.get(id) ?? null,
        fedNo: snapshot.sheetFedNo.get(id) ?? null,
        override: snapshot.chipPositionOverride.get(id) ?? null,
        held: snapshot.heldPosition.get(id) ?? null,
      })),
    );
  }

  private enemyStartCoordinate(unit: FederationUnit): Coordinate | null {
    const enemySide = this.enemySide();
    if (!enemySide) {
      return null;
    }
    const planned = this.sidePlans[enemySide]?.placements.get(unit.id);
    return planned ? { x: planned.x, y: planned.y } : null;
  }

  private enemySide(): ArmySide | null {
    if (!this.selectedArmySide) {
      return null;
    }
    return this.selectedArmySide === 'A' ? 'B' : 'A';
  }

  protected cellFeatureClass(cell: MapCell): string {
    return `feature-${cell.feature}`;
  }

  protected heightColor(height: number): string {
    const stops = [
      '#000000',
      '#D7F7AE',
      '#6ED63A',
      '#1F8A3C',
      '#FFE14A',
      '#C9A04A',
      '#A6A6A6',
      '#7F7F7F',
      '#545454',
      '#2A2A2A',
    ];
    return stops[height] ?? stops[0];
  }

  protected cellLabel(cell: MapCell): string {
    const feature = cell.feature === 'open' ? '' : cell.token[0];
    if (!this.showHeightNumbers) {
      return feature;
    }
    return feature ? `${feature}${cell.height}` : String(cell.height);
  }

  protected heightNumbersLabel(): string {
    return this.showHeightNumbers ? 'Height numbers On' : 'Height numbers Off';
  }

  protected toggleHeightNumbers(): void {
    this.showHeightNumbers = !this.showHeightNumbers;
    this.storeShowHeightNumbers();
    this.changeDetector.markForCheck();
  }

  protected movementPathLabel(): string {
    return this.showMovementPath ? 'Movement path On' : 'Movement path Off';
  }

  protected toggleMovementPath(): void {
    this.showMovementPath = !this.showMovementPath;
    this.storeShowMovementPath();
    this.changeDetector.markForCheck();
  }

  protected glyphIsLight(height: number): boolean {
    return height === 0 || (height >= 8 && height <= 9);
  }

  protected onZoneEdge(cell: MapCell, edge: 'n' | 's' | 'w' | 'e'): boolean {
    const onMapEdge =
      (edge === 'n' && cell.y === 1) ||
      (edge === 's' && cell.y === this.mapHeight) ||
      (edge === 'w' && cell.x === 1) ||
      (edge === 'e' && cell.x === this.mapWidth);
    if (onMapEdge) {
      return false;
    }
    for (const zone of Object.values(this.setupZones)) {
      if (cell.x < zone.minX || cell.x > zone.maxX || cell.y < zone.minY || cell.y > zone.maxY) {
        continue;
      }
      if (edge === 'n' && cell.y === zone.minY) {
        return true;
      }
      if (edge === 's' && cell.y === zone.maxY) {
        return true;
      }
      if (edge === 'w' && cell.x === zone.minX) {
        return true;
      }
      if (edge === 'e' && cell.x === zone.maxX) {
        return true;
      }
    }
    return false;
  }

  protected cellShadow(cell: MapCell): string {
    return [this.specialBorderShadow(cell), this.selectionOverlay(cell)]
      .filter(Boolean)
      .join(', ');
  }

  protected isCommanderCell(x: number, y: number): boolean {
    const shown = this.commanderShownCoordinate();
    return !!shown && shown.x === x && shown.y === y;
  }

  protected isCommanderFederation(unitId: number, kind: 'own' | 'enemy'): boolean {
    return kind === 'own' && this.commanderUnitId() === unitId;
  }

  private commanderShownCoordinate(): Coordinate | null {
    const unitId = this.commanderUnitId();
    if (unitId === null) {
      return null;
    }
    const unit = this.selectedArmy?.units.find((item) => item.id === unitId);
    if (unit) {
      return this.displayedOwnCoordinate(unit);
    }
    return this.placements.get(unitId) ?? null;
  }

  protected commanderInfluenceFillVisible(x: number, y: number): boolean {
    return this.commanderInfluenceFillOn() && this.inSelectedCommanderInfluence(x, y);
  }

  protected commanderInfluenceBoundary(): string {
    if (!this.commanderInfluenceBoundaryOn()) {
      return '';
    }
    const metrics = this.rangeMetrics();
    if (!metrics) {
      return '';
    }
    return outlineSquares(this.commanderInfluenceSquares(), metrics);
  }

  private commanderInfluenceActive(): boolean {
    if (!this.cmdOn) {
      return false;
    }
    const unitId = this.commanderUnitId();
    const comc = this.parsedTurn?.commanderComc ?? null;
    return (
      unitId !== null &&
      comc !== null &&
      this.highlightedFederationKind === 'own' &&
      this.highlightedFederationId === unitId &&
      !!this.selectedArmySide &&
      this.placements.has(unitId)
    );
  }

  private commanderInfluenceFillOn(): boolean {
    return this.commanderInfluenceActive() && (this.fedsHidden || this.placements.size === 0);
  }

  private commanderInfluenceBoundaryOn(): boolean {
    return this.commanderInfluenceActive() && !this.fedsHidden && this.placements.size > 0;
  }

  private inSelectedCommanderInfluence(x: number, y: number): boolean {
    const comc = this.parsedTurn?.commanderComc ?? null;
    const origin = this.commanderShownCoordinate();
    if (!origin || comc === null || !this.selectedArmySide) {
      return false;
    }
    return inCommanderInfluence(origin, x, y, commanderInfluenceReach(comc), this.selectedArmySide);
  }

  private commanderInfluenceSquares(): Set<string> {
    const covered = new Set<string>();
    for (let y = 1; y <= this.mapHeight; y += 1) {
      for (let x = 1; x <= this.mapWidth; x += 1) {
        if (this.inSelectedCommanderInfluence(x, y)) {
          covered.add(`${x},${y}`);
        }
      }
    }
    return covered;
  }

  private commanderUnitId(): number | null {
    const fedNo = this.header?.generalFederation ?? null;
    if (fedNo === null || !Number.isFinite(fedNo)) {
      return null;
    }
    for (const [unitId, sheetNo] of this.sheetFedNo) {
      if (sheetNo === fedNo && this.placements.has(unitId)) {
        return unitId;
      }
    }
    return null;
  }

  protected selectionOverlay(cell: MapCell): string {
    return [
      this.deployBoxShadow(cell.x, cell.y),
      this.mapDeployBoxShadow(cell.x, cell.y),
      this.pasteBoxShadow(cell.x, cell.y),
      this.mapSelectBoxShadow(cell.x, cell.y),
      this.selectedGroupBoxShadow(cell.x, cell.y),
      this.dragDestinationBoxShadow(cell.x, cell.y),
      this.zoomBoxShadow(cell.x, cell.y),
    ].filter(Boolean).join(', ');
  }

  protected armyChoiceLabel(army: 'Army A' | 'Army B'): string {
    const brief = this.parsedTurn?.battleBrief;
    const name = army === 'Army A' ? brief?.deploymentAreaA.name : brief?.deploymentAreaB.name;
    return name ? `${army} : ${name}` : army;
  }

  protected deploymentAreaLabel(): string {
    const side = this.selectedArmySide ?? (this.header?.army === 'Army B' ? 'B' : 'A');
    return `Deployment Area: ${side}`;
  }

  protected mainTerrainLabel(): string {
    return `Main Terrain: ${this.parsedTurn?.battleBrief.mainTerrain ?? ''}`;
  }

  protected toggleMapZoom(): void {
    this.laptopRowFitLocked = false;
    if (this.mapZoomed) {
      this.clearZoom();
      this.statusMessage = 'Showing the whole battle field.';
      this.queueLaptopRowFit();
      return;
    }
    if (this.zoomPicking) {
      this.clearZoomPick();
      this.statusMessage = 'Zoom cancelled.';
      return;
    }
    this.zoomPicking = true;
    this.zoomAnchor = null;
    this.zoomHover = null;
    this.statusMessage = 'Click map and drag to form a rectangle to zoom into.';
  }

  protected zoomPressed(): boolean {
    return this.zoomPicking || this.isMapZoomed();
  }

  private startZoomDrag(x: number, y: number): void {
    if (!this.onMap(x, y)) {
      return;
    }
    this.zoomDragMoved = false;
    if (!this.zoomAnchor) {
      this.zoomAnchor = { x, y };
      this.zoomHover = { x, y };
      this.statusMessage = 'Drag to the other corner, or click it.';
      this.changeDetector.markForCheck();
    }
  }

  private finishZoomDrag(): boolean {
    if (!this.zoomPicking || !this.zoomAnchor || !this.zoomDragMoved || !this.zoomHover) {
      return false;
    }
    this.zoomSkipClick = true;
    this.pickZoomCorner(this.zoomHover.x, this.zoomHover.y);
    return true;
  }

  private pickZoomCorner(x: number, y: number): void {
    if (!this.onMap(x, y)) {
      return;
    }
    if (!this.zoomAnchor) {
      this.zoomAnchor = { x, y };
      this.zoomHover = { x, y };
      this.statusMessage = 'Click the other corner of the zoom area.';
      this.changeDetector.markForCheck();
      return;
    }
    this.zoomWindowRect = {
      minX: Math.min(this.zoomAnchor.x, x),
      maxX: Math.max(this.zoomAnchor.x, x),
      minY: Math.min(this.zoomAnchor.y, y),
      maxY: Math.max(this.zoomAnchor.y, y),
    };
    this.mapZoomed = true;
    this.clearZoomPick();
    this.laptopRowFitLocked = false;
    this.statusMessage = 'Showing the zoomed area. Press Zoom to show the whole battle field.';
    this.changeDetector.markForCheck();
    this.queueLaptopRowFit();
  }

  private clearZoomPick(): void {
    this.zoomPicking = false;
    this.zoomAnchor = null;
    this.zoomHover = null;
    this.zoomDragMoved = false;
  }

  private clearZoom(): void {
    this.mapZoomed = false;
    this.zoomWindowRect = null;
    this.clearZoomPick();
  }

  protected toggleFedsHidden(): void {
    this.fedsHidden = !this.fedsHidden;
    if (this.fedsHidden) {
      this.clearFedHover();
    }
  }

  protected toggleRange(): void {
    this.rangeOn = !this.rangeOn;
    if (this.rangeOn) {
      this.moveOn = false;
    }
  }

  protected toggleMove(): void {
    this.moveOn = !this.moveOn;
    if (this.moveOn) {
      this.rangeOn = false;
    }
    if (this.moveOn && !this.moveFocus()) {
      this.statusMessage = this.moveHint() || 'Click one federation to show movement.';
    }
    this.changeDetector.markForCheck();
  }

  protected setMoveRounds(rounds: 3 | 5 | 10): void {
    this.moveRounds = rounds;
    this.moveReachCacheKey = '';
    this.changeDetector.markForCheck();
  }

  protected moveHint(): string {
    if (!this.moveOn) {
      return '';
    }
    if (this.selectedMapFederations.length > 1) {
      return 'Select one federation';
    }
    if (!this.moveFocus()) {
      return 'Click one federation';
    }
    return '';
  }

  protected toggleTips(): void {
    this.tipsOn = !this.tipsOn;
  }

  protected toggleErrors(): void {
    this.errorsOn = !this.errorsOn;
    if (this.errorsOn) {
      this.tipsOn = false;
    }
    this.changeDetector.markForCheck();
  }

  protected federationHasSaveError(unitId: number, kind: 'own' | 'enemy' = 'own'): boolean {
    return this.errorsOn && kind === 'own' && this.unitSaveErrors(unitId).length > 0;
  }

  protected selectedFedNoHasSaveError(): boolean {
    if (!this.errorsOn || this.highlightedFederationKind !== 'own' || this.highlightedFederationId === null) {
      return false;
    }
    return this.fedNoSaveProblemItems().some((item) => item.unitId === this.highlightedFederationId);
  }

  protected tipVisible(): boolean {
    if (!this.hoveredFed) {
      return false;
    }
    if (this.tipsOn) {
      return true;
    }
    return this.errorsOn && this.hoveredFed.kind === 'own' && this.unitSaveErrors(this.hoveredFed.unit.id).length > 0;
  }

  private showSaveErrors(): void {
    this.errorsOn = true;
    this.tipsOn = false;
  }

  private unitSaveErrors(unitId: number): string[] {
    return this.saveErrorsByUnit().get(unitId) ?? [];
  }

  private saveErrorsByUnit(): Map<number, string[]> {
    const errors = new Map<number, string[]>();
    const add = (unitId: number | null, message: string): void => {
      if (unitId === null) {
        return;
      }
      const list = errors.get(unitId) ?? [];
      list.push(message);
      errors.set(unitId, list);
    };
    if (!this.selectedArmy) {
      return errors;
    }
    for (const item of orderWarningItems(this.selectedArmy.units.flatMap((unit) => {
      const rule = this.rules.getBattalionRuleByShortName(this.selectedArmy?.name, unit.troopCode);
      if (!rule) {
        return [];
      }
      const row = this.orderRowFor(unit.id);
      return [{
        id: unit.id,
        troopCode: unit.troopCode,
        typeName: rule.typeName,
        pioneer: unit.troopCode.trim().toLowerCase() === 'pi',
        allowedFormations: rule.formations,
        order: row?.primary.order ?? null,
        altOrder: row?.alternative.order ?? null,
        formation: row?.primary.formation ?? 1,
        altFormation: row?.alternative.formation ?? null,
      }];
    }))) {
      add(item.unitId, item.message);
    }
    const commanderFed = this.header?.generalFederation ?? null;
    if (commanderFed === null || !Number.isFinite(commanderFed)) {
      const commanderId = this.commanderUnitId();
      if (commanderId !== null) {
        add(commanderId, 'The commander is not deployed.');
      }
    } else if (this.commanderUnitId() === null) {
      add(this.unitIdForSheetFedNo(commanderFed), `Commander federation ${commanderFed} is not deployed.`);
    }
    for (const item of this.fedNoSaveProblemItems()) {
      add(item.unitId, item.message);
    }
    for (const item of this.planSaveProblemItems()) {
      add(item.unitId, item.message);
    }
    if (this.header) {
      this.ensureSheetNumbersForPlaced();
      const exported = this.sheetExportMaps();
      const rows: Array<SimSheetValidationRow & { federation: number }> = [];
      exported.orders.forEach((orderRow, federation) => {
        const placement = exported.placements.get(federation);
        rows.push({
          federation,
          battalionGroup: this.sheetCellText(orderRow.battalionGroup),
          startX: this.sheetCellText(placement?.x ?? orderRow.start.x),
          startY: this.sheetCellText(placement?.y ?? orderRow.start.y),
          startAttack: this.sheetCellText(orderRow.primary.startAttack),
          order: this.sheetCellText(orderRow.primary.order),
          additionalOrder: this.sheetCellText(orderRow.primary.additionalOrder),
          formation: this.sheetCellText(orderRow.primary.formation),
          dest1X: this.sheetCellText(orderRow.primary.destination1.x),
          dest1Y: this.sheetCellText(orderRow.primary.destination1.y),
          dest2X: this.sheetCellText(orderRow.primary.destination2.x),
          dest2Y: this.sheetCellText(orderRow.primary.destination2.y),
          altCondition: this.sheetCellText(orderRow.alternative.condition),
          altOrder: this.sheetCellText(orderRow.alternative.order),
          altAdditional: this.sheetCellText(orderRow.alternative.additionalOrder),
          altFormation: this.sheetCellText(orderRow.alternative.formation),
          altDest1X: this.sheetCellText(orderRow.alternative.destination1.x),
          altDest1Y: this.sheetCellText(orderRow.alternative.destination1.y),
          altDest2X: this.sheetCellText(orderRow.alternative.destination2.x),
          altDest2Y: this.sheetCellText(orderRow.alternative.destination2.y),
        });
      });
      for (const item of simSheetSaveProblemItems(rows, this.header.army === 'Army B' ? 'Army B' : 'Army A')) {
        add(this.unitIdForSheetFedNo(item.federation), item.message);
        if (item.relatedFederation !== undefined) {
          add(this.unitIdForSheetFedNo(item.relatedFederation), item.message);
        }
      }
    }
    return errors;
  }

  private unitIdForSheetFedNo(fedNo: number): number | null {
    for (const [unitId, sheetNo] of this.sheetFedNo) {
      if (sheetNo === fedNo) {
        return unitId;
      }
    }
    return null;
  }

  protected toggleCmd(): void {
    this.cmdOn = !this.cmdOn;
    this.changeDetector.markForCheck();
  }

  protected canUndoOrders(): boolean {
    if (!this.selectedArmySide) {
      return false;
    }
    if (this.undoOpen && !this.orderPlansEqual(this.undoOpen, this.captureOrderPlan())) {
      return true;
    }
    return this.undoStacks[this.selectedArmySide].length > 0;
  }

  protected undoLastOrderChange(): void {
    if (!this.selectedArmySide) {
      return;
    }
    this.closeUnitMenus();
    const previous = this.undoStacks[this.selectedArmySide].pop();
    if (!previous) {
      return;
    }
    this.redoStacks[this.selectedArmySide].push(this.captureOrderPlan());
    this.restoreOrderPlan(previous);
    this.statusMessage = 'Undid the last order change.';
    this.autoSaveDraft();
    this.changeDetector.markForCheck();
  }

  protected canRedoOrders(): boolean {
    return !!this.selectedArmySide && this.redoStacks[this.selectedArmySide].length > 0;
  }

  protected redoLastOrderChange(): void {
    if (!this.selectedArmySide) {
      return;
    }
    this.closeUnitMenus();
    const next = this.redoStacks[this.selectedArmySide].pop();
    if (!next) {
      return;
    }
    this.undoStacks[this.selectedArmySide].push(this.captureOrderPlan());
    this.restoreOrderPlan(next);
    this.statusMessage = 'Redid the last order change.';
    this.autoSaveDraft();
    this.changeDetector.markForCheck();
  }

  protected hoverFed(unit: FederationUnit, kind: 'own' | 'enemy', event: MouseEvent): void {
    this.hoveredFed = { unit, kind };
    this.placeFedTip(event);
    this.changeDetector.markForCheck();
  }

  protected moveFedTip(event: MouseEvent): void {
    if (!this.hoveredFed) {
      return;
    }
    this.placeFedTip(event);
    this.changeDetector.markForCheck();
  }

  protected clearFedHover(): void {
    this.hoveredFed = null;
    this.changeDetector.markForCheck();
  }

  protected leaveFed(event: MouseEvent): void {
    const next = event.relatedTarget;
    const element = next instanceof Element ? next : next instanceof Node ? next.parentElement : null;
    if (element?.closest('.unit-tip, .unit-card')) {
      return;
    }
    this.clearFedHover();
  }

  protected tipRows(): Array<{ label: string; value: string }> {
    const hover = this.hoveredFed;
    if (!hover) {
      return [];
    }
    const armyName = this.chipArmyName(hover.kind) ?? '';
    const rule = this.rules.getBattalionRuleByShortName(armyName, hover.unit.troopCode);
    const rows: Array<{ label: string; value: string }> = [
      { label: 'Fed', value: String(hover.unit.id) },
      { label: 'Army', value: armyName || '—' },
    ];
    for (const mode of this.chipDisplayModes) {
      let value = this.modeValue(hover.unit, hover.kind, mode.value);
      if (mode.value === 'shortName' && rule?.typeName) {
        value = value ? `${value} ${rule.typeName}` : rule.typeName;
      }
      rows.push({ label: mode.label, value: value || '—' });
      if (mode.value === 'experience') {
        rows.push({ label: 'Hand combat', value: rule?.handToHand == null ? '—' : String(rule.handToHand) });
        rows.push({ label: 'Range', value: rule?.range == null ? '—' : String(rule.range) });
        rows.push({ label: 'Speed', value: rule?.simMovement == null ? '—' : String(rule.simMovement) });
        rows.push({ label: 'Troop spec', value: rule?.troopSpecs.join(' ') || '—' });
      }
    }
    rows.push({ label: 'Headcount', value: hover.unit.men == null ? '—' : String(hover.unit.men) });
    rows.push({ label: 'Morale', value: hover.unit.morale == null ? '—' : String(hover.unit.morale) });
    const startAttack = this.modeValue(hover.unit, hover.kind, 'startAttack');
    if (startAttack) {
      rows.push({ label: 'Start', value: startAttack === '0' || startAttack === '1' ? 'Round 1' : `Round ${startAttack}` });
    }
    const melee = this.hoverMeleeNotes(hover.unit, hover.kind);
    melee.forEach((note, index) => {
      rows.push({ label: index === 0 ? 'Melee' : '', value: note });
    });
    if (this.errorsOn && hover.kind === 'own') {
      this.unitSaveErrors(hover.unit.id).forEach((message, index) => {
        rows.push({ label: index === 0 ? 'Error' : '', value: message });
      });
    }
    if (!this.tipsOn) {
      return rows.filter((row) => row.label === 'Error' || row.label === '');
    }
    return rows;
  }

  protected rangeViewBox(): string {
    const metrics = this.rangeMetrics();
    return metrics ? `0 0 ${metrics.width} ${metrics.height}` : '0 0 0 0';
  }

  protected rangeOverlayWidth(): number {
    return this.rangeMetrics()?.width ?? 0;
  }

  protected rangeOverlayHeight(): number {
    return this.rangeMetrics()?.height ?? 0;
  }

  protected rangeLines(): Array<{ key: string; x: number; y: number; w: number; h: number; color: string }> {
    const metrics = this.rangeMetrics();
    const hover = this.hoveredFed;
    if (!this.rangeOn || !metrics || !hover) {
      return [];
    }
    const target = this.rangeTargets().find((item) => item.key === `${hover.kind}-${hover.unit.id}`);
    const box = target ? this.rangeBox(target, metrics) : null;
    return box ? [{ key: target!.key, ...box, color: this.rangeColor(hover.kind) }] : [];
  }

  protected rangeBorders(): Array<{ key: string; d: string; color: string }> {
    const metrics = this.rangeMetrics();
    if (!this.rangeOn || !metrics || this.hoveredFed) {
      return [];
    }
    const targets = this.rangeTargets();
    const borders: Array<{ key: string; d: string; color: string }> = [];
    for (const kind of ['own', 'enemy'] as const) {
      const outline = this.rangeOutline(targets.filter((target) => target.kind === kind), metrics);
      if (outline) {
        borders.push({ key: kind, d: outline, color: this.rangeColor(kind) });
      }
    }
    return borders;
  }

  protected hoverRange(): { x: number; y: number; w: number; h: number; color: string } | null {
    const hover = this.hoveredFed;
    const metrics = this.rangeMetrics();
    if (!this.rangeOn || !hover || !metrics) {
      return null;
    }
    const target = this.rangeTargets().find((item) => item.key === `${hover.kind}-${hover.unit.id}`);
    const box = target ? this.rangeBox(target, metrics) : null;
    return box ? { ...box, color: this.rangeColor(hover.kind, true) } : null;
  }

  protected moveReachOutlines(): Array<{ key: string; d: string; width: number; round: number; color: string; labelX: number; labelY: number }> {
    const focus = this.moveFocus();
    const metrics = this.rangeMetrics();
    if (!focus || !metrics) {
      return [];
    }
    const cacheKey = `${this.layoutRevision}:${this.moveRounds}:${focus.kind}:${focus.unit.id}:${focus.coord.x},${focus.coord.y}:${metrics.cellW}:${metrics.cellH}:${metrics.minX}:${metrics.minY}:${metrics.maxX}:${metrics.maxY}`;
    if (cacheKey === this.moveReachCacheKey) {
      return this.moveReachCache;
    }
    const family = this.marchFamily(focus.unit, this.chipArmyName(focus.kind));
    const movement = this.rules.getSimBattleStore().movement;
    const budget = marchBudget(
      this.rules.getBattalionRuleByShortName(this.chipArmyName(focus.kind), focus.unit.troopCode)?.simMovement ?? null,
    );
    const squares = reachOverRounds(focus.coord.x, focus.coord.y, budget, this.moveRounds, family, this.marchTerrain(), this.marchCosts(movement));
    const covered = new Set<string>();
    if (
      focus.coord.x >= metrics.minX &&
      focus.coord.x <= metrics.maxX &&
      focus.coord.y >= metrics.minY &&
      focus.coord.y <= metrics.maxY
    ) {
      covered.add(`${focus.coord.x},${focus.coord.y}`);
    }
    const outlines: Array<{ key: string; d: string; width: number; round: number; color: string; labelX: number; labelY: number }> = [];
    let previous = '';
    for (let round = 1; round <= this.moveRounds; round += 1) {
      for (const square of squares) {
        if (
          square.round === round &&
          square.x >= metrics.minX &&
          square.x <= metrics.maxX &&
          square.y >= metrics.minY &&
          square.y <= metrics.maxY
        ) {
          covered.add(`${square.x},${square.y}`);
        }
      }
      const d = outlineSquares(covered, metrics);
      if (!d || d === previous) {
        continue;
      }
      previous = d;
      const label = this.moveRoundLabel(covered, metrics);
      outlines.push({
        key: `round-${round}`,
        d,
        width: this.moveRoundStroke(round),
        round,
        color: this.moveRoundColor(round),
        labelX: label.x,
        labelY: label.y,
      });
    }
    this.moveReachCacheKey = cacheKey;
    this.moveReachCache = outlines.reverse();
    return this.moveReachCache;
  }

  private moveRoundLabel(
    covered: Set<string>,
    metrics: { cellW: number; cellH: number; axis: number; axisY: number; minX: number; minY: number },
  ): { x: number; y: number } {
    let bestX = metrics.minX;
    let bestY = metrics.minY;
    for (const key of covered) {
      const [x, y] = key.split(',').map(Number);
      if (y > bestY || (y === bestY && x > bestX)) {
        bestX = x;
        bestY = y;
      }
    }
    return {
      x: metrics.axis + (bestX - metrics.minX) * metrics.cellW + metrics.cellW - 3,
      y: metrics.axisY + (bestY - metrics.minY) * metrics.cellH + metrics.cellH - 3,
    };
  }

  private moveRoundStroke(round: number): number {
    const last = Math.max(1, this.moveRounds - 1);
    const step = Math.min(last, Math.max(0, round - 1)) / last;
    return Number((6.4 - step * 5.22).toFixed(2));
  }

  private moveRoundColor(round: number): string {
    const last = Math.max(1, this.moveRounds - 1);
    const step = Math.min(last, Math.max(0, round - 1)) / last;
    const green = Math.round(140 + step * 90);
    const blue = Math.round(step * 120);
    return `rgb(255, ${green}, ${blue})`;
  }

  private moveFocus(): { unit: FederationUnit; kind: 'own' | 'enemy'; coord: Coordinate } | null {
    if (!this.moveOn || this.selectedMapFederations.length > 1 || this.highlightedFederationId === null) {
      return null;
    }
    const kind = this.highlightedFederationKind;
    const unit = this.federationUnit(this.highlightedFederationId, kind);
    const coord = unit ? (kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit)) : null;
    return unit && coord ? { unit, kind, coord } : null;
  }

  protected blockedRangeSquares(): Array<{ key: string; x: number; y: number; w: number; h: number }> {
    const metrics = this.rangeMetrics();
    const hover = this.hoveredFed;
    if (!this.rangeOn || !metrics || !hover) {
      return [];
    }
    const sight = this.sightCells();
    const friends = this.sightFriends(hover.kind);
    const enemies = this.sightFriends(hover.kind === 'own' ? 'enemy' : 'own');
    const squares: Array<{ key: string; x: number; y: number; w: number; h: number }> = [];
    for (const target of this.rangeTargets().filter((item) => item.key === `${hover.kind}-${hover.unit.id}`)) {
      for (const square of blockedSquares(target.x, target.y, target.range, sight, friends, enemies, (x, y) =>
        inFacingRange(target, x, y, target.range, target.side),
      )) {
        if (square.x < metrics.minX || square.x > metrics.maxX || square.y < metrics.minY || square.y > metrics.maxY) {
          continue;
        }
        squares.push({
          key: `${target.key}:${square.x},${square.y}`,
          x: metrics.axis + (square.x - metrics.minX) * metrics.cellW,
          y: metrics.axisY + (square.y - metrics.minY) * metrics.cellH,
          w: metrics.cellW,
          h: metrics.cellH,
        });
      }
    }
    return squares;
  }

  private sightFriends(kind: 'own' | 'enemy'): Array<{ x: number; y: number }> {
    const units = kind === 'own' ? (this.selectedArmy?.units ?? []) : (this.enemyArmy?.units ?? []);
    return units.flatMap((unit) => {
      const coord = kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit);
      return coord ? [{ x: coord.x, y: coord.y }] : [];
    });
  }

  private sightCells(): SightCell[] {
    const cells: SightCell[] = [];
    for (const row of this.rows) {
      for (const cell of row) {
        cells.push({
          x: cell.x,
          y: cell.y,
          height: cell.height === 0 ? 10 : cell.height,
          blocks: cell.feature === 'woods' || cell.feature === 'village',
          wall: cell.feature === 'special' || cell.feature === 'impassable',
          bush: cell.feature === 'bush',
        });
      }
    }
    return cells;
  }

  private marchTerrain(): MarchTerrain[] {
    const cells: MarchTerrain[] = [];
    for (const row of this.rows) {
      for (const cell of row) {
        cells.push({
          x: cell.x,
          y: cell.y,
          kind: this.marchKind(cell.feature),
          height: cell.height === 0 ? 10 : cell.height,
          entrenched: this.hasEntrenchment(cell.x, cell.y),
        });
      }
    }
    return cells;
  }

  private marchKind(feature: MapCell['feature']): MarchTerrain['kind'] {
    if (feature === 'woods') {
      return 'woods';
    }
    if (feature === 'bush') {
      return 'bush';
    }
    if (feature === 'village') {
      return 'village';
    }
    if (feature === 'water') {
      return 'river';
    }
    if (feature === 'pontoon') {
      return 'pontoon';
    }
    if (feature === 'special' || feature === 'impassable') {
      return 'wall';
    }
    return 'clear';
  }

  private placeFedTip(event: MouseEvent): void {
    const width = 220;
    const height = 520;
    const offset = 14;
    let left = event.clientX + offset;
    let top = event.clientY + offset;
    if (left + width > window.innerWidth) {
      left = event.clientX - width - offset;
    }
    if (top + height > window.innerHeight) {
      top = Math.max(8, event.clientY - height - offset);
    }
    this.tipLeft = Math.max(8, left);
    this.tipTop = Math.max(8, top);
  }

  private rangeMetrics(): {
    cellW: number;
    cellH: number;
    axis: number;
    axisY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  } | null {
    const columns = this.visibleColumns();
    const rows = this.visibleRows();
    const minY = rows[0]?.[0]?.y;
    if (!columns.length || minY === undefined) {
      return null;
    }
    const cellW = this.boardCellWidth();
    const cellH = this.boardCellHeight();
    const border = 1;
    const axis = 22 + border;
    const axisY = cellH + border;
    const maxY = rows[rows.length - 1]?.[0]?.y ?? minY;
    return {
      cellW,
      cellH,
      axis,
      axisY,
      minX: columns[0],
      maxX: columns[columns.length - 1],
      minY,
      maxY,
      width: axis + columns.length * cellW + border,
      height: axisY + rows.length * cellH + border,
    };
  }

  private rangeTargets(): Array<{ key: string; x: number; y: number; range: number; kind: 'own' | 'enemy'; side: ArmySide }> {
    const targets: Array<{ key: string; x: number; y: number; range: number; kind: 'own' | 'enemy'; side: ArmySide }> = [];
    const add = (unit: FederationUnit, kind: 'own' | 'enemy'): void => {
      const coord = kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit);
      const range = this.rules.getBattalionRuleByShortName(this.chipArmyName(kind), unit.troopCode)?.range;
      const side = kind === 'own' ? this.selectedArmySide : this.selectedArmySide === 'A' ? 'B' : 'A';
      if (!coord || !range || !side) {
        return;
      }
      targets.push({ key: `${kind}-${unit.id}`, x: coord.x, y: coord.y, range, kind, side });
    };
    if (!this.rangeOn) {
      return targets;
    }
    for (const unit of this.selectedArmy?.units ?? []) {
      add(unit, 'own');
    }
    for (const unit of this.enemyArmy?.units ?? []) {
      add(unit, 'enemy');
    }
    return targets;
  }

  private rangeBox(
    target: { x: number; y: number; range: number; side: ArmySide },
    metrics: { cellW: number; cellH: number; axis: number; axisY: number; minX: number; maxX: number; minY: number; maxY: number },
  ): { x: number; y: number; w: number; h: number } | null {
    const bounds = facingRangeBounds(target, target.range, target.side, metrics.minX, metrics.maxX, metrics.minY, metrics.maxY);
    if (!bounds) {
      return null;
    }
    return {
      x: metrics.axis + (bounds.minX - metrics.minX) * metrics.cellW,
      y: metrics.axisY + (bounds.minY - metrics.minY) * metrics.cellH,
      w: (bounds.maxX - bounds.minX + 1) * metrics.cellW,
      h: (bounds.maxY - bounds.minY + 1) * metrics.cellH,
    };
  }

  private rangeColor(kind: 'own' | 'enemy', light = false): string {
    const side = kind === 'own' ? this.selectedArmySide : this.selectedArmySide === 'A' ? 'B' : 'A';
    if (side === 'B') {
      return light ? '#90caf9' : '#1565c0';
    }
    return light ? '#ef9a9a' : '#c62828';
  }

  private rangeOutline(
    targets: Array<{ x: number; y: number; range: number; side: ArmySide }>,
    metrics: { cellW: number; cellH: number; axis: number; axisY: number; minX: number; maxX: number; minY: number; maxY: number },
  ): string {
    const covered = new Set<string>();
    for (const target of targets) {
      for (const square of facingRangeSquares(target, target.range, target.side, metrics.minX, metrics.maxX, metrics.minY, metrics.maxY)) {
        covered.add(`${square.x},${square.y}`);
      }
    }
    return outlineSquares(covered, metrics);
  }

  private marchCosts(movement: {
    baseMpCostByTerrain: {
      clear: MarchCosts['clear'];
      forest_woods: MarchCosts['forest_woods'];
      bushes_shrubs: MarchCosts['bushes_shrubs'];
      villages: MarchCosts['villages'];
      entrenchments: MarchCosts['entrenchments'];
      river: MarchCosts['river'];
      pontoon_bridge: MarchCosts['pontoon_bridge'];
      fortress_walls: MarchCosts['fortress_walls'];
    };
    altitudeRiseCostPerLevel: number;
  }): MarchCosts {
    return {
      clear: movement.baseMpCostByTerrain.clear,
      forest_woods: movement.baseMpCostByTerrain.forest_woods,
      bushes_shrubs: movement.baseMpCostByTerrain.bushes_shrubs,
      villages: movement.baseMpCostByTerrain.villages,
      entrenchments: movement.baseMpCostByTerrain.entrenchments,
      river: movement.baseMpCostByTerrain.river,
      pontoon_bridge: movement.baseMpCostByTerrain.pontoon_bridge,
      fortress_walls: movement.baseMpCostByTerrain.fortress_walls,
      altitudeRiseCostPerLevel: movement.altitudeRiseCostPerLevel,
    };
  }

  protected isMapZoomed(): boolean {
    return this.mapZoomed && !!this.selectedArmySide;
  }

  protected visibleColumns(): number[] {
    const window = this.zoomWindow();
    if (!window) {
      return this.columnNumbers;
    }
    return this.columnNumbers.filter((column) => column >= window.minX && column <= window.maxX);
  }

  protected visibleRows(): MapCell[][] {
    const window = this.zoomWindow();
    if (!window) {
      return this.rows;
    }
    return this.rows
      .filter((row) => {
        const y = row[0]?.y;
        return y !== undefined && y >= window.minY && y <= window.maxY;
      })
      .map((row) => row.filter((cell) => cell.x >= window.minX && cell.x <= window.maxX));
  }

  protected troopFamily(unit: FederationUnit, armyName: string | null | undefined): 'infantry' | 'cavalry' | 'artillery' {
    const battalionNo = this.rules.getBattalionRuleByShortName(armyName, unit.troopCode)?.no;
    if (battalionNo !== undefined && battalionNo >= 41 && battalionNo <= 45) {
      return 'artillery';
    }
    if (battalionNo !== undefined && battalionNo >= 21 && battalionNo <= 39) {
      return 'cavalry';
    }
    return 'infantry';
  }

  private marchFamily(
    unit: FederationUnit,
    armyName: string | null | undefined,
  ): 'infantry' | 'cavalry' | 'light-cavalry' | 'artillery' {
    const family = this.troopFamily(unit, armyName);
    if (family === 'cavalry' && this.rules.getBattalionRuleByShortName(armyName, unit.troopCode)?.troopSpecs.includes('Lc')) {
      return 'light-cavalry';
    }
    return family;
  }

  private fedNumberingUnits(): FedNumberingUnit[] {
    const armyName = this.selectedArmy?.name ?? null;
    const units = this.selectedArmy?.units ?? [];
    return units
      .filter((unit) => this.placements.has(unit.id))
      .map((unit) => {
        const coord = this.placements.get(unit.id)!;
        const rule = this.rules.getBattalionRuleByShortName(armyName, unit.troopCode);
        const speed = Math.max(2, rule?.simMovement ?? 6);
        return {
          unitId: unit.id,
          start: { x: coord.x, y: coord.y },
          currentFedNo: this.sheetFedNo.get(unit.id) ?? unit.id,
          speed,
          orderRow: this.orderRowFor(unit.id) ?? null,
        };
      });
  }

  protected chipArmyName(kind: 'own' | 'enemy'): string | null {
    if (kind === 'own') {
      return this.selectedArmy?.name ?? null;
    }
    return this.enemyArmy?.name ?? null;
  }

  protected isArmyChipMode(mode: string): mode is ArmyChipMode {
    return this.armyChipModes.has(mode as ArmyChipMode);
  }

  protected chipModeHasValues(mode: (typeof this.chipDisplayModes)[number]['value']): boolean {
    if (mode === 'shortName' || mode === 'fedNo') {
      return (this.selectedArmy?.units.length ?? 0) > 0;
    }
    if (this.isArmyChipMode(mode)) {
      return [...(this.selectedArmy?.units ?? []), ...(this.enemyArmy?.units ?? [])].some((unit) => this.armyChipText(unit, mode) !== '');
    }
    for (const orderRow of this.federationOrders.values()) {
      if (this.orderFieldHasValue(orderRow, mode)) {
        return true;
      }
    }
    const enemySide = this.enemySide();
    if (enemySide) {
      for (const orderRow of this.sidePlans[enemySide]?.federationOrders.values() ?? []) {
        if (this.orderFieldHasValue(orderRow, mode)) {
          return true;
        }
      }
    }
    return false;
  }

  private orderFieldHasValue(
    orderRow: FederationOrder,
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): boolean {
    const coordinate = (value: { x: number | null; y: number | null } | undefined): boolean =>
      !!value && (value.x !== null || value.y !== null);
    switch (mode) {
      case 'xy':
        return coordinate(orderRow.start);
      case 'battalionGroup':
        return orderRow.battalionGroup !== null;
      case 'startAttack':
        return orderRow.primary.startAttack !== null;
      case 'order':
        return orderRow.primary.order !== null;
      case 'additionalOrder':
        return orderRow.primary.additionalOrder !== null;
      case 'formation':
        return orderRow.primary.formation !== null;
      case 'destination1':
        return coordinate(orderRow.primary.destination1);
      case 'destination2':
        return coordinate(orderRow.primary.destination2);
      case 'altCondition':
        return orderRow.alternative.condition !== null;
      case 'altOrder':
        return orderRow.alternative.order !== null;
      case 'altAdditionalOrder':
        return orderRow.alternative.additionalOrder !== null;
      case 'altFormation':
        return orderRow.alternative.formation !== null;
      case 'altDestination1':
        return coordinate(orderRow.alternative.destination1);
      case 'altDestination2':
        return coordinate(orderRow.alternative.destination2);
      default:
        return false;
    }
  }

  protected selectChipMode(mode: (typeof this.chipDisplayModes)[number]['value']): void {
    if (mode !== this.chipDisplayMode) {
      this.valuePaint = null;
      this.valueEntry = null;
      this.valueAction = null;
    }
    const nextView = this.coordinateView(mode);
    if (nextView && nextView !== this.viewCoordinate) {
      this.rememberShownPositions();
      this.viewCoordinate = nextView;
      this.layoutRevision += 1;
    }
    if (this.chipPositionOverride.size) {
      this.chipPositionOverride.clear();
      this.layoutRevision += 1;
    }
    if (
      mode !== 'xy' &&
      mode !== 'destination1' &&
      mode !== 'destination2' &&
      mode !== 'altDestination1' &&
      mode !== 'altDestination2'
    ) {
      if (this.selectedMapFederations.length) {
        this.clearMapFederationSelection();
        this.statusMessage = 'Selection cleared.';
      }
      this.chipLabelMode = mode;
    }
    this.chipDisplayMode = mode;
    this.announceDestinationFallback();
    this.changeDetector.markForCheck();
  }

  protected chipText(unit: FederationUnit): string {
    const kind: 'own' | 'enemy' = this.isOwnUnit(unit) ? 'own' : 'enemy';
    if (this.isArmyChipMode(this.chipLabelMode)) {
      return this.armyChipText(unit, this.chipLabelMode, kind);
    }
    if (this.chipLabelMode === 'fedNo') {
      return this.fedNoLabel(unit.id, kind);
    }
    if ((this.chipLabelMode === 'formation' || this.chipLabelMode === 'altFormation') && this.columnFormationOnly(unit)) {
      return 'Co';
    }
    const orderRow = kind === 'own' ? this.orderRowFor(unit.id) : this.enemyOrderRowFor(unit.id);
    if (!orderRow) {
      if (this.chipLabelMode === 'order') {
        return '0';
      }
      if (this.chipLabelMode === 'formation') {
        return 'Co';
      }
      return '';
    }
    switch (this.chipLabelMode) {
      case 'battalionGroup':
        return this.displayNumber(orderRow.battalionGroup);
      case 'startAttack':
        return this.displayNumber(orderRow.primary.startAttack);
      case 'order':
        return this.displayNumber(orderRow.primary.order ?? 0);
      case 'additionalOrder':
        return this.displayNumber(orderRow.primary.additionalOrder);
      case 'formation':
        return this.shownFormation(unit, orderRow.primary.formation ?? 1);
      case 'altCondition':
        return this.displayNumber(orderRow.alternative.condition);
      case 'altOrder':
        return this.displayNumber(orderRow.alternative.order);
      case 'altAdditionalOrder':
        return this.displayNumber(orderRow.alternative.additionalOrder);
      case 'altFormation':
        return this.shownFormation(unit, orderRow.alternative.formation);
    }
  }

  private armyChipText(unit: FederationUnit, mode: ArmyChipMode, kind: 'own' | 'enemy' = this.isOwnUnit(unit) ? 'own' : 'enemy'): string {
    if (mode === 'shortName') {
      return unit.troopCode;
    }
    if (mode === 'men') {
      return unit.men === null ? '' : String(unit.men);
    }
    if (mode === 'headcount') {
      return this.headcountPercent(unit, kind);
    }
    if (unit.effectiveness === null) {
      return '';
    }
    const uplift = this.commandEfUplift(unit, kind);
    const total = String(Math.round(unit.effectiveness) + uplift);
    return uplift ? `${total}*` : total;
  }

  private headcountPercent(unit: FederationUnit, kind: 'own' | 'enemy'): string {
    if (unit.men === null) {
      return '';
    }
    const army = kind === 'own' ? this.selectedArmy : this.enemyArmy;
    const maxMen = Math.max(
      0,
      ...(army?.units ?? [])
        .filter((item) => item.troopCode === unit.troopCode)
        .map((item) => item.men ?? 0),
    );
    if (maxMen <= 0) {
      return '';
    }
    return `${Math.round((unit.men / maxMen) * 100)}%`;
  }

  private commandEfUplift(unit: FederationUnit, kind: 'own' | 'enemy'): number {
    if (!this.cmdOn || kind !== 'own') {
      return 0;
    }
    const commanderId = this.commanderUnitId();
    const comc = this.parsedTurn?.commanderComc ?? null;
    const origin = this.commanderShownCoordinate();
    const coord = this.displayedOwnCoordinate(unit);
    if (!origin || !coord || comc === null || !this.selectedArmySide || commanderId === unit.id) {
      return 0;
    }
    return inCommanderInfluence(origin, coord.x, coord.y, commanderInfluenceReach(comc), this.selectedArmySide) ? 1 : 0;
  }

  protected valueActionType(): string {
    const action = this.valueAction;
    if (!action || !this.selectedArmy) {
      return '';
    }
    return this.selectedArmy.units.find((unit) => unit.id === action.unitId)?.troopCode ?? '';
  }

  protected valueActionText(): string {
    return this.valueAction ? this.displayFieldValue(this.valueAction.mode, this.valueAction.value) : '';
  }

  protected confirmValueEntry(event: Event, stopWalk = false): void {
    event.preventDefault();
    const entry = this.valueEntry;
    if (!entry) {
      return;
    }
    const parsed = this.parseFieldInput(entry.mode, entry.draft);
    const allowed = entry.paint
      ? this.paintDraftAllowed(entry.mode, parsed)
      : parsed !== null && this.fieldValueAllowed(entry.mode, parsed, entry.unitId);
    if (parsed === null || !allowed) {
      entry.error = this.fieldInvalidMessage(entry.mode);
      this.changeDetector.markForCheck();
      return;
    }
    this.valueEntry = null;
    this.valuePaint = null;
    if (entry.paint) {
      this.startMapPaint(entry.mode, parsed);
      return;
    }
    if ((entry.mode === 'order' || entry.mode === 'altOrder') && this.isFollowOrder(parsed)) {
      this.beginFollowUndo();
      this.writeField(entry.unitId, entry.mode, parsed);
      this.startFollowPick(entry.unitId, parsed, entry.mode === 'altOrder');
      return;
    }
    if (entry.unitIds?.length) {
      this.beginUndo();
      for (const id of entry.unitIds) {
        this.writeField(id, entry.mode, parsed, false);
      }
      this.endUndo();
      this.autoSaveDraft();
      this.valueAction = null;
      this.statusMessage = `Saved ${this.fieldLabel(entry.mode)} ${this.displayFieldValue(entry.mode, parsed)} on ${entry.unitIds.length} federations.`;
      this.finishSettingsField(stopWalk);
      return;
    }
    if (entry.fresh) {
      this.valueAction = { unitId: entry.unitId, mode: entry.mode, value: parsed, fresh: true };
      this.statusMessage = `Entered ${this.fieldLabel(entry.mode)} ${this.displayFieldValue(entry.mode, parsed)} on federation ${entry.unitId}.`;
      return;
    }
    this.writeField(entry.unitId, entry.mode, parsed);
    this.statusMessage = `Saved ${this.fieldLabel(entry.mode)} ${this.displayFieldValue(entry.mode, parsed)} on federation ${entry.unitId}.`;
    if (this.settingsWalk) {
      this.finishSettingsField(stopWalk);
      return;
    }
    this.valueAction = { unitId: entry.unitId, mode: entry.mode, value: parsed, fresh: false };
    this.changeDetector.markForCheck();
  }

  protected keepEnteredValue(): void {
    const action = this.valueAction;
    if (!action) {
      return;
    }
    this.writeField(action.unitId, action.mode, action.value);
    this.valueAction = null;
    this.statusMessage = `Saved ${this.fieldLabel(action.mode)} ${this.displayFieldValue(action.mode, action.value)} on federation ${action.unitId}.`;
  }

  protected paintSameValue(): void {
    const action = this.valueAction;
    if (!action) {
      return;
    }
    this.commitFreshValue();
    this.valuePaint = { mode: action.mode, value: action.value, increment: false };
    this.valueAction = null;
    this.statusMessage = `Painting ${this.fieldLabel(action.mode)} ${this.displayFieldValue(action.mode, action.value)}. Click an empty federation.`;
  }

  protected paintNextIncrement(): void {
    const action = this.valueAction;
    if (!action || action.mode !== 'battalionGroup') {
      return;
    }
    this.commitFreshValue();
    this.valuePaint = { mode: action.mode, value: action.value, increment: true };
    this.valueAction = null;
    this.statusMessage = `Painting the next battalion group after ${action.value}. Click an empty federation.`;
  }

  protected paintNextIncrementToAll(): void {
    this.paintIncrementSequence();
  }

  protected paintNextIncrementToSameType(): void {
    const troopCode = this.valueActionType();
    if (!troopCode) {
      return;
    }
    this.paintIncrementSequence(troopCode);
  }

  private paintIncrementSequence(troopCode?: string): void {
    const action = this.valueAction;
    if (!action || action.mode !== 'battalionGroup' || !this.selectedArmy) {
      return;
    }
    this.beginUndo();
    this.commitFreshValue();
    const later: FederationUnit[] = [];
    const earlier: FederationUnit[] = [];
    for (const unit of this.selectedArmy.units) {
      if (unit.id === action.unitId) {
        continue;
      }
      if (troopCode && unit.troopCode !== troopCode) {
        continue;
      }
      if (unit.id > action.unitId) {
        later.push(unit);
      } else {
        earlier.push(unit);
      }
    }
    later.sort((left, right) => left.id - right.id);
    earlier.sort((left, right) => left.id - right.id);
    let next = action.value;
    let count = 0;
    for (const unit of [...later, ...earlier]) {
      next += 1;
      if (!this.fieldValueAllowed(action.mode, next)) {
        break;
      }
      this.writeField(unit.id, action.mode, next, false);
      count += 1;
    }
    this.autoSaveDraft();
    this.valuePaint = null;
    this.valueAction = null;
    const scope = troopCode ? `${troopCode} federations` : 'federations';
    this.statusMessage = `Set battalion group ${action.value + 1} onward on ${count} ${scope}.`;
    this.endUndo();
  }

  protected paintValueToAll(): void {
    const action = this.valueAction;
    if (!action || !this.selectedArmy) {
      return;
    }
    this.beginUndo();
    this.commitFreshValue();
    let count = 0;
    for (const unit of this.selectedArmy.units) {
      if (this.fieldValue(unit.id, action.mode) === null) {
        this.writeField(unit.id, action.mode, action.value, false);
        count += 1;
      }
    }
    this.autoSaveDraft();
    this.valuePaint = null;
    this.valueAction = null;
    this.statusMessage = `Painted ${this.fieldLabel(action.mode)} ${this.displayFieldValue(action.mode, action.value)} onto ${count} empty federations.`;
    this.endUndo();
  }

  protected paintValueToSameType(): void {
    const action = this.valueAction;
    const troopCode = this.valueActionType();
    if (!action || !this.selectedArmy || !troopCode) {
      return;
    }
    this.beginUndo();
    this.commitFreshValue();
    let count = 0;
    for (const unit of this.selectedArmy.units) {
      if (unit.troopCode !== troopCode) {
        continue;
      }
      this.writeField(unit.id, action.mode, action.value, false);
      count += 1;
    }
    this.autoSaveDraft();
    this.valuePaint = null;
    this.valueAction = null;
    this.statusMessage = `Set ${this.fieldLabel(action.mode)} ${this.displayFieldValue(action.mode, action.value)} on ${count} ${troopCode} federations.`;
    this.endUndo();
  }

  protected changeValue(): void {
    const action = this.valueAction;
    if (!action) {
      return;
    }
    this.valuePaint = null;
    this.valueAction = null;
    this.openValueEntry(action.unitId, action.mode, String(action.value), false);
  }

  private commitFreshValue(): void {
    const action = this.valueAction;
    if (!action?.fresh) {
      return;
    }
    this.writeField(action.unitId, action.mode, action.value, false);
    action.fresh = false;
  }

  protected choiceListOpen(): boolean {
    const entry = this.valueEntry;
    const mode = entry?.mode;
    if ((mode === 'additionalOrder' || mode === 'altAdditionalOrder') && entry?.forOrder === undefined) {
      return false;
    }
    return (
      mode === 'startAttack' ||
      mode === 'order' ||
      mode === 'additionalOrder' ||
      mode === 'formation' ||
      mode === 'altCondition' ||
      mode === 'altOrder' ||
      mode === 'altAdditionalOrder' ||
      mode === 'altFormation'
    );
  }

  protected choiceListLabel(): string {
    const mode = this.valueEntry?.mode;
    if (mode === 'formation' || mode === 'altFormation') {
      return 'Formations';
    }
    if (mode === 'additionalOrder' || mode === 'altAdditionalOrder') {
      return 'Additional orders';
    }
    if (mode === 'startAttack') {
      return 'Start attack';
    }
    if (mode === 'altCondition') {
      return 'Alternative conditions';
    }
    return 'Orders';
  }

  protected choiceOptions(): Array<{ value: number; code: string; description: string; detail?: string; warning?: string }> {
    const entry = this.valueEntry;
    if (!entry || !this.choiceListOpen()) {
      return [];
    }
    if (entry.mode === 'additionalOrder' || entry.mode === 'altAdditionalOrder') {
      return this.additionalChoiceOptions(entry.forOrder ?? 0, entry.unitId, entry.unitIds);
    }
    if (entry.mode === 'startAttack') {
      return Array.from({ length: 26 }, (_, value) => ({
        value,
        code: String(value),
        description: value === 0 ? 'No delayed start.' : `Start attack in round ${value}.`,
      }));
    }
    if (entry.mode === 'altCondition') {
      return [...this.conditionCodes]
        .sort((left, right) => left - right)
        .map((value) => ({
          value,
          code: String(value),
          description: conditionHelp(value),
        }));
    }
    const mode = entry.mode === 'altOrder' ? 'order' : entry.mode === 'altFormation' ? 'formation' : entry.mode;
    if (mode !== 'order' && mode !== 'formation') {
      return [];
    }
    const ids = entry.unitIds?.length ? entry.unitIds : [entry.unitId];
    const units = entry.paint
      ? (this.selectedArmy?.units ?? [])
      : ids
          .map((id) => this.federationUnit(id, 'own'))
          .filter((unit): unit is FederationUnit => unit !== undefined);
    const codes = mode === 'order' ? [...this.orderCodes].sort((left, right) => left - right) : [0, 1, 2, 3, 4];
    return codes
      .filter((code) =>
        entry.paint
          ? units.some((unit) => this.choiceAllowed(unit, mode, code))
          : units.every((unit) => this.choiceAllowed(unit, mode, code)),
      )
      .map((code) => ({
        value: code,
        code: mode === 'order' ? String(code) : this.displayFormation(code),
        description: mode === 'order' ? this.orderChoiceDescription(code, entry.unitId) : this.formationChoiceName(code),
        detail: mode === 'order' ? orderChoiceDetail(code) : undefined,
        warning: mode === 'order' ? this.orderChoiceWarningFor(code, units) ?? undefined : undefined,
      }));
  }

  protected choiceOptionActive(value: number): boolean {
    const entry = this.valueEntry;
    if (!entry || !this.choiceListOpen()) {
      return false;
    }
    if (entry.paint) {
      return false;
    }
    const stored = this.fieldValue(entry.unitId, entry.mode);
    if (stored !== null) {
      return stored === value;
    }
    if (entry.mode === 'order') {
      return value === 0;
    }
    if (entry.mode === 'formation') {
      return value === 1;
    }
    return false;
  }

  protected chooseChoiceValue(value: number): void {
    this.choicePreview = null;
    const entry = this.valueEntry;
    if (entry?.mode === 'additionalOrder' || entry?.mode === 'altAdditionalOrder') {
      this.chooseAdditionalOrder(value);
      return;
    }
    if (!entry || !this.choiceListOpen()) {
      return;
    }
    const mode = entry.mode;
    const choiceMode = mode === 'altOrder' ? 'order' : mode === 'altFormation' ? 'formation' : mode;
    const ids = entry.unitIds?.length ? entry.unitIds : [entry.unitId];
    if (!entry.paint && (choiceMode === 'order' || choiceMode === 'formation')) {
      const blocked = ids
        .map((id) => this.federationUnit(id, 'own'))
        .find((unit) => unit !== undefined && !this.choiceAllowed(unit, choiceMode, value));
      if (blocked) {
        this.statusMessage = this.choiceRejectedMessage(blocked, choiceMode, value);
        this.changeDetector.markForCheck();
        return;
      }
    }
    if (!entry.paint && !this.fieldValueAllowed(mode, value, entry.unitId)) {
      this.statusMessage = this.fieldInvalidMessage(mode);
      this.changeDetector.markForCheck();
      return;
    }
    this.valueEntry = null;
    this.valuePaint = null;
    if (entry.paint) {
      if ((mode === 'order' || mode === 'altOrder') && orderNeedsAdditional(value) && !this.isFollowOrder(value)) {
        this.openAdditionalChoice(0, value, true, null, mode === 'altOrder');
        return;
      }
      this.startMapPaint(mode, value);
      return;
    }
    const writeIds = ids;
    this.beginUndo();
    for (const id of writeIds) {
      this.writeField(id, mode, value, false);
    }
    this.autoSaveDraft();
    this.endUndo();
    this.statusMessage =
      writeIds.length > 1
        ? `Saved ${this.fieldLabel(mode)} ${this.displayFieldValue(mode, value)} on ${writeIds.length} federations.`
        : `Saved ${this.fieldLabel(mode)} ${this.displayFieldValue(mode, value)} on federation ${entry.unitId}.`;
    if ((mode === 'order' || mode === 'altOrder') && this.isFollowOrder(value)) {
      if (this.settingsWalk) {
        const addMode = mode === 'altOrder' ? 'altAdditionalOrder' : 'additionalOrder';
        const addIndex = this.chipSettingModes.findIndex((item) => item.value === addMode);
        this.settingsWalk = { ...this.settingsWalk, index: addIndex < 0 ? this.settingsWalk.index : addIndex };
      }
      this.assignFollowLeaders(writeIds, value, mode === 'altOrder');
      return;
    }
    if ((mode === 'order' || mode === 'altOrder') && orderNeedsAdditional(value)) {
      if (this.settingsWalk) {
        const addMode = mode === 'altOrder' ? 'altAdditionalOrder' : 'additionalOrder';
        const addIndex = this.chipSettingModes.findIndex((item) => item.value === addMode);
        this.settingsWalk = { ...this.settingsWalk, index: addIndex < 0 ? this.settingsWalk.index : addIndex };
      }
      this.openAdditionalChoice(entry.unitId, value, false, entry.unitIds, mode === 'altOrder');
      return;
    }
    if (this.settingsWalk) {
      this.finishSettingsField(false);
      return;
    }
    if (writeIds.length === 1) {
      this.valueAction = { unitId: entry.unitId, mode, value, fresh: false };
    }
    this.changeDetector.markForCheck();
  }

  private openAdditionalChoice(
    unitId: number,
    order: number,
    paint: boolean,
    unitIds: number[] | null,
    alternative = false,
  ): void {
    this.valueEntry = {
      unitId,
      mode: alternative ? 'altAdditionalOrder' : 'additionalOrder',
      draft: '',
      error: '',
      hint: '',
      fresh: false,
      unitIds,
      paint,
      forOrder: order,
    };
    this.changeDetector.markForCheck();
  }

  private additionalChoiceOptions(
    order: number,
    unitId: number,
    unitIds: number[] | null = null,
  ): Array<{ value: number; code: string; description: string; detail?: string; warning?: string }> {
    if (this.isFollowOrder(order)) {
      const group = !!unitIds && unitIds.length > 1;
      return (this.selectedArmy?.units ?? [])
        .filter((unit) => this.placements.has(unit.id) && this.sheetFedNo.has(unit.id))
        .filter((unit) => group || unit.id !== unitId)
        .map((unit) => {
          const fedNo = this.sheetFedNo.get(unit.id)!;
          return {
            value: fedNo,
            code: String(fedNo),
            description: `Follow leading federation ${fedNo} ${unit.troopCode}.`,
          };
        })
        .sort((left, right) => left.value - right.value);
    }
    return additionalOrderChoices(order).map((choice) => ({
      value: choice.value,
      code: String(choice.value),
      description: choice.description,
      warning: additionalChoiceWarning(order, choice.value) ?? undefined,
    }));
  }

  private chooseAdditionalOrder(value: number): void {
    const entry = this.valueEntry;
    if (!entry || (entry.mode !== 'additionalOrder' && entry.mode !== 'altAdditionalOrder') || entry.forOrder === undefined) {
      return;
    }
    const order = entry.forOrder;
    const allowed = this.additionalChoiceOptions(order, entry.unitId, entry.unitIds).some((choice) => choice.value === value);
    if (!allowed) {
      this.statusMessage = 'That is not a valid additional-order code.';
      this.changeDetector.markForCheck();
      return;
    }
    this.valueEntry = null;
    const alternative = entry.mode === 'altAdditionalOrder';
    if (entry.paint) {
      this.startMapPaint(alternative ? 'altOrder' : 'order', order, value);
      return;
    }
    const ids = entry.unitIds?.length ? entry.unitIds : [entry.unitId];
    this.beginUndo();
    for (const id of ids) {
      if (this.isFollowOrder(order) && this.sheetFedNo.get(id) === value) {
        continue;
      }
      this.writeField(id, alternative ? 'altAdditionalOrder' : 'additionalOrder', value, false);
      if (this.isFollowOrder(order)) {
        this.writeField(id, alternative ? 'altOrder' : 'order', order, false);
      }
    }
    this.autoSaveDraft();
    this.endUndo();
    this.statusMessage = this.isFollowOrder(order)
      ? `Federation ${entry.unitId} has ${order} - ${orderHelp(order).name} ${value}.`
      : ids.length > 1
        ? `Saved additional order ${value} on ${ids.length} federations.`
        : `Saved additional order ${value} on federation ${entry.unitId}.`;
    if (this.settingsWalk) {
      this.finishSettingsField(false);
      return;
    }
    if (!this.isFollowOrder(order) && ids.length === 1) {
      this.valueAction = { unitId: entry.unitId, mode: alternative ? 'altOrder' : 'order', value: order, fresh: false };
    } else {
      this.valueAction = null;
    }
    this.changeDetector.markForCheck();
  }

  private startSettingsWalk(
    unitId: number,
    mode: EditableChipMode,
    unitIds: number[] | null,
    paint: boolean,
  ): void {
    const index = this.chipSettingModes.findIndex((item) => item.value === mode);
    this.settingsWalk = { unitId, unitIds, paint, index: index < 0 ? 0 : index };
    this.beginSettingsUndo();
    this.openSettingsField(unitId, mode, paint, unitIds);
  }

  private openSettingsField(
    unitId: number,
    mode: EditableChipMode,
    paint: boolean,
    unitIds: number[] | null,
  ): void {
    if (mode === 'additionalOrder' || mode === 'altAdditionalOrder') {
      if (paint) {
        this.openValueEntry(unitId, mode, '', true, unitIds, true);
        this.changeDetector.markForCheck();
        return;
      }
      const order = this.fieldValue(unitId, mode === 'altAdditionalOrder' ? 'altOrder' : 'order') ?? 0;
      if (!orderNeedsAdditional(order)) {
        if (this.settingsWalk) {
          this.finishSettingsField(false);
          return;
        }
        this.statusMessage = 'This order does not need an additional order.';
        this.changeDetector.markForCheck();
        return;
      }
      if (this.isFollowOrder(order)) {
        const ids = unitIds?.length ? unitIds : [unitId];
        const missing = ids.filter((id) => this.fieldValue(id, mode) === null);
        if (!missing.length) {
          if (this.settingsWalk) {
            this.finishSettingsField(false);
            return;
          }
        } else {
          this.assignFollowLeaders(missing, order, mode === 'altAdditionalOrder');
          return;
        }
      }
      this.openAdditionalChoice(unitId, order, paint, unitIds, mode === 'altAdditionalOrder');
      return;
    }
    const current = unitId ? this.fieldValue(unitId, mode) : null;
    this.openValueEntry(unitId, mode, current === null ? '' : String(current), current === null, unitIds, paint);
    this.changeDetector.markForCheck();
  }

  private finishSettingsField(stopWalk: boolean): void {
    const walk = this.settingsWalk;
    if (!walk || stopWalk) {
      this.settingsWalk = null;
      this.endSettingsUndo();
      this.changeDetector.markForCheck();
      return;
    }
    let next = walk.index + 1;
    while (next < this.chipSettingModes.length) {
      const mode = this.settingChipMode(this.chipSettingModes[next].value);
      if (!mode) {
        next += 1;
        continue;
      }
      if (mode === 'additionalOrder' || mode === 'altAdditionalOrder') {
        const order = this.fieldValue(walk.unitId, mode === 'altAdditionalOrder' ? 'altOrder' : 'order') ?? 0;
        if (!orderNeedsAdditional(order)) {
          next += 1;
          continue;
        }
      }
      this.settingsWalk = { ...walk, index: next };
      this.openSettingsField(walk.unitId, mode, walk.paint, walk.unitIds);
      return;
    }
    this.settingsWalk = null;
    this.endSettingsUndo();
    this.statusMessage = 'Settings applied.';
    this.changeDetector.markForCheck();
  }

  protected followOrderValue(): boolean {
    const action = this.valueAction;
    return !!action && (action.mode === 'order' || action.mode === 'altOrder') && this.isFollowOrder(action.value);
  }

  protected followPickPrompt(): string {
    const pick = this.followPick;
    if (!pick) {
      return '';
    }
    return `Federation ${pick.unitId}: ${pick.order} - ${orderHelp(pick.order).name}. Select the federation to follow.`;
  }

  protected cancelFollowPick(): void {
    this.followPick = null;
    this.endFollowUndo();
    this.statusMessage = 'Follow selection cancelled.';
    this.changeDetector.markForCheck();
  }

  protected mapPaintPrompt(): string {
    const paint = this.mapPaint;
    if (!paint) {
      return '';
    }
    if (this.isFollowPaint()) {
      if (paint.followerId === null) {
        return `Painting ${paint.value} - ${orderHelp(paint.value).name}. Click a federation to give this order. Click an empty square to stop.`;
      }
      return `Federation ${paint.followerId}: ${paint.value} - ${orderHelp(paint.value).name}. Select the federation to follow. Click an empty square to stop.`;
    }
    return `Painting ${this.fieldLabel(paint.mode)} ${this.displayFieldValue(paint.mode, paint.value)}. Click a federation. Click an empty square to stop.`;
  }

  protected cancelMapPaint(): void {
    this.stopMapPaint();
  }

  private startMapPaint(mode: EditableChipMode, value: number, additionalOrder: number | null = null): void {
    this.valueEntry = null;
    this.valueAction = null;
    this.valuePaint = null;
    this.followPick = null;
    this.mapPaint = { mode, value, followerId: null, additionalOrder };
    this.statusMessage = this.mapPaintPrompt();
    this.changeDetector.markForCheck();
  }

  private stopMapPaint(): void {
    this.mapPaint = null;
    this.statusMessage = 'Painting stopped.';
    this.changeDetector.markForCheck();
  }

  private captureOrderClipboard(unitId: number): OrderClipboard {
    const row = this.orderRowFor(unitId);
    return {
      sourceId: unitId,
      startAttack: row?.primary.startAttack ?? null,
      order: row?.primary.order ?? null,
      additionalOrder: row?.primary.additionalOrder ?? null,
      formation: row?.primary.formation ?? null,
      altCondition: row?.alternative.condition ?? null,
      altOrder: row?.alternative.order ?? null,
      altAdditionalOrder: row?.alternative.additionalOrder ?? null,
      altFormation: row?.alternative.formation ?? null,
    };
  }

  private pasteTargetIds(): number[] {
    if (this.selectedMapFederations.length) {
      return [...this.selectedMapFederations];
    }
    if (this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null) {
      return [this.highlightedFederationId];
    }
    return [];
  }

  private pasteCopiedOrders(): void {
    const clipboard = this.orderClipboard;
    if (!clipboard) {
      return;
    }
    const targets = this.pasteTargetIds().filter((unitId) => this.federationUnit(unitId, 'own'));
    if (!targets.length) {
      this.statusMessage = 'Select a federation to paste the copied orders.';
      this.changeDetector.markForCheck();
      return;
    }
    this.beginUndo();
    for (const unitId of targets) {
      this.pasteOrderClipboard(unitId, clipboard);
    }
    this.layoutRevision += 1;
    this.autoSaveDraft();
    this.endUndo();
    this.statusMessage =
      targets.length === 1
        ? `Pasted orders onto federation ${targets[0]}.`
        : `Pasted orders onto ${targets.length} federations.`;
    this.changeDetector.markForCheck();
  }

  private pasteOrderClipboard(unitId: number, clipboard: OrderClipboard): void {
    const unit = this.federationUnit(unitId, 'own');
    if (!unit) {
      return;
    }
    this.writeField(unitId, 'startAttack', clipboard.startAttack, false);
    this.pasteOrderPair(unit, unitId, 'order', 'additionalOrder', clipboard.order, clipboard.additionalOrder);
    this.writeChoiceField(unit, unitId, 'formation', clipboard.formation);
    this.writeField(unitId, 'altCondition', clipboard.altCondition, false);
    this.pasteOrderPair(unit, unitId, 'altOrder', 'altAdditionalOrder', clipboard.altOrder, clipboard.altAdditionalOrder);
    this.writeChoiceField(unit, unitId, 'altFormation', clipboard.altFormation);
  }

  private pasteOrderPair(
    unit: FederationUnit,
    unitId: number,
    orderMode: 'order' | 'altOrder',
    additionalMode: 'additionalOrder' | 'altAdditionalOrder',
    order: number | null,
    additional: number | null,
  ): void {
    if (order !== null && !this.choiceAllowed(unit, 'order', order)) {
      return;
    }
    const previousOrder = this.fieldValue(unitId, orderMode);
    const previousAdditional = this.fieldValue(unitId, additionalMode);
    this.writeField(unitId, orderMode, order, false);
    if (additional === null) {
      this.writeField(unitId, additionalMode, null, false);
      return;
    }
    if (!this.fieldValueAllowed(additionalMode, additional, unitId)) {
      this.writeField(unitId, orderMode, previousOrder, false);
      this.writeField(unitId, additionalMode, previousAdditional, false);
      return;
    }
    this.writeField(unitId, additionalMode, additional, false);
  }

  private writeChoiceField(
    unit: FederationUnit,
    unitId: number,
    mode: 'formation' | 'altFormation',
    value: number | null,
  ): void {
    if (value !== null && !this.choiceAllowed(unit, 'formation', value)) {
      return;
    }
    this.writeField(unitId, mode, value, false);
  }

  private applyMapPaint(unitId: number, kind: 'own' | 'enemy'): void {
    const paint = this.mapPaint;
    if (!paint) {
      return;
    }
    this.beginUndo();
    try {
      this.applyMapPaintNow(unitId, kind);
    } finally {
      this.endUndo();
    }
  }

  private applyMapPaintNow(unitId: number, kind: 'own' | 'enemy'): void {
    const paint = this.mapPaint;
    if (!paint) {
      return;
    }
    if (kind !== 'own') {
      this.statusMessage = 'Select one of your own federations.';
      this.changeDetector.markForCheck();
      return;
    }
    const unit = this.federationUnit(unitId, 'own');
    if (!unit) {
      return;
    }
    if (this.isFollowPaint()) {
      if (paint.followerId === null) {
        if ((paint.mode === 'order' || paint.mode === 'formation') && !this.choiceAllowed(unit, paint.mode, paint.value)) {
          this.statusMessage = this.choiceRejectedMessage(unit, paint.mode, paint.value);
          this.changeDetector.markForCheck();
          return;
        }
        this.writeField(unitId, paint.mode, paint.value);
        if (this.assignAdjacentFollowLeader(unitId, paint.value, paint.mode === 'altOrder')) {
          const leaderFedNo = this.fieldValue(unitId, paint.mode === 'altOrder' ? 'altAdditionalOrder' : 'additionalOrder');
          this.mapPaint = { ...paint, followerId: null };
          this.statusMessage = `Federation ${unitId} has ${paint.value} - ${orderHelp(paint.value).name} ${leaderFedNo}. ${this.mapPaintPrompt()}`;
          this.changeDetector.markForCheck();
          return;
        }
        this.mapPaint = { ...paint, followerId: unitId };
        this.statusMessage = this.mapPaintPrompt();
        this.changeDetector.markForCheck();
        return;
      }
      const leaderFedNo = this.sheetFedNo.get(unitId);
      if (!this.isLeaderFederation(paint.followerId, unitId) || leaderFedNo === undefined) {
        this.statusMessage =
          unitId === paint.followerId
            ? `Federation ${paint.followerId} cannot follow itself.`
            : 'Select one of your own federations to follow.';
        this.changeDetector.markForCheck();
        return;
      }
      this.writeField(paint.followerId, paint.mode === 'altOrder' ? 'altAdditionalOrder' : 'additionalOrder', leaderFedNo);
      this.mapPaint = { ...paint, followerId: null };
      this.statusMessage = `Federation ${paint.followerId} has ${paint.value} - ${orderHelp(paint.value).name} ${leaderFedNo}. ${this.mapPaintPrompt()}`;
      this.changeDetector.markForCheck();
      return;
    }
    if ((paint.mode === 'order' || paint.mode === 'formation') && !this.choiceAllowed(unit, paint.mode, paint.value)) {
      this.statusMessage = this.choiceRejectedMessage(unit, paint.mode, paint.value);
      this.changeDetector.markForCheck();
      return;
    }
    if (!this.fieldValueAllowed(paint.mode, paint.value, unitId)) {
      this.statusMessage = this.fieldInvalidMessage(paint.mode);
      this.changeDetector.markForCheck();
      return;
    }
    this.writeField(unitId, paint.mode, paint.value);
    if (paint.additionalOrder !== null && (paint.mode === 'order' || paint.mode === 'altOrder')) {
      this.writeField(unitId, paint.mode === 'altOrder' ? 'altAdditionalOrder' : 'additionalOrder', paint.additionalOrder, false);
      this.autoSaveDraft();
    }
    this.statusMessage = `Saved ${this.fieldLabel(paint.mode)} ${this.displayFieldValue(paint.mode, paint.value)} on federation ${unitId}. ${this.mapPaintPrompt()}`;
    this.changeDetector.markForCheck();
  }

  private isFollowPaint(): boolean {
    const paint = this.mapPaint;
    return !!paint && (paint.mode === 'order' || paint.mode === 'altOrder') && this.isFollowOrder(paint.value);
  }

  private startFollowPick(unitId: number, order: number, alternative: boolean, allowAuto = true): void {
    this.valueEntry = null;
    this.valueAction = null;
    this.valuePaint = null;
    if (allowAuto && this.assignAdjacentFollowLeader(unitId, order, alternative)) {
      this.followPick = null;
      this.endFollowUndo();
      const leaderFedNo = this.fieldValue(unitId, alternative ? 'altAdditionalOrder' : 'additionalOrder');
      this.statusMessage = `Federation ${unitId} has ${order} - ${orderHelp(order).name} ${leaderFedNo}.`;
      if (this.settingsWalk) {
        this.finishSettingsField(false);
        return;
      }
      this.changeDetector.markForCheck();
      return;
    }
    this.followPick = { unitId, order, alternative };
    this.statusMessage = this.followPickPrompt();
    this.changeDetector.markForCheck();
  }

  private assignFollowLeaders(ids: number[], order: number, alternative: boolean): void {
    const missing: number[] = [];
    this.beginUndo();
    for (const id of ids) {
      if (!this.assignAdjacentFollowLeader(id, order, alternative)) {
        missing.push(id);
      }
    }
    this.autoSaveDraft();
    this.endUndo();
    if (!missing.length) {
      const leaderFedNo = this.fieldValue(ids[0], alternative ? 'altAdditionalOrder' : 'additionalOrder');
      this.statusMessage =
        ids.length > 1
          ? `Saved ${order} - ${orderHelp(order).name} on ${ids.length} federations.`
          : `Federation ${ids[0]} has ${order} - ${orderHelp(order).name} ${leaderFedNo}.`;
      if (this.settingsWalk) {
        this.finishSettingsField(false);
        return;
      }
      this.changeDetector.markForCheck();
      return;
    }
    if (missing.length === 1 && ids.length === 1) {
      this.beginFollowUndo();
      this.startFollowPick(missing[0], order, alternative);
      return;
    }
    this.openAdditionalChoice(ids[0], order, false, ids.length > 1 ? ids : null, alternative);
  }

  private assignAdjacentFollowLeader(unitId: number, order: number, alternative: boolean): boolean {
    const leaderId = this.adjacentFollowLeaderId(unitId, order);
    const leaderFedNo = leaderId === null ? undefined : this.sheetFedNo.get(leaderId);
    if (leaderId === null || leaderFedNo === undefined || !this.isLeaderFederation(unitId, leaderId)) {
      return false;
    }
    this.writeField(unitId, alternative ? 'altAdditionalOrder' : 'additionalOrder', leaderFedNo, false);
    return true;
  }

  private adjacentFollowLeaderId(unitId: number, order: number): number | null {
    const from = this.placements.get(unitId);
    const delta = this.followLeaderDelta(order);
    if (!from || !delta) {
      return null;
    }
    const x = from.x + delta.x;
    const y = from.y + delta.y;
    for (const [id, coord] of this.placements) {
      if (coord.x === x && coord.y === y) {
        return Number(id);
      }
    }
    return null;
  }

  private followLeaderDelta(order: number): Coordinate | null {
    if (!this.selectedArmySide) {
      return null;
    }
    return detachmentDelta(order, this.selectedArmySide);
  }

  private chooseFollowLeader(leaderId: number, kind: 'own' | 'enemy'): void {
    const pick = this.followPick;
    if (!pick) {
      return;
    }
    const leaderFedNo = this.sheetFedNo.get(leaderId);
    if (kind !== 'own' || !this.isLeaderFederation(pick.unitId, leaderId) || leaderFedNo === undefined) {
      this.statusMessage =
        leaderId === pick.unitId
          ? `Federation ${pick.unitId} cannot follow itself.`
          : 'Select one of your own federations to follow.';
      this.changeDetector.markForCheck();
      return;
    }
    this.writeField(pick.unitId, pick.alternative ? 'altAdditionalOrder' : 'additionalOrder', leaderFedNo);
    this.followPick = null;
    this.endFollowUndo();
    this.statusMessage = `Federation ${pick.unitId} has ${pick.order} - ${orderHelp(pick.order).name} ${leaderFedNo}.`;
    if (this.settingsWalk) {
      this.finishSettingsField(false);
      return;
    }
    this.changeDetector.markForCheck();
  }

  private orderChoiceDescription(code: number, unitId: number): string {
    const name = orderHelp(code).name;
    if (!this.isFollowOrder(code) || this.fieldValue(unitId, 'order') !== code) {
      return name;
    }
    const leader = this.fieldValue(unitId, 'additionalOrder');
    return leader === null ? name : `${name} ${leader}`;
  }

  private orderChoiceWarningFor(order: number, units: FederationUnit[]): string | null {
    const families = new Set(units.map((unit) => this.troopFamily(unit, this.selectedArmy?.name)));
    if (families.has('cavalry')) {
      const cavalry = orderChoiceWarning(order, 'cavalry');
      if (cavalry) {
        return cavalry;
      }
    }
    if (families.has('artillery')) {
      const artillery = orderChoiceWarning(order, 'artillery');
      if (artillery) {
        return artillery;
      }
    }
    const family = families.size === 1 ? ([...families][0] as TroopFamily) : null;
    return orderChoiceWarning(order, family);
  }

  protected previewChoice(value: number): void {
    this.choicePreview = value;
    this.changeDetector.markForCheck();
  }

  protected bannerInfoText(): string {
    if (this.parsedTurn && this.header) {
      return this.orderIntentLine();
    }
    return this.statusMessage;
  }

  protected showBannerInfo(): void {
    if (!this.bannerInfoText()) {
      return;
    }
    this.bannerInfoOpen = true;
    this.changeDetector.markForCheck();
  }

  protected hideBannerInfo(): void {
    this.bannerInfoOpen = false;
    this.changeDetector.markForCheck();
  }

  protected orderIntentLine(): string {
    const inspect = this.squareInspectLine();
    if (inspect) {
      return inspect;
    }
    if (this.statusMessage) {
      return this.statusMessage;
    }
    const unitId = this.highlightedFederationId;
    if (unitId === null) {
      return this.chipModeFullName();
    }
    const kind = this.highlightedFederationKind;
    const unit = this.federationUnit(unitId, kind);
    if (!unit) {
      return this.squareInspectLine() ?? this.chipModeFullName();
    }
    const row = kind === 'own' ? this.orderRowFor(unit.id) : this.enemyOrderRowFor(unit.id);
    const armyName = kind === 'own' ? this.selectedArmy?.name : this.enemyArmy?.name;
    if (!row) {
      return `Federation ${unit.id} ${unit.troopCode}: no order row.`;
    }
    const family = this.troopFamily(unit, armyName);
    const primary = orderIntentSentence({
      order: row.primary.order,
      additionalOrder: row.primary.additionalOrder,
      formation: row.primary.formation,
      destination1: row.primary.destination1,
      destination2: row.primary.destination2,
      troopFamily: family,
    });
    const alternative = alternativeOrderSentence(
      row.alternative.condition,
      row.alternative.order,
      row.alternative.additionalOrder,
      row.alternative.formation,
      row.alternative.destination1,
      row.alternative.destination2,
      family,
    );
    return alternative
      ? `Federation ${unit.id} ${unit.troopCode}: ${primary} ${alternative}`
      : `Federation ${unit.id} ${unit.troopCode}: ${primary}`;
  }

  private inspectEmptySquare(x: number, y: number): void {
    if (this.cellHasFederation(x, y)) {
      this.inspectedSquare = null;
      return;
    }
    this.inspectedSquare = { x, y };
    this.changeDetector.markForCheck();
  }

  private squareInspectLine(): string | null {
    const square = this.inspectedSquare;
    if (!square) {
      return null;
    }
    const cell = this.rows[square.y - 1]?.[square.x - 1];
    if (!cell) {
      return null;
    }
    const terrain = this.terrainInspectName(cell);
    const line = terrain
      ? `Coordinate: ${square.x}/${square.y}, Height: ${cell.height}, ${terrain}`
      : `Coordinate: ${square.x}/${square.y}, Height: ${cell.height}`;
    return `${line}. Right-click for settings`;
  }

  private terrainInspectName(cell: MapCell): string | null {
    switch (cell.token[0]) {
      case 'W':
        return 'woods';
      case 'b':
        return 'bushes';
      case '#':
        return 'village';
      case '*':
        return 'river';
      case '/':
        return 'pontoon';
      case '$':
        return 'fortress wall';
      default:
        return null;
    }
  }

  private choicePreviewHelp(): OrderHelpView | null {
    const entry = this.valueEntry;
    if (!entry || this.choicePreview === null || !this.choiceListOpen()) {
      return null;
    }
    if (entry.mode === 'order' || entry.mode === 'altOrder') {
      const help = orderHelp(this.choicePreview);
      const warning = this.orderChoiceWarningFor(
        this.choicePreview,
        (entry.unitIds?.length ? entry.unitIds : [entry.unitId])
          .map((id) => this.federationUnit(id, 'own'))
          .filter((unit): unit is FederationUnit => unit !== undefined),
      );
      return {
        heading: `Order ${this.choicePreview}: ${help.name}`,
        sections: [
          { title: 'What this order does', body: help.description },
          ...(warning ? [{ title: 'Hint', body: warning }] : []),
        ],
      };
    }
    if (entry.mode === 'additionalOrder' || entry.mode === 'altAdditionalOrder') {
      const order = entry.forOrder ?? 0;
      const warning = additionalChoiceWarning(order, this.choicePreview);
      return {
        heading: `Additional order ${this.choicePreview}`,
        sections: [
          { title: 'What this additional order does', body: additionalOrderHelp(order, this.choicePreview) },
          ...(warning ? [{ title: 'Hint', body: warning }] : []),
        ],
      };
    }
    return null;
  }

  private isFollowOrder(order: number | null): boolean {
    return detachmentFollowOrder(order);
  }

  private isLeaderFederation(unitId: number, leaderId: number): boolean {
    return leaderId !== unitId && this.placements.has(leaderId) && this.sheetFedNo.has(leaderId);
  }

  private isLeaderFedNo(unitId: number, fedNo: number): boolean {
    const leaderId = this.unitIdForOwnFedNo(fedNo);
    return leaderId !== null && leaderId !== unitId;
  }

  private unitIdForOwnFedNo(fedNo: number): number | null {
    for (const [unitId, number] of this.sheetFedNo) {
      if (number === fedNo && this.placements.has(unitId)) {
        return unitId;
      }
    }
    return null;
  }

  private choiceAllowed(unit: FederationUnit, mode: 'order' | 'formation', value: number): boolean {
    if (!this.fieldValueAllowed(mode, value)) {
      return false;
    }
    if (mode === 'order') {
      return value < 36 || value > 39 || unit.troopCode.trim().toLowerCase() === 'pi';
    }
    if (value === 0) {
      return true;
    }
    if (this.columnFormationOnly(unit)) {
      return value === 1;
    }
    const rule = this.rules.getBattalionRuleByShortName(this.selectedArmy?.name, unit.troopCode);
    const token = this.formationChoiceToken(value);
    return !rule || !token || rule.formations.includes(token);
  }

  private formationChoiceToken(value: number): 'Co' | 'Li' | 'Sk' | 'Sq' | null {
    if (value === 1) {
      return 'Co';
    }
    if (value === 2) {
      return 'Li';
    }
    if (value === 3) {
      return 'Sk';
    }
    if (value === 4) {
      return 'Sq';
    }
    return null;
  }

  private formationChoiceName(value: number): string {
    if (value === 0) {
      return 'Stays 0';
    }
    if (value === 1) {
      return 'Column';
    }
    if (value === 2) {
      return 'Line';
    }
    if (value === 3) {
      return 'Skirmish';
    }
    return 'Square';
  }

  private choiceRejectedMessage(unit: FederationUnit, mode: 'order' | 'formation', value: number): string {
    if (mode === 'order' && value >= 36 && value <= 39) {
      return `Federation ${unit.id} ${unit.troopCode} cannot use ${orderHelp(value).name}. That order is for pioneers.`;
    }
    if (mode === 'formation') {
      return `Federation ${unit.id} ${unit.troopCode} cannot use ${this.formationChoiceName(value)}.`;
    }
    return this.fieldInvalidMessage(mode);
  }

  private beginValueEdit(unitId: number, detail: number, mode: EditableChipMode | null = this.editableChipMode()): boolean {
    if (!mode) {
      return false;
    }
    if (detail > 1) {
      return true;
    }
    this.selectFederation(unitId, 'own');
    const current = this.fieldValue(unitId, mode);
    if ((mode === 'order' || mode === 'altOrder') && current !== null && this.isFollowOrder(current)) {
      this.startFollowPick(unitId, current, mode === 'altOrder', false);
      return true;
    }
    if (current === null) {
      if (this.valuePaint?.mode === mode) {
        const nextValue = this.valuePaint.increment ? this.valuePaint.value + 1 : this.valuePaint.value;
        if (!this.fieldValueAllowed(mode, nextValue)) {
          this.statusMessage = this.fieldInvalidMessage(mode);
          return true;
        }
        this.writeField(unitId, mode, nextValue);
        if (this.valuePaint.increment) {
          this.valuePaint = { mode, value: nextValue, increment: true };
        }
        this.statusMessage = `Saved ${this.fieldLabel(mode)} ${this.displayFieldValue(mode, nextValue)} on federation ${unitId}.`;
        return true;
      }
      this.openValueEntry(unitId, mode, '', true);
      return true;
    }
    this.valueAction = { unitId, mode, value: current };
    return true;
  }

  private openValueEntry(
    unitId: number,
    mode: EditableChipMode,
    draft: string,
    fresh: boolean,
    unitIds: number[] | null = null,
    paint = false,
  ): void {
    this.valueEntry = { unitId, mode, draft, error: '', hint: this.fieldHint(mode), fresh, unitIds, paint };
  }

  private editableChipMode(): EditableChipMode | null {
    return this.settingChipMode(this.chipDisplayMode);
  }

  private settingChipMode(mode: (typeof this.chipDisplayModes)[number]['value']): EditableChipMode | null {
    switch (mode) {
      case 'fedNo':
      case 'startAttack':
      case 'order':
      case 'additionalOrder':
      case 'formation':
      case 'altCondition':
      case 'altOrder':
      case 'altAdditionalOrder':
      case 'altFormation':
        return mode;
      default:
        return null;
    }
  }

  private fieldValue(unitId: number, mode: EditableChipMode): number | null {
    if (mode === 'fedNo') {
      return this.sheetFedNo.get(unitId) ?? null;
    }
    const orderRow = this.orderRowFor(unitId);
    if (!orderRow) {
      return null;
    }
    switch (mode) {
      case 'battalionGroup':
        return orderRow.battalionGroup;
      case 'startAttack':
        return orderRow.primary.startAttack;
      case 'order':
        return orderRow.primary.order;
      case 'additionalOrder':
        return orderRow.primary.additionalOrder;
      case 'formation':
        return orderRow.primary.formation;
      case 'altCondition':
        return orderRow.alternative.condition;
      case 'altOrder':
        return orderRow.alternative.order;
      case 'altAdditionalOrder':
        return orderRow.alternative.additionalOrder;
      case 'altFormation':
        return orderRow.alternative.formation;
    }
  }

  private writeField(unitId: number, mode: EditableChipMode, value: number | null, save = true): void {
    if (mode === 'fedNo') {
      this.writeFedNo(unitId, value, save);
      return;
    }
    this.beginUndo();
    this.markPlanEdited();
    const orderRow = this.ensureOrderRow(unitId);
    switch (mode) {
      case 'battalionGroup':
        orderRow.battalionGroup = value;
        break;
      case 'startAttack':
        orderRow.primary.startAttack = value;
        break;
      case 'order':
        orderRow.primary.order = value;
        break;
      case 'additionalOrder':
        orderRow.primary.additionalOrder = value;
        break;
      case 'formation':
        orderRow.primary.formation = value;
        break;
      case 'altCondition':
        orderRow.alternative.condition = value;
        break;
      case 'altOrder':
        orderRow.alternative.order = value;
        break;
      case 'altAdditionalOrder':
        orderRow.alternative.additionalOrder = value;
        break;
      case 'altFormation':
        orderRow.alternative.formation = value;
        break;
    }
    if (save) {
      this.autoSaveDraft();
    }
    this.endUndo();
  }

  private ensureOrderRow(unitId: number): FederationOrder {
    const existing = this.orderRowFor(unitId);
    if (existing) {
      return existing;
    }
    const blank = { x: null, y: null };
    const orderRow: FederationOrder = {
      federation: unitId,
      battalionGroup: null,
      start: { ...blank },
      primary: {
        startAttack: null,
        order: 0,
        additionalOrder: null,
        formation: 1,
        destination1: { ...blank },
        destination2: { ...blank },
      },
      alternative: {
        condition: null,
        order: null,
        additionalOrder: null,
        formation: null,
        destination1: { ...blank },
        destination2: { ...blank },
      },
    };
    this.federationOrders.set(unitId, orderRow);
    return orderRow;
  }

  private parseFieldInput(mode: EditableChipMode, raw: string): number | null {
    const text = raw.trim();
    if (mode === 'formation' || mode === 'altFormation') {
      for (const [code, name] of this.formationByCode) {
        if (name.toLowerCase() === text.toLowerCase()) {
          return code;
        }
      }
    }
    if (!/^\d+$/.test(text)) {
      return null;
    }
    return Number(text);
  }

  private fieldValueAllowed(mode: EditableChipMode, value: number, unitId: number | null = null): boolean {
    switch (mode) {
      case 'battalionGroup':
        return value >= 0 && value <= 110;
      case 'fedNo':
        return this.fedNoValueAllowed(value);
      case 'startAttack':
        return value >= 0 && value <= 25;
      case 'order':
      case 'altOrder':
        return this.orderCodes.has(value);
      case 'additionalOrder':
        return this.additionalOrderAllowed(unitId, 'order', value);
      case 'altAdditionalOrder':
        return this.additionalOrderAllowed(unitId, 'altOrder', value);
      case 'formation':
      case 'altFormation':
        return this.formationCodes.has(value);
      case 'altCondition':
        return this.conditionCodes.has(value);
    }
  }

  private paintDraftAllowed(mode: EditableChipMode, value: number | null): boolean {
    if (value === null) {
      return false;
    }
    if (mode === 'additionalOrder' || mode === 'altAdditionalOrder') {
      return this.additionalOrderCodes.has(value) || (value >= 1 && value <= 110);
    }
    return this.fieldValueAllowed(mode, value);
  }

  private additionalOrderAllowed(unitId: number | null, orderMode: 'order' | 'altOrder', value: number): boolean {
    if (unitId === null) {
      return this.additionalOrderCodes.has(value);
    }
    const order = this.fieldValue(unitId, orderMode);
    if (this.isFollowOrder(order)) {
      return this.isLeaderFedNo(unitId, value);
    }
    if (order === 13) {
      return value >= 1 && value <= 10;
    }
    const choices = additionalOrderChoices(order ?? 0);
    if (choices.length) {
      return choices.some((choice) => choice.value === value);
    }
    return value === 0 || this.additionalOrderCodes.has(value);
  }

  protected fieldLabel(mode: EditableChipMode): string {
    return this.chipDisplayModes.find((item) => item.value === mode)?.label ?? mode;
  }

  private fieldHint(mode: EditableChipMode): string {
    switch (mode) {
      case 'battalionGroup':
        return 'Battalion Group is fixed from setup and cannot be edited.';
      case 'fedNo':
        return `Enter a Fed No from 1 to ${Math.min(110, this.getPlacementLimit() ?? 110)}.`;
      case 'startAttack':
        return 'Enter a start-attack round from 0 to 25.';
      case 'order':
      case 'altOrder':
        return 'Enter an order code, such as 11, 21, or 41.';
      case 'additionalOrder':
      case 'altAdditionalOrder':
        return 'Enter an additional-order code, such as 0 or 1.';
      case 'formation':
      case 'altFormation':
        return 'Enter 0, 1 (Co), 2 (Li), 3 (Sk), or 4 (Sq).';
      case 'altCondition':
        return 'Enter a round from 1 to 25, or a condition code such as 30 or 41.';
    }
  }

  private fieldInvalidMessage(mode: EditableChipMode): string {
    switch (mode) {
      case 'battalionGroup':
        return 'Battalion Group is fixed from setup and cannot be edited.';
      case 'fedNo':
        return this.fedNoInvalidMessage();
      case 'startAttack':
        return 'Enter a whole number from 0 to 25.';
      case 'order':
      case 'altOrder':
        return 'That is not a valid order code.';
      case 'additionalOrder':
      case 'altAdditionalOrder':
        return 'That is not a valid additional-order code.';
      case 'formation':
      case 'altFormation':
        return 'Enter 0, 1, 2, 3, 4, or Co, Li, Sk, Sq.';
      case 'altCondition':
        return 'That is not a valid condition.';
    }
  }

  private displayFieldValue(mode: EditableChipMode, value: number): string {
    if (mode === 'formation' || mode === 'altFormation') {
      return this.displayFormation(value);
    }
    return String(value);
  }

  protected onStrategicPoint(x: number, y: number): boolean {
    return this.labeledStrategicPoints().some((point) => point.x === x && point.y === y);
  }

  protected strategicPointMark(x: number, y: number): string {
    const point = this.labeledStrategicPoints().find((item) => item.x === x && item.y === y);
    return point ? strategicPointLabel(point) : '';
  }

  protected sequencePoint(x: number, y: number): number | null {
    const id = this.highlightedFederationId;
    if (id === null) {
      return null;
    }
    const row = this.highlightedFederationKind === 'own' ? this.orderRowFor(id) : this.enemyOrderRowFor(id);
    const side = this.highlightedFederationKind === 'own' ? this.selectedArmySide : this.selectedArmySide === 'A' ? 'B' : 'A';
    if (!row || !side) {
      return null;
    }
    const targetSide = sequenceForOrder(row.primary.order, row.primary.additionalOrder, side);
    if (!targetSide) {
      return null;
    }
    const point = this.labeledStrategicPoints().find((item) => item.x === x && item.y === y && item.side === targetSide);
    if (!point) {
      return null;
    }
    const orderIndex = sequenceIndexes(row.primary.additionalOrder ?? 0).indexOf(point.index);
    return orderIndex >= 0 ? orderIndex + 1 : null;
  }

  protected detachmentMark(x: number, y: number): 'ok' | 'miss' | null {
    return this.cachedDetachmentMarks().get(`${x},${y}`) ?? null;
  }

  protected pioneerMark(x: number, y: number): 'ok' | 'bad' | null {
    const id = this.highlightedFederationId;
    if (id === null || this.highlightedFederationKind !== 'own' || !this.selectedArmySide) {
      return null;
    }
    const row = this.orderRowFor(id);
    const order = row?.primary.order ?? null;
    if (order !== 36 && order !== 37) {
      return null;
    }
    const dests = [row?.primary.destination1, row?.primary.destination2];
    if (!dests.some((dest) => dest?.x === x && dest?.y === y)) {
      return null;
    }
    const problem = pioneerWorkProblem(order, this.selectedArmySide, x, y, this.rows[y - 1]?.[x - 1], (nx, ny) => this.rows[ny - 1]?.[nx - 1]);
    return problem ? 'bad' : 'ok';
  }

  protected waitsToAttack(unitId: number, kind: 'own' | 'enemy'): boolean {
    if (this.chipDisplayMode !== 'startAttack') {
      return false;
    }
    const row = kind === 'own' ? this.orderRowFor(unitId) : this.enemyOrderRowFor(unitId);
    const start = row?.primary.startAttack ?? 0;
    return start > 1;
  }

  protected meleeIllegal(x: number, y: number): boolean {
    const hover = this.hoveredFed;
    if (!hover) {
      return false;
    }
    const from = hover.kind === 'own' ? this.displayedOwnCoordinate(hover.unit) : this.displayedEnemyCoordinate(hover.unit);
    if (!from || !orthogonalAdjacent(from.x, from.y, x, y)) {
      return false;
    }
    const otherKind = hover.kind === 'own' ? 'enemy' : 'own';
    const other = this.cellChips(x, y).find((chip) => chip.kind === otherKind)?.unit;
    if (!other) {
      return false;
    }
    return !!this.meleeReason(hover.unit, hover.kind, other, otherKind);
  }

  protected destOverlay(): Array<{ key: string; x1: number; y1: number; x2: number; y2: number; fire: boolean; blocked: boolean; alt: boolean }> {
    const metrics = this.rangeMetrics();
    const id = this.highlightedFederationId;
    if ((!this.showMovementPath && !this.moveOn) || !metrics || id === null) {
      return [];
    }
    const kind = this.highlightedFederationKind;
    const unit = this.federationUnit(id, kind);
    const row = kind === 'own' ? this.orderRowFor(id) : this.enemyOrderRowFor(id);
    const shown = unit ? (kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit)) : null;
    const start =
      unit && kind === 'own'
        ? (this.viewedCoordinate(unit, 'start', 'own') ?? shown)
        : shown;
    if (!row || !start) {
      return [];
    }
    const point = (x: number, y: number) => ({
      x: metrics.axis + (x - metrics.minX) * metrics.cellW + metrics.cellW / 2,
      y: metrics.axisY + (y - metrics.minY) * metrics.cellH + metrics.cellH / 2,
    });
    const lines: Array<{ key: string; x1: number; y1: number; x2: number; y2: number; fire: boolean; blocked: boolean; alt: boolean }> = [];
    const d1 = row.primary.destination1;
    const d2 = row.primary.destination2;
    const from = point(start.x, start.y);
    if (d1.x !== null && d1.y !== null) {
      const to = point(d1.x, d1.y);
      lines.push({ key: 'd1', x1: from.x, y1: from.y, x2: to.x, y2: to.y, fire: row.primary.order === 32 && (d2.x === null || d2.y === null), blocked: false, alt: false });
      if (d2.x !== null && d2.y !== null) {
        const shotFrom = row.primary.order === 32 ? point(d1.x, d1.y) : to;
        const shot = point(d2.x, d2.y);
        const fire = row.primary.order === 32;
        const origin = fire ? { x: d1.x, y: d1.y } : { x: d1.x, y: d1.y };
        lines.push({
          key: 'd2',
          x1: fire ? shotFrom.x : to.x,
          y1: fire ? shotFrom.y : to.y,
          x2: shot.x,
          y2: shot.y,
          fire,
          blocked: fire
            ? shotBlocked(
                origin.x,
                origin.y,
                d2.x,
                d2.y,
                this.sightCells(),
                this.sightFriends(kind),
                this.sightFriends(kind === 'own' ? 'enemy' : 'own'),
              )
            : false,
          alt: false,
        });
      }
    } else if (row.primary.order === 32 && d2.x !== null && d2.y !== null) {
      const shot = point(d2.x, d2.y);
      lines.push({
        key: 'd2',
        x1: from.x,
        y1: from.y,
        x2: shot.x,
        y2: shot.y,
        fire: true,
        blocked: shotBlocked(start.x, start.y, d2.x, d2.y, this.sightCells(), this.sightFriends(kind), this.sightFriends(kind === 'own' ? 'enemy' : 'own')),
        alt: false,
      });
    }
    const ad1 = row.alternative.destination1;
    const ad2 = row.alternative.destination2;
    const xy =
      (unit ? this.viewedCoordinate(unit, 'start', kind) : null) ??
      (row.start.x !== null && row.start.y !== null ? { x: row.start.x, y: row.start.y } : start);
    const altFrom =
      d2.x !== null && d2.y !== null
        ? { x: d2.x, y: d2.y }
        : d1.x !== null && d1.y !== null
          ? { x: d1.x, y: d1.y }
          : xy;
    const addAlt = (key: string, fromX: number, fromY: number, toX: number, toY: number) => {
      if (fromX === toX && fromY === toY) {
        return;
      }
      const fromPoint = point(fromX, fromY);
      const toPoint = point(toX, toY);
      lines.push({
        key,
        x1: fromPoint.x,
        y1: fromPoint.y,
        x2: toPoint.x,
        y2: toPoint.y,
        fire: false,
        blocked: false,
        alt: true,
      });
    };
    if (ad1.x !== null && ad1.y !== null) {
      addAlt('ad1', altFrom.x, altFrom.y, ad1.x, ad1.y);
      if (ad2.x !== null && ad2.y !== null) {
        addAlt('ad2', ad1.x, ad1.y, ad2.x, ad2.y);
      }
    } else if (ad2.x !== null && ad2.y !== null) {
      addAlt('ad2', altFrom.x, altFrom.y, ad2.x, ad2.y);
    }
    return lines;
  }

  private labeledStrategicPoints(): LabeledStrategicPoint[] {
    if (this.labeledPointCache) {
      return this.labeledPointCache;
    }
    const brief = this.parsedTurn?.battleBrief;
    const points = brief
      ? [...labelStrategicPoints('A', brief.deploymentAreaA.strategicPoints), ...labelStrategicPoints('B', brief.deploymentAreaB.strategicPoints)]
      : [];
    this.labeledPointCache = points;
    queueMicrotask(() => {
      this.labeledPointCache = null;
    });
    return points;
  }

  private cachedDetachmentMarks(): Map<string, 'ok' | 'miss'> {
    if (this.detachMarkCache) {
      return this.detachMarkCache;
    }
    const marks = this.detachmentMarks();
    this.detachMarkCache = marks;
    queueMicrotask(() => {
      this.detachMarkCache = null;
    });
    return marks;
  }

  private detachmentMarks(): Map<string, 'ok' | 'miss'> {
    const marks = new Map<string, 'ok' | 'miss'>();
    const id = this.highlightedFederationId;
    if (id === null || !this.selectedArmySide) {
      return marks;
    }
    const side = this.highlightedFederationKind === 'own' ? this.selectedArmySide : this.selectedArmySide === 'A' ? 'B' : 'A';
    const row = this.highlightedFederationKind === 'own' ? this.orderRowFor(id) : this.enemyOrderRowFor(id);
    const leaderId = row && this.isFollowOrder(row.primary.order) ? row.primary.additionalOrder : id;
    if (leaderId === null) {
      return marks;
    }
    const leaderCoord =
      this.highlightedFederationKind === 'own' ? this.placements.get(leaderId) : this.enemyPlacements().get(leaderId);
    if (!leaderCoord) {
      return marks;
    }
    const followers = (this.highlightedFederationKind === 'own' ? [...this.federationOrders.entries()] : [...(this.sidePlans[side]?.federationOrders.entries() ?? [])]);
    for (const [fedId, orderRow] of followers) {
      if (!this.isFollowOrder(orderRow.primary.order) || orderRow.primary.additionalOrder !== leaderId) {
        continue;
      }
      const want = orderRow.primary.order === null ? null : followSquare(leaderCoord, orderRow.primary.order, side);
      if (!want) {
        continue;
      }
      const actual = this.highlightedFederationKind === 'own' ? this.placements.get(fedId) : this.enemyPlacements().get(fedId);
      marks.set(`${want.x},${want.y}`, actual && actual.x === want.x && actual.y === want.y ? 'ok' : 'miss');
    }
    return marks;
  }

  private hoverMeleeNotes(unit: FederationUnit, kind: 'own' | 'enemy'): string[] {
    const from = kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit);
    if (!from) {
      return [];
    }
    const notes: string[] = [];
    const others = kind === 'own' ? (this.enemyArmy?.units ?? []) : (this.selectedArmy?.units ?? []);
    const otherKind = kind === 'own' ? 'enemy' : 'own';
    for (const other of others) {
      const coord = otherKind === 'own' ? this.displayedOwnCoordinate(other) : this.displayedEnemyCoordinate(other);
      if (!coord || !orthogonalAdjacent(from.x, from.y, coord.x, coord.y)) {
        continue;
      }
      const reason = this.meleeReason(unit, kind, other, otherKind);
      if (reason) {
        notes.push(`Cannot melee ${other.id}: ${reason}.`);
      }
    }
    return notes;
  }

  private meleeReason(
    unit: FederationUnit,
    kind: 'own' | 'enemy',
    other: FederationUnit,
    otherKind: 'own' | 'enemy',
  ): string | null {
    const from = kind === 'own' ? this.displayedOwnCoordinate(unit) : this.displayedEnemyCoordinate(unit);
    const to = otherKind === 'own' ? this.displayedOwnCoordinate(other) : this.displayedEnemyCoordinate(other);
    if (!from || !to) {
      return null;
    }
    return meleeBlockReason(
      this.marchFamily(unit, this.chipArmyName(kind)),
      this.marchFamily(other, this.chipArmyName(otherKind)),
      this.rows[from.y - 1]?.[from.x - 1]?.feature ?? 'open',
      this.rows[to.y - 1]?.[to.x - 1]?.feature ?? 'open',
    );
  }

  private enemyPlacements(): Map<number, Coordinate> {
    const map = new Map<number, Coordinate>();
    for (const unit of this.enemyArmy?.units ?? []) {
      const coord = this.displayedEnemyCoordinate(unit);
      if (coord) {
        map.set(unit.id, coord);
      }
    }
    return map;
  }

  private applySimSheet(setup: SimSheetSetup, fileName = 'the SIM sheet'): void {
    if (!this.header || !this.parsedTurn) {
      this.exportError = 'Load a turn before loading a SIM sheet.';
      return;
    }
    this.withUndoSuspended(() => {
      this.markPlanEdited();
      this.applySimSheetNow(setup, fileName);
    });
    if (this.selectedArmySide) {
      this.undoStacks[this.selectedArmySide] = [];
      this.redoStacks[this.selectedArmySide] = [];
    }
  }

  private applySimSheetNow(setup: SimSheetSetup, fileName = 'the SIM sheet'): void {
    if (!this.header) {
      return;
    }
    if (setup.army) {
      this.pickArmy(setup.army);
    }
    if (!this.selectedArmy || !this.selectedArmySide) {
      this.exportError = 'The SIM sheet army is not available for this turn.';
      return;
    }

    if (setup.generalFederation !== null) {
      this.header.generalFederation = setup.generalFederation;
    }
    if (setup.processDate) {
      this.header.processDate = setup.processDate;
    }

    const occupied = new Set<string>();
    const usedFedNos = new Set<number>();
    this.placements = new Map<number, Coordinate>();
    this.sheetFedNo = new Map<number, number>();
    let skipped = 0;
    const skipReasons: string[] = [];
    const orderBySheetNo = new Map(setup.federationOrders.map((orderRow) => [orderRow.federation, orderRow]));

    for (const placement of setup.placements) {
      const orderRow = orderBySheetNo.get(placement.id);
      const unitId = this.unitIdForSheetRow(placement.id, orderRow?.battalionGroup ?? null);
      const onMap =
        placement.x >= 1 && placement.x <= this.mapWidth && placement.y >= 1 && placement.y <= this.mapHeight;
      const key = this.coordKey(placement.x, placement.y);
      const fedNoFree = placement.id >= 1 && placement.id <= 110 && !usedFedNos.has(placement.id);
      if (unitId === null || !onMap || occupied.has(key) || !fedNoFree || this.placements.has(unitId)) {
        skipped += 1;
        if (skipReasons.length < 4) {
          skipReasons.push(this.simSkipReason(placement.id, unitId, onMap, occupied.has(key), fedNoFree));
        }
        continue;
      }
      this.placements.set(unitId, { x: placement.x, y: placement.y });
      this.sheetFedNo.set(unitId, placement.id);
      usedFedNos.add(placement.id);
      occupied.add(key);
    }

    this.federationOrders = new Map<number, FederationOrder>();
    setup.federationOrders.forEach((orderRow) => {
      const unitId = this.unitIdForSheetRow(orderRow.federation, orderRow.battalionGroup);
      if (unitId === null || !this.placements.has(unitId)) {
        return;
      }
      const stored = this.normalizeFederationOrder(orderRow);
      stored.federation = unitId;
      if (stored.battalionGroup === null) {
        stored.battalionGroup = unitId;
      }
      this.federationOrders.set(unitId, stored);
    });
    this.ensureSheetNumbersForPlaced();

    this.fortressEntrenchments = this.keptFortressEntrenchments(setup.fortressEntrenchments);
    this.awaitingEntrenchment = false;
    this.highlightedFederationId = null;
    this.rebuildOccupancyMaps();
    this.autoSaveDraft();
    const skippedText = skipped > 0 ? ` ${skipped} rows were skipped.` : '';
    const reasonText = skipReasons.length ? ` ${skipReasons.join(' ')}` : '';
    const armyLabel = this.header.army === 'Army B' ? 'Army B' : 'Army A';
    this.statusMessage = `Loaded ${this.placements.size} federations for ${armyLabel} from ${fileName}.${skippedText}${reasonText}`;
  }

  private simSkipReason(
    sheetNo: number,
    unitId: number | null,
    onMap: boolean,
    occupied: boolean,
    fedNoFree: boolean,
  ): string {
    if (unitId === null) {
      return `Fed ${sheetNo} has no matching federation.`;
    }
    if (!onMap) {
      return `Fed ${sheetNo} is off the map.`;
    }
    if (!fedNoFree) {
      return `Fed ${sheetNo} is reused.`;
    }
    if (occupied) {
      return `Fed ${sheetNo} uses a square that is already filled.`;
    }
    return `Fed ${sheetNo} maps to federation ${unitId}, which is already placed.`;
  }

  protected askClearAll(): void {
    this.clearAllPrompt = true;
  }

  protected confirmClearAll(): void {
    this.endFollowUndo();
    this.endSettingsUndo();
    this.beginUndo();
    this.markPlanEdited();
    this.clearAllPrompt = false;
    this.placements.clear();
    this.federationOrders.clear();
    this.sheetFedNo.clear();
    this.chipPositionOverride.clear();
    this.heldPosition.clear();
    this.highlightedFederationId = null;
    this.armedFederationId = null;
    this.lastPlacedFederationId = null;
    this.valueEntry = null;
    this.valueAction = null;
    this.valuePaint = null;
    this.chipModeMenu = null;
    this.coordinateClearMenu = null;
    this.followPick = null;
    this.mapPaint = null;
    this.settingsWalk = null;
    this.clearDeploySelection();
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    this.clearMapDeployAreaMark();
    this.rebuildOccupancyMaps();
    this.statusMessage = 'All federations moved back to tray and their orders were cleared.';
    this.autoSaveDraft();
    this.endUndo();
  }

  private returnToPool(unitId: number): void {
    if (!unitId || !this.placements.has(unitId)) {
      return;
    }
    this.beginUndo();
    this.markPlanEdited();
    const fedNo = this.sheetFedNo.get(unitId);
    this.releaseFederation(unitId);
    if (this.lastPlacedFederationId === unitId) {
      this.lastPlacedFederationId = null;
    }
    if (this.selectedMapFederations.includes(unitId)) {
      this.selectedMapFederations = this.selectedMapFederations.filter((id) => id !== unitId);
      if (!this.selectedMapFederations.length) {
        this.clearMapDeployAreaMark();
      }
    }
    this.rebuildOccupancyMaps();
    this.statusMessage = fedNo
      ? `Federation ${unitId} moved back to tray. Fed No ${fedNo} was cleared.`
      : `Federation ${unitId} moved back to tray.`;
    this.autoSaveDraft();
    this.endUndo();
  }

  private fedNoLabel(unitId: number, kind: 'own' | 'enemy' = 'own'): string {
    const fedNo =
      kind === 'own'
        ? this.sheetFedNo.get(unitId)
        : (() => {
            const side = this.enemySide();
            return side ? this.sidePlans[side]?.sheetFedNo.get(unitId) : undefined;
          })();
    return fedNo ? String(fedNo) : '';
  }

  private fedNoValueAllowed(value: number): boolean {
    const limit = Math.min(110, this.getPlacementLimit() ?? 110);
    return Number.isInteger(value) && value >= 1 && value <= limit;
  }

  private fedNoInvalidMessage(): string {
    const limit = Math.min(110, this.getPlacementLimit() ?? 110);
    return `Fed No must be a whole number from 1 to ${limit}.`;
  }

  private nextDeploymentFedNo(): number | null {
    const limit = Math.min(110, this.getPlacementLimit() ?? 110);
    if (limit < 1) {
      return null;
    }
    const used = new Set(this.sheetFedNo.values());
    const highest = Math.max(0, ...used);
    const next = highest + 1;
    if (next <= limit && !used.has(next)) {
      return next;
    }
    for (let candidate = 1; candidate <= limit; candidate += 1) {
      if (!used.has(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  private nextSheetFedNo(): number | null {
    const used = new Set(this.sheetFedNo.values());
    const limit = Math.min(110, this.getPlacementLimit() ?? 110);
    for (let fedNo = 1; fedNo <= limit; fedNo += 1) {
      if (!used.has(fedNo)) {
        return fedNo;
      }
    }
    return null;
  }

  private assignSheetFedNo(unitId: number): number | null {
    const existing = this.sheetFedNo.get(unitId);
    if (existing) {
      return existing;
    }
    const fedNo = this.nextDeploymentFedNo();
    if (fedNo === null) {
      return null;
    }
    this.sheetFedNo.set(unitId, fedNo);
    this.ensureOrderRow(unitId).battalionGroup = unitId;
    return fedNo;
  }

  private writeFedNo(unitId: number, value: number | null, save = true): void {
    this.beginUndo();
    this.markPlanEdited();
    const previous = this.sheetFedNo.get(unitId) ?? null;
    if (value === null) {
      this.sheetFedNo.delete(unitId);
    } else {
      this.sheetFedNo.set(unitId, value);
      this.ensureOrderRow(unitId).battalionGroup = unitId;
    }
    if (previous !== null && value !== null && previous !== value && !hasDuplicateFedNos([...this.placements.keys()], this.sheetFedNo)) {
      this.rewriteFedNoReferences(new Map([[previous, value]]));
    }
    if (save) {
      this.autoSaveDraft();
    }
    this.changeDetector.markForCheck();
    this.endUndo();
  }

  private rewriteFedNoReferences(fedNoMap: Map<number, number>): void {
    if (!fedNoMap.size) {
      return;
    }
    for (const orderRow of this.federationOrders.values()) {
      const primaryOrder = orderRow.primary.order ?? null;
      if (this.isFollowOrder(primaryOrder) && orderRow.primary.additionalOrder !== null) {
        orderRow.primary.additionalOrder = fedNoMap.get(orderRow.primary.additionalOrder) ?? orderRow.primary.additionalOrder;
      }
      const altOrder = orderRow.alternative.order ?? null;
      if (this.isFollowOrder(altOrder) && orderRow.alternative.additionalOrder !== null) {
        orderRow.alternative.additionalOrder = fedNoMap.get(orderRow.alternative.additionalOrder) ?? orderRow.alternative.additionalOrder;
      }
    }
    const generalFederation = this.header?.generalFederation;
    if (generalFederation !== null && generalFederation !== undefined && this.header) {
      this.header.generalFederation = fedNoMap.get(generalFederation) ?? generalFederation;
    }
  }

  private assignPlanSheetNumbers(plan: ArmyPlanState, side: ArmySide): void {
    const maxFederations =
      side === 'A'
        ? this.parsedTurn?.battleBrief.deploymentAreaA.maxFederations
        : this.parsedTurn?.battleBrief.deploymentAreaB.maxFederations;
    const limit = Math.min(110, maxFederations ?? 110);
    const placedIds = [...plan.placements.keys()].sort((left, right) => left - right);
    for (const unitId of placedIds) {
      if (plan.sheetFedNo.has(unitId)) {
        continue;
      }
      const used = new Set(plan.sheetFedNo.values());
      let fedNo: number | null = null;
      for (let candidate = 1; candidate <= limit; candidate += 1) {
        if (!used.has(candidate)) {
          fedNo = candidate;
          break;
        }
      }
      if (fedNo === null) {
        break;
      }
      plan.sheetFedNo.set(unitId, fedNo);
    }
  }

  private ensureSheetNumbersForPlaced(): void {
    const placedIds = [...this.placements.keys()].sort((left, right) => left - right);
    for (const unitId of placedIds) {
      if (!this.sheetFedNo.has(unitId)) {
        const fedNo = this.nextSheetFedNo();
        if (fedNo === null) {
          break;
        }
        this.sheetFedNo.set(unitId, fedNo);
      }
      const orderRow = this.ensureOrderRow(unitId);
      if (orderRow.battalionGroup === null) {
        orderRow.battalionGroup = unitId;
      }
    }
  }

  private releaseFederation(unitId: number): void {
    this.placements.delete(unitId);
    this.federationOrders.delete(unitId);
    this.sheetFedNo.delete(unitId);
    this.chipPositionOverride.delete(unitId);
    this.heldPosition.delete(unitId);
  }

  private unitIdForSheetRow(sheetNo: number, battalionGroup: number | null): number | null {
    const units = this.selectedArmy?.units ?? [];
    if (battalionGroup !== null && units.some((unit) => unit.id === battalionGroup)) {
      return battalionGroup;
    }
    if (units.some((unit) => unit.id === sheetNo)) {
      return sheetNo;
    }
    return null;
  }

  private sheetExportMaps(): { placements: Map<number, Coordinate>; orders: Map<number, FederationOrder> } {
    const placements = new Map<number, Coordinate>();
    const orders = new Map<number, FederationOrder>();
    this.placements.forEach((coord, unitId) => {
      const fedNo = this.sheetFedNo.get(unitId);
      if (!fedNo) {
        return;
      }
      placements.set(fedNo, coord);
      const orderRow = this.orderRowFor(unitId);
      if (!orderRow) {
        return;
      }
      orders.set(fedNo, { ...this.normalizeFederationOrder(orderRow), federation: fedNo });
    });
    return { placements, orders };
  }

  private placeFederation(unitId: number, x: number, y: number, quiet = false): boolean {
    const reject = (message: string): boolean => {
      this.warn(message);
      return false;
    };
    this.beginUndo();
    try {
      this.markPlanEdited();
      if (!this.selectedArmySide || !this.selectedArmy) {
        return false;
      }
      if (!unitId || !this.selectedArmy.units.some((unit) => unit.id === unitId)) {
        return false;
      }

      if (!this.inZone({ x, y }, this.setupZones[this.selectedArmySide])) {
        return reject('Drop rejected: outside setup area.');
      }

      const fortressMessage = this.fortressPlacementRejection(unitId, x, y);
      if (fortressMessage?.includes('fortress wall')) {
        return reject(fortressMessage);
      }

      const terrainMessage = this.terrainPlacementRejection(unitId, x, y);
      if (terrainMessage) {
        return reject(terrainMessage);
      }

      if (fortressMessage) {
        return reject(fortressMessage);
      }

      const source = this.placements.get(unitId) ?? null;
      const occupant = this.ownByCoord.get(this.coordKey(x, y));
      if (occupant && occupant.id === unitId) {
        return false;
      }

      const placementLimit = this.getPlacementLimit();
      if (!source && !occupant && placementLimit !== null && this.placements.size >= placementLimit) {
        return reject(`Drop rejected: deployment limit of ${placementLimit} reached.`);
      }

      let replacedId: number | null = null;
      if (occupant) {
        if (source) {
          this.placements.set(occupant.id, source);
          this.syncSetupCoordinate(occupant.id, source);
          if (!quiet) {
            this.statusMessage = `Swapped federation ${unitId} with ${occupant.id}.`;
          }
        } else {
          replacedId = occupant.id;
          this.releaseFederation(occupant.id);
        }
      }

      const fedNo = this.assignSheetFedNo(unitId);
      if (fedNo === null) {
        return reject('Drop rejected: no free federation number.');
      }
      if (!quiet && replacedId !== null) {
        this.statusMessage = `Replaced federation ${replacedId} with ${unitId} as Fed No ${fedNo}.`;
      } else if (!quiet && !occupant) {
        this.statusMessage = `Placed federation ${unitId} as Fed No ${fedNo} at ${x}/${y}.`;
      }

      this.placements.set(unitId, { x, y });
      this.syncSetupCoordinate(unitId, { x, y });
      this.chipPositionOverride.delete(unitId);
      this.lastPlacedFederationId = unitId;
      if (!quiet) {
        this.selectFederation(unitId, 'own');
        this.armNextUnplaced(unitId);
      }
      this.rebuildOccupancyMaps();
      this.autoSaveDraft();
      return true;
    } finally {
      this.endUndo();
    }
  }

  private selectMapFederationsInArea(
    start: { x: number; y: number },
    end: { x: number; y: number },
    additive = false,
  ): void {
    const units = this.selectedArmy?.units ?? [];
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    const picked = units
      .map((unit) => ({ unit, coord: this.displayedOwnCoordinate(unit) }))
      .filter((item): item is { unit: FederationUnit; coord: Coordinate } => !!item.coord)
      .filter((item) => item.coord.x >= minX && item.coord.x <= maxX && item.coord.y >= minY && item.coord.y <= maxY)
      .sort((left, right) => left.coord.y - right.coord.y || left.coord.x - right.coord.x || left.unit.id - right.unit.id)
      .map((item) => item.unit.id);
    this.selectedMapFederations = additive
      ? [...new Set([...this.selectedMapFederations, ...picked])]
      : picked;
    this.clearMapDeployAreaMark();
    this.closeUnitMenus();
    if (!picked.length) {
      this.clearAllFederationSelection();
      return;
    }
    this.selectFederation(picked[0], 'own');
    this.armedFederationId = picked[0];
    const label = this.coordinateLabel(this.activeMapMoveMode());
    this.statusMessage = `${picked.length} federations selected. Drag to move them.`;
  }

  private addMapFederationToSelection(unitId: number): void {
    const current = this.highlightedFederationKind === 'own' ? this.highlightedFederationId : null;
    const ids = this.selectedMapFederations.length
      ? [...this.selectedMapFederations]
      : current !== null
        ? [current]
        : [];
    if (ids.includes(unitId)) {
      this.selectedMapFederations = ids.filter((id) => id !== unitId);
    } else {
      this.selectedMapFederations = [...ids, unitId];
    }
    if (!this.selectedMapFederations.length) {
      this.clearMapFederationSelection();
      this.statusMessage = 'Selection cleared.';
      this.changeDetector.markForCheck();
      return;
    }
    this.mapSelectionStartId = this.selectedMapFederations[0];
    this.clearMapSelectMark();
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    this.statusMessage = `${this.selectedMapFederations.length} federations selected.`;
    this.changeDetector.markForCheck();
  }

  private selectOnlyMapFederation(unitId: number, coord: Coordinate): void {
    this.clearDeploySelection();
    this.selectedMapFederations = [unitId];
    this.mapSelectionStartId = unitId;
    this.mapSelectAnchor = { x: coord.x, y: coord.y };
    this.mapSelectPointer = { x: coord.x, y: coord.y };
    this.mapSelectHover = null;
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    this.statusMessage = '';
    this.changeDetector.markForCheck();
  }

  private beginMapFederationSelection(coord: Coordinate, unitId: number, shift: boolean): void {
    this.selectOnlyMapFederation(unitId, coord);
    this.mapSelectHover = shift ? { x: coord.x, y: coord.y } : null;
    this.statusMessage = 'Shift-click the other corner to select the federations in the box.';
    this.changeDetector.markForCheck();
  }

  private finishMapFederationSelection(end: Coordinate): void {
    const start = this.mapSelectAnchor;
    const startId = this.mapSelectionStartId;
    this.clearMapSelectMark();
    if (!start) {
      return;
    }
    this.clearDeploySelection();
    this.clearMapDeployAreaMark();
    this.selectMapFederationsInArea(start, end);
    if (startId !== null && this.selectedMapFederations.includes(startId)) {
      this.mapSelectionStartId = startId;
    } else {
      this.mapSelectionStartId = this.selectedMapFederations[0] ?? null;
    }
  }

  private activeMapMoveMode(): 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' {
    const mode = this.chipDisplayMode;
    if (mode === 'xy' || this.isDestinationMode(mode)) {
      return mode;
    }
    return 'xy';
  }

  private keepMapSelectionStart(ids: number[]): void {
    if (this.mapSelectionStartId !== null && ids.includes(this.mapSelectionStartId)) {
      return;
    }
    this.mapSelectionStartId = ids[0] ?? null;
  }

  private clearMapFederationSelection(): void {
    this.mapSelectionStartId = null;
    if (!this.selectedMapFederations.length) {
      return;
    }
    this.selectedMapFederations = [];
    this.clearMapDeployAreaMark();
    if (this.chipModeMenu?.group) {
      this.chipModeMenu = null;
    }
  }

  private cellHasFederation(x: number, y: number): boolean {
    this.ensureChipIndex();
    return (this.chipsByCell.get(this.coordKey(x, y)) ?? this.noChips).length > 0;
  }

  private hasMapFederationSelection(): boolean {
    if (this.selectedMapFederations.length || this.mapSelectAnchor) {
      return true;
    }
    return this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null;
  }

  private clearAllFederationSelection(): void {
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    this.highlightedFederationId = null;
    if (this.armedFederationId !== null && this.placements.has(this.armedFederationId)) {
      this.armedFederationId = null;
    }
    this.statusMessage = 'Selection cleared.';
    this.changeDetector.markForCheck();
  }

  private dropTrayGroup(x: number, y: number): void {
    const group = this.deployGroup;
    if (!group?.length) {
      return;
    }
    if (!this.inSelectedSetup(x, y)) {
      this.warn(`This is not allowed. ${this.setupAreaMessage()}`);
      return;
    }
    this.beginUndo();
    try {
      const remaining = [...group];
      let placed = 0;
      const zone = this.setupZones[this.selectedArmySide ?? 'A'];
      const cells: Array<{ x: number; y: number }> = [];
      for (let row = y; row <= zone.maxY; row += 1) {
        for (let col = row === y ? x : zone.minX; col <= zone.maxX; col += 1) {
          if (this.inSelectedSetup(col, row)) {
            cells.push({ x: col, y: row });
          }
        }
      }
      for (const cell of cells) {
        if (!remaining.length) {
          break;
        }
        const unitId = remaining[0];
        if (
          this.ownByCoord.has(this.coordKey(cell.x, cell.y)) ||
          this.fortressPlacementRejection(unitId, cell.x, cell.y) ||
          this.terrainPlacementRejection(unitId, cell.x, cell.y)
        ) {
          continue;
        }
        if (!this.placeFederation(unitId, cell.x, cell.y, true)) {
          break;
        }
        remaining.shift();
        placed += 1;
      }
      if (!remaining.length) {
        this.clearDeploySelection();
        this.armedFederationId = null;
        this.statusMessage = `Placed ${placed} federations.`;
      } else {
        this.deployGroup = remaining;
        this.selectFederation(remaining[0], 'own');
        this.armedFederationId = remaining[0];
        this.statusMessage = placed
          ? `${remaining.length} federations still selected. Click or drag onto the setup zone to place the next.`
          : `No empty squares from that drop. ${remaining.length} federations still selected.`;
      }
    } finally {
      this.endUndo();
    }
    this.changeDetector.markForCheck();
  }

  private returnSelectedToPool(): void {
    const ids = (
      this.selectedMapFederations.length
        ? this.selectedMapFederations
        : this.highlightedFederationKind === 'own' && this.highlightedFederationId !== null
          ? [this.highlightedFederationId]
          : []
    ).filter((id) => this.placements.has(id));
    if (!ids.length) {
      return;
    }
    this.beginUndo();
    this.markPlanEdited();
    for (const unitId of ids) {
      this.releaseFederation(unitId);
      if (this.lastPlacedFederationId === unitId) {
        this.lastPlacedFederationId = null;
      }
    }
    this.rebuildOccupancyMaps();
    this.clearAllFederationSelection();
    this.statusMessage =
      ids.length === 1
        ? `Federation ${ids[0]} moved back to tray.`
        : `${ids.length} federations moved back to tray.`;
    this.autoSaveDraft();
    this.endUndo();
    this.changeDetector.markForCheck();
  }

  private selectAllPlacedFederations(): void {
    const ids = (this.selectedArmy?.units ?? [])
      .filter((unit) => this.placements.has(unit.id))
      .map((unit) => unit.id);
    if (!ids.length) {
      this.statusMessage = 'No placed federations to select.';
      this.changeDetector.markForCheck();
      return;
    }
    this.clearDeploySelection();
    this.selectedMapFederations = ids;
    this.mapSelectionStartId = ids[0];
    this.selectFederation(ids[0], 'own');
    this.armedFederationId = ids[0];
    const unit = this.federationUnit(ids[0], 'own');
    const coord = unit ? this.displayedOwnCoordinate(unit) : null;
    this.mapSelectAnchor = coord ? { x: coord.x, y: coord.y } : null;
    this.statusMessage = `${ids.length} federations selected.`;
    this.changeDetector.markForCheck();
  }

  private placeMapFederationGroup(
    units: number[],
    start: { x: number; y: number },
    end: { x: number; y: number },
    mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
  ): void {
    this.beginUndo();
    try {
      this.placeMapFederationGroupNow(units, start, end, mode);
    } finally {
      this.endUndo();
    }
  }

  private placeMapFederationGroupNow(
    units: number[],
    start: { x: number; y: number },
    end: { x: number; y: number },
    mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
  ): void {
    this.markPlanEdited();
    let placed = 0;
    const remaining: number[] = [];
    if (mode === 'xy') {
      const assignment = this.mapPasteAssignment(units, start, end);
      placed = assignment.placed.length;
      remaining.push(...assignment.remaining);
      for (const move of assignment.placed) {
        this.placements.set(move.id, { x: move.x, y: move.y });
        this.syncSetupCoordinate(move.id, { x: move.x, y: move.y });
        this.chipPositionOverride.delete(move.id);
      }
      this.rebuildOccupancyMaps();
    } else {
      const cells = this.battlefieldCells(start, end);
      for (const unitId of units) {
        const cell = cells.shift();
        if (!cell) {
          remaining.push(unitId);
          continue;
        }
        this.writeCoordinate(unitId, mode, cell);
        placed += 1;
      }
    }
    if (!placed) {
      this.selectedMapFederations = remaining.length ? remaining : [...units];
      this.keepMapSelectionStart(this.selectedMapFederations);
      if (this.selectedMapFederations.length) {
        this.selectFederation(this.selectedMapFederations[0], 'own');
        this.armedFederationId = this.selectedMapFederations[0];
      }
      this.warn('No valid squares in that area.');
      return;
    }
    if (remaining.length) {
      this.selectedMapFederations = remaining;
      this.keepMapSelectionStart(remaining);
      this.selectFederation(remaining[0], 'own');
      this.armedFederationId = remaining[0];
      this.statusMessage = `${remaining.length} federations still selected.`;
      this.autoSaveDraft();
      return;
    }
    this.clearMapFederationSelection();
    this.highlightedFederationId = null;
    this.armedFederationId = null;
    this.autoSaveDraft();
    this.statusMessage = `Placed ${placed} federations.`;
    this.changeDetector.markForCheck();
  }

  private mapPasteAssignment(
    units: number[],
    start: { x: number; y: number },
    end: { x: number; y: number },
  ): { placed: Array<{ id: number; x: number; y: number }>; remaining: number[] } {
    const box = this.deploymentCells(start, end);
    for (let count = units.length; count >= 1; count -= 1) {
      const moving = units.slice(0, count);
      const remaining = units.slice(count);
      const leftoverKeys = new Set(
        remaining
          .map((id) => this.placements.get(id))
          .filter((coord): coord is Coordinate => !!coord)
          .map((coord) => this.coordKey(coord.x, coord.y)),
      );
      const used = new Set<string>();
      const placed: Array<{ id: number; x: number; y: number }> = [];
      let failed = false;
      for (const unitId of moving) {
        const cell = box.find((candidate) => {
          const key = this.coordKey(candidate.x, candidate.y);
          if (used.has(key) || leftoverKeys.has(key) || this.enemyHasCoord(candidate.x, candidate.y)) {
            return false;
          }
          const occupant = this.ownByCoord.get(key);
          if (occupant && !moving.includes(occupant.id)) {
            return false;
          }
          return !this.fortressPlacementRejection(unitId, candidate.x, candidate.y)
            && !this.terrainPlacementRejection(unitId, candidate.x, candidate.y);
        });
        if (!cell) {
          failed = true;
          break;
        }
        used.add(this.coordKey(cell.x, cell.y));
        placed.push({ id: unitId, x: cell.x, y: cell.y });
      }
      if (!failed) {
        return { placed, remaining };
      }
    }
    return { placed: [], remaining: [...units] };
  }

  private battlefieldCells(start: { x: number; y: number }, end: { x: number; y: number }): Array<{ x: number; y: number }> {
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (this.onMap(x, y)) {
          cells.push({ x, y });
        }
      }
    }
    return cells;
  }

  private shiftSelectDeployUnit(unitId: number): void {
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    if (!this.getUnplacedUnits().some((unit) => unit.id === unitId)) {
      return;
    }
    const startId = this.deployRangeAnchor ?? this.nextDeployUnitId();
    this.clearDeployAreaMark();
    if (startId === null || startId === unitId) {
      this.deployGroup = null;
      this.selectFederation(unitId, 'own');
      this.armedFederationId = unitId;
      this.deployRangeAnchor = unitId;
      return;
    }
    const ids = this.unplacedIdsBetween(startId, unitId);
    this.deployGroup = ids;
    this.selectFederation(ids[0], 'own');
    this.armedFederationId = ids[0];
    this.statusMessage = `${ids.length} federations selected. Click or drag onto the setup zone to place them.`;
  }

  private toggleDeployUnit(unitId: number): void {
    this.clearMapFederationSelection();
    this.clearMapSelectMark();
    if (!this.getUnplacedUnits().some((unit) => unit.id === unitId)) {
      return;
    }
    const current = this.deployGroup?.length
      ? [...this.deployGroup]
      : this.armedFederationId !== null && this.getUnplacedUnits().some((unit) => unit.id === this.armedFederationId)
        ? [this.armedFederationId]
        : [];
    const next = current.includes(unitId) ? current.filter((id) => id !== unitId) : [...current, unitId];
    if (!next.length) {
      this.clearDeploySelection();
      this.armedFederationId = null;
      this.highlightedFederationId = null;
      this.statusMessage = 'Selection cleared.';
      this.changeDetector.markForCheck();
      return;
    }
    this.deployGroup = next.length > 1 ? next : null;
    this.deployRangeAnchor = unitId;
    this.selectFederation(unitId, 'own');
    this.armedFederationId = unitId;
    this.statusMessage =
      next.length === 1
        ? `Federation ${unitId} selected.`
        : `${next.length} federations selected. Click or drag onto the setup zone to place them.`;
    this.changeDetector.markForCheck();
  }

  private unplacedIdsBetween(startId: number, endId: number): number[] {
    const low = Math.min(startId, endId);
    const high = Math.max(startId, endId);
    return this.getUnplacedUnits()
      .map((unit) => unit.id)
      .filter((id) => id >= low && id <= high)
      .sort((left, right) => left - right);
  }

  private onDeployAreaClick(event: MouseEvent, x: number, y: number): void {
    const group = this.deployGroup;
    if (!group?.length) {
      return;
    }
    if (!this.inSelectedSetup(x, y)) {
      this.warn(`This is not allowed. ${this.setupAreaMessage()}`);
      return;
    }
    const first = group[0];
    if (!this.placeFederation(first, x, y, true)) {
      return;
    }
    const remaining = group.filter((id) => id !== first && !this.placements.has(id));
    if (!remaining.length) {
      this.clearDeploySelection();
      this.armedFederationId = null;
      this.statusMessage = `Placed federation ${first}.`;
      this.changeDetector.markForCheck();
      return;
    }
    this.deployGroup = remaining;
    this.selectFederation(remaining[0], 'own');
    this.armedFederationId = remaining[0];
    this.statusMessage = `${remaining.length} federations still selected. Click or drag onto the setup zone to place the next.`;
    this.changeDetector.markForCheck();
  }

  protected isDeployAnchor(x: number, y: number): boolean {
    return this.deployAreaAnchor?.x === x && this.deployAreaAnchor?.y === y;
  }

  protected inDeployPreview(x: number, y: number): boolean {
    const anchor = this.deployAreaAnchor;
    const hover = this.deployAreaHover;
    if (!anchor || !hover || !this.inSelectedSetup(x, y)) {
      return false;
    }
    const minX = Math.min(anchor.x, hover.x);
    const maxX = Math.max(anchor.x, hover.x);
    const minY = Math.min(anchor.y, hover.y);
    const maxY = Math.max(anchor.y, hover.y);
    return x >= minX && x <= maxX && y >= minY && y <= maxY;
  }

  private deployBoxShadow(x: number, y: number): string {
    return this.areaBoxShadow(this.deployAreaAnchor, this.deployAreaHover ?? this.deployAreaAnchor, x, y);
  }

  private mapDeployBoxShadow(x: number, y: number): string {
    return this.areaBoxShadow(this.mapDeployAnchor, this.mapDeployHover ?? this.mapDeployAnchor, x, y);
  }

  private mapSelectBoxShadow(x: number, y: number): string {
    return this.areaBoxShadow(this.mapSelectAnchor, this.mapSelectHover, x, y);
  }

  private pasteBoxShadow(x: number, y: number): string {
    return this.areaBoxShadow(this.pasteBoxStart, this.pasteBoxHover ?? this.pasteBoxStart, x, y);
  }

  private selectedGroupBoxShadow(x: number, y: number): string {
    const bounds = this.selectedGroupBounds();
    if (!bounds || this.chipDragActive) {
      return '';
    }
    return this.boundsBoxShadow(bounds, x, y, '#fff');
  }

  private dragDestinationBoxShadow(x: number, y: number): string {
    const bounds = this.dragDestinationBounds();
    if (!bounds) {
      return '';
    }
    return this.boundsBoxShadow(bounds, x, y, '#ffe14a');
  }

  private boundsBoxShadow(
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    x: number,
    y: number,
    color: string,
  ): string {
    if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) {
      return '';
    }
    const shadows: string[] = [];
    if (y === bounds.minY) {
      shadows.push(`inset 0 3px 0 ${color}`);
    }
    if (y === bounds.maxY) {
      shadows.push(`inset 0 -3px 0 ${color}`);
    }
    if (x === bounds.minX) {
      shadows.push(`inset 3px 0 0 ${color}`);
    }
    if (x === bounds.maxX) {
      shadows.push(`inset -3px 0 0 ${color}`);
    }
    return shadows.join(', ');
  }

  private areaBoxShadow(
    anchor: { x: number; y: number } | null,
    end: { x: number; y: number } | null,
    x: number,
    y: number,
  ): string {
    if (!anchor || !end || x < 1 || y < 1) {
      return '';
    }
    const minX = Math.min(anchor.x, end.x);
    const maxX = Math.max(anchor.x, end.x);
    const minY = Math.min(anchor.y, end.y);
    const maxY = Math.max(anchor.y, end.y);
    if (x < minX || x > maxX || y < minY || y > maxY) {
      return '';
    }
    const shadows: string[] = [];
    if (y === minY) {
      shadows.push('inset 0 3px 0 #fff');
    }
    if (y === maxY) {
      shadows.push('inset 0 -3px 0 #fff');
    }
    if (x === minX) {
      shadows.push('inset 3px 0 0 #fff');
    }
    if (x === maxX) {
      shadows.push('inset -3px 0 0 #fff');
    }
    return shadows.join(', ');
  }

  protected onDeployPreviewMove(event: MouseEvent, x: number, y: number): void {
    if (!this.deployGroup?.length || !this.deployAreaAnchor) {
      return;
    }
    if (!this.inSelectedSetup(x, y)) {
      this.setDeployPreview(null, event.shiftKey);
      return;
    }
    this.setDeployPreview({ x, y }, event.shiftKey);
  }

  protected onMapSelectPreviewMove(event: MouseEvent, x: number, y: number): void {
    if (this.mapBandStart) {
      if (!this.onMap(x, y)) {
        return;
      }
      if (x !== this.mapBandStart.x || y !== this.mapBandStart.y) {
        this.mapBandMoved = true;
      }
      this.mapSelectAnchor = this.mapBandStart;
      this.setMapSelectPreview({ x, y }, true);
      return;
    }
    if (!this.mapSelectAnchor) {
      return;
    }
    if (!this.onMap(x, y)) {
      this.setMapSelectPreview(null, event.shiftKey);
      return;
    }
    this.setMapSelectPreview({ x, y }, event.shiftKey);
  }

  protected onMapDeployPreviewMove(event: MouseEvent, x: number, y: number): void {
    if (!this.selectedMapFederations.length || !this.mapDeployAnchor) {
      return;
    }
    const mode = this.activeMapMoveMode();
    const inside = mode === 'xy' ? this.inSelectedSetup(x, y) : this.onMap(x, y);
    if (!inside) {
      this.setMapDeployPreview(null, event.shiftKey);
      return;
    }
    this.setMapDeployPreview({ x, y }, event.shiftKey);
  }

  protected onDeployPreviewLeave(): void {
    if (!this.deployAreaHover && !this.deployPointer) {
      this.setMapDeployPreview(null, false);
      this.setMapSelectPreview(null, false);
      return;
    }
    this.setDeployPreview(null, false);
    this.setMapDeployPreview(null, false);
    this.setMapSelectPreview(null, false);
  }

  @HostListener('document:keydown', ['$event'])
  @HostListener('document:keyup', ['$event'])
  protected onDeployPreviewKey(event: KeyboardEvent): void {
    if (event.key === 'Escape' && event.type === 'keydown' && this.followPick) {
      this.cancelFollowPick();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.mapPaint) {
      this.stopMapPaint();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.zoomPicking) {
      this.clearZoomPick();
      this.statusMessage = 'Zoom cancelled.';
      this.changeDetector.markForCheck();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.keyboardSettingsOpen) {
      this.closeKeyboardSettings();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.optimizeFedNoOpen) {
      this.closeOptimizeFedNo();
      return;
    }
    if (event.key === 'F10' && event.type === 'keydown' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
        return;
      }
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      this.settingsMenuOpen = false;
      this.viewMenuOpen = false;
      this.optimizeFedNoOpen = false;
      this.keyboardSettingsOpen = !this.keyboardSettingsOpen;
      this.changeDetector.markForCheck();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.saveNotice) {
      this.closeSaveNotice();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.turnKindChoice) {
      this.cancelTurnKind();
      return;
    }
    if (event.key === 'Escape' && event.type === 'keydown' && this.parsedTurn && this.header) {
      if (this.viewMenuOpen) {
        this.viewMenuOpen = false;
        this.changeDetector.markForCheck();
        return;
      }
      if (this.settingsMenuOpen) {
        this.settingsMenuOpen = false;
        this.changeDetector.markForCheck();
        return;
      }
      if (this.hasMapFederationSelection() || this.deployGroup?.length) {
        this.clearAllFederationSelection();
        this.clearDeploySelection();
        return;
      }
      if (!this.settingsMenuBlocked()) {
        this.settingsMenuOpen = true;
        this.changeDetector.markForCheck();
        return;
      }
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === 's'
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!this.canExport() || this.exporting) {
        return;
      }
      event.preventDefault();
      void this.saveSimSheetAs();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === 's'
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!this.canExport() || this.exporting) {
        return;
      }
      event.preventDefault();
      void this.downloadSimSheet();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'z' &&
      !event.shiftKey
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.name === 'chipValueDraft') {
        return;
      }
      event.preventDefault();
      this.undoLastOrderChange();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'y' &&
      !event.shiftKey
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.name === 'chipValueDraft') {
        return;
      }
      event.preventDefault();
      this.redoLastOrderChange();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'c' &&
      !event.shiftKey
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      if (window.getSelection()?.toString()) {
        return;
      }
      const unitId = this.copySourceId();
      if (unitId === null) {
        return;
      }
      event.preventDefault();
      this.copySelectedOrders();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'v' &&
      !event.shiftKey
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!this.orderClipboard) {
        return;
      }
      event.preventDefault();
      this.pasteCopiedOrders();
      return;
    }
    if (
      event.type === 'keydown' &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'a' &&
      !event.shiftKey
    ) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      event.preventDefault();
      this.selectAllPlacedFederations();
      return;
    }
    if (event.type === 'keydown' && (event.key === 'Delete' || event.key === 'Backspace')) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!this.selectedMapFederations.some((id) => this.placements.has(id))) {
        return;
      }
      event.preventDefault();
      this.returnSelectedToPool();
      return;
    }
    if (this.applyScreenKey(event)) {
      return;
    }
    if (this.applyToggleKey(event)) {
      return;
    }
    if (event.key !== 'Shift') {
      return;
    }
    const held = event.type === 'keydown';
    if (this.shiftHeld !== held) {
      this.shiftHeld = held;
      this.changeDetector.markForCheck();
    }
    if (this.deployAreaAnchor && this.deployGroup?.length) {
      this.setDeployPreview(this.deployPointer, event.type === 'keydown');
    }
    if (this.mapDeployAnchor && this.selectedMapFederations.length) {
      this.setMapDeployPreview(this.mapDeployPointer, event.type === 'keydown');
    }
    if (this.mapSelectAnchor && !this.mapBandStart) {
      this.setMapSelectPreview(this.mapSelectPointer, event.type === 'keydown');
    }
  }

  private applyScreenKey(event: KeyboardEvent): boolean {
    if (event.type !== 'keydown' || event.ctrlKey || event.metaKey || event.altKey) {
      return false;
    }
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
      return false;
    }
    const key = event.key;
    const letter = key.length === 1 ? key.toLowerCase() : '';
    const screenKey = letter === 'a' || letter === 'b' || key === 'F1' || key === 'F2' || key === 'F3' || key === 'F4' || key === 'F5';
    if (!screenKey) {
      return false;
    }
    if (event.repeat) {
      event.preventDefault();
      return true;
    }
    if (letter === 'a' || letter === 'b') {
      if (!this.header) {
        return false;
      }
      this.onArmySelected(letter === 'a' ? 'Army A' : 'Army B');
    } else if (key === 'F1') {
      this.toggleHelp();
    } else if (key === 'F2') {
      this.chooseSheetView('header');
    } else if (key === 'F3') {
      this.chooseSheetView('deploy');
    } else if (key === 'F4') {
      this.chooseSheetView('plan');
    } else if (this.hasReplay()) {
      void this.openReplay();
    }
    event.preventDefault();
    this.changeDetector.markForCheck();
    return true;
  }

  private applyToggleKey(event: KeyboardEvent): boolean {
    const key = event.key.toLowerCase();
    if (key !== 'h' && key !== 'c' && key !== 'r' && key !== 'm' && key !== 'e' && key !== 'n' && key !== 'z') {
      return false;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return false;
    }
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
      return false;
    }
    if (event.type !== 'keydown') {
      return true;
    }
    if (event.repeat) {
      event.preventDefault();
      return true;
    }
    if (key === 'h') {
      this.toggleFedsHidden();
    } else if (key === 'c') {
      this.toggleCmd();
    } else if (key === 'r') {
      this.toggleRange();
    } else if (key === 'm') {
      this.toggleMove();
    } else if (key === 'z') {
      this.toggleMapZoom();
    } else if (key === 'n') {
      this.toggleHeightNumbers();
    } else {
      this.toggleErrors();
    }
    event.preventDefault();
    this.changeDetector.markForCheck();
    return true;
  }

  private setDeployPreview(pointer: { x: number; y: number } | null, shift: boolean): void {
    const hover = shift && pointer ? pointer : null;
    if (this.sameCell(this.deployPointer, pointer) && this.sameCell(this.deployAreaHover, hover)) {
      return;
    }
    this.deployPointer = pointer;
    this.deployAreaHover = hover;
    this.changeDetector.markForCheck();
  }

  private setMapSelectPreview(pointer: { x: number; y: number } | null, shift: boolean): void {
    const hover = shift && pointer ? pointer : null;
    if (this.sameCell(this.mapSelectPointer, pointer) && this.sameCell(this.mapSelectHover, hover)) {
      return;
    }
    this.mapSelectPointer = pointer;
    this.mapSelectHover = hover;
    this.changeDetector.markForCheck();
  }

  private setMapDeployPreview(pointer: { x: number; y: number } | null, shift: boolean): void {
    const hover = shift && pointer ? pointer : null;
    if (this.sameCell(this.mapDeployPointer, pointer) && this.sameCell(this.mapDeployHover, hover)) {
      return;
    }
    this.mapDeployPointer = pointer;
    this.mapDeployHover = hover;
    this.changeDetector.markForCheck();
  }

  private sameCell(left: { x: number; y: number } | null, right: { x: number; y: number } | null): boolean {
    return left?.x === right?.x && left?.y === right?.y;
  }

  private clearDeployAreaMark(): void {
    this.deployAreaAnchor = null;
    this.deployAreaHover = null;
    this.deployPointer = null;
  }

  private clearMapDeployAreaMark(): void {
    this.mapDeployAnchor = null;
    this.mapDeployHover = null;
    this.mapDeployPointer = null;
  }

  private clearMapSelectMark(): void {
    this.mapSelectAnchor = null;
    this.mapSelectHover = null;
    this.mapSelectPointer = null;
    if (!this.selectedMapFederations.length) {
      this.mapSelectionStartId = null;
    }
  }

  private hasPasteSelection(): boolean {
    return !!(this.deployGroup?.length || this.selectedMapFederations.length);
  }

  private beginPasteBox(event: MouseEvent, x: number, y: number): boolean {
    if (
      !event.shiftKey ||
      !this.hasPasteSelection() ||
      this.zoomPicking ||
      this.mapPaint ||
      this.followPick ||
      this.awaitingEntrenchment
    ) {
      return false;
    }
    event.preventDefault();
    this.pasteBoxStart = { x, y };
    this.pasteBoxHover = { x, y };
    this.pasteBoxMoved = false;
    this.changeDetector.markForCheck();
    return true;
  }

  private onPasteBoxMove(x: number, y: number): void {
    if (!this.pasteBoxStart || !this.onMap(x, y)) {
      return;
    }
    if (x !== this.pasteBoxStart.x || y !== this.pasteBoxStart.y) {
      this.pasteBoxMoved = true;
    }
    if (this.sameCell(this.pasteBoxHover, { x, y })) {
      return;
    }
    this.pasteBoxHover = { x, y };
    this.changeDetector.markForCheck();
  }

  private clearPasteBox(): void {
    this.pasteBoxStart = null;
    this.pasteBoxHover = null;
    this.pasteBoxMoved = false;
  }

  private pasteSelectionIntoBox(start: { x: number; y: number }, end: { x: number; y: number }): void {
    if (this.deployGroup?.length) {
      this.placeDeployGroup(start, end);
      return;
    }
    if (!this.selectedMapFederations.length) {
      return;
    }
    this.placeMapFederationGroup(this.selectedMapFederations, start, end, this.activeMapMoveMode());
  }

  private placeDeployGroup(start: { x: number; y: number }, end: { x: number; y: number }): void {
    const group = this.deployGroup;
    if (!group?.length) {
      return;
    }
    this.beginUndo();
    try {
      this.placeDeployGroupNow(start, end);
    } finally {
      this.endUndo();
    }
  }

  private placeDeployGroupNow(start: { x: number; y: number }, end: { x: number; y: number }): void {
    const group = this.deployGroup;
    if (!group?.length) {
      return;
    }
    let placed = 0;
    for (const cell of this.deploymentCells(start, end)) {
      if (!group.length) {
        break;
      }
      if (
        this.ownByCoord.has(this.coordKey(cell.x, cell.y)) ||
        this.enemyHasCoord(cell.x, cell.y) ||
        this.fortressPlacementRejection(group[0], cell.x, cell.y) ||
        this.terrainPlacementRejection(group[0], cell.x, cell.y)
      ) {
        continue;
      }
      const unitId = group[0];
      if (!this.placeFederation(unitId, cell.x, cell.y, true)) {
        const reason = this.statusMessage || 'Could not place the next federation.';
        this.selectFederation(group[0], 'own');
        this.armedFederationId = group[0];
        this.statusMessage = `${reason} ${group.length} federations still selected.`;
        return;
      }
      group.shift();
      placed += 1;
    }
    if (!group.length) {
      this.clearDeploySelection();
      this.armedFederationId = null;
      this.statusMessage = `Placed ${placed} federations.`;
      return;
    }
    this.selectFederation(group[0], 'own');
    this.armedFederationId = group[0];
    this.statusMessage = placed
      ? `${group.length} federations still selected.`
      : `No empty squares in that area. ${group.length} federations still selected.`;
  }

  private deploymentCells(
    start: { x: number; y: number },
    end: { x: number; y: number },
  ): Array<{ x: number; y: number }> {
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (this.inSelectedSetup(x, y)) {
          cells.push({ x, y });
        }
      }
    }
    return cells;
  }

  private coordinateOfChip(unitId: number, kind: 'own' | 'enemy'): { x: number; y: number } | null {
    if (kind === 'own') {
      return this.placements.get(unitId) ?? null;
    }
    const enemy = this.enemyArmy?.units.find((unit) => unit.id === unitId);
    return enemy ? this.displayedEnemyCoordinate(enemy) : null;
  }

  private clearDeploySelection(): void {
    this.deployRangeAnchor = null;
    this.deployGroup = null;
    this.clearDeployAreaMark();
  }

  private isDestinationMode(
    mode: (typeof this.chipDisplayModes)[number]['value'],
  ): mode is 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' {
    return mode === 'destination1' || mode === 'destination2' || mode === 'altDestination1' || mode === 'altDestination2';
  }

  private placeDestination(mode: 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2', x: number, y: number): void {
    const unitId = this.highlightedFederationId;
    const label = this.coordinateLabel(mode);
    if (
      unitId === null ||
      this.highlightedFederationKind !== 'own' ||
      !this.setDestination(unitId, mode, x, y)
    ) {
      if (unitId === null || this.highlightedFederationKind !== 'own') {
        this.statusMessage = `Select a federation, then click the battlefield to set ${label}.`;
      }
      return;
    }
    const next = this.nextBattlefieldFederation(unitId);
    if (next) {
      this.selectFederation(next.id, 'own');
      this.statusMessage = `Set ${label} for federation ${unitId} to ${x}/${y}. Federation ${next.id} is next.`;
    } else {
      this.highlightedFederationId = null;
      this.statusMessage = `Set ${label} for federation ${unitId} to ${x}/${y}.`;
    }
  }

  private setDestination(
    unitId: number,
    mode: 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
    x: number,
    y: number,
  ): boolean {
    if (!this.selectedArmy?.units.some((unit) => unit.id === unitId)) {
      return false;
    }
    if (!this.onMap(x, y)) {
      this.warn('Coordinate must be on the battlefield.');
      return false;
    }
    this.markPlanEdited();
    const orderRow = this.ensureOrderRow(unitId);
    if (mode === 'destination1') {
      orderRow.primary.destination1 = { x, y };
    } else if (mode === 'destination2') {
      orderRow.primary.destination2 = { x, y };
    } else if (mode === 'altDestination1') {
      orderRow.alternative.destination1 = { x, y };
    } else {
      orderRow.alternative.destination2 = { x, y };
    }
    this.chipPositionOverride.delete(unitId);
    this.layoutRevision += 1;
    this.autoSaveDraft();
    return true;
  }

  private nextBattlefieldFederation(afterId: number): FederationUnit | undefined {
    return this.selectedArmy?.units
      .filter((unit) => unit.id > afterId && this.onBattlefieldInXy(unit.id))
      .sort((left, right) => left.id - right.id)[0];
  }

  private onBattlefieldInXy(unitId: number): boolean {
    const start = this.orderRowFor(unitId)?.start;
    if (start && this.onMap(start.x, start.y)) {
      return true;
    }
    const placed = this.placements.get(unitId);
    return !!placed && this.onMap(placed.x, placed.y);
  }

  private onMap(x: number | null, y: number | null): boolean {
    return x !== null && y !== null && x >= 1 && x <= this.mapWidth && y >= 1 && y <= this.mapHeight;
  }

  private armNextUnplaced(placedId: number): void {
    const unplaced = this.getUnplacedUnits().filter((unit) => unit.id !== placedId);
    if (!unplaced.length) {
      this.armedFederationId = null;
      return;
    }
    const next = unplaced.find((unit) => unit.id > placedId) ?? unplaced[0];
    this.armedFederationId = next?.id ?? null;
  }

  private zoomWindow(): SetupZone | null {
    if (!this.isMapZoomed()) {
      return null;
    }
    return this.zoomWindowRect;
  }

  private zoomBoxShadow(x: number, y: number): string {
    return this.areaBoxShadow(this.zoomAnchor, this.zoomHover ?? this.zoomAnchor, x, y);
  }

  protected getPlacementLimit(): number | null {
    if (!this.parsedTurn || !this.selectedArmySide) {
      return null;
    }
    return this.selectedArmySide === 'A'
      ? this.parsedTurn.battleBrief.deploymentAreaA.maxFederations
      : this.parsedTurn.battleBrief.deploymentAreaB.maxFederations;
  }

  private rebuildOccupancyMaps(): void {
    this.layoutRevision += 1;
    this.ownByCoord = new Map<string, FederationUnit>();
    this.enemyByCoord = new Map<string, FederationUnit>();

    if (this.selectedArmy) {
      this.selectedArmy.units.forEach((unit) => {
        const coord = this.placements.get(unit.id);
        if (coord) {
          this.ownByCoord.set(this.coordKey(coord.x, coord.y), unit);
        }
      });
    }

    if (this.enemyArmy) {
      this.enemyArmy.units.forEach((unit) => {
        const coord = this.enemyStartCoordinate(unit) ?? unit.start;
        if (coord) {
          this.enemyByCoord.set(this.coordKey(coord.x, coord.y), unit);
        }
      });
    }
  }

  private emptyPlanState(): ArmyPlanState {
    return {
      placements: new Map<number, Coordinate>(),
      federationOrders: new Map<number, FederationOrder>(),
      sheetFedNo: new Map<number, number>(),
      fortressEntrenchments: this.emptyFortressEntrenchments(),
    };
  }

  private captureLivePlan(side: ArmySide): void {
    const placements = new Map<number, Coordinate>();
    this.placements.forEach((coord, id) => {
      placements.set(id, { x: coord.x, y: coord.y });
    });
    const federationOrders = new Map<number, FederationOrder>();
    this.federationOrders.forEach((row, id) => {
      federationOrders.set(id, this.normalizeFederationOrder(row));
    });
    const sheetFedNo = new Map<number, number>();
    this.sheetFedNo.forEach((fedNo, id) => {
      sheetFedNo.set(id, fedNo);
    });
    this.sidePlans[side] = {
      placements,
      federationOrders,
      sheetFedNo,
      fortressEntrenchments: this.keptFortressEntrenchments(),
    };
    this.sidePlanSource[side] = 'session';
  }

  private applyPlanToLive(side: ArmySide, army: ArmyData, plan: ArmyPlanState): void {
    const zone = this.setupZones[side];
    this.placements = new Map<number, Coordinate>();
    this.federationOrders = new Map<number, FederationOrder>();
    this.sheetFedNo = new Map<number, number>();
    this.fortressEntrenchments = this.emptyFortressEntrenchments();
    this.awaitingEntrenchment = false;
    const units = new Set(army.units.map((unit) => unit.id));
    plan.placements.forEach((coord, unitId) => {
      if (units.has(unitId) && this.inZone(coord, zone)) {
        this.placements.set(unitId, { x: coord.x, y: coord.y });
      }
    });
    plan.federationOrders.forEach((orderRow, unitId) => {
      if (!units.has(unitId)) {
        return;
      }
      this.federationOrders.set(unitId, this.normalizeFederationOrder(orderRow));
    });
    plan.sheetFedNo.forEach((fedNo, unitId) => {
      if (this.placements.has(unitId) && fedNo >= 1 && fedNo <= 110) {
        this.sheetFedNo.set(unitId, fedNo);
      }
    });
    this.fortressEntrenchments = this.keptFortressEntrenchments(plan.fortressEntrenchments);
  }

  private seedPlanFromTurn(side: ArmySide, army: ArmyData): ArmyPlanState {
    const plan = this.emptyPlanState();
    const zone = this.setupZones[side];
    army.units.forEach((unit) => {
      if (unit.start && this.inZone(unit.start, zone) && !this.enemyHasCoord(unit.start.x, unit.start.y)) {
        plan.placements.set(unit.id, { x: unit.start.x, y: unit.start.y });
      }
    });
    return plan;
  }

  private planFromDraft(side: ArmySide, army: ArmyData): ArmyPlanState | null {
    if (!this.header) {
      return null;
    }
    const gameId = this.header.gameId ?? 'unknown';
    const sim = this.header.simulationNumber ?? 0;
    const draft = this.draft.load(gameId, sim, side);
    if (!draft) {
      return null;
    }
    const zone = this.setupZones[side];
    const plan = this.emptyPlanState();
    const units = new Set(army.units.map((unit) => unit.id));
    Object.entries(draft.placements ?? {}).forEach(([unitIdText, coord]) => {
      const unitId = Number(unitIdText);
      if (!units.has(unitId) || !coord || !this.inZone(coord, zone)) {
        return;
      }
      plan.placements.set(unitId, { x: coord.x, y: coord.y });
    });
    Object.values(draft.federationOrders ?? {}).forEach((orderRow) => {
      if (!orderRow || !units.has(orderRow.federation)) {
        return;
      }
      plan.federationOrders.set(orderRow.federation, this.normalizeFederationOrder(orderRow));
    });
    Object.entries(draft.sheetFedNos ?? {}).forEach(([unitIdText, fedNo]) => {
      const unitId = Number(unitIdText);
      const number = Number(fedNo);
      if (plan.placements.has(unitId) && number >= 1 && number <= 110) {
        plan.sheetFedNo.set(unitId, number);
      }
    });
    if (draft.fortressEntrenchments?.length) {
      plan.fortressEntrenchments = this.keptFortressEntrenchments(draft.fortressEntrenchments);
    }
    return plan;
  }

  private autoSaveDraft(): void {
    if (!this.header || !this.selectedArmySide) {
      return;
    }
    this.captureLivePlan(this.selectedArmySide);
    if (this.replayFilledSides.has(this.selectedArmySide)) {
      return;
    }
    const gameId = this.header.gameId ?? 'unknown';
    const sim = this.header.simulationNumber ?? 0;
    const placementsRecord: Record<number, Coordinate> = {};
    this.placements.forEach((coord, id) => {
      placementsRecord[id] = coord;
    });
    const sheetFedNos: Record<number, number> = {};
    this.sheetFedNo.forEach((fedNo, unitId) => {
      sheetFedNos[unitId] = fedNo;
    });
    this.draft.save(gameId, sim, this.selectedArmySide, {
      header: this.header,
      placements: placementsRecord,
      fortressEntrenchments: this.keptFortressEntrenchments(),
      federationOrders: this.federationOrdersRecord(),
      sheetFedNos,
    });
  }

  private tryRestoreDraft(): void {
    this.withUndoSuspended(() => this.tryRestoreDraftNow());
    if (this.selectedArmySide) {
      this.undoStacks[this.selectedArmySide] = [];
      this.redoStacks[this.selectedArmySide] = [];
    }
  }

  private tryRestoreDraftNow(): void {
    if (!this.header || !this.selectedArmy || !this.selectedArmySide) {
      return;
    }
    const gameId = this.header.gameId ?? 'unknown';
    const sim = this.header.simulationNumber ?? 0;
    const draft = this.draft.load(gameId, sim, this.selectedArmySide);
    if (!draft) {
      return;
    }

    this.header.generalFederation = draft.header.generalFederation;
    this.header.processDate = draft.header.processDate;
    const zone = this.setupZones[this.selectedArmySide];

    if (draft.fortressEntrenchments?.length) {
      this.fortressEntrenchments = this.keptFortressEntrenchments(draft.fortressEntrenchments);
    }

    this.placements.clear();
    this.sheetFedNo = new Map<number, number>();
    this.selectedArmy.units.forEach((unit) => {
      const coord = draft.placements[unit.id];
      if (coord && this.inZone(coord, zone)) {
        this.placements.set(unit.id, { x: coord.x, y: coord.y });
      }
    });
    this.federationOrders.clear();
    if (draft.federationOrders) {
      Object.values(draft.federationOrders).forEach((orderRow) => {
        if (!orderRow || !this.selectedArmy?.units.some((unit) => unit.id === orderRow.federation)) {
          return;
        }
        this.federationOrders.set(orderRow.federation, this.normalizeFederationOrder(orderRow));
      });
    }
    if (draft.sheetFedNos) {
      Object.entries(draft.sheetFedNos).forEach(([unitId, fedNo]) => {
        const id = Number(unitId);
        const number = Number(fedNo);
        if (this.placements.has(id) && number >= 1 && number <= 110) {
          this.sheetFedNo.set(id, number);
        }
      });
    }
    this.ensureSheetNumbersForPlaced();
  }

  private buildRows(cells: MapCell[]): MapCell[][] {
    const rows: MapCell[][] = [];
    for (let y = 1; y <= this.mapHeight; y += 1) {
      const row = cells.filter((cell) => cell.y === y).sort((a, b) => a.x - b.x);
      rows.push(row);
    }
    return rows;
  }

  private inZone(coord: Coordinate, zone: SetupZone): boolean {
    return coord.x >= zone.minX && coord.x <= zone.maxX && coord.y >= zone.minY && coord.y <= zone.maxY;
  }

  private enemyHasCoord(x: number, y: number): boolean {
    return this.enemyByCoord.has(this.coordKey(x, y));
  }

  private coordKey(x: number, y: number): string {
    return `${x},${y}`;
  }

  private normalizeArmySelection(army: BattleHeader['army'] | string | null): BattleHeader['army'] {
    if (!army) {
      return null;
    }
    const value = String(army).trim();
    if (/\bArmy B\b/.test(value)) {
      return 'Army B';
    }
    if (/\bArmy A\b/.test(value)) {
      return 'Army A';
    }
    return null;
  }

  private specialBorderShadow(cell: MapCell): string {
    if (!cell.token.startsWith('$')) {
      return '';
    }

    const shadows: string[] = [];
    if (!this.isSpecialCoordinate(cell.x - 1, cell.y)) {
      shadows.push('inset 3px 0 0 #000');
    }
    shadows.push('inset -3px 0 0 #000');
    if (!this.isSpecialCoordinate(cell.x, cell.y - 1)) {
      shadows.push('inset 0 3px 0 #000');
    }
    shadows.push('inset 0 -3px 0 #000');
    return shadows.join(', ');
  }

  private isSpecialCoordinate(x: number, y: number): boolean {
    if (x < 1 || x > this.mapWidth || y < 1 || y > this.mapHeight) {
      return false;
    }
    const cell = this.rows[y - 1]?.[x - 1];
    return cell?.x === x && cell.token.startsWith('$');
  }

  private fortressRoleRows: MapCell[][] | null = null;
  private fortressRoleCache: Map<string, { role: 'wall' | 'interior'; zone: string }> | null = null;

  private terrainPlacementRejection(unitId: number, x: number, y: number): string | null {
    const unit = this.selectedArmy?.units.find((item) => item.id === unitId);
    const cell = this.rows[y - 1]?.[x - 1];
    if (!unit || !cell) {
      return null;
    }
    const family = this.marchFamily(unit, this.selectedArmy?.name);
    const kind = this.marchKind(cell.feature);
    if (kind === 'woods' && family === 'cavalry') {
      return 'Drop rejected: this federation cannot stand on that terrain.';
    }
    const movement = this.rules.getSimBattleStore().movement;
    const costs = this.marchCosts(movement);
    const table = kind === 'woods'
      ? costs.forest_woods
      : kind === 'bush'
        ? costs.bushes_shrubs
        : kind === 'village'
          ? costs.villages
          : kind === 'river'
            ? costs.river
            : kind === 'pontoon'
              ? costs.pontoon_bridge
              : kind === 'wall'
                ? costs.fortress_walls
                : costs.clear;
    const costFamily = family === 'light-cavalry' ? 'cavalry' : family;
    if (table[costFamily] === null) {
      return 'Drop rejected: this federation cannot stand on that terrain.';
    }
    return null;
  }

  private fortressPlacementRejection(unitId: number, x: number, y: number): string | null {
    if (!this.parsedTurn?.battleBrief.fortress) {
      return null;
    }
    const role = this.fortressRoles().get(this.coordKey(x, y));
    if (!role || !this.fortressZoneHasInterior(role.zone)) {
      return null;
    }
    if (role.role === 'wall') {
      return 'Drop rejected: a federation cannot be placed on a fortress wall.';
    }
    const occupant = this.ownByCoord.get(this.coordKey(x, y));
    const others = this.fortressHolders(role.zone).filter((holder) => !(holder.kind === 'own' && holder.id === unitId));
    if (others.length === 0) {
      return null;
    }
    if (others.length === 1 && occupant && others[0].kind === 'own' && others[0].id === occupant.id) {
      return null;
    }
    return 'Drop rejected: the fortress already holds a federation.';
  }

  private fortressZoneHasInterior(zone: string): boolean {
    let found = false;
    this.fortressRoles().forEach((role) => {
      if (role.zone === zone && role.role === 'interior') {
        found = true;
      }
    });
    return found;
  }

  private fortressHolders(zone: string): Array<{ id: number; kind: 'own' | 'enemy' }> {
    const holders: Array<{ id: number; kind: 'own' | 'enemy' }> = [];
    this.fortressRoles().forEach((role, key) => {
      if (role.zone !== zone || role.role !== 'interior') {
        return;
      }
      const own = this.ownByCoord.get(key);
      if (own) {
        holders.push({ id: own.id, kind: 'own' });
      }
      const enemy = this.enemyByCoord.get(key);
      if (enemy) {
        holders.push({ id: enemy.id, kind: 'enemy' });
      }
    });
    return holders;
  }

  private fortressRoles(): Map<string, { role: 'wall' | 'interior'; zone: string }> {
    if (this.fortressRoleCache && this.fortressRoleRows === this.rows) {
      return this.fortressRoleCache;
    }
    const roles = new Map<string, { role: 'wall' | 'interior'; zone: string }>();
    const seen = new Set<string>();
    for (const row of this.rows) {
      for (const cell of row) {
        const key = this.coordKey(cell.x, cell.y);
        if (!cell.token.startsWith('$') || seen.has(key)) {
          continue;
        }
        const walls = this.fortressWallsFrom(cell.x, cell.y, seen);
        const zone = walls.map((wall) => this.coordKey(wall.x, wall.y)).sort()[0] ?? key;
        for (const wall of walls) {
          roles.set(this.coordKey(wall.x, wall.y), { role: 'wall', zone });
        }
        for (const inside of this.fortressInterior(walls)) {
          roles.set(this.coordKey(inside.x, inside.y), { role: 'interior', zone });
        }
      }
    }
    this.fortressRoleRows = this.rows;
    this.fortressRoleCache = roles;
    return roles;
  }

  private fortressWallsFrom(x: number, y: number, seen: Set<string>): Array<{ x: number; y: number }> {
    const walls: Array<{ x: number; y: number }> = [];
    const pending = [{ x, y }];
    while (pending.length) {
      const current = pending.pop();
      if (!current || !this.isFortressSquare(current.x, current.y)) {
        continue;
      }
      const key = this.coordKey(current.x, current.y);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      walls.push(current);
      pending.push(
        { x: current.x - 1, y: current.y },
        { x: current.x + 1, y: current.y },
        { x: current.x, y: current.y - 1 },
        { x: current.x, y: current.y + 1 },
      );
    }
    return walls;
  }

  private fortressInterior(walls: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
    const blocked = new Set(walls.map((wall) => this.coordKey(wall.x, wall.y)));
    const minX = Math.min(...walls.map((wall) => wall.x));
    const maxX = Math.max(...walls.map((wall) => wall.x));
    const minY = Math.min(...walls.map((wall) => wall.y));
    const maxY = Math.max(...walls.map((wall) => wall.y));
    const reached = new Set<string>();
    const pending: Array<{ x: number; y: number }> = [];
    for (let y = minY - 1; y <= maxY + 1; y += 1) {
      for (let x = minX - 1; x <= maxX + 1; x += 1) {
        const outside = x < minX || x > maxX || y < minY || y > maxY;
        if (outside && this.onMap(x, y) && !blocked.has(this.coordKey(x, y))) {
          pending.push({ x, y });
        }
      }
    }
    while (pending.length) {
      const current = pending.pop();
      if (!current || !this.onMap(current.x, current.y)) {
        continue;
      }
      const key = this.coordKey(current.x, current.y);
      if (reached.has(key) || blocked.has(key)) {
        continue;
      }
      reached.add(key);
      pending.push(
        { x: current.x - 1, y: current.y },
        { x: current.x + 1, y: current.y },
        { x: current.x, y: current.y - 1 },
        { x: current.x, y: current.y + 1 },
      );
    }
    const interior: Array<{ x: number; y: number }> = [];
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const key = this.coordKey(x, y);
        if (!blocked.has(key) && !reached.has(key)) {
          interior.push({ x, y });
        }
      }
    }
    return interior;
  }

  private isFortressSquare(x: number, y: number): boolean {
    return this.rows[y - 1]?.[x - 1]?.token.startsWith('$') ?? false;
  }

  private emptyFortressEntrenchments(): Array<{ x: number | null; y: number | null }> {
    return Array.from({ length: 10 }, () => ({ x: null, y: null }));
  }

  private placeEntrenchment(x: number, y: number): void {
    if (!this.inSelectedSetup(x, y)) {
      return;
    }
    if (this.entrenchmentIndexAt(x, y) >= 0) {
      this.warn('That square already has an entrenchment.');
      return;
    }
    const index = this.firstEmptyEntrenchment();
    if (index < 0) {
      this.awaitingEntrenchment = false;
      this.entrenchmentWarning = `No free fortress entrenchment. All ${this.entrenchmentLimit()} slots are in use.`;
      return;
    }
    this.markPlanEdited();
    this.fortressEntrenchments[index] = { x, y };
    const next = this.firstEmptyEntrenchment();
    if (next < 0) {
      this.awaitingEntrenchment = false;
      this.statusMessage = `Entrenchment ${index + 1} placed at ${x}, ${y}. All entrenchment slots are filled.`;
    } else {
      this.statusMessage = `Entrenchment ${index + 1} placed at ${x}, ${y}.`;
    }
    this.autoSaveDraft();
  }

  protected inSelectedSetup(x: number, y: number): boolean {
    return !!this.selectedArmySide && this.inZone({ x, y }, this.setupZones[this.selectedArmySide]);
  }

  private clearEntrenchmentAt(x: number, y: number): boolean {
    const index = this.entrenchmentIndexAt(x, y);
    if (index < 0) {
      return false;
    }
    this.markPlanEdited();
    this.fortressEntrenchments[index] = { x: null, y: null };
    this.statusMessage = `Entrenchment ${index + 1} cleared.`;
    this.autoSaveDraft();
    return true;
  }

  private entrenchmentLimit(): number {
    return this.fortressForSelectedArmy()?.entrenchments ?? 0;
  }

  private keptFortressEntrenchments(
    source: Array<{ x: number | null; y: number | null }> = this.fortressEntrenchments,
  ): Array<{ x: number | null; y: number | null }> {
    const limit = this.entrenchmentLimit();
    return this.emptyFortressEntrenchments().map((slot, index) => {
      if (index >= limit) {
        return slot;
      }
      const saved = source[index];
      return saved ? { x: this.coordValue(saved.x), y: this.coordValue(saved.y) } : slot;
    });
  }

  private firstEmptyEntrenchment(): number {
    const limit = this.entrenchmentLimit();
    for (let index = 0; index < limit; index += 1) {
      const slot = this.fortressEntrenchments[index];
      if (!slot || (this.coordValue(slot.x) === null && this.coordValue(slot.y) === null)) {
        return index;
      }
    }
    return -1;
  }

  private entrenchmentIndexAt(x: number, y: number): number {
    const limit = this.entrenchmentLimit();
    return this.fortressEntrenchments.findIndex(
      (slot, index) => index < limit && this.coordValue(slot.x) === x && this.coordValue(slot.y) === y,
    );
  }

  private coordValue(value: number | null): number | null {
    if (value === null || value === undefined) {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  private displayNumber(value: number | null): string {
    return value === null ? '' : String(value);
  }

  private displayFormation(value: number | null): string {
    if (value === null) {
      return '';
    }
    if (value === 0) {
      return '0';
    }
    return this.formationByCode.get(value) ?? String(value);
  }

  private shownFormation(unit: FederationUnit, value: number | null): string {
    if (this.columnFormationOnly(unit)) {
      return 'Co';
    }
    return this.displayFormation(value);
  }

  private columnFormationOnly(unit: FederationUnit): boolean {
    if (unit.troopCode.trim().toLowerCase() === 'pi') {
      return true;
    }
    const armyName = this.isOwnUnit(unit) ? this.selectedArmy?.name : this.enemyArmy?.name;
    return this.troopFamily(unit, armyName) === 'artillery';
  }

  private federationOrdersRecord(): Record<number, FederationOrder> {
    const result: Record<number, FederationOrder> = {};
    this.federationOrders.forEach((orderRow, id) => {
      result[id] = this.normalizeFederationOrder(orderRow);
    });
    return result;
  }

  private normalizeFederationOrder(value: FederationOrder): FederationOrder {
    return {
      federation: this.coordValue(value.federation) ?? 0,
      battalionGroup: this.coordValue(value.battalionGroup),
      start: {
        x: this.coordValue(value.start?.x ?? null),
        y: this.coordValue(value.start?.y ?? null),
      },
      primary: {
        startAttack: this.coordValue(value.primary?.startAttack ?? null),
        order: this.coordValue(value.primary?.order ?? null) ?? 0,
        additionalOrder: this.coordValue(value.primary?.additionalOrder ?? null),
        formation: this.coordValue(value.primary?.formation ?? null) ?? 1,
        destination1: {
          x: this.coordValue(value.primary?.destination1?.x ?? null),
          y: this.coordValue(value.primary?.destination1?.y ?? null),
        },
        destination2: {
          x: this.coordValue(value.primary?.destination2?.x ?? null),
          y: this.coordValue(value.primary?.destination2?.y ?? null),
        },
      },
      alternative: {
        condition: this.coordValue(value.alternative?.condition ?? null),
        order: this.coordValue(value.alternative?.order ?? null),
        additionalOrder: this.coordValue(value.alternative?.additionalOrder ?? null),
        formation: this.coordValue(value.alternative?.formation ?? null),
        destination1: {
          x: this.coordValue(value.alternative?.destination1?.x ?? null),
          y: this.coordValue(value.alternative?.destination1?.y ?? null),
        },
        destination2: {
          x: this.coordValue(value.alternative?.destination2?.x ?? null),
          y: this.coordValue(value.alternative?.destination2?.y ?? null),
        },
      },
    };
  }

  private parseTurnText(text: string): void {
    this.clearUndoHistory();
    this.orderClipboard = null;
    this.parsedTurn = this.parser.parse(text);
    this.loadedTurnText = text;
    this.header = { ...this.parsedTurn.header };
    if (!this.header.processDate) {
      this.header.processDate = new Date().toISOString().slice(0, 10);
    }
    const preferredArmySide: ArmySide = this.header.army === 'Army B' ? 'B' : 'A';
    this.turnOwnerSide = preferredArmySide;
    this.fortressEntrenchments = this.emptyFortressEntrenchments();
    this.awaitingEntrenchment = false;
    this.header.army = preferredArmySide === 'A' ? 'Army A' : 'Army B';
    this.selectedArmySide = preferredArmySide;
    this.selectedArmy = null;
    this.enemyArmy = null;
    this.placements = new Map<number, Coordinate>();
    this.federationOrders = new Map<number, FederationOrder>();
    this.sidePlans = { A: null, B: null };
    this.sidePlanSource = { A: 'seed', B: 'seed' };
    this.replayFilledSides.clear();
    this.replayFillDoneSides.clear();
    this.opponentSimFilledSides.clear();
    this.rows = this.buildRows(this.parsedTurn.mapCells);
    this.ownByCoord = new Map<string, FederationUnit>();
    this.enemyByCoord = new Map<string, FederationUnit>();
    this.highlightedFederationId = null;
    this.highlightedFederationKind = 'own';
    this.inspectedSquare = null;
    this.selectedMapFederations = [];
    this.clearMapDeployAreaMark();
    this.clearMapSelectMark();
    this.chipIndexKey = '';
    this.chipsByCell.clear();
    this.chipDisplayMode = 'shortName';
    this.chipLabelMode = 'shortName';
    this.viewCoordinate = 'start';
    this.heldPosition.clear();
    this.valueEntry = null;
    this.valueAction = null;
    this.valuePaint = null;
    this.chipModeMenu = null;
    this.followPick = null;
    this.mapPaint = null;
    this.settingsWalk = null;
    this.clearZoom();
    this.parsedTurn.armies.forEach((army) => {
      this.sidePlans[army.side] = this.seedPlanFromTurn(army.side, army);
      this.sidePlanSource[army.side] = 'seed';
    });
    if (this.parsedTurn.armies.length) {
      this.pickArmy(preferredArmySide, { restoreDraft: false, saveDraft: false });
      return;
    }
    this.statusMessage = `Turn parsed. Army ${preferredArmySide} selected.`;
  }

  private async storeTurnForBeta(
    fileName: string,
    turnText: string,
    parseError: string | null,
    gameId: string | null,
    simulationNumber: number | null,
    army: ArmySide | null,
  ): Promise<void> {
    const result = await this.betaData.createBattle({
      fileName,
      turnText,
      gameId,
      simulationNumber,
      army,
      parseError,
    });
    if (result.result === 'stored') {
      this.activeBattleId = result.id;
      return;
    }
    this.activeBattleId = null;
    if (result.result === 'failed') {
      this.betaStoreWarning = 'Beta copy could not be stored on the server.';
      this.changeDetector.markForCheck();
    }
  }

  private async storeSheetForBeta(fileName: string): Promise<void> {
    if (!this.activeBattleId) {
      return;
    }
    const workbook = this.excelExport.readSavedWorkbook(fileName);
    if (!workbook) {
      return;
    }
    const stored = await this.betaData.attachSheet(this.activeBattleId, fileName, workbook);
    if (stored === 'failed') {
      this.betaStoreWarning = 'SIM sheet download worked, but the beta copy could not be stored.';
    }
  }
}
