export const HOME_RESEARCH_TOPICS = [
 {id:'etf',label:{en:'ETFs & distributions','zh-hant':'ETF 比較與配息'}},
 {id:'ai-semiconductors',label:{en:'AI & semiconductors','zh-hant':'AI 與半導體'}},
 {id:'earnings',label:{en:'Earnings & valuation','zh-hant':'個股財報與估值'}},
 {id:'market-trends',label:{en:'Macro & market trends','zh-hant':'總經與市場趨勢'}},
 {id:'biotech',label:{en:'Biotech','zh-hant':'生技'}},
 {id:'crypto',label:{en:'Crypto','zh-hant':'加密貨幣'}},
];

const topicIds = new Set(HOME_RESEARCH_TOPICS.map(topic => topic.id));
export const isHomeResearchTopic = id => topicIds.has(id);
