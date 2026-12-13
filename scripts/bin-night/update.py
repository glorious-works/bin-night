"""Fetch public SADC tables on SiteGround. Run outside the document root."""
from datetime import date,datetime,timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urljoin,unquote,urlsplit
import json, re, sys, subprocess, calendar, io, html, os
from validation import prepare,require
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parent
INDEX='https://www.stalbans.gov.uk/community-news'
DAY=r'(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) +\d{1,2} +(?:December|January)'
def get(url):
    return subprocess.check_output(['curl','--fail','--silent','--show-error','--max-time','55','--max-filesize','35000000','--retry','1',url])

def extract(pdf,year,url):
    def parse(text):
        weekday,num,month=text.split()
        d=date(year if month=='December' else year+1,12 if month=='December' else 1,int(num))
        require(calendar.day_name[d.weekday()]==weekday,'Weekday mismatch: '+text)
        return d.isoformat()
    for n,page in enumerate(PdfReader(io.BytesIO(pdf)).pages):
        t=' '.join(page.extract_text().split())
        if 'Revised Christmas collections' not in t: continue
        normal=re.search(r'Normal collections resume on ('+DAY+r') (\d{4})',t)
        garden=re.search(r'no garden waste collection service.{0,60}?from (\d+ December).{0,150}?service restarts on (\d+ January) (\d{4})',t,re.I)
        require(normal and garden and int(normal[2])==int(garden[3])==year+1,'Unverified service dates')
        pairs=re.findall('('+DAY+') ('+DAY+'|No change)',t)
        changes=sorted([[parse(a),parse(b)] for a,b in pairs if b!='No change'])
        require(changes and changes[0][0]<=date(year,12,28 if date(year,12,25).weekday()>4 else 25).isoformat(),'Christmas round absent')
        row=dict(year=year,changes=changes,normal=parse(normal[1]),gardenStop=date(year,12,int(garden[1].split()[0])).isoformat(),
                 gardenRestart=date(year+1,1,int(garden[2].split()[0])).isoformat(),source=url+'#page='+str(n+1))
        prepare([row])
        return row
    raise ValueError('No revised table in winter issue')

def discover(year):
    urls=set()
    for link in re.findall(r'''href=["']([^"']+\.pdf)["']''',get(INDEX).decode(),re.I):
        url=urljoin(INDEX,html.unescape(link))
        path=unquote(urlsplit(url).path).lower()
        if url.startswith('https://www.stalbans.gov.uk/sites/default/files/') and str(year) in path and 'winter' in path:
            urls.add(url)
    if not urls: return None
    require(len(urls)==1,'Ambiguous council winter issues')
    url=urls.pop()
    return extract(get(url),year,url)

def main(target,today):
    year=today.year-int(today.month==1)
    seed=json.loads((ROOT/'seasons.json').read_text())
    data=json.loads(target.read_text()) if target.exists() else {'seasons':seed}
    rows={r['year']:r for r in data['seasons']}
    if today.month>=9 or today.month==1:
        item=discover(year)
        if item: rows[year]=item
        elif today.month in (12,1): raise ValueError('Winter issue missing. Retaining verified timetable.')
    holidays=json.loads(get('https://www.gov.uk/bank-holidays.json'))['england-and-wales']['events']
    days=sorted(set(date.fromisoformat(e['date']).isoformat() for e in holidays))
    require(len(days)>=8 and days[-1]>=str(today.year)+'-12-25','Holiday feed incomplete')
    payload=json.dumps(dict(seasons=json.loads(prepare(list(rows.values()))),holidays=days),sort_keys=True)
    if not target.exists() or target.read_text()!=payload:
        tmp=target.with_suffix('.new')
        tmp.write_text(payload)
        os.chmod(tmp,0o644)
        tmp.replace(target)
        print('Updated Bin Night dates')
    else: print('Bin Night dates unchanged')

if __name__=='__main__':
    main(Path(sys.argv[1]),datetime.now(ZoneInfo('Europe/London')).date())
