import { Injectable, signal } from '@angular/core';

export type BoardLayoutMode = 'laptop' | 'wide';

export const USUAL_BOARD_WIDTH = 24 + 22 + 22 + 33 * 45 + 2;

@Injectable({ providedIn: 'root' })
export class BoardLayoutService {
  private readonly modeState = signal<BoardLayoutMode>(this.defaultMode());

  readonly mode = this.modeState.asReadonly();

  laptop(): boolean {
    return this.modeState() === 'laptop';
  }

  label(): string {
    return this.laptop() ? 'Laptop' : 'Wide';
  }

  syncToWindow(): void {
    this.modeState.set(this.defaultMode());
  }

  cellWidth(cols: number, _helpOpen = false): number {
    return this.fittedCellWidth(cols);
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

  private defaultMode(): BoardLayoutMode {
    if (typeof window === 'undefined') {
      return 'wide';
    }
    return window.innerWidth < USUAL_BOARD_WIDTH ? 'laptop' : 'wide';
  }
}
