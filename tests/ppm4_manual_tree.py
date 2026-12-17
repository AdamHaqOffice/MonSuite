from docx import Document
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
p=Path(__file__).resolve().parents[1]/'public'/'academy'/'ppm4-simulator.html'
table=Document(__import__('sys').argv[1]).tables[0]
# Map each printed manual menu node to simulator route entry.
ROOT={'ROOM SETTINGS':'room-settings','PREFERENCES':'preferences','COMMUNICATIONS':'communications','DATA LOG':'data-log','ADMINISTRATION':'administration'}
SUB={'ROOM 1/ ROOM 2':'pick-room:0','ALARMS':'pref-alarms','PRESSURE UNITS':'units','RECORDING INTERVALS':'recording','ALTITUDE':'altitude','DISPLAY SCALE':'scale','BACNET SETTINGS':'bacnet','WIFI':'wifi','WIFI INFO':'wifi-info','CELLULAR':'cellular','CLOUD SETUP':'cloud','OPTIONS':'options','DATE & TIME':'datetime','PASSWORD':'password','SYSTEM':'system','USB DOWNLOAD':'usb-download','DELETE LOG':'delete-log'}
LEAF={'ROOM STATUS':'room-status','CALIBRATE':'cal-confirm','ROOM NAME':'room-name','SENSOR SETTINGS':'sensor-settings','SENSOR ENABLE':'sensor-enable','SENSOR ALARM STATUS':'sensor-alarm','ALARM TRIGGERS':'alarm-triggers','ALARM SILENCE DURATION':'silence','AUDIBLE ALARM':'audible','PRESSURE RECORDING INTERVAL':'local-record','CLOUD RECORDING INTERVAL':'cloud-record','BACNET ENABLE':'bacnet-enable','BACNET BAUD RATE':'baud','BACNET MAC ADDRESS':'mac','BACNET OBJECT INSTANCE':'object','MAX MASTERS':'masters','WIFI SETUP':'wifi-setup','IP SETTINGS':'ip-settings','LOGIN INFO':'login-info','SOUND':'sound','DISPLAY':'display','SCREEN TIMEOUT':'timeout','AUTO LOCK':'autolock','BRIGHTNESS':'brightness','PRESSURE FONT SIZE':'fontsize','LANGUAGES':'languages','KNOCK SENSOR':'knock','BATTERY MODE':'battery','UPDATE FIRMWARE':'update-firmware','UPDATE LANGUAGES':'update-languages','SYSTEM INFORMATION':'sysinfo'}
# Duplicated names appear in multiple parent contexts; do not rely on global route matching.
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=(os.environ.get('PPM4_CHROMIUM_EXECUTABLE') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)),headless=True,args=['--no-sandbox'])
 page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(p.read_text());passed=[];failed=[]
 for row in table.rows[1:]:
  names=[c.text.strip().replace('\n',' ') for c in row.cells];root,sub,l2,l3=names
  path=['main-menu',ROOT[root]]
  # special data-log provides direct buttons, not submenu; root is leaf for these
  if root=='DATA LOG':
   page.evaluate('home()');page.locator('[data-id="main-menu"]').first.evaluate('(x)=>x.click()');page.locator('[data-id="data-log"]').first.evaluate('(x)=>x.click()')
   control=SUB[sub]
   found=page.locator(f'.device-work [data-do="{control}"]').count()>0
  else:
   if sub: path.append(SUB[sub])
   if l2: path.append(LEAF[l2])
   if l3: path.append(LEAF[l3])
   # room pick selector routes to room-tools
   try:
    page.evaluate('home()')
    for node in path:
     if node.startswith('pick-room:'):
      el=page.locator('.device-work [data-do="pick-room"][data-id="0"]').first
     else:el=page.locator(f'[data-do="go"][data-id="{node}"]').first
     if not el.count():raise RuntimeError(f'missing control {node} at view '+page.evaluate('S.view'))
     el.evaluate('(x)=>x.click()')
    found=page.evaluate('S.view')==path[-1]
   except Exception as e:
    found=False;print('ERROR',names,e)
  if found:passed.append(names)
  else:failed.append(names)
 print('MANUAL TREE COVERAGE:',len(passed),'/',len(table.rows)-1,'branches')
 print('Unmatched:',failed)
 print('Browser errors:',errors[:5]);browser.close()
 if failed or errors:raise SystemExit(1)