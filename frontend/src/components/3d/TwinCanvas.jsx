import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Stage } from "@react-three/drei";

import FactoryModel from "./FactoryModel";
import EvacuationPath from "./EvacuationPath";

export default function TwinCanvas({ telemetryMap, activeZone, setActiveZone }) {
    return (
        <div style={{ width: "100%", height: "100%"}}>
            <Canvas camera={{ position: [200, 150, 200], fov: 45 }}>
                <ambientLight intensity={0.7} />
                <directionalLight position={[10, 20, 10]} intensity={1.2} />
                <pointLight position={[-10, -10, -10]} intensity={0.5} />
                
                <Suspense fallback={null}>
                    <Stage environment="city" intensity={0.6} adjustCamera={false}>
                        <FactoryModel setActiveZone={setActiveZone} telemetryMap={telemetryMap} />
                        
                        {/* Feed activeZone into startNode so your A* algorithm knows where to begin */}
                        <EvacuationPath telemetryMap={telemetryMap} activeZone={activeZone} />
                    </Stage>
                </Suspense>
                
                <OrbitControls makeDefault maxPolarAngle={Math.PI / 2.1} enablePan enableZoom enableRotate />
            </Canvas>
        </div>
    );
}