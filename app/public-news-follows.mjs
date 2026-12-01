export const NEWS_FOLLOW_SYMBOLS = ['TSM', 'NVDA', 'AMD', 'MSFT', 'IVV', 'VTI', 'QQQ', 'CIBR', '0050', 'QQQM'];

export function normalizeNewsFollowSymbol(value) {
 if (typeof value !== 'string') return null;
 const symbol = value.trim().toUpperCase();
 if (symbol === '2330') return 'TSM';
 return NEWS_FOLLOW_SYMBOLS.includes(symbol) ? symbol : null;
}
