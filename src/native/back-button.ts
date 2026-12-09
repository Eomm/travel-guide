// The Android back button/gesture in the app (Capacitor): without this it closes the app on any page.
// It goes back in the history like the browser's back, and closes the app only where there is nothing to go
// back to (e.g. the trip list opened at launch). Loaded only in the native app (src/main.tsx).
import { App } from '@capacitor/app'

export function handleBackButton() {
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else void App.exitApp()
  })
}
