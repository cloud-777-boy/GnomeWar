// Shared constants between client and server
const CONSTANTS = {
  // World
  CHUNK_SIZE: 64,
  WORLD_WIDTH: 2048,
  WORLD_HEIGHT: 1024,
  PIXEL_SIZE: 2,
  
  // Physics
  GRAVITY: 0.5,
  MAX_VELOCITY: 8,
  FRICTION: 0.95,
  
  // Simulation
  TICK_RATE: 60,
  CHUNK_ACTIVATION_RADIUS: 3,
  
  // Players
  MAX_PLAYERS: 32,
  PLAYER_SIZE: 16,
  PLAYER_SPEED: 3,
  PLAYER_JUMP: 8,
  
  // Projectiles
  PROJECTILE_SPEED: 12,
  PROJECTILE_SIZE: 4,
  EXPLOSION_RADIUS: 20,
  PROJECTILE_COOLDOWN: 500,
  
  // Material IDs
  MATERIALS: {
    AIR: 0,
    SAND: 1,
    STONE: 2,
    DIRT: 3,
    GRASS: 4,
    METAL: 5,
    WATER: 6,
    OIL: 7,
    LAVA: 8
  },
  
  // Material properties
  MATERIAL_PROPS: {
    0: { density: 0, color: '#000000', name: 'Air', isFluid: false, isStatic: true },
    1: { density: 2, color: '#f4e4c1', name: 'Sand', isFluid: false, isStatic: false },
    2: { density: 5, color: '#7a7a7a', name: 'Stone', isFluid: false, isStatic: true },
    3: { density: 3, color: '#8b5a2b', name: 'Dirt', isFluid: false, isStatic: false },
    4: { density: 3, color: '#4a7c22', name: 'Grass', isFluid: false, isStatic: false },
    5: { density: 8, color: '#b0b0b0', name: 'Metal', isFluid: false, isStatic: true },
    6: { density: 1, color: '#4a90e2', name: 'Water', isFluid: true, isStatic: false },
    7: { density: 0.8, color: '#3a2a1a', name: 'Oil', isFluid: true, isStatic: false },
    8: { density: 1.5, color: '#ff4500', name: 'Lava', isFluid: true, isStatic: false }
  }
};

// For Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONSTANTS;
}
