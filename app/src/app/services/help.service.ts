import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class HelpService {
  private readonly onState = signal(false);

  readonly on = this.onState.asReadonly();

  toggle(): void {
    this.onState.update((value) => !value);
  }
}
