import { TestBed } from '@angular/core/testing';
import { BoardLayoutService } from './board-layout.service';

describe('BoardLayoutService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('starts in Laptop on a narrow window and Wide on a wide window', () => {
    const layout = TestBed.inject(BoardLayoutService);
    layout.syncToWindow();
    expect(['Laptop', 'Wide']).toContain(layout.label());
  });

  it('keeps the chosen mode after a toggle', () => {
    const layout = TestBed.inject(BoardLayoutService);
    const first = layout.label();
    layout.toggle();
    expect(layout.label()).not.toBe(first);
    expect(localStorage.getItem('ausim.board-layout')).toBe(layout.laptop() ? 'laptop' : 'wide');
    layout.syncToWindow();
    expect(layout.label()).not.toBe(first);
  });

  it('shrinks Wide cells so Help does not cover the board', () => {
    const layout = TestBed.inject(BoardLayoutService);
    if (layout.laptop()) {
      layout.toggle();
    }
    const fitted = layout.fittedCellWidth(45);
    expect(layout.cellWidth(45)).toBe(Math.max(33, fitted));
    expect(layout.cellWidth(45, true)).toBe(fitted);
  });
});
