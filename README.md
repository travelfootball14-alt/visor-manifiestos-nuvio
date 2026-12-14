# Visor de manifiestos para Nuvio

Comprueba el contenido de `manifest.json` de un complemento antes de instalarlo y mira, en el orden declarado, qué catálogos anuncia y cuáles requieren un filtro. Así puedes detectar un campo mal escrito o un catálogo que necesita una búsqueda sin cambiar nada en el televisor. Herramienta independiente: no forma parte de Nuvio, Stremio ni Xperience.

## Cómo probarlo

1. Abre `index.html` en un navegador moderno. El archivo funciona sin conexión, sin cuenta y sin instalar nada.
2. Pulsa **Ejemplo válido** o **Ejemplo con fallos**. Ambos son ficticios.
3. Si tienes un manifiesto que quieres revisar, pega **su contenido JSON**, no el enlace, y pulsa **Revisar JSON**. También puedes elegir **Abrir archivo JSON** para cargar y revisar un archivo local. También funciona Ctrl+Intro (⌘+Intro en macOS). No pegues secretos, claves ni enlaces privados.

Los errores señalan campos ausentes o mal formados. Los avisos indican posibles incoherencias que conviene revisar. «Sin errores en los campos revisados» no significa que el complemento esté certificado ni que funcione en un dispositivo.

## Formato y límites

- Revisa un subconjunto documentado del manifiesto de complementos de Stremio que usa Nuvio: `id`, `name`, `description`, `version`, `types`, `resources` (texto u objeto), `idPrefixes`, `catalogs` y los filtros `catalogs[].extra`. Los campos no contemplados se ignoran. La lista de tipos se deja abierta a extensiones.
- Muestra nombre y versión del complemento, y nombres, tipos y orden de los catálogos declarados, y si cada filtro es opcional u obligatorio. Muestra las opciones declaradas si existen y cuenta las filas mostradas que no requieren filtros. No simula el algoritmo de inicio de Nuvio, dependiente de la versión, los catálogos y los ajustes del perfil.
- No importa ni valida perfiles de Nuvio, copias de Xperience, repositorios de plugins o ajustes de proveedores. No descarga ni instala complementos, no abre enlaces del manifiesto, no comprueba servidores, portadas ni reproducción.
- Admite hasta 256 KiB de JSON. Muestra hasta 60 catálogos, 20 filtros por fila, 10 opciones por filtro y 80 incidencias, con los recuentos cuando alguna lista se recorta.
- No usa almacenamiento local ni envía el JSON a ningún sitio. `index.html` no tiene dependencias de ejecución y su política de contenido impide que el código cargue recursos de red.

## Desarrollo

Con Node.js 22 o posterior, desde la raíz:

```sh
node construir.mjs
node --test
```

`construir.mjs` genera `index.html` y los dos archivos en `ejemplos/`. No hay dependencias que instalar. `src/manifiesto.mjs` contiene las reglas y ejemplos; `src/interfaz.js`, la presentación del informe. Para probar un cambio, reconstruye y abre `index.html`.

Al comunicar un fallo, incluye la versión del navegador y el JSON ficticio más pequeño que lo reproduzca. No adjuntes configuraciones personales ni enlaces con credenciales.

## Fuentes y licencia

La [guía de complementos de Nuvio](https://nuvio.wiki/integrations/addons) describe su uso del protocolo Stremio. Las reglas consultan el [formato del manifiesto de Stremio](https://stremio.github.io/stremio-addon-sdk/api/responses/manifest.html). Véase [procedencia y mantenimiento](docs/procedencia.md).

Licencia propuesta para la primera publicación: Apache-2.0. Véase `LICENSE`.
