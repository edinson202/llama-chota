# Llama, Chota — Archivo vivo de un distrito

**Web publicada:** https://edinson202.github.io/llama-chota/

Archivo digital, editorial e interactivo sobre **Llama**, distrito de la provincia de Chota (Cajamarca, Perú). No existe acta de fundación: hay un rastro documental que comienza en 1572–73. Esta web cuenta lo que las fuentes permiten afirmar y deja a la vista lo que todavía falta.

Este es un proyecto independiente de investigación y memoria; no es una publicación oficial del municipio ni del Estado peruano.

## Qué contiene

- **Portada** con ilustración original en SVG (sol, montañas y llama), datos de identidad y accesos a la historia y al mapa.
- **Antes del acta** — la primera mención documental (AGI, 1572–73) y la leyenda de evidencia: documentado, secundario, tradición y vacío.
- **La palabra** — cinco hipótesis sobre el topónimo *Llama* en pestañas accesibles, con valoración y fuentes.
- **La hebra del tiempo** — 36 eventos entre 1450 y 2025, filtros por era y por evidencia, fichas desplegables con citas y fuentes, e indicador de era.
- **Cotejo de fechas fundacionales** — las cuatro fechas que circulan (1552, 1648, 1653 y 1048) y la ausencia de acta original.
- **El territorio** — mapa SVG propio con el polígono distrital (OSM), seis lugares, zoom, distancia en línea recta, límites referenciales y ficha territorial.
- **Llama en cifras** — serie censal 1940–2025, gráfico accesible, ficha de identidad, superficie en disputa (494,94 vs. 443 km²) e indicadores económicos.
- **Cultura** — fiesta, cerro, puente, palabra y patrimonio; una fotografía verificada de Llama y tres imágenes de contexto regional claramente rotuladas.
- **El archivo abierto** — 72 fuentes registradas (63 con contenido extraído y 9 intentos sin acceso), buscador sin tildes, filtros, citas literales, modal de fuente y descargas.
- **Lo que falta** — ocho vacíos documentales con pistas de archivo, diez preguntas frecuentes y cierre editorial.

## Calidad y accesibilidad

Sin frameworks ni librerías JS externas; HTML semántico, foco visible, menú móvil accesible, modal con trampa de foco, `prefers-reduced-motion`, gráfico con tabla alternativa, imágenes con créditos y licencias, y contraste WCAG AA en los pares de color principales.

Verificado en Chromium a 320–1920 px (móvil y escritorio), sin errores de consola ni desbordes horizontales. Las fuentes, los datos, el polígono y las imágenes son locales; no se carga Google Fonts ni se hacen peticiones `fetch` obligatorias.

## Ver en local

```bash
python3 -m http.server 8770
# abrir http://localhost:8770/
```

También puede abrirse `index.html` directamente; las tipografías están incrustadas para funcionar con `file://`.

## Datos, fuentes y metodología

- **Datos del sitio:** `data/site-data.json` (y su equivalente `data/site-data.js`).
- **Fuentes y citas:** `data/fuentes.json` (72 entradas; `estado: ok/error`).
- **Investigación:** `assets/docs/investigacion.md` y `assets/docs/deep-research.md`.
- **Polígono distrital:** `data/llama_boundary.geojson` (OpenStreetMap, ODbL; no es cartografía oficial).
- **Fecha de actualización:** diciembre de 2026.

Los datos ausentes no se rellenan por inferencia: se muestran como «vacío», «sin documento» o se omiten.

## Créditos

- **Investigación, curaduría y desarrollo:** Hermes Agent + OpenCode, 2026.
- **Fotografía del distrito:** Puente Cumbil — Vladimir Terán Altamirano, CC BY 2.0, Wikimedia Commons.
- **Contexto regional:** Catedral de Chota desde la plaza — LensOfTime, CC BY 4.0; Valle Cochabambino — Municipalidad Distrital de Cochabamba, CC BY-SA 4.0; Las Pampas (San Juan de Licupís) — Giraldo Manay, CC BY-SA 3.0. Todas en Wikimedia Commons.
- **Tipografías:** Fraunces, Instrument Sans e IBM Plex Mono (SIL OFL 1.1).

## Licencia

**Todos los derechos reservados.** No se concede licencia abierta de ningún tipo. Está prohibida la copia, distribución, modificación, reutilización comercial, extracción masiva o uso para entrenamiento de IA sin autorización previa y por escrito. Ver [`LICENSE`](LICENSE) para los términos completos y las excepciones de materiales de terceros (fotografías CC, tipografías OFL, datos OSM y citas de fuentes).
