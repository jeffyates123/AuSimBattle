import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { ReplayComponent } from './replay';
import { FederationOrder } from './models/battle';
import { BetaDataService } from './services/beta-data.service';
import { ExcelExportService } from './services/excel-export.service';
import { ReplayHandoffService } from './services/replay-handoff.service';

function openSheetChoice(fixture: { nativeElement: HTMLElement; detectChanges(): void }, id: string): void {
  (fixture.nativeElement.querySelector('#view-menu-toggle') as HTMLButtonElement).click();
  fixture.detectChanges();
  (fixture.nativeElement.querySelector(id) as HTMLButtonElement).click();
  fixture.detectChanges();
}

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('ausim.sheet-panel', 'open');
    await TestBed.configureTestingModule({
      imports: [App],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('offers a file picker when the SIM sheet is not found', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as { missingSimWarning: string | null };
    app.missingSimWarning = 'SIM Sheet v0.6-Denmark Sim 1.xlsx';
    fixture.detectChanges();
    const picker = fixture.nativeElement.querySelector('#simFile') as HTMLInputElement;
    const findFile = [...fixture.nativeElement.querySelectorAll('button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Find file'),
    ) as HTMLButtonElement | undefined;
    expect(picker?.accept).toContain('.xlsx');
    expect(findFile).toBeTruthy();
  });

  it('shows army-table values on the federation chips', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'shortName' | 'experience'): void;
      chipText(unit: { id: number; troopCode: string }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    const unit = app.selectedArmy?.units.find((item) => item.id === 9);
    expect(app.chipText(unit!)).toBe('GR');
    app.selectChipMode('experience');
    expect(app.chipText(unit!)).toBe('9');
    app.selectChipMode('shortName');
    expect(app.chipText(unit!)).toBe('GR');
    expect(fixture.nativeElement.querySelector('.chip-display-picker')).toBeNull();
    openSheetChoice(fixture, '#plan-tab');
    const labels = [...fixture.nativeElement.querySelectorAll('button')].map((button) => (button as HTMLButtonElement).textContent?.trim());
    expect(labels).toContain('Ty');
    expect(labels).toContain('EF');
    expect(labels).not.toContain('HC');
    expect(labels).not.toContain('SP');
    expect(labels).not.toContain('TS');
    const chipButtons = [...fixture.nativeElement.querySelectorAll('.chip-display-picker .chip-mode button')].map(
      (button) => (button as HTMLButtonElement).textContent?.trim(),
    );
    expect(chipButtons.slice(0, 3)).toEqual(['Ty', 'EF', 'XY']);
    const tyValue = fixture.nativeElement.querySelector('.chip-mode-value.readonly[aria-label="Type"]') as HTMLElement;
    const efValue = fixture.nativeElement.querySelector('.chip-mode-value.readonly[aria-label="Experience"]') as HTMLElement;
    expect(tyValue).toBeTruthy();
    expect(efValue).toBeTruthy();
    expect(tyValue.tagName).toBe('SPAN');
    expect(efValue.tagName).toBe('SPAN');
    expect(getComputedStyle(tyValue).fontWeight === '700' || getComputedStyle(tyValue).fontWeight === 'bold').toBe(true);
    expect(getComputedStyle(efValue).fontWeight === '700' || getComputedStyle(efValue).fontWeight === 'bold').toBe(true);
  });

  it('shows EF, Type, Men, and HC% on deploy chips', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'order'): void;
      chipText(unit: { id: number; troopCode: string; men: number | null }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string; men: number | null }> } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    openSheetChoice(fixture, '#plan-tab');
    app.selectChipMode('order');
    fixture.detectChanges();
    openSheetChoice(fixture, '#deploy-tab');
    const deployButtons = [...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')].map(
      (button) => (button as HTMLButtonElement).textContent?.trim(),
    );
    expect(deployButtons).toEqual(['EF', 'Type', 'Men', 'HC%']);
    const unit = app.selectedArmy!.units.find((item) => item.id === 9)!;
    expect(app.chipText(unit)).toBe('GR');
    expect(fixture.nativeElement.querySelector('.unit-card.own .chip-text')?.textContent?.trim()).toBeTruthy();
    (fixture.nativeElement.querySelector('.deploy-chip-picker button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(app.chipText(unit)).toBe('9');
    expect(
      [...fixture.nativeElement.querySelectorAll('.unit-card.own .chip-text')].some(
        (chip) => (chip as HTMLElement).textContent?.trim() === '9',
      ),
    ).toBe(true);
    ([...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')][2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(app.chipText(unit)).toBe(String(unit.men));
    ([...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')][3] as HTMLButtonElement).click();
    fixture.detectChanges();
    const maxGr = Math.max(...app.selectedArmy!.units.filter((item) => item.troopCode === 'GR').map((item) => item.men ?? 0));
    const hcText = `${Math.round(((unit.men ?? 0) / maxGr) * 100)}%`;
    expect(app.chipText(unit)).toBe(hcText);
    expect(
      [...fixture.nativeElement.querySelectorAll('.unit-card.own .chip-text')].some(
        (chip) => (chip as HTMLElement).textContent?.trim() === hcText,
      ),
    ).toBe(true);
    ([...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')][1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(app.chipText(unit)).toBe('GR');
    ([...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')][3] as HTMLButtonElement).click();
    fixture.detectChanges();
    openSheetChoice(fixture, '#plan-tab');
    expect(app.chipText(unit)).toBe('GR');
    expect(fixture.nativeElement.querySelector('.deploy-chip-picker')).toBeNull();
  });

  it('warns before saving a formation or pioneer order the troop type cannot use', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'formation' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      commitSelectedModeValue(mode: 'formation', event: Event): void;
      downloadSimSheet(): Promise<void>;
      hoverFed(unit: { id: number; troopCode: string }, kind: 'own' | 'enemy', event: MouseEvent): void;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      sheetView: 'header' | 'deploy' | 'plan';
      orderWarning: string[] | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    app.sheetView = 'deploy';
    fixture.detectChanges();
    const click = new MouseEvent('click');
    app.selectChipMode('formation');
    app.onPaletteUnitClick(click, 9);
    const input = document.createElement('input');
    input.value = '3';
    app.commitSelectedModeValue('formation', { target: input } as unknown as Event);
    await app.downloadSimSheet();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('cannot use skirmish');
    expect(text).toContain('Save anyway');

    const err = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Err',
    ) as HTMLButtonElement;
    const cmd = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Cmd',
    ) as HTMLButtonElement;
    const tips = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Tips',
    ) as HTMLButtonElement;
    expect(err).toBeTruthy();
    expect(cmd.nextElementSibling?.nextElementSibling?.nextElementSibling?.nextElementSibling).toBe(err);
    expect(err.getAttribute('aria-pressed')).toBe('true');
    expect(tips.getAttribute('aria-pressed')).toBe('false');
    expect(fixture.nativeElement.querySelector('.unit-card.own.save-error')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.unit-card.own.save-error .save-error-mark')).toBeTruthy();

    const unit = app.selectedArmy!.units.find((item) => item.id === 9)!;
    app.hoverFed(unit, 'own', new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.unit-tip')?.textContent).toContain('cannot use skirmish');
  });

  it('shows the collection path after Save SIM', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      downloadSimSheet(): Promise<void>;
      saveDespiteOrderWarnings(): Promise<void>;
      sheetView: 'header' | 'deploy' | 'plan';
      exportError: string;
    };
    const beta = TestBed.inject(BetaDataService);
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(beta, 'saveCollectionSheet').mockResolvedValue({
      ok: true,
      error: null,
      path: 'C:\\code\\AuSimBattle\\Austerlitz-Sim-Battle-Turns\\124_D\\124D0113_Sim196_S.xlsx',
    });
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'exportSetup').mockResolvedValue(new ArrayBuffer(8));
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    app.sheetView = 'plan';
    fixture.detectChanges();
    await app.downloadSimSheet();
    await app.saveDespiteOrderWarnings();
    fixture.detectChanges();
    const notice = fixture.nativeElement.querySelector('[aria-label="File saved"]') as HTMLElement | null;
    expect(notice?.textContent).toContain('SIM sheet saved to C:\\code\\AuSimBattle\\Austerlitz-Sim-Battle-Turns\\124_D\\124D0113_Sim196_S.xlsx');
  });

  it('saves an opponent SIM sheet when the other army has deployments', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      downloadSimSheet(): Promise<void>;
      saveDespiteOrderWarnings(): Promise<void>;
    };
    const saved: string[] = [];
    vi.spyOn(TestBed.inject(BetaDataService), 'saveCollectionSheet').mockImplementation(async (_folder, fileName) => {
      saved.push(fileName);
      return {
        ok: true,
        error: null,
        path: `C:\\code\\AuSimBattle\\Austerlitz-Sim-Battle-Turns\\124_D\\${fileName}`,
      };
    });
    vi.spyOn(TestBed.inject(ExcelExportService), 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(TestBed.inject(ExcelExportService), 'exportSetup').mockResolvedValue(new ArrayBuffer(8));
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');
    app.onArmySelected('Army B');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 20, 31);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    await app.downloadSimSheet();
    await app.saveDespiteOrderWarnings();
    fixture.detectChanges();
    expect(saved).toEqual(['124D0113_Sim196_S.xlsx', '124D0113_Sim196_S_saved_opponent_do_not_send.xlsx']);
    expect(fixture.nativeElement.querySelector('[aria-label="File saved"]')?.textContent).toContain('124D0113_Sim196_S_saved_opponent_do_not_send.xlsx');
  });

  it('loads an opponent SIM sheet on setup when no replay exists', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number }; kind: 'own' | 'enemy' }>;
      statusMessage: string;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'matchingOpponentFileNames').mockResolvedValue(['124D0113_Sim196_S_Opp.xlsx']);
    vi.spyOn(excel, 'readWorkbook').mockResolvedValue(new ArrayBuffer(8));
    vi.spyOn(excel, 'readSetup').mockResolvedValue({
      army: 'B',
      generalFederation: null,
      processDate: null,
      placements: [{ id: 1, x: 20, y: 31 }],
      federationOrders: [],
      fortressEntrenchments: [],
    });
    vi.spyOn(TestBed.inject(BetaDataService), 'findTurnFile').mockResolvedValue(null);
    TestBed.inject(ReplayHandoffService).clearResults();
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    await vi.waitFor(() => {
      expect(app.cellChips(20, 31).some((chip) => chip.kind === 'enemy' && chip.unit.id === 1)).toBe(true);
    });
    expect(app.statusMessage).toContain('124D0113_Sim196_S_Opp.xlsx');
  });

  it('loads the replay opponent deployment when both a replay and an opponent SIM exist', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number; troopCode: string }; kind: 'own' | 'enemy' }>;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'matchingOpponentFileNames').mockResolvedValue(['124D0113_Sim196_S_Opp.xlsx']);
    vi.spyOn(excel, 'readWorkbook').mockResolvedValue(new ArrayBuffer(8));
    vi.spyOn(excel, 'readSetup').mockResolvedValue({
      army: 'B',
      generalFederation: null,
      processDate: null,
      placements: [{ id: 1, x: 20, y: 31 }],
      federationOrders: [],
      fortressEntrenchments: [],
    });
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    vi.spyOn(TestBed.inject(BetaDataService), 'findTurnFile').mockResolvedValue({ fileName: '124D0213.txt', turnText: results });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    expect(app.cellChips(35, 34).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Ha')).toBe(true);
    expect(app.cellChips(20, 31).some((chip) => chip.kind === 'enemy' && chip.unit.id === 1)).toBe(false);
  });

  it('saves the SIM sheet to the folder chosen by Save SIM as', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      saveSimSheetAs(): Promise<void>;
      saveDespiteOrderWarnings(): Promise<void>;
    };
    const excel = TestBed.inject(ExcelExportService);
    const written: string[] = [];
    vi.spyOn(excel, 'pickSaveFile').mockResolvedValue({
      kind: 'handle',
      handle: {
        name: 'Denmark-orders.xlsx',
        createWritable: async () => ({
          write: async () => undefined,
          close: async () => undefined,
        }),
      } as unknown as FileSystemFileHandle,
    });
    vi.spyOn(excel, 'writePickedFile').mockImplementation(async (_handle, _data, fileName) => {
      written.push(fileName);
    });
    vi.spyOn(excel, 'exportSetup').mockResolvedValue(new ArrayBuffer(8));
    const saveCollection = vi.spyOn(TestBed.inject(BetaDataService), 'saveCollectionSheet');
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    await app.saveSimSheetAs();
    await app.saveDespiteOrderWarnings();
    fixture.detectChanges();
    expect(written).toEqual(['Denmark-orders.xlsx']);
    expect(saveCollection).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[aria-label="File saved"]')?.textContent).toContain(
      'SIM sheet saved as Denmark-orders.xlsx in the folder you chose.',
    );
  });

  it('marks the deployed commander, shows influence, and warns if the commander is not deployed', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      downloadSimSheet(): Promise<void>;
      header: { generalFederation: number | null } | null;
      orderWarning: string[] | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    await app.downloadSimSheet();
    fixture.detectChanges();
    expect(app.orderWarning?.join(' ')).toContain('commander is not deployed');

    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, 11, 1);
    if (app.header) {
      app.header.generalFederation = 1;
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.commander-stars')).toBeTruthy();

    const chip = fixture.nativeElement.querySelector('.unit-card.own[data-unit-id="9"]') as HTMLElement;
    chip.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.commander-stars')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.commander-influence-boundary')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.commander-influence').length).toBe(0);
    const shell = fixture.nativeElement.querySelector('.app-shell') as HTMLElement;
    const cellH = Number.parseFloat(shell.style.getPropertyValue('--cell-h'));
    const viewBox = fixture.nativeElement.querySelector('svg.range-overlay')?.getAttribute('viewBox') ?? '';
    expect(Number(viewBox.split(' ')[3])).toBe(cellH * 41 + 2);

    const cmd = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Cmd',
    ) as HTMLButtonElement;
    expect(cmd).toBeTruthy();
    expect(cmd.getAttribute('aria-pressed')).toBe('true');
    const tips = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Tips',
    ) as HTMLButtonElement;
    expect(tips.nextElementSibling).toBe(cmd);
    cmd.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.commander-influence-boundary')).toBeNull();
    cmd.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.commander-influence-boundary')).toBeTruthy();

    const hide = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Hide',
    ) as HTMLButtonElement;
    hide.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.commander-influence').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelector('.commander-influence-boundary')).toBeNull();
  });

  it('attaches the general from a single federation menu and shows command EF uplift', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      attachGeneralToFederation(): void;
      canAttachGeneral(): boolean;
      selectChipMode(mode: 'experience' | 'destination1' | 'xy'): void;
      writeCoordinate(unitId: number, mode: 'destination1', coord: { x: number; y: number } | null): void;
      hoverFed(unit: { id: number; troopCode: string }, kind: 'own', event: MouseEvent): void;
      toggleTips(): void;
      chipText(unit: { id: number; troopCode: string; effectiveness: number | null }): string;
      header: { generalFederation: number | null } | null;
      selectedArmy: { units: Array<{ id: number; troopCode: string; effectiveness: number | null }> } | null;
      sheetFedNo: Map<number, number>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, 11, 1);
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 11, 2);
    fixture.detectChanges();

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    fixture.detectChanges();
    expect(app.canAttachGeneral()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Attach General to this Federation');
    app.attachGeneralToFederation();
    fixture.detectChanges();
    expect(app.header?.generalFederation).toBe(app.sheetFedNo.get(9));
    expect(fixture.nativeElement.querySelector('.commander-stars')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.unit-card.own[data-unit-id="9"] .commander-chip-star')).toBeTruthy();

    app.writeCoordinate(9, 'destination1', { x: 14, y: 4 });
    app.selectChipMode('destination1');
    fixture.detectChanges();
    const movedChip = fixture.nativeElement.querySelector('.unit-card.own[data-unit-id="9"]') as HTMLElement;
    const movedCell = movedChip.closest('.cell') as HTMLElement;
    expect(movedCell.querySelector('.commander-stars')).toBeTruthy();
    expect(movedChip.querySelector('.commander-chip-star')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.commander-stars').length).toBe(1);
    movedChip.click();
    fixture.detectChanges();
    const d1Influence = fixture.nativeElement.querySelector('.commander-influence-boundary')?.getAttribute('d') ?? '';
    expect(d1Influence.length).toBeGreaterThan(0);
    app.selectChipMode('xy');
    fixture.detectChanges();
    const xyChip = fixture.nativeElement.querySelector('.unit-card.own[data-unit-id="9"]') as HTMLElement;
    xyChip.click();
    fixture.detectChanges();
    const xyInfluence = fixture.nativeElement.querySelector('.commander-influence-boundary')?.getAttribute('d') ?? '';
    expect(xyInfluence.length).toBeGreaterThan(0);
    expect(d1Influence).not.toBe(xyInfluence);

    app.selectChipMode('experience');
    fixture.detectChanges();
    const commander = app.selectedArmy!.units.find((unit) => unit.id === 9)!;
    const influenced = app.selectedArmy!.units.find((unit) => unit.id === 1)!;
    expect(app.chipText(commander)).toBe(String(Math.round(commander.effectiveness ?? 0)));
    expect(app.chipText(influenced)).toBe(`${Math.round(influenced.effectiveness ?? 0) + 1}*`);

    app.writeCoordinate(9, 'destination1', { x: 20, y: 8 });
    app.selectChipMode('destination1');
    fixture.detectChanges();
    expect(app.chipText(influenced)).toBe(String(Math.round(influenced.effectiveness ?? 0)));
    app.selectChipMode('xy');
    fixture.detectChanges();

    app.toggleTips();
    app.hoverFed(influenced, 'own', new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.unit-tip')?.textContent).toContain(`${Math.round(influenced.effectiveness ?? 0) + 1}*`);
    expect(fixture.nativeElement.querySelector('.unit-tip')?.textContent).not.toContain('+1');
  });

  it('edits a start-attack value and paints it onto empty federations', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'startAttack' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order'): void;
      chipModeMenu: { unitId: number; group?: boolean } | null;
      chipDisplayMode: string;
      confirmValueEntry(event: Event): void;
      keepEnteredValue(): void;
      paintValueToAll(): void;
      paintValueToSameType(): void;
      chooseChoiceValue(value: number): void;
      chipText(unit: { id: number }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      valueEntry: { draft: string; error: string; mode?: string; forOrder?: number } | null;
      valueAction: { unitId: number; mode: string; value: number; fresh?: boolean } | null;
      federationOrders: Map<number, FederationOrder>;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.selectChipMode('startAttack');
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 1);
    expect(app.valueEntry).toBeTruthy();
    app.valueEntry!.draft = '0';
    app.confirmValueEntry(new Event('submit'));
    const first = app.selectedArmy!.units[0];
    expect(app.valueAction?.value).toBe(0);
    expect(app.chipText(first)).toBe('');
    app.keepEnteredValue();
    expect(app.chipText(first)).toBe('0');

    app.onPaletteUnitClick(click, 1);
    expect(app.valueAction?.value).toBe(0);
    app.paintValueToAll();
    expect(app.selectedArmy!.units.every((unit) => app.chipText(unit) === '0')).toBe(true);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 1, 'own');
    expect(app.chipModeMenu).toEqual(expect.objectContaining({ unitId: 1 }));
    expect(app.chipText(first)).toBe('0');
    app.chipModeMenu = null;

    app.onChipContextMenu(new MouseEvent('contextmenu'), 2, 'own');
    app.chooseChipModeMenu('order');
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 2, mode: 'order' }));
    app.chooseChoiceValue(7);
    expect(app.statusMessage).toContain('not a valid order');

    app.chooseChoiceValue(11);
    expect(app.federationOrders.get(2)?.primary.order).toBe(11);
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 2, mode: 'additionalOrder', forOrder: 11 }));
    app.chooseChoiceValue(0);
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 2, mode: 'formation' }));
    expect(app.valueAction).toBeNull();
    expect(app.federationOrders.get(2)?.primary.additionalOrder).toBe(0);
    expect(app.chipDisplayMode).toBe('startAttack');
    const second = app.selectedArmy!.units.find((unit) => unit.id === 2)!;
    expect(app.chipText(second)).toBe('0');
  });

  it('keeps battalion group read-only', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'battalionGroup'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      chipText(unit: { id: number }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      valueEntry: { draft: string } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.selectChipMode('battalionGroup');
    const click = new MouseEvent('click');
    const text = (id: number) => app.chipText(app.selectedArmy!.units.find((unit) => unit.id === id)!);
    app.onPaletteUnitClick(click, 1);
    expect(app.valueEntry).toBeNull();
    expect(text(1)).toBe('');
  });

  it('assigns the next federation number on first placement and clears it when removed', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      selectChipMode(mode: 'shortName' | 'fedNo' | 'battalionGroup' | 'xy'): void;
      chipText(unit: { id: number }): string;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const text = (id: number) => app.chipText(app.selectedArmy!.units.find((unit) => unit.id === id)!);

    app.selectChipMode('battalionGroup');
    expect(text(9)).toBe('');
    expect(text(1)).toBe('');
    app.selectChipMode('shortName');

    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.selectChipMode('fedNo');
    expect(text(9)).toBe('1');
    expect(text(1)).toBe('2');
    app.selectChipMode('battalionGroup');
    expect(text(9)).toBe('9');
    expect(text(1)).toBe('1');

    app.onChipClick(click, 9, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(app.federationOrders.has(9)).toBe(false);
    app.selectChipMode('fedNo');
    expect(text(9)).toBe('');

    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 4);
    app.onCellClick(click, zone.minX, zone.minY);
    app.selectChipMode('fedNo');
    expect(text(4)).toBe('3');
    expect(app.federationOrders.get(4)?.battalionGroup).toBe(4);
  });

  it('sets destination 1 inside the setup area and advances to the next federation', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'destination1'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      highlightedFederationId: number | null;
      federationOrders: Map<number, FederationOrder>;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    for (const [id, column] of [
      [1, 0],
      [2, 1],
      [4, 2],
    ] as const) {
      app.onPaletteUnitClick(click, id);
      app.onCellClick(click, zone.minX + column, zone.minY + 1);
    }
    app.selectChipMode('destination1');
    app.onPaletteUnitClick(click, 1);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '1' } },
      2,
      20,
    );
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: 2, y: 20 });
    expect(app.highlightedFederationId).toBeNull();
    app.onPaletteUnitClick(click, 1);
    const d1x = zone.minX + 4;
    const d1y = zone.minY + 2;
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '1' } },
      d1x,
      d1y,
    );
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: d1x, y: d1y });
    expect(app.cellChips(d1x, d1y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.highlightedFederationId).toBeNull();
    const nextX = zone.minX + 5;
    const nextY = zone.minY + 3;
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '2' } },
      nextX,
      nextY,
    );
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: nextX, y: nextY });
    expect(app.highlightedFederationId).toBeNull();
  });

  it('still places federations by drag or click while a destination mode is selected', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      chipDragEnabled(unit: { id: number }): boolean;
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      statusMessage: string;
      warningMessage: string | null;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const unit = (id: number) => app.selectedArmy!.units.find((item) => item.id === id)!;

    for (const mode of ['destination1', 'destination2', 'altDestination1', 'altDestination2'] as const) {
      app.selectChipMode(mode);
      expect(app.chipDragEnabled(unit(3))).toBe(true);
    }

    app.selectChipMode('destination2');
    app.onPaletteUnitClick(click, 5);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    expect(app.placements.get(5)).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.federationOrders.get(5)?.start).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.federationOrders.get(5)?.primary.destination2).toEqual({ x: null, y: null });

    app.selectChipMode('destination1');
    app.onPaletteUnitClick(click, 7);
    app.onCellClick(click, 2, 20);
    expect(app.placements.has(7)).toBe(false);
    expect(app.federationOrders.get(7)?.primary.destination1).toBeUndefined();
    expect(app.warningMessage).toContain('This is not allowed.');
    expect(app.warningMessage).toContain('setup area');
    app.warningMessage = null;

    app.selectChipMode('destination2');
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX, zone.minY);
    expect(app.placements.get(3)).toEqual({ x: zone.minX, y: zone.minY });

    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 7);
    app.onCellClick(click, 2, 20);
    expect(app.placements.has(7)).toBe(false);
    expect(app.statusMessage).toContain('This is not allowed.');
    expect(app.statusMessage).toContain('setup area');

    app.selectChipMode('destination2');
    app.onPaletteUnitClick(click, 3);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '3' } },
      2,
      20,
    );
    expect(app.federationOrders.get(3)?.primary.destination2).toEqual({ x: 2, y: 20 });
    expect(app.placements.get(3)).toEqual({ x: zone.minX, y: zone.minY });

    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '8' } },
      zone.minX + 2,
      zone.minY,
    );
    expect(app.placements.get(8)).toEqual({ x: zone.minX + 2, y: zone.minY });
  });

  it('drags a placed federation to a new square in any mode, and to a destination in destination mode', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'destination1' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      chipDragEnabled(unit: { id: number }): boolean;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      highlightedFederationId: number | null;
      isLastPlaced(unitId: number): boolean;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const unit = app.selectedArmy!.units.find((item) => item.id === 6)!;
    app.onPaletteUnitClick(click, 6);
    app.onCellClick(click, zone.minX, zone.minY);
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });

    app.selectChipMode('order');
    expect(app.chipDragEnabled(unit)).toBe(true);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '6' } },
      zone.minX + 3,
      zone.minY,
    );
    expect(app.placements.get(6)).toEqual({ x: zone.minX + 3, y: zone.minY });
    expect(app.highlightedFederationId).toBeNull();
    expect(app.isLastPlaced(6)).toBe(false);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '8' } },
      zone.minX + 1,
      zone.minY,
    );
    expect(app.placements.get(8)).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.isLastPlaced(8)).toBe(true);
    expect(app.highlightedFederationId).toBe(8);

    app.selectChipMode('destination1');
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '6' } },
      3,
      18,
    );
    expect(app.federationOrders.get(6)?.primary.destination1).toEqual({ x: 3, y: 18 });
    expect(app.federationOrders.get(6)?.primary.order).toBe(0);
    expect(app.federationOrders.get(6)?.primary.formation).toBe(1);
    expect(app.cellChips(3, 18).some((chip) => chip.unit.id === 6)).toBe(true);
    app.selectChipMode('order');
    expect(app.cellChips(3, 18).some((chip) => chip.unit.id === 6)).toBe(true);
    expect(app.cellChips(zone.minX, zone.minY).some((chip) => chip.unit.id === 6)).toBe(false);
  });

  it('drags a selected map group by the same offset', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy' | 'destination1' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      onCellDragOver(event: DragEvent, x: number, y: number): void;
      undoLastOrderChange(): void;
      onUnitDragStart(event: DragEvent, unitId: number): void;
      onUnitDragEnd(event?: DragEvent): void;
      inMapFederationGroup(unitId: number, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number; maxY: number }; B: { minX: number; minY: number; maxY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      warningMessage: string | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const shift = new MouseEvent('click', { shiftKey: true });
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);

    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 1, zone.minY);
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);
    fixture.detectChanges();
    const draggedChip = fixture.nativeElement.querySelector('.cell-chips .unit-card.own[data-unit-id="1"]') as HTMLElement;
    const dragImages: Element[] = [];
    app.onUnitDragStart(
      {
        shiftKey: false,
        currentTarget: draggedChip,
        clientX: draggedChip.getBoundingClientRect().left + 4,
        clientY: draggedChip.getBoundingClientRect().top + 4,
        dataTransfer: {
          setData() {},
          effectAllowed: 'move',
          setDragImage(image: Element) {
            dragImages.push(image);
          },
        },
      } as unknown as DragEvent,
      1,
    );
    expect(dragImages).toHaveLength(1);
    expect(dragImages[0].querySelectorAll('.unit-card.own')).toHaveLength(2);
    expect([...dragImages[0].querySelectorAll('.chip-text')].map((node) => node.textContent?.trim()).sort()).toEqual(
      [...fixture.nativeElement.querySelectorAll('.cell-chips .unit-card.own.range-selected .chip-text')]
        .map((node) => (node as HTMLElement).textContent?.trim())
        .sort(),
    );
    app.onUnitDragEnd();
    expect(fixture.nativeElement.querySelector('.group-drag-preview')).toBeNull();
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '1' } },
      zone.minX,
      zone.minY + 2,
    );
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY + 2 });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY + 2 });
    expect(app.placements.get(3)).toEqual({ x: zone.minX + 2, y: zone.minY });
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.inMapFederationGroup(2, 'own')).toBe(false);
    expect(app.statusMessage).toBe('Moved 2 federations.');

    app.undoLastOrderChange();
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY });

    app.onChipClick(click, 1, 'own');
    app.onChipClick(new MouseEvent('click', { ctrlKey: true }), 2, 'own');
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '1' } },
      zone.minX,
      zone.maxY + 1,
    );
    expect(app.warningMessage).toContain('outside setup area');
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);

    app.selectChipMode('destination1');
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '1' } },
      zone.minX + 3,
      zone.minY + 1,
    );
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: zone.minX + 3, y: zone.minY + 1 });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: zone.minX + 4, y: zone.minY + 1 });
    expect(app.federationOrders.get(3)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.inMapFederationGroup(2, 'own')).toBe(false);
    expect(app.statusMessage).toBe('Set Destination 1 for 2 federations.');
  });

  it('clears federation selection when the next click is a square with no federation', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'order' | 'destination1'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onCellMouseEnter(event: MouseEvent, x: number, y: number): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      onCellDrop(event: { preventDefault(): void; shiftKey?: boolean; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      chipDragEnabled(unit: { id: number }): boolean;
      cellShadow(cell: { x: number; y: number; token: string; feature: 'open'; height: number }): string;
      inMapFederationGroup(unitId: number, kind: 'own' | 'enemy'): boolean;
      isMapSelectStart(unitId: number, kind: 'own' | 'enemy'): boolean;
      cancelEntrenchmentOnClickElsewhere(event: MouseEvent): void;
      selectedArmy: { units: Array<{ id: number }> } | null;
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      warningMessage: string | null;
      highlightedFederationId: number | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 6);
    app.onCellClick(click, zone.minX, zone.minY);

    app.selectChipMode('order');
    app.onPaletteUnitClick(click, 7);
    app.onCellClick(click, zone.minX + 2, zone.minY);
    app.onChipClick(click, 6, 'own');
    expect(app.isMapSelectStart(6, 'own')).toBe(true);
    const shift = new MouseEvent('click', { shiftKey: true });
    const unit = app.selectedArmy!.units.find((item) => item.id === 6)!;
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Shift' }));
    expect(app.chipDragEnabled(unit)).toBe(false);
    app.onCellMouseEnter(shift, zone.minX + 2, zone.minY);
    const plain = (x: number, y: number) => ({ x, y, token: '.', feature: 'open' as const, height: 1 });
    expect(app.cellShadow(plain(zone.minX, zone.minY))).toContain('inset 0 3px 0 #fff');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.inMapFederationGroup(6, 'own')).toBe(true);
    expect(app.inMapFederationGroup(7, 'own')).toBe(true);
    app.onDeployPreviewKey(new KeyboardEvent('keyup', { key: 'Shift' }));
    expect(app.chipDragEnabled(unit)).toBe(true);
    app.cancelEntrenchmentOnClickElsewhere(new MouseEvent('click'));

    app.onChipClick(click, 6, 'own');
    expect(app.isMapSelectStart(6, 'own')).toBe(true);
    app.onCellClick(click, zone.minX + 4, zone.minY + 1);
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.isMapSelectStart(6, 'own')).toBe(false);
    expect(app.highlightedFederationId).toBeNull();
    expect(app.statusMessage).toBe('Selection cleared.');

    app.onChipClick(click, 6, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    expect(app.inMapFederationGroup(6, 'own')).toBe(true);
    expect(app.inMapFederationGroup(7, 'own')).toBe(true);
    app.onCellClick(click, zone.minX + 4, zone.minY + 1);
    expect(app.inMapFederationGroup(6, 'own')).toBe(false);
    expect(app.inMapFederationGroup(7, 'own')).toBe(false);
    expect(app.highlightedFederationId).toBeNull();
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.statusMessage).toBe('Selection cleared.');

    app.onChipClick(click, 6, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    app.onCellDrop(
      { preventDefault() {}, shiftKey: true, dataTransfer: { getData: () => '6' } },
      zone.minX + 4,
      zone.minY,
    );
    expect(app.placements.get(6)).toEqual({ x: zone.minX + 4, y: zone.minY });
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '6' } },
      zone.minX,
      zone.minY,
    );
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });

    app.onChipClick(click, 6, 'own');
    app.selectChipMode('destination1');
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => '6' } },
      2,
      20,
    );
    expect(app.placements.get(6)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.federationOrders.get(6)?.primary.destination1).toEqual({ x: 2, y: 20 });
    expect(app.federationOrders.get(6)?.start).toEqual({ x: zone.minX, y: zone.minY });
  });

  it('keeps a placed chip on its start coordinate until a destination is shown', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'order' | 'shortName' | 'destination1' | 'destination2'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      chipIsFallback(unit: { id: number }, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const x = zone.minX;
    const y = zone.minY + 1;
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, x, y);
    expect(app.federationOrders.get(1)?.start).toEqual({ x, y });
    expect(app.federationOrders.get(1)?.primary.order).toBe(0);
    expect(app.federationOrders.get(1)?.primary.formation).toBe(1);
    app.selectChipMode('order');
    expect(app.cellChips(x, y).some((chip) => chip.unit.id === 1)).toBe(true);
    const orderRow = app.federationOrders.get(1)!;
    orderRow.primary.destination2 = { x: 4, y: 22 };
    app.selectChipMode('destination2');
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(x, y).some((chip) => chip.unit.id === 1)).toBe(false);
    app.selectChipMode('shortName');
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(true);
    app.selectChipMode('order');
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(true);
    app.selectChipMode('destination1');
    expect(app.cellChips(x, y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(false);
    expect(app.chipIsFallback(app.selectedArmy!.units.find((unit) => unit.id === 1)!, 'own')).toBe(true);
    app.selectChipMode('xy');
    expect(app.cellChips(x, y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(false);
  });

  it('shows a Pioneer D1 without a nearby federation that only has that square as AD1', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'xy' | 'destination1' | 'altDestination1'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      federationOrders: Map<number, FederationOrder>;
      highlightedFederationId: number | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army B');
    const pioneer = app.selectedArmy?.units.find((unit) => unit.troopCode.trim().toLowerCase() === 'pi');
    const other = app.selectedArmy?.units.find((unit) => unit.id !== pioneer?.id);
    expect(pioneer).toBeTruthy();
    expect(other).toBeTruthy();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const pioneerStart = { x: zone.minX, y: zone.minY + 1 };
    const otherStart = { x: zone.minX + 1, y: zone.minY + 1 };
    const shared = { x: zone.minX + 3, y: zone.minY + 2 };
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, pioneer!.id);
    app.onCellClick(click, pioneerStart.x, pioneerStart.y);
    app.onPaletteUnitClick(click, other!.id);
    app.onCellClick(click, otherStart.x, otherStart.y);
    app.federationOrders.get(pioneer!.id)!.primary.destination1 = { x: shared.x, y: shared.y };
    app.federationOrders.get(other!.id)!.alternative.destination1 = { x: shared.x, y: shared.y };

    app.selectChipMode('altDestination1');
    expect(app.cellChips(shared.x, shared.y).some((chip) => chip.unit.id === other!.id)).toBe(true);
    app.selectChipMode('destination1');
    expect(app.cellChips(shared.x, shared.y).some((chip) => chip.unit.id === pioneer!.id)).toBe(true);
    expect(app.cellChips(shared.x, shared.y).some((chip) => chip.unit.id === other!.id)).toBe(false);
    expect(app.cellChips(otherStart.x, otherStart.y).some((chip) => chip.unit.id === other!.id)).toBe(true);
    expect(app.federationOrders.get(other!.id)?.primary.destination1).toEqual({ x: null, y: null });

    app.onChipClick(click, pioneer!.id, 'own');
    expect(app.highlightedFederationId).toBe(pioneer!.id);
  });

  it('shows a blank AD1 on D2 with a faded chip', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      chipIsFallback(unit: { id: number }, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      federationOrders: Map<number, FederationOrder>;
      highlightedFederationId: number | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army B');
    const line = app.selectedArmy?.units.find((unit) => unit.troopCode.trim().toLowerCase() === 'ln');
    expect(line).toBeTruthy();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const start = { x: zone.minX, y: zone.minY + 1 };
    const d1 = { x: zone.minX + 2, y: zone.minY + 2 };
    const d2 = { x: zone.minX + 1, y: zone.minY };
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, line!.id);
    app.onCellClick(click, start.x, start.y);
    const orderRow = app.federationOrders.get(line!.id)!;
    orderRow.primary.order = 0;
    orderRow.primary.destination1 = { x: d1.x, y: d1.y };
    orderRow.primary.destination2 = { x: d2.x, y: d2.y };
    orderRow.alternative.order = 0;
    orderRow.alternative.destination1 = { x: null, y: null };
    orderRow.alternative.destination2 = { x: null, y: null };

    app.onChipClick(click, line!.id, 'own');
    app.selectChipMode('destination2');
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === line!.id)).toBe(true);
    expect(app.chipIsFallback(line!, 'own')).toBe(false);
    app.selectChipMode('altDestination1');
    expect(app.highlightedFederationId).toBe(line!.id);
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === line!.id)).toBe(true);
    expect(app.cellChips(start.x, start.y).some((chip) => chip.unit.id === line!.id)).toBe(false);
    expect(app.cellChips(d1.x, d1.y).some((chip) => chip.unit.id === line!.id)).toBe(false);
    expect(app.chipIsFallback(line!, 'own')).toBe(true);
    expect(app.statusMessage).toBe(`No AD1, showing D2 ${d2.x}/${d2.y}.`);
    expect(app.federationOrders.get(line!.id)?.alternative.destination1).toEqual({ x: null, y: null });

    fixture.detectChanges();
    const faded = [...fixture.nativeElement.querySelectorAll('.unit-card.own.fallback-coord')];
    expect(faded.length).toBeGreaterThan(0);

    app.selectChipMode('altDestination2');
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === line!.id)).toBe(true);
    expect(app.chipIsFallback(line!, 'own')).toBe(true);
  });

  it('keeps a blank D1 on XY even when D2 is filled', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      chipIsFallback(unit: { id: number }, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const start = { x: zone.minX, y: zone.minY + 1 };
    const d2 = { x: zone.minX + 2, y: zone.minY };
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, start.x, start.y);
    const orderRow = app.federationOrders.get(1)!;
    orderRow.primary.destination2 = { x: d2.x, y: d2.y };
    const unit = app.selectedArmy!.units.find((item) => item.id === 1)!;

    app.selectChipMode('destination1');
    expect(app.cellChips(start.x, start.y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === 1)).toBe(false);
    expect(app.chipIsFallback(unit, 'own')).toBe(true);

    app.selectChipMode('destination2');
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.chipIsFallback(unit, 'own')).toBe(false);

    app.selectChipMode('altDestination1');
    expect(app.cellChips(d2.x, d2.y).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.chipIsFallback(unit, 'own')).toBe(true);
  });

  it('should render the load button before a turn is opened', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const labels = Array.from(compiled.querySelectorAll('button')).map((button) => button.textContent?.trim() ?? '');
    expect(labels).toContain('Load Turn');
    expect(labels).not.toContain('Load Setup');
    expect(labels).not.toContain('Load Replay');
    expect(labels).toContain('Replay');
    const emptyReplay = [...compiled.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Replay',
    ) as HTMLButtonElement;
    expect(emptyReplay.disabled).toBe(true);
    expect(labels).not.toContain('Help');
    expect(compiled.querySelector('.session-bar')).toBeNull();
  });

  it('loads a setup-only turn at once and asks when the file holds setup and replay', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      chooseTurnKind(kind: 'setup' | 'replay'): Promise<void>;
      parsedTurn: unknown;
      turnKindChoice: { fileName: string } | null;
    };
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    await app.onTurnFileSelected({
      target: { files: [new File([setup], '124D0113.txt', { type: 'text/plain' })], value: '' },
    } as unknown as Event);
    fixture.detectChanges();
    expect(app.turnKindChoice).toBeNull();
    expect(app.parsedTurn).toBeTruthy();

    const both = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    await app.onTurnFileSelected({
      target: { files: [new File([both], '124D0213.txt', { type: 'text/plain' })], value: '' },
    } as unknown as Event);
    fixture.detectChanges();
    expect(app.turnKindChoice?.fileName).toBe('124D0213.txt');
    expect(fixture.nativeElement.textContent).toContain('Do you want setup SIM for this turn or Replay SIM from last turn');
    await app.chooseTurnKind('setup');
    fixture.detectChanges();
    expect(app.turnKindChoice).toBeNull();
    expect(app.parsedTurn).toBeTruthy();
  });

  it('loads a replay-only turn from Load Turn', async () => {
    const fixture = TestBed.createComponent(ReplayComponent);
    const replay = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      battle: { battleNo: number } | null;
      turnKindChoice: unknown;
    };
    const setup = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    vi.spyOn(TestBed.inject(BetaDataService), 'findSetupFile').mockResolvedValue({ fileName: '124D0213.txt', turnText: setup });
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/124_D/124D0313_R.txt'), 'utf8');
    await replay.onTurnFileSelected({
      target: { files: [new File([results], '124D0313_R.txt', { type: 'text/plain' })], value: '' },
    } as unknown as Event);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(replay.turnKindChoice).toBeNull();
    expect(replay.battle?.battleNo).toBe(201);
    const labels = [...fixture.nativeElement.querySelectorAll('button')].map((button) => (button as HTMLButtonElement).textContent?.trim());
    expect(labels).toContain('Load Turn');
    expect(labels).not.toContain('Load Setup');
    expect(labels).not.toContain('Load Replay');
  });

  it('keeps a second turn load from scanning every federation on every cell', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      rows: Array<Array<{ x: number; y: number }>>;
      selectedArmy: { units: Array<{ id: number }> } | null;
      federationOrders: Map<unknown, FederationOrder>;
      layoutRevision: number;
      parseError: string;
      placements: Map<number, { x: number; y: number }>;
      selectChipMode(mode: 'xy'): void;
    };
    const openTurn = async (name: string) => {
      const body = readFileSync(resolve(process.cwd(), '..', name), 'utf8');
      const file = new File([body], name, { type: 'text/plain' });
      await app.onTurnFileSelected({ target: { files: [file], value: name } } as unknown as Event);
    };

    await openTurn('124D1012.txt');
    await openTurn('124D1112.txt');
    expect(app.parseError).toBe('');
    expect(app.rows).toHaveLength(40);
    expect(app.selectedArmy?.units.length).toBeGreaterThan(20);

    const blank = { x: null, y: null };
    for (const unit of app.selectedArmy?.units ?? []) {
      app.federationOrders.set(String(unit.id), {
        federation: unit.id,
        battalionGroup: 1,
        start: { x: (unit.id % 45) + 1, y: (unit.id % 40) + 1 },
        primary: {
          startAttack: 1,
          order: 2,
          additionalOrder: null,
          formation: 0,
          destination1: blank,
          destination2: blank,
        },
        alternative: {
          condition: null,
          order: null,
          additionalOrder: null,
          formation: null,
          destination1: blank,
          destination2: blank,
        },
      });
    }
    app.selectChipMode('xy');
    app.layoutRevision += 1;

    const started = performance.now();
    for (let pass = 0; pass < 30; pass += 1) {
      for (const row of app.rows) {
        for (const cell of row) {
          app.cellChips(cell.x, cell.y);
        }
      }
    }
    expect(performance.now() - started).toBeLessThan(400);

    const sample = app.selectedArmy?.units[0];
    expect(sample).toBeTruthy();
    const sampleX = (sample!.id % 45) + 1;
    const sampleY = (sample!.id % 40) + 1;
    app.placements.set(sample!.id, { x: sampleX, y: sampleY });
    app.layoutRevision += 1;
    const chips = app.cellChips(sampleX, sampleY);
    expect(chips.some((chip) => chip.unit.id === sample!.id)).toBe(true);
  });

  it('opens the setting menu on right-click and leaves a deployed federation after double-click', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      chooseChipModeMenu(mode: 'order' | 'fedNo'): void;
      chipModeMenu: { unitId: number; group?: boolean } | null;
      chipSettingModes: Array<{ value: string }>;
      chipDisplayMode: string;
      chipLabelMode: string;
      chipText(unit: { id: number; troopCode: string }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      valueEntry: { unitId: number; mode: string } | null;
      placements: Map<number, { x: number; y: number }>;
      highlightedFederationId: number | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.placements.set(9, { x: 12, y: 2 });

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');

    expect(app.placements.has(9)).toBe(true);
    expect(app.chipModeMenu).toEqual(expect.objectContaining({ unitId: 9 }));
    expect(app.chipSettingModes.map((mode) => mode.value)).toEqual([
      'startAttack',
      'order',
      'additionalOrder',
      'formation',
      'altCondition',
      'altOrder',
      'altAdditionalOrder',
      'altFormation',
    ]);

    app.chooseChipModeMenu('order');
    expect(app.chipModeMenu).toBeNull();
    expect(app.chipDisplayMode).toBe('shortName');
    expect(app.chipLabelMode).toBe('shortName');
    const placed = app.selectedArmy!.units.find((unit) => unit.id === 9)!;
    expect(app.chipText(placed)).toBe(placed.troopCode);
    expect(app.highlightedFederationId).toBe(9);
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 9, mode: 'order' }));

    app.onChipClick(new MouseEvent('click', { detail: 2 }), 9, 'own');
    expect(app.placements.has(9)).toBe(true);
  });

  it('removes a federation from the board or clears the selected destination from the right-click menu', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      selectChipMode(mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'order'): void;
      boardRemovalLabel(): string | null;
      removeFederationFromMenu(): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      cellChips(x: number, y: number): Array<{ unit: { id: number } }>;
      chipModeMenu: { unitId: number } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const x = zone.minX;
    const y = zone.minY + 1;
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, x, y);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 1, 'own');
    expect(app.boardRemovalLabel()).toBe('Remove federation from board');
    app.removeFederationFromMenu();
    expect(app.placements.has(1)).toBe(false);
    expect(app.chipModeMenu).toBeNull();

    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, x, y);
    const orderRow = app.federationOrders.get(1)!;
    orderRow.primary.destination1 = { x: 4, y: 22 };
    orderRow.primary.destination2 = { x: 6, y: 24 };
    orderRow.alternative.destination1 = { x: 8, y: 26 };
    app.selectChipMode('destination2');
    app.onChipContextMenu(new MouseEvent('contextmenu'), 1, 'own');
    expect(app.boardRemovalLabel()).toBe('Remove federation from current Destination x/y');
    app.removeFederationFromMenu();

    expect(app.placements.get(1)).toEqual({ x, y });
    expect(app.federationOrders.get(1)?.primary.destination2).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: 4, y: 22 });
    expect(app.federationOrders.get(1)?.alternative.destination1).toEqual({ x: 8, y: 26 });
    expect(app.cellChips(4, 22).some((chip) => chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(x, y).some((chip) => chip.unit.id === 1)).toBe(false);
    expect(app.cellChips(6, 24).some((chip) => chip.unit.id === 1)).toBe(false);
  });

  it('clears the right-clicked coordinate and leaves the other destinations', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCoordinateModeContextMenu(event: MouseEvent, mode: 'xy' | 'destination1' | 'destination2' | 'order' | 'fedNo'): void;
      clearCoordinateMenuValue(): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      federationOrders: Map<number, FederationOrder>;
      coordinateClearMenu: string | null;
      highlightedFederationId: number | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY + 1);
    const orderRow = app.federationOrders.get(1)!;
    orderRow.primary.destination1 = { x: 4, y: 22 };
    orderRow.primary.destination2 = { x: 6, y: 24 };
    const menuEvent = new MouseEvent('contextmenu', { cancelable: true });

    app.onCoordinateModeContextMenu(menuEvent, 'order');
    expect(menuEvent.defaultPrevented).toBe(true);
    expect(app.coordinateClearMenu).toBe('order');
    app.coordinateClearMenu = null;

    const armyEvent = new MouseEvent('contextmenu', { cancelable: true });
    app.onCoordinateModeContextMenu(armyEvent, 'fedNo');
    expect(armyEvent.defaultPrevented).toBe(false);
    expect(app.coordinateClearMenu).toBeNull();

    app.onCoordinateModeContextMenu(menuEvent, 'destination1');
    expect(app.coordinateClearMenu).toBe('destination1');
    app.coordinateClearMenu = null;

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'destination1');
    app.clearCoordinateMenuValue();
    expect(app.coordinateClearMenu).toBeNull();
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(1)?.primary.destination2).toEqual({ x: 6, y: 24 });
    expect(app.federationOrders.get(1)?.start).toEqual({ x: zone.minX, y: zone.minY + 1 });

    app.highlightedFederationId = null;
    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'destination2');
    app.clearCoordinateMenuValue();
    expect(app.statusMessage).toContain('Select a federation');
    expect(app.federationOrders.get(1)?.primary.destination2).toEqual({ x: 6, y: 24 });
  });

  it('clears that coordinate on every federation when clear all values is chosen', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCoordinateModeContextMenu(event: MouseEvent, mode: 'destination1' | 'altDestination1'): void;
      clearCoordinateMenuAllValues(): void;
      undoLastOrderChange(): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      coordinateClearMenu: string | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY + 1);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY + 1);
    const first = app.federationOrders.get(1)!;
    const second = app.federationOrders.get(2)!;
    first.primary.destination1 = { x: 4, y: 22 };
    first.primary.destination2 = { x: 6, y: 24 };
    first.alternative.destination1 = { x: 8, y: 26 };
    second.primary.destination1 = { x: 5, y: 22 };
    second.primary.destination2 = { x: 7, y: 24 };
    second.alternative.destination1 = { x: 9, y: 26 };

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'destination1');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Clear this fed');
    expect(fixture.nativeElement.textContent).toContain('Clear all selected feds');
    expect(fixture.nativeElement.textContent).toContain('Clear all feds');
    app.clearCoordinateMenuAllValues();
    expect(app.coordinateClearMenu).toBeNull();
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(1)?.primary.destination2).toEqual({ x: 6, y: 24 });
    expect(app.federationOrders.get(2)?.primary.destination2).toEqual({ x: 7, y: 24 });
    expect(app.federationOrders.get(1)?.alternative.destination1).toEqual({ x: 8, y: 26 });
    expect(app.federationOrders.get(2)?.alternative.destination1).toEqual({ x: 9, y: 26 });
    expect(app.federationOrders.get(1)?.start).toEqual({ x: zone.minX, y: zone.minY + 1 });
    expect(app.federationOrders.get(2)?.start).toEqual({ x: zone.minX + 1, y: zone.minY + 1 });
    expect(app.statusMessage).toBe('Cleared Destination 1 on every federation.');

    app.undoLastOrderChange();
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: 4, y: 22 });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: 5, y: 22 });

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'altDestination1');
    app.clearCoordinateMenuAllValues();
    expect(app.federationOrders.get(1)?.alternative.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(2)?.alternative.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: 4, y: 22 });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: 5, y: 22 });
    expect(app.statusMessage).toBe('Cleared Alternative Destination 1 on every federation.');
  });

  it('clears a right-clicked order field on one federation or on every federation', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCoordinateModeContextMenu(event: MouseEvent, mode: 'order' | 'formation'): void;
      clearCoordinateMenuValue(): void;
      clearCoordinateMenuAllValues(): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      federationOrders: Map<number, FederationOrder>;
      coordinateClearMenu: string | null;
      highlightedFederationId: number | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY + 1);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY + 1);
    app.federationOrders.get(1)!.primary.order = 11;
    app.federationOrders.get(1)!.primary.formation = 2;
    app.federationOrders.get(2)!.primary.order = 12;
    app.federationOrders.get(2)!.primary.formation = 3;
    app.highlightedFederationId = 1;

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'order');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Clear Order?');
    expect(fixture.nativeElement.textContent).toContain('Clear this fed');
    expect(fixture.nativeElement.textContent).toContain('Clear all selected feds');
    expect(fixture.nativeElement.textContent).toContain('Clear all feds');
    app.clearCoordinateMenuValue();
    expect(app.federationOrders.get(1)?.primary.order).toBeNull();
    expect(app.federationOrders.get(2)?.primary.order).toBe(12);
    expect(app.federationOrders.get(1)?.primary.formation).toBe(2);
    expect(app.statusMessage).toBe('Cleared Order on federation 1.');

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'formation');
    app.clearCoordinateMenuAllValues();
    expect(app.federationOrders.get(1)?.primary.formation).toBeNull();
    expect(app.federationOrders.get(2)?.primary.formation).toBeNull();
    expect(app.federationOrders.get(2)?.primary.order).toBe(12);
    expect(app.statusMessage).toBe('Cleared Formation on every federation.');
  });

  it('clears that order field only on the selected federations', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      selectChipMode(mode: 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      onCoordinateModeContextMenu(event: MouseEvent, mode: 'destination1' | 'order'): void;
      clearCoordinateMenuSelectedValues(): void;
      undoLastOrderChange(): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      federationOrders: Map<number, FederationOrder>;
      coordinateClearMenu: string | null;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY + 1);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY + 1);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY + 1);
    app.federationOrders.get(1)!.primary.destination1 = { x: 4, y: 22 };
    app.federationOrders.get(1)!.primary.order = 11;
    app.federationOrders.get(2)!.primary.destination1 = { x: 5, y: 22 };
    app.federationOrders.get(2)!.primary.order = 12;
    app.federationOrders.get(3)!.primary.destination1 = { x: 6, y: 22 };
    app.federationOrders.get(3)!.primary.order = 13;

    app.onChipClick(click, 1, 'own');
    app.onChipClick(new MouseEvent('click', { ctrlKey: true }), 2, 'own');
    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'destination1');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Clear Destination 1?');
    expect(fixture.nativeElement.textContent).toContain('Clear all selected feds');
    app.clearCoordinateMenuSelectedValues();
    expect(app.coordinateClearMenu).toBeNull();
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(3)?.primary.destination1).toEqual({ x: 6, y: 22 });
    expect(app.federationOrders.get(1)?.primary.order).toBe(11);
    expect(app.federationOrders.get(2)?.primary.order).toBe(12);
    expect(app.federationOrders.get(3)?.primary.order).toBe(13);
    expect(app.statusMessage).toBe('Cleared Destination 1 on 2 selected federations.');

    app.undoLastOrderChange();
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: 4, y: 22 });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: 5, y: 22 });

    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'order');
    app.clearCoordinateMenuSelectedValues();
    expect(app.federationOrders.get(1)?.primary.order).toBeNull();
    expect(app.federationOrders.get(2)?.primary.order).toBeNull();
    expect(app.federationOrders.get(3)?.primary.order).toBe(13);
    expect(app.statusMessage).toBe('Cleared Order on 2 selected federations.');

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    app.onCoordinateModeContextMenu(new MouseEvent('contextmenu', { cancelable: true }), 'destination1');
    app.clearCoordinateMenuSelectedValues();
    expect(app.statusMessage).toContain('Select federations');
    expect(app.federationOrders.get(3)?.primary.destination1).toEqual({ x: 6, y: 22 });
  });

  it('shift-selects a federation range and places that tray group by click or drag', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      getUnplacedUnits(): Array<{ id: number }>;
      inDeployGroup(unitId: number): boolean;
      setupZones: { A: { minX: number; maxX: number; minY: number; maxY: number }; B: { minX: number; maxX: number; minY: number; maxY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      statusMessage: string;
      confirmClearAll(): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const shift = new MouseEvent('click', { shiftKey: true });
    const click = new MouseEvent('click');
    const ctrl = new MouseEvent('click', { ctrlKey: true });
    const zone = app.setupZones[app.selectedArmySide];
    const unplaced = () => app.getUnplacedUnits().map((unit) => unit.id).sort((left, right) => left - right);
    const selectRange = (low: number, high: number) => {
      app.onPaletteUnitClick(click, high);
      app.onPaletteUnitClick(shift, low);
    };

    const ids = unplaced();
    const selected = ids.slice(0, 6);
    selectRange(selected[0], selected[5]);
    expect(app.statusMessage).toBe('6 federations selected. Click or drag onto the setup zone to place them.');
    expect(selected.every((id) => app.inDeployGroup(id))).toBe(true);
    expect(app.inDeployGroup(ids[6])).toBe(false);

    app.onPaletteUnitClick(ctrl, ids[6]);
    expect(app.inDeployGroup(ids[6])).toBe(true);

    app.onCellClick(click, 1, 20);
    expect(app.statusMessage).toContain('This is not allowed.');
    expect(app.statusMessage).toContain('setup area');
    expect(app.inDeployGroup(selected[0])).toBe(true);
    expect(app.placements.has(selected[0])).toBe(false);

    app.onCellClick(click, zone.minX, zone.maxY);
    expect(app.placements.get(selected[0])).toEqual({ x: zone.minX, y: zone.maxY });
    expect(app.placements.has(selected[1])).toBe(false);
    expect(app.inDeployGroup(selected[1])).toBe(true);

    const rest = unplaced().slice(0, 3);
    selectRange(rest[0], rest[2]);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => String(rest[0]) } },
      zone.minX,
      zone.minY,
    );
    expect(app.placements.get(rest[0])).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.placements.has(rest[1])).toBe(true);
    expect(app.placements.has(rest[2])).toBe(true);
  });

  it('drag-selects map federations and applies one setting to the whole selection', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onCellMouseEnter(event: MouseEvent, x: number, y: number): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      cellShadow(cell: { x: number; y: number; token: string; feature: 'open'; height: number }): string;
      inMapFederationGroup(unitId: number, kind: 'own' | 'enemy'): boolean;
      isMapSelectStart(unitId: number, kind: 'own' | 'enemy'): boolean;
      chipHighlight(unitId: number, kind: 'own' | 'enemy'): 'current' | 'next' | null;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      chooseChipModeMenu(mode: 'order'): void;
      confirmValueEntry(event: Event): void;
      chipModeMenu: { unitId: number; group?: boolean } | null;
      valueEntry: { draft: string; mode: string; unitIds: number[] | null } | null;
      chooseChoiceValue(value: number): void;
      choiceOptions(): Array<{ value: number }>;
      cancelValueEntry(): void;
      valueAction: unknown;
      selectedMapFederations: number[];
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const shift = new MouseEvent('click', { shiftKey: true });
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);

    app.selectChipMode('order');
    app.onChipClick(click, 1, 'own');
    expect(app.isMapSelectStart(1, 'own')).toBe(true);
    expect(app.isMapSelectStart(2, 'own')).toBe(false);
    app.onCellMouseEnter({ shiftKey: true } as unknown as MouseEvent, zone.minX + 1, zone.minY);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Shift' }));
    const plain = (x: number, y: number) => ({ x, y, token: '.', feature: 'open' as const, height: 1 });
    expect(app.cellShadow(plain(zone.minX, zone.minY))).toContain('inset 0 3px 0 #fff');
    app.onCellClick(shift, zone.minX + 1, zone.minY);
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);
    expect(app.inMapFederationGroup(3, 'own')).toBe(false);
    expect(app.isMapSelectStart(1, 'own')).toBe(true);
    expect(app.chipHighlight(1, 'own')).toBeNull();
    expect(app.chipHighlight(2, 'own')).toBeNull();

    app.onChipContextMenu(new MouseEvent('contextmenu'), 1, 'own');
    expect(app.chipModeMenu).toEqual(expect.objectContaining({ unitId: 1, group: true }));
    app.chooseChipModeMenu('order');
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'order', unitIds: [1, 2] }));
    app.chooseChoiceValue(11);
    expect(app.valueAction).toBeNull();
    expect(app.federationOrders.get(1)?.primary.order).toBe(11);
    expect(app.federationOrders.get(2)?.primary.order).toBe(11);
    expect(app.federationOrders.get(3)?.primary.order).toBe(0);
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'additionalOrder', forOrder: 11, unitIds: [1, 2] }));
    app.chooseChoiceValue(0);
    expect(app.federationOrders.get(1)?.primary.additionalOrder).toBe(0);
    expect(app.federationOrders.get(2)?.primary.additionalOrder).toBe(0);
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'formation', unitIds: [1, 2] }));

    app.federationOrders.get(1)!.primary.order = 0;
    app.federationOrders.get(2)!.primary.order = 0;
    app.cancelValueEntry();
    app.selectedMapFederations = [];
    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 1, zone.minY);
    app.onChipContextMenu(new MouseEvent('contextmenu'), 1, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(55);
    expect(app.federationOrders.get(1)?.primary.order).toBe(55);
    expect(app.federationOrders.get(2)?.primary.order).toBe(55);
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'additionalOrder', forOrder: 55, unitIds: [1, 2] }));
    expect(app.choiceOptions().some((option) => option.value === 1)).toBe(true);
    app.chooseChoiceValue(1);
    expect(app.federationOrders.get(1)?.primary.additionalOrder ?? null).not.toBe(1);
    expect(app.federationOrders.get(2)?.primary.additionalOrder).toBe(1);
  });

  it('deploys a drag-selected group in XY and destination modes and clears outside actions', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy' | 'destination1' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      cancelEntrenchmentOnClickElsewhere(event: MouseEvent): void;
      inMapFederationGroup(unitId: number, kind: 'own' | 'enemy'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const shift = new MouseEvent('click', { shiftKey: true });
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);

    app.selectChipMode('order');
    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    app.onCellClick(click, zone.minX + 5, zone.minY + 1);
    expect(app.statusMessage).toBe('Selection cleared.');
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.placements.get(3)).toEqual({ x: zone.minX + 2, y: zone.minY });

    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    app.onCellClick(click, 1, 20);
    expect(app.statusMessage).toBe('Selection cleared.');
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });

    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    app.selectChipMode('destination1');
    app.onCellClick(click, 3, 18);
    expect(app.statusMessage).toBe('Selection cleared.');
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.federationOrders.get(1)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(2)?.primary.destination1).toEqual({ x: null, y: null });
    expect(app.federationOrders.get(3)?.primary.destination1).toEqual({ x: null, y: null });

    app.cancelEntrenchmentOnClickElsewhere(new MouseEvent('click'));
    expect(app.statusMessage).toBe('Selection cleared.');
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);

    app.selectChipMode('xy');

    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 6, zone.minY + 2);
    app.selectChipMode('order');
    expect(app.statusMessage).toBe('Selection cleared.');
    expect(app.inMapFederationGroup(2, 'own')).toBe(false);
  });

  it('allows one federation inside the fortress and none on the wall', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      getUnplacedUnits(): Array<{ id: number }>;
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124W0213.txt'), 'utf8');
    const file = new File([body], '124W0213.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    const [first, second, third] = app.getUnplacedUnits();

    app.onPaletteUnitClick(click, first.id);
    app.onCellClick(click, 20, 1);
    expect(app.statusMessage).toBe('Drop rejected: a federation cannot be placed on a fortress wall.');
    expect(app.placements.has(first.id)).toBe(false);

    app.onCellClick(click, 22, 2);
    expect(app.placements.get(first.id)).toEqual({ x: 22, y: 2 });

    app.onPaletteUnitClick(click, second.id);
    app.onCellClick(click, 24, 3);
    expect(app.statusMessage).toBe('Drop rejected: the fortress already holds a federation.');
    expect(app.placements.has(second.id)).toBe(false);

    app.onCellClick(click, 22, 4);
    expect(app.statusMessage).toBe('Drop rejected: a federation cannot be placed on a fortress wall.');
    expect(app.placements.has(second.id)).toBe(false);

    app.onChipClick(click, first.id, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(app.placements.has(first.id)).toBe(false);
    app.onPaletteUnitClick(click, second.id);
    app.onCellClick(click, 22, 4);
    expect(app.placements.has(second.id)).toBe(false);
    app.onCellClick(click, 23, 3);
    expect(app.placements.get(second.id)).toEqual({ x: 23, y: 3 });

    app.onPaletteUnitClick(click, first.id);
    app.onCellClick(click, 22, 1);
    expect(app.statusMessage).toBe('Drop rejected: the fortress already holds a federation.');
    expect(app.placements.has(first.id)).toBe(false);

    app.onPaletteUnitClick(click, third.id);
    app.onCellClick(click, 23, 5);
    expect(app.placements.get(third.id)).toEqual({ x: 23, y: 5 });
  });

  it('marks the next deploy federation in white and the last placed federation in red', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      getUnplacedUnits(): Array<{ id: number }>;
      isNextDeploy(unitId: number): boolean;
      isLastPlaced(unitId: number): boolean;
      setupZones: { A: { minX: number; minY: number; maxX: number; maxY: number }; B: { minX: number; minY: number; maxX: number; maxY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');
    const [first, second] = app.getUnplacedUnits();
    const zone = app.setupZones[app.selectedArmySide];

    app.onPaletteUnitClick(click, first.id);
    expect(app.isNextDeploy(first.id)).toBe(true);
    expect(app.isNextDeploy(second.id)).toBe(false);
    expect(app.isLastPlaced(first.id)).toBe(false);

    app.onCellClick(click, zone.minX, zone.minY);
    expect(app.isLastPlaced(first.id)).toBe(true);
    expect(app.isNextDeploy(first.id)).toBe(false);
    expect(app.isNextDeploy(second.id)).toBe(true);

    app.onCellClick(click, zone.minX + 1, zone.minY);
    expect(app.isLastPlaced(second.id)).toBe(true);
    expect(app.isLastPlaced(first.id)).toBe(false);
    expect(app.isNextDeploy(second.id)).toBe(false);
  });

  it('clears every order and returns every federation to the deploy box', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'destination1' | 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      getUnplacedUnits(): Array<{ id: number }>;
      cellChips(x: number, y: number): Array<{ unit: { id: number }; kind: string }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');
    const zone = app.setupZones[app.selectedArmySide];
    const first = app.getUnplacedUnits()[0];
    app.onPaletteUnitClick(click, first.id);
    app.onCellClick(click, zone.minX, zone.minY);
    app.selectChipMode('destination1');
    app.onPaletteUnitClick(click, first.id);
    app.onCellDrop(
      { preventDefault() {}, dataTransfer: { getData: () => String(first.id) } },
      4,
      20,
    );
    expect(app.federationOrders.get(first.id)?.primary.destination1).toEqual({ x: 4, y: 20 });
    expect(app.cellChips(4, 20).some((chip) => chip.unit.id === first.id)).toBe(true);

    app.confirmClearAll();
    expect(app.placements.size).toBe(0);
    expect(app.federationOrders.size).toBe(0);
    expect(app.getUnplacedUnits().length).toBe(app.selectedArmy?.units.length);
    expect(app.cellChips(zone.minX, zone.minY).some((chip) => chip.kind === 'own')).toBe(false);
    expect(app.cellChips(4, 20).some((chip) => chip.unit.id === first.id)).toBe(false);
  });

  it('keeps the switched-away army as read-only overlay with its saved values', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      selectChipMode(mode: 'order' | 'shortName'): void;
      commitSelectedModeValue(mode: 'order', event: Event): void;
      selectedModeValue(mode: 'order'): string;
      selectedModeEditable(mode: 'order'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      getUnplacedUnits(): Array<{ id: number }>;
      cellChips(x: number, y: number): Array<{ unit: { id: number }; kind: 'own' | 'enemy' }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');
    const zoneA = app.setupZones.A;
    const first = app.getUnplacedUnits()[0];
    app.onPaletteUnitClick(click, first.id);
    app.onCellClick(click, zoneA.minX, zoneA.minY);
    app.selectChipMode('order');
    app.onPaletteUnitClick(click, first.id);
    const input = document.createElement('input');
    input.value = '34';
    app.commitSelectedModeValue('order', { target: input } as unknown as Event);

    app.onArmySelected('Army B');
    expect(app.selectedArmySide).toBe('B');
    const overlayChip = app.cellChips(zoneA.minX, zoneA.minY).find((chip) => chip.unit.id === first.id);
    expect(overlayChip?.kind).toBe('enemy');
    app.onChipClick(click, first.id, 'enemy');
    expect(app.selectedModeValue('order')).toBe('34');
    expect(app.selectedModeEditable('order')).toBe(false);
  });

  it('shows stacked chips on a shared destination and zooms to a chosen rectangle', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      selectChipMode(mode: 'destination1'): void;
      writeCoordinate(
        unitId: number,
        mode: 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2',
        coord: { x: number; y: number } | null,
      ): void;
      toggleMapZoom(): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      visibleRows(): Array<Array<{ x: number; y: number }>>;
      visibleColumns(): number[];
      zoomPressed(): boolean;
      selectedArmy: { units: Array<{ id: number }> } | null;
      cellChips(x: number, y: number): Array<{ unit: { id: number }; kind: 'own' | 'enemy' }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');

    const firstA = app.selectedArmy!.units[0]!;
    app.onPaletteUnitClick(click, firstA.id);
    app.onCellClick(click, 11, 1);
    app.writeCoordinate(firstA.id, 'destination1', { x: 20, y: 20 });
    app.selectChipMode('destination1');

    app.toggleMapZoom();
    expect(app.zoomPressed()).toBe(true);
    expect(app.visibleRows().length).toBe(40);
    app.onCellClick(click, 12, 4);
    app.onCellClick(click, 16, 8);
    expect(app.visibleRows().length).toBe(5);
    expect(app.visibleColumns()).toEqual([12, 13, 14, 15, 16]);

    app.onArmySelected('Army B');
    expect(app.visibleRows().length).toBe(5);

    const firstB = app.selectedArmy!.units[0]!;
    app.writeCoordinate(firstB.id, 'destination1', { x: 20, y: 20 });
    app.selectChipMode('destination1');
    const stacked = app.cellChips(20, 20);
    expect(stacked.some((chip) => chip.kind === 'own')).toBe(true);
    expect(stacked.some((chip) => chip.kind === 'enemy')).toBe(true);
  });

  it('keeps every chosen row and column on screen when zooming from y 6 to y 36', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      toggleMapZoom(): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      visibleRows(): Array<Array<{ x: number; y: number }>>;
      visibleColumns(): number[];
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();
    const click = new MouseEvent('click');
    const shell = fixture.nativeElement.querySelector('.app-shell') as HTMLElement;
    const fullCellW = Number.parseFloat(shell.style.getPropertyValue('--cell-w'));

    app.toggleMapZoom();
    app.onCellClick(click, 1, 6);
    app.onCellClick(click, 45, 36);
    fixture.detectChanges();

    expect(app.visibleRows().length).toBe(31);
    expect(app.visibleRows()[0]?.[0]?.y).toBe(6);
    expect(app.visibleRows().at(-1)?.[0]?.y).toBe(36);
    expect(app.visibleColumns()[0]).toBe(1);
    expect(app.visibleColumns().at(-1)).toBe(45);
    const zoomedCellW = Number.parseFloat(shell.style.getPropertyValue('--cell-w'));
    expect(zoomedCellW).toBeCloseTo(fullCellW, 5);
    const rowLabels = [...fixture.nativeElement.querySelectorAll('.map-grid .row-axis')].map(
      (axis) => (axis as HTMLElement).textContent?.trim(),
    );
    expect(rowLabels[0]).toBe('6');
    expect(rowLabels.at(-1)).toBe('36');
    expect(rowLabels).toHaveLength(31);
  });

  it('pairs the next month results with the battle field terrain', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      hasReplay(): boolean;
    };
    const beta = TestBed.inject(BetaDataService);
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    const findTurn = vi.spyOn(beta, 'findTurnFile').mockResolvedValue({ fileName: '124D0213.txt', turnText: results });
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();

    expect(findTurn).toHaveBeenCalledWith('124D0213', 196);
    expect(app.hasReplay()).toBe(true);
    const replaySwitch = fixture.nativeElement.querySelector('.header-actions .screen-toggle') as HTMLButtonElement;
    expect(replaySwitch?.textContent?.trim()).toBe('Replay');
    expect(replaySwitch.disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.deploy-heading .bar-actions')?.textContent).not.toContain('124 D Feb 1813');
    expect(fixture.nativeElement.querySelector('.header-actions')?.textContent).not.toContain('124 D Feb 1813');
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.deploy-heading .header-actions')?.textContent).toContain('Replay');
    expect([...fixture.nativeElement.querySelectorAll('button')].some((button) => (button as HTMLButtonElement).textContent?.trim() === 'Replay')).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('124D0213.txt');
    const handoff = TestBed.inject(ReplayHandoffService);
    expect(handoff.launch?.mainTerrain).toBe('B');
    expect(handoff.launch?.mapCells?.length).toBe(1800);
    expect(handoff.resultsText).toContain('Initial Deployment');
    const planner = fixture.componentInstance as unknown as {
      cellChips(x: number, y: number): Array<{ unit: { id: number; men: number | null }; kind: 'own' | 'enemy' }>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      selectChipMode(mode: 'order' | 'shortName'): void;
      selectedModeValue(mode: 'order'): string;
      selectedModeEditable(mode: 'order'): boolean;
    };
    const enemyChip = planner.cellChips(30, 34).find((chip) => chip.kind === 'enemy');
    expect(enemyChip?.unit.men).toBe(3043);
    planner.selectChipMode('order');
    planner.onChipClick(new MouseEvent('click'), enemyChip!.unit.id, 'enemy');
    expect(planner.selectedModeValue('order')).toBe('32');
    expect(planner.selectedModeEditable('order')).toBe(false);

    const replayFixture = TestBed.createComponent(ReplayComponent);
    await replayFixture.whenStable();
    const replay = replayFixture.componentInstance as unknown as {
      battle: { battleNo: number } | null;
      rows: Array<Array<{ feature: string; height: number; token: string }>>;
      cellLabel(cell: { feature: string; height: number; token: string }): string;
    };
    expect(replay.battle?.battleNo).toBe(196);
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.replay-transport .replay-hold')?.textContent).toMatch(/Army A: Hold \d\/3, Taken \d\/3/);
    expect(replayFixture.nativeElement.querySelector('.replay-modes')?.textContent).not.toContain('Hold');
    expect(replayFixture.nativeElement.textContent).not.toContain('Army B:');
    expect(replayFixture.nativeElement.textContent).not.toContain('Hold B');
    const setupSwitch = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Setup',
    ) as HTMLButtonElement;
    expect(setupSwitch).toBeTruthy();
    expect(setupSwitch.disabled).toBe(false);
    expect(replayFixture.nativeElement.textContent).toContain('124 D Jan 1813');
    expect(replayFixture.nativeElement.textContent).not.toContain('124D0113.txt');
    const replayLayout = [...replayFixture.nativeElement.querySelectorAll('button')].find((button) => {
      const label = (button as HTMLButtonElement).textContent?.trim();
      return label === 'Laptop' || label === 'Wide';
    }) as HTMLButtonElement;
    expect(replayLayout).toBeUndefined();
    replayFixture.detectChanges();
    const tips = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Tips',
    ) as HTMLButtonElement;
    expect(tips?.classList.contains('active')).toBe(false);
    tips.click();
    replayFixture.detectChanges();
    const replayView = replayFixture.componentInstance as unknown as {
      frames: Array<{ units: Array<{ side: string; id: number; x: number; y: number; men: number }> }>;
      hoverUnit(unit: { side: string; id: number; x: number; y: number }, event: MouseEvent): void;
    };
    const unit = replayView.frames[0]?.units.find((item) => item.side === 'A' && item.id === 1);
    expect(unit).toBeTruthy();
    expect(unit?.men).toBe(3027);
    replayView.hoverUnit(unit!, new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.unit-tip')).toBeTruthy();
    expect(replayFixture.nativeElement.querySelector('.unit-tip')?.textContent).toContain('Headcount');
    expect(replayFixture.nativeElement.querySelector('.unit-tip')?.textContent).toContain('3027');
    tips.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.unit-tip')).toBeNull();
    tips.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.unit-tip')).toBeTruthy();
    const replayMove = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Move',
    ) as HTMLButtonElement;
    const replayRange = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Rg',
    ) as HTMLButtonElement;
    expect(replayMove).toBeTruthy();
    expect(replayRange).toBeTruthy();
    replayMove.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('path.march-unit')).toBeTruthy();
    expect(replayFixture.nativeElement.querySelector('path.march-army')).toBeNull();
    (replayFixture.componentInstance as unknown as { clearHover(): void }).clearHover();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('path.march-army')).toBeTruthy();
    expect(replayFixture.nativeElement.querySelector('path.march-unit')).toBeNull();
    const initialArmyMarch = [...replayFixture.nativeElement.querySelectorAll('path.march-army')]
      .map((path) => (path as SVGPathElement).getAttribute('d'))
      .join('|');
    expect(replayMove.title).toContain('how far each army can march');
    expect(replayRange.title).toContain('Show firing range');
    replayRange.click();
    replayFixture.detectChanges();
    expect(replayMove.classList.contains('active')).toBe(false);
    expect(replayRange.classList.contains('active')).toBe(true);
    expect(replayFixture.nativeElement.querySelector('path.march-army')).toBeNull();
    replayMove.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.order-help')).toBeNull();
    const help = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Help',
    ) as HTMLButtonElement;
    help.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.order-help')?.textContent).toContain('Click a federation');
    const chip = replayFixture.nativeElement.querySelector('.unit-card') as HTMLElement;
    chip.click();
    replayFixture.detectChanges();
    const helpPanel = replayFixture.nativeElement.querySelector('.order-help') as HTMLElement;
    expect(helpPanel.textContent).toMatch(/Federation \d+/);
    expect(helpPanel.textContent).toMatch(/Order \d+:/);
    help.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.order-help')).toBeNull();

    const moved = replayView.frames
      .slice(1)
      .flatMap((frame, index) => frame.units.map((later) => ({ later, frameIndex: index + 1 })))
      .find((item) => {
        const start = replayView.frames[0]?.units.find((unit) => unit.id === item.later.id && unit.side === item.later.side);
        return start && (start.x !== item.later.x || start.y !== item.later.y);
      });
    expect(moved).toBeTruthy();
    const replaySteps = replayFixture.componentInstance as unknown as { step(delta: number): void };
    replaySteps.step(moved!.frameIndex);
    replayFixture.detectChanges();
    (replayFixture.componentInstance as unknown as { clearHover(): void }).clearHover();
    replayFixture.detectChanges();
    const laterArmyMarch = [...replayFixture.nativeElement.querySelectorAll('path.march-army')]
      .map((path) => (path as SVGPathElement).getAttribute('d'))
      .join('|');
    expect(laterArmyMarch).toBeTruthy();
    expect(laterArmyMarch).not.toBe(initialArmyMarch);
    replayView.hoverUnit(moved!.later, new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    const range = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Rg',
    ) as HTMLButtonElement;
    if (!range.classList.contains('active')) {
      range.click();
    }
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('rect[stroke-dasharray="8 6"]')).toBeTruthy();
    const cells = replay.rows.flat();
    expect(new Set(cells.map((cell) => cell.height)).size).toBeGreaterThan(1);
    const marked = cells.find((cell) => cell.token === '##' || cell.token === 'WW' || cell.token === 'bb' || cell.token === '$$');
    if (marked) {
      expect(replay.cellLabel(marked)).not.toBe(marked.token);
    }
    const open = cells.find((cell) => cell.feature === 'open');
    expect(open).toBeTruthy();
    expect(replay.cellLabel(open!)).toBe('');
    const pathToggle = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Path',
    ) as HTMLButtonElement;
    expect(pathToggle).toBeTruthy();
    expect(pathToggle.classList.contains('active')).toBe(false);
    (replayFixture.componentInstance as unknown as { clearHover(): void; helpUnit: unknown }).clearHover();
    (replayFixture.componentInstance as unknown as { helpUnit: unknown }).helpUnit = null;
    pathToggle.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('.move-hint')?.textContent).toContain('Click a federation');
    (replayFixture.componentInstance as unknown as { clickUnit(unit: { side: string; id: number; x: number; y: number }): void }).clickUnit(
      moved!.later,
    );
    replayFixture.detectChanges();
    expect(pathToggle.classList.contains('active')).toBe(true);
    expect(replayFixture.nativeElement.querySelector('polyline.unit-path')).toBeTruthy();
    expect(replayFixture.nativeElement.querySelector('.move-hint')).toBeNull();
    expect(localStorage.getItem('ausim.show-movement-path')).toBe('on');
    pathToggle.click();
    replayFixture.detectChanges();
    expect(replayFixture.nativeElement.querySelector('polyline.unit-path')).toBeNull();
    expect(localStorage.getItem('ausim.show-movement-path')).toBe('off');
    localStorage.setItem('ausim.show-height-numbers', 'on');
    const replayOn = TestBed.createComponent(ReplayComponent).componentInstance as unknown as {
      cellLabel(cell: { feature: string; height: number; token: string }): string;
      showHeightNumbers: boolean;
    };
    expect(replayOn.showHeightNumbers).toBe(true);
    expect(replayOn.cellLabel({ feature: 'open', height: 3, token: '.3' })).toBe('3');
    expect(replayOn.cellLabel({ feature: 'woods', height: 6, token: 'W6' })).toBe('W6');
    const elev = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Num',
    ) as HTMLButtonElement;
    expect(elev).toBeTruthy();
    const zoom = [...replayFixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Zoom',
    ) as HTMLButtonElement;
    expect(zoom).toBeTruthy();
    const replayZoom = replayFixture.componentInstance as unknown as {
      toggleMapZoom(): void;
      onCellClick(x: number, y: number): void;
      visibleRows(): unknown[];
      visibleColumns(): number[];
      onReplayKey(event: KeyboardEvent): void;
      frameIndex: number;
    };
    replayZoom.toggleMapZoom();
    replayZoom.onCellClick(12, 4);
    replayZoom.onCellClick(16, 8);
    expect(replayZoom.visibleRows().length).toBe(5);
    expect(replayZoom.visibleColumns()).toEqual([12, 13, 14, 15, 16]);
    replayZoom.toggleMapZoom();
    expect(replayZoom.visibleRows().length).toBe(40);
    (replayFixture.componentInstance as unknown as { setFrame(index: number): void }).setFrame(0);
    replayZoom.onReplayKey(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(replayZoom.frameIndex).toBe(1);
    replayZoom.onReplayKey(new KeyboardEvent('keydown', { key: 'z' }));
    expect((replayFixture.componentInstance as unknown as { zoomPressed(): boolean }).zoomPressed()).toBe(true);
    const heightNumbersBefore = (replayFixture.componentInstance as unknown as { showHeightNumbers: boolean }).showHeightNumbers;
    replayZoom.onReplayKey(new KeyboardEvent('keydown', { key: 'n' }));
    expect((replayFixture.componentInstance as unknown as { showHeightNumbers: boolean }).showHeightNumbers).toBe(!heightNumbersBefore);
  }, 15000);

  it('keeps the replay switch greyed out when the next results turn is missing', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      hasReplay(): boolean;
      parsedTurn: unknown;
    };
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '136F1209.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();
    expect(app.parsedTurn).toBeTruthy();
    expect(app.hasReplay()).toBe(false);
    const replaySwitch = fixture.nativeElement.querySelector('.header-actions .screen-toggle') as HTMLButtonElement;
    expect(replaySwitch?.textContent?.trim()).toBe('Replay');
    expect(replaySwitch.disabled).toBe(true);
  });

  it('keeps an opponent planner placement and fills the rest from the replay', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      applyReplayOpponentDeployment(): void;
      cellChips(x: number, y: number): Array<{ unit: { id: number; troopCode: string }; kind: 'own' | 'enemy' }>;
      selectChipMode(mode: 'fedNo' | 'formation' | 'destination1'): void;
      chipText(unit: { id: number }): string;
      enemyArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      federationOrders: Map<number, FederationOrder>;
      writeCoordinate(unitId: number, mode: 'destination1', coord: { x: number; y: number }): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      turnLoadChoice: { hasDraft: boolean } | null;
      restoreTurnDraft(): void;
    };
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const click = new MouseEvent('click');
    app.onArmySelected('Army B');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 20, 31);
    app.onArmySelected('Army A');

    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    TestBed.inject(ReplayHandoffService).rememberResults(results, '124D0213.txt');
    app.applyReplayOpponentDeployment();

    expect(app.cellChips(20, 31).some((chip) => chip.kind === 'enemy' && chip.unit.id === 1)).toBe(true);
    expect(app.cellChips(30, 34).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Ha')).toBe(true);
    expect(app.cellChips(30, 34).some((chip) => chip.kind === 'enemy' && chip.unit.id === 1)).toBe(false);
    const enemyHa = app.cellChips(35, 34).find((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Ha');
    expect(enemyHa).toBeTruthy();
    app.selectChipMode('fedNo');
    expect(app.chipText(enemyHa!.unit)).not.toBe('');
    app.selectChipMode('formation');
    expect(app.chipText(enemyHa!.unit)).toBe('Co');
    app.selectChipMode('destination1');
    expect(app.cellChips(35, 34).some((chip) => chip.kind === 'enemy' && chip.unit.id === enemyHa!.unit.id)).toBe(true);

    app.onArmySelected('Army B');
    app.writeCoordinate(enemyHa!.unit.id, 'destination1', { x: 21, y: 31 });
    const draftKeys = Object.keys(localStorage).filter((key) => key.startsWith('ausim.setup.') && key.endsWith('.B'));
    expect(draftKeys.length).toBeGreaterThan(0);

    const restored = TestBed.createComponent(App);
    const again = restored.componentInstance as unknown as typeof app;
    await again.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    if (again.turnLoadChoice?.hasDraft) {
      again.restoreTurnDraft();
    }
    TestBed.inject(ReplayHandoffService).rememberResults(results, '124D0213.txt');
    again.applyReplayOpponentDeployment();
    again.onArmySelected('Army B');
    expect(again.federationOrders.get(enemyHa!.unit.id)?.primary.destination1).toEqual({ x: 21, y: 31 });

    app.onChipClick(click, enemyHa!.unit.id, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Delete' }));
    app.onArmySelected('Army A');
    app.onArmySelected('Army B');
    expect(app.cellChips(35, 34).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'Ha')).toBe(false);
  });

  it('recreates both armies from the replay when Load SIM finds no sheet for either country', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      loadMatchingSim(): Promise<void>;
      cellChips(x: number, y: number): Array<{ unit: { id: number; troopCode: string }; kind: 'own' | 'enemy' }>;
      missingSimWarning: string | null;
      statusMessage: string;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'gameHasSimSheet').mockResolvedValue(false);
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    TestBed.inject(ReplayHandoffService).rememberResults(results, '124D0213.txt');
    await app.loadMatchingSim();
    fixture.detectChanges();

    expect(app.missingSimWarning).toBeNull();
    expect(app.statusMessage).toBe('SIM not found, attempting to recreate setup from replay');
    expect(fixture.nativeElement.textContent).toContain('SIM not found, attempting to recreate setup from replay');
    expect(app.cellChips(11, 10).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'Rm')).toBe(true);
    expect(app.cellChips(22, 9).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'La')).toBe(true);
    expect(app.cellChips(12, 8).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'Kg')).toBe(true);
    expect(app.cellChips(35, 34).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Ha')).toBe(true);

    app.onArmySelected('Army B');
    expect(app.cellChips(35, 34).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'Ha')).toBe(true);
    expect(app.cellChips(11, 10).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Rm')).toBe(true);
  });

  it('matches 117 E replay troop types onto the setup battalion groups', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      loadMatchingSim(): Promise<void>;
      cellChips(x: number, y: number): Array<{ unit: { id: number; troopCode: string }; kind: 'own' | 'enemy' }>;
      statusMessage: string;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'gameHasSimSheet').mockResolvedValue(false);
    const setup = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/117_E/117E1013_S.txt'), 'utf8');
    const file = new File([setup], '117E1013_S.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/117_E/117E1113_RS.txt'), 'utf8');
    TestBed.inject(ReplayHandoffService).rememberResults(results, '117E1113_RS.txt');
    await app.loadMatchingSim();
    fixture.detectChanges();

    expect(app.statusMessage).toBe('SIM not found, attempting to recreate setup from replay');
    expect(app.cellChips(30, 1).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'La')).toBe(true);
    expect(app.cellChips(30, 2).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'Cu')).toBe(true);
    expect(app.cellChips(34, 1).some((chip) => chip.kind === 'own' && chip.unit.troopCode === 'GR')).toBe(true);
    expect(app.cellChips(26, 33).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Fu')).toBe(true);
    expect(app.cellChips(26, 31).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'Rm')).toBe(true);
    expect(app.cellChips(31, 36).some((chip) => chip.kind === 'enemy' && chip.unit.troopCode === 'La')).toBe(true);
  });

  it('lists matching SIM sheets with the file time, newest first', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      loadMatchingSim(): Promise<void>;
      simFileTime(modifiedAt: number | null): string;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingSimFiles').mockResolvedValue([
      { fileName: '124D0113_Sim196_RS_1.xlsx', modifiedAt: Date.parse('2026-12-27T20:14:00') },
      { fileName: '124D0113_Sim196_RS.xlsx', modifiedAt: Date.parse('2026-12-26T12:58:00') },
    ]);
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const loadTurnOnly = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Load turn only',
    ) as HTMLButtonElement | undefined;
    loadTurnOnly?.click();
    fixture.detectChanges();
    await app.loadMatchingSim();
    fixture.detectChanges();
    const rows = [...fixture.nativeElement.querySelectorAll('[aria-label="Choose a SIM sheet"] .sim-file-choice')].map((row) => ({
      name: (row as HTMLElement).querySelector('.sim-choice-name')?.textContent?.trim(),
      time: (row as HTMLElement).querySelector('.sim-choice-time')?.textContent?.trim(),
    }));
    expect(rows).toEqual([
      {
        name: '124D0113_Sim196_RS_1.xlsx',
        time: app.simFileTime(Date.parse('2026-12-27T20:14:00')),
      },
      {
        name: '124D0113_Sim196_RS.xlsx',
        time: app.simFileTime(Date.parse('2026-12-26T12:58:00')),
      },
    ]);
  });

  it('keeps the missing SIM dialog when Load SIM finds no sheet and no replay', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      loadMatchingSim(): Promise<void>;
      missingSimWarning: string | null;
      statusMessage: string;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    await app.loadMatchingSim();
    fixture.detectChanges();

    expect(app.missingSimWarning).toBeTruthy();
    expect(app.statusMessage).not.toBe('SIM not found, attempting to recreate setup from replay');
    expect(fixture.nativeElement.textContent).toContain('not found');
  });

  it('does not recreate from the replay when the other country already has a SIM sheet', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      loadMatchingSim(): Promise<void>;
      cellChips(x: number, y: number): Array<{ unit: { id: number }; kind: 'own' | 'enemy' }>;
      missingSimWarning: string | null;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingFileNames').mockResolvedValue([]);
    vi.spyOn(excel, 'gameHasSimSheet').mockResolvedValue(true);
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    TestBed.inject(ReplayHandoffService).rememberResults(results, '124D0213.txt');
    await app.loadMatchingSim();
    fixture.detectChanges();

    expect(app.missingSimWarning).toBeTruthy();
    expect(app.cellChips(11, 10).some((chip) => chip.kind === 'own' && chip.unit.id === 1)).toBe(false);
  });

  it('loads the previous month setup when a replay is opened', async () => {
    const fixture = TestBed.createComponent(ReplayComponent);
    const replay = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      hasSetup(): boolean;
      battle: { battleNo: number } | null;
    };
    const beta = TestBed.inject(BetaDataService);
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const findSetup = vi.spyOn(beta, 'findSetupFile').mockResolvedValue({ fileName: '124D0113.txt', turnText: setup });
    const results = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/124D0213.txt'), 'utf8');
    const file = new File([results], '124D0213.txt', { type: 'text/plain' });
    await replay.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Do you want setup SIM for this turn or Replay SIM from last turn');
    await (replay as unknown as { chooseTurnKind(kind: 'setup' | 'replay'): Promise<void> }).chooseTurnKind('replay');
    fixture.detectChanges();
    expect(findSetup).toHaveBeenCalledWith('124D0113', 196);
    expect(replay.hasSetup()).toBe(true);
    expect(replay.battle?.battleNo).toBe(196);
    const setupSwitch = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Setup',
    ) as HTMLButtonElement;
    expect(setupSwitch).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('124 D Jan 1813');
    expect(fixture.nativeElement.textContent).not.toContain('124D0113.txt');
  });

  it('hides federation chips so the battlefield terrain shows', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      cellChips(x: number, y: number): unknown[];
      fedsHidden: boolean;
      selectedArmy: { units: Array<{ id: number }> } | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const unit = app.selectedArmy!.units[0]!;
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, unit.id);
    app.onCellClick(click, 11, 1);
    fixture.detectChanges();

    const hide = [...fixture.nativeElement.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Hide') as HTMLButtonElement;
    expect(hide).toBeTruthy();
    expect(app.cellChips(11, 1).length).toBeGreaterThan(0);
    hide.click();
    fixture.detectChanges();
    expect(app.fedsHidden).toBe(true);
    expect(app.cellChips(11, 1)).toEqual([]);
    const show = [...fixture.nativeElement.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Show') as HTMLButtonElement;
    expect(show).toBeTruthy();
    expect([...fixture.nativeElement.querySelectorAll('.glyph')].some((glyph) => (glyph as HTMLElement).textContent?.trim().length)).toBe(true);
    show.click();
    fixture.detectChanges();
    expect(app.fedsHidden).toBe(false);
    expect(app.cellChips(11, 1).length).toBeGreaterThan(0);
  });

  it('shows federation details and firing range on the deployment map', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      hoverFed(unit: { id: number; troopCode: string }, kind: 'own' | 'enemy', event: MouseEvent): void;
      toggleRange(): void;
      visibleRows(): Array<Array<{ x: number; y: number }>>;
      visibleColumns(): number[];
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      rangeOn: boolean;
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chip-display-picker')).toBeNull();
    openSheetChoice(fixture, '#plan-tab');
    const labels = [...fixture.nativeElement.querySelectorAll('button')].map((button) => (button as HTMLButtonElement).textContent?.trim());
    expect(labels).toContain('Ty');
    expect(labels).not.toContain('Sh');
    expect(labels).toContain('Rg');
    expect(labels).toContain('Move');
    expect(labels).toContain('Num');
    expect(labels).toContain('Tips');
    expect(labels).toContain('Cmd');
    expect(labels).toContain('Err');
    expect(labels).not.toContain('Fd Range');
    expect(labels).not.toContain('March');
    expect(labels).toContain('Help');
    expect(labels).toContain('Zoom');
    expect(labels.some((label) => label === 'Laptop' || label === 'Wide' || label === 'Wide Screen')).toBe(false);
    expect(labels).not.toContain('Clear All');
    expect(labels).not.toContain('Set-up');
    expect(fixture.nativeElement.querySelector('.settings-toggle')).toBeTruthy();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const menuLabels = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].map((button) => (button as HTMLButtonElement).textContent?.trim());
    expect(menuLabels).toContain('Clear All');
    expect(menuLabels.some((label) => label === 'Use Laptop screen' || label === 'Use Wider Screen')).toBe(false);
    const title = fixture.nativeElement.querySelector('.map-title') as HTMLElement;
    expect(title.querySelector('#view-menu-toggle')?.textContent).toContain('Orders');
    expect(title.querySelector('.map-turn-label')?.textContent).toContain('124 D Jan 1813');
    expect(title.querySelector('h2')).toBeNull();
    expect(fixture.nativeElement.querySelector('.deploy-heading .view-tab')).toBeNull();
    expect(title.querySelector('.map-title-action')).toBeNull();
    expect(fixture.nativeElement.querySelector('.deploy-heading .header-actions')?.textContent).toContain('Clear All');
    expect(fixture.nativeElement.querySelector('.deploy-heading .bar-actions')?.textContent).toContain('Clear All');
    const sheetToggle = fixture.nativeElement.querySelector('.sheet-toggle') as HTMLButtonElement;
    if (sheetToggle.textContent?.includes('Show Header') || sheetToggle.textContent?.includes('Show Deploy')) {
      sheetToggle.click();
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    expect(fixture.nativeElement.querySelector('.sheet-toggle')?.textContent).toContain('Show Orders');

    const unit = app.selectedArmy!.units.find((item) => item.id === 9)!;
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, unit.id);
    app.onCellClick(click, 11, 1);
    const tipsOn = [...fixture.nativeElement.querySelectorAll('button')].find((button) => (button as HTMLButtonElement).textContent?.trim() === 'Tips') as HTMLButtonElement;
    expect(tipsOn.getAttribute('aria-pressed')).toBe('false');
    tipsOn.click();
    fixture.detectChanges();
    app.hoverFed(unit, 'own', new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    fixture.detectChanges();

    const tip = fixture.nativeElement.querySelector('.unit-tip') as HTMLElement;
    expect(tip.textContent).toContain('GR');
    expect(tip.textContent).toContain('Range');
    expect(tip.textContent).toContain('6');
    expect(tip.textContent).toContain('Headcount');
    expect(tip.textContent).toContain('2823');
    expect(fixture.nativeElement.querySelector('.range-overlay path')).toBeNull();
    const range = [...fixture.nativeElement.querySelectorAll('button')].find((button) => (button as HTMLButtonElement).textContent?.trim() === 'Rg') as HTMLButtonElement;
    range.click();
    fixture.detectChanges();
    expect(app.rangeOn).toBe(true);
    expect(fixture.nativeElement.querySelector('.range-overlay path')).toBeNull();
    const fedLine = fixture.nativeElement.querySelector('.range-overlay rect') as SVGRectElement;
    expect(fedLine).toBeTruthy();
    expect(fixture.nativeElement.querySelector('path.march-unit')).toBeNull();
    expect(fixture.nativeElement.querySelector('path.march-army')).toBeNull();
    (app as unknown as { clearFedHover(): void }).clearFedHover();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('path.march-army')).toBeNull();
    expect(fixture.nativeElement.querySelector('.range-overlay path')).toBeTruthy();
    app.hoverFed(unit, 'own', new MouseEvent('mouseenter', { clientX: 40, clientY: 40 }));
    fixture.detectChanges();
    expect(range.title).toContain('Show firing range');
    expect(range.title).not.toContain('march');

    const tips = [...fixture.nativeElement.querySelectorAll('button')].find((button) => (button as HTMLButtonElement).textContent?.trim() === 'Tips') as HTMLButtonElement;
    tips.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.unit-tip')).toBeNull();
    expect(fixture.nativeElement.querySelector('.range-overlay rect')).toBeTruthy();
    const zoom = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Zoom',
    ) as HTMLButtonElement;
    zoom.click();
    fixture.detectChanges();
    expect(zoom.classList.contains('active')).toBe(true);
    expect(zoom.getAttribute('aria-pressed')).toBe('true');
    expect(app.statusMessage).toContain('drag to form a rectangle');
    expect(zoom.title).toContain('Click map and drag to form a rectangle to zoom into');
    app.onCellClick(click, 11, 1);
    app.onCellClick(click, 13, 3);
    fixture.detectChanges();
    expect(app.visibleColumns()).toEqual([11, 12, 13]);
    expect(app.visibleRows().length).toBe(3);
    zoom.click();
    fixture.detectChanges();
    expect(zoom.classList.contains('active')).toBe(false);
    expect(app.visibleRows().length).toBe(40);
    (fixture.componentInstance as unknown as { onDeployPreviewKey(event: KeyboardEvent): void }).onDeployPreviewKey(
      new KeyboardEvent('keydown', { key: 'z' }),
    );
    fixture.detectChanges();
    expect(zoom.classList.contains('active')).toBe(true);
    (fixture.componentInstance as unknown as { onDeployPreviewKey(event: KeyboardEvent): void }).onDeployPreviewKey(
      new KeyboardEvent('keydown', { key: 'z' }),
    );
    fixture.detectChanges();
    expect(zoom.classList.contains('active')).toBe(false);

    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const layoutMenuLabels = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].map(
      (button) => (button as HTMLButtonElement).textContent?.trim(),
    );
    expect(layoutMenuLabels.some((label) => label === 'Use Laptop screen' || label === 'Use Wider Screen')).toBe(false);
    const shell = fixture.nativeElement.querySelector('.app-shell') as HTMLElement;
    const cellW = Number.parseFloat(shell.style.getPropertyValue('--cell-w'));
    expect(cellW).toBeGreaterThanOrEqual(16);
    if (shell.classList.contains('laptop-layout')) {
      const laptopCellH = Number.parseInt(shell.style.getPropertyValue('--cell-h'), 10);
      expect(laptopCellH).toBeGreaterThanOrEqual(16);
      expect(laptopCellH).toBeLessThanOrEqual(21);
    }
  });

  it('starts Laptop with the sheet closed and remembers Show Header', async () => {
    localStorage.removeItem('ausim.sheet-panel');
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.settings-toggle')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.sheet-toggle')).toBeNull();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const sheetToggle = fixture.nativeElement.querySelector('.sheet-toggle') as HTMLButtonElement;
    expect(sheetToggle.textContent).toContain('Show Header');
    expect(fixture.nativeElement.querySelector('.sheet-fields')).toBeNull();
    expect(fixture.nativeElement.querySelector('#view-menu-toggle')?.textContent).toContain('Orders');
    sheetToggle.click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sheet-toggle')?.textContent).toContain('Show Orders');
    expect(fixture.nativeElement.querySelector('.sheet-fields')).toBeTruthy();
    expect(localStorage.getItem('ausim.sheet-panel')).toBe('open');
  });

  it('switches army from Settings and keeps the order sentence beside the title', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectedArmySide: 'A' | 'B' | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.army-switch')).toBeNull();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const armyItems = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].filter((button) =>
      (button as HTMLButtonElement).textContent?.includes('Change to army'),
    ) as HTMLButtonElement[];
    expect(armyItems.map((button) => button.textContent?.trim())).toEqual(['Change to army B']);
    armyItems[0].click();
    fixture.detectChanges();
    expect(app.selectedArmySide).toBe('B');
    expect(fixture.nativeElement.querySelector('.settings-menu')).toBeNull();
    expect(fixture.nativeElement.querySelector('.deploy-tabs .app-title')?.textContent).toContain('Austerlitz Simulated Battle Planner');
    expect(fixture.nativeElement.querySelector('.status-line')).toBeNull();
    expect(fixture.nativeElement.querySelector('.deploy-heading .order-intent')?.textContent).toContain('Type');
    expect(fixture.nativeElement.querySelector('.map-heading .order-intent')).toBeNull();
    expect(fixture.nativeElement.querySelector('.map.panel > .order-intent')).toBeNull();
    const bannerInfo = fixture.nativeElement.querySelector('.deploy-heading .order-intent') as HTMLElement;
    bannerInfo.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.banner-info-modal')?.textContent).toContain('Type');
    bannerInfo.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.banner-info-modal')).toBeNull();
  });

  it('opens the settings menu from the gear or Escape', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.header-actions .screen-toggle')?.textContent?.trim()).toBe('Replay');
    expect(fixture.nativeElement.querySelector('.settings-menu')).toBeNull();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('.settings-menu') as HTMLElement;
    const menuLabels = [...menu.querySelectorAll('button')].map((button) => (button as HTMLButtonElement).textContent?.trim());
    expect(menuLabels.slice(0, 4)).toEqual(['Load Turn', 'Load SIM', 'Save SIM', 'Save SIM as']);
    expect(menu.querySelector('.settings-sep')).toBeTruthy();
    expect(menuLabels.slice(4)).toEqual([
      'Change to army B',
      'Show Orders',
      'Height numbers Off',
      'Movement path Off',
      'Clear All',
      'Optimise Fed No',
      'Keyboard settings',
    ]);
    const hints = [...menu.querySelectorAll('.settings-hint')].map((hint) => hint.textContent?.trim());
    expect(hints).toEqual(['Esc - open this menu', 'Version 0.7']);
    expect(menu.textContent?.includes('Use Laptop screen') || menu.textContent?.includes('Use Wider Screen')).toBe(false);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.settings-menu')).toBeNull();
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.settings-menu')).toBeTruthy();
  });

  it('shows Fed No optimise preview metrics in the optimise dialog', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, 11, 1);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const optimiseButton = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Optimise Fed No'),
    ) as HTMLButtonElement;
    expect(optimiseButton.disabled).toBe(false);
    optimiseButton.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[aria-label="Optimise Fed No"]') as HTMLElement | null;
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Issues now:');
    expect(dialog?.textContent).toContain('Issues after:');
    expect(dialog?.textContent).toContain('Duplicates now:');
    expect(dialog?.textContent).toContain('Duplicates after:');
  });

  it('starts with height numbers off and toggles them from Settings', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      showHeightNumbers: boolean;
      cellLabel(cell: { feature: string; height: number; token: string }): string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    expect(app.showHeightNumbers).toBe(false);
    expect(app.cellLabel({ feature: 'open', height: 2, token: '.2' })).toBe('');
    expect(app.cellLabel({ feature: 'woods', height: 6, token: 'W6' })).toBe('W');
    const openGlyphs = [...fixture.nativeElement.querySelectorAll('.glyph')].map((glyph) => (glyph as HTMLElement).textContent?.trim() ?? '');
    expect(openGlyphs.some((label) => /^\d$/.test(label))).toBe(false);

    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const heightToggle = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Height numbers'),
    ) as HTMLButtonElement;
    expect(heightToggle.textContent?.trim()).toBe('Height numbers Off');
    heightToggle.click();
    fixture.detectChanges();
    expect(app.showHeightNumbers).toBe(true);
    expect(app.cellLabel({ feature: 'open', height: 2, token: '.2' })).toBe('2');
    expect(app.cellLabel({ feature: 'woods', height: 6, token: 'W6' })).toBe('W6');
    expect(localStorage.getItem('ausim.show-height-numbers')).toBe('on');
    expect(fixture.nativeElement.querySelector('.settings-menu')?.textContent).toContain('Height numbers On');

    const elev = [...fixture.nativeElement.querySelectorAll('.map-view-modes button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Num',
    ) as HTMLButtonElement;
    expect(elev.getAttribute('aria-pressed')).toBe('true');
    elev.click();
    fixture.detectChanges();
    expect(app.showHeightNumbers).toBe(false);
    expect(elev.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows 10 rounds of movement for one selected federation and the white path lines', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      selectChipMode(mode: 'xy' | 'destination1'): void;
      selectFederation(unitId: number, kind: 'own' | 'enemy'): void;
      toggleMove(): void;
      moveOn: boolean;
      showMovementPath: boolean;
      moveReachOutlines(): Array<{ width: number; round: number; color: string }>;
      setMoveRounds(rounds: 3 | 5 | 10): void;
      destOverlay(): Array<{ x1: number; y1: number; x2: number; y2: number }>;
      toggleRange(): void;
      rangeOn: boolean;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 12, 2);
    app.selectChipMode('destination1');
    app.onCellDrop({ preventDefault() {}, dataTransfer: { getData: () => '1' } }, 18, 16);
    app.selectFederation(1, 'own');
    fixture.detectChanges();
    expect(app.showMovementPath).toBe(false);
    expect(fixture.nativeElement.querySelector('.range-overlay line')).toBeNull();
    expect(fixture.nativeElement.querySelector('path.move-reach')).toBeNull();

    const move = [...fixture.nativeElement.querySelectorAll('.map-view-modes button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Move',
    ) as HTMLButtonElement;
    move.click();
    fixture.detectChanges();
    expect(app.moveOn).toBe(true);
    const outlines = app.moveReachOutlines();
    expect(outlines.length).toBeGreaterThan(1);
    expect(outlines[0].round).toBeGreaterThan(outlines[outlines.length - 1].round);
    expect(outlines[0].width).toBeLessThan(outlines[outlines.length - 1].width);
    expect(outlines[0].color).not.toBe(outlines[outlines.length - 1].color);
    expect(fixture.nativeElement.querySelectorAll('path.move-reach').length).toBe(outlines.length);
    const round1 = fixture.nativeElement.querySelector('path.move-reach[data-round="1"]') as SVGPathElement;
    const outer = fixture.nativeElement.querySelector(`path.move-reach[data-round="${outlines[0].round}"]`) as SVGPathElement;
    expect(Number(round1.getAttribute('stroke-width'))).toBeGreaterThan(Number(outer.getAttribute('stroke-width')));
    expect(fixture.nativeElement.querySelector('.range-overlay line')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('path.march-unit')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('text.move-reach-label').length).toBe(outlines.length);
    const path = app.destOverlay()[0];
    expect(path.x1 !== path.x2 || path.y1 !== path.y2).toBe(true);
    app.setMoveRounds(3);
    fixture.detectChanges();
    expect(app.moveReachOutlines().every((outline) => outline.round <= 3)).toBe(true);
    app.toggleRange();
    expect(app.rangeOn).toBe(true);
    expect(app.moveOn).toBe(false);
  });

  it('toggles the selected federation movement path from Settings', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onCellDrop(event: { preventDefault(): void; dataTransfer: { getData(format: string): string } }, x: number, y: number): void;
      selectChipMode(mode: 'xy' | 'destination1'): void;
      selectFederation(unitId: number, kind: 'own' | 'enemy'): void;
      writeCoordinate(unitId: number, mode: 'destination2' | 'altDestination1' | 'altDestination2', coord: { x: number; y: number }): void;
      destOverlay(): Array<{ key: string; x1: number; y1: number; x2: number; y2: number; alt: boolean }>;
      changeDetector: { markForCheck(): void; detectChanges(): void };
      showMovementPath: boolean;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 12, 2);
    app.selectChipMode('destination1');
    app.onCellDrop({ preventDefault() {}, dataTransfer: { getData: () => '1' } }, 18, 16);
    app.selectFederation(1, 'own');
    fixture.detectChanges();
    expect(app.showMovementPath).toBe(false);
    expect(fixture.nativeElement.querySelector('.range-overlay line')).toBeNull();

    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const pathToggle = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Movement path'),
    ) as HTMLButtonElement;
    expect(pathToggle.textContent?.trim()).toBe('Movement path Off');
    pathToggle.click();
    fixture.detectChanges();
    expect(app.showMovementPath).toBe(true);
    expect(localStorage.getItem('ausim.show-movement-path')).toBe('on');
    expect(fixture.nativeElement.querySelector('.settings-menu')?.textContent).toContain('Movement path On');
    expect(fixture.nativeElement.querySelector('.range-overlay line')).toBeTruthy();
    app.writeCoordinate(1, 'altDestination1', { x: 14, y: 8 });
    app.writeCoordinate(1, 'altDestination2', { x: 16, y: 10 });
    app.changeDetector.markForCheck();
    app.changeDetector.detectChanges();
    const altLines = [...fixture.nativeElement.querySelectorAll('.range-overlay line')].filter(
      (line) => (line as SVGLineElement).getAttribute('stroke-dasharray') === '2 4',
    );
    expect(altLines).toHaveLength(2);
    expect(altLines.every((line) => (line as SVGLineElement).getAttribute('stroke') === '#ffffff')).toBe(true);
    const afterD1 = app.destOverlay();
    const d1Line = afterD1.find((line) => line.key === 'd1');
    const ad1FromD1 = afterD1.find((line) => line.key === 'ad1');
    expect(ad1FromD1?.x1).toBe(d1Line?.x2);
    expect(ad1FromD1?.y1).toBe(d1Line?.y2);
    app.writeCoordinate(1, 'destination2', { x: 20, y: 18 });
    const afterD2 = app.destOverlay();
    const d2Line = afterD2.find((line) => line.key === 'd2');
    const ad1FromD2 = afterD2.find((line) => line.key === 'ad1');
    expect(ad1FromD2?.x1).toBe(d2Line?.x2);
    expect(ad1FromD2?.y1).toBe(d2Line?.y2);
  });

  it('saves the current SIM sheet with Ctrl+S', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      downloadSimSheet(): Promise<void>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    const save = vi.spyOn(app, 'downloadSimSheet').mockResolvedValue();
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
    app.onDeployPreviewKey(event);
    expect(event.defaultPrevented).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('opens Orders without the header fields or deploy tray', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    openSheetChoice(fixture, '#plan-tab');
    expect(fixture.nativeElement.querySelector('#view-menu-toggle')?.textContent).toContain('Orders');
    expect(fixture.nativeElement.querySelector('.sheet-fields')).toBeNull();
    expect(fixture.nativeElement.querySelector('.palette-grid')).toBeNull();
    expect(fixture.nativeElement.querySelector('.placed-count')).toBeNull();
    expect(fixture.nativeElement.querySelector('.info-tip')).toBeNull();
    expect(fixture.nativeElement.querySelector('.map')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.chip-display-picker')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.sheet-toggle')).toBeNull();
    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sheet-toggle')?.textContent).toContain('Show Header');

    openSheetChoice(fixture, '#deploy-tab');
    expect(fixture.nativeElement.querySelector('.deploy-heading .placed-count')).toBeNull();
    expect(fixture.nativeElement.querySelector('#deploy-panel .placed-count')?.textContent).toContain('Placed');
    expect(fixture.nativeElement.querySelector('.palette-grid')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.chip-display-picker:not(.deploy-chip-picker)')).toBeNull();
    expect([...fixture.nativeElement.querySelectorAll('.deploy-chip-picker button')].map((button) => (button as HTMLButtonElement).textContent?.trim())).toEqual([
      'EF',
      'Type',
      'Men',
      'HC%',
    ]);
    expect(fixture.nativeElement.querySelector('.map-heading #deploy-panel')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.sheet-head #deploy-panel')).toBeNull();

    openSheetChoice(fixture, '#header-tab');
    expect(fixture.nativeElement.querySelector('.map-heading #header-panel')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.sheet-head #header-panel')).toBeNull();
    expect(fixture.nativeElement.querySelector('.map-view-modes')).toBeTruthy();
  });

  it('shows the clicked empty square in the selected federation line', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      orderIntentLine(): string;
      rows: Array<Array<{ x: number; y: number; token: string; height: number }>>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    const occupied = new Set(
      [...fixture.nativeElement.querySelectorAll('.map-grid .cell')]
        .map((cell, index) => ((cell as HTMLElement).querySelector('.unit-card') ? index : -1))
        .filter((index) => index >= 0),
    );
    const emptyOpen = app.rows.flat().find((cell) => cell.token.startsWith('.') && !occupied.has((cell.y - 1) * 45 + (cell.x - 1)));
    const bush = app.rows.flat().find((cell) => cell.token.startsWith('b') && !occupied.has((cell.y - 1) * 45 + (cell.x - 1)));
    expect(emptyOpen).toBeTruthy();
    expect(bush).toBeTruthy();
    app.onCellClick(new MouseEvent('click'), emptyOpen!.x, emptyOpen!.y);
    fixture.detectChanges();
    expect(app.orderIntentLine()).toBe(`Coordinate: ${emptyOpen!.x}/${emptyOpen!.y}, Height: ${emptyOpen!.height}. Right-click for settings`);
    expect(fixture.nativeElement.querySelector('.order-intent')?.textContent).toContain('Coordinate:');

    app.onCellClick(new MouseEvent('click'), bush!.x, bush!.y);
    fixture.detectChanges();
    expect(app.orderIntentLine()).toBe(`Coordinate: ${bush!.x}/${bush!.y}, Height: ${bush!.height}, bushes. Right-click for settings`);
  });

  it('marks the current view and opens Keyboard settings from the Settings menu', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('#view-menu-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#header-tab')?.classList.contains('active')).toBe(true);
    (fixture.nativeElement.querySelector('#view-menu-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    openSheetChoice(fixture, '#plan-tab');
    (fixture.nativeElement.querySelector('#view-menu-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#plan-tab')?.classList.contains('active')).toBe(true);
    (fixture.nativeElement.querySelector('#view-menu-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.settings-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const keyboardItem = [...fixture.nativeElement.querySelectorAll('.settings-menu button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Keyboard settings'),
    ) as HTMLButtonElement;
    keyboardItem.click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.keyboard-settings') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Ctrl+Z');
    expect(dialog.textContent).toContain('Right-click');
    expect(dialog.textContent).toContain('F10');
    expect(dialog.textContent).toContain('Toggle Zoom');
    expect(dialog.textContent).toContain('Toggle Num');
    expect(dialog.textContent).toContain('Backspace');
    expect(dialog.textContent).toContain('Click');
    expect(dialog.textContent).toContain('Drag');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.keyboard-settings')).toBeNull();
  });

  it('shows order help for the clicked federation only while Help is on', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      selectChipMode(mode: 'order'): void;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-help')).toBeNull();
    expect(fixture.nativeElement.querySelector('.session-bar')).toBeNull();

    const help = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Help',
    ) as HTMLButtonElement;
    help.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-help')?.textContent).toContain('Click a federation');

    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, 11, 1);
    const row = app.federationOrders.get(9);
    if (row) {
      row.primary.order = 11;
      row.primary.additionalOrder = 0;
    }
    fixture.detectChanges();
    const chip = fixture.nativeElement.querySelector('.unit-card.own') as HTMLElement;
    chip.click();
    fixture.detectChanges();
    const panel = fixture.nativeElement.querySelector('.order-help') as HTMLElement;
    expect(panel.textContent).toContain('Federation 9');
    expect(panel.textContent).toContain('Attack if in Reach');
    expect(panel.textContent).toContain('simulated battle movement range');
    expect(panel.textContent).toContain('all troop types');

    help.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-help')).toBeNull();
  });

  it('opens the allowable order list from the federation menu and then the paint choices', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order' | 'formation'): void;
      chooseChoiceValue(value: number): void;
      choiceOptions(): Array<{ value: number; description: string }>;
      federationOrders: Map<number, FederationOrder>;
      chipDisplayMode: string;
      chipLabelMode: string;
      chipText(unit: { id: number; troopCode: string }): string;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      valueEntry: { unitId: number; mode: string; forOrder?: number } | null;
      valueAction: { unitId: number; mode: string; value: number; fresh?: boolean } | null;
      placements: Map<number, { x: number; y: number }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.placements.set(9, { x: 12, y: 2 });

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    fixture.detectChanges();
    const orderList = fixture.nativeElement.querySelector('.choice-picker') as HTMLElement;
    expect(orderList?.textContent).toContain('Attack if in Reach');
    expect(orderList?.textContent).not.toContain('Dig Entrenchments');
    expect(app.choiceOptions().some((option) => option.value === 36)).toBe(false);

    app.chooseChoiceValue(11);
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
    expect(app.chipDisplayMode).toBe('shortName');
    expect(app.chipLabelMode).toBe('shortName');
    const unit = app.selectedArmy!.units.find((item) => item.id === 9)!;
    expect(app.chipText(unit)).toBe(unit.troopCode);
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 9, mode: 'additionalOrder', forOrder: 11 }));
    fixture.detectChanges();
    const additionalList = fixture.nativeElement.querySelector('.choice-picker') as HTMLElement;
    expect(additionalList?.textContent).toContain('all troop types');
    expect(additionalList?.textContent).toContain('artillery');
    app.chooseChoiceValue(0);
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(0);
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 9, mode: 'formation' }));
    expect(app.valueAction).toBeNull();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Column');
    expect(fixture.nativeElement.textContent).not.toContain('Paint same value');

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('formation');
    fixture.detectChanges();
    const formationList = fixture.nativeElement.querySelector('.choice-picker') as HTMLElement;
    expect(formationList?.textContent).toContain('Column');
    expect(formationList?.textContent).not.toContain('Skirmish');
    expect(app.choiceOptions().some((option) => option.value === 3)).toBe(false);
  });

  it('applies a follow order to the selected federation and then takes the leader', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order'): void;
      chooseChoiceValue(value: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own' | 'enemy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      selectChipMode(mode: 'xy'): void;
      choiceOptions(): Array<{ value: number; description: string }>;
      federationOrders: Map<number, FederationOrder>;
      followPick: { unitId: number; order: number; alternative: boolean } | null;
      valueEntry: { mode: string; forOrder?: number } | null;
      valueAction: unknown;
      statusMessage: string;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 8);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX + 1, zone.minY);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(55);
    expect(app.federationOrders.get(9)?.primary.order).toBe(55);
    expect(app.federationOrders.get(8)?.primary.order ?? 0).not.toBe(55);
    expect(app.valueAction).toBeNull();
    expect(app.valueEntry).toBeNull();
    expect(app.followPick).toEqual({ unitId: 9, order: 55, alternative: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Select the federation to follow');
    expect(fixture.nativeElement.textContent).not.toContain('Paint same value');

    app.onChipClick(new MouseEvent('click'), 9, 'own');
    expect(app.federationOrders.get(9)?.primary.additionalOrder ?? null).toBeNull();
    expect(app.followPick).toEqual({ unitId: 9, order: 55, alternative: false });

    app.onChipClick(new MouseEvent('click'), 8, 'own');
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(1);
    expect(app.followPick).toBeNull();
    expect(app.statusMessage).toContain('55 - Swap and follow behind of 1');
    expect(app.valueEntry).toEqual(expect.objectContaining({ unitId: 9, mode: 'formation' }));

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    expect(app.choiceOptions().find((option) => option.value === 55)?.description).toContain('1');
  });

  it('fills a follow additional order from the federation in front when that square is occupied', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order'): void;
      chooseChoiceValue(value: number): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      federationOrders: Map<number, FederationOrder>;
      followPick: { unitId: number; order: number; alternative: boolean } | null;
      valueEntry: { mode: string } | null;
      statusMessage: string;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 8);
    app.onCellClick(click, zone.minX, zone.minY + 1);
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX, zone.minY);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(55);
    expect(app.federationOrders.get(9)?.primary.order).toBe(55);
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(1);
    expect(app.followPick).toBeNull();
    expect(app.statusMessage).toContain('55 - Swap and follow behind of 1');
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'formation' }));
  });

  it('paints a follow order from an empty map square until a click misses a federation', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onCellContextMenu(event: MouseEvent, x: number, y: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      chooseChipModeMenu(mode: 'order'): void;
      chooseChoiceValue(value: number): void;
      chipModeMenu: { paint?: boolean } | null;
      mapPaint: { mode: string; value: number; followerId: number | null } | null;
      federationOrders: Map<number, FederationOrder>;
      chipDisplayMode: string;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 6);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 7);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 8);
    app.onCellClick(click, zone.minX + 2, zone.minY);
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX + 3, zone.minY);

    app.onCellContextMenu(new MouseEvent('contextmenu', { cancelable: true }), zone.minX + 4, zone.minY);
    expect(app.chipModeMenu).toEqual({ paint: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Paint settings');
    expect(fixture.nativeElement.textContent).not.toContain('Remove federation from board');

    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(55);
    expect(app.mapPaint).toEqual({ mode: 'order', value: 55, followerId: null, additionalOrder: null });
    expect(app.chipDisplayMode).toBe('shortName');

    app.onChipClick(new MouseEvent('click'), 9, 'own');
    expect(app.federationOrders.get(9)?.primary.order).toBe(55);
    expect(app.mapPaint?.followerId).toBe(9);
    app.onChipClick(new MouseEvent('click'), 8, 'own');
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(3);
    expect(app.mapPaint?.followerId).toBeNull();

    app.onChipClick(new MouseEvent('click'), 7, 'own');
    app.onChipClick(new MouseEvent('click'), 6, 'own');
    expect(app.federationOrders.get(7)?.primary.order).toBe(55);
    expect(app.federationOrders.get(7)?.primary.additionalOrder).toBe(1);
    expect(app.federationOrders.get(8)?.primary.order ?? 0).not.toBe(55);

    app.onCellClick(new MouseEvent('click'), zone.minX + 4, zone.minY);
    expect(app.mapPaint).toBeNull();
  });

  it('copies orders with ctrl-c and pastes them with ctrl-v, leaving coordinates unchanged', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    app.placements.set(8, { x: zone.minX, y: zone.minY });
    app.placements.set(9, { x: zone.minX + 1, y: zone.minY });
    const source = app.federationOrders.get(8) ?? {
      federation: 8,
      battalionGroup: 8,
      start: { x: zone.minX, y: zone.minY },
      primary: {
        startAttack: 3,
        order: 11,
        additionalOrder: 0,
        formation: 1,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
      alternative: {
        condition: 12,
        order: 32,
        additionalOrder: null,
        formation: 2,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
    };
    source.primary.startAttack = 3;
    source.primary.order = 11;
    source.primary.additionalOrder = 0;
    source.primary.formation = 1;
    source.alternative.condition = 12;
    source.alternative.order = 32;
    source.alternative.formation = 2;
    source.primary.destination1 = { x: 12, y: 4 };
    source.primary.destination2 = { x: 13, y: 5 };
    source.alternative.destination1 = { x: null, y: null };
    source.alternative.destination2 = { x: 14, y: 6 };
    app.federationOrders.set(8, source);
    const target = app.federationOrders.get(9) ?? {
      ...source,
      federation: 9,
      start: { x: zone.minX + 1, y: zone.minY },
      primary: { ...source.primary, destination1: { ...source.primary.destination1 }, destination2: { ...source.primary.destination2 } },
      alternative: {
        ...source.alternative,
        destination1: { x: 20, y: 8 },
        destination2: { x: null, y: null },
      },
    };
    target.battalionGroup = 9;
    target.start = { x: zone.minX + 1, y: zone.minY };
    target.primary.destination1 = { x: 21, y: 9 };
    target.primary.destination2 = { x: 22, y: 10 };
    target.alternative.destination1 = { x: 20, y: 8 };
    target.alternative.destination2 = { x: 23, y: 11 };
    app.federationOrders.set(9, target);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 8, 'own');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Copy and Paste');
    app.onChipClick(new MouseEvent('click'), 8, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }));
    app.onChipClick(new MouseEvent('click'), 9, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }));
    expect(app.federationOrders.get(9)?.battalionGroup).toBe(9);
    expect(app.federationOrders.get(9)?.primary.startAttack).toBe(3);
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(0);
    expect(app.federationOrders.get(9)?.primary.formation).toBe(1);
    expect(app.federationOrders.get(9)?.alternative.condition).toBe(12);
    expect(app.federationOrders.get(9)?.alternative.order).toBe(32);
    expect(app.federationOrders.get(9)?.alternative.formation).toBe(2);
    expect(app.federationOrders.get(9)?.start).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.placements.get(9)).toEqual({ x: zone.minX + 1, y: zone.minY });
    expect(app.federationOrders.get(9)?.primary.destination1).toEqual({ x: 21, y: 9 });
    expect(app.federationOrders.get(9)?.primary.destination2).toEqual({ x: 22, y: 10 });
    expect(app.federationOrders.get(9)?.alternative.destination1).toEqual({ x: 20, y: 8 });
    expect(app.federationOrders.get(9)?.alternative.destination2).toEqual({ x: 23, y: 11 });
  });

  it('keeps copied orders until a new copy and pastes onto each selected federation', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    const zone = app.setupZones[app.selectedArmySide];
    app.placements.set(7, { x: zone.minX, y: zone.minY });
    app.placements.set(8, { x: zone.minX + 1, y: zone.minY });
    app.placements.set(9, { x: zone.minX + 2, y: zone.minY });
    app.federationOrders.set(8, {
      federation: 8,
      battalionGroup: 8,
      start: { x: zone.minX + 1, y: zone.minY },
      primary: {
        startAttack: 0,
        order: 11,
        additionalOrder: 0,
        formation: 1,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
      alternative: {
        condition: null,
        order: null,
        additionalOrder: null,
        formation: null,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
    });

    app.onChipClick(new MouseEvent('click'), 8, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }));
    app.onChipClick(new MouseEvent('click'), 7, 'own');
    app.onChipClick(new MouseEvent('click', { ctrlKey: true }), 9, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }));
    expect(app.federationOrders.get(7)?.battalionGroup).not.toBe(8);
    expect(app.federationOrders.get(9)?.battalionGroup).not.toBe(8);
    expect(app.federationOrders.get(7)?.primary.order).toBe(11);
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
  });

  it('does not paste an additional order when the paired order cannot be used', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      selectedArmy: { units: Array<{ id: number; troopCode: string }> } | null;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    (app as unknown as { onArmySelected(army: string): void }).onArmySelected('Army B');
    const pioneer = app.selectedArmy!.units.find((unit) => unit.troopCode.trim().toLowerCase() === 'pi')!;
    const infantry = app.selectedArmy!.units.find((unit) => unit.troopCode.trim().toLowerCase() !== 'pi')!;
    const zone = app.setupZones[app.selectedArmySide];
    app.placements.set(pioneer.id, { x: zone.minX, y: zone.minY });
    app.placements.set(infantry.id, { x: zone.minX + 1, y: zone.minY });
    const blank = (id: number): FederationOrder => ({
      federation: id,
      battalionGroup: id,
      start: { x: zone.minX, y: zone.minY },
      primary: {
        startAttack: 0,
        order: 0,
        additionalOrder: null,
        formation: 1,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
      alternative: {
        condition: null,
        order: null,
        additionalOrder: null,
        formation: null,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
    });
    const pioneerRow = app.federationOrders.get(pioneer.id) ?? blank(pioneer.id);
    pioneerRow.primary.order = 36;
    pioneerRow.primary.additionalOrder = 0;
    app.federationOrders.set(pioneer.id, pioneerRow);
    const infantryRow = app.federationOrders.get(infantry.id) ?? blank(infantry.id);
    infantryRow.primary.order = 11;
    infantryRow.primary.additionalOrder = 0;
    app.federationOrders.set(infantry.id, infantryRow);

    app.onChipClick(new MouseEvent('click'), pioneer.id, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }));
    app.onChipClick(new MouseEvent('click'), infantry.id, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }));
    expect(app.federationOrders.get(infantry.id)?.primary.order).toBe(11);
    expect(app.federationOrders.get(infantry.id)?.primary.additionalOrder).toBe(0);
  });

  it('does not paste a follow order that would make a federation follow itself', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      selectChipMode(mode: 'xy'): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      federationOrders: Map<number, FederationOrder>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    (app as unknown as { onArmySelected(army: string): void }).onArmySelected('Army A');
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 8);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    const blank = (id: number): FederationOrder => ({
      federation: id,
      battalionGroup: id,
      start: { x: zone.minX, y: zone.minY },
      primary: {
        startAttack: 0,
        order: 0,
        additionalOrder: null,
        formation: 1,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
      alternative: {
        condition: null,
        order: null,
        additionalOrder: null,
        formation: null,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
      },
    });
    const follower = app.federationOrders.get(9) ?? blank(9);
    follower.primary.order = 55;
    follower.primary.additionalOrder = 1;
    app.federationOrders.set(9, follower);
    const leader = app.federationOrders.get(8) ?? blank(8);
    leader.primary.order = 11;
    leader.primary.additionalOrder = 0;
    app.federationOrders.set(8, leader);

    app.onChipClick(new MouseEvent('click'), 9, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }));
    app.onChipClick(new MouseEvent('click'), 8, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }));
    expect(app.federationOrders.get(8)?.primary.order).toBe(11);
    expect(app.federationOrders.get(8)?.primary.additionalOrder).toBe(0);
  });

  it('continues settings from the chosen field and stops when Apply is pressed', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'altCondition' | 'altFormation'): void;
      chooseChoiceValue(value: number): void;
      applySettingsWalk(): void;
      settingsWalkHasChange(): boolean;
      choiceOptions(): Array<{ value: number; description: string }>;
      valueEntry: { mode: string } | null;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.placements.set(9, { x: 12, y: 2 });

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Apply changes');
    app.chooseChipModeMenu('altCondition');
    fixture.detectChanges();
    expect(app.settingsWalkHasChange()).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain('Apply changes');
    expect(app.choiceOptions().some((option) => option.value === 12)).toBe(true);
    app.chooseChoiceValue(12);
    fixture.detectChanges();
    expect(app.federationOrders.get(9)?.alternative.condition).toBe(12);
    expect(app.valueEntry).toEqual(expect.objectContaining({ mode: 'altOrder' }));
    expect(app.settingsWalkHasChange()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Apply changes');
    app.applySettingsWalk();
    expect(app.valueEntry).toBeNull();
    expect(app.federationOrders.get(9)?.alternative.order ?? null).toBeNull();

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('altFormation');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Column');
    expect(app.choiceOptions().some((option) => option.value === 3)).toBe(false);
  });

  it('adds another federation to the selection with ctrl-click', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      inMapFederationGroup(unitId: number, kind: 'own'): boolean;
      placements: Map<number, { x: number; y: number }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.placements.set(8, { x: 12, y: 2 });
    app.placements.set(9, { x: 13, y: 2 });

    app.onChipClick(new MouseEvent('click'), 8, 'own');
    app.onChipClick(new MouseEvent('click', { ctrlKey: true }), 9, 'own');
    expect(app.inMapFederationGroup(8, 'own')).toBe(true);
    expect(app.inMapFederationGroup(9, 'own')).toBe(true);
  });

  it('coaches order choices and writes a live order sentence', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order' | 'altCondition'): void;
      chooseChoiceValue(value: number): void;
      choiceOptions(): Array<{ value: number; description: string; detail?: string; warning?: string }>;
      orderIntentLine(): string;
      federationOrders: Map<number, FederationOrder>;
      writeCoordinate(unitId: number, mode: 'destination1', coord: { x: number; y: number }): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    const zone = app.setupZones[app.selectedArmySide];
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 103);
    app.onCellClick(click, zone.minX + 1, zone.minY);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    fixture.detectChanges();
    expect(app.choiceOptions().find((option) => option.value === 11)?.detail).toContain('simulated battle movement range');
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).toContain('Attack if in Reach');
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).not.toContain('simulated battle movement range');
    expect(fixture.nativeElement.querySelector('.app-shell.choice-open .help-toggle')).toBeTruthy();
    const help = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === 'Help',
    ) as HTMLButtonElement;
    help.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-help')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).toContain('simulated battle movement range');

    app.chooseChoiceValue(11);
    expect(app.choiceOptions().find((option) => option.value === 0)?.warning).toContain('every troop type');
    expect(app.choiceOptions().find((option) => option.value === 30)?.warning).toContain('will not attack');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).toContain('every troop type');
    help.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).toContain('all troop types');
    expect(fixture.nativeElement.querySelector('.choice-picker')?.textContent).not.toContain('every troop type');
    app.chooseChoiceValue(0);
    app.chooseChoiceValue(1);
    app.writeCoordinate(9, 'destination1', { x: 18, y: 12 });
    app.onChipClick(click, 9, 'own');
    expect(app.orderIntentLine()).toContain('Attack if in Reach, attacking all troop types, in column, marching toward 18/12.');

    const row = app.federationOrders.get(9)!;
    row.alternative.condition = 12;
    row.alternative.order = 13;
    row.alternative.additionalOrder = 5;
    row.alternative.formation = 1;
    row.alternative.destination1 = { x: 10, y: 8 };
    expect(app.orderIntentLine()).toContain('If beginning of battle round 12, Staged Retreat, keeping 5 coordinates');

    app.onChipContextMenu(new MouseEvent('contextmenu'), 103, 'own');
    app.chooseChipModeMenu('order');
    expect(app.choiceOptions().find((option) => option.value === 11)?.warning).toContain('wiped out');
  });

  it('undoes the last order change, including a settings walk and a group write', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order'): void;
      chooseChoiceValue(value: number): void;
      applySettingsWalk(): void;
      undoLastOrderChange(): void;
      canUndoOrders(): boolean;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    const zone = app.setupZones[app.selectedArmySide];
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX, zone.minY);
    expect(app.placements.has(9)).toBe(true);
    expect(app.canUndoOrders()).toBe(true);

    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(11);
    app.chooseChoiceValue(0);
    app.chooseChoiceValue(1);
    app.applySettingsWalk();
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(0);
    expect(app.federationOrders.get(9)?.primary.formation).toBe(1);

    app.undoLastOrderChange();
    expect(app.federationOrders.get(9)?.primary.order).toBe(0);
    expect(app.federationOrders.get(9)?.primary.additionalOrder ?? null).toBeNull();

    app.undoLastOrderChange();
    expect(app.placements.has(9)).toBe(false);
    expect(app.canUndoOrders()).toBe(false);

    app.onPaletteUnitClick(click, 8);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onChipClick(click, 8, 'own');
    app.onChipClick(new MouseEvent('click', { ctrlKey: true }), 9, 'own');
    app.onChipContextMenu(new MouseEvent('contextmenu'), 8, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(12);
    app.chooseChoiceValue(0);
    app.applySettingsWalk();
    expect(app.federationOrders.get(8)?.primary.order).toBe(12);
    expect(app.federationOrders.get(9)?.primary.order).toBe(12);

    app.undoLastOrderChange();
    expect(app.federationOrders.get(8)?.primary.order).toBe(0);
    expect(app.federationOrders.get(9)?.primary.order).toBe(0);
  });

  it('redoes an undone order change with Ctrl+Y and drops redo after a new change', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipContextMenu(event: MouseEvent, unitId: number, kind: 'own'): void;
      chooseChipModeMenu(mode: 'order'): void;
      chooseChoiceValue(value: number): void;
      applySettingsWalk(): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      canUndoOrders(): boolean;
      canRedoOrders(): boolean;
      federationOrders: Map<number, FederationOrder>;
      placements: Map<number, { x: number; y: number }>;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      statusMessage: string;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    const zone = app.setupZones[app.selectedArmySide];
    app.onPaletteUnitClick(click, 9);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(11);
    app.chooseChoiceValue(0);
    app.chooseChoiceValue(1);
    app.applySettingsWalk();
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
    expect(app.canRedoOrders()).toBe(false);

    const undoEvent = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true });
    app.onDeployPreviewKey(undoEvent);
    expect(undoEvent.defaultPrevented).toBe(true);
    expect(app.federationOrders.get(9)?.primary.order).toBe(0);
    expect(app.canRedoOrders()).toBe(true);

    const redoEvent = new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, cancelable: true });
    app.onDeployPreviewKey(redoEvent);
    expect(redoEvent.defaultPrevented).toBe(true);
    expect(app.federationOrders.get(9)?.primary.order).toBe(11);
    expect(app.federationOrders.get(9)?.primary.additionalOrder).toBe(0);
    expect(app.canRedoOrders()).toBe(false);
    expect(app.statusMessage).toBe('Redid the last order change.');

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true }));
    expect(app.federationOrders.get(9)?.primary.order).toBe(0);
    app.onChipContextMenu(new MouseEvent('contextmenu'), 9, 'own');
    app.chooseChipModeMenu('order');
    app.chooseChoiceValue(12);
    app.chooseChoiceValue(0);
    app.applySettingsWalk();
    expect(app.federationOrders.get(9)?.primary.order).toBe(12);
    expect(app.canRedoOrders()).toBe(false);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, cancelable: true }));
    expect(app.federationOrders.get(9)?.primary.order).toBe(12);
  });

  it('highlights the current coordinate field and marks assigned alternative destinations', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      selectChipMode(mode: 'shortName' | 'xy' | 'destination1' | 'destination2' | 'altDestination1' | 'altDestination2' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      selectedArmy: { units: Array<{ id: number }> } | null;
      federationOrders: Map<number, FederationOrder>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();
    openSheetChoice(fixture, '#plan-tab');

    const field = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('.chip-mode')].find((node) =>
        (node as HTMLElement).querySelector('button')?.textContent?.trim() === label,
      ) as HTMLElement | undefined;

    expect(field('XY')?.classList.contains('coord-current')).toBe(true);
    expect(field('D1')?.classList.contains('coord-current')).toBe(false);
    expect(field('AD1')?.classList.contains('alt-dest-current')).toBe(false);

    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const start = { x: zone.minX, y: zone.minY + 1 };
    const d1 = { x: zone.minX + 1, y: zone.minY + 1 };
    const ad1 = { x: zone.minX + 2, y: zone.minY + 1 };
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, start.x, start.y);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, start.x + 1, start.y);
    const first = app.federationOrders.get(1)!;
    first.primary.destination1 = { x: d1.x, y: d1.y };
    first.alternative.destination1 = { x: ad1.x, y: ad1.y };

    app.selectChipMode('destination1');
    fixture.detectChanges();
    expect(field('XY')?.classList.contains('coord-current')).toBe(false);
    expect(field('D1')?.classList.contains('coord-current')).toBe(true);
    expect(field('D2')?.classList.contains('coord-current')).toBe(false);

    app.selectChipMode('order');
    fixture.detectChanges();
    expect(field('D1')?.classList.contains('coord-current')).toBe(true);

    app.selectChipMode('destination2');
    fixture.detectChanges();
    expect(field('D1')?.classList.contains('coord-current')).toBe(false);
    expect(field('D2')?.classList.contains('coord-current')).toBe(true);

    app.selectChipMode('altDestination1');
    fixture.detectChanges();
    expect(field('AD1')?.classList.contains('coord-current')).toBe(true);
    expect(field('AD1')?.classList.contains('alt-dest-current')).toBe(true);
    expect(field('AD2')?.classList.contains('alt-dest-current')).toBe(false);
    const assigned = [...fixture.nativeElement.querySelectorAll('.cell-chips .unit-card.alt-dest-assigned')];
    expect(assigned.map((node) => (node as HTMLElement).getAttribute('data-unit-id'))).toEqual(['1']);

    app.selectChipMode('altDestination2');
    fixture.detectChanges();
    expect(field('AD1')?.classList.contains('coord-current')).toBe(false);
    expect(field('AD2')?.classList.contains('coord-current')).toBe(true);
    expect(field('AD2')?.classList.contains('alt-dest-current')).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.cell-chips .unit-card.alt-dest-assigned').length).toBe(0);
  });

  it('selects map federations like Explorer and keeps the selection after a move', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy' | 'order'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onCellMouseDown(event: MouseEvent, x: number, y: number): void;
      onCellMouseEnter(event: MouseEvent, x: number, y: number): void;
      onDocumentMouseUp(): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      inMapFederationGroup(unitId: number, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      highlightedFederationId: number | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);

    app.selectChipMode('order');
    app.onChipClick(click, 1, 'own');
    app.onCellClick(click, zone.minX + 4, zone.minY);
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY });
    expect(app.highlightedFederationId).toBeNull();

    app.onCellMouseDown(new MouseEvent('mousedown'), zone.minX, zone.minY + 1);
    app.onCellMouseEnter(new MouseEvent('mousemove'), zone.minX + 1, zone.minY);
    app.onDocumentMouseUp();
    app.onCellClick(click, zone.minX + 1, zone.minY);
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);
    expect(app.inMapFederationGroup(3, 'own')).toBe(false);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);
    expect(app.inMapFederationGroup(3, 'own')).toBe(true);

    app.onChipClick(click, 1, 'own');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(app.placements.has(1)).toBe(false);
    expect(app.placements.has(2)).toBe(true);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(app.highlightedFederationId).toBeNull();
  });

  it('pastes a map or tray selection into a Shift-drag box', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy' | 'destination1'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onCellMouseDown(event: MouseEvent, x: number, y: number): void;
      onCellMouseEnter(event: MouseEvent, x: number, y: number): void;
      onDocumentMouseUp(): void;
      inMapFederationGroup(unitId: number, kind: 'own'): boolean;
      inDeployGroup(unitId: number): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
      federationOrders: Map<number, FederationOrder>;
      highlightedFederationId: number | null;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const shift = new MouseEvent('click', { shiftKey: true });
    const shiftDown = new MouseEvent('mousedown', { shiftKey: true, button: 0 });
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);

    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    expect(app.inMapFederationGroup(1, 'own')).toBe(true);
    expect(app.inMapFederationGroup(2, 'own')).toBe(true);
    expect(app.inMapFederationGroup(3, 'own')).toBe(true);

    app.onCellMouseDown(shiftDown, zone.minX, zone.minY + 2);
    app.onCellMouseEnter(shift, zone.minX + 1, zone.minY + 2);
    app.onDocumentMouseUp();
    app.onCellClick(shift, zone.minX + 1, zone.minY + 2);
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY + 2 });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY + 2 });
    expect(app.placements.get(3)).toEqual({ x: zone.minX + 2, y: zone.minY });
    expect(app.inMapFederationGroup(3, 'own')).toBe(true);
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.inMapFederationGroup(2, 'own')).toBe(false);

    app.onChipClick(click, 3, 'own');
    app.onCellMouseDown(shiftDown, zone.minX + 3, zone.minY + 2);
    app.onCellMouseEnter(shift, zone.minX + 3, zone.minY + 3);
    app.onDocumentMouseUp();
    app.onCellClick(shift, zone.minX + 3, zone.minY + 3);
    expect(app.placements.get(3)).toEqual({ x: zone.minX + 3, y: zone.minY + 2 });
    expect(app.highlightedFederationId).toBeNull();

    app.onPaletteUnitClick(click, 4);
    app.onPaletteUnitClick(shift, 6);
    expect(app.inDeployGroup(4)).toBe(true);
    expect(app.inDeployGroup(6)).toBe(true);
    app.onCellMouseDown(shiftDown, zone.minX, zone.minY + 4);
    app.onCellMouseEnter(shift, zone.minX, zone.minY + 4);
    app.onDocumentMouseUp();
    expect(app.placements.has(4)).toBe(false);
    app.onCellMouseDown(shiftDown, zone.minX, zone.minY + 4);
    app.onCellMouseEnter(shift, zone.minX + 1, zone.minY + 4);
    app.onDocumentMouseUp();
    app.onCellClick(shift, zone.minX + 1, zone.minY + 4);
    expect(app.placements.get(4)).toEqual({ x: zone.minX, y: zone.minY + 4 });
    expect(app.placements.get(5)).toEqual({ x: zone.minX + 1, y: zone.minY + 4 });
    expect(app.inDeployGroup(6)).toBe(true);
    expect(app.placements.has(6)).toBe(false);

    app.onChipClick(click, 4, 'own');
    app.selectChipMode('destination1');
    app.onCellMouseDown(shiftDown, zone.minX + 4, zone.minY);
    app.onCellMouseEnter(shift, zone.minX + 4, zone.minY + 1);
    app.onDocumentMouseUp();
    app.onCellClick(shift, zone.minX + 4, zone.minY + 1);
    expect(app.federationOrders.get(4)?.primary.destination1).toEqual({ x: zone.minX + 4, y: zone.minY });
    expect(app.highlightedFederationId).toBeNull();
  });

  it('drops a selected map group on mouse release and marks the selection box', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      confirmClearAll(): void;
      selectChipMode(mode: 'xy'): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onChipClick(event: MouseEvent, unitId: number, kind: 'own'): void;
      onChipMouseDown(event: MouseEvent, unitId: number, kind: 'own'): void;
      onDocumentMouseMove(event: MouseEvent): void;
      onDocumentMouseUp(event?: MouseEvent): void;
      cellShadow(cell: { x: number; y: number; token: string; feature: 'open'; height: number }): string;
      inMapFederationGroup(unitId: number, kind: 'own'): boolean;
      setupZones: { A: { minX: number; minY: number }; B: { minX: number; minY: number } };
      selectedArmySide: 'A' | 'B';
      placements: Map<number, { x: number; y: number }>;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.confirmClearAll();
    const zone = app.setupZones[app.selectedArmySide];
    const click = new MouseEvent('click');
    const shift = new MouseEvent('click', { shiftKey: true });
    app.selectChipMode('xy');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, zone.minX, zone.minY);
    app.onPaletteUnitClick(click, 2);
    app.onCellClick(click, zone.minX + 1, zone.minY);
    app.onPaletteUnitClick(click, 3);
    app.onCellClick(click, zone.minX + 2, zone.minY);
    app.onChipClick(click, 1, 'own');
    app.onCellClick(shift, zone.minX + 2, zone.minY);
    fixture.detectChanges();
    const plain = (x: number, y: number) => ({ x, y, token: '.', feature: 'open' as const, height: 1 });
    expect(app.cellShadow(plain(zone.minX, zone.minY))).toContain('inset 0 3px 0 #fff');
    expect(app.cellShadow(plain(zone.minX + 2, zone.minY))).toContain('inset -3px 0 0 #fff');

    const chip = fixture.nativeElement.querySelector('.cell-chips .unit-card.own[data-unit-id="1"]') as HTMLElement;
    const target = [...fixture.nativeElement.querySelectorAll('.map-grid .cell')].find((cell) => {
      const node = cell as HTMLElement;
      return node.dataset['x'] === String(zone.minX) && node.dataset['y'] === String(zone.minY + 2);
    }) as HTMLElement;
    document.elementFromPoint = () => target;
    app.onChipMouseDown(new MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 10 }), 1, 'own');
    app.onDocumentMouseMove(new MouseEvent('mousemove', { buttons: 1, clientX: 40, clientY: 40 }));
    const preview = document.querySelector('.pointer-drag-preview');
    expect(preview?.parentElement).toBe(document.body);
    expect(getComputedStyle(preview as HTMLElement).position).toBe('fixed');
    expect(preview?.querySelectorAll('.unit-card.own')).toHaveLength(3);
    expect([...preview!.querySelectorAll('.chip-text')].map((node) => node.textContent?.trim()).sort()).toEqual(
      [...fixture.nativeElement.querySelectorAll('.cell-chips .unit-card.own.range-selected .chip-text')]
        .map((node) => (node as HTMLElement).textContent?.trim())
        .sort(),
    );
    app.onDocumentMouseUp(new MouseEvent('mouseup', { clientX: 40, clientY: 40 }));
    expect(document.querySelector('.pointer-drag-preview')).toBeNull();
    expect(app.placements.get(1)).toEqual({ x: zone.minX, y: zone.minY + 2 });
    expect(app.placements.get(2)).toEqual({ x: zone.minX + 1, y: zone.minY + 2 });
    expect(app.placements.get(3)).toEqual({ x: zone.minX + 2, y: zone.minY + 2 });
    expect(app.inMapFederationGroup(1, 'own')).toBe(false);
    expect(app.inMapFederationGroup(2, 'own')).toBe(false);
    expect(app.inMapFederationGroup(3, 'own')).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.status-line')).toBeNull();
    expect(fixture.nativeElement.querySelector('.order-intent')?.textContent).toContain('Moved 3 federations.');
  });

  it('toggles hide, command, range, order errors, and height numbers with H C R E and N', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onPaletteUnitClick(event: MouseEvent, unitId: number): void;
      onCellClick(event: MouseEvent, x: number, y: number): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      fedsHidden: boolean;
      cmdOn: boolean;
      rangeOn: boolean;
      errorsOn: boolean;
      tipsOn: boolean;
      cellChips(x: number, y: number): unknown[];
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    const click = new MouseEvent('click');
    app.onPaletteUnitClick(click, 1);
    app.onCellClick(click, 11, 1);
    fixture.detectChanges();
    expect(app.cellChips(11, 1).length).toBeGreaterThan(0);
    expect(app.cmdOn).toBe(true);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'h' }));
    fixture.detectChanges();
    expect(app.fedsHidden).toBe(true);
    expect(app.cellChips(11, 1)).toEqual([]);
    app.onDeployPreviewKey(new KeyboardEvent('keyup', { key: 'h' }));
    fixture.detectChanges();
    expect(app.fedsHidden).toBe(true);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'h' }));
    fixture.detectChanges();
    expect(app.fedsHidden).toBe(false);
    expect(app.cellChips(11, 1).length).toBeGreaterThan(0);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c' }));
    expect(app.cmdOn).toBe(false);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c' }));
    expect(app.cmdOn).toBe(true);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'r' }));
    expect(app.rangeOn).toBe(true);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'r' }));
    expect(app.rangeOn).toBe(false);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'm' }));
    expect((app as unknown as { moveOn: boolean }).moveOn).toBe(true);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'm' }));
    expect((app as unknown as { moveOn: boolean }).moveOn).toBe(false);

    app.tipsOn = true;
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'e' }));
    expect(app.errorsOn).toBe(true);
    expect(app.tipsOn).toBe(false);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'e' }));
    expect(app.errorsOn).toBe(false);

    const heightNumbersBefore = (app as unknown as { showHeightNumbers: boolean }).showHeightNumbers;
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'n' }));
    expect((app as unknown as { showHeightNumbers: boolean }).showHeightNumbers).toBe(!heightNumbersBefore);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'n' }));
    expect((app as unknown as { showHeightNumbers: boolean }).showHeightNumbers).toBe(heightNumbersBefore);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }));
    expect(app.cmdOn).toBe(true);
  });

  it('uses A B and F1 to F5 for army, help, sheet views, and replay', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
      selectedArmySide: 'A' | 'B' | null;
      sheetView: 'header' | 'deploy' | 'plan';
      help: { on(): boolean };
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'b' }));
    expect(app.selectedArmySide).toBe('B');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'a' }));
    expect(app.selectedArmySide).toBe('A');

    const helpWasOn = app.help.on();
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F1' }));
    expect(app.help.on()).toBe(!helpWasOn);
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F1' }));
    expect(app.help.on()).toBe(helpWasOn);

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F3' }));
    expect(app.sheetView).toBe('deploy');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F2' }));
    expect(app.sheetView).toBe('header');
    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F4' }));
    expect(app.sheetView).toBe('plan');
  });

  it('opens and closes Keyboard settings with F10', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      onArmySelected(army: string): void;
      onDeployPreviewKey(event: KeyboardEvent): void;
    };
    const body = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([body], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    app.onArmySelected('Army A');
    fixture.detectChanges();

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.keyboard-settings') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('F10');
    expect(dialog.textContent).toContain('Delete, Backspace');
    expect(dialog.textContent).toContain('Ctrl+A');
    expect(dialog.textContent).toContain('Shift-drag');

    app.onDeployPreviewKey(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.keyboard-settings')).toBeNull();
  });

  it('loads the one matching SIM sheet after a setup turn even when a draft exists', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      onTurnFileSelected(event: Event): Promise<void>;
      turnLoadChoice: { simFiles: unknown[] } | null;
    };
    const excel = TestBed.inject(ExcelExportService);
    vi.spyOn(excel, 'matchingSimFiles').mockResolvedValue([
      { fileName: '124D0113_Sim196_RS.xlsx', modifiedAt: Date.parse('2026-12-26T12:58:00') },
    ]);
    const readWorkbook = vi.spyOn(excel, 'readWorkbook').mockResolvedValue(new ArrayBuffer(8));
    vi.spyOn(excel, 'readSetup').mockResolvedValue({
      army: 'A',
      generalFederation: null,
      processDate: null,
      placements: [],
      federationOrders: [],
      fortressEntrenchments: [],
    });
    const setup = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const file = new File([setup], '124D0113.txt', { type: 'text/plain' });
    await app.onTurnFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();
    expect(app.turnLoadChoice).toBeNull();
    expect(readWorkbook).toHaveBeenCalled();
  });
});
