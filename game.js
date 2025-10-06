class GnomeWarClient {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.minimap = document.getElementById('minimap');
    this.minimapCtx = this.minimap.getContext('2d');
    
    // Set canvas size
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    
    // Game state
    this.playerId = null;
    this.players = [];
    this.projectiles = [];
    this.chunks = new Map();
    this.worldWidth = 0;
    this.worldHeight = 0;
    
    // Camera
    this.cameraX = 0;
    this.cameraY = 0;
    
    // Input
    this.input = {
      left: false,
      right: false,
      up: false,
      down: false
    };
    this.mouseX = 0;
    this.mouseY = 0;
    
    // Performance
    this.lastFrame = Date.now();
    this.fps = 60;
    
    this.setupInput();
    this.connect();
  }
  
  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  
  setupInput() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') this.input.left = true;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') this.input.right = true;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp' || e.key === ' ') this.input.up = true;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') this.input.down = true;
      this.sendInput();
    });
    
    window.addEventListener('keyup', (e) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') this.input.left = false;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') this.input.right = false;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp' || e.key === ' ') this.input.up = false;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') this.input.down = false;
      this.sendInput();
    });
    
    // Mouse
    this.canvas.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    });
    
    this.canvas.addEventListener('click', (e) => {
      const worldX = this.cameraX + e.clientX;
      const worldY = this.cameraY + e.clientY;
      this.shoot(worldX, worldY);
    });
  }
  
  connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    this.ws = new WebSocket(wsUrl);
    
    this.ws.onopen = () => {
      console.log('Connected to server');
    };
    
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      this.handleMessage(msg);
    };
    
    this.ws.onclose = () => {
      console.log('Disconnected from server');
      document.getElementById('loading').innerHTML = '<div class="spinner"></div><div>Disconnected. Refresh to reconnect.</div>';
      document.getElementById('loading').style.display = 'block';
    };
    
    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }
  
  handleMessage(msg) {
    switch (msg.type) {
      case 'init':
        this.playerId = msg.playerId;
        this.worldWidth = msg.worldWidth;
        this.worldHeight = msg.worldHeight;
        document.getElementById('loading').style.display = 'none';
        document.getElementById('ui').style.display = 'block';
        document.getElementById('controls').style.display = 'block';
        this.startGameLoop();
        break;
      
      case 'update':
        this.players = msg.players;
        this.projectiles = msg.projectiles;
        
        // Update chunks
        for (const chunk of msg.chunks) {
          const key = `${chunk.x},${chunk.y}`;
          this.chunks.set(key, chunk);
        }
        
        // Update UI
        document.getElementById('playerCount').textContent = this.players.length;
        const me = this.players.find(p => p.id === this.playerId);
        if (me) {
          document.getElementById('health').textContent = me.health;
        }
        break;
      
      case 'error':
        alert(msg.message);
        break;
    }
  }
  
  sendInput() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'input',
        input: this.input
      }));
    }
  }
  
  shoot(targetX, targetY) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'shoot',
        targetX: targetX,
        targetY: targetY
      }));
    }
  }
  
  startGameLoop() {
    const loop = () => {
      this.update();
      this.render();
      requestAnimationFrame(loop);
    };
    loop();
  }
  
  update() {
    // Update camera to follow player
    const me = this.players.find(p => p.id === this.playerId);
    if (me) {
      this.cameraX = me.x - this.canvas.width / 2;
      this.cameraY = me.y - this.canvas.height / 2;
      
      // Clamp camera
      this.cameraX = Math.max(0, Math.min(this.worldWidth - this.canvas.width, this.cameraX));
      this.cameraY = Math.max(0, Math.min(this.worldHeight - this.canvas.height, this.cameraY));
    }
    
    // Update FPS
    const now = Date.now();
    this.fps = Math.round(1000 / (now - this.lastFrame));
    this.lastFrame = now;
    document.getElementById('fps').textContent = this.fps;
  }
  
  render() {
    // Clear
    this.ctx.fillStyle = '#0f0f1e';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Render terrain
    this.renderTerrain();
    
    // Render projectiles
    for (const proj of this.projectiles) {
      const screenX = proj.x - this.cameraX;
      const screenY = proj.y - this.cameraY;
      
      // Spell effect
      this.ctx.save();
      this.ctx.shadowBlur = 20;
      this.ctx.shadowColor = '#ff00ff';
      this.ctx.fillStyle = '#ff00ff';
      this.ctx.beginPath();
      this.ctx.arc(screenX, screenY, CONSTANTS.PROJECTILE_SIZE, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Trail
      this.ctx.fillStyle = 'rgba(255, 0, 255, 0.5)';
      this.ctx.beginPath();
      this.ctx.arc(screenX - proj.vx * 2, screenY - proj.vy * 2, CONSTANTS.PROJECTILE_SIZE * 0.5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    }
    
    // Render players
    for (const player of this.players) {
      const screenX = player.x - this.cameraX;
      const screenY = player.y - this.cameraY;
      
      const isMe = player.id === this.playerId;
      
      // Gnome body
      this.ctx.fillStyle = isMe ? '#4ecdc4' : '#e74c3c';
      this.ctx.fillRect(
        screenX - CONSTANTS.PLAYER_SIZE / 2,
        screenY - CONSTANTS.PLAYER_SIZE / 2,
        CONSTANTS.PLAYER_SIZE,
        CONSTANTS.PLAYER_SIZE
      );
      
      // Hat
      this.ctx.fillStyle = '#9b59b6';
      this.ctx.beginPath();
      this.ctx.moveTo(screenX - CONSTANTS.PLAYER_SIZE / 2, screenY - CONSTANTS.PLAYER_SIZE / 2);
      this.ctx.lineTo(screenX, screenY - CONSTANTS.PLAYER_SIZE);
      this.ctx.lineTo(screenX + CONSTANTS.PLAYER_SIZE / 2, screenY - CONSTANTS.PLAYER_SIZE / 2);
      this.ctx.fill();
      
      // Health bar
      const barWidth = CONSTANTS.PLAYER_SIZE;
      const barHeight = 4;
      const barY = screenY - CONSTANTS.PLAYER_SIZE / 2 - 10;
      
      this.ctx.fillStyle = '#222';
      this.ctx.fillRect(screenX - barWidth / 2, barY, barWidth, barHeight);
      
      this.ctx.fillStyle = player.health > 50 ? '#2ecc71' : '#e74c3c';
      this.ctx.fillRect(screenX - barWidth / 2, barY, barWidth * (player.health / 100), barHeight);
      
      // Player ID
      this.ctx.fillStyle = '#fff';
      this.ctx.font = '10px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(`P${player.id}`, screenX, screenY + CONSTANTS.PLAYER_SIZE);
    }
    
    // Render crosshair
    const me = this.players.find(p => p.id === this.playerId);
    if (me) {
      const crosshairSize = 10;
      this.ctx.strokeStyle = '#ff00ff';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(this.mouseX - crosshairSize, this.mouseY);
      this.ctx.lineTo(this.mouseX + crosshairSize, this.mouseY);
      this.ctx.moveTo(this.mouseX, this.mouseY - crosshairSize);
      this.ctx.lineTo(this.mouseX, this.mouseY + crosshairSize);
      this.ctx.stroke();
    }
    
    // Render minimap
    this.renderMinimap();
  }
  
  renderTerrain() {
    const pixelSize = CONSTANTS.PIXEL_SIZE;
    
    for (const [key, chunk] of this.chunks.entries()) {
      const [chunkX, chunkY] = key.split(',').map(Number);
      const startX = chunkX * CONSTANTS.CHUNK_SIZE;
      const startY = chunkY * CONSTANTS.CHUNK_SIZE;
      
      for (let y = 0; y < CONSTANTS.CHUNK_SIZE; y++) {
        for (let x = 0; x < CONSTANTS.CHUNK_SIZE; x++) {
          const idx = y * CONSTANTS.CHUNK_SIZE + x;
          const material = chunk.data[idx];
          
          if (material === CONSTANTS.MATERIALS.AIR) continue;
          
          const worldX = startX + x;
          const worldY = startY + y;
          const screenX = worldX - this.cameraX;
          const screenY = worldY - this.cameraY;
          
          if (screenX < -pixelSize || screenX > this.canvas.width + pixelSize ||
              screenY < -pixelSize || screenY > this.canvas.height + pixelSize) {
            continue;
          }
          
          const props = CONSTANTS.MATERIAL_PROPS[material];
          this.ctx.fillStyle = props.color;
          this.ctx.fillRect(screenX, screenY, pixelSize, pixelSize);
        }
      }
    }
  }
  
  renderMinimap() {
    const ctx = this.minimapCtx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    
    // Clear
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    
    // Draw players
    for (const player of this.players) {
      const x = (player.x / this.worldWidth) * w;
      const y = (player.y / this.worldHeight) * h;
      
      ctx.fillStyle = player.id === this.playerId ? '#4ecdc4' : '#e74c3c';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    
    // Draw camera bounds
    const camX = (this.cameraX / this.worldWidth) * w;
    const camY = (this.cameraY / this.worldHeight) * h;
    const camW = (this.canvas.width / this.worldWidth) * w;
    const camH = (this.canvas.height / this.worldHeight) * h;
    
    ctx.strokeStyle = '#4ecdc4';
    ctx.lineWidth = 1;
    ctx.strokeRect(camX, camY, camW, camH);
  }
}

// Start the game when page loads
window.addEventListener('DOMContentLoaded', () => {
  new GnomeWarClient();
});
