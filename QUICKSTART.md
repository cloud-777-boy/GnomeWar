# 🚀 GnomeWar - Quick Start Guide

## For Replit (Recommended)

1. **Go to Replit.com** and create a new Repl
2. **Import from GitHub** or upload this folder
3. **Click "Run"** button
4. **Share your URL** with friends to play together!

That's it! The game will automatically:
- Install dependencies
- Start the server
- Host on your Replit URL

## For Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open browser to http://localhost:3000
```

## Quick Test

Once running:
1. Open the game URL in your browser
2. You should see a gnome wizard spawn
3. Use WASD to move, SPACE to jump
4. Click to shoot exploding projectiles
5. Open another browser window to test multiplayer!

## Multiplayer Testing

- **Single Computer**: Open multiple browser tabs/windows
- **Multiple Computers**: Share your Replit URL with friends
- **Max 32 players** can join simultaneously

## First Launch Checklist

✅ Server starts without errors  
✅ Can connect in browser  
✅ Gnome wizard appears  
✅ Can move with WASD  
✅ Can shoot projectiles  
✅ Explosions destroy terrain  
✅ Multiple players can connect  

## Troubleshooting

**"Server full" error**: 32 players already connected  
**Can't connect**: Check firewall/port 3000  
**Lag/stuttering**: Reduce world size in constants.js  
**No terrain**: Wait for chunks to load (1-2 seconds)  

## Performance Tuning

Edit `shared/constants.js`:
- Reduce `WORLD_WIDTH` and `WORLD_HEIGHT` for better performance
- Increase `CHUNK_SIZE` for fewer chunks (but less detail)
- Reduce `CHUNK_ACTIVATION_RADIUS` to simulate less
- Lower `TICK_RATE` if server is struggling

## Next Steps

- Read the full README.md for architecture details
- Customize materials and physics
- Add new features
- Share with friends and HAVE FUN! 🎮

---

**Need help?** Check the README.md for detailed documentation!
