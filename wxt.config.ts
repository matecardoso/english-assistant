import { defineConfig } from 'wxt'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'English Assistant',
    description: 'Estude inglês com legendas, traduções e um tutor no YouTube.',
    action: { default_title: 'Configurar English Assistant' },
    permissions: ['storage'],
    host_permissions: ['http://localhost/*','http://127.0.0.1/*'],
    optional_host_permissions: [
      'https://*/*',
    ],
  },
})
