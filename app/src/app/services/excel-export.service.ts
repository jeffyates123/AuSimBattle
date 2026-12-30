import { Injectable } from '@angular/core';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { BattleHeader, FederationOrder } from '../models/battle';
import { ArmySide, Coordinate } from '../models/turn';
import { simSheetValidationResults, SimSheetValidationRow } from './sim-sheet-validation';
import { isOpponentSimFileName, opponentSimNameMatches, simSheetNameMatches } from './turn-archive-name';

export interface SimSheetPlacement {
  id: number;
  x: number;
  y: number;
}

export interface SimFileChoice {
  fileName: string;
  modifiedAt: number | null;
}

export interface SimSheetSetup {
  army: ArmySide | null;
  generalFederation: number | null;
  processDate: string | null;
  placements: SimSheetPlacement[];
  federationOrders: FederationOrder[];
  fortressEntrenchments: Array<{ x: number | null; y: number | null }>;
}

@Injectable({ providedIn: 'root' })
export class ExcelExportService {
  private readonly templateUrl = 'SIM%20Sheet%20v0.6-Template.xlsx';
  private readonly savedPrefix = 'ausim.simsheet.';
  async exportSetup(
    header: BattleHeader,
    army: ArmySide,
    placements: Map<number, Coordinate>,
    federationOrders: Map<number, FederationOrder>,
    fortressEntrenchments: Array<{ x: number | null; y: number | null }> = [],
    downloadName?: string,
  ): Promise<ArrayBuffer> {
    const template = await fetch(this.templateUrl);
    if (!template.ok) {
      throw new Error('The SIM sheet template could not be loaded.');
    }
    const out = await this.fillTemplate(
      await template.arrayBuffer(),
      header,
      army,
      placements,
      federationOrders,
      fortressEntrenchments,
    );
    const fileName = downloadName ?? this.fileName(header);
    this.rememberWorkbook(fileName, out);
    return out;
  }

  downloadWorkbook(data: ArrayBuffer, fileName: string): void {
    const blob = new Blob([data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    this.downloadBlob(blob, fileName);
  }

  async pickSaveFile(suggestedName: string): Promise<
    { kind: 'handle'; handle: FileSystemFileHandle } | { kind: 'download' } | { kind: 'cancelled' }
  > {
    const picker = (
      window as Window & {
        showSaveFilePicker?: (options: {
          suggestedName: string;
          types: Array<{ description: string; accept: Record<string, string[]> }>;
        }) => Promise<FileSystemFileHandle>;
      }
    ).showSaveFilePicker;
    if (typeof picker !== 'function') {
      return { kind: 'download' };
    }
    try {
      const handle = await picker({
        suggestedName,
        types: [
          {
            description: 'Excel workbook',
            accept: {
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            },
          },
        ],
      });
      return { kind: 'handle', handle };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { kind: 'cancelled' };
      }
      return { kind: 'download' };
    }
  }

  async writePickedFile(handle: FileSystemFileHandle, data: ArrayBuffer, fileName: string): Promise<void> {
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
    this.rememberWorkbook(fileName, data);
  }

  async fillTemplate(
    template: ArrayBuffer,
    header: BattleHeader,
    army: ArmySide,
    placements: Map<number, Coordinate>,
    federationOrders: Map<number, FederationOrder>,
    fortressEntrenchments: Array<{ x: number | null; y: number | null }> = [],
  ): Promise<ArrayBuffer> {
    const zip = await JSZip.loadAsync(template);
    const sheetFile = zip.file('xl/worksheets/sheet1.xml');
    if (!sheetFile) {
      throw new Error('The SIM sheet template has no sheet to fill.');
    }

    let sheetXml = await sheetFile.async('string');
    sheetXml = this.writeHeaderXml(sheetXml, header, army);
    sheetXml = this.writeFortressXml(sheetXml, fortressEntrenchments);
    sheetXml = this.writeFederationOrdersXml(sheetXml, federationOrders);
    sheetXml = this.writePlacementsXml(sheetXml, placements);
    sheetXml = this.cacheValidationResults(sheetXml);
    zip.file('xl/worksheets/sheet1.xml', sheetXml);
    const workbookFile = zip.file('xl/workbook.xml');
    if (workbookFile) {
      zip.file('xl/workbook.xml', this.markWorkbookForRecalc(await workbookFile.async('string')));
    }
    return zip.generateAsync({ type: 'arraybuffer' });
  }

  async readSetup(data: ArrayBuffer): Promise<SimSheetSetup> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    const sheet = workbook.getWorksheet('Sheet1') ?? workbook.worksheets[0];
    if (!sheet) {
      throw new Error('This workbook has no sheet to read.');
    }

    const placements: SimSheetPlacement[] = [];
    const federationOrders: FederationOrder[] = [];
    for (let row = 13; row <= 122; row += 1) {
      const id = this.cellNumber(sheet.getCell(`B${row}`).value);
      if (id === null) {
        continue;
      }
      const orderRow = this.readFederationOrderRow(sheet, row, id);
      if (this.hasFederationOrderData(orderRow)) {
        federationOrders.push(orderRow);
      }
      const x = this.cellNumber(sheet.getCell(`D${row}`).value);
      const y = this.cellNumber(sheet.getCell(`E${row}`).value);
      if (x === null || y === null) {
        continue;
      }
      placements.push({ id, x, y });
    }

    return {
      army: this.armySide(sheet.getCell('R4').value),
      generalFederation: this.cellNumber(sheet.getCell('R3').value),
      processDate: this.cellDate(sheet.getCell('L4').value),
      placements,
      federationOrders,
      fortressEntrenchments: this.readFortress(sheet),
    };
  }

  private readFederationOrderRow(sheet: ExcelJS.Worksheet, row: number, id: number): FederationOrder {
    return {
      federation: id,
      battalionGroup: this.cellNumber(sheet.getCell(`C${row}`).value),
      start: {
        x: this.cellNumber(sheet.getCell(`D${row}`).value),
        y: this.cellNumber(sheet.getCell(`E${row}`).value),
      },
      primary: {
        startAttack: this.cellNumber(sheet.getCell(`F${row}`).value),
        order: this.cellNumber(sheet.getCell(`G${row}`).value),
        additionalOrder: this.cellNumber(sheet.getCell(`H${row}`).value),
        formation: this.cellNumber(sheet.getCell(`I${row}`).value),
        destination1: {
          x: this.cellNumber(sheet.getCell(`J${row}`).value),
          y: this.cellNumber(sheet.getCell(`K${row}`).value),
        },
        destination2: {
          x: this.cellNumber(sheet.getCell(`L${row}`).value),
          y: this.cellNumber(sheet.getCell(`M${row}`).value),
        },
      },
      alternative: {
        condition: this.cellNumber(sheet.getCell(`N${row}`).value),
        order: this.cellNumber(sheet.getCell(`O${row}`).value),
        additionalOrder: this.cellNumber(sheet.getCell(`P${row}`).value),
        formation: this.cellNumber(sheet.getCell(`Q${row}`).value),
        destination1: {
          x: this.cellNumber(sheet.getCell(`R${row}`).value),
          y: this.cellNumber(sheet.getCell(`S${row}`).value),
        },
        destination2: {
          x: this.cellNumber(sheet.getCell(`T${row}`).value),
          y: this.cellNumber(sheet.getCell(`U${row}`).value),
        },
      },
    };
  }

  private hasFederationOrderData(orderRow: FederationOrder): boolean {
    return (
      orderRow.battalionGroup !== null ||
      orderRow.start.x !== null ||
      orderRow.start.y !== null ||
      orderRow.primary.startAttack !== null ||
      orderRow.primary.order !== null ||
      orderRow.primary.additionalOrder !== null ||
      orderRow.primary.formation !== null ||
      orderRow.primary.destination1.x !== null ||
      orderRow.primary.destination1.y !== null ||
      orderRow.primary.destination2.x !== null ||
      orderRow.primary.destination2.y !== null ||
      orderRow.alternative.condition !== null ||
      orderRow.alternative.order !== null ||
      orderRow.alternative.additionalOrder !== null ||
      orderRow.alternative.formation !== null ||
      orderRow.alternative.destination1.x !== null ||
      orderRow.alternative.destination1.y !== null ||
      orderRow.alternative.destination2.x !== null ||
      orderRow.alternative.destination2.y !== null
    );
  }

  private readFortress(sheet: ExcelJS.Worksheet): Array<{ x: number | null; y: number | null }> {
    const columns = [
      ['F', 'G'],
      ['I', 'J'],
      ['L', 'M'],
      ['O', 'P'],
      ['R', 'S'],
    ];
    return Array.from({ length: 10 }, (_, index) => {
      const row = index < 5 ? 6 : 8;
      const [xColumn, yColumn] = columns[index % 5];
      return {
        x: this.cellNumber(sheet.getCell(`${xColumn}${row}`).value),
        y: this.cellNumber(sheet.getCell(`${yColumn}${row}`).value),
      };
    });
  }

  private writeHeaderXml(sheetXml: string, header: BattleHeader, army: ArmySide): string {
    let xml = sheetXml;
    xml = this.setTextCell(xml, 'C3', header.state);
    xml = this.setTextCell(xml, 'F3', header.gameId);
    xml = this.setNumberCell(xml, 'L3', header.simulationNumber);
    xml = this.setNumberCell(xml, 'R3', header.generalFederation);
    xml = this.setNumberCell(xml, 'C4', header.accountId);
    xml = this.setTextCell(xml, 'F4', header.playerName?.toUpperCase() ?? null);
    xml = this.setNumberCell(xml, 'L4', this.toExcelDateSerial(header.processDate));
    xml = this.setTextCell(xml, 'R4', army === 'A' ? 'Army A' : 'Army B');
    return xml;
  }

  private writeFortressXml(
    sheetXml: string,
    fortressEntrenchments: Array<{ x: number | null; y: number | null }>,
  ): string {
    const columns = [
      ['F', 'G'],
      ['I', 'J'],
      ['L', 'M'],
      ['O', 'P'],
      ['R', 'S'],
    ];
    let xml = sheetXml;
    fortressEntrenchments.slice(0, 10).forEach((slot, index) => {
      const row = index < 5 ? 6 : 8;
      const [xColumn, yColumn] = columns[index % 5];
      xml = this.setNumberCell(xml, `${xColumn}${row}`, slot.x);
      xml = this.setNumberCell(xml, `${yColumn}${row}`, slot.y);
    });
    return xml;
  }

  private writePlacementsXml(sheetXml: string, placements: Map<number, Coordinate>): string {
    let xml = sheetXml;
    placements.forEach((coord, id) => {
      if (id < 1 || id > 110) {
        return;
      }
      const row = 12 + id;
      xml = this.setNumberCell(xml, `D${row}`, coord.x);
      xml = this.setNumberCell(xml, `E${row}`, coord.y);
    });
    return xml;
  }

  private writeFederationOrdersXml(sheetXml: string, federationOrders: Map<number, FederationOrder>): string {
    let xml = sheetXml;
    federationOrders.forEach((orderRow, id) => {
      if (id < 1 || id > 110) {
        return;
      }
      const row = 12 + id;
      xml = this.setNumberCell(xml, `C${row}`, orderRow.battalionGroup);
      xml = this.setNumberCell(xml, `F${row}`, orderRow.primary.startAttack);
      xml = this.setNumberCell(xml, `G${row}`, orderRow.primary.order);
      xml = this.setNumberCell(xml, `H${row}`, orderRow.primary.additionalOrder);
      xml = this.setNumberCell(xml, `I${row}`, orderRow.primary.formation);
      xml = this.setNumberCell(xml, `J${row}`, orderRow.primary.destination1.x);
      xml = this.setNumberCell(xml, `K${row}`, orderRow.primary.destination1.y);
      xml = this.setNumberCell(xml, `L${row}`, orderRow.primary.destination2.x);
      xml = this.setNumberCell(xml, `M${row}`, orderRow.primary.destination2.y);
      xml = this.setNumberCell(xml, `N${row}`, orderRow.alternative.condition);
      xml = this.setNumberCell(xml, `O${row}`, orderRow.alternative.order);
      xml = this.setNumberCell(xml, `P${row}`, orderRow.alternative.additionalOrder);
      xml = this.setNumberCell(xml, `Q${row}`, orderRow.alternative.formation);
      xml = this.setNumberCell(xml, `R${row}`, orderRow.alternative.destination1.x);
      xml = this.setNumberCell(xml, `S${row}`, orderRow.alternative.destination1.y);
      xml = this.setNumberCell(xml, `T${row}`, orderRow.alternative.destination2.x);
      xml = this.setNumberCell(xml, `U${row}`, orderRow.alternative.destination2.y);
    });
    return xml;
  }

  private cacheValidationResults(sheetXml: string): string {
    const army = this.sheetCellText(sheetXml, 'R4');
    let xml = sheetXml;
    for (let row = 13; row <= 122; row += 1) {
      const results = simSheetValidationResults(this.validationRow(xml, row), army);
      for (const [column, value] of Object.entries(results)) {
        xml = this.setFormulaCache(xml, `${column}${row}`, value);
      }
    }
    return xml;
  }

  private validationRow(sheetXml: string, row: number): SimSheetValidationRow {
    return {
      battalionGroup: this.sheetCellText(sheetXml, `C${row}`),
      startX: this.sheetCellText(sheetXml, `D${row}`),
      startY: this.sheetCellText(sheetXml, `E${row}`),
      startAttack: this.sheetCellText(sheetXml, `F${row}`),
      order: this.sheetCellText(sheetXml, `G${row}`),
      additionalOrder: this.sheetCellText(sheetXml, `H${row}`),
      formation: this.sheetCellText(sheetXml, `I${row}`),
      dest1X: this.sheetCellText(sheetXml, `J${row}`),
      dest1Y: this.sheetCellText(sheetXml, `K${row}`),
      dest2X: this.sheetCellText(sheetXml, `L${row}`),
      dest2Y: this.sheetCellText(sheetXml, `M${row}`),
      altCondition: this.sheetCellText(sheetXml, `N${row}`),
      altOrder: this.sheetCellText(sheetXml, `O${row}`),
      altAdditional: this.sheetCellText(sheetXml, `P${row}`),
      altFormation: this.sheetCellText(sheetXml, `Q${row}`),
      altDest1X: this.sheetCellText(sheetXml, `R${row}`),
      altDest1Y: this.sheetCellText(sheetXml, `S${row}`),
      altDest2X: this.sheetCellText(sheetXml, `T${row}`),
      altDest2Y: this.sheetCellText(sheetXml, `U${row}`),
    };
  }

  private setFormulaCache(sheetXml: string, address: string, value: string): string {
    const cell = this.cellXml(sheetXml, address);
    if (!cell) {
      return sheetXml;
    }
    const cached = value ? `<v>${this.escapeXml(value)}</v>` : '<v/>';
    const next = /<v\/>|<v>[\s\S]*?<\/v>/.test(cell) ? cell.replace(/<v\/>|<v>[\s\S]*?<\/v>/, cached) : cell.replace(/<\/c>$/, `${cached}</c>`);
    return sheetXml.replace(cell, next);
  }

  private sheetCellText(sheetXml: string, address: string): string {
    const cell = this.cellXml(sheetXml, address);
    if (!cell) {
      return '';
    }
    const inline = cell.match(/<t[^>]*>([\s\S]*?)<\/t>/);
    if (inline) {
      return this.decodeXml(inline[1]).trim();
    }
    const value = cell.match(/<v>([\s\S]*?)<\/v>/);
    return value ? this.decodeXml(value[1]).trim() : '';
  }

  private cellXml(sheetXml: string, address: string): string | null {
    const selfClosing = sheetXml.match(new RegExp(`<c r="${address}"[^>]*/>`));
    const full = sheetXml.match(new RegExp(`<c r="${address}"[^>]*>[\\s\\S]*?</c>`));
    if (selfClosing && (!full || (selfClosing.index ?? 0) <= (full.index ?? 0))) {
      return selfClosing[0];
    }
    return full?.[0] ?? null;
  }

  private markWorkbookForRecalc(workbookXml: string): string {
    if (workbookXml.includes('fullCalcOnLoad')) {
      return workbookXml;
    }
    if (/<calcPr\b[^>]*\/>/.test(workbookXml)) {
      return workbookXml.replace(/<calcPr\b([^>]*)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');
    }
    return workbookXml.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
  }

  private decodeXml(value: string): string {
    return value
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  private setTextCell(sheetXml: string, address: string, value: string | null): string {
    if (!value) {
      return sheetXml;
    }
    return this.replaceCell(sheetXml, address, ` t="inlineStr"><is><t xml:space="preserve">${this.escapeXml(value)}</t></is></c>`);
  }

  private setNumberCell(sheetXml: string, address: string, value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
      return sheetXml;
    }
    return this.replaceCell(sheetXml, address, `><v>${value}</v></c>`);
  }

  private replaceCell(sheetXml: string, address: string, inner: string): string {
    const pattern = new RegExp(`<c r="${address}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
    const match = pattern.exec(sheetXml);
    if (!match) {
      return sheetXml;
    }
    const attrs = match[1].replace(/\s+t="[^"]*"/g, '');
    return `${sheetXml.slice(0, match.index)}<c r="${address}"${attrs}${inner}${sheetXml.slice(match.index + match[0].length)}`;
  }

  private escapeXml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  fileName(header: BattleHeader, version?: number): string {
    const state = (header.state ?? 'Unknown').replace(/[\\/:*?"<>|]/g, '').trim() || 'Unknown';
    const sim = header.simulationNumber ?? 'Unknown';
    const suffix = version ? `_${version}` : '';
    return `SIM Sheet v0.6-${state} Sim ${sim}${suffix}.xlsx`;
  }

  async gameHasSimSheet(gameDigits: string, simulationNumber: number): Promise<boolean> {
    const index = await this.readCollectionIndex();
    if (!index?.folders || !gameDigits) {
      return false;
    }
    const prefix = `${gameDigits}_`;
    for (const [folder, entry] of Object.entries(index.folders)) {
      if (!folder.startsWith(prefix)) {
        continue;
      }
      for (const fileName of entry.sheets ?? []) {
        if (isOpponentSimFileName(fileName)) {
          continue;
        }
        if (this.sheetMatchesGameSim(fileName, gameDigits, simulationNumber)) {
          return true;
        }
      }
    }
    return false;
  }

  async matchingOpponentFileNames(header: BattleHeader, folder: string | null = null): Promise<string[]> {
    const index = await this.readCollectionIndex();
    if (!index?.folders || header.simulationNumber === null) {
      return [];
    }
    const names: string[] = [];
    const folders = folder && index.folders[folder] ? [folder] : Object.keys(index.folders);
    for (const key of folders) {
      for (const fileName of index.folders[key]?.sheets ?? []) {
        if (opponentSimNameMatches(fileName, header.simulationNumber)) {
          names.push(fileName);
        }
      }
    }
    return [...new Set(names)].sort();
  }

  async matchingSimFiles(header: BattleHeader, folder: string | null = null): Promise<SimFileChoice[]> {
    const names = await this.matchingFileNames(header, folder);
    const times = await this.sheetModifiedTimes(folder);
    return names
      .map((fileName) => ({ fileName, modifiedAt: times.get(fileName) ?? null }))
      .sort((left, right) => {
        const leftTime = left.modifiedAt ?? -1;
        const rightTime = right.modifiedAt ?? -1;
        if (leftTime !== rightTime) {
          return rightTime - leftTime;
        }
        return names.indexOf(left.fileName) - names.indexOf(right.fileName);
      });
  }

  async matchingFileNames(header: BattleHeader, folder: string | null = null): Promise<string[]> {
    const names = new Set<string>();
    const base = this.fileName(header);
    if (folder) {
      for (const name of await this.collectionSheetNames(header, folder)) {
        names.add(name);
      }
      return [...names].sort((left, right) => this.versionNumber(base, left) - this.versionNumber(base, right));
    }
    const candidates = [base, base.replace(/\.xlsx$/i, '_S.xlsx'), base.replace(/\.xlsx$/i, '_R.xlsx'), base.replace(/\.xlsx$/i, '_RS.xlsx')];
    for (const name of candidates) {
      if (await this.workbookExists(name)) {
        names.add(name);
      }
    }
    for (let version = 1; version <= 99; version += 1) {
      const name = this.fileName(header, version);
      if (await this.workbookExists(name)) {
        names.add(name);
        continue;
      }
      break;
    }
    for (const name of await this.collectionSheetNames(header, folder)) {
      names.add(name);
    }
    return [...names].sort((left, right) => this.versionNumber(base, left) - this.versionNumber(base, right));
  }

  async readWorkbook(fileName: string, folder: string | null = null): Promise<ArrayBuffer | null> {
    for (const url of await this.workbookUrls(fileName, folder)) {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        continue;
      }
      const buffer = await response.arrayBuffer();
      const signature = new Uint8Array(buffer, 0, 2);
      if (signature[0] === 0x50 && signature[1] === 0x4b) {
        return buffer;
      }
    }
    return null;
  }

  rememberWorkbook(fileName: string, data: ArrayBuffer): void {
    localStorage.setItem(this.savedKey(fileName), this.toBase64(data));
  }

  readSavedWorkbook(fileName: string): ArrayBuffer | null {
    const stored = localStorage.getItem(this.savedKey(fileName));
    if (!stored) {
      return null;
    }
    try {
      return this.fromBase64(stored);
    } catch {
      return null;
    }
  }

  private sheetMatchesGameSim(fileName: string, gameDigits: string, simulationNumber: number): boolean {
    const base = fileName.split(/[/\\]/).pop() ?? fileName;
    if (new RegExp(`^${gameDigits}[A-Za-z]\\d{4}_Sim${simulationNumber}_(?:RS|R|S)(?:_[0-9]+)?\\.xlsx$`, 'i').test(base)) {
      return true;
    }
    return new RegExp(`^SIM Sheet v0\\.6-.+ Sim ${simulationNumber}(?:_(?:RS|R|S))?(?:_[0-9]+)?\\.xlsx$`, 'i').test(base);
  }

  private versionNumber(base: string, fileName: string): number {
    if (fileName === base) {
      return 0;
    }
    const match = fileName.match(/_(\d+)\.xlsx$/i);
    return match ? Number(match[1]) : 0;
  }

  private savedKey(fileName: string): string {
    return `${this.savedPrefix}${fileName}`;
  }

  private toBase64(data: ArrayBuffer): string {
    const bytes = new Uint8Array(data);
    let binary = '';
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  private fromBase64(value: string): ArrayBuffer {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes.buffer;
  }

  private async workbookExists(fileName: string, folder: string | null = null): Promise<boolean> {
    return (await this.readWorkbook(fileName, folder)) !== null;
  }

  private async collectionSheetNames(header: BattleHeader, folder: string | null): Promise<string[]> {
    const index = await this.readCollectionIndex();
    if (!index?.folders) {
      return [];
    }
    const names: string[] = [];
    const folders = folder && index.folders[folder] ? [folder] : Object.keys(index.folders);
    for (const key of folders) {
      for (const fileName of index.folders[key]?.sheets ?? []) {
        if (isOpponentSimFileName(fileName)) {
          continue;
        }
        if (header.state && header.simulationNumber !== null && simSheetNameMatches(fileName, header.state, header.simulationNumber)) {
          names.push(fileName);
          continue;
        }
        if (folder && key === folder && (await this.workbookMatchesHeader(fileName, header, folder))) {
          names.push(fileName);
        }
      }
    }
    return names;
  }

  private async workbookMatchesHeader(fileName: string, header: BattleHeader, folder: string | null = null): Promise<boolean> {
    const buffer = await this.readWorkbook(fileName, folder);
    if (!buffer) {
      return false;
    }
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const sheet = workbook.getWorksheet('Sheet1') ?? workbook.worksheets[0];
      if (!sheet) {
        return false;
      }
      const sim = this.cellNumber(sheet.getCell('L3').value);
      const game = this.cellText(sheet.getCell('F3').value);
      if (header.simulationNumber !== null && sim !== header.simulationNumber) {
        return false;
      }
      if (header.gameId && game && game.toUpperCase() !== header.gameId.toUpperCase()) {
        return false;
      }
      return sim !== null || !!game;
    } catch {
      return false;
    }
  }

  private async workbookUrls(fileName: string, folder: string | null = null): Promise<string[]> {
    const urls: string[] = [];
    if (folder) {
      urls.push(`/api/collection/file?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(fileName)}`);
      urls.push(`collection/${encodeURIComponent(folder)}/${encodeURIComponent(fileName)}`);
    } else {
      urls.push(`sim-sheets/${encodeURIComponent(fileName)}`);
    }
    const index = await this.readCollectionIndex();
    for (const [key, entry] of Object.entries(index?.folders ?? {})) {
      if (folder && key !== folder) {
        continue;
      }
      if ((entry.sheets ?? []).includes(fileName)) {
        urls.push(`collection/${encodeURIComponent(key)}/${encodeURIComponent(fileName)}`);
      }
    }
    return [...new Set(urls)];
  }

  private async sheetModifiedTimes(folder: string | null): Promise<Map<string, number>> {
    const times = new Map<string, number>();
    const index = await this.readCollectionIndex();
    const folders = folder && index?.folders?.[folder] ? [folder] : Object.keys(index?.folders ?? {});
    for (const key of folders) {
      const modified = index?.folders?.[key]?.sheetModified ?? {};
      for (const [fileName, value] of Object.entries(modified)) {
        if (typeof value === 'number' && Number.isFinite(value)) {
          const previous = times.get(fileName);
          if (previous === undefined || value > previous) {
            times.set(fileName, value);
          }
        }
      }
    }
    return times;
  }

  private async readCollectionIndex(): Promise<{
    folders?: Record<string, { sheets?: string[]; sheetModified?: Record<string, number> }>;
  } | null> {
    for (const url of ['/api/collection/index', 'collection/index.json']) {
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) {
          continue;
        }
        return (await response.json()) as {
          folders?: Record<string, { sheets?: string[]; sheetModified?: Record<string, number> }>;
        };
      } catch {
        // Try the copied public index next.
      }
    }
    return null;
  }

  private cellText(value: ExcelJS.CellValue): string | null {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (value && typeof value === 'object' && 'text' in value && typeof value.text === 'string' && value.text.trim()) {
      return value.text.trim();
    }
    return null;
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  private toExcelDateSerial(isoDate: string | null): number | null {
    const match = isoDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) {
      return null;
    }
    const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const excelEpoch = Date.UTC(1899, 11, 30);
    return Math.round((utc - excelEpoch) / 86_400_000);
  }

  private cellNumber(value: ExcelJS.CellValue): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
      return Number(value);
    }
    if (value && typeof value === 'object' && 'result' in value) {
      return this.cellNumber(value.result as ExcelJS.CellValue);
    }
    return null;
  }

  private armySide(value: ExcelJS.CellValue): ArmySide | null {
    const text = typeof value === 'string' ? value : value && typeof value === 'object' && 'result' in value ? String(value.result ?? '') : '';
    if (text.includes('Army B')) {
      return 'B';
    }
    if (text.includes('Army A')) {
      return 'A';
    }
    return null;
  }

  private cellDate(value: ExcelJS.CellValue): string | null {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${value.getFullYear()}-${month}-${day}`;
    }
    const serial = this.cellNumber(value);
    if (serial === null) {
      return null;
    }
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return date.toISOString().slice(0, 10);
  }

}
