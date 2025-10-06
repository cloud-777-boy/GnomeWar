const CONSTANTS = require('../shared/constants');

class EigenSandEngine {
  constructor(worldWidth, worldHeight) {
    this.width = worldWidth;
    this.height = worldHeight;
    this.chunkSize = CONSTANTS.CHUNK_SIZE;
    this.chunksX = Math.ceil(worldWidth / this.chunkSize);
    this.chunksY = Math.ceil(worldHeight / this.chunkSize);
    
    // World grid - material IDs
    this.grid = new Uint8Array(worldWidth * worldHeight);
    
    // Velocity grid for fluids (stored as fixed-point for performance)
    this.velocityX = new Int16Array(worldWidth * worldHeight);
    this.velocityY = new Int16Array(worldWidth * worldHeight);
    
    // Chunk activity tracking
    this.activeChunks = new Set();
    this.chunkDirty = new Uint8Array(this.chunksX * this.chunksY);
    
    // Static particle cache (for O(2) optimization)
    this.staticMask = new Uint8Array(worldWidth * worldHeight);
    
    this.initializeWorld();
  }
  
  initializeWorld() {
    // Generate initial terrain
    for (let x = 0; x < this.width; x++) {
      const groundHeight = Math.floor(this.height * 0.7 + Math.sin(x / 50) * 20);
      
      for (let y = 0; y < this.height; y++) {
        const idx = y * this.width + x;
        
        if (y > groundHeight + 10) {
          this.grid[idx] = CONSTANTS.MATERIALS.STONE;
          this.staticMask[idx] = 1;
        } else if (y > groundHeight + 5) {
          this.grid[idx] = CONSTANTS.MATERIALS.DIRT;
        } else if (y > groundHeight) {
          this.grid[idx] = CONSTANTS.MATERIALS.GRASS;
        } else {
          this.grid[idx] = CONSTANTS.MATERIALS.AIR;
        }
      }
    }
    
    // Add some sand deposits
    for (let i = 0; i < 20; i++) {
      const sx = Math.floor(Math.random() * this.width);
      const sy = Math.floor(Math.random() * this.height * 0.6);
      this.placeCircle(sx, sy, 15, CONSTANTS.MATERIALS.SAND);
    }
  }
  
  placeCircle(cx, cy, radius, material) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            const idx = y * this.width + x;
            this.grid[idx] = material;
            this.staticMask[idx] = 0;
            this.markChunkDirty(x, y);
          }
        }
      }
    }
  }
  
  explode(cx, cy, radius) {
    // Explosion removes terrain
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= radius) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            const idx = y * this.width + x;
            const material = this.grid[idx];
            
            // Can't destroy metal
            if (material !== CONSTANTS.MATERIALS.METAL) {
              this.grid[idx] = CONSTANTS.MATERIALS.AIR;
              this.staticMask[idx] = 0;
              this.markChunkDirty(x, y);
              
              // Scatter particles outward
              if (material !== CONSTANTS.MATERIALS.AIR && Math.random() > 0.7) {
                const angle = Math.atan2(dy, dx);
                const force = (1 - dist / radius) * 5;
                this.velocityX[idx] = Math.floor(Math.cos(angle) * force * 256);
                this.velocityY[idx] = Math.floor(Math.sin(angle) * force * 256);
              }
            }
          }
        }
      }
    }
  }
  
  markChunkDirty(x, y) {
    const chunkX = Math.floor(x / this.chunkSize);
    const chunkY = Math.floor(y / this.chunkSize);
    const chunkIdx = chunkY * this.chunksX + chunkX;
    this.chunkDirty[chunkIdx] = 60; // Active for 60 frames
  }
  
  activateChunksNearPlayers(players) {
    this.activeChunks.clear();
    
    for (const player of players) {
      const centerChunkX = Math.floor(player.x / this.chunkSize);
      const centerChunkY = Math.floor(player.y / this.chunkSize);
      
      for (let dy = -CONSTANTS.CHUNK_ACTIVATION_RADIUS; dy <= CONSTANTS.CHUNK_ACTIVATION_RADIUS; dy++) {
        for (let dx = -CONSTANTS.CHUNK_ACTIVATION_RADIUS; dx <= CONSTANTS.CHUNK_ACTIVATION_RADIUS; dx++) {
          const chunkX = centerChunkX + dx;
          const chunkY = centerChunkY + dy;
          
          if (chunkX >= 0 && chunkX < this.chunksX && chunkY >= 0 && chunkY < this.chunksY) {
            this.activeChunks.add(chunkY * this.chunksX + chunkX);
          }
        }
      }
    }
  }
  
  update() {
    // Decay chunk dirty flags
    for (let i = 0; i < this.chunkDirty.length; i++) {
      if (this.chunkDirty[i] > 0) {
        this.chunkDirty[i]--;
        this.activeChunks.add(i);
      }
    }
    
    // Process only active chunks
    for (const chunkIdx of this.activeChunks) {
      this.updateChunk(chunkIdx);
    }
  }
  
  updateChunk(chunkIdx) {
    const chunkX = chunkIdx % this.chunksX;
    const chunkY = Math.floor(chunkIdx / this.chunksX);
    
    const startX = chunkX * this.chunkSize;
    const startY = chunkY * this.chunkSize;
    const endX = Math.min(startX + this.chunkSize, this.width);
    const endY = Math.min(startY + this.chunkSize, this.height);
    
    // Process in random order to avoid directional bias
    const offset = Math.random() > 0.5 ? 1 : -1;
    
    for (let y = endY - 1; y >= startY; y--) {
      const start = offset > 0 ? startX : endX - 1;
      const end = offset > 0 ? endX : startX - 1;
      
      for (let x = start; offset > 0 ? x < end : x > end; x += offset) {
        const idx = y * this.width + x;
        const material = this.grid[idx];
        
        if (material === CONSTANTS.MATERIALS.AIR || this.staticMask[idx]) continue;
        
        const props = CONSTANTS.MATERIAL_PROPS[material];
        
        if (props.isFluid) {
          this.updateFluid(x, y, idx, material, props);
        } else {
          this.updateSolid(x, y, idx, material, props);
        }
      }
    }
  }
  
  updateSolid(x, y, idx, material, props) {
    // Check if can fall
    if (y < this.height - 1) {
      const belowIdx = (y + 1) * this.width + x;
      const below = this.grid[belowIdx];
      const belowProps = CONSTANTS.MATERIAL_PROPS[below];
      
      // Fall through air or lighter fluids
      if (below === CONSTANTS.MATERIALS.AIR || 
          (belowProps.isFluid && belowProps.density < props.density)) {
        this.swap(idx, belowIdx);
        this.markChunkDirty(x, y);
        return;
      }
      
      // Try diagonal fall
      const dir = Math.random() > 0.5 ? 1 : -1;
      if (x + dir >= 0 && x + dir < this.width) {
        const diagIdx = (y + 1) * this.width + (x + dir);
        const diag = this.grid[diagIdx];
        const diagProps = CONSTANTS.MATERIAL_PROPS[diag];
        
        if (diag === CONSTANTS.MATERIALS.AIR || 
            (diagProps.isFluid && diagProps.density < props.density)) {
          this.swap(idx, diagIdx);
          this.markChunkDirty(x, y);
          return;
        }
      }
    }
    
    // Mark as static if settled
    this.staticMask[idx] = 1;
  }
  
  updateFluid(x, y, idx, material, props) {
    let vx = this.velocityX[idx] / 256;
    let vy = this.velocityY[idx] / 256;
    
    // Apply gravity
    vy += CONSTANTS.GRAVITY;
    
    // Try to move down first
    if (y < this.height - 1) {
      const belowIdx = (y + 1) * this.width + x;
      const below = this.grid[belowIdx];
      
      if (below === CONSTANTS.MATERIALS.AIR || 
          (CONSTANTS.MATERIAL_PROPS[below].density < props.density)) {
        this.swap(idx, belowIdx);
        this.velocityX[belowIdx] = this.velocityX[idx];
        this.velocityY[belowIdx] = Math.floor(vy * 256);
        this.velocityX[idx] = 0;
        this.velocityY[idx] = 0;
        this.markChunkDirty(x, y);
        return;
      }
    }
    
    // Spread sideways
    const dir = Math.random() > 0.5 ? 1 : -1;
    if (x + dir >= 0 && x + dir < this.width) {
      const sideIdx = y * this.width + (x + dir);
      const side = this.grid[sideIdx];
      
      if (side === CONSTANTS.MATERIALS.AIR) {
        this.swap(idx, sideIdx);
        this.markChunkDirty(x, y);
        return;
      }
    }
    
    // Reset velocity if stuck
    this.velocityX[idx] = 0;
    this.velocityY[idx] = 0;
  }
  
  swap(idx1, idx2) {
    const temp = this.grid[idx1];
    this.grid[idx1] = this.grid[idx2];
    this.grid[idx2] = temp;
    
    this.staticMask[idx1] = 0;
    this.staticMask[idx2] = 0;
  }
  
  getChunkData(chunkX, chunkY) {
    const startX = chunkX * this.chunkSize;
    const startY = chunkY * this.chunkSize;
    const endX = Math.min(startX + this.chunkSize, this.width);
    const endY = Math.min(startY + this.chunkSize, this.height);
    
    const data = [];
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        data.push(this.grid[y * this.width + x]);
      }
    }
    return data;
  }
  
  isSolid(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return true;
    return this.grid[y * this.width + x] !== CONSTANTS.MATERIALS.AIR;
  }
}

module.exports = EigenSandEngine;
