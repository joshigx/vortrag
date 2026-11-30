import process from 'node:process';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Statischer Build (Ordner build/) – läuft auf jedem Webspace, GitHub Pages, Netlify, Vercel …
			adapter: adapter({ fallback: '404.html' }),
			paths: {
				// Für GitHub Pages: BASE_PATH=/<repo-name> npm run build
				base: process.argv.includes('dev') ? '' : ((process.env.BASE_PATH ?? '') as '' | `/${string}`)
			}
		})
	]
});
