import { ChangeDetectorRef, Component, HostListener, OnDestroy, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { ReplayBattle, ReplayFrame, ReplayLaunch, ReplayUnit } from './models/replay';
import { ArmySide, MapCell, SetupZone } from './models/turn';
import { ReplayHandoffService } from './services/replay-handoff.service';
import { ReplayParserService } from './services/replay-parser.service';
import { RulesService } from './services/rules.service';
import { TurnParserService } from './services/turn-parser.service';
import { BetaDataService } from './services/beta-data.service';
import { isPdfTurn, readTurnFile, saveTurnTextFile } from './services/pdf-turn';
import { expectedResultsCode, expectedSetupCode, turnArchiveName, turnDisplayLabel, turnFileKinds, turnNationGame } from './services/turn-archive-name';
import { blockedSquares } from './services/firing-sight';
import { facingRangeBounds, facingRangeSquares, inFacingRange } from './services/facing-range';
import { meleeBlockReason, orthogonalAdjacent } from './services/hand-to-hand';
import {
  captureWin,
  holdCount,
  labelStrategicPoints,
  occupyingSide,
  strategicPointLabel,
  type LabeledStrategicPoint,
} from './services/strategic-points';
import { marchBudget, reachableSquares, type MarchCosts, type MarchFamily, type MarchTerrain } from './services/march-reach';
import { outlineSquares } from './services/square-outline';
import { HelpService } from './services/help.service';
import { BoardLayoutService } from './services/board-layout.service';
import { OrderHelpPanelComponent } from './order-help-panel';
import { orderHelp, type OrderHelpView } from './services/order-help';

type ChipMode = 'fedNo' | 'fedType' | 'effectiveness' | 'order' | 'formation';
type TroopFamily = 'infantry' | 'cavalry' | 'artillery';

@Component({
  selector: 'app-replay',
  imports: [OrderHelpPanelComponent],
  templateUrl: './replay.html',
  styleUrls: ['./app.css', './replay.css'],
  encapsulation: ViewEncapsulation.None,
})
export class ReplayComponent implements OnDestroy {
  protected readonly columns = Array.from({ length: 45 }, (_, index) => index + 1);
  protected readonly setupZones: Record<ArmySide, SetupZone> = {
    A: { minX: 11, maxX: 35, minY: 1, maxY: 10 },
    B: { minX: 11, maxX: 35, minY: 31, maxY: 40 },
  };
  protected launch: ReplayLaunch | null = null;
  protected message = '';
  protected battle: ReplayBattle | null = null;
  protected battleChoices: ReplayBattle[] = [];
  protected turnKindChoice: { text: string; fileName: string } | null = null;
  protected frames: ReplayFrame[] = [];
  protected frameIndex = 0;
  protected playing = false;
  protected chipMode: ChipMode = 'fedNo';
  protected fedsHidden = false;
  protected combatView: 'fed' | 'all' = 'fed';
  protected rangeOn = false;
  protected moveOn = false;
  protected tipsOn = false;
  protected showHeightNumbers = false;
  protected showMovementPath = false;
  protected mapZoomed = false;
  protected zoomPicking = false;
  private zoomAnchor: { x: number; y: number } | null = null;
  private zoomHover: { x: number; y: number } | null = null;
  private zoomWindowRect: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  private zoomDragMoved = false;
  private zoomSkipClick = false;
  protected hovered: ReplayUnit | null = null;
  protected helpUnit: ReplayUnit | null = null;
  protected tipLeft = 0;
  protected tipTop = 0;
  protected rows: MapCell[][] = [];
  protected loading = false;
  private readonly unitsByCell = new Map<string, ReplayUnit[]>();
  private readonly families = new Map<string, TroopFamily>();
  private readonly fireOut = new Set<string>();
  private readonly fireIn = new Set<string>();
  private readonly meleeKeys = new Set<string>();
  private readonly allFiring = new Set<string>();
  private readonly allFiredOn = new Set<string>();
  private readonly allMelee = new Set<string>();
  private playTimer: ReturnType<typeof setInterval> | null = null;
  private strategicPoints: LabeledStrategicPoint[] = [];
  private setupEntrenchments: Array<{ x: number; y: number }> = [];
  private entrenched = new Set<string>();
  private parsedBattles: ReplayBattle[] = [];
  private baseCells: MapCell[] = [];
  private knownHeights = false;
  private pendingTurnName = '';
  private resultsIdentity: { gameNo: string; letter: string } | null = null;
  private terrainLookup = 0;

  constructor(
    private readonly handoff: ReplayHandoffService,
    private readonly parser: ReplayParserService,
    private readonly rules: RulesService,
    private readonly turnParser: TurnParserService,
    private readonly betaData: BetaDataService,
    private readonly router: Router,
    private readonly changeDetector: ChangeDetectorRef,
    protected readonly help: HelpService,
    protected readonly layout: BoardLayoutService,
  ) {
    this.layout.syncToWindow();
    this.showHeightNumbers = this.readShowHeightNumbers();
    this.showMovementPath = this.readShowMovementPath();
    this.launch = this.handoff.launch;
    if (!this.launch && this.handoff.setupText) {
      this.launch = this.readSetupLaunch(this.handoff.setupText);
    }
    if (this.handoff.resultsText) {
      this.pendingTurnName = this.handoff.resultsFileName;
      this.loadResultsText(this.handoff.resultsText);
      return;
    }
    this.message = 'Load a battlefield replay.';
  }

  ngOnDestroy(): void {
    this.stopPlay();
  }

  protected async onTurnFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.loading = true;
    this.message = '';
    this.changeDetector.markForCheck();
    try {
      const uploaded = await readTurnFile(file);
      if (isPdfTurn(file)) {
        saveTurnTextFile(uploaded.fileName, uploaded.text);
      }
      await this.routeTurnFile(uploaded.text, uploaded.fileName);
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'Unable to read that file.';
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
    this.message = '';
    this.changeDetector.markForCheck();
    try {
      if (kind === 'setup') {
        await this.loadBattlefieldSetup(pending.text, pending.fileName);
      } else {
        await this.loadBattlefieldReplay(pending.text, pending.fileName);
      }
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'Unable to read that file.';
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  protected cancelTurnKind(): void {
    this.turnKindChoice = null;
    this.changeDetector.markForCheck();
  }

  private async routeTurnFile(text: string, fileName: string): Promise<void> {
    const kinds = turnFileKinds(text);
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
    this.message = 'That file has no battlefield setup or replay.';
  }

  protected hasSetup(): boolean {
    return this.handoff.hasSetup();
  }

  protected setupTurnLabel(): string {
    return turnDisplayLabel(this.handoff.setupFileName, this.handoff.setupText ?? '');
  }

  private async loadBattlefieldReplay(text: string, fileName: string): Promise<void> {
    if (!/Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(text)) {
      this.message = 'That file has no battlefield replay.';
      return;
    }
    this.pendingTurnName = fileName;
    this.handoff.rememberResults(text, fileName);
    await this.betaData.archiveTurn(fileName, text);
    let setupText: string | null = null;
    if (/The Battle field/i.test(text)) {
      setupText = text;
    } else {
      setupText = await this.findPreviousSetup(fileName, text);
    }
    if (setupText) {
      const setup = this.readSetupLaunch(setupText);
      if (setup) {
        this.handoff.rememberSetup(setupText, setupText === text ? fileName : this.handoff.setupFileName || fileName, setup);
      }
    }
    this.showResults(text, setupText ?? this.handoff.setupText);
  }

  private async loadBattlefieldSetup(text: string, fileName: string): Promise<void> {
    if (!/The Battle field/i.test(text)) {
      this.message = 'That file has no battlefield setup.';
      return;
    }
    const setup = this.readSetupLaunch(text);
    if (!setup) {
      this.message = 'That battle field could not be read.';
      return;
    }
    this.handoff.rememberSetup(text, fileName, setup);
    await this.betaData.archiveTurn(fileName, text);
    if (/Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(text)) {
      this.handoff.rememberResults(text, fileName);
    } else {
      const code = expectedResultsCode(fileName, text);
      const found = code ? await this.betaData.findTurnFile(code, setup.simNumber) : null;
      if (found && /Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(found.turnText)) {
        this.handoff.rememberResults(found.turnText, found.fileName);
      } else {
        this.handoff.clearResults();
      }
    }
    await this.router.navigate(['/planner']);
  }

  private async findPreviousSetup(fileName: string, text: string): Promise<string | null> {
    const code = expectedSetupCode(fileName, text);
    const simMatch = text.match(/Simulated battle No\.\s*(\d+)/i);
    const sim = simMatch ? Number(simMatch[1]) : null;
    const found = code ? await this.betaData.findSetupFile(code, sim) : null;
    if (found && /The Battle field/i.test(found.turnText)) {
      this.handoff.setupFileName = found.fileName;
      return found.turnText;
    }
    return this.handoff.setupText;
  }

  private showResults(text: string, setupText: string | null): void {
    const storedName = turnArchiveName(text, 'Battle') ?? (this.pendingTurnName || 'battle.txt');
    void this.betaData.createBattle({
      fileName: storedName,
      turnText: text,
      gameId: null,
      simulationNumber: null,
      army: null,
      parseError: null,
    });
    this.stopPlay();
    this.battle = null;
    this.battleChoices = [];
    this.frames = [];
    this.frameIndex = 0;
    this.unitsByCell.clear();
    const setup = setupText ? this.readSetupLaunch(setupText) : null;
    if (setup && setupText) {
      this.handoff.rememberSetup(setupText, this.handoff.setupFileName || this.pendingTurnName || 'setup.txt', setup);
      this.launch = setup;
    } else {
      this.launch = {
        mode: 'different',
        simNumber: null,
        label: null,
        mapCells: null,
        strategicPoints: [],
        mainTerrain: null,
        entrenchments: [],
      };
    }
    this.handoff.rememberResults(text, this.pendingTurnName || 'battle.txt');
    this.loadResultsText(text);
    this.changeDetector.markForCheck();
  }

  private readSetupLaunch(text: string): ReplayLaunch | null {
    try {
      const turn = this.turnParser.parse(text);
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
        entrenchments: this.launch?.entrenchments ?? [],
        armySide: turn.header.army === 'Army B' ? 'B' : 'A',
      };
    } catch {
      return null;
    }
  }

  private loadResultsText(text: string): void {
    try {
      this.parsedBattles = this.parser.parse(text);
    } catch {
      this.message = 'That results file could not be read.';
      return;
    }
    if (!this.parsedBattles.length) {
      this.message = 'No simulated battle was found in that file.';
      return;
    }
    this.resultsIdentity = turnNationGame(text);
    if (!this.launch) {
      this.launch = {
        mode: 'different',
        simNumber: null,
        label: null,
        mapCells: null,
        strategicPoints: [],
        mainTerrain: null,
        entrenchments: [],
      };
    }
    this.message = '';
    if (this.launch.mode === 'this') {
      const match = this.parsedBattles.find((battle) => battle.battleNo === this.launch?.simNumber);
      if (match) {
        void this.applyBattle(match);
        return;
      }
    }
    if (this.parsedBattles.length > 1) {
      this.battleChoices = this.parsedBattles;
      return;
    }
    void this.applyBattle(this.parsedBattles[0]);
  }

  private async applyBattle(battle: ReplayBattle): Promise<void> {
    const generation = ++this.terrainLookup;
    const loadedSetup = this.launch?.simNumber === battle.battleNo && !!this.launch.mapCells?.length;
    if (!loadedSetup) {
      const setupText = await this.storedSetup(battle.battleNo);
      if (generation !== this.terrainLookup) {
        return;
      }
      const launch = setupText ? this.readSetupLaunch(setupText) : null;
      if (launch?.simNumber === battle.battleNo) {
        this.launch = launch;
      }
    }
    if (generation !== this.terrainLookup) {
      return;
    }
    const useSetup = this.launch?.simNumber === battle.battleNo && !!this.launch.mapCells?.length;
    this.startBattle(battle, useSetup);
  }

  private async storedSetup(sim: number): Promise<string | null> {
    const resultsText = this.handoff.resultsText ?? '';
    const code = expectedSetupCode(this.pendingTurnName || this.handoff.resultsFileName, resultsText);
    const previous = code ? await this.betaData.findSetupFile(code, sim) : null;
    if (previous?.turnText) {
      const launch = this.readSetupLaunch(previous.turnText);
      if (launch) {
        this.handoff.rememberSetup(previous.turnText, previous.fileName, launch);
      }
      return previous.turnText;
    }
    if (this.handoff.setupText) {
      return this.handoff.setupText;
    }
    const identity = this.resultsIdentity;
    if (!identity) {
      return null;
    }
    return this.betaData.findSetupTurn(identity.gameNo, identity.letter, sim);
  }

  protected chooseBattle(battleNo: number): void {
    const battle = this.parsedBattles.find((item) => item.battleNo === battleNo);
    this.battleChoices = [];
    if (battle) {
      void this.applyBattle(battle);
    }
  }

  protected frameLabel(): string {
    const frame = this.frames[this.frameIndex];
    if (!frame || frame.round === null) {
      return 'Initial deployment';
    }
    return `Round ${frame.round}`;
  }

  protected moraleLabel(): string {
    const morale = this.frames[this.frameIndex]?.morale;
    if (!morale) {
      return '';
    }
    return `Morale ${morale[0].letter}: ${morale[0].percent}%  ${morale[1].letter}: ${morale[1].percent}%`;
  }

  protected chipText(unit: ReplayUnit): string {
    if (this.chipMode === 'fedType') {
      return unit.troopCode;
    }
    if (this.chipMode === 'effectiveness') {
      return unit.effectiveness === null ? '' : unit.effectiveness.toFixed(1);
    }
    if (this.chipMode === 'order') {
      return String(unit.order);
    }
    if (this.chipMode === 'formation') {
      return this.formationLabel(unit);
    }
    return String(unit.id);
  }

  protected toggleCombatView(): void {
    this.combatView = this.combatView === 'fed' ? 'all' : 'fed';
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
  }

  protected toggleHeightNumbers(): void {
    this.showHeightNumbers = !this.showHeightNumbers;
    this.storeShowHeightNumbers();
    this.changeDetector.markForCheck();
  }

  protected toggleMapZoom(): void {
    if (this.mapZoomed) {
      this.clearZoom();
      this.changeDetector.markForCheck();
      this.queueMapRowFit();
      return;
    }
    if (this.zoomPicking) {
      this.clearZoomPick();
      this.changeDetector.markForCheck();
      return;
    }
    this.zoomPicking = true;
    this.zoomAnchor = null;
    this.zoomHover = null;
    this.changeDetector.markForCheck();
  }

  protected zoomPressed(): boolean {
    return this.zoomPicking || this.isMapZoomed();
  }

  protected isMapZoomed(): boolean {
    return this.mapZoomed && !!this.zoomWindowRect;
  }

  protected visibleColumns(): number[] {
    const window = this.zoomWindow();
    if (!window) {
      return this.columns;
    }
    return this.columns.filter((column) => column >= window.minX && column <= window.maxX);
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

  protected zoomHint(): string {
    if (!this.zoomPicking) {
      return '';
    }
    return this.zoomAnchor ? 'Drag or click the other corner' : 'Click map and drag to form a rectangle';
  }

  protected pathHint(): string {
    if (!this.showMovementPath || this.zoomPicking) {
      return '';
    }
    if (!this.helpUnit && !this.hovered) {
      return 'Click a federation';
    }
    return '';
  }

  protected onCellMouseDown(x: number, y: number): void {
    if (!this.zoomPicking) {
      return;
    }
    this.zoomDragMoved = false;
    if (!this.zoomAnchor) {
      this.zoomAnchor = { x, y };
      this.zoomHover = { x, y };
      this.changeDetector.markForCheck();
    }
  }

  protected onCellClick(x: number, y: number): void {
    if (!this.zoomPicking) {
      return;
    }
    if (this.zoomSkipClick) {
      this.zoomSkipClick = false;
      return;
    }
    if (this.zoomAnchor && this.zoomAnchor.x === x && this.zoomAnchor.y === y && !this.zoomDragMoved) {
      return;
    }
    this.pickZoomCorner(x, y);
  }

  protected onCellMouseEnter(x: number, y: number): void {
    if (!this.zoomPicking || !this.zoomAnchor) {
      return;
    }
    if (this.zoomHover?.x === x && this.zoomHover.y === y) {
      return;
    }
    this.zoomHover = { x, y };
    this.zoomDragMoved = true;
    this.changeDetector.markForCheck();
  }

  @HostListener('document:mouseup')
  protected onReplayMouseUp(): void {
    if (!this.zoomPicking || !this.zoomAnchor || !this.zoomDragMoved || !this.zoomHover) {
      return;
    }
    this.zoomSkipClick = true;
    this.pickZoomCorner(this.zoomHover.x, this.zoomHover.y);
  }

  protected toggleTips(): void {
    this.tipsOn = !this.tipsOn;
  }

  protected toggleMovementPath(): void {
    this.showMovementPath = !this.showMovementPath;
    this.storeShowMovementPath();
    this.changeDetector.markForCheck();
  }

  protected movementPath(): { points: string; color: string; dots: Array<{ key: string; x: number; y: number }> } | null {
    if (!this.showMovementPath) {
      return null;
    }
    const selected = this.helpUnit ?? this.hovered;
    if (!selected) {
      return null;
    }
    const metrics = this.replayMetrics();
    const dots: Array<{ key: string; x: number; y: number }> = [];
    let last = '';
    for (let index = 0; index <= this.frameIndex; index += 1) {
      const unit = this.frames[index]?.units.find((item) => item.side === selected.side && item.id === selected.id);
      if (!unit) {
        continue;
      }
      const key = `${unit.x},${unit.y}`;
      if (key === last) {
        continue;
      }
      last = key;
      dots.push({
        key: `${index}:${key}`,
        x: metrics.axis + (unit.x - metrics.minX) * metrics.cellW + metrics.cellW / 2,
        y: metrics.axisY + (unit.y - metrics.minY) * metrics.cellH + metrics.cellH / 2,
      });
    }
    if (dots.length < 2) {
      return null;
    }
    return {
      points: dots.map((dot) => `${dot.x},${dot.y}`).join(' '),
      color: selected.side === 'A' ? '#c62828' : '#1565c0',
      dots,
    };
  }

  protected toggleHelp(): void {
    this.help.toggle();
    this.changeDetector.markForCheck();
    requestAnimationFrame(() => this.changeDetector.markForCheck());
    this.queueMapRowFit();
  }

  protected boardCellWidth(): number {
    return this.layout.cellWidth(this.visibleColumns().length, this.help.on());
  }

  protected boardCellHeight(): number {
    this.queueMapRowFit();
    return this.mapRowHeight;
  }

  protected rangeViewBox(): string {
    const metrics = this.replayMetrics();
    return `0 0 ${metrics.width} ${metrics.height}`;
  }

  protected fillsWindow(): boolean {
    return true;
  }

  @HostListener('document:keydown', ['$event'])
  protected onReplayKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
      return;
    }
    if (event.key === 'Escape' && this.zoomPicking) {
      event.preventDefault();
      this.clearZoomPick();
      this.changeDetector.markForCheck();
      return;
    }
    if (event.repeat) {
      return;
    }
    if (event.key === 'F1') {
      event.preventDefault();
      this.toggleHelp();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.step(-1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(1);
      return;
    }
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.togglePlay();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'h') {
      event.preventDefault();
      this.toggleFedsHidden();
      this.changeDetector.markForCheck();
      return;
    }
    if (key === 'r') {
      event.preventDefault();
      this.toggleRange();
      this.changeDetector.markForCheck();
      return;
    }
    if (key === 'm') {
      event.preventDefault();
      this.toggleMove();
      this.changeDetector.markForCheck();
      return;
    }
    if (key === 't') {
      event.preventDefault();
      this.toggleTips();
      this.changeDetector.markForCheck();
      return;
    }
    if (key === 'z') {
      event.preventDefault();
      this.toggleMapZoom();
      this.changeDetector.markForCheck();
      return;
    }
    if (key === 'n') {
      event.preventDefault();
      this.toggleHeightNumbers();
      this.changeDetector.markForCheck();
    }
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.layout.syncToWindow();
    this.changeDetector.markForCheck();
    requestAnimationFrame(() => this.changeDetector.markForCheck());
    this.queueMapRowFit();
  }

  private mapRowHeight = 22;
  private mapRowFitQueued = false;

  private queueMapRowFit(): void {
    if (this.mapRowFitQueued || typeof requestAnimationFrame !== 'function') {
      return;
    }
    this.mapRowFitQueued = true;
    requestAnimationFrame(() => {
      this.mapRowFitQueued = false;
      this.fitMapRowHeight();
    });
  }

  private fitMapRowHeight(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const frame = document.querySelector('.map-frame') as HTMLElement | null;
    const map = document.querySelector('.map.panel') as HTMLElement | null;
    const shell = document.querySelector('.app-shell') as HTMLElement | null;
    if (!frame || !map || !shell) {
      return;
    }
    const frameBox = frame.getBoundingClientRect();
    if (frameBox.top < 8 && frameBox.height < 8) {
      return;
    }
    const mapStyle = getComputedStyle(map);
    const shellStyle = getComputedStyle(shell);
    const available =
      window.innerHeight -
      frameBox.top -
      parseFloat(mapStyle.paddingBottom) -
      parseFloat(mapStyle.borderBottomWidth) -
      parseFloat(shellStyle.paddingBottom) -
      2;
    const rowCount = this.visibleRows().length + 1;
    const next = Math.max(16, Math.floor(available / Math.max(2, rowCount)));
    if (next !== this.mapRowHeight) {
      this.mapRowHeight = next;
      this.changeDetector.markForCheck();
    }
  }

  protected onUnitMouseDown(unit: ReplayUnit, event: Event): void {
    event.stopPropagation();
    this.onCellMouseDown(unit.x, unit.y);
  }

  protected clickUnit(unit: ReplayUnit, event?: Event): void {
    event?.stopPropagation();
    if (this.zoomPicking) {
      if (this.zoomSkipClick) {
        this.zoomSkipClick = false;
        return;
      }
      if (this.zoomAnchor && this.zoomAnchor.x === unit.x && this.zoomAnchor.y === unit.y && !this.zoomDragMoved) {
        return;
      }
      this.pickZoomCorner(unit.x, unit.y);
      return;
    }
    this.helpUnit = unit;
    this.changeDetector.markForCheck();
  }

  protected helpView(): OrderHelpView | null {
    const selected = this.helpUnit;
    if (!selected) {
      return null;
    }
    const unit =
      (this.frames[this.frameIndex]?.units ?? []).find((item) => item.side === selected.side && item.id === selected.id) ??
      selected;
    const help = orderHelp(unit.order);
    const formation = this.formationLabel(unit);
    return {
      heading: `Federation ${unit.id} ${unit.troopCode} — ${unit.armyName}`,
      sections: [
        { title: `Order ${unit.order}: ${help.name}`, body: help.description },
        { title: 'Formation', body: !formation || formation === '*' ? 'No formation is written.' : replayFormationHelp(formation) },
      ],
    };
  }

  protected async openSetup(): Promise<void> {
    if (!this.hasSetup()) {
      return;
    }
    await this.router.navigateByUrl('/planner');
  }

  protected marchBorders(): Array<{ key: string; d: string }> {
    if (!this.moveOn || this.hovered) {
      return [];
    }
    const borders: Array<{ key: string; d: string }> = [];
    for (const side of ['A', 'B'] as const) {
      const covered = new Set<string>();
      for (const unit of this.frames[this.frameIndex]?.units ?? []) {
        if (unit.side !== side) {
          continue;
        }
        for (const key of this.unitMarchSquares(unit, unit)) {
          covered.add(key);
        }
      }
      const outline = outlineSquares(covered, this.replayMetrics());
      if (outline) {
        borders.push({ key: side, d: outline });
      }
    }
    return borders;
  }

  protected hoverMarch(): string | null {
    if (!this.moveOn || !this.hovered) {
      return null;
    }
    const outline = outlineSquares(this.unitMarchSquares(this.hovered, this.boundStart(this.hovered)), this.replayMetrics());
    return outline || null;
  }

  protected rangeLines(): Array<{ key: string; x: number; y: number; w: number; h: number; color: string; estimate: boolean }> {
    const unit = this.hovered;
    if (!this.rangeOn || !unit) {
      return [];
    }
    const lines: Array<{ key: string; x: number; y: number; w: number; h: number; color: string; estimate: boolean }> = [];
    const box = this.rangeBox(unit, false);
    if (box) {
      lines.push(box);
    }
    const start = this.boundStart(unit);
    if (start.x !== unit.x || start.y !== unit.y) {
      const estimate = this.rangeBox(start, true);
      if (estimate) {
        lines.push(estimate);
      }
    }
    return lines;
  }

  protected blockedRangeSquares(): Array<{ key: string; x: number; y: number; w: number; h: number }> {
    if (!this.rangeOn) {
      return [];
    }
    const { cellW, cellH, axis, axisY } = this.replayMetrics();
    const sight = this.rows.flat().map((cell) => ({
      x: cell.x,
      y: cell.y,
      height: cell.height === 0 ? 10 : cell.height,
      blocks: cell.feature === 'woods' || cell.feature === 'village',
      wall: cell.feature === 'special' || cell.feature === 'impassable',
      bush: cell.feature === 'bush',
    }));
    const squares: Array<{ key: string; x: number; y: number; w: number; h: number }> = [];
    const seen = new Set<string>();
    const mark = (unit: ReplayUnit, estimate: boolean): void => {
      const range = this.battalionRule(unit)?.range;
      if (!range) {
        return;
      }
      const units = this.frames[this.frameIndex]?.units ?? [];
      const friends = units.filter((other) => other.side === unit.side).map((other) => ({ x: other.x, y: other.y }));
      const enemies = units.filter((other) => other.side !== unit.side).map((other) => ({ x: other.x, y: other.y }));
      for (const square of blockedSquares(unit.x, unit.y, range, sight, friends, enemies, (x, y) =>
        inFacingRange(unit, x, y, range, unit.side),
      )) {
        const pixel = `${square.x},${square.y}`;
        if (seen.has(pixel)) {
          continue;
        }
        seen.add(pixel);
        squares.push({
          key: `${estimate ? 'est' : 'now'}:${unit.side}-${unit.id}:${pixel}`,
          x: axis + (square.x - this.replayMetrics().minX) * cellW,
          y: axisY + (square.y - this.replayMetrics().minY) * cellH,
          w: cellW,
          h: cellH,
        });
      }
    };
    const unit = this.hovered;
    if (unit) {
      mark(unit, false);
      const start = this.boundStart(unit);
      if (start.x !== unit.x || start.y !== unit.y) {
        mark(start, true);
      }
    }
    return squares;
  }

  protected hoverRange(): { key: string; x: number; y: number; w: number; h: number; color: string } | null {
    const unit = this.hovered;
    if (!this.rangeOn || !unit) {
      return null;
    }
    const range = this.battalionRule(unit)?.range;
    if (!range) {
      return null;
    }
    const metrics = this.replayMetrics();
    const bounds = facingRangeBounds(unit, range, unit.side, 1, 45, 1, 40);
    if (!bounds) {
      return null;
    }
    return {
      key: `${unit.side}-${unit.id}`,
      x: metrics.axis + (bounds.minX - metrics.minX) * metrics.cellW,
      y: metrics.axisY + (bounds.minY - metrics.minY) * metrics.cellH,
      w: (bounds.maxX - bounds.minX + 1) * metrics.cellW,
      h: (bounds.maxY - bounds.minY + 1) * metrics.cellH,
      color: unit.side === 'A' ? '#ef9a9a' : '#90caf9',
    };
  }

  protected rangeBorders(): Array<{ key: string; d: string; color: string }> {
    if (!this.rangeOn || this.hovered) {
      return [];
    }
    const units = this.frames[this.frameIndex]?.units ?? [];
    const borders: Array<{ key: string; d: string; color: string }> = [];
    for (const side of ['A', 'B'] as const) {
      const outline = this.rangeOutline(units.filter((unit) => unit.side === side));
      if (outline) {
        borders.push({ key: side, d: outline, color: side === 'A' ? '#c62828' : '#1565c0' });
      }
    }
    return borders;
  }

  private rangeBox(
    unit: ReplayUnit,
    estimate: boolean,
  ): { key: string; x: number; y: number; w: number; h: number; color: string; estimate: boolean } | null {
    const range = this.battalionRule(unit)?.range;
    if (!range) {
      return null;
    }
    const metrics = this.replayMetrics();
    const bounds = facingRangeBounds(unit, range, unit.side, 1, 45, 1, 40);
    if (!bounds) {
      return null;
    }
    return {
      key: `${estimate ? 'est' : 'now'}-${unit.side}-${unit.id}`,
      x: metrics.axis + (bounds.minX - metrics.minX) * metrics.cellW,
      y: metrics.axisY + (bounds.minY - metrics.minY) * metrics.cellH,
      w: (bounds.maxX - bounds.minX + 1) * metrics.cellW,
      h: (bounds.maxY - bounds.minY + 1) * metrics.cellH,
      color: unit.side === 'A' ? '#c62828' : '#1565c0',
      estimate,
    };
  }

  /** Where this federation stood, and the order it had, when the bound started. */
  private boundStart(unit: ReplayUnit): ReplayUnit {
    if (this.frameIndex <= 0) {
      return unit;
    }
    const found = this.frames[this.frameIndex - 1]?.units.find(
      (item) => item.side === unit.side && item.id === unit.id,
    );
    return found ?? unit;
  }

  private marchTerrain(): MarchTerrain[] {
    const cells: MarchTerrain[] = [];
    for (const row of this.rows) {
      for (const cell of row) {
        cells.push({
          x: cell.x,
          y: cell.y,
          kind: cell.feature === 'woods'
            ? 'woods'
            : cell.feature === 'bush'
              ? 'bush'
              : cell.feature === 'village'
                ? 'village'
                : cell.feature === 'water'
                  ? 'river'
                  : cell.feature === 'pontoon'
                    ? 'pontoon'
                    : cell.feature === 'special' || cell.feature === 'impassable'
                      ? 'wall'
                      : 'clear',
          height: cell.height === 0 ? 10 : cell.height,
          entrenched: this.hasEntrenchment(cell.x, cell.y),
        });
      }
    }
    return cells;
  }

  private rangeOutline(units: ReplayUnit[]): string {
    const covered = new Set<string>();
    for (const unit of units) {
      const range = this.battalionRule(unit)?.range;
      if (!range) {
        continue;
      }
      for (const square of facingRangeSquares(unit, range, unit.side)) {
        covered.add(`${square.x},${square.y}`);
      }
    }
    return outlineSquares(covered, this.replayMetrics());
  }

  private replayMetrics() {
    const columns = this.visibleColumns();
    const rows = this.visibleRows();
    const cellW = this.boardCellWidth();
    const cellH = this.boardCellHeight();
    const border = 1;
    const axis = 22 + border;
    const axisY = cellH + border;
    const minX = columns[0] ?? 1;
    const maxX = columns[columns.length - 1] ?? 45;
    const minY = rows[0]?.[0]?.y ?? 1;
    const maxY = rows[rows.length - 1]?.[0]?.y ?? 40;
    return {
      cellW,
      cellH,
      axis,
      axisY,
      minX,
      maxX,
      minY,
      maxY,
      width: axis + columns.length * cellW + border,
      height: axisY + rows.length * cellH + border,
    };
  }

  private unitMarchSquares(unit: ReplayUnit, start: ReplayUnit): Set<string> {
    const covered = new Set<string>();
    covered.add(`${start.x},${start.y}`);
    const movement = this.rules.getSimBattleStore().movement;
    const budget = marchBudget(
      this.battalionRule(unit)?.simMovement ?? null,
      start.formation?.toLowerCase() === 'f',
      movement.fleeingMovementPercentOfMpPerHalfRound,
    );
    const costs: MarchCosts = {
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
    for (const square of reachableSquares(start.x, start.y, budget, this.marchFamily(unit), this.marchTerrain(), costs)) {
      covered.add(`${square.x},${square.y}`);
    }
    return covered;
  }

  protected toggleFedsHidden(): void {
    this.fedsHidden = !this.fedsHidden;
    if (this.fedsHidden) {
      this.clearHover();
    }
  }

  protected unitsAt(x: number, y: number): ReplayUnit[] {
    if (this.fedsHidden) {
      return [];
    }
    return this.unitsByCell.get(`${x},${y}`) ?? [];
  }

  protected hoverUnit(unit: ReplayUnit, event: MouseEvent): void {
    this.hovered = unit;
    this.placeTip(event);
    this.rebuildLinks(unit);
    this.changeDetector.markForCheck();
  }

  protected moveHover(event: MouseEvent): void {
    if (!this.hovered) {
      return;
    }
    this.placeTip(event);
    this.changeDetector.markForCheck();
  }

  protected clearHover(): void {
    this.hovered = null;
    this.fireOut.clear();
    this.fireIn.clear();
    this.meleeKeys.clear();
    this.changeDetector.markForCheck();
  }

  protected isHovered(unit: ReplayUnit): boolean {
    return this.hovered?.side === unit.side && this.hovered.id === unit.id;
  }

  protected firesOn(unit: ReplayUnit): boolean {
    return this.combatKeys().firing.has(this.unitKey(unit));
  }

  protected firedOnBy(unit: ReplayUnit): boolean {
    return this.combatKeys().firedOn.has(this.unitKey(unit));
  }

  protected inMelee(unit: ReplayUnit): boolean {
    return this.combatKeys().melee.has(this.unitKey(unit));
  }

  protected linkLabel(unit: ReplayUnit): string {
    const parts: string[] = [];
    if (this.inMelee(unit)) {
      parts.push('H2H');
    }
    if (this.firesOn(unit)) {
      parts.push(this.combatView === 'fed' ? 'Fired on' : 'Firing');
    }
    if (this.firedOnBy(unit)) {
      parts.push(this.combatView === 'fed' ? 'Firing' : 'Fired on');
    }
    return parts.join(' · ');
  }

  protected cellLinked(x: number, y: number): boolean {
    return this.unitsAt(x, y).some((unit) => this.isHovered(unit) || this.linkLabel(unit) !== '');
  }

  protected tipRows(): Array<{ label: string; value: string }> {
    const unit = this.hovered;
    if (!unit) {
      return [];
    }
    const rule = this.battalionRule(unit);
    const typeName = rule?.typeName ?? '';
    const specs = rule?.troopSpecs.join(' ') ?? '';
    return [
      { label: 'Fed', value: String(unit.id) },
      { label: 'Type', value: typeName ? `${unit.troopCode} ${typeName}` : unit.troopCode },
      { label: 'Range', value: rule?.range == null ? '—' : String(rule.range) },
      { label: 'EF', value: unit.effectiveness === null ? '—' : unit.effectiveness.toFixed(1) },
      { label: 'Order', value: String(unit.order) },
      { label: 'Formation', value: this.formationLabel(unit) || '—' },
      { label: 'TS', value: specs || '—' },
      { label: 'Headcount', value: String(unit.men) },
      { label: 'Army', value: unit.armyName },
      ...this.replayMeleeNotes(unit),
    ];
  }

  private replayMeleeNotes(unit: ReplayUnit): Array<{ label: string; value: string }> {
    const notes: Array<{ label: string; value: string }> = [];
    for (const other of this.frames[this.frameIndex]?.units ?? []) {
      if (other.side === unit.side || !orthogonalAdjacent(unit.x, unit.y, other.x, other.y)) {
        continue;
      }
      const reason = this.replayMeleeReason(unit, other);
      if (reason) {
        notes.push({ label: notes.length ? '' : 'Melee', value: `Cannot melee ${other.id}: ${reason}.` });
      }
    }
    return notes;
  }

  protected tipCombat(): Array<{ id: string; text: string }> {
    const lines: Array<{ id: string; text: string }> = [];
    const firing = this.fedList(this.fireOut);
    const fired = this.fedList(this.fireIn);
    const melee = this.fedList(this.meleeKeys);
    if (firing) {
      lines.push({ id: 'firing', text: `Firing on ${firing}` });
    }
    if (fired) {
      lines.push({ id: 'fired', text: `Fired upon by ${fired}` });
    }
    if (melee) {
      lines.push({ id: 'melee', text: `H2H with ${melee}` });
    }
    return lines;
  }

  protected family(unit: ReplayUnit): TroopFamily {
    return this.families.get(`${unit.armyName}:${unit.troopCode}`) ?? 'infantry';
  }

  protected step(delta: number): void {
    this.stopPlay();
    this.setFrame(this.frameIndex + delta);
  }

  protected togglePlay(): void {
    if (this.playing) {
      this.stopPlay();
      return;
    }
    if (this.frameIndex >= this.frames.length - 1) {
      this.setFrame(0);
    }
    this.playing = true;
    this.playTimer = setInterval(() => {
      if (this.frameIndex >= this.frames.length - 1) {
        this.stopPlay();
        this.changeDetector.markForCheck();
        return;
      }
      this.setFrame(this.frameIndex + 1);
      this.playing = true;
      this.changeDetector.markForCheck();
    }, 1000);
  }

  protected setFrame(index: number): void {
    this.frameIndex = Math.max(0, Math.min(Math.max(this.frames.length - 1, 0), index));
    this.paintFrame();
  }

  protected rangeValue(event: Event): number {
    this.stopPlay();
    return Number((event.target as HTMLInputElement).value);
  }

  protected heightColor(height: number): string {
    const stops = ['#000000', '#D7F7AE', '#6ED63A', '#1F8A3C', '#FFE14A', '#C9A04A', '#A6A6A6', '#7F7F7F', '#545454', '#2A2A2A'];
    return stops[height] ?? stops[0];
  }

  protected cellLabel(cell: MapCell): string {
    if (!this.knownHeights) {
      if (cell.token === '##' || cell.token === 'WW' || cell.token === 'bb' || cell.token === '$$' || cell.token === '**' || cell.token === '//' || cell.token === 'ii') {
        return cell.token;
      }
      return '';
    }
    const feature = cell.feature === 'open' ? '' : cell.token[0];
    if (!this.showHeightNumbers) {
      return feature;
    }
    return feature ? `${feature}${cell.height}` : String(cell.height);
  }

  private readShowHeightNumbers(): boolean {
    try {
      return localStorage.getItem('ausim.show-height-numbers') === 'on';
    } catch {
      return false;
    }
  }

  private readShowMovementPath(): boolean {
    try {
      return localStorage.getItem('ausim.show-movement-path') === 'on';
    } catch {
      return false;
    }
  }

  private storeShowMovementPath(): void {
    try {
      localStorage.setItem('ausim.show-movement-path', this.showMovementPath ? 'on' : 'off');
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }

  private storeShowHeightNumbers(): void {
    try {
      localStorage.setItem('ausim.show-height-numbers', this.showHeightNumbers ? 'on' : 'off');
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }

  private zoomWindow(): { minX: number; maxX: number; minY: number; maxY: number } | null {
    return this.isMapZoomed() ? this.zoomWindowRect : null;
  }

  private pickZoomCorner(x: number, y: number): void {
    if (x < 1 || x > 45 || y < 1 || y > 40) {
      return;
    }
    if (!this.zoomAnchor) {
      this.zoomAnchor = { x, y };
      this.zoomHover = { x, y };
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
    this.changeDetector.markForCheck();
    this.queueMapRowFit();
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

  private zoomBoxShadow(x: number, y: number): string {
    if (!this.zoomPicking || !this.zoomAnchor) {
      return '';
    }
    const hover = this.zoomHover ?? this.zoomAnchor;
    const minX = Math.min(this.zoomAnchor.x, hover.x);
    const maxX = Math.max(this.zoomAnchor.x, hover.x);
    const minY = Math.min(this.zoomAnchor.y, hover.y);
    const maxY = Math.max(this.zoomAnchor.y, hover.y);
    if (x < minX || x > maxX || y < minY || y > maxY) {
      return '';
    }
    const edges: string[] = [];
    if (y === minY) {
      edges.push('inset 0 2px 0 #c9a227');
    }
    if (y === maxY) {
      edges.push('inset 0 -2px 0 #c9a227');
    }
    if (x === minX) {
      edges.push('inset 2px 0 0 #c9a227');
    }
    if (x === maxX) {
      edges.push('inset -2px 0 0 #c9a227');
    }
    return edges.join(', ');
  }

  protected glyphIsLight(height: number): boolean {
    return height === 0 || (height >= 8 && height <= 9);
  }

  protected onZoneEdge(cell: MapCell, edge: 'n' | 's' | 'w' | 'e'): boolean {
    if ((edge === 'n' && cell.y === 1) || (edge === 's' && cell.y === 40) || (edge === 'w' && cell.x === 1) || (edge === 'e' && cell.x === 45)) {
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

  protected onStrategicPoint(x: number, y: number): boolean {
    return this.strategicPoints.some((point) => point.x === x && point.y === y);
  }

  protected strategicPointMark(x: number, y: number): string {
    const point = this.strategicPoints.find((item) => item.x === x && item.y === y);
    if (!point) {
      return '';
    }
    const holder = occupyingSide(x, y, this.frames[this.frameIndex]?.units ?? []);
    return holder ? `${strategicPointLabel(point)}:${holder}` : strategicPointLabel(point);
  }

  protected hasEntrenchment(x: number, y: number): boolean {
    return this.entrenchedKeys().has(`${x},${y}`);
  }

  protected holdLabel(): string {
    if (!this.strategicPoints.length) {
      return '';
    }
    const side = this.loadedArmySide();
    if (!side) {
      return '';
    }
    const units = this.frames[this.frameIndex]?.units ?? [];
    const held = holdCount(this.strategicPoints, units, side);
    return `Army ${side}: Hold ${held.own}/3, Taken ${held.enemy}/3`;
  }

  protected captureWinLabel(): string {
    if (!this.strategicPoints.length) {
      return '';
    }
    const win = captureWin(this.strategicPoints, this.frames[this.frameIndex]?.units ?? []);
    return win ? `Capture win ${win}` : '';
  }

  private loadedArmySide(): ArmySide | null {
    if (this.launch?.armySide === 'A' || this.launch?.armySide === 'B') {
      return this.launch.armySide;
    }
    const text = this.handoff.setupText;
    if (!text) {
      return null;
    }
    try {
      return this.turnParser.parse(text).header.army === 'Army B' ? 'B' : 'A';
    } catch {
      return null;
    }
  }

  protected meleeIllegal(x: number, y: number): boolean {
    const hover = this.hovered;
    if (!hover || !orthogonalAdjacent(hover.x, hover.y, x, y)) {
      return false;
    }
    const other = this.unitsAt(x, y).find((unit) => unit.side !== hover.side);
    if (!other) {
      return false;
    }
    return !!this.replayMeleeReason(hover, other);
  }

  private replayMeleeReason(unit: ReplayUnit, other: ReplayUnit): string | null {
    return meleeBlockReason(
      this.marchFamily(unit),
      this.marchFamily(other),
      this.rows[unit.y - 1]?.[unit.x - 1]?.feature ?? 'open',
      this.rows[other.y - 1]?.[other.x - 1]?.feature ?? 'open',
    );
  }

  private normalizeStrategicPoints(
    points: Array<{ x: number; y: number; side?: ArmySide; index?: number }>,
  ): LabeledStrategicPoint[] {
    if (points.every((point) => point.side && point.index)) {
      return points.map((point) => ({ x: point.x, y: point.y, side: point.side as ArmySide, index: point.index as number }));
    }
    const a = points.filter((point) => point.y <= 20);
    const b = points.filter((point) => point.y > 20);
    return [...labelStrategicPoints('A', a), ...labelStrategicPoints('B', b)];
  }

  protected cellShadow(cell: MapCell): string {
    const shadows: string[] = [];
    if (cell.token.startsWith('$')) {
      if (!this.isSpecial(cell.x - 1, cell.y)) {
        shadows.push('inset 3px 0 0 #000');
      }
      shadows.push('inset -3px 0 0 #000');
      if (!this.isSpecial(cell.x, cell.y - 1)) {
        shadows.push('inset 0 3px 0 #000');
      }
      shadows.push('inset 0 -3px 0 #000');
    }
    const zoom = this.zoomBoxShadow(cell.x, cell.y);
    if (zoom) {
      shadows.push(zoom);
    }
    return shadows.join(', ');
  }

  private startBattle(battle: ReplayBattle, useSetup: boolean): void {
    this.battle = battle;
    this.frames = battle.frames;
    this.frameIndex = 0;
    this.helpUnit = null;
    this.clearZoom();
    this.strategicPoints = useSetup ? this.normalizeStrategicPoints(this.launch?.strategicPoints ?? []) : [];
    this.setupEntrenchments = useSetup ? (this.launch?.entrenchments ?? []) : [];
    this.knownHeights = useSetup && !!this.launch?.mapCells?.length;
    const cells = this.knownHeights && this.launch?.mapCells ? this.launch.mapCells : this.greenMap();
    this.baseCells = cells.map((cell) => ({ ...cell }));
    this.families.clear();
    this.paintFrame();
    this.message = '';
    this.changeDetector.markForCheck();
  }

  private paintFrame(): void {
    const terrain = new Map(
      (this.frames[this.frameIndex]?.terrain ?? []).map((mark) => [`${mark.x},${mark.y}`, mark.token]),
    );
    const cells = this.baseCells.map((cell) => {
      const token = terrain.get(`${cell.x},${cell.y}`);
      if (!token) {
        return cell;
      }
      const feature = this.terrainFeature(token);
      if (!this.knownHeights) {
        return { ...cell, token, feature };
      }
      const digit = cell.token.slice(1, 2) || String(cell.height);
      return { ...cell, feature, token: `${token[0]}${digit}` };
    });
    this.rows = this.buildRows(cells);
    this.rebuildEntrenchments();
    this.rebuildUnits();
    this.rebuildAllCombat();
    this.refreshHover();
  }

  private terrainFeature(token: string): MapCell['feature'] {
    if (token === 'WW') {
      return 'woods';
    }
    if (token === 'bb') {
      return 'bush';
    }
    if (token === '##') {
      return 'village';
    }
    if (token === '**') {
      return 'water';
    }
    if (token === '//') {
      return 'pontoon';
    }
    if (token === '$$') {
      return 'special';
    }
    if (token === 'ii') {
      return 'open';
    }
    return 'open';
  }

  private entrenchedKeys(): Set<string> {
    return this.entrenched;
  }

  private rebuildEntrenchments(): void {
    this.entrenched.clear();
    for (const slot of this.setupEntrenchments) {
      this.entrenched.add(`${slot.x},${slot.y}`);
    }
    for (const mark of this.frames[this.frameIndex]?.terrain ?? []) {
      if (mark.token === 'ii') {
        this.entrenched.add(`${mark.x},${mark.y}`);
      }
    }
  }

  private rebuildUnits(): void {
    this.unitsByCell.clear();
    for (const unit of this.frames[this.frameIndex]?.units ?? []) {
      const key = `${unit.x},${unit.y}`;
      const occupants = this.unitsByCell.get(key) ?? [];
      occupants.push(unit);
      this.unitsByCell.set(key, occupants);
      const familyKey = `${unit.armyName}:${unit.troopCode}`;
      if (!this.families.has(familyKey)) {
        this.families.set(familyKey, this.troopFamily(unit));
      }
    }
  }

  private troopFamily(unit: ReplayUnit): TroopFamily {
    const rule = this.battalionRule(unit);
    if (rule && rule.no >= 41 && rule.no <= 45) {
      return 'artillery';
    }
    if (rule && rule.no >= 21 && rule.no <= 39) {
      return 'cavalry';
    }
    return 'infantry';
  }

  private marchFamily(unit: ReplayUnit): MarchFamily {
    const family = this.family(unit);
    if (family === 'cavalry' && this.battalionRule(unit)?.troopSpecs.includes('Lc')) {
      return 'light-cavalry';
    }
    return family;
  }

  private battalionRule(unit: ReplayUnit) {
    return (
      this.rules.getBattalionRuleByShortName(unit.armyName, unit.troopCode) ??
      this.rules
        .getArmyStore()
        .nations.map((nation) => this.rules.getBattalionRuleByShortName(nation.name, unit.troopCode))
        .find((item) => item !== null) ??
      null
    );
  }

  private formationLabel(unit: ReplayUnit): string {
    if (unit.troopCode.trim().toLowerCase() === 'pi' || this.family(unit) === 'artillery') {
      return 'Co';
    }
    const letter = unit.formation?.toLowerCase();
    if (letter === 'k') {
      return 'Co';
    }
    if (letter === 'l') {
      return 'Li';
    }
    if (letter === 'p') {
      return 'Sk';
    }
    if (letter === 'f') {
      return 'flight';
    }
    if (unit.formation === '#') {
      return 'square';
    }
    return unit.formation ?? '';
  }


  private greenMap(): MapCell[] {
    const cells: MapCell[] = [];
    for (let y = 1; y <= 40; y += 1) {
      for (let x = 1; x <= 45; x += 1) {
        cells.push({ x, y, token: '.2', feature: 'open', height: 2 });
      }
    }
    return cells;
  }

  private buildRows(cells: MapCell[]): MapCell[][] {
    const rows: MapCell[][] = [];
    for (let y = 1; y <= 40; y += 1) {
      rows.push(cells.filter((cell) => cell.y === y).sort((left, right) => left.x - right.x));
    }
    return rows;
  }

  private isSpecial(x: number, y: number): boolean {
    return this.rows[y - 1]?.[x - 1]?.token.startsWith('$') ?? false;
  }

  private placeTip(event: MouseEvent): void {
    const width = 200;
    const height = 280;
    const offset = 14;
    let left = event.clientX + offset;
    let top = event.clientY + offset;
    if (left + width > window.innerWidth) {
      left = event.clientX - width - offset;
    }
    if (top + height > window.innerHeight) {
      top = event.clientY - height - offset;
    }
    this.tipLeft = Math.max(8, left);
    this.tipTop = Math.max(8, top);
  }

  private unitKey(unit: ReplayUnit): string {
    return `${unit.side}:${unit.id}`;
  }

  private fedList(keys: Set<string>): string {
    return [...keys]
      .map((key) => Number(key.split(':')[1]))
      .sort((left, right) => left - right)
      .join(', ');
  }

  private combatKeys(): { firing: Set<string>; firedOn: Set<string>; melee: Set<string> } {
    if (this.combatView === 'all') {
      return { firing: this.allFiring, firedOn: this.allFiredOn, melee: this.allMelee };
    }
    return { firing: this.fireOut, firedOn: this.fireIn, melee: this.meleeKeys };
  }

  private rebuildAllCombat(): void {
    this.allFiring.clear();
    this.allFiredOn.clear();
    this.allMelee.clear();
    const units = this.frames[this.frameIndex]?.units ?? [];
    const present = new Set(units.map((unit) => this.unitKey(unit)));
    for (const unit of units) {
      const otherSide = unit.side === 'A' ? 'B' : 'A';
      for (const contact of unit.contacts) {
        const otherKey = `${otherSide}:${contact.id}`;
        if (!present.has(otherKey) || otherKey === this.unitKey(unit)) {
          continue;
        }
        if (contact.kind === 'melee') {
          if (!this.legalReplayMelee(unit, otherSide, contact.id, units)) {
            continue;
          }
          this.allMelee.add(this.unitKey(unit));
          this.allMelee.add(otherKey);
        } else {
          this.allFiring.add(this.unitKey(unit));
          this.allFiredOn.add(otherKey);
        }
      }
    }
  }

  private rebuildLinks(unit: ReplayUnit): void {
    this.fireOut.clear();
    this.fireIn.clear();
    this.meleeKeys.clear();
    const units = this.frames[this.frameIndex]?.units ?? [];
    const otherSide = unit.side === 'A' ? 'B' : 'A';
    const present = new Set(units.map((item) => this.unitKey(item)));
    const add = (bucket: Set<string>, side: ReplayUnit['side'], id: number): void => {
      const key = `${side}:${id}`;
      if (present.has(key) && key !== this.unitKey(unit)) {
        bucket.add(key);
      }
    };
    for (const contact of unit.contacts) {
      if (contact.kind === 'melee' && !this.legalReplayMelee(unit, otherSide, contact.id, units)) {
        continue;
      }
      add(contact.kind === 'melee' ? this.meleeKeys : this.fireOut, otherSide, contact.id);
    }
    for (const other of units) {
      if (other.side === unit.side) {
        continue;
      }
      for (const contact of other.contacts) {
        if (contact.id === unit.id) {
          if (contact.kind === 'melee' && !this.legalReplayMelee(unit, other.side, other.id, units)) {
            continue;
          }
          add(contact.kind === 'melee' ? this.meleeKeys : this.fireIn, other.side, other.id);
        }
      }
    }
  }

  private legalReplayMelee(unit: ReplayUnit, side: ArmySide, id: number, units: ReplayUnit[]): boolean {
    const other = units.find((item) => item.side === side && item.id === id);
    return !other || !this.replayMeleeReason(unit, other);
  }

  private refreshHover(): void {
    if (!this.hovered) {
      return;
    }
    const still = (this.frames[this.frameIndex]?.units ?? []).find(
      (unit) => unit.side === this.hovered?.side && unit.id === this.hovered?.id,
    );
    if (!still) {
      this.hovered = null;
      this.fireOut.clear();
      this.fireIn.clear();
      this.meleeKeys.clear();
      return;
    }
    this.hovered = still;
    this.rebuildLinks(still);
  }

  private stopPlay(): void {
    this.playing = false;
    if (this.playTimer !== null) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
  }
}

function replayFormationHelp(formation: string): string {
  if (formation === 'Co') {
    return 'Column (Co). The federation takes part in the battle in column.';
  }
  if (formation === 'Li') {
    return 'Line (Li). The federation takes part in the battle in line.';
  }
  if (formation === 'Sk') {
    return 'Skirmishing (Sk). The federation takes part in the battle skirmishing.';
  }
  if (formation === 'square') {
    return 'Square (Sq). The federation takes part in the battle in square.';
  }
  if (formation === 'flight') {
    return 'The federation is in flight.';
  }
  return `Formation ${formation}.`;
}
