import { Injectable, signal } from '@angular/core';

export type BoardLayoutMode = 'laptop' | 'wide';

export const USUAL_BOARD_WIDTH = 24 + 22 + 22 + 33 * 45 + 2;
const STORAGE_KEY = 'ausim.board-layout';

@Injectable({ providedIn: 'root' })
export class BoardLayoutService {
  private readonly modeState = signal<BoardLayoutMode>(this.initialMode());
  private userChose = this.readStoredMode() !== null;

  readonly mode = this.modeState.asReadonly();

  laptop(): boolean {
    return this.modeState() === 'laptop';
  }

  label(): string {
    return this.laptop() ? 'Laptop' : 'Wide';
  }

  toggle(): void {
    this.userChose = true;
    const next: BoardLayoutMode = this.laptop() ? 'wide' : 'laptop';
    this.modeState.set(next);
    this.storeMode(next);
  }

  syncToWindow(): void {
    if (this.userChose || typeof window === 'undefined') {
      return;
    }
    this.modeState.set(this.defaultMode());
  }

  cellWidth(cols: number, helpOpen = false): number {
    const fitted = this.fittedCellWidth(cols);
    if (helpOpen) {
      return this.laptop() ? Math.min(33, fitted) : fitted;
    }
    return this.laptop() ? Math.min(33, fitted) : Math.max(33, fitted);
  }

  fittedCellWidth(cols: number): number {
    const columns = cols || 45;
    let width = typeof document === 'undefined' ? USUAL_BOARD_WIDTH : document.documentElement.clientWidth;
    const shell = typeof document === 'undefined' ? null : (document.querySelector('.app-shell') as HTMLElement | null);
    if (shell) {
      const style = getComputedStyle(shell);
      width = shell.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    }
    const map = typeof document === 'undefined' ? null : (document.querySelector('.map.panel') as HTMLElement | null);
    if (map) {
      const style = getComputedStyle(map);
      width -=
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight) +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.borderRightWidth);
    } else {
      width -= 22;
    }
    if (shell?.classList.contains('help-open')) {
      width -= 332;
    }
    return Math.max(16, (width - 22 - 2) / columns);
  }

  private initialMode(): BoardLayoutMode {
    return this.readStoredMode() ?? this.defaultMode();
  }

  private defaultMode(): BoardLayoutMode {
    if (typeof window === 'undefined') {
      return 'wide';
    }
    return window.innerWidth < USUAL_BOARD_WIDTH ? 'laptop' : 'wide';
  }

  private readStoredMode(): BoardLayoutMode | null {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'laptop' || value === 'wide' ? value : null;
    } catch {
      return null;
    }
  }

  private storeMode(mode: BoardLayoutMode): void {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore a blocked store. The choice still lasts for this visit.
    }
  }
}
