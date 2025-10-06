const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const EigenSandEngine = require('./EigenSandEngine');
const CONSTANTS = require('../shared/constants');

class GameServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocket.Server({ server: this.server });
    
    // Serve static files
    this.app.use(express.static(path.join(__dirname, '../client')));
    this.app.use('/shared', express.static(path.join(__dirname, '../shared')));
    
    // Game state
    this.engine = new EigenSandEngine(CONSTANTS.WORLD_WIDTH, CONSTANTS.WORLD_HEIGHT);
    this.players = new Map();
    this.projectiles = [];
    this.nextPlayerId = 1;
    
    this.setupWebSocket();
    this.startGameLoop();
  }
  
  setupWebSocket() {
    this.wss.on('connection', (ws) => {
      if (this.players.size >= CONSTANTS.MAX_PLAYERS) {
        ws.send(JSON.stringify({ type: 'error', message: 'Server full' }));
        ws.close();
        return;
      }
      
      const playerId = this.nextPlayerId++;
      const spawnX = Math.floor(Math.random() * CONSTANTS.WORLD_WIDTH);
      const spawnY = 100;
      
      const player = {
        id: playerId,
        x: spawnX,
        y: spawnY,
        vx: 0,
        vy: 0,
        health: 100,
        lastShot: 0,
        ws: ws
      };
      
      this.players.set(playerId, player);
      console.log(`Player ${playerId} connected (${this.players.size}/${CONSTANTS.MAX_PLAYERS})`);
      
      // Send initial state
      ws.send(JSON.stringify({
        type: 'init',
        playerId: playerId,
        worldWidth: CONSTANTS.WORLD_WIDTH,
        worldHeight: CONSTANTS.WORLD_HEIGHT
      }));
      
      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data);
          this.handlePlayerMessage(playerId, msg);
        } catch (e) {
          console.error('Invalid message:', e);
        }
      });
      
      ws.on('close', () => {
        this.players.delete(playerId);
        console.log(`Player ${playerId} disconnected (${this.players.size}/${CONSTANTS.MAX_PLAYERS})`);
      });
    });
  }
  
  handlePlayerMessage(playerId, msg) {
    const player = this.players.get(playerId);
    if (!player) return;
    
    switch (msg.type) {
      case 'input':
        player.input = msg.input;
        break;
      
      case 'shoot':
        this.handleShoot(player, msg.targetX, msg.targetY);
        break;
    }
  }
  
  handleShoot(player, targetX, targetY) {
    const now = Date.now();
    if (now - player.lastShot < CONSTANTS.PROJECTILE_COOLDOWN) return;
    
    player.lastShot = now;
    
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist > 0) {
      const projectile = {
        x: player.x,
        y: player.y,
        vx: (dx / dist) * CONSTANTS.PROJECTILE_SPEED,
        vy: (dy / dist) * CONSTANTS.PROJECTILE_SPEED,
        owner: player.id
      };
      
      this.projectiles.push(projectile);
    }
  }
  
  startGameLoop() {
    const tickInterval = 1000 / CONSTANTS.TICK_RATE;
    
    setInterval(() => {
      this.update();
      this.broadcast();
    }, tickInterval);
  }
  
  update() {
    // Update players
    for (const player of this.players.values()) {
      this.updatePlayer(player);
    }
    
    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.x += proj.vx;
      proj.y += proj.vy;
      
      // Check collision with terrain
      const px = Math.floor(proj.x);
      const py = Math.floor(proj.y);
      
      if (this.engine.isSolid(px, py) || 
          px < 0 || px >= CONSTANTS.WORLD_WIDTH || 
          py < 0 || py >= CONSTANTS.WORLD_HEIGHT) {
        this.engine.explode(px, py, CONSTANTS.EXPLOSION_RADIUS);
        this.projectiles.splice(i, 1);
      }
    }
    
    // Update physics with active players
    this.engine.activateChunksNearPlayers(Array.from(this.players.values()));
    this.engine.update();
  }
  
  updatePlayer(player) {
    if (!player.input) return;
    
    const input = player.input;
    
    // Horizontal movement
    if (input.left) player.vx = -CONSTANTS.PLAYER_SPEED;
    else if (input.right) player.vx = CONSTANTS.PLAYER_SPEED;
    else player.vx *= CONSTANTS.FRICTION;
    
    // Gravity
    player.vy += CONSTANTS.GRAVITY;
    
    // Jump
    if (input.up && this.isOnGround(player)) {
      player.vy = -CONSTANTS.PLAYER_JUMP;
    }
    
    // Clamp velocity
    player.vx = Math.max(-CONSTANTS.MAX_VELOCITY, Math.min(CONSTANTS.MAX_VELOCITY, player.vx));
    player.vy = Math.max(-CONSTANTS.MAX_VELOCITY, Math.min(CONSTANTS.MAX_VELOCITY, player.vy));
    
    // Move with collision
    this.movePlayer(player, player.vx, player.vy);
  }
  
  movePlayer(player, dx, dy) {
    // X movement
    const newX = player.x + dx;
    if (!this.checkPlayerCollision(newX, player.y)) {
      player.x = newX;
    } else {
      player.vx = 0;
    }
    
    // Y movement
    const newY = player.y + dy;
    if (!this.checkPlayerCollision(player.x, newY)) {
      player.y = newY;
    } else {
      player.vy = 0;
    }
    
    // Keep in bounds
    player.x = Math.max(CONSTANTS.PLAYER_SIZE, Math.min(CONSTANTS.WORLD_WIDTH - CONSTANTS.PLAYER_SIZE, player.x));
    player.y = Math.max(CONSTANTS.PLAYER_SIZE, Math.min(CONSTANTS.WORLD_HEIGHT - CONSTANTS.PLAYER_SIZE, player.y));
  }
  
  checkPlayerCollision(x, y) {
    const halfSize = CONSTANTS.PLAYER_SIZE / 2;
    const points = [
      { x: x - halfSize, y: y - halfSize },
      { x: x + halfSize, y: y - halfSize },
      { x: x - halfSize, y: y + halfSize },
      { x: x + halfSize, y: y + halfSize }
    ];
    
    for (const point of points) {
      if (this.engine.isSolid(Math.floor(point.x), Math.floor(point.y))) {
        return true;
      }
    }
    return false;
  }
  
  isOnGround(player) {
    return this.checkPlayerCollision(player.x, player.y + 1);
  }
  
  broadcast() {
    // Get visible chunks for each player
    const updates = [];
    
    for (const player of this.players.values()) {
      const centerChunkX = Math.floor(player.x / CONSTANTS.CHUNK_SIZE);
      const centerChunkY = Math.floor(player.y / CONSTANTS.CHUNK_SIZE);
      
      const visibleChunks = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const chunkX = centerChunkX + dx;
          const chunkY = centerChunkY + dy;
          
          if (chunkX >= 0 && chunkX < this.engine.chunksX && 
              chunkY >= 0 && chunkY < this.engine.chunksY) {
            visibleChunks.push({
              x: chunkX,
              y: chunkY,
              data: this.engine.getChunkData(chunkX, chunkY)
            });
          }
        }
      }
      
      const playerData = {
        type: 'update',
        players: Array.from(this.players.values()).map(p => ({
          id: p.id,
          x: p.x,
          y: p.y,
          health: p.health
        })),
        projectiles: this.projectiles.map(p => ({
          x: p.x,
          y: p.y
        })),
        chunks: visibleChunks
      };
      
      if (player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(JSON.stringify(playerData));
      }
    }
  }
  
  start(port = 3000) {
    this.server.listen(port, () => {
      console.log('=================================');
      console.log('    🧙 GNOMEWAR SERVER 🧙');
      console.log('=================================');
      console.log(`Server running on port ${port}`);
      console.log(`Max players: ${CONSTANTS.MAX_PLAYERS}`);
      console.log(`World: ${CONSTANTS.WORLD_WIDTH}x${CONSTANTS.WORLD_HEIGHT}`);
      console.log('=================================');
    });
  }
}

const server = new GameServer();
server.start(process.env.PORT || 3000);
