# PPM4 Owner’s Manual — Behavior Audit

**Basis:** User-provided *Portable Differential Pressure Monitor PPM4 Owner’s Manual*, September 2024, especially Section 3 (setup), Section 4 (screens), Section 5 (39-row menu tree), Section 8 (sensors), and Section 10 (specifications), plus the user's December 17 device photographs and alarm-colour interpretation.

| Manual area | Simulator coverage | Engineering qualification |
|---|---|---|
| Main screen and five menu sections | Full navigation; matching 800×480 layout proportions | Screens are approximated from photographs, not firmware assets |
| Room 1 / Room 2 | Independent visibility, names, occupancy, sensor slots | Room 2 is only shown when configured |
| Room status | Occupied/unoccupied, blue status for unoccupied | Blue means alarms inactive |
| Calibrate | Zero-pressure condition, confirmation, success/failure | Device uses pressure stabilization; simulation is immediate |
| Sensor Enable | Pressure, temperature, humidity, particle, ACH, slots 1/2 | Requires physical virtual module and correct DIP assignment for live readout |
| Sensor Alarm Status | Separate flags per type/slot | Nonpressure alarm thresholds need engineering detail |
| Alarm triggers | Two low/high pressure points per room sensor, −9.960 to +9.960 Pa | Simulated pressure boundary behavior; exact firmware handling for polarity vs limits not proven |
| Preferences → Alarms | Silence period, audible setting, delay, triggers | Visual alarm and acknowledgement simulated; no hardware sound |
| Pressure Units | Pa / inWC with conversion | Display rounding approximate to photographed presentation |
| Recording Intervals | Local and cloud interval configurations, local CSV | Cloud transmission not real |
| Altitude | 0–9000 ft in 1000-ft steps | Setting saved; not a physics-accurate altitude correction algorithm |
| Display Scale | Min/max validated; changes gauge | Device scale style approximate |
| BACnet | Enable, baud rate, MAC, object instance, max masters | Config only; no real protocol |
| Wi-Fi | Enabled/disabled, 3 mock SSIDs, password, hidden SSID, success/fail | No real Wi-Fi scanning or encryption |
| Wi-Fi Info | Simulated SSID, IP and MAC, status X clears on success | Demo IP/MAC only |
| Cellular | Enable + optional module demonstration | No external modem/authentication |
| Cloud Setup | Simulated login result conditional on simulated connection | No real credentials transmitted; secrets never saved |
| Data Log | In-browser event log, USB-required archive CSV, delete event | No real device flash memory or USB detection |
| Administration → Sound | Touch beep enable/disable flag | No synthesized beep sound |
| Administration → Display | Timeout, autolock, brightness, pressure font size, languages | Language selection not translated; exact timeout/lock UX may vary |
| Knock sensor | Enable/disable and lab wake-up test | Not physical vibration sensing |
| Battery Mode | Simulated sleep, wake, charger override | No real battery discharge curve |
| Date & Time | Adjustable 24h clock and date, displayed in footer | Uses local browser time offset |
| Password | Enable, double-entry, protected menu, disable | Session-only training password, not account security |
| System | Firmware/language update screens, read-only information | Does not flash firmware or show real voltages |
| Hardware connections | ROOM/REF, EXP1/2, USB, BMS, ON/OFF, charger | Hardware drawn/styled, not electronically coupled |
| Additional peripheral sensors | Virtual modules, DIP1/DIP4 wiring, visible channels | Daisy-chain and multi-module electrical edge cases are not hardware-verified |
| Specifications | ±0.10 inWC, ±25 Pa range, 800×480 screen, threshold range | Accuracy/certification are not simulated |
| Web Connect / AT-CONNECT | Explains device connectivity concept | Remote portal, email/SMS and app not reproduced in simulator |
| Maintenance and warranty | Not interactive training tasks | No in-app repair or calibration certification claim |

**Menu tree check:** All 39 Section 5 table rows have reachable destinations in browser navigation tests. A few branches are intentionally simulated because the manual describes how to reach them but does not include complete screen-by-screen firmware controls.

## Firmware 2.4 user-confirmed clarifications (Dec 17, 2026)

- Room 1 Sensor 1 is the non-disableable, built-in pressure sensor. Room 2 pressure requires an externally connected and correctly addressed pressure module.
- High and low pressure alarm thresholds are both active for each configured pressure sensor. Positive/negative containment goal is not used to bypass one boundary.
- Zero calibration is simulated as 16 samples and subtraction of their average; very small residual noise remains and fluctuates near zero.
- Individual high/low non-pressure alarm thresholds are configurable separately by room, slot and measurement type; exact defaults and firmware-specific editing UI remain unverified.
- Wi-Fi result screens use a green check / Success or red X / Failed, with the status icon reflecting connection.
- System Information uses reference device firmware version 2.4. No live device firmware is involved.

**Regression checks:** 39/39 manual tree branches; 55/55 previous interaction checks updated for mean-zero calibration; 17 new targeted assertions for built-in pressure, external Room 2, mean zero, temperature alarm, occupied state, Wi-Fi outcomes and firmware version; browser persistence test passes.