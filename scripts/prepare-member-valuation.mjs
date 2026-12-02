import {readFileSync} from 'node:fs';
import {prepareMemberPortfolioValuationRows} from '../cloudflare/portfolio-valuation-collection.mjs';

try {
 const {scope,closeObservations=[]} = JSON.parse(readFileSync(0,'utf8'));
 if (!Array.isArray(scope?.quoteObservations)||!Array.isArray(closeObservations)) throw Error('valuation-owner-quotes');
 const preparedScope={...scope,quoteObservations:[...scope.quoteObservations,...closeObservations]};
 const result = await prepareMemberPortfolioValuationRows({scope:preparedScope,fetcher:fetch,now:new Date()});
 process.stdout.write(`${JSON.stringify(result)}\n`);
} catch (error) {
 const code = error instanceof Error && /^valuation-[a-z-]+$/.test(error.message) ? error.message : 'valuation-prepare-failed';
 process.stderr.write(`${code}\n`);
 process.exitCode = 1;
}
