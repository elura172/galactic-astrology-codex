/// <reference types="vite/client" />

interface Window {
  webkitAudioContext?: typeof AudioContext
}

interface Navigator {
  usb?: any
  serial?: any
}

declare class ReactComponentBase<P = Record<string, any>, S = Record<string, any>> {
  constructor(props: P)
  props: P
  state: S
  setState(
    updater: Partial<S> | ((prevState: S, props: P) => Partial<S> | null),
    callback?: () => void
  ): void
}
