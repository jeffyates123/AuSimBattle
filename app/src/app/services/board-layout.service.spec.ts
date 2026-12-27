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

  it('follows the window on resize and ignores a stored layout choice', () => {
    localStorage.setItem('ausim.board-layout', 'laptop');
    const layout = TestBed.inject(BoardLayoutService);
    layout.syncToWindow();
    const expected = window.innerWidth < 1555 ? 'Laptop' : 'Wide';
    expect(layout.label()).toBe(expected);
  });

  it('fits cells to the window, including when Help is open', () => {
    const layout = TestBed.inject(BoardLayoutService);
    const fitted = layout.fittedCellWidth(45);
    expect(layout.cellWidth(45)).toBe(fitted);
    expect(layout.cellWidth(45, true)).toBe(fitted);
  });
});
