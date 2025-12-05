/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_AUTH_BASE_URL: string;
  readonly VITE_INVENTORY_BASE_URL: string;
  readonly VITE_SEARCH_BASE_URL: string;
  readonly VITE_VEHICLE_BASE_URL: string;
  readonly VITE_WS_URL: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_VERSION: string;
  readonly VITE_APP_DESCRIPTION: string;
  readonly VITE_NODE_ENV: string;
  readonly VITE_ENABLE_ANALYTICS: string;
  readonly VITE_ENABLE_DEBUG: string;
  readonly VITE_ENABLE_PERFORMANCE_MONITORING: string;
  readonly VITE_GOOGLE_MAPS_API_KEY: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY: string;
  readonly VITE_ENABLE_CSP: string;
  readonly VITE_RATE_LIMIT_ENABLED: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Extend Window interface for global properties
declare global {
  interface Window {
    // WebSocket
    __WEBSOCKET_INSTANCE__: WebSocket | null;

    // Analytics
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];

    // Service Worker
    __SW_PROMISE__: Promise<ServiceWorkerRegistration> | null;

    // DevTools
    __REACT_DEVTOOLS_GLOBAL_HOOK__?: any;

    // Performance
    __PERFORMANCE_DATA__: {
      navigationStart: number;
      loadTime: number;
      domContentLoaded: number;
      firstContentfulPaint: number;
      largestContentfulPaint: number;
      cumulativeLayoutShift: number;
      firstInputDelay: number;
    };

    // Error tracking
    __ERROR_TRACKING__: {
      errors: Error[];
      warnings: string[];
    };

    // Feature flags
    __FEATURE_FLAGS__: Record<string, boolean>;

    // App config
    __APP_CONFIG__: {
      name: string;
      version: string;
      environment: string;
      buildTime: string;
      commitHash: string;
    };
  }

  interface Navigator {
    // Web Share API
    share?: (data: ShareData) => Promise<void>;

    // Web Authentication API
    credentials?: {
      create: (options: CredentialCreationOptions) => Promise<Credential>;
      get: (options: CredentialRequestOptions) => Promise<Credential | null>;
    };

    // Battery API
    getBattery?: () => Promise<BatteryManager>;

    // Network Information API
    connection?: NetworkInformation;
    mozConnection?: NetworkInformation;
    webkitConnection?: NetworkInformation;

    // Device Memory API
    deviceMemory?: number;

    // Hardware Concurrency
    hardwareConcurrency?: number;
  }

  interface BatteryManager extends EventTarget {
    readonly charging: boolean;
    readonly chargingTime: number;
    readonly dischargingTime: number;
    readonly level: number;
    onchargingchange: ((this: BatteryManager, ev: Event) => any) | null;
    onchargingtimechange: ((this: BatteryManager, ev: Event) => any) | null;
    ondischargingtimechange: ((this: BatteryManager, ev: Event) => any) | null;
    onlevelchange: ((this: BatteryManager, ev: Event) => any) | null;
  }

  interface NetworkInformation extends EventTarget {
    readonly downlink: number;
    readonly downlinkMax: number;
    readonly effectiveType: 'slow-2g' | '2g' | '3g' | '4g';
    readonly rtt: number;
    readonly saveData: boolean;
    readonly type: 'bluetooth' | 'cellular' | 'ethernet' | 'none' | 'wifi' | 'wimax' | 'other' | 'unknown';
    onchange: ((this: NetworkInformation, ev: Event) => any) | null;
  }

  interface ShareData {
    title?: string;
    text?: string;
    url?: string;
    files?: File[];
  }

  interface CredentialRequestOptions {
    mediation?: CredentialMediationRequirement;
    publicKey?: PublicKeyCredentialRequestOptions;
    password?: CredentialMediationRequirement;
    federated?: FederatedCredentialRequestOptions;
  }

  interface CredentialCreationOptions {
    publicKey?: PublicKeyCredentialCreationOptions;
  }

  interface PublicKeyCredentialRequestOptions {
    challenge: ArrayBuffer;
    allowCredentials?: Array<PublicKeyCredentialDescriptor>;
    userVerification?: UserVerificationRequirement;
    extensions?: CredentialRequestExtensions;
  }

  interface PublicKeyCredentialCreationOptions {
    rp: PublicKeyCredentialRpEntity;
    user: PublicKeyCredentialUserEntity;
    challenge: ArrayBuffer;
    pubKeyCredParams: PublicKeyCredentialParameters[];
    timeout?: number;
    excludeCredentials?: Array<PublicKeyCredentialDescriptor>;
    authenticatorSelection?: AuthenticatorSelectionCriteria;
    attestation?: AttestationConveyancePreference;
    extensions?: CredentialCreationExtensions;
  }

  interface PublicKeyCredentialRpEntity {
    id: string;
    name: string;
  }

  interface PublicKeyCredentialUserEntity {
    id: ArrayBuffer;
    name: string;
    displayName: string;
  }

  interface PublicKeyCredentialParameters {
    type: 'public-key';
    alg: number;
  }

  interface PublicKeyCredentialDescriptor {
    type: 'public-key';
    id: ArrayBuffer;
    transports?: Array<'ble' | 'nfc' | 'usb' | 'internal' | 'hybrid'>;
  }

  interface AuthenticatorSelectionCriteria {
    authenticatorAttachment?: AuthenticatorAttachment;
    requireResidentKey?: boolean;
    userVerification?: UserVerificationRequirement;
  }

  type AuthenticatorAttachment = 'platform' | 'cross-platform';
  type UserVerificationRequirement = 'required' | 'preferred' | 'discouraged';
  type AttestationConveyancePreference = 'none' | 'indirect' | 'direct';
  type CredentialMediationRequirement = 'required' | 'optional' | 'silent';
  type FederatedCredentialRequestOptions = {
    providers: Array<FederatedCredentialProvider>;
  };

  interface FederatedCredentialProvider {
    iconURL?: string;
    id: string;
    name: string;
    protocol: string;
  }

  interface CredentialRequestExtensions {
    [key: string]: any;
  }

  interface CredentialCreationExtensions {
    [key: string]: any;
  }
}

// CSS Modules
declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.module.scss' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.module.sass' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

// Images
declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.jpeg' {
  const content: string;
  export default content;
}

declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.gif' {
  const content: string;
  export default content;
}

declare module '*.svg' {
  import * as React from 'react';
  export const ReactComponent: React.FunctionComponent<React.SVGProps<SVGSVGElement>>;
  const src: string;
  export default src;
}

declare module '*.webp' {
  const content: string;
  export default content;
}

declare module '*.avif' {
  const content: string;
  export default content;
}

// Fonts
declare module '*.woff' {
  const content: string;
  export default content;
}

declare module '*.woff2' {
  const content: string;
  export default content;
}

declare module '*.ttf' {
  const content: string;
  export default content;
}

declare module '*.eot' {
  const content: string;
  export default content;
}

// JSON
declare module '*.json' {
  const value: any;
  export default value;
}

// WebAssembly
declare module '*.wasm' {
  const content: Promise<WebAssembly.Module>;
  export default content;
}

// Audio
declare module '*.mp3' {
  const content: string;
  export default content;
}

declare module '*.wav' {
  const content: string;
  export default content;
}

declare module '*.ogg' {
  const content: string;
  export default content;
}

// Video
declare module '*.mp4' {
  const content: string;
  export default content;
}

declare module '*.webm' {
  const content: string;
  export default content;
}

// Text files
declare module '*.txt' {
  const content: string;
  export default content;
}

declare module '*.md' {
  const content: string;
  export default content;
}

// Environment specific
declare const __DEV__: boolean;
declare const __PROD__: boolean;
declare const __TEST__: boolean;

// Build info
declare const __BUILD_TIME__: string;
declare const __COMMIT_HASH__: string;
declare const __VERSION__: string;