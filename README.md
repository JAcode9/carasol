# Carasol

> *Carasol*: sitio resguardado del viento donde da el sol.

Recorre con la cámara el borde de los edificios que ves desde tu balcón, terraza o ventana, y Carasol calcula **a qué horas le da el sol directo a ese punto exacto, cada día del año**. Sirve para elegir plantas, colocar una mesa o un panel solar, o saber cómo es en diciembre el piso que visitas en junio.

**Web e instalación:** https://jacode9.github.io/carasol/

**Guía paso a paso:** [GUIA.md](GUIA.md)

| Un lugar | Lo que tapa el sol | Lista |
|---|---|---|
| ![Detalle de un lugar](docs/iphone-lugar.png) | ![Editor del perfil](docs/iphone-horizonte.png) | ![Lista de lugares](docs/iphone-lista.png) |

## Instalar en el iPhone

1. Abre la web en Safari.
2. Pulsa Compartir y elige «Añadir a pantalla de inicio».
3. Abre Carasol desde el icono. Funciona sin conexión.

Es una aplicación web instalable (PWA): no pasa por la App Store ni necesita cuenta de desarrollador. La app instalada guarda sus datos aparte de Safari, así que instálala antes de crear lugares.

## Cómo funciona

- **Escaneo.** Combina giroscopio y brújula para saber hacia dónde apunta la cámara, y registra la altura del horizonte cada 2° de azimut. No usa visión artificial: el borde lo sigues tú con la mira.
- **Ajuste con el sol.** Las brújulas de los móviles se desvían con facilidad. Como la posición del sol se conoce con exactitud, basta apuntar a él para corregir el rumbo, incluso de lo ya trazado.
- **Dos capas.** Edificios por debajo y techo o toldo por encima: un balcón cubierto pierde el sol alto de verano.
- **Cálculo.** Ecuaciones solares de la NOAA, contrastadas en las pruebas con el algoritmo SPA del NREL (pvlib) en 280 instantes de 7 lugares.

## Límites

- Supone cielo despejado; las nubes no se tienen en cuenta.
- La brújula del iPhone señala el norte magnético. En España la diferencia con el geográfico es de alrededor de 1°, pero en otras zonas puede pasar de 10°. El ajuste con el sol lo corrige.
- El recorrido dibujado sobre la cámara es orientativo, porque supone un campo de visión típico. El trazado no depende de él.

## Privacidad

No hay servidor de datos, analítica ni terceros. La ubicación, la cámara y los lugares no salen del dispositivo. Los enlaces compartidos llevan el lugar en el propio enlace, con la posición redondeada a 1 km.

## Servidor web propio

```sh
docker compose up -d --build   # http://localhost:8080
```

Para usar la cámara e instalarla desde otro equipo hace falta HTTPS: pon delante un proxy con certificado (Caddy, Traefik…).

## Desarrollo

Solo hace falta Docker; `tools/dev.sh` ejecuta Node dentro de un contenedor. Con Node 22.12 o posterior, quita ese prefijo.

```sh
tools/dev.sh npm ci
tools/dev.sh npm run typecheck
tools/dev.sh npm test                     # cálculo
tools/dev.sh npm run build
tools/dev.sh npm run e2e                  # iPhone (WebKit), Chrome y Firefox
DOCKER_ARGS="-p 5173:5173" tools/dev.sh npm run dev
```

`src/core` contiene el cálculo, sin interfaz; `src/ui`, las pantallas (Preact). Cada cambio en `main` que pasa todas las pruebas se publica solo.

## Licencia

MIT
