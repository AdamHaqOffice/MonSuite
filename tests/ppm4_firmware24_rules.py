"""Focused browser regression checks for manufacturer-confirmed PPM4 behavior.
Run alongside ppm4_interactions.py, ppm4_storage.py and ppm4_manual_tree.py.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

HTML=(Path(__file__).resolve().parents[1] / 'public' / 'academy' / 'ppm4-simulator.html').read_text()
def press(page,action,id=None):
    selector=f'.device-screen [data-do="{action}"]'+(f'[data-id="{id}"]' if id is not None else '')
    element=page.locator(selector).first
    assert element.count(),f'Missing control {selector} in view {page.evaluate("S.view")}'
    element.evaluate('(node)=>node.click()')
def route(page,*names):
    page.evaluate('home()')
    press(page,'go','main-menu')
    for x in names:
        if x.startswith('pick-room:'):press(page,'pick-room',x.partition(':')[-1])
        else:press(page,'go',x)

def check(cond,detail):
    assert cond,detail
    print('PASS',detail)

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=(os.environ.get('PPM4_CHROMIUM_EXECUTABLE') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1600,'height':900})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(HTML)

    check(page.evaluate('S.room[0].sensors[0].pressure && !S.room[1].sensors[0].pressure'),
          'R1S1 built-in pressure active; Room 2 pressure not built in')
    route(page,'room-settings','pick-room:0','sensor-settings','sensor-enable')
    inp=page.locator('[data-sensor="sensor-enable"][data-slot="0"][data-key="pressure"]')
    check(inp.count()==1 and inp.is_disabled() and inp.is_checked(),
          'R1S1 pressure enable cannot be deselected in the device menu')
    # Save other settings while R1S1 stays enabled.
    page.locator('[data-sensor="sensor-enable"][data-slot="0"][data-key="temperature"]').check()
    press(page,'save-sensors')
    check(page.evaluate('S.room[0].sensors[0].pressure && S.room[0].sensors[0].temperature'),
          'saving enabled sensors retains fixed R1S1 pressure')
    route(page,'room-settings','pick-room:1','sensor-settings','sensor-enable')
    page.locator('[data-sensor="sensor-enable"][data-slot="0"][data-key="pressure"]').check()
    press(page,'save-sensors');page.evaluate('home()')
    check(page.evaluate('pressureSample(S.room[1],1,0)===null'),
          'Room 2 pressure requires an external pressure module')
    page.locator('#exp2').select_option('pressure');page.locator('#exp2-room').select_option('1');page.locator('#exp2-slot').select_option('0')
    check(page.evaluate('pressureSample(S.room[1],1,0)!==null'),
          'matching external module and DIP settings activate Room 2 pressure')
    # Test calibration physics. No exact 0 forced, 16 simulated samples averaged.
    page.locator('#room-line').select_option('open');page.locator('#ref-line').select_option('open')
    page.evaluate('S.room[0].offset=.013;S.room[0].calibrated=false;')
    route(page,'room-settings','pick-room:0','cal-confirm')
    press(page,'calibrate')
    state=page.evaluate('({view:S.view,n:S.room[0].zeroSampleCount,mean:S.room[0].lastCalibrationAverage,offset:S.room[0].offset,reading:observed(S.room[0])})')
    check(state['view']=='cal-success' and state['n']==16 and abs(state['mean']-.013)<.0001 and abs(state['reading'])<.0001,
          'zero calibration averages 16 sensor samples and compensates the mean')
    page.evaluate('S.room[0].lastNoise=.0001;')
    check(.00005<page.evaluate('observed(S.room[0])')<.0002,
          'post-calibration reading can fluctuate slightly around 0.0000')

    # Wire a Temp/RH module for R1 S1; individually enable its alarm.
    page.locator('#exp1').select_option('temperature');page.locator('#exp1-room').select_option('0');page.locator('#exp1-slot').select_option('0')
    route(page,'room-settings','pick-room:0','sensor-settings','sensor-alarm')
    page.locator('[data-sensor="sensor-alarm"][data-slot="0"][data-key="temperature"]').check()
    press(page,'save-sensors')
    route(page,'room-settings','pick-room:0','sensor-settings','alarm-triggers')
    press(page,'other-sensor-triggers')
    check(page.evaluate('S.view')=='extra-triggers' and 'Temperature' in page.locator('.device-work').inner_text(),
          'additional sensors have separate alarm limit page under Alarm Triggers')
    # Test edit using the real on-screen number keypad, with staged submit behavior.
    press(page,'edit-extra-trigger','temperature:0:high')
    for c in ['2','0']:press(page,'key',c)
    press(page,'save-edit')
    check(page.evaluate('S.pendingSensorLimits.temperature.high[0]')==20 and page.evaluate('S.room[0].sensorLimits.temperature.high[0]') is None,
          'temperature upper limit remains staged until SUBMIT')
    press(page,'save-extra-triggers')
    check(page.evaluate('S.room[0].sensorLimits.temperature.high[0]')==20,
          'temperature upper limit saved for Room 1 Sensor 1')
    page.evaluate('S.room[0].sensorAlarm[0].pressure=false;S.room[0].occupied=true; S.room[0].badSince=null;S.room[0].lastNoise=0;tickAlarm();render()')
    check(page.evaluate('statusFrame(0)')=='yellow',
          'temperature exceeding configured upper limit sets yellow pre-alarm')
    page.evaluate('S.room[0].badSince=Date.now()-10000;render()')
    check(page.evaluate('statusFrame(0)')=='red',
          'temperature remains outside limit after delay and turns red')
    page.evaluate('S.room[0].occupied=false;render()')
    check(page.evaluate('statusFrame(0)')=='blue','unoccupied overrides the non-pressure sensor alarm')
    page.evaluate('S.room[0].occupied=true;S.room[0].badSince=null;render()')
    page.locator('#exp1').select_option('')
    check(page.evaluate('statusFrame(0)')=='green','disconnected module cannot produce a false live sensor alarm')

    # Simulated firmware version is explicitly labelled reference, not true firmware execution.
    route(page,'administration','system','sysinfo')
    check('2.4 (reference unit; simulator)' in page.locator('.device-work').inner_text(),
          'system information displays user-confirmed firmware 2.4 reference')

    # Wi-Fi outcome screens present green check vs red X explicitly.
    route(page,'communications','wifi','wifi-setup')
    page.locator('[data-wifi="enabled"]').select_option('true')
    page.locator('[data-wifi="network"]').select_option('Not Working WiFi')
    page.locator('[data-wifi="password"]').fill('simulated')
    press(page,'save-wifi')
    check(page.evaluate('S.result.kind')=='wifi' and 'Failed' in page.locator('.device-work').inner_text() and '✕' in page.locator('.device-work').inner_text(),
          'failed Wi-Fi shows red X and Failed')
    press(page,'ack-result')
    route(page,'communications','wifi','wifi-setup')
    page.locator('[data-wifi="enabled"]').select_option('true')
    page.locator('[data-wifi="network"]').select_option('Working WiFi')
    page.locator('[data-wifi="password"]').fill('simulated')
    press(page,'save-wifi')
    check(page.evaluate('S.result.kind')=='wifi' and 'Success' in page.locator('.device-work').inner_text() and '✓' in page.locator('.device-work').inner_text(),
          'successful Wi-Fi shows green check and Success')
    check(not errors,'no browser JavaScript runtime errors: '+str(errors))
    browser.close()