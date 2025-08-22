import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Platform, StationAmenitiesSubmission } from './types';
import { catchError, map, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private base = environment.remoteApiBase; // http://10.185.37.136:3000/api
  private local = environment.localApiBase; // http://127.0.0.1:4000/api

  // Raw sections (we normalize in component)
  getSectionsRaw() {
    return this.http.get<any[]>(`${this.base}/sections`).pipe(
      catchError(err => {
        console.error('getSections failed', err);
        return of<any[]>([]);
      })
    );
  }

  // All stations (code + name)
  getAllStationsRaw() {
    return this.http.get<any[]>(`${this.base}/stations`).pipe(
      catchError(err => {
        console.error('getAllStations failed', err);
        return of<any[]>([]);
      })
    );
  }

  // Platforms for a station (returns [1,2,3] or [{number:1},...])
  getPlatformsByStation(stationCode: string) {
    const code = encodeURIComponent(stationCode);
    return this.http.get<number[] | { number: number }[]>(`${this.base}/platforms/${code}`).pipe(
      map((arr: any[]) => {
        const nums: number[] = arr.map(v => typeof v === 'number' ? v : Number(v?.number)).filter(n => !isNaN(n));
        return nums.map(n => ({
          id: `${stationCode}-PF-${n}`,
          number: n,
          name: `PF-${n}`,
          stationCode
        }) as Platform);
      }),
      catchError(err => {
        console.error('getPlatformsByStation failed', err);
        return of<Platform[]>([]);
      })
    );
  }

  // Local write (to your own Mongo)
  saveStationAmenities(payload: StationAmenitiesSubmission) {
    return this.http.post<{ ok: boolean; id?: string }>(`${this.local}/stations`, payload);
  }
}
