import json,sys
from datetime import date,timedelta
from urllib.parse import urlsplit
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'vendor'))
import qrcode
from qrcode.image.svg import SvgPathImage

def require(ok,why):
 if not ok: raise ValueError(why)

def prepare(data):
 require(isinstance(data,list) and data,'Expected nonempty list of winters')
 output=[]
 years=set()
 for row in data:
  y=row['year']
  require(type(y)==int and y not in years,'Duplicate or invalid December year')
  years.add(y)
  url=row['source']
  parts=urlsplit(url)
  require(parts.scheme=='https' and parts.netloc in ('www.stalbans.gov.uk','stalbans.gov.uk') and parts.path.strip('/') and not any(c in url for c in '''<>"' `\\''') and url.isprintable(),'Expected a council source URL')
  parse=date.fromisoformat
  normal,stop,restart=map(parse,[row['normal'],row['gardenStop'],row['gardenRestart']])
  require(date(y,12,1)<=stop<restart<=date(y+1,2,1) and date(y+1,1,2)<=normal<=date(y+1,2,1),'Invalid restart or garden dates')
  changes=[(parse(a),parse(b)) for a,b in row['changes']]
  first=changes[0][0]
  require(date(y,12,18)<=first<=date(y,12,29),'Missing opening Christmas change')
  expected=[first+timedelta(days=i) for i in range((normal-first).days) if (first.weekday()+i)%7<5]
  require([a for a,b in changes]==expected,'Missing, duplicate or unordered usual date')
  previous=first
  for a,b in changes:
   require(previous<b<normal and 1<=(b-a).days<=4 and b.weekday()!=6,'Unsupported shift or invalid date for '+str(a))
   previous=b
  qr=qrcode.make(url,image_factory=SvgPathImage).to_string().decode()
  output.append(dict(row,qr=qr))
 return json.dumps(output).replace('<','\\u003c')
