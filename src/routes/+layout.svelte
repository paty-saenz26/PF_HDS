<script>
	import { toastsStore } from '$lib/utils.js';
	let { children } = $props();

	let toasts = $state([]);
	toastsStore.subscribe(value => {
		toasts = value;
	});
</script>

<nav class="navbar">
	<span class="navbar-brand">ClínicaApp</span>
	<div class="navbar-links">
		<a href="/" class="nav-link">Inicio</a>
		<a href="/citas" class="nav-link">Citas</a>
		<a href="/historial" class="nav-link">Historial</a>
	</div>
</nav>

{@render children()}

<div class="toast-container">
	{#each toasts as t (t.id)}
		<div class="toast toast-{t.tipo}">
			{t.mensaje}
		</div>
	{/each}
</div>