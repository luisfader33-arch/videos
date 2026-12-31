# Fader Tv Spectrum

Un canal que pasa solo videos musicales con audiospectrum, sin parar: 247 canciones de 17 discos, con su fondo en movimiento y 132 con subtítulos.

Es una página aparte de [Fader TV](https://luisfader31.github.io/fadertv/). Los fondos y los subtítulos están copiados acá; la música se reproduce desde donde ya está publicada, así que esas páginas tienen que seguir en línea.

- `index.html`, `tv.css`, `js/tv.js`: la pantalla, los controles y el audio.
- Página de inicio: un cuadradito por tema, los videoclips primero y después cada disco. Al tocar uno empieza ese tema y sigue la programación de siempre, mezclada; Encender deja que elija el canal. El botón Inicio de los controles la vuelve a abrir sin cortar la música. Las miniaturas están en `escenas/mini/` y las hace `python3 tools/miniaturas.py ../videoclips`; hay que correrlo al sumar un fondo o un videoclip (si falta una, se ve el fondo entero recortado).
- `js/scene.js`: el fondo animado y el espectro.
- `data/catalog.json`: discos, fondos y canciones, en orden. Cada canción lleva su fondo (`scene`), su volumen (`gain`) y dónde termina (`out`).
- `data/fondos.json`: los fondos que están solo acá, cuál va con cada canción y los discos agregados directamente al Spectrum. `tools/build.py` los aplica al catálogo.
- `data/videos.json` y `clips/`: los videoclips. Cada uno reemplaza al fondo animado de la canción con el mismo `src`, con su propio audio, su letra (`subs`) y su duración. Van sin letra fija, porque el canal la pone encima, y con menos de 100 MB, que es el máximo de GitHub. Los nuevos se guardan en el repositorio [videoclips](https://github.com/luisfader/videoclips) y en `video` va su dirección completa, como en «Amore lunare», para que este sitio no siga creciendo. Si el video ya trae la letra dibujada lleva `"fixed": true`; si solo trae dibujado el título, `"whole": true` lo muestra entero y con la letra del canal, y `"titled": true` solo evita que el canal ponga el suyo encima; si su canción no está en el catálogo, `album` dice en qué disco entra. Con `spectrum` (tres colores, de oscuro a claro) el espectro va arriba, en líneas suaves que ondulan y crecen con la música; con `"low": true` esas líneas van abajo, y con `"side": true` va a la izquierda, en hebras verticales que se deshacen en motas, y `hush` dice en qué segundos se apaga para no tapar un texto del video.
- `visualClip`, en una canción de `data/catalog.json`: un video mudo cuyos tramos (`cuts`) tapan el fondo en ciertos momentos, con el espectro y la letra encima. `at` es el segundo de la canción en que entra cada tramo, `from` dónde empieza en el video y `seconds` cuánto dura. Lo usa «Судьба».
- `piano`, en `songOptions` de `data/fondos.json`: muestra arriba a la derecha un piano semitransparente que toca do-si-mi (corchea, corchea y blanca). `at` son los segundos en que empieza cada vez y `eighth`, lo que dura una corchea. Lo usa «Три ноты».
- `waves`, también en `songOptions`: al tocar la pantalla (o hacer clic) se expanden ondas rosas y verdes que curvan la imagen. Lo usa la «Волны любви» instrumental.
- `tears`, en un fondo de `data/fondos.json`: las lágrimas caen y dejan en la mesa un resplandor miel, llueve detrás de la ventana y la vela tiene llama (`js/lagrimas.js`). Está hecho a medida de `lagrimas-vivas`, el fondo de «Misterio en tus lágrimas». `like` nombra un fondo parecido, para que no salgan seguidos.
- `wind`, en un fondo de `data/fondos.json`: nombra la imagen con el pelo y la falda, que se mueven con la brisa sobre el fondo quieto (`js/viento.js`). Está hecho a medida de `abrazo-viento`, el fondo de «Глубина любви», donde Natalia lleva una campera verde claro.
- `tango`, en una canción: `"milonga"` o `"electro"`. Suma los efectos de Radio Tango (`js/tango.js`): una radio antigua que titila, cinta de película vieja al empezar y en cada cambio de ilustración (`sceneSequence`), y reflectores o, en `"electro"`, una bola de espejos. En los fondos `tango-…`, `zone` (centro y radios) y `move` dicen qué se mueve: el fuelle del bandoneón (`bellows`), la pareja (`couple`) o el brillo del vinilo (`vinyl`); `dial` es el lugar de la radio pintada, que se enciende en vez de la dibujada.
- `js/idioma.js`: los textos de la interfaz en español, ruso, italiano e inglés. Al entrar usa el idioma del enlace (`?lang=ru`), el elegido antes o el del navegador; si no es ninguno de los cuatro, inglés. Se cambia en la página de inicio o en la guía. Un texto nuevo lleva su clave en los cuatro. Los títulos y las letras de las canciones no se traducen.
- `js/vistas.js`: las vistas de cada tema, que se ven en la barra y en la guía. Suma una cuando se reprodujeron 10 segundos, y solo en el sitio publicado. La cuenta la lleva [Abacus](https://v2.jasoncameron.dev/abacus), un servicio gratuito externo: un contador se borra si pasa seis meses sin que nadie abra ese tema. Si cambia el `src` de una canción, o el título o el disco de un videoclip sin `src`, su cuenta empieza de cero.
- `subs/`: un verso por línea, `[desde, hasta, texto]` en segundos. Se puede corregir a mano.

Cuando cambie algo en el repo `fadertv`: `python3 tools/build.py ../fadertv`

Para probarla en la compu: `python3 -m http.server 8000` y abrir http://localhost:8000

Teclado: espacio pausa, N siguiente, P anterior, S subtítulos, M silencio, F pantalla completa, G guía, H página de inicio. Con las flechas y Enter se maneja desde un control remoto.

El espectro de cada disco puede llevar sus propios colores: `tones` en `data/fondos.json` (abajo, arriba y fader). «Maschera di Venezia» usa los tonos claros del vestido de Natalia, también en sus videoclips. Antes, «Dell'amore parliamo dopo» tenía las hebras rosas (`"spectrum": ["#c2246f", "#ff6fb1", "#ffdcee"]`) y «I tuoi occhi» el celeste de los ojos (`["#4a68b8", "#5aa6e6", "#cfe8ff"]`).

«Дикий час» incluye sus ocho temas desde `luisfader/luisfadermusica`; cuatro escenas panorámicas propias de Luis y Natasha acompañan las canciones, con movimiento de cámara y espectro en vivo.

«La città triste · Грустный город» incluye los siete temas de Momento musicale y dos de la radio asociados a la novela. Nueve fondos nuevos de Franco y Chiara, con letras en italiano ajustadas a los tiempos de las voces. Las siete del disco usan los textos originales; las dos de radio se transcribieron automáticamente y pueden requerir corrección de palabras o pasajes. «Ragazza della metro», la décima, usa la ilustración del capítulo 1 de la novela, con lluvia en las ventanas del metro, y la letra original con los tiempos de Suno.

«Ladro di cuori» incluye las cuatro canciones de la novela publicadas en `luisfader/luisfadermusica`, con cuatro ilustraciones de la novela como fondos. Las letras de las tres primeras son las del sitio musical; la de «Tu sei il mio segreto» se transcribió automáticamente y puede requerir corrección.

«Radio Tango», «Electrotango» y «Antitango» traen 58 temas propios de Luis de [Radio Tango](https://luisfader.github.io/radiofader/tango/), con seis ilustraciones de esa radio. Quedan afuera la Guardia Vieja y los «Tangos de siempre» (grabaciones de otros), el folklore de «Tradición» con sus ilustraciones, y «Mujer intrigadora», que ya estaba como videoclip y aparece en «Antitango».
