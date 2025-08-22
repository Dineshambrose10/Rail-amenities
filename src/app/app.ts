import { Component } from '@angular/core';
import { Amenities } from './features/amenities/amenities';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [Amenities],
  template: `
    <main class="container">
      <h1>Station Amenities Entry</h1>
      <app-amenities></app-amenities>
    </main>
  `,
  styles: [`.container{padding:1.25rem; font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif}`]
})
export class App {}
