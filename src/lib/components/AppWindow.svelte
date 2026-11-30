<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		subtitle?: string;
		accent: string;
		dark?: boolean;
		children: Snippet;
		actions?: Snippet;
	}
	let { title, subtitle, accent, dark = false, children, actions }: Props = $props();
</script>

<div class="win" class:dark style={`--accent: ${accent}`}>
	<div class="bar">
		<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
		<b>{title}</b>
		{#if subtitle}<span class="sub">{subtitle}</span>{/if}
		<span class="sp"></span>
		{@render actions?.()}
	</div>
	<div class="body">
		{@render children()}
	</div>
</div>

<style>
	.win {
		border-radius: 12px;
		overflow: hidden;
		border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
		background: color-mix(in srgb, var(--accent) 4%, #f8fafc);
		box-shadow: var(--shadow);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		background: var(--accent);
		color: #fff;
		padding: 0.5rem 0.9rem;
		flex-wrap: wrap;
	}
	.bar b {
		font-size: 1rem;
		letter-spacing: 0.01em;
	}
	.sub {
		font-size: 0.8rem;
		opacity: 0.85;
	}
	.sp {
		flex: 1;
	}
	.dots {
		display: flex;
		gap: 5px;
	}
	.dots i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.45);
	}
	.body {
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.win.dark {
		background: #0b1220;
		border-color: #1e293b;
		color: #e2e8f0;
	}
	@media (max-width: 600px) {
		.body {
			padding: 0.6rem;
		}
	}
</style>
