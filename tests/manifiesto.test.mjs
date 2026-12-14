import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analizar, EJEMPLO, EJEMPLO_CON_FALLOS, LIMITE} from '../src/manifiesto.mjs';
const probar = editar => { const m = JSON.parse(EJEMPLO); editar(m); return analizar(JSON.stringify(m)); };
const en = (r, nivel, campo) => r.incidencias.some(i => i.nivel === nivel && i.campo === campo);

test('ejemplo válido: orden y filtros declarados', () => {
  const r = analizar(EJEMPLO);
  assert.equal(r.errores, 0); assert.equal(r.avisos, 0);
  assert.deepEqual(r.filas.map(f => [f.posicion, f.tipo, f.filtros[0]?.obligatorio]), [[1,'Películas',false],[2,'Series',undefined],[3,'Películas',true]]);
});
test('ejemplo con fallos: campos exactos y aviso separado', () => {
  const r = analizar(EJEMPLO_CON_FALLOS);
  assert.deepEqual([r.errores, r.avisos],[2,1]);
  assert(en(r, 'error','version')); assert(en(r,'aviso','catalogs[1].id')); assert(en(r,'error','catalogs[2].extra[0].isRequired'));
  assert.equal(r.filas[2].filtrosLegibles,false);
});
test('entrada vacía, no textual, JSON inválido y raíz incorrecta', () => {
  assert.equal(analizar(' \n').estado,'vacio');
  for (const x of [null, {}, '{', 'null', '[]', '0', '"texto"']) assert(en(analizar(x),'error','JSON'));
});
test('los enlaces no se abren', () => {
  for (const enlace of ['https://ejemplo.invalid/manifest.json','stremio://ejemplo.invalid/manifest.json']) assert.match(analizar(enlace).incidencias[0].detalle,/solo admite/);
});
test('los límites se miden en bytes UTF-8', () => {
  assert.equal(analizar(' '.repeat(LIMITE)).estado,'vacio');
  assert(analizar('é'.repeat(LIMITE/2+1)).incidencias[0].detalle.includes('256 KiB'));
});
test('campos básicos obligatorios', () => {
  for (const campo of ['id','name','description','version','types','resources','catalogs']) assert(en(probar(m => delete m[campo]),'error',campo));
});
test('versiones semánticas con y sin etiquetas', () => {
  for (const version of ['0.0.0','1.2.3-beta.1+build.05','12.3.4-01x']) assert(!en(probar(m => {m.version=version;}),'error','version'));
  for (const version of ['v1.2.3','1.2','01.0.0','1.2.3-01','1.2.3\n']) assert(en(probar(m => {m.version=version;}),'error','version'));
});
test('recursos en forma de objeto y complementos sin catálogos', () => {
  const r = probar(m => {m.resources=[{name:'stream',types:['series'],idPrefixes:['tt']}];m.catalogs=[];});
  assert.equal(r.errores+r.avisos,0); assert.equal(r.totalDeclarados,0);
  assert(en(probar(m => {m.resources=[{name:'stream'}];}),'error','resources[0].types'));
});
test('catálogos inconsistentes generan avisos, no errores de sintaxis', () => {
  const r = probar(m => {m.resources=['stream'];m.catalogs[0].type='custom';});
  assert.equal(r.errores,0); assert.equal(r.avisos,2); assert.equal(r.filas[0].tipo,'custom');
});
test('mantiene la numeración cuando omite una fila estructuralmente ilegible', () => {
  const r = probar(m => {m.catalogs[1] = null;});
  assert.deepEqual(r.filas.map(f => f.posicion),[1,3]); assert.equal(r.totalDeclarados,3);
});
test('campos libres no se interpretan como código ni nombres heredados', () => {
  const r = probar(m => {m.name='<b>Texto</b>';m.catalogs[0].type='constructor'; m.types.push('constructor'); m.logo='https://ejemplo.invalid/sin-cargar.png';});
  assert.equal(r.complemento.nombre,'<b>Texto</b>'); assert.equal(r.filas[0].tipo,'constructor'); assert.equal(r.errores,0);
});
test('límites de salida sin ocultar el recuento', () => {
  const r = probar(m => {m.catalogs = Array.from({length:200},(_,i) => ({type:'movie',name:'Fila',id:String(i),extra:[{},{}]}));});
  assert.deepEqual([r.totalDeclarados,r.filas.length,r.errores,r.incidencias.length],[200,60,400,80]);
});
test('incluye recursos declarados y palabras de los filtros', () => {
  const r = analizar(EJEMPLO);
  assert.deepEqual(r.complemento.recursos, ['catalog']);
  assert.deepEqual(r.complemento.tipos, ['Películas', 'Series']);
  assert.deepEqual(r.filas[0].filtros[0].opciones, ['Drama', 'Comedia']);
  assert.equal(r.totalSinFiltroObligatorio, 2);
});
test('no permite que opciones muy largas nublen la vista previa', () => {
  const r = probar(m => {m.catalogs[0].extra[0].options = Array.from({length:31},(_,i) => `Opción ${i}`);});
  assert.equal(r.filas[0].filtros[0].opciones.length, 10);
  assert.equal(r.filas[0].filtros[0].opcionesOmitidas, 21);
});
test('detecta filtros repetidos sin inventar un fallo del cliente', () => {
  const r = probar(m => {m.catalogs[0].extra.push({name:'genre'});});
  assert(en(r,'aviso','catalogs[0].extra[1].name'));
  assert.equal(r.errores,0);
});
test('la ruta directa no incluye filas con filtros ilegibles', () => {
  const r = probar(m => {m.catalogs[0].extra = 'genre';});
  assert.equal(r.totalSinFiltroObligatorio, 1);
});
test('un filtro obligatorio oculto por el límite se sigue teniendo en cuenta', () => {
  const r = probar(m => {m.catalogs[0].extra = Array.from({length:23},(_,i) => ({name:`f${i}`,isRequired:i===22}));});
  assert.equal(r.filas[0].filtros.length,20);
  assert.equal(r.filas[0].requiereFiltro,true);
  assert.equal(r.totalSinFiltroObligatorio,1);
});
