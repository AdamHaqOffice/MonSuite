import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import './academy.css';

const initialSettings = {
  job: 'JOB-001', interval: 60, unit: 'inWC', scale: 4,
  lowLimit: -0.010, highLimit: 0.010, alarmEnabled: true,
  soundEnabled: true, delay: 5, mode: 'ON', wifi: false,
  brightness: 80, date: '2026-12-16', time: '09:00',
};
const MODULES = [
  { id: 'pressure', label: 'Pressure Sensor', draw: 65, description: 'Additional remote pressure measurement' },
  { id: 'temp', label: 'Temperature / RH', draw: 50, description: 'Environmental sensing' },
  { id: 'velocity', label: 'Velocity / ACH', draw: 100, description: 'Air velocity measurement' },
  { id: 'particle', label: 'Particle Sensor', draw: 120, description: 'Airborne particle measurement' },
  { id: 'cellular', label: 'Cellular Module', draw: 365, description: 'External power required' },
];
const TASKS = [
  { id: 'job', title: 'Set a new job number', detail: 'Change the current job to TRAIN-204.', hint: 'On the monitor press MENU → Job Number. Enter TRAIN-204 and select Save.', target: 'job-number' },
  { id: 'negative', title: 'Create negative pressure', detail: 'Pull air from Room A until the differential reaches −0.020 inWC or lower.', hint: 'Use the DOWN pressure button in the Test Bench. With ROOM connected to Room A and REF to the corridor, extraction should lower the reading.', target: 'pressure-down' },
  { id: 'zero', title: 'Zero the pressure sensor', detail: 'Vent both ports to the same atmosphere and perform zero calibration.', hint: 'Set both tubing connections to Open air, then use MENU → System Setup → Zero Calibration.', target: 'zero-calibration' },
  { id: 'module', title: 'Connect a sensor', detail: 'Attach a Temperature / RH module to an Ethernet expansion port.', hint: 'Find the two RJ45 expansion ports below the monitor. Choose Temp / RH for either available port.', target: 'ethernet' },
  { id: 'alarm', title: 'Set an alarm threshold', detail: 'Change the low-pressure alarm threshold to −0.030 inWC.', hint: 'Open MENU → Alarm Settings → Low Limit and enter −0.030.', target: 'low-limit' },
];
const MENU = [
  { label: 'Job Number', id: 'job' }, { label: 'Pressure Settings', id: 'pressure' },
  { label: 'Alarm Settings', id: 'alarms' }, { label: 'System Setup', id: 'system' },
  { label: 'History Archive', id: 'history' }, { label: 'Network / Wi-Fi', id: 'network' },
];
const fmt = (value, unit) => unit === 'Pa' ? `${(value * 249.0889).toFixed(1)} Pa` : `${value.toFixed(4)} inWC`;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const randomOffset = () => (Math.random() > 0.5 ? 1 : -1) * (0.006 + Math.random() * 0.014);

export default function AcademyPage({ user, onLogout, theme, onToggleTheme }) {
  const [settings, setSettings] = useState(initialSettings);
  const [screen, setScreen] = useState('home');
  const [edit, setEdit] = useState(null);
  const [draft, setDraft] = useState('');
  const [physicalPressure, setPhysicalPressure] = useState(-0.012);
  const [offset, setOffset] = useState(() => randomOffset());
  const [roomPort, setRoomPort] = useState('room');
  const [refPort, setRefPort] = useState('corridor');
  const [modules, setModules] = useState([null, null]);
  const [history, setHistory] = useState([{ at: new Date().toLocaleTimeString(), type: 'Startup', text: 'Training simulation started' }]);
  const [silenced, setSilenced] = useState(false);
  const [taskIndex, setTaskIndex] = useState(-1);
  const [hint, setHint] = useState(false);
  const [complete, setComplete] = useState([]);
  const [message, setMessage] = useState('Welcome. Tap the monitor display to explore its controls.');
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const tubingValid = roomPort !== 'open' && refPort !== 'open' && roomPort !== refPort;
  const differential = roomPort === 'open' && refPort === 'open' ? 0 :
    roomPort === refPort ? 0 :
    roomPort === 'room' && refPort === 'corridor' ? physicalPressure :
    roomPort === 'corridor' && refPort === 'room' ? -physicalPressure :
    roomPort === 'room' && refPort === 'open' ? physicalPressure :
    roomPort === 'open' && refPort === 'room' ? -physicalPressure : 0;
  const reading = clamp(differential + offset, -0.1, 0.1);
  const alarming = settings.alarmEnabled && settings.mode !== 'OFF' && (reading < settings.lowLimit || reading > settings.highLimit);
  const draw = modules.reduce((sum, mod) => sum + (mod?.draw || 0), 0);
  const currentTask = TASKS[taskIndex] || null;
  const displayValue = fmt(reading, settings.unit);

  function record(type, text) {
    setHistory(prev => [{ at: new Date().toLocaleTimeString(), type, text }, ...prev].slice(0, 100));
  }
  function change(key, value) {
    setSettings(prev => ({ ...prev, [key]: value }));
    record('Configuration', `${key}: ${String(value)}`);
    setMessage('Setting saved to this training session.');
  }
  function openEdit(key, label, value, type = 'text') {
    setEdit({ key, label, type });
    setDraft(String(value));
  }
  function saveEdit() {
    if (!edit) return;
    let value = draft.trim();
    if (edit.type === 'number') {
      value = Number(value);
      if (!Number.isFinite(value)) { setMessage('Enter a valid number.'); return; }
      if (edit.key === 'lowLimit' || edit.key === 'highLimit') value = clamp(value, -0.1, 0.1);
      if (edit.key === 'interval' || edit.key === 'delay') value = clamp(Math.round(value), 1, 3600);
      if (edit.key === 'brightness') value = clamp(Math.round(value), 10, 100);
    }
    if (edit.key === 'job' && !String(value).length) { setMessage('Job number cannot be empty.'); return; }
    change(edit.key, value);
    setEdit(null);
  }
  function changePressure(delta) {
    const next = clamp(Number((physicalPressure + delta).toFixed(4)), -0.1, 0.1);
    setPhysicalPressure(next);
    setMessage(next < 0 ? 'Extracting air: Room A is negative relative to the corridor.' : next > 0 ? 'Supplying air: Room A is positive relative to the corridor.' : 'Room A and corridor are at equal pressure.');
    record('Test bench', `Room A differential set to ${fmt(next, 'inWC')}`);
  }
  function calibrate() {
    if (roomPort !== 'open' || refPort !== 'open') {
      setMessage('Zero calibration requires both tubing ports vented to the same atmosphere. Disconnect ROOM and REF first.');
      return;
    }
    setOffset(0);
    record('Calibration', 'Zero calibration performed with both ports vented');
    setMessage('Zero calibration successful. The simulator offset is now zero.');
    setScreen('home');
  }
  function connectPort(index, moduleId) {
    const mod = MODULES.find(item => item.id === moduleId) || null;
    setModules(prev => prev.map((item, i) => i === index ? mod : item));
    record('Expansion', mod ? `Ethernet ${index + 1}: ${mod.label}` : `Ethernet ${index + 1}: disconnected`);
  }
  const isTaskDone = useMemo(() => ({
    job: settings.job.trim().toUpperCase() === 'TRAIN-204',
    negative: tubingValid && differential <= -0.020,
    zero: offset === 0 && roomPort === 'open' && refPort === 'open',
    module: modules.some(mod => mod?.id === 'temp'),
    alarm: Math.abs(settings.lowLimit - (-0.030)) < 0.00001,
  }), [settings.job, settings.lowLimit, tubingValid, differential, offset, roomPort, refPort, modules]);

  function checkTask() {
    if (!currentTask) return;
    if (!isTaskDone[currentTask.id]) {
      setMessage('Not quite complete. Review the equipment and try again, or open the hint.');
      return;
    }
    setComplete(prev => [...new Set([...prev, currentTask.id])]);
    setMessage(`Completed: ${currentTask.title}`);
    setHint(false);
    if (taskIndex < TASKS.length - 1) setTaskIndex(taskIndex + 1);
  }
  function nav(destination) { setEdit(null); setScreen(destination); }
  const action = (label, callback, extra = '') => <button type="button" className={`academy-touch ${extra}`} onClick={callback}>{label}<span aria-hidden="true">›</span></button>;
  const field = (label, key, type = 'text', suffix = '') =>
    action(<><span>{label}</span><b>{String(settings[key])}{suffix}</b></>, () => openEdit(key, label, settings[key], type), hint && currentTask?.target === (key === 'job' ? 'job-number' : key === 'lowLimit' ? 'low-limit' : '') ? 'academy-focus' : '');

  function renderScreen() {
    if (settings.mode === 'OFF') return <div className="academy-off"><strong>MONITOR OFF</strong><button type="button" onClick={() => change('mode', 'ON')}>Power on</button></div>;
    if (edit) return <div className="academy-menu-content">
      <h3>{edit.label}</h3>
      <p>Enter a value using the simulator keypad.</p>
      <input aria-label={edit.label} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') saveEdit(); }} autoFocus />
      <div className="academy-keypad">{['1','2','3','4','5','6','7','8','9','−','0','.','⌫'].map(k => <button type="button" key={k} onClick={() => setDraft(v => k === '⌫' ? v.slice(0,-1) : v + (k === '−' ? '-' : k))}>{k}</button>)}</div>
      <div className="academy-screen-actions"><button type="button" onClick={() => setEdit(null)}>Cancel</button><button type="button" onClick={saveEdit}>Save</button></div>
    </div>;
    if (screen === 'home') return <div className="academy-home-screen">
      <div className="academy-pressure-label">DIFFERENTIAL PRESSURE</div>
      <div className={`academy-reading ${alarming ? 'alarm' : ''}`}>{displayValue.split(' ')[0]}<small>{settings.unit}</small></div>
      <div className={`academy-state ${alarming ? 'alarm' : ''}`}>{alarming ? '⚠ PRESSURE ALARM' : differential < -0.0005 ? 'NEGATIVE PRESSURE' : differential > 0.0005 ? 'POSITIVE PRESSURE' : 'NEUTRAL PRESSURE'}</div>
      <div className="academy-screen-stat"><span>JOB: {settings.job}</span><span>{settings.mode} MODE</span></div>
      <div className="academy-screen-actions">{action('MENU', () => nav('menu'))}{alarming && settings.soundEnabled && !silenced ? action('SILENCE', () => setSilenced(true)) : null}</div>
    </div>;
    const title = { menu:'MAIN MENU',job:'JOB NUMBER',pressure:'PRESSURE SETTINGS',alarms:'ALARM SETTINGS',system:'SYSTEM SETUP',history:'HISTORY ARCHIVE',network:'NETWORK / WI-FI',calibration:'ZERO CALIBRATION',clock:'DATE & TIME' }[screen] || screen.toUpperCase();
    return <div className="academy-menu-content">
      <div className="academy-screen-title">{title}</div>
      {screen === 'menu' && MENU.map(item => <div key={item.id}>{action(item.label, () => nav(item.id),hint && currentTask?.id==='job' && item.id==='job'?'academy-focus':'')}</div>)}
      {screen === 'job' && field('Job number', 'job')}
      {screen === 'pressure' && <>{field('Low display range', 'lowLimit', 'number', ' inWC')}{action(<>Pressure scale <b>{settings.unit}</b></>, () => change('unit', settings.unit==='inWC'?'Pa':'inWC'))}{field('Logging interval', 'interval', 'number', ' s')}{action('View live reading', () => nav('home'))}</>}
      {screen === 'alarms' && <>
        {action(<>Alarm enabled <b>{settings.alarmEnabled?'ON':'OFF'}</b></>, () => change('alarmEnabled', !settings.alarmEnabled))}
        {field('Low limit', 'lowLimit', 'number', ' inWC')}
        {field('High limit', 'highLimit', 'number', ' inWC')}
        {field('Alarm delay', 'delay', 'number', ' s')}
        {action(<>Audible alarm <b>{settings.soundEnabled?'ON':'OFF'}</b></>, () => change('soundEnabled', !settings.soundEnabled))}
        {action('Reset / acknowledge', () => {setSilenced(false); record('Alarm','Alarm acknowledged'); setMessage('Alarm acknowledged. An active threshold violation will continue to show.');})}
      </>}
      {screen === 'system' && <>
        {action('Zero Calibration', () => nav('calibration'),hint && currentTask?.id==='zero'?'academy-focus':'')}
        {action('Date / Time', () => nav('clock'))}
        {action(<>Power mode <b>{settings.mode}</b></>, () => change('mode', settings.mode==='ON'?'BATTERY':settings.mode==='BATTERY'?'OFF':'ON'))}
        {field('Brightness', 'brightness','number','%')}
        {action('Randomize sensor offset', () => {setOffset(randomOffset());setMessage('A new unknown sensor offset has been introduced. Perform zero calibration.');})}
      </>}
      {screen === 'calibration' && <div className="academy-calibrate">
        <p>To zero the simulator, disconnect both ROOM and REF tubing so each port senses the same atmosphere.</p>
        <p>Current raw offset: <b>{fmt(offset, 'inWC')}</b></p>
        <div className={`academy-cal-status ${roomPort==='open'&&refPort==='open'?'ready':''}`}>{roomPort==='open'&&refPort==='open'?'BOTH PORTS VENTED — READY':'PORTS MUST BE EQUALIZED'}</div>
        <button className={`academy-bigbutton ${hint&&currentTask?.id==='zero'?'academy-focus':''}`} onClick={calibrate}>ZERO CALIBRATION</button>
      </div>}
      {screen === 'clock' && <>{field('Date', 'date')}{field('Time', 'time')}</>}
      {screen === 'network' && <>{action(<>Wi-Fi <b>{settings.wifi?'Enabled':'Disabled'}</b></>, () => change('wifi', !settings.wifi))}<p>Network connectivity is simulated. No real credentials or cloud data are transmitted.</p></>}
      {screen === 'history' && <div className="academy-history">{history.map((item,i)=><div key={i}><small>{item.at} · {item.type}</small><span>{item.text}</span></div>)}{action('Clear training history', () => {setHistory([]);setMessage('Training history cleared.');})}</div>}
      <div className="academy-screen-actions">{action('BACK', () => nav(screen==='menu'?'home':screen==='calibration'||screen==='clock'?'system':'menu'))}{action('HOME', () => nav('home'))}</div>
    </div>;
  }
  return <AppShell user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
    <main className="page-wrap academy-page">
      <header className="academy-header"><div><p className="eyebrow">MONSUITE ACADEMY / INTERACTIVE LAB</p><h1>PPM4 Simulator</h1><p>Operate the virtual monitor, connect pressure tubing, explore menus, and test alarm behavior. Everything is simulated; nothing controls physical hardware.</p></div><span className="academy-version">TRAINING SIMULATION · V1</span></header>
      <div className="academy-layout">
        <section className="academy-stage" aria-label="Interactive monitor">
          <div className="academy-monitor">
            <div className="academy-case-top"><span>ABATEMENT TECHNOLOGIES</span><span>PORTABLE PRESSURE MONITOR 4</span></div>
            <div className="academy-bezel"><div className="academy-screen">
              <div className="academy-screenbar"><span>PPM4 · SIMULATOR</span><span>{clock.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})} · {settings.mode}</span></div>
              {renderScreen()}
            </div></div>
            <div className="academy-hardware">
              <div className="academy-tubing-group">
                <div className={`academy-port ${roomPort==='room'?'connected':''}`}><span>ROOM</span><i/><select aria-label="Room tubing destination" value={roomPort} onChange={e => setRoomPort(e.target.value)}><option value="room">Room A</option><option value="corridor">Corridor</option><option value="open">Open air</option></select></div>
                <div className={`academy-port ${refPort==='corridor'?'connected':''}`}><span>REF</span><i/><select aria-label="Reference tubing destination" value={refPort} onChange={e => setRefPort(e.target.value)}><option value="corridor">Corridor</option><option value="room">Room A</option><option value="open">Open air</option></select></div>
              </div>
              <div className="academy-ethernet" id="academy-ethernet">
                {modules.map((mod,i)=><div className="academy-ethernet-port" key={i}><span>RJ45 / EXP {i+1}</span><div className="academy-rj45" aria-hidden="true">▥</div><select aria-label={`Expansion port ${i+1}`} value={mod?.id||''} onChange={e=>connectPort(i,e.target.value)}><option value="">No module</option>{MODULES.map(m=><option value={m.id} key={m.id}>{m.label}</option>)}</select></div>)}
              </div>
            </div>
          </div>
          <p className="academy-message" role="status">{message}</p>
        </section>
        <aside className="academy-side">
          <div className="academy-panel"><div className="academy-panel-title"><h2>Pressure test bench</h2><span>ROOM A ↔ CORRIDOR</span></div>
            <div className="academy-room"><div className="academy-room-box"><strong>Room A</strong><span>Air extraction</span><div className="academy-airflow">⇢ ⇢ ⇢</div></div><div className="academy-extractor"><span>FILTER</span><b>↗</b><small>Exhausted / cleaned air</small></div></div>
            <p>Air is drawn from Room A and passed through a filtered air scrubber. ROOM measures the containment area; REF measures the comparison area (usually the corridor).</p>
            <div className="academy-physical-reading"><span>Actual room differential</span><strong>{fmt(physicalPressure, 'inWC')}</strong></div>
            <div className="academy-pressure-controls"><button id="pressure-down" className={hint&&currentTask?.id==='negative'?'academy-focus':''} onClick={()=>changePressure(-0.005)}>− Down <small>More negative</small></button><button onClick={()=>setPhysicalPressure(0)}>Equalize room</button><button onClick={()=>changePressure(0.005)}>+ Up <small>More positive</small></button></div>
            <div className="academy-status-grid"><div><span>ROOM line</span><b>{roomPort==='room'?'Room A':roomPort==='corridor'?'Corridor':'Open air'}</b></div><div><span>REF line</span><b>{refPort==='room'?'Room A':refPort==='corridor'?'Corridor':'Open air'}</b></div><div><span>Measured</span><b>{displayValue}</b></div><div><span>Alarm</span><b className={alarming?'academy-alarm-word':''}>{alarming?'ACTIVE':'Normal'}</b></div></div>
            <p className="academy-footnote">Sensor offset is randomized at startup. The displayed value may differ from the physical differential until zeroed.</p>
          </div>
          <div className="academy-panel"><div className="academy-panel-title"><h2>Expansion ports</h2><span>2 RJ45 ports</span></div><p>Select a sensor beneath either port on the monitor. This is a connection demonstration, not a live hardware interface.</p><div className="academy-status-grid"><div><span>Connected modules</span><b>{modules.filter(Boolean).length}</b></div><div><span>Simulated bus draw</span><b>{draw} / 200mA</b></div></div>{(draw>200||modules.some(m=>m?.draw>90))&&<p className="academy-module-warning">Power advisory: review external-power requirements for higher-draw modules. This lab does not simulate wiring power sources.</p>}</div>
          <div className="academy-panel"><div className="academy-panel-title"><h2>Guided practice</h2><span>{complete.length}/{TASKS.length}</span></div>
            <p>Explore freely, or start a task. Use Hint to reveal the relevant control.</p>
            <select className="academy-task-select" aria-label="Choose training task" value={taskIndex} onChange={e=>{setTaskIndex(Number(e.target.value));setHint(false);}}><option value={-1}>Free exploration</option>{TASKS.map((t,i)=><option key={t.id} value={i}>{complete.includes(t.id)?'✓ ':''}{i+1}. {t.title}</option>)}</select>
            {currentTask&&<div className="academy-task"><h3>{currentTask.title}</h3><p>{currentTask.detail}</p>{hint&&<p className="academy-hint">{currentTask.hint}</p>}<div className="academy-task-buttons"><button onClick={()=>setHint(v=>!v)}>{hint?'Hide hint':'Hint / highlight'}</button><button onClick={checkTask}>Check task</button></div></div>}
            <div className="academy-task-buttons"><button onClick={()=>{setTaskIndex(0);setHint(false);}}>Start lesson</button><button onClick={()=>{setPhysicalPressure(-0.012);setOffset(randomOffset());setRoomPort('room');setRefPort('corridor');setSettings(initialSettings);setModules([null,null]);setComplete([]);setTaskIndex(-1);setHint(false);setEdit(null);setScreen('home');setMessage('Simulator reset.');}}>Reset simulation</button></div>
          </div>
        </aside>
      </div>
      <p className="academy-disclaimer">Prototype interface: training behavior models differential pressure, threshold alarms, configuration, and zeroing. Menu labels and sequences have not been fully matched against PPM4 firmware and must not be used as service instructions.</p>
    </main>
  </AppShell>;
}
