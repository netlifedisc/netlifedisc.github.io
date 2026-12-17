# NETLIFE DISC

Duelo de discos 1 vs 1 en canchas de Cataluña y Europa. Juego web de código abierto (licencia MIT).

**Jugar:** https://netlifedisc.github.io/

## Modos
- **Online sin cuenta:** uno pulsa *CREAR SALA ONLINE*, pasa el código (o el enlace de invitación) y el otro pulsa *UNIRSE*. Conexión directa entre navegadores (PeerJS).
- **Contra la IA:** fácil, normal o difícil.
- **2 jugadores en el mismo teclado.**
- **Velocidad del disco** de 0 a 100 (en online la elige quien crea la sala).

## Personajes
| Personaje | Habilidad |
|---|---|
| VOLT | Rayo: dash más largo y se recarga el doble de rápido |
| NOVA | Supernova: carga la ultimate un 50% más rápido |
| BRISA | Vendaval: sus tiros con efecto curvan el doble |
| ROCA | Muralla: círculo de atrape un 30% más grande, pero algo más lento |
| CHISPA | Turbo: tiro recto un 18% más rápido y corre más |

## Pistas (todas con la misma cancha y medidas)
Sants, Sants de noche, Barceloneta, Barceloneta de noche, Girona, Girona de noche, Tarragona, París, París de noche, Roma y Roma de noche.

## Controles
WASD / flechas: mover · Q / clic izq.: recto · E / clic der.: vertical · R / rueda: efecto · V / clic izq.+der.: volea · F: ultimate · Espacio / Shift: dash · P o Esc: pausa

Las teclas de cada habilidad se pueden cambiar en ⚙ (ajustes de controles).

## Ejecutar en local
`python3 -m http.server` en esta carpeta y abre http://localhost:8000.

Archivos: `index.html`, `arena.js` (todo el juego), `style.css`, imágenes `.webp`, `peerjs.min.js` (librería de conexión, MIT).
