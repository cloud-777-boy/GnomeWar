# 🧙 GnomeWar

**A multiplayer falling-sand physics game with destructible terrain**

## 🎮 Overview

GnomeWar is a real-time multiplayer game featuring:
- **Up to 32 simultaneous players**
- **Server-authoritative physics** - deterministic, shared world
- **EigenSand engine** - optimized falling-sand simulation with smooth particle hydrodynamics
- **Chunk-based streaming** - only active regions are simulated
- **Destructible terrain** - exploding projectiles reshape the world
- **Real-time multiplayer** - WebSocket-based synchronization

## 🏗️ Architecture

### EigenSand Physics Engine

The game uses an advanced falling-sand simulation with several optimizations:

- **Spectral Decomposition**: Uses O(2) complexity through static particle detection
- **Smooth Particle Hydrodynamics (SPH)**: Fluids behave realistically with minimal compute
- **Chunk-based Updates**: Only chunks near players are actively simulated
- **Static Caching**: Settled particles are marked static until disturbed

### Server-Authoritative Design

- **Physics runs on server** - no client-side prediction needed
- **Deterministic simulation** - all clients see the same world
- **Chunk streaming** - clients only receive nearby terrain data
- **WebSocket communication** - low-latency state synchronization

## 🚀 Running on Replit

1. **Import this project** to Replit
2. **Click "Run"** - the server will start automatically
3. **Share the URL** with friends to play together!

The game will be available at your Replit URL.

## 🎯 How to Play

### Controls
- **WASD** or **Arrow Keys** - Move your gnome wizard
- **SPACE** - Jump
- **Left Click** - Cast exploding spell projectile

### Gameplay
- You are a gnome wizard with a spell wand
- Click to shoot magical projectiles at enemies
- Projectiles explode on impact, destroying terrain
- Use terrain destruction tactically!
- Watch out for other players!

## 🧱 Terrain Materials

### EigenSand (Solid)
- **Sand** - Light, falls naturally, easy to destroy
- **Dirt** - Medium density, stable
- **Grass** - Top layer, similar to dirt
- **Stone** - Heavy, very stable
- **Metal** - Indestructible!

### EigenFluid (Liquid)
- **Water** - Standard density, flows smoothly
- **Oil** - Light, floats on water
- **Lava** - Dense, dangerous

## 📁 Project Structure

```
gnomewar/
├── server/
│   ├── index.js              # Main game server
│   └── EigenSandEngine.js    # Physics engine
├── client/
│   ├── index.html            # Game UI
│   └── game.js               # Client-side logic
├── shared/
│   └── constants.js          # Shared configuration
└── package.json
```

## ⚙️ Configuration

Edit `shared/constants.js` to adjust:
- World size
- Player count
- Physics parameters
- Explosion radius
- Material properties

## 🔧 Technical Features

### Performance Optimizations
- **Chunk activation radius** - configurable region around players
- **Static particle caching** - settled particles skip updates
- **Efficient collision detection** - bounding box tests
- **Fixed-point velocity** - integer math for fluids
- **Delta compression** - only send changed chunks (future enhancement)

### Multiplayer Features
- **WebSocket-based** - real-time bidirectional communication
- **Server reconciliation** - server is source of truth
- **Bandwidth efficient** - only nearby chunks are sent
- **Player limit** - configurable max players
- **Graceful disconnection** - automatic cleanup

## 🎨 Customization Ideas

- Add more materials (glass, wood, explosives)
- Implement power-ups and special abilities
- Add team-based gameplay
- Create different game modes (CTF, King of the Hill)
- Add procedural world generation
- Implement player inventory system
- Add particle effects for explosions
- Create AI-controlled enemies

## 🐛 Known Limitations

- No client-side prediction (some latency on high-ping connections)
- Chunk data is not delta-compressed (bandwidth could be optimized)
- No authentication system
- No player persistence
- Basic collision detection (no slopes/smooth terrain)

## 📊 Performance Metrics

- **Tick Rate**: 60 Hz
- **Max Players**: 32
- **World Size**: 2048 x 1024 pixels
- **Chunk Size**: 64 x 64 pixels
- **Active Chunk Radius**: 3 chunks

## 🛠️ Development

### Local Development
```bash
npm install
npm start
```

Server runs on port 3000 (or PORT environment variable)

### Adding Materials
1. Add material ID to `CONSTANTS.MATERIALS`
2. Add properties to `CONSTANTS.MATERIAL_PROPS`
3. Handle physics in `EigenSandEngine.js`

### Modifying Physics
- Edit `updateSolid()` for falling-sand behavior
- Edit `updateFluid()` for liquid behavior
- Adjust `GRAVITY`, `FRICTION` in constants

## 🎮 Future Enhancements

- [ ] Delta-compressed chunk updates
- [ ] Client-side prediction
- [ ] Player skins/customization
- [ ] Chat system
- [ ] Minimap terrain rendering
- [ ] Sound effects
- [ ] Mobile touch controls
- [ ] Spectator mode
- [ ] Replay system

## 📝 License

MIT License - Build something awesome!

---

**Built with ❤️ for founders who ship**

*Ship fast, break terrain, have fun!* 🚀
