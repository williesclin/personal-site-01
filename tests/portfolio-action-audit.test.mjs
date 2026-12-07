import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const journal=readFileSync(new URL('../app/portfolio-daily-journal.tsx',import.meta.url),'utf8');
const styles=readFileSync(new URL('../app/portfolio-workspace.css',import.meta.url),'utf8');

test('expanded Action review keeps the six evidence-first checks',()=>{
 for(const label of [
  "t('Research state','研究狀態')",
  "t('Evidence status','證據狀態')",
  "t('Data freshness','資料新鮮度')",
  "t('Condition before action','行動前條件')",
  "t('Invalidation / risk','失效／風險')",
  "t('Next verification','下一次驗證')",
 ]) assert.match(journal,new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));

 assert.match(journal,/A condition is a review trigger, not an automatic order\./);
 assert.match(journal,/Resolve the conflicting research and model signals before acting\./);
 assert.match(journal,/Refresh the reference price before using any saved threshold\./);
 assert.match(journal,/Evidence link pending/);
 assert.match(journal,/Keep the source date, market session and research version aligned\./);
});

test('Action evidence cards remain readable on desktop and narrow screens',()=>{
 assert.match(styles,/\.portfolio-action-audit\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(styles,/@media\(max-width:640px\)\{[\s\S]*?\.portfolio-action-audit\{grid-template-columns:1fr\}/);
 assert.match(styles,/\.portfolio-action-audit strong\{[^}]*overflow-wrap:anywhere/);
 assert.match(styles,/\.portfolio-action-audit small\{[^}]*overflow-wrap:anywhere/);
 assert.match(styles,/\.portfolio-journal \.portfolio-action-expand[^}]*min-height:44px/);
});
