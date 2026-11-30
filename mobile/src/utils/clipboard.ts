import { Platform } from 'react-native';

/**
 * Web/iOS Safari PWA ve native ortamlarda guvenli panoya kopyalama yardimcisi.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // iOS Safari fallback
    }

    try {
      if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.top = '0';
        textarea.style.left = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
      }
    } catch {
      return false;
    }
  }

  // Native fallback (ekstra paket gerektirmeden React Native Clipboard varsa kullanir)
  try {
    const rn = require('react-native') as { Clipboard?: { setString?: (s: string) => void } };
    if (rn?.Clipboard?.setString) {
      rn.Clipboard.setString(text);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}
