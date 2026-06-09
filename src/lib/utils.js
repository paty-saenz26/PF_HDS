import { writable } from 'svelte/store';

export const toastsStore = writable([]);

export function toast(mensaje, tipo = 'ok') {
	const id = Math.random().toString(36).substring(2, 9);
	
	toastsStore.update(list => [...list, { id, mensaje, tipo }]);
	
	setTimeout(() => {
		toastsStore.update(list => list.filter(t => t.id !== id));
	}, 3500);
}

export const ESTADOS = [
	{ valor: 0, texto: 'Pendiente', clase: 'badge-pendiente' },
	{ valor: 1, texto: 'Confirmada', clase: 'badge-confirmada' },
	{ valor: 2, texto: 'Cancelada', clase: 'badge-cancelada' },
	{ valor: 3, texto: 'Completada', clase: 'badge-completada' },
	{ valor: 4, texto: 'No Asistió', clase: 'badge-noasistio' }
];

export function getEstado(est) {
	return ESTADOS.find(e => e.valor === Number(est)) || ESTADOS[0];
}


export function formatFechaHora(fh) {
	if (!fh) return '';
	return new Date(fh).toLocaleString('es-MX', { 
		dateStyle: 'short', 
		timeStyle: 'short' 
	});
}

export function formatFecha(f) {
	if (!f) return '';
	return new Date(f).toLocaleDateString('es-MX', { 
		year: 'numeric', 
		month: 'long', 
		day: 'numeric' 
	});
}

export function soloFecha(fh) {
	if (!fh) return '';
	return fh.split('T')[0];
}

export function soloHora(fh) {
	if (!fh) return '';
	return fh.split('T')[1]?.substring(0, 5) || '09:00';
}

export function combinaFechaHora(f, h) {
	return `${f}T${h}:00`;
}

export function fechaNoPassada(f) {
	return new Date(`${f}T23:59:59`) >= new Date();
}

export function fechaNoFutura(f) {
	return new Date(f) <= new Date();
}