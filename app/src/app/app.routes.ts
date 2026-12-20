import { Routes } from '@angular/router';
import { AdminComponent } from './admin';
import { App } from './app';
import { ReplayComponent } from './replay';

export const routes: Routes = [
  { path: 'planner', component: App },
  { path: 'replay', component: ReplayComponent },
  { path: 'admin', component: AdminComponent },
  { path: '', pathMatch: 'full', redirectTo: 'planner' },
  { path: '**', redirectTo: 'planner' },
];
