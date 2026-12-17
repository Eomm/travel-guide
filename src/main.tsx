import { Capacitor } from '@capacitor/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import I18nProvider from './i18n/I18nProvider.tsx'
import ThemeProvider from './theme/ThemeProvider.tsx'
// self-hosted fonts: the Android app works offline (README "Private trips and the Android app")
import '@fontsource-variable/public-sans/wght.css'
import '@fontsource-variable/public-sans/wght-italic.css'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './styles.css'

// the Android app (README "Private trips and the Android app"): the web build never loads the plugin
if (Capacitor.isNativePlatform()) void import('./native/back-button.ts').then((module) => module.handleBackButton())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <App />
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  </StrictMode>,
)
