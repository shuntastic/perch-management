// Browser-safe entry: no zod at runtime. Types only come from the schema.
export type { ThemeConfig, ThemeInput, MotionPreset } from './schema.ts';
export * from './motion.ts';
export * from './contrast.ts';
export * from './css-vars.ts';
export * from './merge.ts';
export * from './build-theme.ts';
