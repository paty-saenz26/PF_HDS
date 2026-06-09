<script>
	import { onMount } from 'svelte';
	import { getCitas, postCita, putCita, deleteCita, getPacientes, getDoctores } from '$lib/services/api.js';

	const ESTADOS = [
		{ valor: 0, texto: 'Pendiente', clase: 'badge-pendiente' },
		{ valor: 1, texto: 'Confirmada', clase: 'badge-confirmada' },
		{ valor: 2, texto: 'Cancelada', clase: 'badge-cancelada' },
		{ valor: 3, texto: 'Completada', clase: 'badge-completada' },
		{ valor: 4, texto: 'No Asistió', clase: 'badge-noasistio' }
	];
	function getEstado(est) { return ESTADOS.find(e => e.valor === Number(est)) || ESTADOS[0]; }
	function formatFechaHora(fh) { return fh ? new Date(fh).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : ''; }
	function soloFecha(fh) { return fh ? fh.split('T')[0] : ''; }
	function soloHora(fh) { return fh ? fh.split('T')[1]?.substring(0, 5) : '09:00'; }
	function combinaFechaHora(f, h) { return `${f}T${h}:00`; }
	function fechaNoPassada(f) { return new Date(`${f}T23:59:59`) >= new Date(); }

	let citas = $state([]);
	let pacientes = $state([]);
	let doctores = $state([]);
	let cargando = $state(false);

	let filtroFecha = $state('');
	let filtroEstado = $state('');
	let filtroPaciente = $state('');

	function miToast(msg, tipo) { alert(`[${tipo.toUpperCase()}] ${msg}`); }

	let citasFiltradas = $derived(
		citas.filter(c => {
			if (filtroFecha && soloFecha(c.fechaHora) !== filtroFecha) return false;
			if (filtroEstado !== '' && String(c.estado) !== String(filtroEstado)) return false;
			if (filtroPaciente && String(c.idPaciente) !== String(filtroPaciente)) return false;
			return true;
		})
	);

	function limpiarFiltros() {
		filtroFecha = ''; filtroEstado = ''; filtroPaciente = '';
	}

	let modal = $state({
		abierto: false, modo: 'crear', id: null,
		error: '', errFecha: '', errMotivo: '',
		idPaciente: '', idDoctor: '', fecha: '', hora: '09:00',
		motivo: '', estado: 0, notas: ''
	});

	function abrirCrear() {
		modal = {
			abierto: true, modo: 'crear', id: null,
			error: '', errFecha: '', errMotivo: '',
			idPaciente: '', idDoctor: '', fecha: '', hora: '09:00',
			motivo: '', estado: 0, notas: ''
		};
	}

	function abrirEditar(c) {
		modal = {
			abierto: true, modo: 'editar', id: c.id,
			error: '', errFecha: '', errMotivo: '',
			idPaciente: c.idPaciente, idDoctor: c.idDoctor,
			fecha: soloFecha(c.fechaHora), hora: soloHora(c.fechaHora),
			motivo: c.motivo, estado: c.estado, notas: c.notas || ''
		};
	}

	function cerrarModal() { modal.abierto = false; }

	let confirm = $state({ abierto: false, id: null });
	function pedirConfirmar(id) { confirm.id = id; confirm.abierto = true; }
	function cerrarConfirm() { confirm.abierto = false; confirm.id = null; }

	onMount(async () => {
		cargando = true;
		try {
			const [rCitas, rPac, rDoc] = await Promise.all([getCitas(), getPacientes(), getDoctores()]);
			citas = rCitas.data.datos || [];
			pacientes = rPac.data.datos || [];
			doctores = rDoc.data.datos || [];
		} catch {
			miToast('Error al cargar los datos', 'error');
		} finally {
			cargando = false;
		}
	});

	async function guardarCita() {
		modal.error = ''; modal.errFecha = ''; modal.errMotivo = '';
		let hayError = false;

		if (!modal.idPaciente || !modal.idDoctor) {
			modal.error = 'Selecciona un paciente y un doctor.';
			return;
		}
		if (!modal.fecha || !modal.hora) {
			modal.errFecha = 'La fecha y hora son requeridas.';
			hayError = true;
		} else if (modal.modo === 'crear' && !fechaNoPassada(modal.fecha)) {
			modal.errFecha = 'La fecha no puede ser en el pasado.';
			hayError = true;
		}
		if (!modal.motivo || modal.motivo.trim().length < 5) {
			modal.errMotivo = 'El motivo debe tener al menos 5 caracteres.';
			hayError = true;
		}
		if (hayError) return;

		const duplicado = citas.find(c =>
			String(c.idPaciente) === String(modal.idPaciente) &&
			soloFecha(c.fechaHora) === modal.fecha &&
			soloHora(c.fechaHora) === modal.hora &&
			c.estado !== 2 &&
			(modal.modo === 'crear' || c.id !== modal.id)
		);
		if (duplicado) {
			modal.error = `El paciente ya tiene una cita el ${formatFechaHora(duplicado.fechaHora)}.`;
			return;
		}

		const datos = {
			idPaciente: Number(modal.idPaciente),
			idDoctor: Number(modal.idDoctor),
			fechaHora: combinaFechaHora(modal.fecha, modal.hora),
			motivo: modal.motivo.trim(),
			notas: modal.notas.trim() || null,
			estado: Number(modal.estado),
		};

		cargando = true;
		try {
			let res;
			if (modal.modo === 'crear') {
				res = await postCita(datos);
			} else {
				res = await putCita(modal.id, { id: modal.id, ...datos });
			}

			if (res.data.exitoso) {
				miToast(modal.modo === 'crear' ? 'Cita creada' : 'Cita actualizada', 'ok');
				cerrarModal();
				citas = (await getCitas()).data.datos || [];
			} else {
				modal.error = res.data.mensaje || 'No se pudo guardar.';
			}
		} catch (e) {
			modal.error = e.response?.data?.mensaje || 'Error al guardar.';
		} finally {
			cargando = false;
		}
	}

	async function cancelarCita() {
		const id = confirm.id;
		cerrarConfirm();
		cargando = true;
		try {
			const res = await deleteCita(id);
			if (res.data.exitoso) {
				miToast('Cita cancelada', 'ok');
				citas = (await getCitas()).data.datos || [];
			} else {
				miToast(res.data.mensaje || 'No se pudo cancelar.', 'error');
			}
		} catch {
			miToast('Error al cancelar.', 'error');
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
			<h1>Citas Médicas</h1>
			<p class="muted">Gestión completa de citas</p>
		</div>
		<button class="btn btn-primario" onclick={abrirCrear}>+ Nueva Cita</button>
	</div>

	<div class="filtros">
		<div class="filtro-item">
			<label for="f-fecha">Fecha</label>
			<input id="f-fecha" type="date" class="input" bind:value={filtroFecha} />
		</div>
		<div class="filtro-item">
			<label for="f-estado">Estado</label>
			<select id="f-estado" class="input" bind:value={filtroEstado}>
				<option value="">Todos</option>
				{#each ESTADOS as e (e.valor)}
					<option value={e.valor}>{e.texto}</option>
				{/each}
			</select>
		</div>
		<div class="filtro-item">
			<label for="f-paciente">Paciente</label>
			<select id="f-paciente" class="input" bind:value={filtroPaciente}>
				<option value="">Todos</option>
				{#each pacientes as p (p.id)}
					<option value={p.id}>{p.nombres} {p.apellidos}</option>
				{/each}
			</select>
		</div>
		<button class="btn btn-secundario btn-chico" style="align-self:flex-end" onclick={limpiarFiltros}>
			Limpiar
		</button>
	</div>

	<div class="tabla-wrap">
		{#if citasFiltradas.length}
			<table>
				<thead>
					<tr>
						<th>#</th>
						<th>Paciente</th>
						<th>Doctor</th>
						<th>Fecha y Hora</th>
						<th>Motivo</th>
						<th>Estado</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{#each citasFiltradas as c (c.id)}
						<tr>
							<td class="muted">#{c.id}</td>
							<td class="negrita">{c.nombrePaciente}</td>
							<td>{c.nombreDoctor}</td>
							<td>{formatFechaHora(c.fechaHora)}</td>
							<td>{c.motivo?.length > 35 ? c.motivo.substring(0, 35) + '…' : c.motivo}</td>
							<td>
								<span class="badge {getEstado(c.estado).clase}">
									{getEstado(c.estado).texto}
								</span>
							</td>
							<td>
								<div class="acciones">
									<button class="btn btn-secundario btn-chico" onclick={() => abrirEditar(c)}>Editar</button>
									{#if c.estado !== 2}
										<button class="btn btn-peligro btn-chico" onclick={() => pedirConfirmar(c.id)}>
											Cancelar
										</button>
									{:else}
										<span class="muted" style="font-size:0.8rem">Cancelada</span>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<div class="vacio">
				<h3>Sin citas</h3>
				<p>No hay citas con los filtros actuales.</p>
			</div>
		{/if}
	</div>

	{#if modal.abierto}
		<div class="modal-fondo" onclick={(e) => e.target === e.currentTarget && cerrarModal()}>
			<div class="modal-caja">
				<div class="modal-cabecera">
					<h2>{modal.modo === 'crear' ? 'Nueva Cita' : 'Editar Cita'}</h2>
					<button class="btn-cerrar" onclick={cerrarModal}>×</button>
				</div>
				<div class="modal-cuerpo">
					{#if modal.error}
						<div class="error-general">{modal.error}</div>
					{/if}

					<div class="campo">
						<label for="m-paciente">Paciente *</label>
						<select id="m-paciente" class="input" bind:value={modal.idPaciente}>
							<option value="">-- Selecciona --</option>
							{#each pacientes as p (p.id)}
								<option value={p.id}>{p.nombres} {p.apellidos}</option>
							{/each}
						</select>
					</div>

					<div class="campo">
						<label for="m-doctor">Doctor *</label>
						<select id="m-doctor" class="input" bind:value={modal.idDoctor}>
							<option value="">-- Selecciona --</option>
							{#each doctores as d (d.id)}
								<option value={d.id}>{d.nombre || d.nombreCompleto}</option>
							{/each}
						</select>
					</div>

					<div class="campo-fila">
						<div class="campo">
							<label for="m-fecha">Fecha *</label>
							<input id="m-fecha" type="date" class="input" bind:value={modal.fecha} />
							{#if modal.errFecha}
								<div class="error-campo">{modal.errFecha}</div>
							{/if}
						</div>
						<div class="campo">
							<label for="m-hora">Hora *</label>
							<input id="m-hora" type="time" class="input" bind:value={modal.hora} />
						</div>
					</div>

					<div class="campo">
						<label for="m-motivo">Motivo * (mín. 5 caracteres)</label>
						<textarea id="m-motivo" class="input" bind:value={modal.motivo} rows="3"></textarea>
						{#if modal.errMotivo}
							<div class="error-campo">{modal.errMotivo}</div>
						{/if}
					</div>

					<div class="campo">
						<label for="m-estado">Estado</label>
						<select id="m-estado" class="input" bind:value={modal.estado}>
							{#each ESTADOS as e (e.valor)}
								<option value={e.valor}>{e.texto}</option>
							{/each}
						</select>
					</div>

					<div class="campo">
						<label for="m-notas">Notas (opcional)</label>
						<textarea id="m-notas" class="input" bind:value={modal.notas} rows="2"></textarea>
					</div>
				</div>
				<div class="modal-pie">
					<button class="btn btn-secundario" onclick={cerrarModal}>Cancelar</button>
					<button class="btn btn-primario" onclick={guardarCita}>Guardar</button>
				</div>
			</div>
		</div>
	{/if}

	{#if confirm.abierto}
		<div class="confirm-fondo" onclick={(e) => e.target === e.currentTarget && cerrarConfirm()}>
			<div class="confirm-caja">
				<h3>Cancelar esta cita</h3>
				<p>La cita pasará a estado "Cancelada". Esta acción no se puede deshacer.</p>
				<div class="confirm-acciones">
					<button class="btn btn-secundario" onclick={cerrarConfirm}>No</button>
					<button class="btn btn-peligro" onclick={cancelarCita}>Sí, cancelar</button>
				</div>
			</div>
		</div>
	{/if}
</div>