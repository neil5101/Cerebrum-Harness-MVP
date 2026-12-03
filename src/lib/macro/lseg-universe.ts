import type { MacroRegion } from '@/lib/macro/parser';

export interface CoreMacroIndicator {
  ric: string;
  region: MacroRegion;
  name: string;
  importance: 'high' | 'medium';
}

/**
 * Curated high-signal Core Macro =ECI RICs extracted from the user's LSEG calendar
 * covering US, JP, IN (plus EU core ECB/HICP RICs).
 */
export const CORE_LSEG_MACRO_RICS: readonly CoreMacroIndicator[] = [
  // United States
  { ric: 'USFOMC=ECI', region: 'US', name: 'FOMC Rate Decision', importance: 'high' },
  { ric: 'USNFAR=ECI', region: 'US', name: 'Non-Farm Payrolls', importance: 'high' },
  { ric: 'USUNR=ECI', region: 'US', name: 'US Unemployment Rate', importance: 'high' },
  { ric: 'USAVGE=ECI', region: 'US', name: 'Average Hourly Earnings MM', importance: 'high' },
  { ric: 'USCPI=ECI', region: 'US', name: 'US CPI MM SA', importance: 'high' },
  { ric: 'USCPNY=ECI', region: 'US', name: 'US CPI YY NSA', importance: 'high' },
  { ric: 'USCPF=ECI', region: 'US', name: 'US Core CPI MM SA', importance: 'high' },
  { ric: 'USCPFY=ECI', region: 'US', name: 'US Core CPI YY NSA', importance: 'high' },
  { ric: 'USPCEM=ECI', region: 'US', name: 'Core PCE Price Index MM', importance: 'high' },
  { ric: 'USPCE2=ECI', region: 'US', name: 'Core PCE Price Index YY', importance: 'high' },
  { ric: 'USGDPA=ECI', region: 'US', name: 'US GDP Advance', importance: 'high' },
  { ric: 'USGDPF=ECI', region: 'US', name: 'US GDP Final', importance: 'high' },
  { ric: 'USPMI=ECI', region: 'US', name: 'ISM Manufacturing PMI', importance: 'high' },
  { ric: 'USNPMI=ECI', region: 'US', name: 'ISM Services PMI', importance: 'high' },
  { ric: 'USRSL=ECI', region: 'US', name: 'US Retail Sales MM', importance: 'high' },
  { ric: 'USJOB=ECI', region: 'US', name: 'Initial Jobless Claims', importance: 'high' },
  { ric: 'USJOLT=ECI', region: 'US', name: 'JOLTS Job Openings', importance: 'medium' },
  { ric: 'USPPFD=ECI', region: 'US', name: 'PPI Final Demand MM', importance: 'medium' },
  { ric: 'USPPFY=ECI', region: 'US', name: 'PPI Final Demand YY', importance: 'medium' },
  { ric: 'USIP=ECI', region: 'US', name: 'Industrial Production MM', importance: 'medium' },
  { ric: 'USUMSP=ECI', region: 'US', name: 'UMich Consumer Sentiment Prelim', importance: 'medium' },
  { ric: 'USCONC=ECI', region: 'US', name: 'CB Consumer Confidence', importance: 'medium' },
  { ric: 'USADP=ECI', region: 'US', name: 'ADP National Employment', importance: 'medium' },
  { ric: 'USOILC=ECI', region: 'US', name: 'EIA Weekly Crude Stocks', importance: 'medium' },

  // Eurozone (core)
  { ric: 'EUECB=ECI', region: 'EU', name: 'ECB Main Refinancing Rate', importance: 'high' },
  { ric: 'EUHICP=ECI', region: 'EU', name: 'Eurozone HICP YY', importance: 'high' },
  { ric: 'EUGDP=ECI', region: 'EU', name: 'Eurozone GDP QQ', importance: 'high' },

  // Japan
  { ric: 'JPINTN=ECI', region: 'JP', name: 'BoJ Rate Decision', importance: 'high' },
  { ric: 'JPCPI=ECI', region: 'JP', name: 'Japan Core Nationwide CPI YY', importance: 'high' },
  { ric: 'JPCPIT=ECI', region: 'JP', name: 'Tokyo Core CPI YY', importance: 'high' },
  { ric: 'JPGDA=ECI', region: 'JP', name: 'Japan GDP QQ Annualised', importance: 'high' },
  { ric: 'JPBCLG=ECI', region: 'JP', name: 'Tankan Big Mfg Index', importance: 'high' },
  { ric: 'JPUNR=ECI', region: 'JP', name: 'Japan Unemployment Rate', importance: 'medium' },
  { ric: 'JPIP1=ECI', region: 'JP', name: 'Japan Industrial Output Prelim MM', importance: 'medium' },
  { ric: 'JPRSLS=ECI', region: 'JP', name: 'Japan Retail Sales YY', importance: 'medium' },
  { ric: 'JPRPMI=ECI', region: 'JP', name: 'Japan S&P Global Mfg PMI', importance: 'medium' },

  // India
  { ric: 'INREPO=ECI', region: 'IN', name: 'RBI Repo Rate', importance: 'high' },
  { ric: 'INCPIY=ECI', region: 'IN', name: 'India CPI Inflation YY', importance: 'high' },
  { ric: 'INGDPQ=ECI', region: 'IN', name: 'India GDP Quarterly YY', importance: 'high' },
  { ric: 'INWPI=ECI', region: 'IN', name: 'India WPI Inflation YY', importance: 'medium' },
  { ric: 'INPMI=ECI', region: 'IN', name: 'India HSBC Mfg PMI', importance: 'medium' },
  { ric: 'INPMIS=ECI', region: 'IN', name: 'India HSBC Services PMI', importance: 'medium' },
  { ric: 'INIP=ECI', region: 'IN', name: 'India Industrial Output YY', importance: 'medium' },
  { ric: 'INFXR=ECI', region: 'IN', name: 'India FX Reserves USD', importance: 'medium' },
  { ric: 'INTRD=ECI', region: 'IN', name: 'India Trade Deficit USD', importance: 'medium' },
] as const;
