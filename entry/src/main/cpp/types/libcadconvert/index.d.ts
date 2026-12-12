export const convertToStep: (inputPath: string, outputPath: string) => string;
export const convertToMesh: (inputPath: string, outputPath: string) => string;
export const convertToPreview: (inputPath: string, outputPath: string) => number;
export const extractDisplayMesh: (inputPath: string, outputPath: string) => number;
export const loadAssembly: (assemblyPath: string, outputPath: string) => string;
export const convertToLines: (inputPath: string, outputPath: string, format: string) => Promise<void>;
export const importProjectZip: (archivePath: string, destination: string) => void;
