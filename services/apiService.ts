
import { ProductionRow, ApiResponse, STATION_LIST } from '../types';

const API_BASE_URL = 'http://imcp-gateway.gwmmotors.com.br:8779/mes/productApi/outer/queryHistoryForBx';

export class ApiService {
  /**
   * Main data fetching engine following the logic of the Power Query code.
   */
  static async fetchProductionHistory(
    onProgress: (progress: any) => void,
    useMock: boolean = false
  ): Promise<ProductionRow[]> {
    const now = new Date();
    const startDate = new Date();
    startDate.setDate(now.getDate() - 120);

    const formatGwmDate = (date: Date) => {
      return date.toISOString().replace('T', ' ').split('.')[0];
    };

    const startTimeStr = formatGwmDate(startDate);
    const endTimeStr = formatGwmDate(now);

    const allData: ProductionRow[] = [];
    const stations = STATION_LIST;

    for (let i = 0; i < stations.length; i++) {
      const stationId = stations[i];
      let page = 1;
      let hasMore = true;

      onProgress({
        currentStationId: stationId,
        currentStationName: `Station ${stationId}`,
        processedStations: i + 1,
        totalStations: stations.length,
        totalRowsFound: allData.length,
        status: 'fetching'
      });

      // Pagination loop (similar to List.Generate in M)
      while (hasMore) {
        try {
          if (useMock) {
            // Mocking for UI development when not on VPN/Local Network
            await new Promise(r => setTimeout(r, 10));
            const mockRows = this.generateMockRows(stationId, page, 50);
            allData.push(...mockRows);
            hasMore = page < 2; // Limit mock pagination
            page++;
            continue;
          }

          const response = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              page: page,
              size: 100,
              stationId: stationId,
              startTime: startTimeStr,
              endTime: endTimeStr
            }),
          });

          if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
          
          const data: ApiResponse = await response.json();
          const rows = data.result?.rows;

          if (rows && rows.length > 0) {
            allData.push(...rows);
            page++;
          } else {
            hasMore = false;
          }
        } catch (error) {
          console.error(`Error fetching station ${stationId}:`, error);
          hasMore = false;
        }
      }
    }

    // Processing Logic (Steps 4 & 5 of the requested M code)
    // 1. Filter null VINs
    let processed = allData.filter(row => row.vin != null && row.vin !== '');

    // 2. Remove Duplicates (Distinct by VIN and StationName)
    const seen = new Set();
    processed = processed.filter(item => {
      const key = `${item.vin}_${item.stationName}`;
      return seen.has(key) ? false : seen.add(key);
    });

    // Sort by descending time
    return processed.sort((a, b) => 
      new Date(b.createTime).getTime() - new Date(a.createTime).getTime()
    );
  }

  private static generateMockRows(stationId: number, page: number, count: number): ProductionRow[] {
    const colors = ['White', 'Black', 'Silver', 'Red', 'Blue', 'Grey'];
    const models = ['Haval H6', 'Ora 03', 'Tank 300', 'Poer'];
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    
    return Array.from({ length: count }).map((_, idx) => {
      // Generate Batch in pattern AAA1234
      const bChars = letters[Math.floor(Math.random() * 26)] + letters[Math.floor(Math.random() * 26)] + letters[Math.floor(Math.random() * 26)];
      const bNums = Math.floor(1000 + Math.random() * 9000).toString();
      const batch = `${bChars}${bNums}`;

      return {
        rowNum: (page - 1) * count + idx + 1,
        stationName: `STATION_${stationId}`,
        vin: `LGW${Math.random().toString(36).substring(2, 10).toUpperCase()}${Math.floor(100000 + Math.random() * 899999)}`,
        vehicleBodyNo: batch, // Batch used for vehicleBodyNo
        xsModelCode: 'MOCK_CODE',
        createTime: new Date(Date.now() - Math.random() * 1000000000).toISOString().replace('T', ' ').split('.')[0],
        orderCode: `ORD-${Math.floor(Math.random() * 10000)}`,
        carType: 'SUV',
        vehicleModelCode: 'VMC',
        brandName: 'GWM',
        produceDate: '2023-10-01',
        colorName: colors[Math.floor(Math.random() * colors.length)],
        carModelName: models[Math.floor(Math.random() * models.length)],
        engineNo: 'E123',
        engineModel: 'MOD-1',
        transmission: 'AUTO',
        batteryCode: 'BAT-1',
        stateName: 'OK'
      };
    });
  }
}
