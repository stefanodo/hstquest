# Marca HST Quest

Logo oficial: una H crema con dos chevrones ámbar que parecen una flecha
de aventura y progresión. Todos los maestros son SVG vectoriales en un
lienzo de 1024×1024, sin fuentes ni referencias externas: no se pixelan
a ningún tamaño. No rasterizar salvo donde la plataforma exija PNG.

## Variaciones

| Archivo | Uso |
| --- | --- |
| `hst-quest-logo-oscuro.svg` | Full color sobre azul noche: icono principal, favicon, landing, OG y correo. La copia servida en la web es `public/logo.svg` y la fuente de iOS es `resources/icon.svg`, idénticas a esta. |
| `hst-quest-logo-blanco.svg` | Full color sobre fondo blanco o claro. |
| `hst-quest-logo-mono-negro.svg` | Monocromo negro sobre blanco: impresión a una tinta. Chevrones con stroke blanco de 8 para separarlos de la H. |
| `hst-quest-logo-mono-blanco.svg` | Monocromo blanco sobre negro: modo tintado de iOS y fondos oscuros. Chevrones con stroke negro de 8. |

## Geometría

- Módulo 64 en lienzo 1024×1024; todo es múltiplo de 64.
- Montantes de 128 de ancho (x=256–384 y x=640–768), de y=192 a y=832.
- Chevrones de 128 de grosor, lados a 45°, vértices en (512, 256) y
  (512, 448), separados por 64.
- Los chevrones terminan en la medianía de cada montante: x=320 y
  x=704, el centro exacto de cada rectángulo.
- En monocromo, stroke de 8 alrededor de cada chevrón (equivale a
  2 px cuando el icono se ve a 256).

## Colores exactos

- Crema de los montantes: `#fff4e0`
- Chevrón superior: `#ffd23e`
- Chevrón inferior: `#ff8a00`
- Fondo azul noche: `#0b0e1a`
- Montantes sobre blanco: `#14182e`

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
