from pathlib import Path
import os
from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1]/'public'/'academy'/'ppm4-simulator.html').read_text()
def install(page,previous=None):
 page.evaluate('''(pre)=>{window.__store=pre||{}; Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:(k)=>window.__store[k]||null,setItem:(k,v)=>{window.__store[k]=String(v)},removeItem:(k)=>{delete window.__store[k]}}})}''',previous or {})
 page.set_content(html)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=(os.environ.get('PPM4_CHROMIUM_EXECUTABLE') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)),headless=True,args=['--no-sandbox'])
 page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 install(page)
 page.evaluate("S.job='ABC123';S.cloudUser='demo';S.cloudPass='SECRET_CLOUD';S.password='SECRET_MENU';S.wifiPassword='SECRET_WIFI';S.wifi=true;S.ssid='Working WiFi';S.wifiConnection='connected';S.expConnections[0]={type:'temperature',room:1,slot:1};S.room[1].sensors[1].temperature=true;render();")
 snap=page.evaluate('window.__store')
 serialized=str(snap)
 assert 'ABC123' in serialized and 'Working WiFi' in serialized and 'temperature' in serialized
 assert 'SECRET_CLOUD' not in serialized and 'SECRET_MENU' not in serialized and 'SECRET_WIFI' not in serialized
 print('PASS browser saves non-secret session settings; excludes cloud, menu, WiFi passwords')
 page2=browser.new_page();errors2=[];page2.on('pageerror',lambda e:errors2.append(str(e)))
 install(page2,snap)
 state=page2.evaluate('({job:S.job,wifi:S.wifiConnection,rooms:activeRooms().length,readings:document.querySelector(".device-work").innerText,exp:S.expConnections[0],cloudPass:S.cloudPass,password:S.password,offset:S.room[0].offset})')
 assert state['job']=='ABC123' and state['wifi']=='connected' and state['rooms']==2
 assert state['exp']['room']==1 and state['exp']['slot']==1 and state['cloudPass']=='' and state['password']==''
 print('PASS reloading new browser view restores rooms, modules, WiFi status, and job without credentials')
 assert not errors and not errors2,errors+errors2
 browser.close()