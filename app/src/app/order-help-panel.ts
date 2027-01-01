import { Component, input } from '@angular/core';
import { OrderHelpView } from './services/order-help';

@Component({
  selector: 'app-order-help-panel',
  template: `
    <aside class="order-help" aria-label="Order help">
      <h2>Help</h2>
      @if (view(); as help) {
        <h3>{{ help.heading }}</h3>
        @for (section of help.sections; track section.title) {
          <section>
            <h4>{{ section.title }}</h4>
            <p>{{ section.body }}</p>
          </section>
        }
      } @else {
        <p>{{ emptyText() }}</p>
      }
    </aside>
  `,
  styles: `
    :host {
      position: fixed;
      top: 12px;
      right: 12px;
      bottom: 56px;
      z-index: 22;
      width: 240px;
    }

    :host-context(.app-shell.help-open) {
      position: sticky;
      top: 12px;
      right: auto;
      bottom: auto;
      align-self: start;
      height: calc(100vh - 24px);
    }

    .order-help {
      box-sizing: border-box;
      height: 100%;
      overflow: auto;
      padding: 12px 14px;
      border: 1px solid #2c3d58;
      border-radius: 8px;
      background: #1a2331;
      color: #e8edf5;
    }

    .order-help h2,
    .order-help h3,
    .order-help h4 {
      margin: 0 0 8px;
    }

    .order-help h2 {
      font-size: 1.1rem;
    }

    .order-help h3 {
      font-size: 1rem;
    }

    .order-help h4 {
      margin-top: 12px;
      font-size: 0.9rem;
      color: #d7e6ff;
    }

    .order-help p {
      margin: 0;
      line-height: 1.4;
    }

    @media (max-width: 1554px) {
      .order-help {
        padding: 10px 12px;
        font-size: 12px;
      }

      .order-help h2 {
        font-size: 14px;
      }

      .order-help h3 {
        font-size: 13px;
      }

      .order-help h4 {
        margin-top: 8px;
        font-size: 12px;
      }
    }

    @media (max-width: 1100px) {
      .order-help {
        font-size: 11px;
      }

      .order-help h2 {
        font-size: 13px;
      }

      .order-help h3,
      .order-help h4 {
        font-size: 11px;
      }
    }
  `,
})
export class OrderHelpPanelComponent {
  readonly view = input<OrderHelpView | null>(null);
  readonly emptyText = input('Click a federation to see its order.');
}
