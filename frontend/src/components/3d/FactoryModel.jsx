import React from 'react';
import { useGLTF, Html } from '@react-three/drei';
import { WAYPOINTS } from '../../utils/navigation/routingGraph.js';

// The exact spatial coordinates you extracted
const ZONES = [
  { id: 'zone-1', name: 'Primary Cooling Manifold', position: [82.70, 23.75, 123.37] },
  { id: 'zone-2', name: 'Storage Sector', position: [-63.69, 39.42, -151.15] },
  { id: 'zone-3', name: 'Ventilation Alpha', position: [76.85, 21.37, -44.11] },
  { id: 'zone-4', name: 'Loading Dock', position: [-131.64, 17.23, -73.73] }
];

const ZONE_POSITIONS = {
  'zone-1': [10, 0, -15],
  'zone-2': [-12, 0, -8],
  'zone-3': [8, 0, 12],
  'zone-4': [-5, 0, 15],
};

export default function FactoryModel({ telemetryMap, setActiveZone, ...props }) {
  const { scene } = useGLTF('/models/Plant_labeled.glb');

  return (
    <group {...props}>
      <primitive 
        object={scene} 
        scale={1} 
        position={[0, -1.5, 0]} 
        onPointerDown={(e) => {
          // Prevent click from passing through the floor
          e.stopPropagation(); 
          // Print the exact road coordinate to the console
          console.log(`CLICKED ROAD: [${e.point.x.toFixed(2)}, 5.00, ${e.point.z.toFixed(2)}]`);
        }}
      />
      
      {/* SINGLE DISASTER ORIGIN: Render ONE gas sphere at the designated target zone */}
      {(() => {
        const activeDisaster = Object.values(telemetryMap ?? {}).find((entry) => Number(entry?.plume_radius ?? 0) > 0);
        if (!activeDisaster) return null;
        
        const targetZoneId = activeDisaster?.target_zone || activeDisaster?.zone_id;
        
        // FIX: Match exact coordinates from the massive ZONES array, not the tiny fallback object
        const targetZoneObj = ZONES.find(z => z.id === targetZoneId);
        const targetPosition = targetZoneObj ? targetZoneObj.position : null;
        
        if (!targetPosition) return null;

        const plumeRadius = Number(activeDisaster?.plume_radius ?? 0);
        // FIX: Massively increase the scale of the sphere so it fits the huge map
        const plumeGeometryRadius = plumeRadius * 2.5 + 25; 
        
        return (
          <group position={targetPosition} key={`disaster-sphere-${targetZoneId}`}>
            <mesh renderOrder={999}>
              <sphereGeometry args={[plumeGeometryRadius, 32, 32]} />
              <meshStandardMaterial
                color="#FF0000"
                emissive="#FF0000"
                emissiveIntensity={1.5}
                transparent={true}
                opacity={0.35}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })()}
      
      {/* Map over our 4 zones and attach the AI data to their 3D coordinates */}
      {ZONES.map((zone) => {
        // Extract the specific data for this zone from the global map
        const data = telemetryMap?.[zone.id];
        
        // Find the ONE active disaster
        const activeDisaster = Object.values(telemetryMap ?? {}).find((entry) => Number(entry?.plume_radius ?? 0) > 0);
        const targetZoneId = activeDisaster?.target_zone || activeDisaster?.zone_id;
        
        // ---> THE FIX <---
        const targetZoneObj = ZONES.find(z => z.id === targetZoneId);
        const targetPosition = targetZoneObj ? targetZoneObj.position : [0, 0, 0];
        
        const plumeRadius = Number(activeDisaster?.plume_radius ?? 0);
        
        // PURE 3D GEOMETRY OVERRIDE: Ignore backend evacuation_required flag entirely
        // Critical state is ONLY determined by spatial proximity to the gas leak origin
        
        // Determine if this zone is the disaster target (epicenter of leak)
        const isTargetZone = zone.id === targetZoneId;
        
        // Calculate Euclidean distance from this zone to the leak origin
        // Using X and Z coordinates (Y is vertical, irrelevant for horizontal plume spread)
        const distanceToLeak = Array.isArray(targetPosition)
          ? Math.sqrt(
              Math.pow(zone.position[0] - targetPosition[0], 2) +
              Math.pow(zone.position[2] - targetPosition[2], 2)
            )
          : Infinity;
        
        // Zone is engulfed by gas IF plume radius exists AND zone's distance <= plume radius
        const isEngulfedByGas = (plumeRadius > 0 && distanceToLeak <= plumeRadius);
        
        // CRITICAL STATE: Only true if zone is the target OR physically within the gas sphere
        // Backend evacuation_required flag is completely ignored here
        const shouldEvacuate = zone.id === targetZoneId || (plumeRadius > 0 && distanceToLeak <= plumeRadius);
        
        const aqiLevel = Number(data?.AQI_level ?? 0);
        
        return (
          <group key={zone.id} position={zone.position}>
            <mesh
              renderOrder={1}
              onClick={(e) => {
                e.stopPropagation();
                setActiveZone(zone.id);
              }}
            >
              {/* The glowing orb */}
              <sphereGeometry args={[shouldEvacuate ? 3.5 : 2, 16, 16]} />
              <meshStandardMaterial
                color={shouldEvacuate ? '#ef4444' : '#10b981'}
                emissive={shouldEvacuate ? '#ef4444' : '#10b981'}
                emissiveIntensity={shouldEvacuate ? 2 : 0.5}
                transparent
                opacity={0.8}
              />

              {/* The Holographic UI Tag */}
              <Html position={[0, 5, 0]} center zIndexRange={[100, 0]}>
                <div
                  className={`font-mono text-xs px-3 py-1.5 rounded whitespace-nowrap cursor-pointer transition-all duration-300 ${
                    shouldEvacuate
                      ? 'bg-red-950/90 border-2 border-red-500 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.6)] animate-pulse font-bold'
                      : 'bg-[#09090b]/80 border border-emerald-500/50 text-emerald-400 hover:bg-emerald-900/50'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveZone(zone.id);
                  }}
                >
                  {shouldEvacuate ? `⚠️ EVACUATE: ${zone.name}` : `[ ${zone.name} ]`}
                </div>
              </Html>
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

useGLTF.preload("/models/Plant_labeled.glb");