# Guía de uso de Carasol

Carasol te dice a qué horas le da el sol directo a un punto concreto (un balcón, una terraza, una ventana) cada día del año. Tú le enseñas qué edificios lo tapan y la app calcula el resto.

## Resumen rápido

1. Instala la app en el iPhone desde Safari.
2. Añade un lugar: nombre y ubicación.
3. Escanea con la cámara el borde de los edificios, o dibújalo a mano.
4. Ajusta el rumbo apuntando al sol, si se ve.
5. Guarda y consulta las horas de sol.

## 1. Instalar en el iPhone

1. Abre la dirección de Carasol **en Safari**.
   - Web definitiva: https://jacode9.github.io/carasol/ (funcionará cuando GitHub complete la publicación).
   - Mientras tanto, usa el enlace temporal que tengas. Si sale una página de aviso del servicio de túnel, pulsa **Continue to Site** o **Enter site**.
2. Pulsa **Compartir** (el cuadrado con la flecha hacia arriba). Si no lo ves, está en el menú «…».
3. Elige **Añadir a pantalla de inicio** y confirma.
4. Abre Carasol desde el icono.

Instálala antes de crear lugares: la app instalada guarda sus datos aparte de Safari.

¿Solo quieres echar un vistazo? Pulsa **Ver un ejemplo** en la pantalla inicial.

## 2. Añadir un lugar

<img src="docs/iphone-nuevo.png" alt="Formulario de nuevo lugar" width="280">

1. Pulsa **Añadir un lugar**.
2. Escribe un nombre, por ejemplo «Balcón del salón».
3. Pulsa **Usar mi ubicación** y acepta el permiso, o elige la ciudad más cercana.
4. Pulsa **Continuar**.

## 3. Indicar qué tapa el sol

Hay tres formas. La cámara es la más precisa.

### Con la cámara

<img src="docs/iphone-escanear.png" alt="Pantalla inicial del escaneo" width="280">

1. Ponte en el punto exacto que quieres medir.
2. Pulsa **Escanear con el móvil** y luego **Empezar**. Acepta los permisos de movimiento y cámara.
3. Deja el móvil **plano**, con la pantalla hacia arriba, hasta que se oriente la brújula.
4. Levántalo y coloca la mira central en el borde superior de los edificios.
5. **Mantén pulsado** «Mantén pulsado para trazar» y gira despacio siguiendo ese borde. Puedes soltar, descansar y continuar.
6. Donde haya una pared, sube la mira todo lo que puedas.
7. Si tienes un toldo o un balcón encima, elige **Techo o toldo** y traza también su borde.
8. Si ves el sol, céntralo en la mira y pulsa **Ajustar con el sol**. Corrige los errores de la brújula, incluso en lo ya trazado.
9. Pulsa **Guardar**. El porcentaje indica cuánta vuelta has cubierto; lo que falte se completa de forma aproximada.

> **Cuidado con los ojos:** mira solo la pantalla, nunca directamente al sol.

### A mano

<img src="docs/iphone-horizonte.png" alt="Editor del perfil" width="280">

1. Elige **Edificios** o **Techo o toldo**.
2. Arrastra el dedo o el ratón sobre el cielo para dibujar el perfil. Abajo están los puntos cardinales y a la izquierda la altura en grados.
3. Usa **Deshacer** si te equivocas y pulsa **Guardar** al terminar.

### Con una plantilla

Para un balcón o una ventana en una fachada recta:

1. Elige hacia dónde mira.
2. Ajusta la altura del edificio de enfrente y del techo.
3. Pulsa **Aplicar plantilla** y después **Guardar y ver el sol**.

## 4. Leer los resultados

<img src="docs/iphone-lugar.png" alt="Resultados de un lugar" width="280">

| Zona | Qué muestra |
|---|---|
| Texto grande | Si da el sol ahora y cuándo cambia |
| Vista del cielo | El recorrido del sol: línea amarilla cuando te da, discontinua cuando está tapado |
| Fecha y hora | Cámbialas para ver cualquier otro momento; **Volver a ahora** regresa al presente |
| El año de un vistazo | Cada columna es un día y la altura es la hora. Amarillo: sol; gris: sombra; oscuro: noche. Toca un punto para ir a él |
| Horas de sol por mes | La media diaria de cada mes, también en tabla |
| Para plantas | Qué especies encajan con ese sol |

## 5. Comparar, compartir y guardar copias

- **Comparar:** con dos o más lugares, pulsa **Comparar lugares** en la pantalla inicial.
- **Compartir:** dentro de un lugar, pulsa el icono de arriba a la derecha. El enlace lleva la ubicación redondeada a 1 km.
- **Abrir un enlace recibido:** en la app instalada, pégalo en **Ajustes → Abrir un enlace compartido**.
- **Copia de seguridad:** **Ajustes → Guardar copia**. Se recupera con **Recuperar copia**. Hazla antes de cambiar de móvil o de pasar de un enlace temporal a la web definitiva.

Ajustes es el icono de arriba a la derecha en la pantalla inicial.

## Si algo falla

| Problema | Solución |
|---|---|
| Sin permiso de movimiento | Cierra Carasol del todo, ábrela de nuevo y acepta el permiso |
| No pasa de «Pon el móvil plano» | Aléjate de objetos metálicos e imanes, o pulsa **Saltar y ajustar con el sol** |
| El perfil sale girado | Usa **Ajustar con el sol**, o repite el escaneo lejos de barandillas metálicas |
| «Ahí no debería estar el sol» | Céntralo bien en la mira y prueba otra vez |
| No se puede escanear en el ordenador | Es normal, no tiene sensores: dibuja a mano o usa la plantilla |
| La cámara no funciona | La dirección debe empezar por `https://` |
| No aparecen mis lugares | Cada dirección, y Safari frente a la app instalada, guarda los suyos: usa la copia de seguridad |

## Ten en cuenta

- El cálculo supone cielo despejado; no tiene en cuenta las nubes.
- La cámara no graba nada y tus lugares no salen del dispositivo, salvo que los compartas.
- Una vez cargada, la app funciona sin conexión.

## Arrancarla en tu servidor

Desde la carpeta del proyecto:

```sh
docker compose up -d --build   # abre http://localhost:8080
docker compose down            # la detiene
```

Para usar la cámara desde el iPhone hace falta HTTPS; por `http://` solo funcionan el dibujo a mano y las plantillas.
