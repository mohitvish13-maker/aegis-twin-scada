import React, { useMemo } from 'react';
import * as THREE from 'three';
import { WAYPOINTS } from '../../utils/navigation/routingGraph.js';

// Creates a thick 3D tube geometry
const createTubeGeometry = (points) => {
  if (!Array.isArray(points) || points.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.1);
  return new THREE.TubeGeometry(curve, 64, 1.5, 8, false); // 1.5 thickness
};

// Gets exact coordinates from your routingGraph and floats them +6.0 on Y axis
const getElevatedWaypoint = (nodeName) => {
  const pos = WAYPOINTS[nodeName]?.position;
  if (!pos) return null;
  return new THREE.Vector3(pos[0], pos[1] + 6.0, pos[2]);
};

export default function EvacuationPath({ telemetryMap }) {
  const isCritical = Object.values(telemetryMap ?? {}).some(entry => entry?.evacuation_required === true);
  
  const pathsToRender = useMemo(() => {
    if (isCritical) {
      // CRISIS MODE: Neon Red Escape Route (Ventilation Alpha -> Center -> East Exit)
      const emergencyPoints = [
        getElevatedWaypoint('zone-3'),
        getElevatedWaypoint('CORNER_NE'),
        getElevatedWaypoint('INT_CENTER'),
        getElevatedWaypoint('INT_NORTH'),
        getElevatedWaypoint('EAST_EXIT')
      ].filter(Boolean);

      return [{ id: 'emergency', points: emergencyPoints, color: '#FF0033', intensity: 5.0 }];
    } else {
      // NOMINAL MODE: Ambient Cyan Routes across your massive map
      const mainGatePoints = [
        getElevatedWaypoint('INT_CENTER'),
        getElevatedWaypoint('INT_SOUTH'),
        getElevatedWaypoint('CORNER_SW'),
        getElevatedWaypoint('MAIN_GATE')
      ].filter(Boolean);

      const eastExitPoints = [
        getElevatedWaypoint('INT_CENTER'),
        getElevatedWaypoint('INT_NORTH'),
        getElevatedWaypoint('EAST_EXIT')
      ].filter(Boolean);

      return [
        { id: 'nom-main', points: mainGatePoints, color: '#00FFFF', intensity: 3.0 },
        { id: 'nom-east', points: eastExitPoints, color: '#00FFFF', intensity: 3.0 }
      ];
    }
  }, [isCritical]);

  return (
    <group>
      {pathsToRender.map((path) => {
        const geometry = createTubeGeometry(path.points);
        if (!geometry) return null;
        return (
          <mesh key={path.id} geometry={geometry} renderOrder={9999}>
            <meshStandardMaterial
              color={path.color}
              emissive={path.color}
              emissiveIntensity={path.intensity}
              transparent
              opacity={0.9}
              depthTest={false} // Forces lines to render ON TOP of all buildings
            />
          </mesh>
        );
      })}
    </group>
  );
}