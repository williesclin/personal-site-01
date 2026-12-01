import {useState} from 'react';
import {PortfolioPriceChart} from './portfolio-price-chart';

export function PortfolioChartDisclosure({locale, symbol, market, through}: {
 locale: string; symbol: string; market: string; through?: string;
}) {
 const [open, setOpen] = useState(false);
 const language = locale === 'zh-hant' ? 'zh-hant' : 'en';
 return <details className="portfolio-chart-disclosure" onToggle={event => setOpen(event.currentTarget.open)}>
  <summary>{language === 'zh-hant' ? '股價圖與成交紀錄' : 'Price chart and fills'}</summary>
  {open&&<PortfolioPriceChart locale={language} symbol={symbol} market={market === 'TW' ? 'TW' : 'US'} through={through}/>}
 </details>;
}
