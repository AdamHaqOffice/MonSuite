from pathlib import Path
import os
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1]/'public'/'academy'/'ppm4-simulator.html'
checks=[]
def verify(value,msg):
    checks.append((bool(value),msg))
    if not value: print('FAIL',msg)
    else: print('PASS',msg)
def push(page,action,id=None):
    css=f'[data-do="{action}"]'+(f'[data-id="{id}"]' if id is not None else '')
    el=page.locator('.device-screen '+css).first
    if el.count()<1: raise RuntimeError('missing control '+css+' on '+page.evaluate('S.view'))
    # use JS click to avoid click blockers / scaled device coordinate overlap
    el.evaluate('(node)=>node.click()')
def expect_view(page,name):verify(page.evaluate('S.view')==name,'view '+name)
def inspect(page):return page.evaluate('({view:S.view,rooms:activeRooms().length,alarm:S.activeAlarm,frame:statusFrame(0)})')
def nav(page,*route):
    page.evaluate('home()')
    for node in route:
        if node=='main-menu': push(page,'go','main-menu')
        elif node.startswith('pick-room:'):push(page,'pick-room',node.split(':')[1])
        else:
            try:push(page,'go',node)
            except Exception:
                print('DEBUG errs',errors,'view',page.evaluate('S.view'),'html',page.locator('.device-screen').inner_text()[:300]);raise
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(headless=True, executable_path=(os.environ.get('PPM4_CHROMIUM_EXECUTABLE') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1550,'height':940},accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(P.read_text(),wait_until='load')
    verify(page.evaluate('activeRooms().length')==1,'one active room by default')
    verify(page.locator('.room-card').count()==1,'one visible room card')
    verify(page.locator('.home-grid.room-single').count()==1,'single-room full-width layout')
    page.evaluate('S.room[0].trigger.low[0]=-.04;S.room[0].trigger.high[0]=.04;render()')
    verify(page.evaluate('statusFrame(0)')=='green','within-limit room green')
    push(page,'go','main-menu')
    verify([t.strip() for t in page.locator('.menu-left .bluebutton').all_text_contents()]==['ROOM SETTINGS','PREFERENCES','COMMUNICATIONS','DATA LOG','ADMINISTRATION'],'main five menus match manual')
    # Walk every nested menu chain from section 5; data log handled separately
    paths=[('room-settings','pick-room:0','room-tools','sensor-settings','sensor-enable'),
           ('room-settings','pick-room:1','room-tools','sensor-settings','sensor-alarm'),
           ('preferences','pref-alarms'),('preferences','recording','local-record'),
           ('communications','wifi','wifi-setup'),('communications','bacnet','bacnet-enable'),
           ('administration','options','display','fontsize'),('administration','system','sysinfo')]
    for path in paths:
        # 'room-tools' is already destination of pick-room
        nodes=('main-menu',)+tuple(x for x in path if x!='room-tools')
        nav(page,*nodes)
        expect_view(page,path[-1]);verify('function()' not in page.locator('.device-work').inner_text(),'rendered '+path[-1])
    # Room 2 field from software: R2 T2 exists but absent physically
    nav(page,'main-menu','room-settings','pick-room:1','sensor-settings','sensor-enable')
    page.locator('[data-sensor="sensor-enable"][data-room="1"][data-slot="1"][data-key="temperature"]').check()
    push(page,'save-sensors')
    expect_view(page,'operation-result');push(page,'ack-result');page.evaluate('home()')
    verify(page.evaluate('activeRooms().length')==2,'enabling Room2 Sensor2 creates second room')
    verify('R2 T2:' in page.locator('.device-work').inner_text(),'R2 T2 field is displayed')
    verify('R2 T2: ----' in page.locator('.device-work').inner_text(),'missing physical sensor displays dashes')
    # plug matching type and set DIP 1 on DIP 4 on -> Room2 Sensor2
    page.locator('#exp1').select_option('temperature')
    page.locator('#exp1-room').select_option('1')
    page.locator('#exp1-slot').select_option('1')
    verify('R2 T2: ----' not in page.locator('.device-work').inner_text(),'matching DIP/physical sensor produces measurement')
    page.locator('#exp1-slot').select_option('0')
    verify('R2 T2: ----' in page.locator('.device-work').inner_text(),'incorrect DIP 1 hides measurement')
    page.locator('#exp1-slot').select_option('1')
    page.locator('#exp1').select_option('')
    verify('R2 T2: ----' in page.locator('.device-work').inner_text(),'disconnected module hides measurement')
    # Alarm threshold vs room occupancy
    page.evaluate('home(); S.room[0].pressure=0.009; S.room[0].offset=0;S.room[0].trigger.low[0]=-.005;S.room[0].trigger.high[0]=.005;S.room[0].badSince=null;tickAlarm();render();')
    verify(page.evaluate('statusFrame(0)')=='yellow','out-of-range is yellow before alarm delay')
    page.evaluate('S.room[0].badSince=Date.now()-10000;render();')
    verify(page.evaluate('statusFrame(0)')=='red','out-of-range becomes red after alarm delay')
    page.evaluate('S.room[0].occupied=false;render();')
    verify(page.evaluate('statusFrame(0)')=='blue','unoccupied room blue even with pressure out-of-range')
    page.evaluate('S.room[0].occupied=true;S.room[0].sensorAlarm[0].pressure=false;render();')
    verify(page.evaluate('statusFrame(0)')=='green','disabled pressure alarm suppresses visual alarm')
    # alarm triggers are staged, not committed on edit alone
    page.evaluate('S.room[0].sensorAlarm[0].pressure=true; S.room[0].pressure=-0.010;home()')
    nav(page,'main-menu','room-settings','pick-room:0','sensor-settings','alarm-triggers')
    t0=page.evaluate('S.room[0].trigger.low[0]')
    push(page,'edit-trigger','low:0')
    # Set number using the keypad, rather than mutating application state directly
    for key in ['5','0','0','0','+/-']:push(page,'key',key)
    push(page,'save-edit')
    verify(page.evaluate('S.view')=='alarm-triggers','alarm edit returns to trigger list')
    verify(abs(page.evaluate('S.room[0].trigger.low[0]')-t0)<1e-8,'trigger pending until SUBMIT')
    push(page,'save-triggers')
    verify(abs(page.evaluate('toPa(S.room[0].trigger.low[0])')-(-5))<.002,'trigger committed on SUBMIT')
    push(page,'ack-result')
    # Display scale menu must be real form (old bug was unreachable branch)
    nav(page,'main-menu','preferences','scale')
    verify(page.locator('[data-field="scaleMinPa"]').count()==1,'display-scale min is editable')
    verify(page.locator('[data-field="scaleMaxPa"]').count()==1,'display-scale max is editable')
    page.locator('[data-field="scaleMinPa"]').fill('10')
    page.locator('[data-field="scaleMaxPa"]').fill('5')
    push(page,'form-submit')
    verify(page.evaluate('S.result?.ok===false'),'invalid display min >= max fails')
    push(page,'ack-result')
    page.locator('[data-field="scaleMinPa"]').fill('-12')
    page.locator('[data-field="scaleMaxPa"]').fill('12')
    push(page,'form-submit')
    verify(page.evaluate('S.result?.ok===true'),'valid display scale succeeds')
    verify(abs(page.evaluate('toPa(S.displayMax)')-12)<.005,'display max updated')
    # Calibration requires venting and only selected room's offset is reset
    page.evaluate('home()')
    nav(page,'main-menu','room-settings','pick-room:0','cal-confirm')
    push(page,'calibrate')
    verify(page.evaluate('S.view')=='cal-error','calibration fails if tubing not vented')
    page.locator('#room-line').select_option('open');page.locator('#ref-line').select_option('open')
    page.evaluate('S.room[0].offset=0.010;S.room[1].offset=0.018;render()')
    page.evaluate('S.view="cal-confirm";render()')
    push(page,'calibrate')
    verify(page.evaluate('S.view')=='cal-success' and page.evaluate('S.room[0].calibrated') and abs(page.evaluate('S.room[0].offset'))<.0001 and page.evaluate('S.room[0].zeroSampleCount')==16,'calibration averages 16 samples and corrects zero when ports vented')
    verify(page.evaluate('S.room[1].offset')!=0,'selected-room calibration leaves second room offset')
    # WLAN on/off, mock success/failure and top icon
    nav(page,'main-menu','communications','wifi','wifi-setup')
    verify(page.locator('.wifi-fields.is-hidden').count()==1,'Wi-Fi disabled hides network fields')
    page.locator('[data-wifi=enabled]').select_option('true')
    verify(page.locator('.wifi-fields:not(.is-hidden)').count()==1,'enabling Wi-Fi reveals fields')
    page.locator('[data-wifi=network]').select_option('Not Working WiFi')
    page.locator('[data-wifi=password]').fill('demo-pass')
    push(page,'save-wifi')
    verify(page.evaluate('S.result?.ok===false'),'Not Working WiFi fails')
    verify(page.evaluate('S.wifiConnection')=='failed','connection marked failed')
    push(page,'ack-result');nav(page,'main-menu','communications','wifi','wifi-setup')
    page.locator('[data-wifi=enabled]').select_option('true')
    page.locator('[data-wifi=network]').select_option('Working WiFi')
    page.locator('[data-wifi=password]').fill('demo-pass')
    push(page,'save-wifi')
    verify(page.evaluate('S.result?.ok===true'),'Working WiFi succeeds')
    verify(page.evaluate('S.wifiConnection')=='connected','connected flag after good Wi-Fi')
    verify(page.locator('.status-top').inner_text().count('ⓧ')==1,'connected Wi-Fi removes Wi-Fi X but keeps cellular indicator')
    verify(page.evaluate('S.wifiPassword')=='','demo Wi-Fi password discarded after attempt')
    # settings surface via browser state, no database communications
    page.evaluate('persist()')
    try:
        storage=page.evaluate("localStorage.getItem('ppm4-academy-settings-v2')")
        verify(storage is not None and 'demo-pass' not in storage,'no Wi-Fi password persisted in localStorage')
    except Exception: print('NOTE localStorage blocked on about:blank test document; simulator traps errors')
    # Data log USB requires USB drive
    nav(page,'main-menu','data-log')
    push(page,'usb-download')
    verify(page.evaluate('S.result?.ok===false'),'archive export fails without USB')
    # Profile, power, clock etc
    page.evaluate('home(); S.room[0].occupied=true; S.room[0].pressure=-.012;S.batteryMode=true;S.chargerConnected=false; S.lastActivity=Date.now()-65000;tickAlarm();render()')
    verify(page.evaluate('S.sleeping'),'battery mode sleeps after inactivity when unplugged')
    push(page,'wake')
    verify(not page.evaluate('S.sleeping'),'touch wakes battery-mode display')
    verify(not errors,'no page JavaScript runtime errors: '+str(errors))
    page.screenshot(path=str(Path(__file__).resolve().parent/'ppm4-test-output.png'),full_page=True)
    browser.close()
print('\nTOTAL',sum(a for a,_ in checks),'/',len(checks))
if any(not a for a,_ in checks):raise SystemExit(1)