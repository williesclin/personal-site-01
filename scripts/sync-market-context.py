"""Refresh public official metadata only; retain last successful observations on failure."""
import json, re, math, hashlib, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from pathlib import Path
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parents[1]
NOW=datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
H10_URL='https://www.federalreserve.gov/releases/h10/hist/'
H10_SERIES={'usdTwd':'dat00_ta.htm','usdJpy':'dat00_ja.htm','eurUsd':'dat00_eu.htm'}
H10_HISTORY_DAYS=180
MONTHS={month:index for index,month in enumerate(
 ('JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'),1)}
class Table(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  if tag=='tr':self.row=[]
  if tag in ('td','th') and self.row is not None:self.cell=[]
 def handle_data(self,data):
  if self.cell is not None:self.cell.append(data)
 def handle_endtag(self,tag):
  if tag in ('td','th') and self.cell is not None:self.row.append(' '.join(''.join(self.cell).split()));self.cell=None
  if tag=='tr' and self.row is not None:self.rows.append(self.row);self.row=None

def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'QuantPathLabs/1.0 (+https://quantpathlabs.com; official-source research)'})
 with urllib.request.urlopen(req,timeout=25) as r:return r.read().decode('utf-8-sig')

def ecb(text):
 out=[]
 for e in ET.fromstring(text).iter():
  if 'time' not in e.attrib:continue
  rates={c.attrib.get('currency'):float(c.attrib['rate']) for c in e if 'rate' in c.attrib}
  if rates.get('USD',0)>0 and rates.get('JPY',0)>0:out.append({'date':e.attrib['time'],'eurUsd':rates['USD'],'usdJpy':rates['JPY']/rates['USD']})
 out.sort(key=lambda x:x['date']);assert len(out)>10
 return out

def h10_series(text):
 p=Table();p.feed(text)
 values={}
 for row in p.rows:
  if len(row)!=2:
   continue
  day=re.fullmatch(r'(\d{1,2})-([A-Z]{3})-(\d{2}|\d{4})',row[0].upper())
  if not day or not re.fullmatch(r'\d+(?:\.\d+)?',row[1]):
   continue
  # These official historical tables start in 2000 and carry the year on each row.
  year=int(day[3])+(2000 if len(day[3])==2 else 0)
  observed=date(year,MONTHS[day[2]],int(day[1]))
  value=float(row[1])
  if math.isfinite(value) and value>0 and observed.isoformat()<=NOW[:10]:
   values[observed]=value
 if not values:
  raise ValueError('No valid H.10 historical observations')
 return values

def merge_h10_series(series,history_days=H10_HISTORY_DAYS):
 dates=sorted(set().union(*(values.keys() for values in series.values())))
 start=dates[-1]-timedelta(days=history_days-1)
 return [dict(date=day.isoformat(),**{key:values[day] for key,values in series.items() if day in values})
  for day in dates if day>=start]

def h10_history():
 return merge_h10_series({key:h10_series(get(H10_URL+path)) for key,path in H10_SERIES.items()})

def rss(text,source,host):
 root=ET.fromstring(text);out=[]
 for item in root.findall('.//item'):
  url=(item.findtext('link') or '').strip();title=(item.findtext('title') or '').strip();date=(item.findtext('pubDate') or '').strip()
  parsed=urllib.parse.urlparse(url)
  if parsed.scheme!='https' or not (parsed.hostname==host or parsed.hostname.endswith('.'+host)):continue
  try:published=parsedate_to_datetime(date).astimezone(timezone.utc).isoformat().replace('+00:00','Z')
  except Exception:continue
  if not title or published>NOW:continue
  canonical=urllib.parse.urlunparse(parsed._replace(fragment='',query=''))
  topic='inflation' if any(k in title.lower() for k in ['price','inflation','cpi']) else 'policy-rates' if any(k in title.lower() for k in ['monetary','rate','policy']) else None
  out.append(dict(id=hashlib.sha256((canonical+'|'+published).encode()).hexdigest()[:24],source=source,url=canonical,title=title[:220],publishedAt=published,topic=topic,symbols=[],association='topic-only',retrievedAt=NOW))
 assert out,'No valid RSS entries'
 return out[:60]

SOURCES=[('ecb','https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml',ecb),('h10',H10_URL,None),('bls-news','https://www.bls.gov/feed/bls_latest.rss',lambda t:rss(t,'BLS','bls.gov')),('fed-news','https://www.federalreserve.gov/feeds/press_all.xml',lambda t:rss(t,'Federal Reserve','federalreserve.gov'))]
def run():
 path=ROOT/'data/market-context.json';old=json.loads(path.read_text()) if path.exists() else {'version':1,'sources':{}}
 def work(x):
  key,url,parser=x
  try:
   rows=h10_history() if key=='h10' else parser(get(url))
   assert rows
   return key,dict(url=url,status='available',retrievedAt=NOW,lastAttemptAt=NOW,rows=rows)
  except Exception as e:
   prior=old['sources'].get(key,{})
   return key,{**prior,'url':prior.get('url',url),'status':'stale' if prior.get('rows') else 'unavailable','lastAttemptAt':NOW,'error':type(e).__name__,'rows':prior.get('rows',[])}
 results=dict(ThreadPoolExecutor(max_workers=4).map(work,SOURCES));out={'version':1,'attemptedAt':NOW,'sources':results}
 # All values must be finite; errors never become zero-valued observations.
 path.write_text(json.dumps(out,ensure_ascii=False,indent=2,allow_nan=False)+'\n')
 print({k:{'status':v['status'],'observations':len(v['rows'])} for k,v in results.items()})
 if not any(v['status']=='available' for v in results.values()):raise SystemExit('All official-source refreshes failed')
if __name__=='__main__':run()
