const KEYWORDS  = ['Texto','Entero','Real','Logico','Captura','Mensaje'];
const BOOL_VALS = ['verdadero','falso','true','false'];

const TOKEN_META = {
  KEYWORD: { label:'Palabra clave',  cls:'tok-keyword', dot:'#b89dff', desc:'Reservada del lenguaje' },
  IDENT:   { label:'Identificador',  cls:'tok-ident',   dot:'#6eaef5', desc:'Nombre de variable' },
  NUMBER:  { label:'Número',         cls:'tok-number',  dot:'#6fd99e', desc:'Literal numérico' },
  STRING:  { label:'Cadena',         cls:'tok-string',  dot:'#f7c06e', desc:'Texto entre comillas' },
  OP:      { label:'Operador',       cls:'tok-op',      dot:'#f08060', desc:'Operador aritmético o asignación' },
  DELIM:   { label:'Delimitador',    cls:'tok-delim',   dot:'#9a9db0', desc:'Separador o puntuación' },
  DOT:     { label:'Punto',          cls:'tok-dot',     dot:'#f07ab0', desc:'Acceso a método' },
  BOOL:    { label:'Booleano',       cls:'tok-bool',    dot:'#4ed8c8', desc:'Literal verdadero/falso' },
  ERROR:   { label:'Error léxico',   cls:'tok-error',   dot:'#f05050', desc:'Carácter no reconocido' },
};

// Valida una línea según las reglas del PDF de Costeñol

let editor;

window.addEventListener("load", () => {

    editor = CodeMirror.fromTextArea(
        document.getElementById("code-input"),
        {
            lineNumbers: true,
            theme: "material-darker",
            lineWrapping: true,
            autofocus: true
        } 
    );

    editor.on("keydown", function(cm, e){
        if(e.ctrlKey && e.key === "Enter"){
            compilar();
        }
    });

});
function validarLinea(linea) {
  const s = linea.trim();
  if (!s) return null; // vacía → ok

  // 1. Declaración: varNombre Tipo;
  //    Ejemplo: num1 Entero;  nombre Texto;  n1 Real;  asis Logico;
  if (/^[a-zA-Z_][a-zA-Z0-9_]*\s+(Entero|Texto|Real|Logico)\s*;$/.test(s)) return null;

  // 2. Captura: var= Captura.Tipo();
  //    Ejemplo: nombre= Captura.Texto();  n1= Captura.Entero();
  if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*Captura\.(Texto|Entero|Real|Logico)\(\)\s*;$/.test(s)) return null;

  // 3. Mensaje.Texto("...");
  //    Ejemplo: Mensaje.Texto("Esto es una prueba");
  if (/^Mensaje\.Texto\(".*"\)\s*;$/.test(s)) return null;

  // 4. Asignación general: var=valor_o_expresión;
  //    Ejemplo: A=b;  suma=num1+(num2*num3);  nombre="Alejandra";  pi=3,1416;
  if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*.+;$/.test(s)) return null;

  return 'No coincide con ninguna estructura válida del lenguaje: "' + s + '"';
}

function lex(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    const pos = i;
    if (src[i] === '"') {
      let val = '"'; i++;
      while (i < src.length && src[i] !== '"') { val += src[i]; i++; }
      if (i < src.length) { val += '"'; i++; }
      tokens.push({ val, type:'STRING', pos }); continue;
    }
    if (/[a-zA-ZáéíóúÁÉÍÓÚñÑ_]/.test(src[i])) {
      let val = '';
      while (i < src.length && /[a-zA-ZáéíóúÁÉÍÓÚñÑ_0-9]/.test(src[i])) { val += src[i]; i++; }
      let type = KEYWORDS.includes(val) ? 'KEYWORD'
               : BOOL_VALS.includes(val.toLowerCase()) ? 'BOOL' : 'IDENT';
      tokens.push({ val, type, pos }); continue;
    }
    if (/[0-9]/.test(src[i])) {
      let val = '';
      while (i < src.length && /[0-9]/.test(src[i])) { val += src[i]; i++; }
      if (i < src.length && (src[i]==='.' || src[i]===',')) {
        const sep = src[i]; i++;
        if (/[0-9]/.test(src[i]||'')) { val+=sep; while(i<src.length&&/[0-9]/.test(src[i])){val+=src[i];i++;} }
        else i--;
      }
      tokens.push({ val, type:'NUMBER', pos }); continue;
    }
    if ('=+-*/'.includes(src[i])) { tokens.push({val:src[i],type:'OP',pos}); i++; continue; }
    if (';()[]'.includes(src[i])) { tokens.push({val:src[i],type:'DELIM',pos}); i++; continue; }
    if (src[i]==='.') { tokens.push({val:'.',type:'DOT',pos}); i++; continue; }
    tokens.push({val:src[i],type:'ERROR',pos}); i++;
  }
  return tokens;
}

function escHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function compilar() {
  const src = editor.getValue();

limpiarErrores();
  const lineas = src.split('\n');
  const banner = document.getElementById('result-banner');
  const panel  = document.getElementById('tokens-panel');

  if (!src.trim()) {
    banner.style.display = 'block';
    banner.className = 'err';
    banner.innerHTML = '😅 ey cole, escribe algo primero pues';
    panel.style.display = 'none';
    return;
  }

  // Validar cada línea
  const errores = [];
  lineas.forEach((linea, idx) => {
    const msg = validarLinea(linea);
    if (msg) errores.push({ linea: idx+1, msg });
  });
  errores.forEach(e => {
    marcarError(e.linea);
});

  // Lexer
  const tokens = lex(src);
  const counts = { kw:0, id:0, err:0 };
  tokens.forEach(t => {
    if (t.type==='KEYWORD') counts.kw++;
    if (t.type==='IDENT')   counts.id++;
    if (t.type==='ERROR')   counts.err++;
  });

  document.getElementById('s-total').textContent = tokens.length;
  document.getElementById('s-kw').textContent    = counts.kw;
  document.getElementById('s-id').textContent    = counts.id;
  document.getElementById('s-err').textContent   = counts.err;

  const hayErrores = errores.length > 0 || counts.err > 0;

  if (hayErrores) {
    banner.style.display = 'block';
    banner.className = 'err';
    let html = '🚫 ey cole eso est\u00e1 malo';
    const detalles = [];
    errores.forEach(e => detalles.push('L\u00ednea ' + e.linea + ': ' + escHtml(e.msg)));
    tokens.filter(t=>t.type==='ERROR').forEach(t =>
      detalles.push("Car\u00e1cter no reconocido '" + escHtml(t.val) + "' en posici\u00f3n " + t.pos)
    );
    if (detalles.length) {
      html += '<ul class="detail-list">' + detalles.map(d=>'<li>\u26a0 '+d+'</li>').join('') + '</ul>';
    }
    banner.innerHTML = html;
  } else {
    banner.style.display = 'block';
    banner.className = 'ok';
    banner.innerHTML = '\u2705 compilado exitosamente compae \uD83C\uDF89';
  }

  // Mostrar panel tokens
  panel.style.display = 'block';

  const chips = document.getElementById('chips-view');
  chips.innerHTML = tokens.map(t => {
    const m = TOKEN_META[t.type];
    return '<div class="chip '+m.cls+'"><span class="chip-val">'+escHtml(t.val)+'</span><span class="chip-type">'+m.label+'</span></div>';
  }).join('') || '<span class="empty-msg">\u2014 sin tokens \u2014</span>';

  const tbody = document.getElementById('tok-tbody');
  tbody.innerHTML = tokens.map((t,i) => {
    const m = TOKEN_META[t.type];
    return '<tr><td>'+(i+1)+'</td><td><code>'+escHtml(t.val)+'</code></td><td><span class="type-badge '+m.cls+'">'+m.label+'</span></td><td>'+t.pos+'</td><td style="color:var(--muted)">'+m.desc+'</td></tr>';
  }).join('');
}



function setView(v) {
  document.getElementById('chips-view').style.display = v==='chips' ? 'flex' : 'none';
  document.getElementById('table-view').style.display = v==='table' ? 'block' : 'none';
  document.getElementById('btn-chips').classList.toggle('active', v==='chips');
  document.getElementById('btn-table').classList.toggle('active', v==='table');
}

function buildLegend() {
  document.getElementById('legend').innerHTML = Object.entries(TOKEN_META).map(function(e){
    var k=e[0], m=e[1];
    return '<div class="legend-item"><div class="legend-dot" style="background:'+m.dot+'"></div><span class="legend-name">'+m.label+'</span></div>';
  }).join('');
}

buildLegend();

function limpiarErrores(){

    if(!editor) return;

    for(let i = 0; i < editor.lineCount(); i++){

        editor.removeLineClass(
            i,
            "background",
            "error-line"
        );

        editor.setGutterMarker(
            i,
            "CodeMirror-linenumbers",
            null
        );
    }
}

function marcarError(linea){

    const marker =
    document.createElement("div");

    marker.innerHTML = "❌";

    editor.addLineClass(
        linea - 1,
        "background",
        "error-line"
    );

    editor.setGutterMarker(
        linea - 1,
        "CodeMirror-linenumbers",
        marker
    );
}