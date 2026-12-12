/**
 * Extends Strapi's upload plugin so every SVG is sanitized before it is stored.
 *
 * `upload` (new files) and `replace` (swap a file in the media library) are the only two service
 * entry points that write new bytes, and the admin panel, the content API and the demo seed all go
 * through them. Wrapping the service therefore covers every path with one piece of code.
 */
import { errors } from '@strapi/utils';
import fs from 'node:fs/promises';
import { SvgSanitizeError, isSvgFile, sanitizeSvg } from '../../utils/svg-sanitizer';

interface UploadedFile {
  filepath: string;
  originalFilename?: string | null;
  mimetype?: string | null;
  size?: number;
}

async function sanitizeSvgFiles(files: UploadedFile | UploadedFile[] | undefined) {
  for (const file of [files ?? []].flat()) {
    if (!file?.filepath || !isSvgFile(file)) continue;
    try {
      const clean = await sanitizeSvg(await fs.readFile(file.filepath));
      await fs.writeFile(file.filepath, clean, 'utf8');
      file.size = Buffer.byteLength(clean); // Strapi trusts this value for size limits and metadata.
      file.mimetype = 'image/svg+xml';
    } catch (error) {
      if (error instanceof SvgSanitizeError) {
        throw new errors.ValidationError(`${file.originalFilename ?? 'SVG'}: ${error.message}`);
      }
      throw error;
    }
  }
}

type ServiceFactory = (context: unknown) => Record<string, (...args: any[]) => Promise<unknown>>;

export default (plugin: { services: Record<string, ServiceFactory> }) => {
  const createUploadService = plugin.services.upload;

  plugin.services.upload = (context) => {
    const service = createUploadService(context);
    const { upload, replace } = service;

    service.upload = async (input: { files?: UploadedFile | UploadedFile[] }, ...rest) => {
      await sanitizeSvgFiles(input?.files);
      return upload.call(service, input, ...rest);
    };
    service.replace = async (id: unknown, input: { file?: UploadedFile }, ...rest) => {
      await sanitizeSvgFiles(input?.file);
      return replace.call(service, id, input, ...rest);
    };
    return service;
  };

  return plugin;
};
