import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Api } from '../../core/api';
import { Section, Station, Platform, AmenityEntry, StationAmenitiesSubmission } from '../../core/types';

@Component({
  selector: 'app-amenities',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './amenities.html',
  styleUrls: ['./amenities.scss']
})
export class Amenities implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);

  // Data
  sections = signal<Section[]>([]);
  allStations = signal<Station[]>([]);   // all stations (from /api/stations)
  stations    = signal<Station[]>([]);   // filtered by selected section
  platforms   = signal<Platform[]>([]);

  // Selections (codes only)
  selectedSectionCode = signal<string>('');
  selectedStationCode = signal<string>('');

  // UI state
  loadingSections = signal<boolean>(false);
  loadingStations = signal<boolean>(false);  // used while filtering/loading allStations
  loadingPlatforms = signal<boolean>(false);
  submitting = signal<boolean>(false);
  submitMessage = signal<string>('');

  // Checked platforms + dynamic rows
  checkedPlatformIds = signal<Set<string>>(new Set());
  platformAmenitiesFA = new FormArray<FormGroup>([]);

  // Derived
  selectedSection = computed(() =>
    this.sections().find(s => s.code === this.selectedSectionCode()) || null
  );
  selectedStation = computed(() =>
    this.stations().find(st => st.code === this.selectedStationCode()) || null
  );

  // Reset platform rows when station changes (effect must be in injection context)
  resetOnStationChange = effect(() => {
    this.selectedStationCode(); // track changes
    this.checkedPlatformIds.set(new Set());
    this.platformAmenitiesFA.clear();
  });

  ngOnInit(): void {
    this.fetchSectionsAndStations();
  }

  // ---------- Helpers ----------
  normalizeId(raw: unknown): string {
    const v = (raw ?? '').toString().trim();
    return (v && v !== 'undefined' && v !== 'null') ? v : '';
  }
  // -----------------------------

  // Load sections and all stations once
  fetchSectionsAndStations() {
    this.loadingSections.set(true);
    this.loadingStations.set(true);

    this.api.getSectionsRaw().subscribe({
      next: (data) => {
        // Each item: { _id, name, stations: ["PER","BBQ", ...] }
        const normalized: Section[] = (data ?? []).map((s: any) => ({
          code: s?.name ?? '',               // use 'name' (e.g., "BBQ-PTMS") as section code
          name: s?.name ?? '',
          stationCodes: Array.isArray(s?.stations) ? s.stations.filter((x: any) => !!x) : []
        }));
        this.sections.set(normalized.filter(s => !!s.code));
      },
      error: () => {},
      complete: () => this.loadingSections.set(false)
    });

    this.api.getAllStationsRaw().subscribe({
      next: (data) => {
        // Each item: { _id, code: "PER", name: "CHENNAI CENTRAL" }
        const normalized: Station[] = (data ?? []).map((st: any) => ({
          code: st?.code ?? '',
          name: st?.name ?? st?.code ?? ''
        }));
        this.allStations.set(normalized.filter(st => !!st.code));
      },
      error: () => {},
      complete: () => this.loadingStations.set(false)
    });
  }

  // When a section is selected, filter the preloaded stations by that section's stationCodes
  onSelectSection(sectionCodeRaw: string) {
    const sectionCode = this.normalizeId(sectionCodeRaw);
    this.selectedSectionCode.set(sectionCode);
    this.selectedStationCode.set('');
    this.platforms.set([]);
    this.stations.set([]);

    if (!sectionCode) return;

    const section = this.sections().find(s => s.code === sectionCode);
    const codes = new Set(section?.stationCodes ?? []);
    const filtered = this.allStations().filter(st => codes.has(st.code));
    this.stations.set(filtered);
  }

  onSelectStation(stationCodeRaw: string) {
    const stationCode = this.normalizeId(stationCodeRaw);
    this.selectedStationCode.set(stationCode);
    this.platforms.set([]);

    if (!stationCode) return;

    this.loadingPlatforms.set(true);
    this.api.getPlatformsByStation(stationCode).subscribe({
      next: (data) => this.platforms.set(data),
      error: () => {},
      complete: () => this.loadingPlatforms.set(false)
    });
  }

  togglePlatformChecked(platform: Platform, checked: boolean) {
    const set = new Set(this.checkedPlatformIds());
    if (checked) {
      set.add(platform.id);
      this.platformAmenitiesFA.push(this.createAmenityGroup(platform));
    } else {
      set.delete(platform.id);
      const idx = this.platformAmenitiesFA.controls.findIndex(
        g => g.get('platformId')?.value === platform.id
      );
      if (idx > -1) this.platformAmenitiesFA.removeAt(idx);
    }
    this.checkedPlatformIds.set(set);
  }

  private createAmenityGroup(platform: Platform) {
    return this.fb.group({
      platformId: [platform.id, Validators.required],
      platformLabel: [{ value: platform.name ?? `PF-${platform.number}`, disabled: true }],
      TIB: [''],
      CIB: [''],
      WVM: [''],
      area: [null]
    });
  }

  submit() {
    this.submitMessage.set('');
    if (!this.selectedSectionCode() || !this.selectedStationCode()) {
      this.submitMessage.set('Please select both Section and Station.');
      return;
    }
    if (this.platformAmenitiesFA.length === 0) {
      this.submitMessage.set('Please select at least one Platform.');
      return;
    }

    const entries: AmenityEntry[] = this.platformAmenitiesFA.controls.map(g => ({
      platformId: g.get('platformId')?.value,
      TIB: g.get('TIB')?.value || undefined,
      CIB: g.get('CIB')?.value || undefined,
      WVM: g.get('WVM')?.value || undefined,
      area: g.get('area')?.value != null ? Number(g.get('area')?.value) : undefined
    }));

    const payload: StationAmenitiesSubmission = {
      sectionId: this.selectedSectionCode(),
      stationId: this.selectedStationCode(),
      entries
    };

    this.submitting.set(true);
    this.api.saveStationAmenities(payload).subscribe({
      next: (res) => {
        if (res?.ok) {
          this.submitMessage.set('Saved successfully.');
          this.checkedPlatformIds.set(new Set());
          this.platformAmenitiesFA.clear();
        } else {
          this.submitMessage.set('Save failed.');
        }
      },
      error: (err) => {
        console.error(err);
        this.submitMessage.set('Save failed (network or server error).');
      },
      complete: () => this.submitting.set(false)
    });
  }
}
