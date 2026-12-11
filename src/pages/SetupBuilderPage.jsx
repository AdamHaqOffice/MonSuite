import { useMemo, useRef, useState } from 'react';
import '../technicalRefresh.css';
import AppShell from '../components/AppShell.jsx';
import {
  accessoryItems,
  findInventoryItem,
  GRID_SIZE,
  inventoryItems,
  MONITOR_EXPANSION_BUS_CAPACITY_MA,
  POWER_RECOMMENDATION_THRESHOLD_MA,
  PROBE_MAX_LENGTH_FT,
} from '../data/setupInventory.js';
import { scrubberProducts } from '../data/scrubberSelectorData.js';

const DEFAULT_SCALE_LABEL = '1 grid square = 1 ft';
const DEFAULT_CANVAS_SIZE = { width: 1120, height: 720 };
const PROBE_MAX_DISTANCE_PX = PROBE_MAX_LENGTH_FT * GRID_SIZE;
const DEFAULT_DUCT_FORM = {
  shape: 'round',
  diameterIn: 10,
  widthIn: 12,
  heightIn: 12,
  lengthFt: 8,
};

const DEFAULT_PROJECT_FORM = {
  projectName: '',
  customer: '',
  roomName: '',
  ceilingHeightFt: 10,
  targetAch: 6,
  pressureTarget: '-0.02 inWC',
  projectType: 'Healthcare construction',
  hazard: 'Construction dust',
  exhaust: 'Outside containment',
  notes: '',
};

const scrubberInventoryItems = scrubberProducts
  .filter((product) => product.isRealProduct)
  .map((product) => ({
    sku: product.shortName,
    name: product.displayName,
    shortName: product.shortName,
    category: 'Airflow',
    dimensions: { widthIn: 30, heightIn: 28, depthIn: 24 },
    mount: ['floor', 'portable'],
    ethernetPorts: 0,
    ductPorts: product.ducting?.intakeDuctable && product.ducting?.exhaustDuctable ? 2 : 1,
    tubingPorts: [],
    pressureCapable: false,
    powerSource: false,
    powerDrawMa: 0,
    airScrubber: true,
    airflowCfm: product.airflow?.appDefaultCfm || product.airflow?.maxRatedCfm || 0,
    electricalAmps: product.electrical?.normalOperatingAmpsMax || 0,
    description: `${product.shortName} · ${product.airflow?.appDefaultCfm || product.airflow?.maxRatedCfm || 0} CFM · ${product.ducting?.inletSize || 'intake'} / ${product.ducting?.outletSize || 'exhaust'}.`,
  }));

const plannerInventoryItems = [
  ...inventoryItems.filter((item) => item.sku !== 'AIR-SCRUBBER'),
  ...scrubberInventoryItems,
];

function findPlannerInventoryItem(sku) {
  return plannerInventoryItems.find((item) => item.sku === sku) || findInventoryItem(sku);
}

function getCanvasItemSize(catalogItem) {
  if (!catalogItem) return { width: 72, height: 72 };

  if (catalogItem.sku === 'PPM4') return { width: 132, height: 104 };
  if (catalogItem.sku === 'AT-RPM-RTS') return { width: 126, height: 82 };
  if (catalogItem.sku === 'PMA-PB') return { width: 92, height: 64 };
  if (catalogItem.airScrubber) return { width: 128, height: 86 };
  if (catalogItem.sku === 'PPM4CHRGR') return { width: 50, height: 58 };
  if (catalogItem.category === 'Sensor' || catalogItem.category === 'Communication') return { width: 58, height: 116 };
  return { width: 72, height: 72 };
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function snap(value) {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getCanvasSize(element) {
  if (!element) return DEFAULT_CANVAS_SIZE;
  const rect = element.getBoundingClientRect();
  return {
    width: Math.max(1, rect.width),
    height: Math.max(1, rect.height),
  };
}

function getPointerPosition(event, element) {
  const rect = element.getBoundingClientRect();
  return {
    x: clamp(event.clientX - rect.left, 0, rect.width),
    y: clamp(event.clientY - rect.top, 0, rect.height),
  };
}

function getProbeCatalog(item) {
  return {
    sku: 'ACH-PROBE',
    name: 'ACH Probe',
    shortName: item.label || 'Probe',
    category: 'Probe',
    dimensions: { widthIn: 1.25, heightIn: 1.25, depthIn: 0.75 },
    mount: ['remote'],
    ethernetPorts: 0,
    tubingPorts: [],
    pressureCapable: false,
    powerSource: false,
    powerAccessory: false,
    powerDrawMa: 0,
    description: `Remote ACH probe. Keep within ${PROBE_MAX_LENGTH_FT} ft of its ACH sensor.`,
    probe: true,
  };
}

function getDuctSizeFromForm(form) {
  const lengthFt = Math.max(1, Number(form.lengthFt) || DEFAULT_DUCT_FORM.lengthFt);
  const roundDiameter = Math.max(4, Number(form.diameterIn) || DEFAULT_DUCT_FORM.diameterIn);
  const squareWidth = Math.max(4, Number(form.widthIn) || DEFAULT_DUCT_FORM.widthIn);
  const squareHeight = Math.max(4, Number(form.heightIn) || DEFAULT_DUCT_FORM.heightIn);
  const ductThicknessIn = form.shape === 'round' ? roundDiameter : Math.max(squareWidth, squareHeight);

  return {
    width: Math.max(96, Math.round(lengthFt * GRID_SIZE)),
    height: Math.max(34, Math.round((ductThicknessIn / 12) * GRID_SIZE)),
  };
}

function getDuctMeasurementLabel(item) {
  if (!item?.isDuct) return '';
  const length = `${item.lengthFt || DEFAULT_DUCT_FORM.lengthFt}ft`;
  if (item.ductShape === 'round') {
    return `Round Ø${item.diameterIn || DEFAULT_DUCT_FORM.diameterIn}" × ${length}`;
  }
  return `Square ${item.widthIn || DEFAULT_DUCT_FORM.widthIn}"×${item.heightIn || DEFAULT_DUCT_FORM.heightIn}" × ${length}`;
}

function getDuctCatalog(item) {
  return {
    sku: item.sku || `DUCT-${String(item.ductShape || 'round').toUpperCase()}`,
    name: `${item.ductShape === 'square' ? 'Square' : 'Round'} Ducting`,
    shortName: item.ductShape === 'square' ? 'Square Duct' : 'Round Duct',
    category: 'Ducting',
    dimensions: {
      widthIn: item.ductShape === 'round' ? (item.diameterIn || DEFAULT_DUCT_FORM.diameterIn) : (item.widthIn || DEFAULT_DUCT_FORM.widthIn),
      heightIn: item.ductShape === 'round' ? (item.diameterIn || DEFAULT_DUCT_FORM.diameterIn) : (item.heightIn || DEFAULT_DUCT_FORM.heightIn),
      depthIn: Math.round((Number(item.lengthFt) || DEFAULT_DUCT_FORM.lengthFt) * 12),
    },
    mount: ['duct run', 'temporary'],
    ethernetPorts: 0,
    ductPorts: 2,
    tubingPorts: [],
    pressureCapable: false,
    powerSource: false,
    powerDrawMa: 0,
    ductCapable: true,
    label: getDuctMeasurementLabel(item),
    description: `${getDuctMeasurementLabel(item)}. Placeholder ducting for airflow layouts. Connect ducting to air scrubbers and room/exhaust points.`,
  };
}

function getCatalogForPlacedItem(item) {
  if (!item) return null;
  if (item.catalog) return item.catalog;
  if (item.isProbe) return getProbeCatalog(item);
  if (item.isDuct) return getDuctCatalog(item);
  return findPlannerInventoryItem(item.sku);
}

function getPlacedItemCenter(placedItem) {
  return {
    x: placedItem.x + placedItem.width / 2,
    y: placedItem.y + placedItem.height / 2,
  };
}

function getPlacedItemEdgeAnchor(placedItem, targetPoint) {
  const center = getPlacedItemCenter(placedItem);
  if (!targetPoint) return center;

  const dx = targetPoint.x - center.x;
  const dy = targetPoint.y - center.y;
  const halfWidth = placedItem.width / 2;
  const halfHeight = placedItem.height / 2;

  if (dx === 0 && dy === 0) return center;

  const widthRatio = halfWidth ? Math.abs(dx) / halfWidth : 0;
  const heightRatio = halfHeight ? Math.abs(dy) / halfHeight : 0;

  if (widthRatio > heightRatio) {
    const sign = dx >= 0 ? 1 : -1;
    return {
      x: center.x + sign * halfWidth,
      y: center.y + dy * ((halfWidth || 1) / Math.abs(dx || 1)),
    };
  }

  const sign = dy >= 0 ? 1 : -1;
  return {
    x: center.x + dx * ((halfHeight || 1) / Math.abs(dy || 1)),
    y: center.y + sign * halfHeight,
  };
}

function getPointCenter(point, placedItems) {
  if (point.itemId) {
    const item = placedItems.find((placed) => placed.id === point.itemId);
    if (item) return getPlacedItemCenter(item);
  }

  return { x: point.x, y: point.y };
}

function getResolvedConnectionPoints(connection, placedItems) {
  const fromCenter = getPointCenter(connection.from, placedItems);
  const toCenter = getPointCenter(connection.to, placedItems);
  const fromItem = connection.from.itemId ? placedItems.find((item) => item.id === connection.from.itemId) : null;
  const toItem = connection.to.itemId ? placedItems.find((item) => item.id === connection.to.itemId) : null;

  return {
    from: fromItem ? getPlacedItemEdgeAnchor(fromItem, toCenter) : fromCenter,
    to: toItem ? getPlacedItemEdgeAnchor(toItem, fromCenter) : toCenter,
  };
}

function lineLengthFeet(connection, placedItems) {
  const { from, to } = getResolvedConnectionPoints(connection, placedItems);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) / GRID_SIZE));
}

function getProbeLengthFeet(probeItem, placedItems) {
  const parent = placedItems.find((entry) => entry.id === probeItem.parentId);
  if (!parent) return 0;
  const from = getPlacedItemCenter(parent);
  const to = getPlacedItemCenter(probeItem);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.round((Math.sqrt(dx * dx + dy * dy) / GRID_SIZE) * 10) / 10;
}

function buildConnectionCounts(connections) {
  return connections
    .filter((connection) => connection.type === 'ethernet')
    .reduce((counts, connection) => {
      if (connection.from.itemId) counts[connection.from.itemId] = (counts[connection.from.itemId] || 0) + 1;
      if (connection.to.itemId) counts[connection.to.itemId] = (counts[connection.to.itemId] || 0) + 1;
      return counts;
    }, {});
}

function validateEthernetConnection(source, target, placedItems, existingConnections) {
  if (!source?.itemId || !target?.itemId) {
    return { valid: false, message: 'Ethernet must connect one device to another device.' };
  }

  if (source.itemId === target.itemId) {
    return { valid: false, message: 'Ethernet cannot connect a device to itself.' };
  }

  const sourceItem = placedItems.find((item) => item.id === source.itemId);
  const targetItem = placedItems.find((item) => item.id === target.itemId);
  const sourceCatalog = getCatalogForPlacedItem(sourceItem);
  const targetCatalog = getCatalogForPlacedItem(targetItem);

  if (!sourceCatalog?.ethernetPorts || !targetCatalog?.ethernetPorts) {
    return { valid: false, message: 'Both selected items need ethernet ports.' };
  }

  const duplicate = existingConnections.some((connection) => (
    connection.type === 'ethernet'
    && ((connection.from.itemId === source.itemId && connection.to.itemId === target.itemId)
      || (connection.from.itemId === target.itemId && connection.to.itemId === source.itemId))
  ));

  if (duplicate) {
    return { valid: false, message: 'Those devices are already connected by ethernet.' };
  }

  const counts = buildConnectionCounts(existingConnections);
  if ((counts[source.itemId] || 0) >= sourceCatalog.ethernetPorts) {
    return { valid: false, message: `${sourceItem.label} has no ethernet ports available.` };
  }

  if ((counts[target.itemId] || 0) >= targetCatalog.ethernetPorts) {
    return { valid: false, message: `${targetItem.label} has no ethernet ports available.` };
  }

  return { valid: true, message: 'Ethernet connection added.' };
}

function validateTubingConnection(source, target, placedItems) {
  if (!source?.itemId) {
    return { valid: false, message: 'Start tubing from a pressure-capable monitor or pressure sensor.' };
  }

  const sourceItem = placedItems.find((item) => item.id === source.itemId);
  const sourceCatalog = getCatalogForPlacedItem(sourceItem);

  if (!sourceCatalog?.pressureCapable) {
    return { valid: false, message: 'Only the PPM4, RPM, and pressure sensor can use tubing.' };
  }

  if (target?.itemId) {
    return { valid: false, message: 'Tubing should end at a room/reference point, not another device.' };
  }

  return { valid: true, message: `${source.tubingPort?.toUpperCase() || 'ROOM'} tubing run added.` };
}

function validatePowerConnection(source, target, placedItems, connections) {
  if (!source?.itemId || !target?.itemId) {
    return { valid: false, message: 'Local power must connect a charger to one device.' };
  }

  if (source.itemId === target.itemId) {
    return { valid: false, message: 'A charger cannot power itself.' };
  }

  const sourceItem = placedItems.find((item) => item.id === source.itemId);
  const targetItem = placedItems.find((item) => item.id === target.itemId);
  const sourceCatalog = getCatalogForPlacedItem(sourceItem);
  const targetCatalog = getCatalogForPlacedItem(targetItem);

  if (!sourceCatalog?.powerAccessory) {
    return { valid: false, message: 'Select a PPM4 Charger first, then click the device it should power.' };
  }

  if (!targetCatalog || targetCatalog.probe || targetCatalog.powerAccessory || targetCatalog.powerBus) {
    return { valid: false, message: 'PPM4 Charger must power one monitor or sensor, not a probe or Power Bus.' };
  }

  const chargerUsed = connections.some((connection) => connection.type === 'power' && connection.from.itemId === source.itemId);
  if (chargerUsed) {
    return { valid: false, message: 'That charger is already attached to a device.' };
  }

  const targetPowered = connections.some((connection) => connection.type === 'power' && connection.to.itemId === target.itemId);
  if (targetPowered) {
    return { valid: false, message: `${targetItem.label} already has a dedicated charger.` };
  }

  return { valid: true, message: `${sourceItem.label} now powers ${targetItem.label}.` };
}

function isDuctEndpoint(point, placedItems) {
  if (!point?.itemId) return true;
  const item = placedItems.find((entry) => entry.id === point.itemId);
  const catalog = getCatalogForPlacedItem(item);
  return Boolean(item?.isDuct || catalog?.airScrubber || catalog?.ductCapable);
}

function validateDuctConnection(source, target, placedItems) {
  if (!source || !target) {
    return { valid: false, message: 'Ducting needs a start and end point.' };
  }

  if (source.itemId && target.itemId && source.itemId === target.itemId) {
    return { valid: false, message: 'Ducting cannot connect an item to itself.' };
  }

  if (!isDuctEndpoint(source, placedItems) || !isDuctEndpoint(target, placedItems)) {
    return { valid: false, message: 'Ducting should connect to duct runs, scrubbers, or a room/exhaust point.' };
  }

  return { valid: true, message: 'Duct run added.' };
}

function findLastEthernetCapableItem(placedItems) {
  return [...placedItems].reverse().find((item) => {
    if (item.isProbe || item.isDuct) return false;
    const catalog = getCatalogForPlacedItem(item);
    return Number(catalog?.ethernetPorts) > 0;
  });
}

function getLocallyPoweredItemIds(connections, placedItems) {
  const chargerIds = new Set(
    placedItems.filter((item) => getCatalogForPlacedItem(item)?.powerAccessory).map((item) => item.id),
  );

  return new Set(
    connections
      .filter((connection) => connection.type === 'power' && chargerIds.has(connection.from.itemId) && connection.to.itemId)
      .map((connection) => connection.to.itemId),
  );
}

function summarizeParts(placedItems, connections) {
  const lines = new Map();

  function addPart(key, name, qty = 1, category = 'Device', note = '') {
    const current = lines.get(key) || { sku: key, name, qty: 0, category, note };
    current.qty += qty;
    if (note && !current.note) current.note = note;
    lines.set(key, current);
  }

  placedItems.forEach((placedItem) => {
    if (placedItem.isProbe) return;
    const catalogItem = getCatalogForPlacedItem(placedItem);
    addPart(placedItem.sku, catalogItem?.name || placedItem.label, 1, catalogItem?.category || 'Device');

    catalogItem?.requiredAccessories?.forEach((sku) => {
      const accessory = accessoryItems.find((item) => item.sku === sku);
      addPart(sku, accessory?.name || sku, 1, accessory?.category || 'Required Accessory', `Required for ${catalogItem.shortName}`);
    });

    if (catalogItem?.createsProbe) {
      addPart(`${placedItem.sku}-PROBE`, 'ACH Probe', 1, 'Included Component', `Included with each ${catalogItem.shortName} sensor.`);
    }
  });

  const ethernetConnections = connections.filter((connection) => connection.type === 'ethernet');
  if (ethernetConnections.length) {
    addPart('ETH-RUN', 'Ethernet cable run - add final cable SKU/length', ethernetConnections.length, 'Connection', 'Placeholder until cable lengths/SKUs are added.');
  }

  const tubingConnections = connections.filter((connection) => connection.type === 'tubing');
  if (tubingConnections.length) {
    addPart('MI00774', 'Small Tubing - 10/PK', tubingConnections.length, 'Tubing', 'One line added per tubing run for now.');
    addPart('MSS173', 'Elbow w/ Tubing Attached for Pressure Monitor', tubingConnections.length, 'Tubing Accessory', 'Review exact quantity during final quoting.');
  }

  const powerConnections = connections.filter((connection) => connection.type === 'power');
  if (powerConnections.length) {
    addPart('PWR-ATTACH', 'Local power attachment', powerConnections.length, 'Power', 'Each attachment represents one PPM4 charger powering one device.');
  }

  const ductConnections = connections.filter((connection) => connection.type === 'duct');
  if (ductConnections.length) {
    addPart('DUCT-CONNECT', 'Duct connection / collar placeholder', ductConnections.length, 'Ducting', 'Placeholder until exact duct collars, adapters, and SKUs are finalized.');
  }

  return Array.from(lines.values());
}

function buildEthernetGraph(placedItems, connections) {
  const graph = new Map(
    placedItems
      .filter((item) => !item.isProbe && !item.isDuct)
      .map((item) => [item.id, new Set()]),
  );

  connections
    .filter((connection) => connection.type === 'ethernet' && connection.from.itemId && connection.to.itemId)
    .forEach((connection) => {
      graph.get(connection.from.itemId)?.add(connection.to.itemId);
      graph.get(connection.to.itemId)?.add(connection.from.itemId);
    });

  return graph;
}

function getPowerComponents(placedItems, connections) {
  const nonProbeItems = placedItems.filter((item) => !item.isProbe && !item.isDuct);
  const graph = buildEthernetGraph(nonProbeItems, connections);
  const locallyPoweredIds = getLocallyPoweredItemIds(connections, placedItems);
  const visited = new Set();
  const components = [];

  nonProbeItems.forEach((startItem) => {
    if (visited.has(startItem.id)) return;

    const stack = [startItem.id];
    const ids = [];
    visited.add(startItem.id);

    while (stack.length) {
      const currentId = stack.pop();
      ids.push(currentId);
      graph.get(currentId)?.forEach((nextId) => {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          stack.push(nextId);
        }
      });
    }

    const items = ids.map((id) => placedItems.find((item) => item.id === id)).filter(Boolean);
    const details = items.map((item) => ({
      placed: item,
      catalog: getCatalogForPlacedItem(item),
      localPower: locallyPoweredIds.has(item.id),
    }));
    const sources = details.filter(({ catalog }) => catalog?.powerSource);
    const hasPowerBus = sources.some(({ catalog }) => catalog?.powerBus);
    const totalCapacityMa = hasPowerBus
      ? Infinity
      : sources.reduce((sum, { catalog }) => sum + (Number(catalog?.powerCapacityMa) || 0), 0);
    const totalLoadMa = details.reduce((sum, { catalog, localPower }) => {
      if (localPower) return sum;
      return sum + (Number(catalog?.powerDrawMa) || 0);
    }, 0);

    components.push({
      ids,
      items,
      details,
      sources,
      hasPowerBus,
      totalCapacityMa,
      totalLoadMa,
      locallyPoweredIds,
    });
  });

  return components;
}

function getPowerWarnings(placedItems, connections) {
  const warnings = [];
  const components = getPowerComponents(placedItems, connections);

  components.forEach((component) => {
    const poweredItems = component.details.filter(({ catalog, localPower }) => Number(catalog?.powerDrawMa) > 0 && !localPower);
    if (!poweredItems.length) return;

    if (!component.sources.length) {
      warnings.push({
        id: `no-source-${component.ids.join('-')}`,
        severity: 'warning',
        title: 'No expansion-bus power source on ethernet chain',
        message: `${poweredItems.map(({ placed }) => placed.label).join(', ')} need a monitor or Power Bus on the ethernet chain, or their own chargers.`,
      });
      return;
    }

    if (!component.hasPowerBus && component.totalLoadMa > component.totalCapacityMa) {
      warnings.push({
        id: `overload-${component.ids.join('-')}`,
        severity: 'danger',
        title: 'Expansion bus power exceeded',
        message: `${component.totalLoadMa}mA load exceeds ${component.totalCapacityMa}mA available. Add a Power Bus or attach a PPM4 Charger to the device pushing the chain over.`,
      });
    }
  });

  placedItems.forEach((placedItem) => {
    if (placedItem.isProbe) return;
    const catalog = getCatalogForPlacedItem(placedItem);
    if (!catalog || !Number(catalog.powerDrawMa) || catalog.powerDrawMa <= POWER_RECOMMENDATION_THRESHOLD_MA) return;

    const component = components.find((entry) => entry.ids.includes(placedItem.id));
    const locallyPowered = component?.locallyPoweredIds?.has(placedItem.id);
    if (component?.hasPowerBus || locallyPowered) return;

    warnings.push({
      id: `recommend-${placedItem.id}`,
      severity: 'advisory',
      title: 'Dedicated power recommended',
      message: `${catalog.shortName} draws ${catalog.powerDrawMa}mA. Anything above ${POWER_RECOMMENDATION_THRESHOLD_MA}mA should have power on it. Attach a PPM4 Charger or use a Power Bus.`,
    });
  });

  return warnings;
}

function getPowerInfoForItem(itemId, placedItems, connections) {
  const component = getPowerComponents(placedItems, connections).find((entry) => entry.ids.includes(itemId));
  if (!component) return null;

  return {
    loadMa: component.totalLoadMa,
    capacityMa: component.totalCapacityMa,
    hasPowerBus: component.hasPowerBus,
    sourceCount: component.sources.length,
    locallyPowered: component.locallyPoweredIds.has(itemId),
  };
}

function clampProbeDistance(probe, parent, canvasSize) {
  const parentCenter = getPlacedItemCenter(parent);
  const probeCenter = getPlacedItemCenter(probe);
  const dx = probeCenter.x - parentCenter.x;
  const dy = probeCenter.y - parentCenter.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance <= PROBE_MAX_DISTANCE_PX || distance === 0) {
    return {
      ...probe,
      x: clamp(snap(probe.x), 0, canvasSize.width - probe.width),
      y: clamp(snap(probe.y), 0, canvasSize.height - probe.height),
    };
  }

  const ratio = PROBE_MAX_DISTANCE_PX / distance;
  const limitedCenterX = parentCenter.x + dx * ratio;
  const limitedCenterY = parentCenter.y + dy * ratio;

  return {
    ...probe,
    x: clamp(snap(limitedCenterX - probe.width / 2), 0, canvasSize.width - probe.width),
    y: clamp(snap(limitedCenterY - probe.height / 2), 0, canvasSize.height - probe.height),
  };
}

function constrainProbes(items, canvasSize) {
  const baseItems = items.map((item) => ({ ...item }));
  return baseItems.map((item) => {
    if (!item.isProbe) return item;
    const parent = baseItems.find((entry) => entry.id === item.parentId);
    if (!parent) return item;
    return clampProbeDistance(item, parent, canvasSize);
  });
}


function getDeviceVisualClass(catalogItem, placedItem) {
  if (placedItem?.isProbe || catalogItem?.probe) return 'probe-visual';
  if (placedItem?.isDuct || catalogItem?.ductCapable) return placedItem?.ductShape === 'square' ? 'duct-square-visual' : 'duct-round-visual';
  if (catalogItem?.airScrubber || catalogItem?.sku === 'AIR-SCRUBBER') return 'scrubber-visual';
  if (catalogItem?.sku === 'PPM4') return 'ppm4-visual';
  if (catalogItem?.sku === 'AT-RPM-RTS') return 'rpm-visual';
  if (catalogItem?.sku === 'PMA-PB') return 'powerbus-visual';
  if (catalogItem?.sku === 'PPM4CHRGR') return 'charger-visual';
  if (catalogItem?.sku === 'PMA-AVM') return 'ach-visual';
  if (catalogItem?.sku === 'PMA-RPSM') return 'pressure-visual';
  if (catalogItem?.sku === 'PMA-PSM') return 'particle-visual';
  if (catalogItem?.sku === 'PMA-CM') return 'cell-visual';
  return 'sensor-visual';
}

function DeviceGraphic({ catalogItem, placedItem = null, usedPorts = 0, compact = false, localPowerAttached = false }) {
  const visualClass = getDeviceVisualClass(catalogItem, placedItem);
  const ethernetPorts = Number(catalogItem?.ethernetPorts) || 0;
  const tubingCapable = Boolean(catalogItem?.pressureCapable);
  const displayName = catalogItem?.shortName || placedItem?.label || catalogItem?.label || 'ITEM';
  const draw = Number(catalogItem?.powerDrawMa) || 0;

  return (
    <div className={`device-graphic ${visualClass} ${compact ? 'compact' : ''}`}>
      <div className="device-shell">
        {visualClass === 'ppm4-visual' && <span className="case-handle" />}
        {(visualClass === 'ppm4-visual' || visualClass === 'rpm-visual') && (
          <div className="device-screen clean-monitor-screen">
            <span>{visualClass === 'ppm4-visual' ? 'PPM4' : 'RPM'}</span>
          </div>
        )}
        {visualClass === 'probe-visual' && (
          <div className="probe-face">
            <span />
            <b>Probe</b>
          </div>
        )}
        {visualClass === 'charger-visual' && (
          <div className="charger-face">
            <span>↯</span>
            <b>CHARGER</b>
          </div>
        )}
        {visualClass === 'powerbus-visual' && (
          <div className="bus-face">
            <span>POWER BUS</span>
            <b>24V</b>
          </div>
        )}
        {visualClass === 'scrubber-visual' && (
          <div className="scrubber-face">
            <span className="scrubber-fan" />
            <b>SCRUBBER</b>
          </div>
        )}
        {(visualClass === 'duct-round-visual' || visualClass === 'duct-square-visual') && (
          <div className="duct-face">
            <span>{visualClass === 'duct-round-visual' ? 'ROUND DUCT' : 'SQUARE DUCT'}</span>
            <b>{placedItem ? getDuctMeasurementLabel(placedItem) : catalogItem?.shortName}</b>
          </div>
        )}
        {!['ppm4-visual', 'rpm-visual', 'probe-visual', 'charger-visual', 'powerbus-visual', 'scrubber-visual', 'duct-round-visual', 'duct-square-visual'].includes(visualClass) && (
          <div className="sensor-face">
            <span>{catalogItem?.label || displayName}</span>
            <b>{draw ? `${draw}mA` : catalogItem?.sku}</b>
          </div>
        )}
        <div className="device-nameplate">{displayName}</div>
        {ethernetPorts > 0 && (
          <div className="device-ports" aria-label={`${usedPorts} of ${ethernetPorts} ethernet ports used`}>
            {Array.from({ length: ethernetPorts }).map((_, index) => (
              <i className={index < usedPorts ? 'used' : ''} key={`${catalogItem?.sku}-eth-${index}`} />
            ))}
          </div>
        )}
        {tubingCapable && (
          <div className="tube-ports" aria-label="Room and reference tubing ports">
            <i>R</i>
            <i>F</i>
          </div>
        )}
        {localPowerAttached && <div className="local-power-chip">🔌</div>}
      </div>
    </div>
  );
}

function getDoorSwingPath(door) {
  const dx = door.to.x - door.from.x;
  const dy = door.to.y - door.from.y;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const mx = (door.from.x + door.to.x) / 2 + nx * 18;
  const my = (door.from.y + door.to.y) / 2 + ny * 18;
  return `M ${door.from.x} ${door.from.y} Q ${mx} ${my} ${door.to.x} ${door.to.y}`;
}

function getAngleDegrees(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x) * (180 / Math.PI);
}

function EthernetTip({ point, target }) {
  const angle = getAngleDegrees(point, target);
  return (
    <g className="ethernet-tip" transform={`translate(${point.x} ${point.y}) rotate(${angle})`}>
      <rect x="-2" y="-7" width="16" height="14" rx="2" />
      <path d="M10 -5H14V5H10" />
      <path d="M1 -4V4M5 -4V4M9 -4V4" />
    </g>
  );
}

export default function SetupBuilderPage({ user, onLogout, theme, onToggleTheme }) {
  const canvasRef = useRef(null);
  const [tool, setTool] = useState('select');
  const [placedItems, setPlacedItems] = useState([]);
  const [walls, setWalls] = useState([]);
  const [doors, setDoors] = useState([]);
  const [connections, setConnections] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeStart, setActiveStart] = useState(null);
  const [draftWall, setDraftWall] = useState(null);
  const [draftDoor, setDraftDoor] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [notice, setNotice] = useState('Drag a monitor, sensor, charger, scrubber, or ducting onto the grid to start a setup.');
  const [tubingPort, setTubingPort] = useState('room');
  const [ductModalOpen, setDuctModalOpen] = useState(false);
  const [ductForm, setDuctForm] = useState(DEFAULT_DUCT_FORM);
  const [pendingDuct, setPendingDuct] = useState(null);
  const [projectForm, setProjectForm] = useState(DEFAULT_PROJECT_FORM);
  const [formAddSku, setFormAddSku] = useState('PPM4');
  const [quickStep, setQuickStep] = useState(-1);
  const [quickForm, setQuickForm] = useState(DEFAULT_PROJECT_FORM);
  const [generatedReport, setGeneratedReport] = useState(null);
  const [savedPlans, setSavedPlans] = useState(() => {
    try { return JSON.parse(localStorage.getItem('airflow-planner-saved-plans') || '[]'); }
    catch { return []; }
  });
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const selectedItem = placedItems.find((item) => item.id === selectedId);
  const selectedCatalogItem = selectedItem ? getCatalogForPlacedItem(selectedItem) : null;
  const connectionCounts = useMemo(() => buildConnectionCounts(connections), [connections]);
  const partsList = useMemo(() => summarizeParts(placedItems, connections), [placedItems, connections]);
  const powerWarnings = useMemo(() => getPowerWarnings(placedItems, connections), [placedItems, connections]);
  const selectedPowerInfo = useMemo(() => (
    selectedItem && !selectedItem.isProbe && !selectedItem.isDuct ? getPowerInfoForItem(selectedItem.id, placedItems, connections) : null
  ), [selectedItem, placedItems, connections]);
  const locallyPoweredItemIds = useMemo(() => getLocallyPoweredItemIds(connections, placedItems), [connections, placedItems]);
  const drawingMetrics = useMemo(() => {
    const points = [
      ...walls.flatMap((wall) => [wall.from, wall.to]),
      ...placedItems.map((item) => ({ x: item.x, y: item.y })),
      ...placedItems.map((item) => ({ x: item.x + item.width, y: item.y + item.height })),
    ];
    if (!points.length) return { lengthFt: 0, widthFt: 0, areaSqFt: 0, volumeFt3: 0 };
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const lengthFt = Math.max(1, Math.round((Math.max(...xs) - Math.min(...xs)) / GRID_SIZE));
    const widthFt = Math.max(1, Math.round((Math.max(...ys) - Math.min(...ys)) / GRID_SIZE));
    const areaSqFt = lengthFt * widthFt;
    return { lengthFt, widthFt, areaSqFt, volumeFt3: areaSqFt * Math.max(1, Number(projectForm.ceilingHeightFt) || 10) };
  }, [walls, placedItems, projectForm.ceilingHeightFt]);
  const drawingSchedule = useMemo(() => {
    const counts = new Map();
    placedItems.filter((item) => !item.isProbe && !item.isDuct).forEach((item) => {
      const catalog = getCatalogForPlacedItem(item);
      if (!catalog) return;
      const current = counts.get(catalog.sku) || { sku: catalog.sku, name: catalog.name, qty: 0 };
      current.qty += 1;
      counts.set(catalog.sku, current);
    });
    return [...counts.values()];
  }, [placedItems]);
  const ductItems = useMemo(() => placedItems.filter((item) => item.isDuct), [placedItems]);
  const ductConnections = useMemo(() => connections.filter((connection) => connection.type === 'duct').map((connection) => ({
    ...connection,
    measuredLengthFt: lineLengthFeet(connection, placedItems),
  })), [connections, placedItems]);
  const totalDuctFeet = useMemo(() => (
    ductItems.reduce((sum, item) => sum + (Number(item.lengthFt) || 0), 0)
    + ductConnections.reduce((sum, item) => sum + item.measuredLengthFt, 0)
  ), [ductItems, ductConnections]);
  const requiredCfm = Math.round((drawingMetrics.volumeFt3 * Math.max(0, Number(projectForm.targetAch) || 0)) / 60);

  function handleInventoryDragStart(event, item) {
    event.dataTransfer.setData('application/airflow-planner-item', item.sku);
    event.dataTransfer.effectAllowed = 'copy';
  }

  function updateDuctFormField(field, value) {
    setDuctForm((current) => ({ ...current, [field]: value }));
  }

  function updateProjectField(field, value) {
    setProjectForm((current) => ({ ...current, [field]: value }));
  }

  function updatePlacedDuct(itemId, patch) {
    setPlacedItems((items) => items.map((item) => {
      if (item.id !== itemId || !item.isDuct) return item;
      const next = { ...item, ...patch };
      const size = getDuctSizeFromForm({
        shape: next.ductShape,
        diameterIn: next.diameterIn,
        widthIn: next.widthIn,
        heightIn: next.heightIn,
        lengthFt: next.lengthFt,
      });
      const rotated = next.rotation % 180 !== 0;
      return {
        ...next,
        label: next.ductShape === 'square' ? 'Square Duct' : 'Round Duct',
        sku: `DUCT-${String(next.ductShape || 'round').toUpperCase()}`,
        width: rotated ? size.height : size.width,
        height: rotated ? size.width : size.height,
      };
    }));
    setNotice('Duct specification and drawing updated.');
  }

  function updateDrawnDuct(connectionId, patch) {
    const current = connections.find((connection) => connection.id === connectionId);
    if (!current) return;
    if (patch.lengthFt !== undefined) {
      const desiredFeet = Math.max(1, Number(patch.lengthFt) || 1);
      const points = getResolvedConnectionPoints(current, placedItems);
      const dx = points.to.x - points.from.x;
      const dy = points.to.y - points.from.y;
      const magnitude = Math.sqrt(dx * dx + dy * dy) || 1;
      const ux = magnitude === 1 && dx === 0 ? 1 : dx / magnitude;
      const uy = magnitude === 1 && dy === 0 ? 0 : dy / magnitude;
      const targetCenter = { x: points.from.x + ux * desiredFeet * GRID_SIZE, y: points.from.y + uy * desiredFeet * GRID_SIZE };
      if (current.to.itemId) {
        const target = placedItems.find((item) => item.id === current.to.itemId);
        const canvasSize = getCanvasSize(canvasRef.current);
        if (target) {
          setPlacedItems((items) => constrainProbes(items.map((item) => item.id === target.id ? {
            ...item,
            x: clamp(snap(targetCenter.x - item.width / 2), 0, canvasSize.width - item.width),
            y: clamp(snap(targetCenter.y - item.height / 2), 0, canvasSize.height - item.height),
          } : item), canvasSize));
        }
      } else {
        setConnections((items) => items.map((connection) => connection.id === connectionId ? {
          ...connection, ...patch, to: { ...connection.to, x: snap(targetCenter.x), y: snap(targetCenter.y) },
        } : connection));
        setNotice('Drawn duct length and geometry updated.');
        return;
      }
    }
    setConnections((items) => items.map((connection) => connection.id === connectionId ? { ...connection, ...patch } : connection));
    setNotice('Drawn duct specification updated.');
  }

  function addEquipmentFromForm(sku = formAddSku) {
    const catalogItem = findPlannerInventoryItem(sku);
    if (!catalogItem) return;
    const canvasSize = getCanvasSize(canvasRef.current);
    const { width, height } = getCanvasItemSize(catalogItem);
    const index = placedItems.filter((item) => !item.isProbe).length;
    const newItem = {
      id: makeId('item'), sku: catalogItem.sku, label: catalogItem.shortName,
      x: clamp(snap(GRID_SIZE * (2 + (index % 12))), 0, canvasSize.width - width),
      y: clamp(snap(GRID_SIZE * (2 + (Math.floor(index / 12) * 5))), 0, canvasSize.height - height),
      width, height, rotation: 0,
    };
    const additions = [newItem];
    if (catalogItem.createsProbe) {
      additions.push({
        id: makeId('probe'), sku: 'ACH-PROBE', label: catalogItem.probeLabel || 'Probe', parentId: newItem.id, isProbe: true,
        x: clamp(snap(newItem.x + newItem.width + GRID_SIZE), 0, canvasSize.width - 28), y: newItem.y,
        width: 28, height: 28, rotation: 0,
      });
    }
    setPlacedItems((items) => constrainProbes([...items, ...additions], canvasSize));
    setSelectedId(newItem.id);
    setNotice(`${catalogItem.name} added from the specification.`);
  }

  function removeEquipmentFromForm(sku) {
    const target = [...placedItems].reverse().find((item) => item.sku === sku && !item.isProbe && !item.isDuct);
    if (!target) return;
    const removalIds = new Set([target.id, ...placedItems.filter((item) => item.parentId === target.id).map((item) => item.id)]);
    setPlacedItems((items) => items.filter((item) => !removalIds.has(item.id)));
    setConnections((items) => items.filter((connection) => !removalIds.has(connection.from.itemId) && !removalIds.has(connection.to.itemId)));
    setNotice(`${target.label} removed from the specification and drawing.`);
  }

  function drawRoomFromForm(override = null) {
    const roomForm = override && override.roomLengthFt ? override : projectForm;
    if (!canvasRef.current) return;
    const canvasSize = getCanvasSize(canvasRef.current);
    const lengthFt = Math.max(4, Number(roomForm.roomLengthFt) || drawingMetrics.lengthFt || 30);
    const widthFt = Math.max(4, Number(roomForm.roomWidthFt) || drawingMetrics.widthFt || 20);
    const origin = { x: GRID_SIZE * 2, y: GRID_SIZE * 2 };
    const roomWidth = Math.min(lengthFt * GRID_SIZE, canvasSize.width - GRID_SIZE * 4);
    const roomHeight = Math.min(widthFt * GRID_SIZE, canvasSize.height - GRID_SIZE * 4);
    const a = origin;
    const b = { x: origin.x + roomWidth, y: origin.y };
    const c = { x: origin.x + roomWidth, y: origin.y + roomHeight };
    const d = { x: origin.x, y: origin.y + roomHeight };
    setWalls([
      { id: makeId('wall'), from: a, to: b },
      { id: makeId('wall'), from: b, to: c },
      { id: makeId('wall'), from: c, to: d },
      { id: makeId('wall'), from: d, to: a },
    ]);
    setNotice(`Room drawn at ${lengthFt}ft × ${widthFt}ft. Drag wall endpoints for custom geometry.`);
  }

  function createPendingDuct() {
    const cleanForm = {
      shape: ductForm.shape === 'square' ? 'square' : 'round',
      diameterIn: Math.max(4, Number(ductForm.diameterIn) || DEFAULT_DUCT_FORM.diameterIn),
      widthIn: Math.max(4, Number(ductForm.widthIn) || DEFAULT_DUCT_FORM.widthIn),
      heightIn: Math.max(4, Number(ductForm.heightIn) || DEFAULT_DUCT_FORM.heightIn),
      lengthFt: Math.max(1, Number(ductForm.lengthFt) || DEFAULT_DUCT_FORM.lengthFt),
    };
    setPendingDuct(cleanForm);
    setDuctModalOpen(false);
    setNotice(`${cleanForm.shape === 'square' ? 'Square' : 'Round'} duct ready. Drag the duct card onto the canvas.`);
  }

  function handleDuctDragStart(event) {
    if (!pendingDuct) return;
    event.dataTransfer.setData('application/airflow-planner-duct', JSON.stringify(pendingDuct));
    event.dataTransfer.effectAllowed = 'copy';
  }

  function handleCanvasDrop(event) {
    event.preventDefault();
    if (!canvasRef.current) return;

    const pointer = getPointerPosition(event, canvasRef.current);
    const canvasSize = getCanvasSize(canvasRef.current);
    const ductData = event.dataTransfer.getData('application/airflow-planner-duct');

    if (ductData) {
      try {
        const duct = JSON.parse(ductData);
        const { width, height } = getDuctSizeFromForm(duct);
        const newDuct = {
          id: makeId('duct'),
          sku: `DUCT-${String(duct.shape || 'round').toUpperCase()}`,
          label: duct.shape === 'square' ? 'Square Duct' : 'Round Duct',
          isDuct: true,
          ductShape: duct.shape === 'square' ? 'square' : 'round',
          diameterIn: duct.diameterIn,
          widthIn: duct.widthIn,
          heightIn: duct.heightIn,
          lengthFt: duct.lengthFt,
          x: clamp(snap(pointer.x - width / 2), 0, canvasSize.width - width),
          y: clamp(snap(pointer.y - height / 2), 0, canvasSize.height - height),
          width,
          height,
          rotation: 0,
        };
        setPlacedItems((items) => [...items, newDuct]);
        setSelectedId(newDuct.id);
        setNotice(`${getDuctMeasurementLabel(newDuct)} added. Use the Duct tool to connect it to a scrubber or room/exhaust point.`);
      } catch {
        setNotice('Duct could not be added. Recreate it from Add duct.');
      }
      return;
    }

    const sku = event.dataTransfer.getData('application/airflow-planner-item');
    const catalogItem = findPlannerInventoryItem(sku);
    if (!catalogItem) return;

    const { width, height } = getCanvasItemSize(catalogItem);
    const newItem = {
      id: makeId('item'),
      sku: catalogItem.sku,
      label: catalogItem.shortName,
      x: clamp(snap(pointer.x - width / 2), 0, canvasSize.width - width),
      y: clamp(snap(pointer.y - height / 2), 0, canvasSize.height - height),
      width,
      height,
      rotation: 0,
    };

    let addedItems = [newItem];
    if (catalogItem.createsProbe) {
      const probeWidth = 28;
      const probeHeight = 28;
      const probe = {
        id: makeId('probe'),
        sku: 'ACH-PROBE',
        label: catalogItem.probeLabel || 'Probe',
        parentId: newItem.id,
        isProbe: true,
        x: clamp(snap(newItem.x + newItem.width + GRID_SIZE), 0, canvasSize.width - probeWidth),
        y: clamp(snap(newItem.y + newItem.height / 2 - probeHeight / 2), 0, canvasSize.height - probeHeight),
        width: probeWidth,
        height: probeHeight,
        rotation: 0,
      };
      addedItems.push(probe);
    }

    const lastEthernetItem = Number(catalogItem.ethernetPorts) > 0 ? findLastEthernetCapableItem(placedItems) : null;
    const nextItems = constrainProbes([...placedItems, ...addedItems], canvasSize);
    setPlacedItems(nextItems);
    setSelectedId(newItem.id);

    let autoMessage = '';
    if (lastEthernetItem) {
      const validation = validateEthernetConnection({ itemId: lastEthernetItem.id }, { itemId: newItem.id }, nextItems, connections);
      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('eth'),
          type: 'ethernet',
          auto: true,
          from: { itemId: lastEthernetItem.id },
          to: { itemId: newItem.id },
        }]);
        autoMessage = ` Ethernet auto-connected to ${lastEthernetItem.label}.`;
      }
    }

    setNotice(catalogItem.createsProbe ? `${catalogItem.name} added with remote probe. Probe must stay within ${PROBE_MAX_LENGTH_FT} ft.${autoMessage}` : `${catalogItem.name} added to the setup.${autoMessage}`);
  }

  function handleCanvasPointerDown(event) {
    if (!canvasRef.current) return;
    const pointer = getPointerPosition(event, canvasRef.current);
    const snapped = { x: snap(pointer.x), y: snap(pointer.y) };

    if (tool === 'wall') {
      if (!draftWall) {
        setDraftWall({ from: snapped, to: snapped });
        setDraftDoor(null);
        setNotice('Wall started. Click another grid point to finish the wall.');
      } else {
        const wall = { id: makeId('wall'), from: draftWall.from, to: snapped };
        setWalls((currentWalls) => [...currentWalls, wall]);
        setDraftWall(null);
        setNotice('Wall added.');
      }
      return;
    }

    if (tool === 'door') {
      if (!draftDoor) {
        setDraftDoor({ from: snapped, to: snapped });
        setDraftWall(null);
        setNotice('Door started. Click another point to place the door opening.');
      } else {
        const door = { id: makeId('door'), from: draftDoor.from, to: snapped };
        setDoors((currentDoors) => [...currentDoors, door]);
        setDraftDoor(null);
        setNotice('Door added.');
      }
      return;
    }

    if (tool === 'tubing' && activeStart?.type === 'tubing') {
      const target = { x: snap(pointer.x), y: snap(pointer.y), roomPoint: true };
      const validation = validateTubingConnection(activeStart.point, target, placedItems);
      setNotice(validation.message);

      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('tube'),
          type: 'tubing',
          label: activeStart.point.tubingPort,
          from: { ...activeStart.point },
          to: target,
        }]);
      }
      setActiveStart(null);
      return;
    }

    if (tool === 'duct') {
      const point = { x: snap(pointer.x), y: snap(pointer.y), ductPoint: true };
      if (!activeStart || activeStart.type !== 'duct') {
        setActiveStart({ type: 'duct', point });
        setNotice('Duct start point set. Click a scrubber, duct run, or another room/exhaust point.');
        return;
      }

      const validation = validateDuctConnection(activeStart.point, point, placedItems);
      setNotice(validation.message);
      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('ductline'),
          type: 'duct',
          label: 'DUCT',
          ductShape: 'round',
          diameterIn: 10,
          widthIn: 12,
          heightIn: 12,
          from: { ...activeStart.point },
          to: point,
        }]);
      }
      setActiveStart(null);
      return;
    }

    setSelectedId(null);
  }

  function handleCanvasPointerMove(event) {
    if (!canvasRef.current) return;
    const pointer = getPointerPosition(event, canvasRef.current);

    if (draftWall) {
      setDraftWall((wall) => ({ ...wall, to: { x: snap(pointer.x), y: snap(pointer.y) } }));
    }

    if (draftDoor) {
      setDraftDoor((door) => ({ ...door, to: { x: snap(pointer.x), y: snap(pointer.y) } }));
    }

    if (dragging) {
      const canvasSize = getCanvasSize(canvasRef.current);
      const x = snap(pointer.x - dragging.offsetX);
      const y = snap(pointer.y - dragging.offsetY);

      setPlacedItems((items) => {
        const updated = items.map((item) => {
          if (item.id !== dragging.itemId) return { ...item };
          return {
            ...item,
            x: clamp(x, 0, canvasSize.width - item.width),
            y: clamp(y, 0, canvasSize.height - item.height),
          };
        });
        return constrainProbes(updated, canvasSize);
      });
    }
  }

  function handleCanvasPointerUp() {
    setDragging(null);
  }

  function handleItemPointerDown(event, item) {
    event.stopPropagation();
    setSelectedId(item.id);

    if (tool === 'ethernet') {
      if (item.isProbe) {
        setNotice('Probes do not have ethernet ports.');
        return;
      }

      const point = { itemId: item.id };
      if (!activeStart || activeStart.type !== 'ethernet') {
        setActiveStart({ type: 'ethernet', point });
        setNotice(`Ethernet start: ${item.label}. Click another ethernet-capable item.`);
        return;
      }

      const validation = validateEthernetConnection(activeStart.point, point, placedItems, connections);
      setNotice(validation.message);
      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('eth'),
          type: 'ethernet',
          from: { ...activeStart.point },
          to: { ...point },
        }]);
      }
      setActiveStart(null);
      return;
    }

    if (tool === 'power') {
      const catalogItem = getCatalogForPlacedItem(item);
      if (!activeStart || activeStart.type !== 'power') {
        if (!catalogItem?.powerAccessory) {
          setNotice('Click a PPM4 Charger first, then the device it should power.');
          return;
        }

        setActiveStart({ type: 'power', point: { itemId: item.id } });
        setNotice(`Power start: ${item.label}. Click the monitor or sensor this charger should power.`);
        return;
      }

      const validation = validatePowerConnection(activeStart.point, { itemId: item.id }, placedItems, connections);
      setNotice(validation.message);
      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('pwr'),
          type: 'power',
          from: { ...activeStart.point },
          to: { itemId: item.id },
        }]);
      }
      setActiveStart(null);
      return;
    }

    if (tool === 'tubing') {
      if (item.isProbe) {
        setNotice('Probes do not start tubing.');
        setActiveStart(null);
        return;
      }

      const catalogItem = getCatalogForPlacedItem(item);
      if (!catalogItem?.pressureCapable) {
        setNotice('Only the PPM4, RPM, and pressure sensor can start tubing.');
        setActiveStart(null);
        return;
      }

      setActiveStart({ type: 'tubing', point: { itemId: item.id, tubingPort } });
      setNotice(`${tubingPort.toUpperCase()} tubing start: ${item.label}. Click a room/reference point on the grid.`);
      return;
    }

    if (tool === 'duct') {
      const catalogItem = getCatalogForPlacedItem(item);
      const point = { itemId: item.id };
      if (!isDuctEndpoint(point, placedItems)) {
        setNotice('Ducting should connect to scrubbers, duct runs, or room/exhaust points.');
        setActiveStart(null);
        return;
      }

      if (!activeStart || activeStart.type !== 'duct') {
        setActiveStart({ type: 'duct', point });
        setNotice(`Duct start: ${catalogItem?.shortName || item.label}. Click another duct endpoint or room/exhaust point.`);
        return;
      }

      const validation = validateDuctConnection(activeStart.point, point, placedItems);
      setNotice(validation.message);
      if (validation.valid) {
        setConnections((currentConnections) => [...currentConnections, {
          id: makeId('ductline'),
          type: 'duct',
          label: 'DUCT',
          ductShape: 'round',
          diameterIn: 10,
          widthIn: 12,
          heightIn: 12,
          from: { ...activeStart.point },
          to: { ...point },
        }]);
      }
      setActiveStart(null);
      return;
    }

    if (tool === 'select') {
      const pointer = getPointerPosition(event, canvasRef.current);
      setDragging({ itemId: item.id, offsetX: pointer.x - item.x, offsetY: pointer.y - item.y });
    }
  }

  function rotateSelectedItem() {
    if (!selectedItem || selectedItem.isProbe) return;
    setPlacedItems((items) => items.map((item) => (
      item.id === selectedItem.id
        ? { ...item, width: item.height, height: item.width, rotation: (item.rotation + 90) % 360 }
        : item
    )));
    setNotice(`${selectedItem.label} rotated.`);
  }

  function removeSelectedItem() {
    if (!selectedItem) return;
    const removalIds = new Set([selectedItem.id]);

    if (!selectedItem.isProbe) {
      placedItems
        .filter((item) => item.parentId === selectedItem.id)
        .forEach((item) => removalIds.add(item.id));
    }

    setPlacedItems((items) => items.filter((item) => !removalIds.has(item.id) && !removalIds.has(item.parentId)));
    setConnections((currentConnections) => currentConnections.filter((connection) => (
      !removalIds.has(connection.from.itemId) && !removalIds.has(connection.to.itemId)
    )));
    setSelectedId(null);
    setNotice('Item removed from setup.');
  }

  function undoLastLine() {
    if (connections.length) {
      setConnections((currentConnections) => currentConnections.slice(0, -1));
      setNotice('Last connection removed.');
      return;
    }
    if (doors.length) {
      setDoors((currentDoors) => currentDoors.slice(0, -1));
      setNotice('Last door removed.');
      return;
    }
    if (walls.length) {
      setWalls((currentWalls) => currentWalls.slice(0, -1));
      setNotice('Last wall removed.');
    }
  }

  function clearLayout() {
    setPlacedItems([]);
    setConnections([]);
    setWalls([]);
    setDoors([]);
    setDraftWall(null);
    setDraftDoor(null);
    setSelectedId(null);
    setActiveStart(null);
    setNotice('Layout cleared.');
  }

  function saveDraft() {
    const draft = { placedItems, connections, walls, doors, projectForm, savedAt: new Date().toISOString() };
    localStorage.setItem('airflow-planner-setup-draft', JSON.stringify(draft));
    setNotice('Draft saved in this browser.');
  }

  function loadDraft() {
    const rawDraft = localStorage.getItem('airflow-planner-setup-draft');
    if (!rawDraft) {
      setNotice('No saved draft found in this browser.');
      return;
    }

    try {
      const draft = JSON.parse(rawDraft);
      const canvasSize = getCanvasSize(canvasRef.current);
      setPlacedItems(constrainProbes(draft.placedItems || [], canvasSize));
      setConnections(draft.connections || []);
      setWalls(draft.walls || []);
      setDoors(draft.doors || []);
      setProjectForm({ ...DEFAULT_PROJECT_FORM, ...(draft.projectForm || {}) });
      setNotice('Draft loaded.');
    } catch {
      setNotice('Saved draft could not be loaded.');
    }
  }

  function applyQuickSetup() {
    const configured = { ...projectForm, ...quickForm };
    setProjectForm(configured);
    drawRoomFromForm(configured);
    setQuickStep(-1);
    setGeneratedReport(null);
    setNotice('Quick setup complete. Drag devices and ducts onto the plan to refine the design.');
  }

  function saveNamedPlan() {
    const name = window.prompt('Setup name', projectForm.projectName || 'Untitled layout');
    if (name === null) return;
    const plan = { id: makeId('plan'), name: name.trim() || 'Untitled layout', savedAt: new Date().toISOString(), placedItems, connections, walls, doors, projectForm };
    const next = [plan, ...savedPlans].slice(0, 30);
    try {
      localStorage.setItem('airflow-planner-saved-plans', JSON.stringify(next));
      setSavedPlans(next);
      setSelectedPlanId(plan.id);
      setNotice('Named setup saved to this browser. Export JSON for a portable backup.');
    } catch { setNotice('Browser storage is full. Use Export JSON to back up your layout.'); }
  }

  function loadNamedPlan() {
    const plan = savedPlans.find((item) => item.id === selectedPlanId);
    if (!plan) { setNotice('Select a saved plan first.'); return; }
    const size = getCanvasSize(canvasRef.current);
    setPlacedItems(constrainProbes(plan.placedItems || [], size));
    setConnections(plan.connections || []);
    setWalls(plan.walls || []);
    setDoors(plan.doors || []);
    setProjectForm({ ...DEFAULT_PROJECT_FORM, ...plan.projectForm });
    setGeneratedReport(null);
    setNotice('Loaded ' + plan.name);
  }

  function generateReport() {
    const volume = drawingMetrics.volumeFt3 || (Number(projectForm.roomLengthFt) * Number(projectForm.roomWidthFt) * Number(projectForm.ceilingHeightFt));
    const ach = Number(projectForm.targetAch) || 0;
    if (!volume || !ach) {
      setNotice('Draw a room or enter its dimensions and target ACH before generating a report.');
      return;
    }
    const cfm = Math.ceil(volume * ach / 60);
    const candidates = scrubberInventoryItems
      .filter((item) => Number(item.airflowCfm) > 0)
      .map((item) => ({ ...item, qty: Math.max(1, Math.ceil(cfm / Number(item.airflowCfm))) }))
      .sort((a,b) => (a.qty-b.qty) || (b.airflowCfm-a.airflowCfm));
    const placed = drawingSchedule.filter((row) => scrubberInventoryItems.some((item) => item.sku === row.sku));
    setGeneratedReport({ createdAt: new Date().toLocaleString(), volume, ach, cfm, candidates: candidates.slice(0, 6), placed });
    setNotice('Engineering estimate generated from the current drawing snapshot.');
    requestAnimationFrame(() => document.getElementById('airflow-generated-report')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  function downloadGeneratedReport() {
    if (!generatedReport) return;
    const rows = [
      'ABATEMENT | AIRFLOW PLANNING REPORT',
      'Generated: ' + generatedReport.createdAt,
      'Project: ' + (projectForm.projectName || 'Untitled'),
      'Room: ' + (projectForm.roomName || 'Not specified'),
      'Application: ' + projectForm.projectType,
      'Hazard: ' + projectForm.hazard,
      'Exhaust: ' + projectForm.exhaust,
      'Volume: ' + generatedReport.volume + ' ft3',
      'Target ACH: ' + generatedReport.ach,
      'Estimated airflow: ' + generatedReport.cfm + ' CFM',
      '',
      'SCRUBBER OPTIONS (estimated at catalog default/rated CFM)',
      ...generatedReport.candidates.map((item) => item.qty + ' x ' + item.shortName + ' (' + item.airflowCfm + ' CFM nominal each)'),
      '',
      'DRAWN SCRUBBERS',
      ...(generatedReport.placed.length ? generatedReport.placed.map((row) => row.qty + ' x ' + row.name) : ['No scrubbers placed']),
      '',
      'EQUIPMENT SCHEDULE',
      ...drawingSchedule.map((row) => row.qty + ' x ' + row.name + ' / ' + row.sku),
      '',
      'POWER REVIEW',
      ...(powerWarnings.length ? powerWarnings.map((warning) => warning.message) : ['No currently detected bus issues']),
      '',
      'DESIGN REVIEW: Airflow figures are preliminary. Verify actual flow with filters and duct losses, pressure measurements, circuit capacity, regulatory/ICRA specifications and the authority having jurisdiction.'
    ];
    const url = URL.createObjectURL(new Blob([rows.join('\n')], {type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href=url; a.download='airflow-planner-report.txt'; a.click(); URL.revokeObjectURL(url);
  }

  function exportJson() {
    const draft = { projectForm, drawingMetrics, requiredCfm, totalDuctFeet, placedItems, connections, walls, doors, partsList, powerWarnings, scale: DEFAULT_SCALE_LABEL };
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'airflow-planner-setup-draft.json';
    link.click();
    URL.revokeObjectURL(url);
    setNotice('Setup JSON exported.');
  }

  return (
    <AppShell user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
      <main className="setup-builder-page setup-builder-v4 airflow-desktop-workspace">
        <section className="setup-header">
          <div>
            <p className="eyebrow">Airflow Planner / Engineering workspace</p>
            <h1>Airflow Planner</h1>
            <p>
              Draw the containment first. Drag equipment, set duct paths and power connections, then generate a sizing report when the layout is ready.
            </p>
          </div>
          <div className="setup-header-actions">
            <button className="button primary small" onClick={() => { setQuickForm({ ...projectForm }); setQuickStep(0); }}>Quick setup</button>
            <select aria-label="Saved plans" value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)}>
              <option value="">Saved layouts ({savedPlans.length})</option>
              {savedPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} — {new Date(plan.savedAt).toLocaleDateString()}</option>)}
            </select>
            <button className="button secondary small" onClick={loadNamedPlan}>Open saved</button>
            <button className="button secondary small" onClick={saveNamedPlan}>Save setup</button>
            <button className="button secondary small" onClick={loadDraft}>Load last draft</button>
            <button className="button secondary small" onClick={saveDraft}>Save draft</button>
            <button className="button secondary small" onClick={exportJson}>Export JSON</button>
            <button className="button primary small" onClick={generateReport}>Generate report</button>
          </div>
        </section>

        <div className="mobile-setup-warning">
          <strong>Desktop/tablet recommended.</strong>
          <span> Use a tablet or desktop screen for precise equipment placement and ducting.</span>
        </div>

        <section className="setup-workspace">
          <aside className="setup-panel inventory-panel">
            <div className="panel-heading">
              <span>Inventory</span>
              <strong>{plannerInventoryItems.length} items</strong>
            </div>

            <div className="tool-group tool-grid">
              <button className={`tool-button ${tool === 'select' ? 'active' : ''}`} onClick={() => { setTool('select'); setActiveStart(null); }}>Select / Move</button>
              <button className={`tool-button ${tool === 'wall' ? 'active' : ''}`} onClick={() => { setTool('wall'); setActiveStart(null); }}>Draw Walls</button>
              <button className={`tool-button ${tool === 'door' ? 'active' : ''}`} onClick={() => { setTool('door'); setActiveStart(null); }}>Draw Doors</button>
              <button className={`tool-button ${tool === 'ethernet' ? 'active' : ''}`} onClick={() => { setTool('ethernet'); setActiveStart(null); }}>Ethernet</button>
              <button className={`tool-button ${tool === 'tubing' ? 'active' : ''}`} onClick={() => { setTool('tubing'); setActiveStart(null); }}>Tubing</button>
              <button className={`tool-button ${tool === 'duct' ? 'active' : ''}`} onClick={() => { setTool('duct'); setActiveStart(null); }}>Duct</button>
              <button className={`tool-button ${tool === 'power' ? 'active' : ''}`} onClick={() => { setTool('power'); setActiveStart(null); }}>Local Power</button>
            </div>

            {tool === 'tubing' && (
              <div className="segmented-control" aria-label="Tubing port">
                <button className={tubingPort === 'room' ? 'active' : ''} onClick={() => setTubingPort('room')}>Room</button>
                <button className={tubingPort === 'ref' ? 'active' : ''} onClick={() => setTubingPort('ref')}>Ref</button>
              </div>
            )}

            <div className="duct-builder-card">
              <div>
                <strong>Ducting</strong>
                <small>Create round or square ducting with measurements, then drag it onto the grid.</small>
              </div>
              <button className="button secondary small full" onClick={() => setDuctModalOpen(true)}>+ Add duct</button>
              {pendingDuct && (
                <div className="pending-duct-card" draggable onDragStart={handleDuctDragStart}>
                  <span>{pendingDuct.shape === 'square' ? '▭' : '◯'}</span>
                  <div>
                    <strong>{pendingDuct.shape === 'square' ? 'Square duct' : 'Round duct'}</strong>
                    <small>{pendingDuct.shape === 'square' ? `${pendingDuct.widthIn}"×${pendingDuct.heightIn}"` : `Ø${pendingDuct.diameterIn}"`} · {pendingDuct.lengthFt}ft</small>
                  </div>
                </div>
              )}
            </div>

            <p className="panel-help">Drag products onto the canvas. Sensors and ethernet-capable devices auto-connect to the last ethernet device when possible. Manual ethernet still works the same. ACH sensors auto-create a probe that must stay within 2 ft.</p>

            <div className="inventory-list">
              {plannerInventoryItems.map((item) => (
                <div
                  className={`inventory-card ${item.category?.toLowerCase() || ''}`}
                  draggable
                  key={item.sku}
                  onDragStart={(event) => handleInventoryDragStart(event, item)}
                >
                  <DeviceGraphic catalogItem={item} compact />
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      {item.sku} · {item.category}
                      {Number(item.powerDrawMa) > 0 ? ` · ${item.powerDrawMa}mA` : ''}
                      {item.powerBus ? ' · powered' : ''}
                      {item.powerAccessory ? ' · single-device power' : ''}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <section className="canvas-column">
            <div className="canvas-toolbar">
              <span>{DEFAULT_SCALE_LABEL}</span>
              <strong>{notice}</strong>
              <div>
                <button className="button secondary small" onClick={undoLastLine}>Undo line</button>
                <button className="button secondary small" onClick={clearLayout}>Clear</button>
              </div>
            </div>

            <div
              className={`setup-canvas tool-${tool}`}
              ref={canvasRef}
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleCanvasDrop}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
            >
              <svg className="connection-layer">
                {walls.map((wall) => (
                  <line
                    className="wall-line"
                    key={wall.id}
                    x1={wall.from.x}
                    y1={wall.from.y}
                    x2={wall.to.x}
                    y2={wall.to.y}
                  />
                ))}
                {draftWall && (
                  <line
                    className="wall-line draft"
                    x1={draftWall.from.x}
                    y1={draftWall.from.y}
                    x2={draftWall.to.x}
                    y2={draftWall.to.y}
                  />
                )}
                {doors.map((door) => (
                  <g key={door.id}>
                    <line className="door-line" x1={door.from.x} y1={door.from.y} x2={door.to.x} y2={door.to.y} />
                    <path className="door-swing" d={getDoorSwingPath(door)} />
                  </g>
                ))}
                {draftDoor && (
                  <g>
                    <line className="door-line draft" x1={draftDoor.from.x} y1={draftDoor.from.y} x2={draftDoor.to.x} y2={draftDoor.to.y} />
                    <path className="door-swing draft" d={getDoorSwingPath(draftDoor)} />
                  </g>
                )}
                {connections.map((connection) => {
                  const points = getResolvedConnectionPoints(connection, placedItems);
                  const length = lineLengthFeet(connection, placedItems);
                  return (
                    <g key={connection.id}>
                      {connection.type === 'duct' && (
                        <line
                          className="connection-line duct-shadow"
                          x1={points.from.x}
                          y1={points.from.y}
                          x2={points.to.x}
                          y2={points.to.y}
                        />
                      )}
                      <line
                        className={`connection-line ${connection.type}`}
                        style={connection.type === 'duct' ? { strokeWidth: Math.max(8, Math.min(22, Number(connection.ductShape === 'square' ? connection.heightIn : connection.diameterIn) || 10)) } : undefined}
                        x1={points.from.x}
                        y1={points.from.y}
                        x2={points.to.x}
                        y2={points.to.y}
                      />
                      {connection.type === 'ethernet' && (
                        <>
                          <EthernetTip point={points.from} target={points.to} />
                          <EthernetTip point={points.to} target={points.from} />
                          {connection.auto && (
                            <text
                              className="connection-label ethernet"
                              x={(points.from.x + points.to.x) / 2}
                              y={(points.from.y + points.to.y) / 2 - 8}
                            >
                              AUTO ETH · {length}ft
                            </text>
                          )}
                        </>
                      )}
                      {connection.type === 'tubing' && (
                        <>
                          <circle className="tube-endpoint" cx={points.to.x} cy={points.to.y} r="6" />
                          <text
                            className="connection-label"
                            x={(points.from.x + points.to.x) / 2}
                            y={(points.from.y + points.to.y) / 2 - 8}
                          >
                            {connection.label?.toUpperCase()} · {length}ft
                          </text>
                        </>
                      )}
                      {connection.type === 'duct' && (
                        <>
                          <circle className="duct-endpoint" cx={points.from.x} cy={points.from.y} r="6" />
                          <circle className="duct-endpoint" cx={points.to.x} cy={points.to.y} r="6" />
                          <text
                            className="connection-label duct"
                            x={(points.from.x + points.to.x) / 2}
                            y={(points.from.y + points.to.y) / 2 - 11}
                          >
                            {connection.ductShape === 'square' ? `${connection.widthIn || 12}×${connection.heightIn || 12}in` : `Ø${connection.diameterIn || 10}in`} DUCT · {length}ft
                          </text>
                        </>
                      )}
                      {connection.type === 'power' && (
                        <text
                          className="connection-label power"
                          x={(points.from.x + points.to.x) / 2}
                          y={(points.from.y + points.to.y) / 2 - 8}
                        >
                          PWR
                        </text>
                      )}
                    </g>
                  );
                })}
                {placedItems.filter((item) => item.isProbe).map((probe) => {
                  const parent = placedItems.find((entry) => entry.id === probe.parentId);
                  if (!parent) return null;
                  const from = getPlacedItemEdgeAnchor(parent, getPlacedItemCenter(probe));
                  const to = getPlacedItemEdgeAnchor(probe, getPlacedItemCenter(parent));
                  const length = getProbeLengthFeet(probe, placedItems);
                  return (
                    <g key={`probe-link-${probe.id}`}>
                      <line className="connection-line probe" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                      <text className="connection-label probe" x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 8}>
                        Probe · {length}ft / max {PROBE_MAX_LENGTH_FT}ft
                      </text>
                    </g>
                  );
                })}
              </svg>

              {placedItems.map((item) => {
                const catalogItem = getCatalogForPlacedItem(item);
                const usedPorts = connectionCounts[item.id] || 0;
                const hasItemPowerWarning = powerWarnings.some((warning) => warning.id.includes(item.id));
                const localPowerAttached = locallyPoweredItemIds.has(item.id);
                return (
                  <button
                    className={`placed-item ${selectedId === item.id ? 'selected' : ''} ${catalogItem?.category?.toLowerCase() || ''} ${catalogItem?.powerBus ? 'power-bus' : ''} ${catalogItem?.powerAccessory ? 'power-accessory' : ''} ${item.isProbe ? 'probe' : ''} ${hasItemPowerWarning ? 'power-warning' : ''} ${localPowerAttached ? 'local-powered' : ''}`}
                    key={item.id}
                    style={{ left: item.x, top: item.y, width: item.width, height: item.height }}
                    onPointerDown={(event) => handleItemPointerDown(event, item)}
                    title={catalogItem?.name}
                  >
                    {hasItemPowerWarning && <span className="power-badge" aria-label="Power warning">⚡</span>}
                    <DeviceGraphic
                      catalogItem={catalogItem}
                      placedItem={item}
                      usedPorts={usedPorts}
                      localPowerAttached={localPowerAttached}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="setup-panel details-panel">
            <div className="panel-heading">
              <span>Details</span>
              <strong>{placedItems.length} placed</strong>
            </div>

            {selectedItem && selectedCatalogItem ? (
              <div className="selected-card">
                <p className="eyebrow">Selected item</p>
                <h2>{selectedCatalogItem.name}</h2>
                <dl>
                  <div><dt>SKU</dt><dd>{selectedCatalogItem.sku}</dd></div>
                  <div><dt>Size</dt><dd>{selectedCatalogItem.dimensions.widthIn}&quot; W × {selectedCatalogItem.dimensions.heightIn}&quot; H × {selectedCatalogItem.dimensions.depthIn}&quot; D</dd></div>
                  <div><dt>Mount</dt><dd>{selectedCatalogItem.mount.join(', ')}</dd></div>
                  <div><dt>Ethernet</dt><dd>{selectedItem.isProbe || !selectedCatalogItem.ethernetPorts ? 'None' : `${connectionCounts[selectedItem.id] || 0}/${selectedCatalogItem.ethernetPorts} ports used`}</dd></div>
                  <div><dt>Duct ports</dt><dd>{selectedCatalogItem.ductPorts ? `${selectedCatalogItem.ductPorts} duct endpoints` : selectedItem.isDuct ? 'Duct run' : 'None'}</dd></div>
                  <div><dt>Power draw</dt><dd>{Number(selectedCatalogItem.powerDrawMa) > 0 ? `${selectedCatalogItem.powerDrawMa}mA` : selectedCatalogItem.powerSource ? 'Power source' : selectedCatalogItem.powerAccessory ? 'Local charger' : 'None'}</dd></div>
                  <div><dt>Local power</dt><dd>{selectedPowerInfo?.locallyPowered ? 'PPM4 Charger attached' : selectedCatalogItem.powerAccessory ? 'Provides single-device power' : 'No dedicated charger attached'}</dd></div>
                  <div><dt>Bus status</dt><dd>{selectedItem.isProbe ? `Must stay within ${PROBE_MAX_LENGTH_FT} ft of parent ACH sensor` : selectedPowerInfo ? (selectedPowerInfo.hasPowerBus ? `${selectedPowerInfo.loadMa}mA load · Power Bus present` : `${selectedPowerInfo.loadMa}mA / ${selectedPowerInfo.capacityMa || 0}mA`) : 'Not connected'}</dd></div>
                  <div><dt>Tubing</dt><dd>{selectedCatalogItem.pressureCapable ? 'Room / Ref capable' : 'Not tubing capable'}</dd></div>
                </dl>
                <p>{selectedCatalogItem.description}</p>
                {selectedItem.isDuct && (
                  <div className="selected-duct-editor">
                    <strong>Edit duct</strong>
                    <label>
                      Shape
                      <select value={selectedItem.ductShape} onChange={(event) => updatePlacedDuct(selectedItem.id, { ductShape: event.target.value })}>
                        <option value="round">Round</option>
                        <option value="square">Rectangular</option>
                      </select>
                    </label>
                    {selectedItem.ductShape === 'round' ? (
                      <label>Diameter (in)<input type="number" min="4" value={selectedItem.diameterIn} onChange={(event) => updatePlacedDuct(selectedItem.id, { diameterIn: event.target.value })} /></label>
                    ) : (
                      <div className="duct-inline-grid">
                        <label>Width (in)<input type="number" min="4" value={selectedItem.widthIn} onChange={(event) => updatePlacedDuct(selectedItem.id, { widthIn: event.target.value })} /></label>
                        <label>Height (in)<input type="number" min="4" value={selectedItem.heightIn} onChange={(event) => updatePlacedDuct(selectedItem.id, { heightIn: event.target.value })} /></label>
                      </div>
                    )}
                    <label>Length (ft)<input type="number" min="1" value={selectedItem.lengthFt} onChange={(event) => updatePlacedDuct(selectedItem.id, { lengthFt: event.target.value })} /></label>
                    <small>Changing length or size updates this duct on the drawing immediately.</small>
                  </div>
                )}
                <div className="selected-actions">
                  {!selectedItem.isProbe && <button className="button secondary small" onClick={rotateSelectedItem}>Rotate</button>}
                  <button className="button secondary small danger" onClick={removeSelectedItem}>Remove</button>
                </div>
              </div>
            ) : (
              <div className="empty-details">
                <h2>No item selected</h2>
                <p>Click a placed item to see dimensions, ports, mounting, power draw, and notes.</p>
              </div>
            )}

            <div className="power-card">
              <div className="panel-heading compact">
                <span>Power check</span>
                <strong>{powerWarnings.length ? `${powerWarnings.length} alerts` : 'OK'}</strong>
              </div>

              {powerWarnings.length ? (
                <div className="power-warning-list">
                  {powerWarnings.map((warning) => (
                    <div className={`power-warning-row ${warning.severity}`} key={warning.id}>
                      <b>⚡</b>
                      <div>
                        <strong>{warning.title}</strong>
                        <small>{warning.message}</small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="panel-help">No expansion bus power warnings yet.</p>
              )}
            </div>

            <div className="parts-list-card">
              <div className="panel-heading compact">
                <span>Parts list</span>
                <strong>{partsList.length} lines</strong>
              </div>

              {partsList.length ? (
                <div className="parts-list">
                  {partsList.map((part) => (
                    <div className="part-row" key={part.sku}>
                      <strong>{part.qty}×</strong>
                      <div>
                        <span>{part.name}</span>
                        <small>{part.sku} · {part.category}</small>
                        {part.note && <em>{part.note}</em>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="panel-help">Parts will appear after you place monitors, sensors, cables, or tubing.</p>
              )}
            </div>

            <div className="rules-card">
              <strong>Current rules</strong>
              <ul>
                <li>PPM4 and RPM expansion bus capacity is {MONITOR_EXPANSION_BUS_CAPACITY_MA}mA.</li>
                <li>Power Bus has 2 ethernet ports and powers its chain.</li>
                <li>PPM4 Charger powers one monitor or sensor without adding that device to the bus load.</li>
                <li>Devices above {POWER_RECOMMENDATION_THRESHOLD_MA}mA show a power recommendation unless a Power Bus or charger is present.</li>
                <li>PPM4, RPM, Power Bus, and all sensors have 2 ethernet ports. Chargers and probes do not.</li>
                <li>Tubing can only start from PPM4, RPM, or pressure sensors.</li>
                <li>ACH sensors automatically create a remote probe with a max length of {PROBE_MAX_LENGTH_FT} ft.</li>
                <li>Round and square ducting can be added with measurements and connected to scrubbers or room/exhaust points.</li>
                <li>Scrubber is a placeholder for Abatement air scrubbers until exact model/SKU details are finalized.</li>
              </ul>
            </div>
          </aside>
        </section>

        <section className="system-spec-panel" aria-label="System specification">
          <header className="system-spec-header">
            <div>
              <p className="eyebrow">Plan data / automatically populated</p>
              <h2>Specification from the drawing</h2>
              <p>Dimensions, schedule, duct lengths and electrical checks are recorded as you draw. Review or edit the values before generating a report.</p>
            </div>
            <div className="system-spec-metrics">
              <span><b>{drawingMetrics.lengthFt} × {drawingMetrics.widthFt} ft</b> drawn footprint</span>
              <span><b>{drawingMetrics.volumeFt3.toLocaleString()} ft³</b> room volume</span>
              <span><b>{requiredCfm.toLocaleString()} CFM</b> at {projectForm.targetAch} ACH</span>
              <span><b>{totalDuctFeet} ft</b> total duct</span>
            </div>
          </header>

          <div className="system-spec-grid">
            <section className="spec-card project-spec-card">
              <div className="panel-heading compact"><span>Job & room</span><strong>Editable</strong></div>
              <div className="spec-form-grid">
                <label>Project<input value={projectForm.projectName} onChange={(event) => updateProjectField('projectName', event.target.value)} placeholder="Project name" /></label>
                <label>Customer<input value={projectForm.customer} onChange={(event) => updateProjectField('customer', event.target.value)} placeholder="Customer" /></label>
                <label>Room / area<input value={projectForm.roomName} onChange={(event) => updateProjectField('roomName', event.target.value)} placeholder="Containment A" /></label>
                <label>Ceiling height (ft)<input type="number" min="1" value={projectForm.ceilingHeightFt} onChange={(event) => updateProjectField('ceilingHeightFt', event.target.value)} /></label>
                <label>Room length (ft)<input type="number" min="4" value={projectForm.roomLengthFt || drawingMetrics.lengthFt || ''} onChange={(event) => updateProjectField('roomLengthFt', event.target.value)} /></label>
                <label>Room width (ft)<input type="number" min="4" value={projectForm.roomWidthFt || drawingMetrics.widthFt || ''} onChange={(event) => updateProjectField('roomWidthFt', event.target.value)} /></label>
                <label>Target ACH<input type="number" min="0" step="0.5" value={projectForm.targetAch} onChange={(event) => updateProjectField('targetAch', event.target.value)} /></label>
                <label>Pressure target<input value={projectForm.pressureTarget} onChange={(event) => updateProjectField('pressureTarget', event.target.value)} /></label>
              </div>
              <button className="button secondary small" type="button" onClick={() => drawRoomFromForm()}>Apply room dimensions to drawing</button>
              <label className="spec-notes">Notes<textarea rows="3" value={projectForm.notes} onChange={(event) => updateProjectField('notes', event.target.value)} placeholder="Access, exhaust location, circuits, installation notes…" /></label>
            </section>

            <section className="spec-card">
              <div className="panel-heading compact"><span>Equipment schedule</span><strong>{drawingSchedule.reduce((sum, row) => sum + row.qty, 0)} devices</strong></div>
              <div className="spec-add-row">
                <select value={formAddSku} onChange={(event) => setFormAddSku(event.target.value)}>
                  {plannerInventoryItems.map((item) => <option key={item.sku} value={item.sku}>{item.shortName} · {item.name}</option>)}
                </select>
                <button className="button secondary small" type="button" onClick={() => addEquipmentFromForm()}>Add</button>
              </div>
              {drawingSchedule.length ? drawingSchedule.map((row) => (
                <div className="spec-row equipment-spec-row" key={row.sku}>
                  <b>{row.qty}×</b><span>{row.name}<small>{row.sku}</small></span>
                  <div><button type="button" onClick={() => removeEquipmentFromForm(row.sku)}>−</button><button type="button" onClick={() => addEquipmentFromForm(row.sku)}>+</button></div>
                </div>
              )) : <p className="panel-help">Drag equipment onto the plan and it will appear here.</p>}
              <div className={`spec-status ${powerWarnings.length ? 'warning' : 'ok'}`}>
                <strong>{powerWarnings.length ? `${powerWarnings.length} power issue${powerWarnings.length === 1 ? '' : 's'}` : 'Power layout passes current checks'}</strong>
                <span>{connections.filter((item) => item.type === 'ethernet').length} Ethernet · {connections.filter((item) => item.type === 'tubing').length} tubing · {connections.filter((item) => item.type === 'power').length} local power</span>
              </div>
            </section>

            <section className="spec-card duct-schedule-card">
              <div className="panel-heading compact"><span>Duct schedule</span><strong>{ductItems.length + ductConnections.length} runs</strong></div>
              {ductItems.map((duct, index) => (
                <div className="duct-spec-row" key={duct.id}>
                  <button type="button" onClick={() => setSelectedId(duct.id)}>D{index + 1}</button>
                  <select value={duct.ductShape} onChange={(event) => updatePlacedDuct(duct.id, { ductShape: event.target.value })}><option value="round">Round</option><option value="square">Rectangular</option></select>
                  {duct.ductShape === 'round' ? (
                    <label>Ø <input type="number" min="4" value={duct.diameterIn} onChange={(event) => updatePlacedDuct(duct.id, { diameterIn: event.target.value })} /> in</label>
                  ) : (
                    <label><input type="number" min="4" value={duct.widthIn} onChange={(event) => updatePlacedDuct(duct.id, { widthIn: event.target.value })} /> × <input type="number" min="4" value={duct.heightIn} onChange={(event) => updatePlacedDuct(duct.id, { heightIn: event.target.value })} /> in</label>
                  )}
                  <label><input type="number" min="1" value={duct.lengthFt} onChange={(event) => updatePlacedDuct(duct.id, { lengthFt: event.target.value })} /> ft</label>
                </div>
              ))}
              {ductConnections.map((duct, index) => (
                <div className="duct-spec-row drawn" key={duct.id}>
                  <button type="button">L{index + 1}</button>
                  <select value={duct.ductShape || 'round'} onChange={(event) => updateDrawnDuct(duct.id, { ductShape: event.target.value })}><option value="round">Round</option><option value="square">Rectangular</option></select>
                  {(duct.ductShape || 'round') === 'round' ? (
                    <label>Ø <input type="number" min="4" value={duct.diameterIn || 10} onChange={(event) => updateDrawnDuct(duct.id, { diameterIn: event.target.value })} /> in</label>
                  ) : (
                    <label><input type="number" min="4" value={duct.widthIn || 12} onChange={(event) => updateDrawnDuct(duct.id, { widthIn: event.target.value })} /> × <input type="number" min="4" value={duct.heightIn || 12} onChange={(event) => updateDrawnDuct(duct.id, { heightIn: event.target.value })} /> in</label>
                  )}
                  <label><input type="number" min="1" value={duct.measuredLengthFt} onChange={(event) => updateDrawnDuct(duct.id, { lengthFt: event.target.value })} /> ft</label>
                </div>
              ))}
              {!ductItems.length && !ductConnections.length ? <p className="panel-help">Create a measured duct or draw a duct connection. Its size and length will appear here.</p> : null}
            </section>

            <section className="spec-card">
              <div className="panel-heading compact"><span>Generated parts</span><strong>{partsList.length} lines</strong></div>
              <div className="compact-parts-list">
                {partsList.map((part) => <div className="spec-row" key={part.sku}><b>{part.qty}×</b><span>{part.name}<small>{part.sku} · {part.note || part.category}</small></span></div>)}
                {!partsList.length ? <p className="panel-help">The complete parts list builds itself from the drawing.</p> : null}
              </div>
            </section>
          </div>
        </section>

        <section className="airflow-report-actions" id="airflow-generated-report">
          <div>
            <p className="eyebrow">Engineering output / on demand</p>
            <h2>Airflow and equipment report</h2>
            <p>Recommendations are generated only when you request them. The drawing and form do not automatically change the published result.</p>
          </div>
          <button className="button primary" onClick={generateReport}>Generate report</button>
          {generatedReport && <div className="airflow-report-result">
            <p className="eyebrow">Snapshot generated {generatedReport.createdAt}</p>
            <h3>{generatedReport.cfm.toLocaleString()} CFM estimated minimum</h3>
            <p>{generatedReport.volume.toLocaleString()} ft³ at {generatedReport.ach} ACH. Preliminary airflow before filter loading, duct pressure loss and site verification.</p>
            <div className="airflow-report-options">
              {generatedReport.candidates.map((item) => <article key={item.sku}>
                <strong>{item.qty} × {item.shortName}</strong>
                <span>{item.airflowCfm.toLocaleString()} nominal CFM per unit</span>
                <small>{item.name}</small>
              </article>)}
            </div>
            <p>Drawn scrubbers: {generatedReport.placed.length ? generatedReport.placed.map((row) => row.qty + ' × ' + row.name).join(' · ') : 'None yet'}</p>
            <p className="airflow-report-caution">Not a certified equipment selection. Confirm actual delivered CFM, duct losses, available circuits, negative pressure and project specifications before issue.</p>
            <button className="button secondary" onClick={downloadGeneratedReport}>Download report</button>
          </div>}
        </section>

        {quickStep >= 0 && <div className="technical-modal-backdrop" onMouseDown={() => setQuickStep(-1)}>
          <div className="technical-quick-modal" role="dialog" aria-modal="true" aria-label="Quick setup wizard" onMouseDown={(event) => event.stopPropagation()}>
            <div className="technical-modal-top"><span>QUICK SETUP / {quickStep + 1} OF 4</span><button className="button secondary small" onClick={() => setQuickStep(-1)}>Close</button></div>
            <div className="technical-step-progress"><i style={{width: ((quickStep+1)/4*100)+'%'}} /></div>
            {quickStep === 0 && <div className="technical-step-content">
              <h2>Project context</h2>
              <label>Project name<input autoFocus value={quickForm.projectName} onChange={(e) => setQuickForm((f) => ({...f,projectName:e.target.value}))} placeholder="North Wing containment" /></label>
              <label>Customer / facility<input value={quickForm.customer} onChange={(e) => setQuickForm((f) => ({...f,customer:e.target.value}))} /></label>
              <label>Room / area<input value={quickForm.roomName} onChange={(e) => setQuickForm((f) => ({...f,roomName:e.target.value}))} /></label>
            </div>}
            {quickStep === 1 && <div className="technical-step-content">
              <h2>Room geometry</h2>
              <div className="technical-step-grid">
                {[['roomLengthFt','Length (ft)'],['roomWidthFt','Width (ft)'],['ceilingHeightFt','Ceiling height (ft)']].map(([key,label]) => <label key={key}>{label}<input type="number" min="1" value={quickForm[key] || ''} onChange={(e) => setQuickForm((f) => ({...f,[key]:e.target.value}))} /></label>)}
              </div>
              <p>The wizard draws a rectangular starting boundary. Refine walls, openings and equipment manually afterward.</p>
            </div>}
            {quickStep === 2 && <div className="technical-step-content">
              <h2>Application and operating target</h2>
              <label>Application<select value={quickForm.projectType} onChange={(e) => setQuickForm((f) => ({...f,projectType:e.target.value}))}>{['Healthcare construction','Asbestos abatement','Mold restoration','Industrial dust','General air cleaning'].map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>Hazard<select value={quickForm.hazard} onChange={(e) => setQuickForm((f) => ({...f,hazard:e.target.value}))}>{['Construction dust','Asbestos','Mold spores','General particulates','Other / confirm'].map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>Target ACH<input type="number" min="0.5" step="0.5" value={quickForm.targetAch} onChange={(e) => setQuickForm((f) => ({...f,targetAch:e.target.value}))} /></label>
            </div>}
            {quickStep === 3 && <div className="technical-step-content">
              <h2>Containment conditions</h2>
              <label>Exhaust path<select value={quickForm.exhaust} onChange={(e) => setQuickForm((f) => ({...f,exhaust:e.target.value}))}>{['Outside containment','Recirculation / HEPA','Shared duct system','Not determined'].map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>Pressure target<input value={quickForm.pressureTarget} onChange={(e) => setQuickForm((f) => ({...f,pressureTarget:e.target.value}))} /></label>
              <label>Design notes<textarea value={quickForm.notes} onChange={(e) => setQuickForm((f) => ({...f,notes:e.target.value}))} /></label>
            </div>}
            <div className="technical-modal-actions">
              <button className="button secondary" disabled={quickStep === 0} onClick={() => setQuickStep((s)=>Math.max(0,s-1))}>Back</button>
              {quickStep < 3
                ? <button className="button primary" onClick={() => setQuickStep((s)=>s+1)}>Next</button>
                : <button className="button primary" onClick={applyQuickSetup}>Create drawing</button>}
            </div>
          </div>
        </div>}

        {ductModalOpen && (
          <div className="duct-modal-backdrop" role="presentation" onPointerDown={() => setDuctModalOpen(false)}>
            <div className="duct-modal" role="dialog" aria-modal="true" aria-label="Add duct" onPointerDown={(event) => event.stopPropagation()}>
              <div className="panel-heading compact">
                <span>Add duct</span>
                <button className="button secondary small" onClick={() => setDuctModalOpen(false)}>Close</button>
              </div>
              <div className="segmented-control duct-shape-control" aria-label="Duct shape">
                <button className={ductForm.shape === 'round' ? 'active' : ''} onClick={() => updateDuctFormField('shape', 'round')}>Round</button>
                <button className={ductForm.shape === 'square' ? 'active' : ''} onClick={() => updateDuctFormField('shape', 'square')}>Square</button>
              </div>

              <div className="duct-form-grid">
                {ductForm.shape === 'round' ? (
                  <label>
                    Diameter (in)
                    <input type="number" min="4" value={ductForm.diameterIn} onChange={(event) => updateDuctFormField('diameterIn', event.target.value)} />
                  </label>
                ) : (
                  <>
                    <label>
                      Width (in)
                      <input type="number" min="4" value={ductForm.widthIn} onChange={(event) => updateDuctFormField('widthIn', event.target.value)} />
                    </label>
                    <label>
                      Height (in)
                      <input type="number" min="4" value={ductForm.heightIn} onChange={(event) => updateDuctFormField('heightIn', event.target.value)} />
                    </label>
                  </>
                )}
                <label>
                  Length (ft)
                  <input type="number" min="1" value={ductForm.lengthFt} onChange={(event) => updateDuctFormField('lengthFt', event.target.value)} />
                </label>
              </div>

              <div className="duct-preview-row">
                <span className={ductForm.shape === 'square' ? 'duct-preview square' : 'duct-preview round'} />
                <small>{ductForm.shape === 'square' ? `${ductForm.widthIn}"×${ductForm.heightIn}" square duct` : `Ø${ductForm.diameterIn}" round duct`} · {ductForm.lengthFt}ft long</small>
              </div>

              <button className="button primary full" onClick={createPendingDuct}>Create draggable duct</button>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
