# Marca HST Quest

Logo «gym clásico de Atenas» (aprobado por Stefano el 2 ene 2027,
primero en develop): dos columnas griegas crema como montantes de
la H, con capitel, basa y estrías mínimas, y dos chevrones ámbar
juntos tocándose, delgados y un poco por encima del medio, como
una sola flecha de aventura y progresión. Todos los maestros son
SVG vectoriales en un lienzo de 1024×1024, sin fuentes ni
referencias externas: no se pixelan a ningún tamaño. No
rasterizar salvo donde la plataforma exija PNG. El cristal
(Liquid Glass) es solo para el icono iOS, que el sistema aplica
sobre estas capas planas.

## Variaciones

| Archivo | Uso |
| --- | --- |
| `hst-quest-logo-oscuro.svg` | Full color sobre azul noche: icono principal, favicon, landing, OG y correo. La copia servida en la web es `public/logo.svg` y la fuente de iOS es `resources/icon.svg`, idénticas a esta. |
| `hst-quest-logo-blanco.svg` | Full color sobre fondo blanco o claro, columnas azul noche. |
| `hst-quest-logo-mono-negro.svg` | Monocromo negro sobre blanco: impresión a una tinta. Columnas negras y chevrones en grises (#8a8a8a/#555555) para separarlos por luminancia. |
| `hst-quest-logo-mono-blanco.svg` | Monocromo blanco sobre negro: modo tintado de iOS y fondos oscuros. Columnas blancas y chevrones en grises más oscuros (#bdbdbd/#8a8a8a), para que el tintado los distinga. |

## Geometría

- Lienzo 1024×1024; columnas de x=216 a x=408 y de x=616 a
  x=808 (capitel y basa de 192 de ancho), fuste de 112
  (x=256–368 y x=656–768), de y=192 a y=832.
- Estrías mínimas: tres líneas por columna (x=284/312/340 y
  x=684/712/740), de y=300 a y=724.
- Chevrones juntos tocándose, de 64 de grosor, lados a 45°,
  vértices en (512, 312) y (512, 376), un poco por encima del
  medio; terminan en el centro del fuste: x=312 y x=712.
- En monocromo la separación es por luminancia, sin stroke.

## Colores exactos

- Crema de las columnas: `#fff4e0`
- Chevrón superior: `#ffd23e`
- Chevrón inferior: `#ff8a00`
- Fondo azul noche: `#0b0e1a`
- Columnas sobre blanco: `#14182e`
- Grises monocromo sobre negro: `#bdbdbd` y `#8a8a8a`

Colores planos, sin degradados: aguantan mejor la miniatura, la
impresión y el modo tintado de iOS.

## Regenerar PNG desde el SVG

Solo donde la plataforma lo exige. El favicon PNG 192 y el
apple-touch-icon 180 se generan en cada build web desde
`public/logo.svg` con `scripts/generate-favicon.mjs` (Google Search
exige favicon raster rastreable). Para un PNG suelto, por ejemplo el
icono iOS 1024:

```sh
node -e "require('sharp')('brand/hst-quest-logo-oscuro.svg').resize(1024,1024).png().toFile('hst-quest-icono-ios-1024.png')"
```

Las capas del icono iOS (Icon Composer) se regeneran con
`npm run ios:assets` desde `resources/icon.svg`.
