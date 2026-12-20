import { Injectable } from '@angular/core';
import { ReplayLaunch } from '../models/replay';

const STORE_KEY = 'ausim.battle.handoff';

interface StoredHandoff {
  setupText: string | null;
  setupFileName: string;
  resultsText: string | null;
  resultsFileName: string;
}

@Injectable({ providedIn: 'root' })
export class ReplayHandoffService {
  launch: ReplayLaunch | null = null;
  setupText: string | null = null;
  setupFileName = '';
  resultsText: string | null = null;
  resultsFileName = '';

  constructor() {
    this.restore();
  }

  get turnText(): string | null {
    return this.setupText;
  }

  set turnText(value: string | null) {
    this.setupText = value;
  }

  hasSetup(): boolean {
    return !!this.setupText;
  }

  hasResults(): boolean {
    return !!this.resultsText;
  }

  rememberSetup(text: string, fileName: string, launch: ReplayLaunch | null): void {
    this.setupText = text;
    this.setupFileName = fileName;
    this.launch = launch;
    this.save();
  }

  rememberResults(text: string, fileName: string): void {
    this.resultsText = text;
    this.resultsFileName = fileName;
    this.save();
  }

  clearResults(): void {
    this.resultsText = null;
    this.resultsFileName = '';
    this.save();
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) {
        return;
      }
      const stored = JSON.parse(raw) as StoredHandoff;
      this.setupText = stored.setupText ?? null;
      this.setupFileName = stored.setupFileName ?? '';
      this.resultsText = stored.resultsText ?? null;
      this.resultsFileName = stored.resultsFileName ?? '';
    } catch {
      this.setupText = null;
      this.setupFileName = '';
      this.resultsText = null;
      this.resultsFileName = '';
    }
  }

  private save(): void {
    const stored: StoredHandoff = {
      setupText: this.setupText,
      setupFileName: this.setupFileName,
      resultsText: this.resultsText,
      resultsFileName: this.resultsFileName,
    };
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(stored));
    } catch {
      // Keep the in-memory copy when the browser store is full.
    }
  }
}
