// frontend/src/utils/navigation/routingGraph.js

export const WAYPOINTS = {
  // Your Exact Intersections & Gates
  "MAIN_GATE":  { position: [-189.57, 5.00, 161.44], type: "safe" },
  "EAST_EXIT":  { position: [125.06, 5.00, -170.06], type: "safe" },
  "INT_CENTER": { position: [-15.20, 5.00, -1.56],   type: "path" },
  "INT_NORTH":  { position: [-21.49, 5.00, -160.20], type: "path" },
  "INT_SOUTH":  { position: [-20.10, 5.00, 70.66],   type: "path" },

  // Synthesized 90-Degree Corners (Forces the path to go AROUND the buildings)
  "CORNER_SW":  { position: [-189.57, 5.00, 70.66],  type: "path" }, // Routes around the bottom-left L-building
  "CORNER_NW":  { position: [-131.64, 5.00, -1.56],  type: "path" }, // Routes from Loading Dock to Center
  "CORNER_NE":  { position: [76.85, 5.00, -1.56],    type: "path" }, // Routes from Ventilation Alpha to Center
  "CORNER_SE":  { position: [82.70, 5.00, 70.66],    type: "path" }, // Routes from Cooling Manifold to South
  "CORNER_N_STORAGE": { position: [-63.69, 5.00, -160.20], type: "path" }, // Routes from Storage to North

  // Your Perfect Hazard Zones 
  "zone-1": { position: [82.70, 5.0, 123.37],   type: "hazard_source" },
  "zone-2": { position: [-63.69, 5.0, -151.15], type: "hazard_source" },
  "zone-3": { position: [76.85, 5.0, -44.11],   type: "hazard_source" },
  "zone-4": { position: [-131.64, 5.0, -73.73], type: "hazard_source" }
};

export const GRAPH_CONNECTIONS = {
  // Exits link to their nearest perimeter corners
  "MAIN_GATE": ["CORNER_SW"], 
  "EAST_EXIT": ["INT_NORTH"],

  // Main Vertical Center Road
  "INT_NORTH": ["EAST_EXIT", "INT_CENTER", "CORNER_N_STORAGE"],
  "INT_CENTER": ["INT_NORTH", "INT_SOUTH", "CORNER_NW", "CORNER_NE"], 
  "INT_SOUTH": ["CORNER_SW", "INT_CENTER", "CORNER_SE"],

  // 90-Degree Corners link back to the main intersections
  "CORNER_SW": ["MAIN_GATE", "INT_SOUTH"],
  "CORNER_NW": ["INT_CENTER", "zone-4"],
  "CORNER_NE": ["INT_CENTER", "zone-3"],
  "CORNER_SE": ["INT_SOUTH", "zone-1"],
  "CORNER_N_STORAGE": ["INT_NORTH", "zone-2"],

  // Hazard Zones only link to their dedicated corners now
  "zone-1": ["CORNER_SE"],
  "zone-2": ["CORNER_N_STORAGE"],
  "zone-3": ["CORNER_NE"],
  "zone-4": ["CORNER_NW"]  
};