export type AssetClass = 'equity_index' | 'rates' | 'commodity';
export type ChangeUnit = 'pct' | 'bps';

export interface InstrumentDefinition {
  symbol: string;
  displayName: string;
  assetClass: AssetClass;
  changeUnit: ChangeUnit;
  yahooSymbol: string;
  lsegRic: string;
  fredSeriesId?: string;
}

export const CORE_INSTRUMENTS: readonly InstrumentDefinition[] = [
  { symbol: 'SPX', displayName: 'S&P 500', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^GSPC', lsegRic: '.SPX' },
  { symbol: 'NDQ', displayName: 'Nasdaq 100', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^NDX', lsegRic: '.NDX' },
  { symbol: 'RUS', displayName: 'Russell 2000', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^RUT', lsegRic: '.RUT' },
  { symbol: 'STOXX', displayName: 'Euro Stoxx 50', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^STOXX50E', lsegRic: '.STOXX50E' },
  { symbol: 'KOSPI', displayName: 'KOSPI', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^KS11', lsegRic: '.KS11' },
  { symbol: 'SENSEX', displayName: 'BSE SENSEX', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^BSESN', lsegRic: '.BSESN' },
  { symbol: 'HSI', displayName: 'Hang Seng', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^HSI', lsegRic: '.HSI' },
  { symbol: 'CSI300', displayName: 'CSI 300', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '000300.SS', lsegRic: '.CSI300' },
  { symbol: 'N225', displayName: 'Nikkei 225', assetClass: 'equity_index', changeUnit: 'pct', yahooSymbol: '^N225', lsegRic: '.N225' },
  { symbol: 'US10Y', displayName: '10Y US Treasury', assetClass: 'rates', changeUnit: 'bps', yahooSymbol: '^TNX', lsegRic: 'US10YT=RR', fredSeriesId: 'DGS10' },
  { symbol: 'US2Y', displayName: '2Y US Treasury', assetClass: 'rates', changeUnit: 'bps', yahooSymbol: '2YY=F', lsegRic: 'US2YT=RR', fredSeriesId: 'DGS2' },
  { symbol: 'GOLD', displayName: 'Gold', assetClass: 'commodity', changeUnit: 'pct', yahooSymbol: 'GC=F', lsegRic: 'XAU=' },
  { symbol: 'SILVER', displayName: 'Silver', assetClass: 'commodity', changeUnit: 'pct', yahooSymbol: 'SI=F', lsegRic: 'XAG=' },
  { symbol: 'OIL', displayName: 'Crude Oil (WTI)', assetClass: 'commodity', changeUnit: 'pct', yahooSymbol: 'CL=F', lsegRic: 'CLc1' },
] as const;
