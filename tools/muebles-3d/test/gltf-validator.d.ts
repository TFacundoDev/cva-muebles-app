// El validador oficial de Khronos no trae tipos: solo lo que usan los tests.
declare module 'gltf-validator' {
  export interface MensajeValidador {
    code: string;
    message: string;
    severity: number;
    pointer?: string;
  }

  export interface InformeValidador {
    issues: {
      numErrors: number;
      numWarnings: number;
      numInfos: number;
      numHints: number;
      messages: MensajeValidador[];
    };
    info?: {
      animationCount: number;
      materialCount: number;
      totalTriangleCount: number;
      maxUVs: number;
      resources?: { pointer: string; image?: { width: number; height: number } }[];
    };
  }

  export function validateBytes(datos: Uint8Array, opciones?: { maxIssues?: number }): Promise<InformeValidador>;
}
