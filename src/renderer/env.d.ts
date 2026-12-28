import { DevOSBridge } from '../main/preload';

declare global {
  interface Window {
    devos: DevOSBridge;
  }
}

export {};
