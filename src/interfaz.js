const editor = document.querySelector('#json');
const estado = document.querySelector('#estado');
const salida = document.querySelector('#salida');
const filtrosNombre = new Map([['search','Búsqueda'],['genre','Género'],['skip','Paginación']]);
let revisado = '';
let carga = 0;
const mensaje = document.querySelector('#archivoError');
function errorArchivo(s = '') { mensaje.textContent = s; mensaje.hidden = !s; }
function elemento(etiqueta, texto, clase) {
  const nodo = document.createElement(etiqueta);
  if (texto) nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}
function revisar() {
  const r = analizar(editor.value);
  revisado = editor.value;
  salida.replaceChildren();
  estado.textContent = r.estado === 'vacio' ? 'No hay JSON para revisar.' : r.errores || r.avisos ?
    `${r.errores} ${r.errores === 1 ? 'error' : 'errores'} · ${r.avisos} ${r.avisos === 1 ? 'aviso' : 'avisos'}` : 'Sin errores en los campos revisados';
  if (r.estado !== 'vacio' && r.totalDeclarados !== undefined) {
    salida.append(elemento('p', `${r.errores} errores · ${r.avisos} avisos · ${r.totalDeclarados} catálogos declarados`, 'recuento'));
  }
  if (r.incidencias.length) {
    const lista = elemento('ul', '', 'incidencias');
    for (const i of r.incidencias) {
      const li = elemento('li', '', i.nivel);
      li.append(elemento('strong', `${i.nivel === 'error' ? 'Error' : 'Aviso'} · ${i.campo}`), elemento('p', i.detalle));
      lista.append(li);
    }
    salida.append(lista);
  }
  if (r.errores + r.avisos > r.incidencias.length) salida.append(elemento('p', `Se muestran las primeras ${r.incidencias.length} incidencias.`));
  if (r.complemento) salida.append(elemento('p', `${r.complemento.nombre}${r.complemento.version ? ' · '+r.complemento.version : ''}`, 'nombre'));
  if (r.filas.length) {
    const filas = elemento('ol', '', 'filas'); filas.setAttribute('aria-label', 'Catálogos en el orden declarado');
    for (const f of r.filas) {
      const row = elemento('li'); const datos = elemento('div');
      datos.append(elemento('strong', f.nombre), elemento('div', f.tipo));
      if (!f.filtrosLegibles || !f.filtros.length) datos.append(elemento('p', f.filtrosLegibles ? 'Sin filtros declarados' : 'No se han podido leer todos los filtros.'));
      else for (const k of f.filtros) {
        const etiqueta = elemento('span', `${filtrosNombre.get(k.nombre) || k.nombre}: ${k.obligatorio ? 'obligatorio' : 'opcional'}`, 'etiqueta');
        etiqueta.dataset.required = k.obligatorio;
        const linea = elemento('p'); linea.append(etiqueta);
        if (k.opciones.length) linea.append(elemento('small', k.opciones.join(', ') + (k.opcionesOmitidas ? ` (+${k.opcionesOmitidas})` : '')));
        datos.append(linea);
      }
      if (f.filtrosOmitidos) datos.append(elemento('p', `Otros filtros no mostrados: ${f.filtrosOmitidos}.`));
      row.append(elemento('span', String(f.posicion).padStart(2, '0')), datos); filas.append(row);
    }
    salida.append(elemento('h3','Catálogos declarados'), elemento('p', `${r.totalSinFiltroObligatorio} de ${r.filas.length} filas mostradas no requieren un filtro declarado.`, 'recuento'), filas);
  }
  if (r.totalDeclarados === 0) salida.append(elemento('p', 'El complemento no declara catálogos.'));
  if (r.totalDeclarados > r.filas.length) salida.append(elemento('p', `Se muestran ${r.filas.length} de ${r.totalDeclarados} catálogos declarados. Las filas ilegibles o que superan el límite de 60 no se muestran.`));
}
function cargar(texto) { carga++; errorArchivo(); editor.value = texto; revisar(); }
document.querySelector('#archivo').addEventListener('change', async e => {
  const archivo = e.target.files?.[0]; e.target.value = ''; if (!archivo) return;
  const turno = ++carga;
  if (archivo.size > LIMITE) { errorArchivo('El archivo supera el límite de 256 KiB.'); return; }
  try { const texto = await archivo.text(); if (turno === carga) cargar(texto); }
  catch { if (turno === carga) errorArchivo('No se ha podido leer el archivo. Pega el JSON en el editor.'); }
});
for (const [id, fn] of [['revisar', revisar], ['valido', () => cargar(EJEMPLO)], ['fallos', () => cargar(EJEMPLO_CON_FALLOS)], ['borrar', () => cargar('')]]) document.getElementById(id).addEventListener('click', fn);
editor.addEventListener('input', () => { carga++; errorArchivo(); if (editor.value === revisado) revisar(); else { estado.textContent = 'Hay cambios sin revisar.'; salida.replaceChildren(); } });
editor.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); revisar(); } });
cargar(EJEMPLO);
