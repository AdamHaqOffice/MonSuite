export const APP_VERSION = '48.5.0';
export const APP_BUILD_NAME = 'PPM4 Firmware 2.4 Behavior & Sensor Rules';
export const APP_BUILD_DATE = '2026-12-11';

export const appReleaseNotes = [
  'Refined the PPM4 Academy simulator against firmware 2.4: built-in R1S1 pressure, external Room 2 pressure, independent sensor alarm thresholds, average-based zero calibration, and Wi-Fi Success/Failed results.',
  'Added documented Academy behavior audit and repeatable browser regression checks; settings stay in browser storage without passwords.',
  'Replaced the Academy simulator with the PPM4 manual-based 800×480 touchscreen and complete documented menu hierarchy, room configuration, alarms, calibration and practice tasks.',
  'Applied official Abatement navy, red, dark grey and light grey styling while retaining the actual PPM4 firmware display colours.',
  'Introduced MonSuite Academy with an interactive PPM4 touch-screen training simulator, room/reference tubing, pressure controls, sensor connections, calibration exercises, alarm settings, and guided tasks.',
  'Academy simulator is a training prototype; exact firmware menu parity remains subject to device-manual validation.',
  'Moved Airflow Planner into the independent Abatement-Airflow-Planner GitHub repository for separate updates and deployment.',
  'Removed the embedded Airflow Planner workspace, navigation card, and old local routes until the standalone Netlify URL is ready.',
  'Expanded product overviews to emphasize practical technical and application advantages.',
  'Simplified product profiles by removing the introductory banner, SKU tags, and the customer-commitment checklist.',
  'Updated the cellular module image to the actual module-board reference.',
  'Removed the Announcements page from navigation and application routing.',
  'Renamed Abatement Link references to Abatement Connect throughout MonSuite.',
  'Fixed empty equipment-inspector text contrast in the Airflow Planner.',
  'added apples to the orchard',
  'Revamped Products into searchable internal knowledge profiles with Overview, Capabilities, Common Questions, Limitations, and Resources tabs.',
  'Expanded Documents with language filtering and improved Google Drive, Google Docs, Sheets, Slides, and direct download links.',
  'Added browsable Air Scrubber product cards with technical specifications and image placeholders.',
  'Renamed Downloads to Documents and News to Announcements without breaking existing routes.',
  'Removed the duplicated desktop Setup navigation link; Airflow Planner remains the single entry point.',
  'Corrected CSV export and model-specific BACnet support in the Technical Comparison.',
  'Labeled AbateBot clearly as a prototype chatbot, not full AI.',
  'Improved dark-mode surfaces, card contrast, text, inputs, tables, and technical panels.',
  'Consolidated Airflow Planner and Setup Builder into one desktop-first drawing workspace.',
  'Added four-step Quick Setup for project details, operating targets, and room layout.',
  'Added named saved layouts, JSON export, and on-demand scrubber sizing reports.',
  'Restyled firmware releases with engineering-oriented status and revision metadata.',
  'Replaced the sales guide with a technical competitor capability matrix and verification gaps.'
];
