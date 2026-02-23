
export interface ProductionRow {
  rowNum: number;
  stationName: string;
  vin: string;
  vehicleBodyNo: string;
  xsModelCode: string;
  createTime: string;
  orderCode: string;
  carType: string;
  vehicleModelCode: string;
  brandName: string;
  produceDate: string;
  colorName: string;
  carModelName: string;
  engineNo: string;
  engineModel: string;
  transmission: string;
  batteryCode: string;
  stateName: string;
}

export interface ApiResponse {
  code: number;
  message: string;
  result: {
    total: number;
    page: number;
    size: number;
    rows: ProductionRow[] | null;
  } | null;
}

export interface FetchProgress {
  currentStationId: number;
  currentStationName: string;
  processedStations: number;
  totalStations: number;
  totalRowsFound: number;
  status: 'idle' | 'fetching' | 'completed' | 'error';
}

export const STATION_LIST = [
  176, 177, 178, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 
  205, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 302, 315
];
