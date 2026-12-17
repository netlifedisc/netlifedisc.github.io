# NEON RIFT — Disc Arena

Duelo de discos 1 vs 1 en una cancha de barrio. Juego web de código abierto (licencia MIT).

**Jugar:** https://gerard98vr.github.io/neon-rift/

## Modos
- **Online sin cuenta:** uno pulsa *CREAR SALA ONLINE*, pasa el código (o el enlace de invitación) y el otro pulsa *UNIRSE*. La conexión es directa entre navegadores (PeerJS).
- **Contra la IA:** fácil, normal o difícil.
- **2 jugadores en el mismo teclado.**
- **Velocidad del disco** regulable de 0 a 100 antes de jugar (en online la elige quien crea la sala).

## Controles
WASD / flechas: mover · Q / clic izq.: recto · E / clic der.: vertical · R / rueda: efecto · V / clic izq.+der.: volea · F: ultimate · Espacio / Shift: dash · P o Esc: pausa

## Ejecutar en local
Abre la carpeta con cualquier servidor estático, por ejemplo `python3 -m http.server`, y entra en http://localhost:8000.

Archivos: `index.html` (página), `arena.js` (todo el juego), `style.css`, imágenes `.webp`, `peerjs.min.js` (librería de conexión, MIT).
