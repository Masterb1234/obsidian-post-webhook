import { MimeTypeUtils } from './MimeTypeUtils';

const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;
const INVALID_FILENAME_CHAR_REGEX = /[<>:"/\\|?*]/;
const WINDOWS_RESERVED_NAME_REGEX = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
const MAX_FILENAME_LENGTH = 255;

export class FileUtils {
  static generateFilename(contentType: string): string {
    const extension = MimeTypeUtils.getExtensionFromMimeType(contentType);
    const timestamp = Date.now();
    return `webhook-response-${timestamp}${extension}`;
  }

  /**
   * Validates that an untrusted attachment name from a webhook response is a
   * safe, single-segment filename (no path traversal, no directory separators,
   * no dotfiles, no control/invalid characters, and no Windows reserved names).
   * Returns the trimmed filename if safe, or null if rejected.
   */
  static sanitizeAttachmentFilename(name: unknown): string | null {
    if (typeof name !== 'string') {
      return null;
    }

    const trimmed = name.trim();
    if (!trimmed || trimmed.length > MAX_FILENAME_LENGTH) {
      return null;
    }

    if (trimmed === '.' || trimmed === '..' || trimmed.startsWith('.')) {
      return null;
    }

    if (CONTROL_CHAR_REGEX.test(trimmed) || INVALID_FILENAME_CHAR_REGEX.test(trimmed)) {
      return null;
    }

    if (trimmed.endsWith('.') || trimmed.endsWith(' ')) {
      return null;
    }

    if (WINDOWS_RESERVED_NAME_REGEX.test(trimmed)) {
      return null;
    }

    return trimmed;
  }

  /**
   * Resolves a safe vault-relative destination path for a sanitized attachment
   * filename inside the configured attachment folder.
   */
  static resolveAttachmentFolder(attachmentFolder: unknown): string {
    if (typeof attachmentFolder !== 'string' || !attachmentFolder.trim()) {
      return 'attachments';
    }

    const normalized = attachmentFolder
      .trim()
      .replace(/\\/g, '/')
      .replace(/\/+/g, '/')
      .replace(/^\.\/+/, '')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');

    if (!normalized || normalized === '.') {
      return '';
    }

    const segments = normalized.split('/');
    if (segments.some(segment => segment === '..' || segment === '.')) {
      return 'attachments';
    }

    return normalized;
  }

  static buildSafeAttachmentPath(attachmentFolder: unknown, filename: unknown): { folder: string; filePath: string } | null {
    const safeFilename = this.sanitizeAttachmentFilename(filename);
    if (!safeFilename) {
      return null;
    }

    const folder = this.resolveAttachmentFolder(attachmentFolder);
    const filePath = folder ? `${folder}/${safeFilename}` : safeFilename;

    return { folder, filePath };
  }
}
