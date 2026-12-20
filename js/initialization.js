$(document).ready(function() {

	const tabla = $("#verbos").DataTable({
		"data": listaVerbos,
		"searching": true,
		"lengthChange": true,
		"paging": true,
		"responsive": true,  "autoWidth": false,
		"pageLength" : 10,   // number of rows to display
		"order": [
 			[ 1, "asc" ],
 			[ 3, "desc" ]
 			],
		"columnDefs": [
			{ className: "align-middle", targets: "_all" }, // Centra verticalmente TODAS las celdas
			{ responsivePriority: 1, targets: 1 }, // Infinitivo siempre visible
			{ responsivePriority: 2, targets: 7 }, // Traducción infinitivo segunda prioridad
			{ responsivePriority: 3, targets: 5 }  // Pasado tercera prioridad
		],
	"columns": [
			{ data: "id", title: "N°", visible: false },
			{ data: "infinitivo", title: "Infinitivo", render: renderVerboConTraduccion("infinitivo", "traduccion_infinitivo") },
			{ data: "traduccion_infinitivo", title: "traduccion infinitivo", visible: false },
			{ data: "tercera_persona", title: "tercera persona", visible: false, render: renderVerboConTraduccion("tercera_persona", "traduccion_tercera_persona") },
			{ data: "traduccion_tercera_persona", title: "traduccion tercera persona", visible: false },
			{ data: "gerundio", title: "gerundio",  render: renderVerboConTraduccion("gerundio", "traduccion_gerundio") },
			{ data: "traduccion_gerundio", title: "traduccion gerundio", visible: false },
			{ data: "pasado", title: "pasado", render: renderVerboConTraduccion("pasado", "traduccion_pasado") },
			{ data: "traduccion_pasado", title: "traduccion pasado", visible: false },
			{ data: "participio_pasado", title: "participio pasado", visible: false, render: renderVerboConTraduccion("participio_pasado", "traduccion_participio_pasado") },
			{ data: "traduccion_participio_pasado", title: "traduccion participio pasado", visible: false },
			{ 
				data: "es_regular", 
				title: "Tipo",
				visible: false,
				render: function(data, type) {
					if (type === 'display' || type === 'filter') {
						return data ? "Regular" : "Irregular";
					}
					return data;
				}
			}
		],
		"drawCallback": function() {
			$('[data-bs-toggle="tooltip"]').not('.tooltip-activo').each(function() {
				$(this).addClass('tooltip-activo');
				if ($.fn.tooltip) {
					// Funciona en Bootstrap 4 y en Bootstrap 5 con jQuery
					$(this).tooltip({
						trigger: "hover focus click"
					});
				} else if (typeof bootstrap !== "undefined" && bootstrap.Tooltip) {
					new bootstrap.Tooltip(this, {
						trigger: "hover focus click"
					});
				}
			});
		}


	});

    $("#filtroTipo").on("change", function() {
        const valor = $(this).val();
        
        if (valor) {
            // ^ y $ obligan a coincidencia exacta (evita que "Regular" incluya "Irregular")
            tabla.column(11).search("^" + valor + "$", true, false).draw();
        } else {
            // Si elige "Todos", limpia el filtro de esa columna
            tabla.column(11).search("").draw();
        }
    });

	$("#filtroTiempo").on("change", function() {
		const valor = $(this).val();
		if (valor === "Presente") {
			tabla.columns([3, 5]).visible(true, false);
			tabla.columns([7, 9]).visible(false, false);
		} else if (valor === "Pasado") {
			tabla.columns([3, 5]).visible(false, false);
			tabla.columns([7, 9]).visible(true, false);
		} else {
		// Si elige "Todos", vuelve a mostrar las columnas (true)
			tabla.columns([3, 9]).visible(false, false);
			tabla.columns([5, 7]).visible(true, false);			
		}
	// Obligatorio para aplicar visualmente los cambios y reajustar anchos
				tabla.columns.adjust();
		if (tabla.responsive) {
			tabla.responsive.recalc();
		}
		tabla.draw(false);
	});

	// 1. Evento para reproducir el audio al hacer clic en 🔊
	$("#verbos tbody").on("click", ".btn-audio", function(e) {
		e.stopPropagation(); // Evita abrir la fila responsiva al tocar el botón
		let palabra = $(this).data("word");
		const columna = $(this).data("col");

		// Ajuste para que el pasado y participio de "Read" suenen como "red"
		if (palabra.toLowerCase() === "read" && (columna === "pasado" || columna === "participio_pasado")) {
			palabra = "red";
		}

		pronunciar(palabra);
	});

	// 2. Evento para mostrar la traducción en móvil sin abrir la fila responsiva
	$("#verbos tbody").on("click", ".verbo-tooltip", function(e) {
		e.stopPropagation();
		$('.tooltip-activo').not(this).tooltip('hide');
	});



	// 1. Genera dinámicamente los botones de la A a la Z
	const abecedario = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
	abecedario.forEach(function(letra) {
		$("#filtroAbecedario").append(
			`<button type="button" class="btn btn-outline-primary" data-letra="${letra}">${letra}</button>`
		);
	});

	// 2. Filtra la columna 1 (infinitivo) por la letra inicial usando Regex (^Letra)
	$("#filtroAbecedario").on("click", "button", function() {
		// Actualiza el estilo visual del botón activo
		$("#filtroAbecedario button").removeClass("btn-primary active").addClass("btn-outline-primary");
		$(this).removeClass("btn-outline-primary").addClass("btn-primary active");

		const letra = $(this).data("letra");

		if (letra) {
			// ^ obliga a que la palabra EMPIECE exactamente con esa letra
			tabla.column(1).search("^" + letra, true, false).draw();
		} else {
			// Si presiona "Todas", limpia el filtro de esa columna
			tabla.column(1).search("").draw();
		}
	});

});


// 1. Helper para generar el botón indicando el tiempo verbal (col)
function renderAudio(col) {
    return function(data, type) {
        if (type === "display" && data) {
            return `
                <div class="d-flex align-items-center">
                    <button type="button" class="btn btn-sm btn-outline-primary me-2 btn-audio py-0 px-2" data-word="${data}" data-col="${col}" title="Escuchar">🔊</button>
                    <span>${data}</span>
                </div>`;
        }
        return data;
    };
}



// Función de pronunciación con respaldo automático (funciona incluso sin voces en Linux)
let audioActual = null;

function pronunciar(texto) {
    const palabra = texto.trim();
    const voces = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];

    // 1. Prioriza voz nativa si existe (Windows, Mac, Android, iOS)
    if (voces.length > 0) {
        window.speechSynthesis.cancel();
        const mensaje = new SpeechSynthesisUtterance(palabra);
        mensaje.lang = "en-US";
        mensaje.rate = 0.9;
        window.speechSynthesis.speak(mensaje);
        return;
    }

    // 2. Usa ResponsiveVoice v2 si está cargado y listo
    if (typeof responsiveVoice !== "undefined" && responsiveVoice.isReady()) {
        responsiveVoice.cancel();
        responsiveVoice.speak(palabra, "US English Female", {
            rate: 0.9,
            onerror: function(err) {
                console.warn("ResponsiveVoice falló (ej. origen no verificado), usando respaldo:", err);
                pronunciarRespaldo(palabra);
            }
        });
    } else {
        // 3. Respaldo automático mientras carga o si se abre en local (file:///)
        pronunciarRespaldo(palabra);
    }
}

let audioRespaldo = null;
function pronunciarRespaldo(palabra) {
    if (audioRespaldo) {
        audioRespaldo.pause();
        audioRespaldo.currentTime = 0;
    }
    audioRespaldo = new Audio();
    audioRespaldo.referrerPolicy = "no-referrer";
    audioRespaldo.src = "https://" + "translate." + "googleapis.com" + "/translate_tts?ie=UTF-8&client=gtx&tl=en&q=" + encodeURIComponent(palabra);
    audioRespaldo.play().catch(function(e) {
        if (e.name !== "AbortError") console.error("Error de audio:", e);
    });
}

function renderVerboConTraduccion(colIngles, colTraduccion) {
	return function(data, type, row) {
		if (type === "display" && data) {
			const traduccion = row[colTraduccion] || "";
			return `
				<div class="d-flex align-items-center">
					<button type="button" class="btn btn-sm btn-outline-primary me-2 btn-audio py-0 px-2" 
							data-word="${data}" data-col="${colIngles}" title="Escuchar pronunciación">🔊</button>
					<button type="button" class="btn btn-link p-0 text-dark text-decoration-none verbo-tooltip text-start" 
							data-bs-toggle="tooltip" data-bs-trigger="hover focus click" data-bs-placement="top" 
							title="${traduccion}" style="border-bottom: 1px dotted #dc3545; border-radius: 0;">
						${data}
					</button>
				</div>`;
		}
		return data;
	};
}