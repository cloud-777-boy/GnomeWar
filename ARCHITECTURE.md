# 🏗️ GnomeWar Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      GAME SERVER                             │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              EigenSand Physics Engine                   │ │
│  │  ┌──────────────────────────────────────────────────┐  │ │
│  │  │  Chunk-Based World (64x64 chunks)                │  │ │
│  │  │  - Only active chunks simulate                   │  │ │
│  │  │  - Static particle optimization                  │  │ │
│  │  │  - SPH for fluids                                │  │ │
│  │  └──────────────────────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  Game Logic:                                                 │
│  • Player Management (up to 32 players)                      │
│  • Projectile System                                         │
│  • Collision Detection                                       │
│  • Explosion Handling                                        │
└──────────────────┬───────────────────────────────────────────┘
                   │ WebSocket (60 tick/sec)
                   │
    ┌──────────────┼──────────────┐
    │              │              │
┌───▼────┐    ┌───▼────┐    ┌───▼────┐
│ Client │    │ Client │    │ Client │  ... up to 32 clients
│   #1   │    │   #2   │    │   #N   │
└────────┘    └────────┘    └────────┘
```

## Data Flow

### Client → Server
```
User Input
    ↓
[WASD, Space, Click]
    ↓
WebSocket Message
    ↓
Server Input Handler
    ↓
Player Update Queue
```

### Server → Client
```
Physics Update (60 Hz)
    ↓
Active Chunks Updated
    ↓
Player Positions Calculated
    ↓
Visible Chunks Selected (per player)
    ↓
WebSocket Message
    ↓
Client Renderer
```

## EigenSand Engine Pipeline

```
┌─────────────────────────────────────────┐
│  1. Activate Chunks (based on players)  │
│     - 3 chunk radius around each player │
│     - Mark dirty chunks (explosions)    │
└──────────────┬──────────────────────────┘
               ↓
┌─────────────────────────────────────────┐
│  2. Update Active Chunks Only           │
│     For each particle in chunk:         │
│     - Skip if static/air                │
│     - Apply physics rules               │
│     - Update velocities                 │
└──────────────┬──────────────────────────┘
               ↓
┌─────────────────────────────────────────┐
│  3. Particle Simulation                 │
│                                          │
│  Solids (Sand, Dirt, etc):              │
│  - Try fall down                        │
│  - Try fall diagonal                    │
│  - Mark static if settled               │
│                                          │
│  Fluids (Water, Oil, etc):              │
│  - Apply gravity                        │
│  - Try move down                        │
│  - Spread sideways                      │
│  - Density-based stacking               │
└──────────────┬──────────────────────────┘
               ↓
┌─────────────────────────────────────────┐
│  4. Decay Chunk Activity                │
│     - Reduce dirty counter              │
│     - Deactivate if settled             │
└─────────────────────────────────────────┘
```

## Chunk Streaming System

```
Player Position: (800, 400)
Chunk Size: 64x64

┌─────────┬─────────┬─────────┬─────────┬─────────┐
│   ⬜    │   ⬜    │   ⬜    │   ⬜    │   ⬜    │  Inactive
├─────────┼─────────┼─────────┼─────────┼─────────┤
│   ⬜    │   🟦    │   🟦    │   🟦    │   ⬜    │  Active
├─────────┼─────────┼─────────┼─────────┼─────────┤  (near player)
│   ⬜    │   🟦    │   🟢    │   🟦    │   ⬜    │  
├─────────┼─────────┼─────────┼─────────┼─────────┤  🟢 = Player
│   ⬜    │   🟦    │   🟦    │   🟦    │   ⬜    │  🟦 = Active chunk
├─────────┼─────────┼─────────┼─────────┼─────────┤  ⬜ = Inactive
│   ⬜    │   ⬜    │   ⬜    │   ⬜    │   ⬜    │
└─────────┴─────────┴─────────┴─────────┴─────────┘

Each player receives:
- 5x5 grid of chunks = 25 chunks
- Only active chunks simulate physics
- Other chunks are static (zero compute)
```

## Optimization Strategies

### 1. Static Particle Caching
```
Initial State:        After Settling:      Explosion:
 ████████              ████████             ████░░░░
 ██↓↓↓↓██              ████████             ██░░░░░█
 ████↓↓██              ████████             █░░░░░░█
 ████████              ████████  ←static    █░░░░░░█
                       
Moving particles      All marked static    Dynamic again
```

### 2. Chunk Activation
```
Before: All chunks simulate = HIGH CPU
After:  Only near-player chunks = LOW CPU

Chunks Near Players: ~25-100 active
Total World Chunks:  ~1024 chunks
Compute Saved:       90-95%
```

### 3. Material Density System
```
Heavier Sinks:        Lighter Floats:
                      
Water (1.0)           Oil (0.8)
    ↓                     ↑
    ↓                     ↑
Oil (0.8)             Water (1.0)
────────              ────────
  Result: Oil rises, water sinks
```

## Multiplayer Synchronization

```
Time: T0
Server: Player1 moves right, shoots projectile
    ↓ [16ms latency]
Client1: Receives update, renders
Client2: Receives update, renders

Time: T0 + 16ms
Server: Projectile hits terrain, explodes
    ↓ [16ms latency]
All Clients: See explosion simultaneously

Key: Server is ALWAYS source of truth
     No client-side prediction needed
     Deterministic physics = same result everywhere
```

## Performance Characteristics

| Component | Complexity | Notes |
|-----------|-----------|-------|
| Particle Update | O(active_particles) | Only non-static |
| Chunk Selection | O(players × radius²) | 25 chunks per player |
| Collision Detection | O(4) per player | 4 corner checks |
| Explosion | O(radius²) | Circle of destruction |
| Network Update | O(visible_chunks) | 25 chunks per player |

## Memory Layout

```
World Grid: Uint8Array[width × height]
├─ Material IDs (0-255)
└─ 2048 × 1024 = 2MB

Velocity Grid: Int16Array[width × height] × 2
├─ X velocities (fixed-point)
├─ Y velocities (fixed-point)
└─ 2048 × 1024 × 2 × 2 = 8MB

Static Mask: Uint8Array[width × height]
├─ Binary flags (0 = dynamic, 1 = static)
└─ 2048 × 1024 = 2MB

Total Memory: ~12MB for physics
```

## Scalability

Current limits:
- **32 players**: Limited by bandwidth (chunk updates)
- **2048×1024 world**: Limited by memory
- **60 tick rate**: Limited by CPU

To scale up:
- Delta compression for chunks (10x bandwidth reduction)
- Spatial hashing for collisions (100x speedup)
- Multi-threaded chunk updates (4x CPU)
- Increase world size to 4096×2048 or larger

---

**Designed for performance, built for fun!** 🚀
