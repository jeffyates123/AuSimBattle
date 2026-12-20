import { Injectable } from '@angular/core';
import { ReplayLaunch } from '../models/replay';

@Injectable({ providedIn: 'root' })
export class ReplayHandoffService {
  launch: ReplayLaunch | null = null;
  setupText: string | null = null;
  setupFileName = '';
  resultsText: string | null = null;
  resultsFileName = '';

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
  }

  rememberResults(text: string, fileName: string): void {
    this.resultsText = text;
    this.resultsFileName = fileName;
  }

  clearResults(): void {
    this.resultsText = null;
    this.resultsFileName = '';
  }
}
