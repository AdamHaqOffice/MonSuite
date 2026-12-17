# MonSuite Academy — PPM4 firmware 2.4 reference revision

**Status: Merged into MonSuite source as firmware 2.4 Academy reference.**

The source is a drop-in replacement for the Academy simulator in MonSuite v48.4.0. The firmware 2.4 revision includes no database integration.

## Repository integration

The simulator is at `public/academy/ppm4-simulator.html` in this repository. `src/pages/AcademyPage.jsx` is included unchanged for context; no React framework changes are needed. The existing `/academy` page embeds this HTML inside an iframe. Deployment follows MonSuite's normal GitHub/Netlify workflow.


## Updates confirmed by the device owner (December 17, 2026)

- **Firmware:** System Information identifies **2.4 (reference unit; simulator)**. This is not a claim that real firmware runs in the browser.
- **Internal pressure:** Room 1, Sensor 1 pressure is fixed on and provided by the instrument itself. Its Sensor Enable checkbox is checked and locked. External pressure modules are required for Room 2 or any second pressure channel.
- **Pressure alarms:** Both low and high pressure boundaries are evaluated independently for Sensor 1 and Sensor 2. The simulation does not ignore one limit just because a containment goal is negative or positive. The manual's factory default remains 0.000 Pa; it can produce out-of-range warnings until thresholds or room conditions are adjusted.
- **Zero calibration:** A set of **16 virtual samples** is averaged and subtracted as the zero reference. The display may fluctuate around zero at approximately 0.0001 inWC (depending on rounding). An external pressure module must be connected for Room 2 calibration, with its tubing marked vented. This is simulated zero adjustment, not certified calibration.
- **Other sensor alarms:** Temperature, humidity, particle count and ACH/velocity sensors each have independent low/high limits for Room 1/2 and Sensor 1/2. They use the same yellow-delay-red alarm lifecycle when enabled and physically present. The limit editor appears under **Room Settings → Sensor Settings → Alarm Triggers → Other Sensor Limits**, and measurements can be changed using the sensor signal test bench. Since the provided manual/photos do not show all these editor screens or exact default thresholds, the non-pressure editor is a **training UI extension**, not asserted firmware-exact. Limits start unset to avoid inventing factory values.
- **Wi-Fi:** A successful demo connection shows a green check and **Success** and clears the Wi-Fi X; a failed attempt shows a red X and **Failed**. Credentials are discarded and no networking happens.
- **Persistence:** Browser `localStorage` only, now at key `ppm4-academy-settings-v3`, with migration from the prior v2 key. Wi-Fi, cloud and menu passwords are never stored.

## Major behavioral corrections from the December 17 functional revision

1. **Main display & two rooms:** A single configured room now fills the whole 800×480 instrument screen. Room 2 only appears after an enable selection. The room title itself is clickable to edit its name.
2. **Sensor relationships:** Sensor 1/2 checkboxes govern visible R1/R2 T/H/C/V fields. Sensor readouts show dashes unless the external module is plugged into an EXP port and DIP 1 and DIP 4 agree with the configured sensor slot and room. The built-in pressure channel is available as Room 1 Sensor 1. Room 2 can show a pressure channel from a corresponding expansion pressure module.
3. **Sensor alarm status:** All five sensor types have separate enable/check settings for slots 1 and 2. Pressure alarms only evaluate when their respective pressure channel and its alarm are enabled; non-pressure alarm bounds are not fully documented and are not invented.
4. **Pressure alarms:** Colors follow blue=unoccupied, green=within relevant trigger limits, yellow=out-of-range during configured delay, red=alarm after the delay. The screen stays red when the alarm is acknowledged, until the pressure returns within limits. Timing and silence acknowledgement are simulated. The alarm triggers are staged until SUBMIT, validated in the documented ±9.960 Pa range. When both configured thresholds are factory-default zero, the polarity-based limit determines the alarm condition.
5. **Calibration:** Must vent ROOM and REF to the same atmosphere. Calibrating a selected room zeroes that room’s sensor offset, not both rooms. Unknown offsets are randomized in training mode.
6. **Display & preferences:** Corrected an unreachable Display Scale form, validated min/max, updated gauge scale, working date/time offset, brightness and font-size rendering, validated 1000-ft altitude steps, configurable recording intervals, and battery-mode inactivity timeout.
7. **Power & hardware:** ON/OFF requires an approximately 3-second hold. LED status, charger icon, battery sleep/wake and knock-sensor wake are simulated. USB archive download requires inserting the virtual USB drive; deleting history retains an archive-erased event. Saved pressure events use inWC.
8. **Communications:** Three demonstration Wi-Fi networks with success/failure, hidden SSID, IP/Wi-Fi Info and top-bar X indicator. Cloud login checks a simulated Wi-Fi or cellular connection. BACnet/cellular values are stored for the lesson but no real data is transmitted.
9. **Administration:** Menu password enable/confirm/entry flow and auto-lock simulation, without putting passwords into browser storage. Other configuration flows show success/failure results. Input validation occurs before applying grouped changes.
10. **Persistence:** All safe state is browser-only `localStorage`, including pressure changes, DIP assignments, sensor settings, Wi-Fi status and course progress. Wi-Fi, cloud and menu passwords are excluded. No database or network service is required.
11. **Responsiveness:** Timer updates no longer rebuild the entire device screen every second; menus and input fields stay stable during interaction.

## How to run locally

From the `public` directory, run `python -m http.server 8000`, then open `http://localhost:8000/academy/ppm4-simulator.html`. The simulator can also run as an HTML file in browsers that permit local storage on file URLs.

## Verification

The test suite was executed with Chromium in this workspace:

- Menu-path coverage: **39/39** branches in the manual’s Section 5 menu table.
- Interaction smoke tests: **55/55** checks passed (rooms, sensors, DIP routing, alarm colors, threshold editing, scale, calibration, Wi-Fi, battery behavior).
- Browser storage: safe values restored after a simulated reload; secrets not serialized.
- JavaScript syntax and browser console: no JavaScript runtime exceptions in the test scenarios.

For repeatable tests, install Python `playwright`, `python-docx`, and Chromium (`python -m playwright install chromium`). From the package directory:

```
python tests/ppm4_interactions.py
python tests/ppm4_storage.py
python tests/ppm4_manual_tree.py '/path/to/PPM4 Manual.docx'
```

## Important fidelity limits

This is a simulator and not the instrument firmware. The manual gives the menu hierarchy and selected example screens, but not the precise behavior of every nested control. In particular, **non-pressure alarm trigger semantics**, precise Wi-Fi/BACnet/cellular/cloud error codes and timing, firmware/language update mechanics, screen languages/translations, external notification delivery, real USB hardware validation, and real pressure-sensor accuracy require a real device or engineering firmware reference. External communications and firmware update screens are deliberately safe simulations or explanatory placeholders. The device’s 85 dB alarm speaker and user touch beep are not emulated as sound. "Full menu coverage" means all documented menu paths are accessible, **not** that every peripheral/service feature has verified firmware-equivalent behavior.

The simulation’s manual-based screen imagery remains an approximation of the real 800×480 interface, not a pixel-exact extraction of firmware assets.