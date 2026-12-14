export const LIMITE = 256 * 1024;
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const texto = x => typeof x === 'string' && x.trim().length > 0;
const listaTexto = x => Array.isArray(x) && x.every(texto);
const propio = (o, k) => Object.hasOwn(o, k);
const tiposConocidos = {movie: 'Películas', series: 'Series', tv: 'TV', channel: 'Canales'};
const tipoVisible = t => propio(tiposConocidos, t) ? tiposConocidos[t] : t;
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function analizar(entrada) {
  const informe = { estado: 'resultado', errores: 0, avisos: 0, incidencias: [], complemento: null, filas: [] };
  const anotar = (nivel, campo, detalle) => {
    informe[nivel === 'error' ? 'errores' : 'avisos']++;
    if (informe.incidencias.length < 80) informe.incidencias.push({nivel, campo, detalle});
  };
  const error = (campo, detalle) => anotar('error', campo, detalle);
  const aviso = (campo, detalle) => anotar('aviso', campo, detalle);
  if (typeof entrada !== 'string') { error('JSON', 'Usa texto JSON.'); return informe; }
  if (new TextEncoder().encode(entrada).length > LIMITE) { error('JSON', 'El texto supera 256 KiB. Prueba con un manifiesto más pequeño.'); return informe; }
  const limpio = entrada.trim();
  if (!limpio) { informe.estado = 'vacio'; return informe; }
  if (/^(https?:\/\/|stremio:\/\/)/i.test(limpio)) {
    error('JSON', 'Has pegado un enlace. Este visor solo admite el contenido JSON y nunca abre enlaces.'); return informe;
  }
  let m;
  try { m = JSON.parse(limpio); } catch { error('JSON', 'El JSON no se puede leer. Revisa las comas, las llaves y las comillas dobles.'); return informe; }
  if (!obj(m)) { error('JSON', 'Se esperaba un objeto con campos como id, name y catalogs, no una lista ni un valor suelto.'); return informe; }
  const exigirTexto = (o, clave, ruta = '') => {
    if (!texto(o[clave])) { error(ruta + clave, 'Es obligatorio y debe contener texto.'); return false; }
    return true;
  };
  const opcionalLista = (o, clave, ruta = '') => {
    if (propio(o, clave) && !listaTexto(o[clave])) error(ruta + clave, 'Debe ser una lista de textos no vacíos.');
  };
  for (const campo of ['id', 'name', 'description', 'version']) exigirTexto(m, campo);
  if (texto(m.id) && !/^[^.\s]+(?:\.[^.\s]+)+$/.test(m.id)) aviso('id', 'La documentación describe identificadores separados por puntos, como org.ejemplo.cine.');
  if (texto(m.version) && !semver.test(m.version)) error('version', 'Usa una versión semántica, como 1.2.0 o 1.2.0-beta.1.');
  if (!listaTexto(m.types)) error('types', 'Debe ser una lista de tipos, por ejemplo ["movie", "series"].');
  opcionalLista(m, 'idPrefixes');
  const recursos = new Set();
  if (!Array.isArray(m.resources)) error('resources', 'Debe ser una lista de nombres de recursos u objetos de recurso.');
  else m.resources.forEach((r, i) => {
    const ruta = `resources[${i}]`;
    if (texto(r)) recursos.add(r);
    else if (obj(r)) {
      if (exigirTexto(r, 'name', `${ruta}.`)) recursos.add(r.name);
      if (!listaTexto(r.types)) error(`${ruta}.types`, 'En un recurso declarado como objeto, incluye una lista de tipos.');
      opcionalLista(r, 'idPrefixes', `${ruta}.`);
    } else error(ruta, 'Usa un nombre de recurso o un objeto con name y types.');
  });
  if (texto(m.name)) informe.complemento = {nombre: m.name, version: texto(m.version) ? m.version : null, recursos: [...recursos].slice(0, 12), tipos: listaTexto(m.types) ? m.types.slice(0, 12).map(tipoVisible) : []};
  if (!Array.isArray(m.catalogs)) { error('catalogs', 'Debe ser una lista. Usa [] si el complemento no incluye catálogos.'); return informe; }
  if (m.catalogs.length && Array.isArray(m.resources) && !recursos.has('catalog')) aviso('resources', 'Hay catálogos, pero no se declara el recurso catalog.');
  const vistos = new Map();
  m.catalogs.forEach((c, i) => {
    const ruta = `catalogs[${i}]`;
    if (!obj(c)) { error(ruta, 'Cada catálogo debe ser un objeto.'); return; }
    const id = exigirTexto(c, 'id', `${ruta}.`);
    const nombre = exigirTexto(c, 'name', `${ruta}.`);
    const tipo = exigirTexto(c, 'type', `${ruta}.`);
    if (id) {
      if (vistos.has(c.id)) aviso(`${ruta}.id`, `El identificador se repite en catalogs[${vistos.get(c.id)}].`);
      else vistos.set(c.id, i);
    }
    if (tipo && listaTexto(m.types) && !m.types.includes(c.type)) aviso(`${ruta}.type`, 'El tipo no aparece en la lista principal types.');
    const filtros = [];
    const extraVistos = new Set();
    let filtrosLegibles = true;
    if (propio(c, 'extra') && !Array.isArray(c.extra)) {
      error(`${ruta}.extra`, 'Debe ser una lista de filtros.'); filtrosLegibles = false;
    }
    if (Array.isArray(c.extra)) c.extra.forEach((f, j) => {
      const p = `${ruta}.extra[${j}]`;
      if (!obj(f)) { error(p, 'Cada filtro debe ser un objeto.'); filtrosLegibles = false; return; }
      const fNombre = exigirTexto(f, 'name', `${p}.`);
      if (fNombre) {
        if (extraVistos.has(f.name)) aviso(`${p}.name`, 'Este filtro ya se declara en el mismo catálogo.');
        extraVistos.add(f.name);
      }
      const fValido = !propio(f, 'isRequired') || typeof f.isRequired === 'boolean';
      if (!fValido) error(`${p}.isRequired`, 'Usa true o false, sin comillas.');
      if (!fNombre || !fValido) filtrosLegibles = false;
      opcionalLista(f, 'options', `${p}.`);
      if (propio(f, 'optionsLimit') && (!Number.isInteger(f.optionsLimit) || f.optionsLimit < 1)) aviso(`${p}.optionsLimit`, 'Revisa el límite de opciones: normalmente es un entero positivo.');
      if (fNombre && fValido) filtros.push({ nombre: f.name, obligatorio: f.isRequired === true, opciones: listaTexto(f.options) ? f.options.slice(0, 10) : [], opcionesOmitidas: listaTexto(f.options) ? Math.max(0, f.options.length - 10) : 0 });
    });
    if (id && nombre && tipo && informe.filas.length < 60) informe.filas.push({posicion: i + 1, nombre: c.name, tipo: tipoVisible(c.type), filtros: filtros.slice(0, 20), filtrosOmitidos: Math.max(0, filtros.length - 20), filtrosLegibles, requiereFiltro: filtros.some(k => k.obligatorio)});
  });
  informe.totalDeclarados = m.catalogs.length;
  informe.totalSinFiltroObligatorio = informe.filas.filter(f => f.filtrosLegibles && !f.requiereFiltro).length;
  return informe;
}

export const EJEMPLO = JSON.stringify({
  id: 'org.ejemplo.filmoteca', version: '1.0.0', name: 'Filmoteca de ejemplo',
  description: 'Manifiesto ficticio para probar el visor.', resources: ['catalog'], types: ['movie', 'series'],
  catalogs: [
    {type: 'movie', id: 'clasicos', name: 'Clásicos restaurados', extra: [{name: 'genre', options: ['Drama', 'Comedia']}]},
    {type: 'series', id: 'series-cortas', name: 'Series de una temporada'},
    {type: 'movie', id: 'buscador', name: 'Buscar en la filmoteca', extra: [{name: 'search', isRequired: true}]},
  ],
}, null, 2);
const conFallos = JSON.parse(EJEMPLO);
conFallos.version = 'uno';
conFallos.catalogs[1].id = 'clasicos';
conFallos.catalogs[2].extra[0].isRequired = 'sí';
export const EJEMPLO_CON_FALLOS = JSON.stringify(conFallos, null, 2);
