/// <reference types="vite/client" />

interface Window {
  webkitAudioContext?: typeof AudioContext
}

interface Navigator {
  usb?: any
  serial?: any
}
