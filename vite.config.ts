import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  const plugins = [react(), tailwindcss()];
  if (command === 'serve') {
    try {
      // @ts-expect-error -- the optional dev plugin ships without type declarations
      const m = await import('./.vite-source-tags.js');
      plugins.push(m.sourceTags());
    } catch {
      // The source-tags plugin is optional — the build works without it.
    }
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins,
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  };
})
