// frontend/src/utils/pathfinder.js
import { WAYPOINTS, GRAPH_CONNECTIONS } from './routingGraph';

// Utility to calculate simple Euclidean distance between 3D vectors
const getDistance = (p1, p2) => {
  return Math.sqrt(
    Math.pow(p1[0] - p2[0], 2) +
    Math.pow(p1[1] - p2[1], 2) +
    Math.pow(p1[2] - p2[2], 2)
  );
};

const getPlumeRadius = (telemetryMap) => {
  return Object.values(telemetryMap ?? {}).reduce((maxRadius, telemetry) => {
    const radius = Number(telemetry?.plume_radius ?? 0);
    return Number.isFinite(radius) ? Math.max(maxRadius, radius) : maxRadius;
  }, 0);
};

const getIncidentZone = (telemetryMap) => {
  const incidentTelemetry = Object.values(telemetryMap ?? {}).find((telemetry) => {
    return Number(telemetry?.plume_radius ?? 0) > 0 || telemetry?.structural_collapse || telemetry?.evacuation_required;
  });

  return incidentTelemetry?.target_zone || incidentTelemetry?.zone_id || 'zone-3';
};

const getHazardousNodes = (telemetryMap) => {
  const hazardousNodes = new Set();
  const hazardCenters = Object.values(telemetryMap ?? {}).flatMap((telemetry) => {
    const plumeRadius = Number(telemetry?.plume_radius ?? 0);
    if (!Number.isFinite(plumeRadius) || plumeRadius <= 0) {
      return [];
    }

    const hazardZone = telemetry?.target_zone || telemetry?.zone_id;
    const hazardWaypoint = WAYPOINTS[hazardZone];
    if (!hazardWaypoint) {
      return [];
    }

    return [{ position: hazardWaypoint.position, radius: plumeRadius }];
  });

  Object.entries(WAYPOINTS).forEach(([nodeName, waypoint]) => {
    if (hazardCenters.some(({ position, radius }) => getDistance(waypoint.position, position) <= radius)) {
      hazardousNodes.add(nodeName);
    }
  });

  return hazardousNodes;
};

const isWithinPlume = (nodeName, plumeRadius, hazardZoneNode, hazardousNodes) => {
  if (hazardousNodes.has(nodeName)) {
    return true;
  }

  if (plumeRadius <= 0) {
    return false;
  }

  const waypoint = WAYPOINTS[nodeName];
  const hazardWaypoint = WAYPOINTS[hazardZoneNode];
  if (!waypoint || !hazardWaypoint) {
    return false;
  }

  return getDistance(waypoint.position, hazardWaypoint.position) <= plumeRadius;
};

const getSafeExitNodes = () => {
  return Object.entries(WAYPOINTS)
    .filter(([, waypoint]) => waypoint.type === 'safe')
    .map(([nodeName]) => nodeName);
};

const cloneGraph = (graph) => {
  return Object.fromEntries(
    Object.entries(graph).map(([nodeName, neighbors]) => [nodeName, [...neighbors]])
  );
};

const getNearestRoadIntersection = (incidentZone) => {
  const roadIntersections = ['INT_CENTER', 'INT_NORTH', 'INT_SOUTH'];
  const incidentWaypoint = WAYPOINTS[incidentZone];

  if (!incidentWaypoint) {
    return 'INT_CENTER';
  }

  return roadIntersections.reduce((closestNode, candidateNode) => {
    const closestDistance = getDistance(WAYPOINTS[closestNode].position, incidentWaypoint.position);
    const candidateDistance = getDistance(WAYPOINTS[candidateNode].position, incidentWaypoint.position);
    return candidateDistance < closestDistance ? candidateNode : closestNode;
  }, roadIntersections[0]);
};

const buildActiveGraph = (telemetryMap) => {
  const activeGraph = cloneGraph(GRAPH_CONNECTIONS);
  const incidentTelemetry = Object.values(telemetryMap ?? {}).find((telemetry) => {
    return telemetry?.incident_type === 'EXPLOSION' && telemetry?.target_zone;
  });

  if (!incidentTelemetry) {
    return activeGraph;
  }

  const incidentZone = incidentTelemetry.target_zone;
  const compromisedIntersection = getNearestRoadIntersection(incidentZone);
  const compromisedNodes = new Set([
    compromisedIntersection,
    ...(activeGraph[compromisedIntersection] ?? []),
  ]);

  compromisedNodes.forEach((nodeName) => {
    delete activeGraph[nodeName];
  });

  Object.keys(activeGraph).forEach((nodeName) => {
    activeGraph[nodeName] = activeGraph[nodeName].filter((neighbor) => !compromisedNodes.has(neighbor));
  });

  return activeGraph;
};

const runAStarRoute = (startNode, endNode, telemetryMap, activeGraph, plumeRadius, incidentZone, hazardousNodes) => {
  let distances = {};
  let backtrace = {};
  let pq = [startNode];

  Object.keys(WAYPOINTS).forEach(node => {
    distances[node] = node === startNode ? 0 : Infinity;
  });

  while (pq.length > 0) {
    pq.sort((a, b) => distances[a] - distances[b]);
    let current = pq.shift();

    if (isWithinPlume(current, plumeRadius, incidentZone, hazardousNodes)) {
      continue;
    }

    if (current === endNode) break;

    const neighbors = activeGraph[current] || [];
    neighbors.forEach(neighbor => {
      let edgeWeight = getDistance(WAYPOINTS[current].position, WAYPOINTS[neighbor].position);

      if (isWithinPlume(neighbor, plumeRadius, incidentZone, hazardousNodes)) {
        edgeWeight += 9999;
      }
      
      // Dynamic Risk Inflation: If the telemetry indicates danger, penalize the route
      const neighborData = telemetryMap?.[neighbor];
      if (neighborData?.evacuation_required) {
        edgeWeight += 5000; // Artificially high weight blocks the path completely
      } else if (neighborData?.compound_risk_score > 70) {
        edgeWeight += 200;  // High risk triggers alternate routing considerations
      }

      let alt = distances[current] + edgeWeight;
      if (alt < distances[neighbor]) {
        distances[neighbor] = alt;
        backtrace[neighbor] = current;
        pq.push(neighbor);
      }
    });
  }

  // Compile the path array
  let path = [];
  let lastStep = endNode;
  const totalCost = distances[endNode];

  if (!Number.isFinite(totalCost) || totalCost === Infinity) {
    return null;
  }

  while (lastStep) {
    path.unshift(WAYPOINTS[lastStep].position);
    lastStep = backtrace[lastStep];
  }

  return path.length > 1 ? { gate: endNode, path, cost: totalCost } : null;
};

export function calculateSafestRoute(startNode, telemetryMap) {
  const safeExitNodes = getSafeExitNodes();
  const plumeRadius = getPlumeRadius(telemetryMap);
  const incidentZone = getIncidentZone(telemetryMap);
  const activeGraph = buildActiveGraph(telemetryMap);
  const hazardousNodes = getHazardousNodes(telemetryMap);

  const candidateRoutes = safeExitNodes
    .map((safeExitNode) => runAStarRoute(startNode, safeExitNode, telemetryMap, activeGraph, plumeRadius, incidentZone, hazardousNodes))
    .filter(Boolean)
    .sort((left, right) => left.cost - right.cost);

  return candidateRoutes[0] ?? null;
}