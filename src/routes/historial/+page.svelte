<script>
	import { onMount } from 'svelte';
	import { getHistorias, getEvoluciones, getDoctores, postEvolucion } from '$lib/services/api.js';

	function formatFecha(f) {
		if (!f) return '';
		return new Date(f).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
	}
	function fechaNoFutura(f) {
		return new Date(f) <= new Date();
	}

	let historias = $state([]);
	let doctores = $state([]);
	let evoluciones = $state([]);
	let historiaId = $state(null);
	let cargando = $state(false);

	function miToast(msg, tipo) { alert(`[${tipo.toUpperCase()}] ${msg}`); }

	let modal = $state({
		abierto: false, error: '',
		errFecha: '', errDiag: '', errTrat: '',
		idDoctor: '', fecha: new Date().toISOString().substring(0, 10),
		diagnostico: '', tratamiento: '', notas: ''
	});

	function abrirModal() {
		modal = {
			abierto: true, error: '',
			errFecha: '', errDiag: '', errTrat: '',
			idDoctor: '', fecha: new Date().toISOString().substring(0, 10),
			diagnostico: '', tratamiento: '', notas: ''
		};
	}

	function cerrarModal() { modal.abierto = false; }

	onMount(async () => {
		cargando = true;
		try {
			const [rHist, rDoc] = await Promise.all([getHistorias(), getDoctores()]);
			historias = rHist.data.datos || [];
			doctores = rDoc.data.datos || [];
		} catch {
			miToast('Error al cargar los datos.', 'error');
		} finally {
			cargando = false;
		}
	});

	async function seleccionar(e) {
		const id = Number(e.target.value);
		historiaId = id || null;
		evoluciones = [];
		if (!id) return;

		cargando = true;
		try {
			const res = await getEvoluciones(id);
			evoluciones = (res.data.datos || []).sort(
				(a, b) => new Date(b.fecha) - new Date(a.fecha)
			);
		} catch {
			miToast('Error al cargar el historial.', 'error');
		} finally {
			cargando = false;
		}
	}

	async function guardarEvolucion() {
		modal.error = ''; modal.errFecha = ''; modal.errDiag = ''; modal.errTrat = '';
		let hayError = false;

		if (!modal.idDoctor) {
			modal.error = 'Selecciona un doctor.';
			return;
		}
		
		if (!modal.fecha || !fechaNoFutura(modal.fecha)) {
			modal.errFecha = 'La fecha no puede ser futura.';
			hayError = true;
		}
		if (!modal.diagnostico.trim()) {
			modal.errDiag = 'El diagnóstico es requerido.';
			hayError = true;
		}
		if (!modal.tratamiento.trim()) {
			modal.errTrat = 'El tratamiento es requerido.';
			hayError = true;
		}
		if (hayError) return;

		const datos = {
			idHistoriaClinica: historiaId,
			idDoctor: Number(modal.idDoctor),
			fecha: modal.fecha,
			diagnostico: modal.diagnostico.trim(),
			tratamiento: modal.tratamiento.trim(),
			notas: modal.notas.trim() || null,
			activo: true,
		};

		cargando = true;
		try {
			const res = await postEvolucion(datos);
			if (res.data.exitoso) {
				miToast('Evolución registrada', 'ok');
				cerrarModal();
				const r = await getEvoluciones(historiaId);
				evoluciones = (r.data.datos || []).sort(
					(a, b) => new Date(b.fecha) - new Date(a.fecha)
				);
			} else {
				modal.error = res.data.mensaje || 'No se pudo guardar.';
			}
		} catch (e) {
			modal.error = e.response?.data?.mensaje || 'Error al guardar.';
		} finally {
			cargando = false;
		}
	}
</script>

<div class="pagina">

	{#if cargando}
		<div class="spinner-fondo">
			<div class="spinner"></div>
		</div>
	{/if}

	<div class="encabezado">
		<div>
			<h1>Historial Clínico</h1>
			<p class="muted">Evoluciones por paciente</p>
		</div>
		{#if historiaId}
			<button class="btn btn-primario" onclick={abrirModal}>
				+ Agregar Evolución
			</button>
		{/if}
	</div>

	<div class="selector-paciente">
		<div class="campo">
			<label for="p-select">Selecciona un Paciente</label>
			<select id="p-select" class="input" onclick={seleccionar}>
				<option value="">-- Elige un paciente --</option>
				{#each historias as h (h.id)}
					<option value={h.id}>
						{h.nombrePaciente || 'Paciente #' + h.idPaciente}
					</option>
				{/each}
			</select>
		</div>
	</div>

	{#if historiaId}
		{#if evoluciones.length}
			<div>
				{#each evoluciones as e (e.id)}
					<div class="evolucion">
						<div class="evolucion-fecha">{formatFecha(e.fecha)}</div>
						<div class="evolucion-grid">
							<div class="evolucion-campo">
								<label for="diag-{e.id}">Diagnóstico</label>
								<p id="diag-{e.id}">{e.diagnostico}</p>
							</div>
							<div class="evolucion-campo">
								<label for="trat-{e.id}">Tratamiento</label>
								<p id="trat-{e.id}">{e.tratamiento}</p>
							</div>
							{#if e.notas}
								<div class="evolucion-campo" style="grid-column: 1 / -1">
									<label for="notas-{e.id}">Notas adicionales</label>
									<p id="notas-{e.id}">{e.notas}</p>
								</div>
							{/if}
						</div>
						<div class="evolucion-doctor">
							{e.nombreDoctor}{e.nombreEspecialidad ? ' · ' + e.nombreEspecialidad : ''}
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="tabla-wrap">
				<div class="vacio">
					<h3>Sin evoluciones</h3>
					<p>Este paciente no tiene evoluciones registradas.</p>
				</div>
			</div>
		{/if}
	{/if}

	{#if modal.abierto}
		<div class="modal-fondo" onclick={(e) => e.target === e.currentTarget && cerrarModal()}>
			<div class="modal-caja">
				<div class="modal-cabecera">
					<h2>Nueva Evolución</h2>
					<button class="btn-cerrar" onclick={cerrarModal}>×</button>
				</div>
				<div class="modal-cuerpo">
					{#if modal.error}
						<div class="error-general">{modal.error}</div>
					{/if}

					<div class="campo">
						<label for="m-doctor">Doctor *</label>
						<select id="m-doctor" class="input" bind:value={modal.idDoctor}>
							<option value="">-- Selecciona --</option>
							{#each doctores as d (d.id)}
								<option value={d.id}>
									{d.nombre || d.nombreCompleto}
								</option>
							{/each}
						</select>
					</div>

					<div class="campo">
						<label for="m-fecha">Fecha *</label>
						<input id="m-fecha" type="date" class="input" bind:value={modal.fecha} />
						{#if modal.errFecha}
							<div class="error-campo">{modal.errFecha}</div>
						{/if}
					</div>

					<div class="campo">
						<label for="m-diag">Diagnóstico *</label>
						<textarea id="m-diag" class="input" bind:value={modal.diagnostico} rows="3"
							placeholder="Describe el diagnóstico..."></textarea>
						{#if modal.errDiag}
							<div class="error-campo">{modal.errDiag}</div>
						{/if}
					</div>

					<div class="campo">
						<label for="m-trat">Tratamiento *</label>
						<textarea id="m-trat" class="input" bind:value={modal.tratamiento} rows="3"
							placeholder="Describe el tratamiento..."></textarea>
						{#if modal.errTrat}
							<div class="error-campo">{modal.errTrat}</div>
						{/if}
					</div>

					<div class="campo">
						<label for="m-notas">Notas adicionales (opcional)</label>
						<textarea id="m-notas" class="input" bind:value={modal.notas} rows="2"></textarea>
					</div>
				</div>
				<div class="modal-pie">
					<button class="btn btn-secundario" onclick={cerrarModal}>Cancelar</button>
					<button class="btn btn-primario" onclick={guardarEvolucion}>Guardar</button>
				</div>
			</div>
		</div>
	{/if}

</div>