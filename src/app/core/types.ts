export interface Section {
  code: string;           // we'll map from section.name
  name: string;           // same as code here, but kept for display
  stationCodes: string[]; // from section.stations (["PER","BBQ",...])
}

export interface Station {
  code: string;           // e.g. "PER"
  name: string;           // e.g. "CHENNAI CENTRAL"
}

export interface Platform {
  id: string;             // synthesized: `${stationCode}-PF-${number}`
  number: number;         // 1, 2, 3...
  name?: string;          // "PF-1"
  stationCode: string;
}

export interface AmenityEntry {
  platformId: string;
  TIB?: string;
  CIB?: string;
  WVM?: string;
  area?: number;
}

export interface StationAmenitiesSubmission {
  sectionId: string;      // using sectionCode
  stationId: string;      // using stationCode
  entries: AmenityEntry[];
  createdAt?: string;
}
