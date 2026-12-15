export const ORDER_STATUSES = [
  'Новый',
  'Подтверждён',
  'В производстве (под заказ)',
  'Готов к доставке',
  'Выполнен',
  'Отменён'
];

export const ORDER_COOLDOWN_MS = 30000;
const COOLDOWN_STORAGE_KEY = 'ahk_order_cooldown_until';

export const normalizeOrderStatus = (status) => {
  if (!status) return 'Новый';
  if (status === 'Отменен') return 'Отменён';
  if (status === 'В производстве') return 'В производстве (под заказ)';
  if (status === 'В доставке') return 'Готов к доставке';
  if (status === 'Доставлен') return 'Выполнен';
  return status;
};

export const isDeletedBySellerStatus = (status) =>
  status === 'Удалён продавцом';

export const isCancelledStatus = (status) =>
  status === 'Отменён' || status === 'Отменен';

export const isActiveOrderStatus = (status) => {
  const norm = normalizeOrderStatus(status);
  return ['Новый', 'Подтверждён', 'В производстве (под заказ)', 'Готов к доставке'].includes(norm);
};

export const isCompletedStatus = (status) => {
  const norm = normalizeOrderStatus(status);
  return norm === 'Выполнен';
};

export const formatOrderNumber = (orderId) => {
  const raw = String(orderId || '').trim();
  if (!raw) return '#AHK-000000';
  if (raw.toUpperCase().startsWith('AHK-')) return `#${raw}`;
  return `#AHK-${raw}`;
};

/**
 * Formats input into strict Uzbekistan phone mask: +998 XX XXX XX XX
 */
export const formatUzPhone = (inputValue, prevValue = '') => {
  const rawStr = String(inputValue || '');
  const prevStr = String(prevValue || '');

  let rawDigits = rawStr.replace(/\D/g, '');
  const prevDigits = prevStr.replace(/\D/g, '');

  // Allow smooth backspace when user deletes a formatting space
  if (rawStr.length < prevStr.length && rawDigits === prevDigits && rawDigits.length > 3) {
    rawDigits = rawDigits.slice(0, -1);
  }

  let localDigits = rawDigits;
  if (localDigits.startsWith('998')) {
    localDigits = localDigits.slice(3);
  } else if (localDigits.startsWith('8') && localDigits.length > 9) {
    localDigits = localDigits.slice(1);
  }
  localDigits = localDigits.slice(0, 9);

  if (localDigits.length === 0) {
    return '+998 ';
  }

  const p1 = localDigits.slice(0, 2);
  const p2 = localDigits.slice(2, 5);
  const p3 = localDigits.slice(5, 7);
  const p4 = localDigits.slice(7, 9);

  let formatted = `+998 ${p1}`;
  if (p2) formatted += ` ${p2}`;
  if (p3) formatted += ` ${p3}`;
  if (p4) formatted += ` ${p4}`;
  return formatted;
};

/**
 * Strict validation for +998 XX XXX XX XX
 */
export const isValidUzPhone = (phone) => {
  return /^\+998 \d{2} \d{3} \d{2} \d{2}$/.test(String(phone || '').trim());
};

/**
 * Validates customer name: at least 3 non-whitespace characters and contains letters
 */
export const isValidCustomerName = (name) => {
  const trimmed = String(name || '').trim();
  if (trimmed.length < 3) return false;
  return /[a-zA-Zа-яА-ЯёЁўқғҳЎҚҒҲ]/.test(trimmed);
};

export const getRemainingCooldownSeconds = () => {
  try {
    const until = Number(localStorage.getItem(COOLDOWN_STORAGE_KEY) || 0);
    if (!until || until <= Date.now()) return 0;
    return Math.ceil((until - Date.now()) / 1000);
  } catch {
    return 0;
  }
};

export const triggerOrderCooldown = () => {
  try {
    const until = Date.now() + ORDER_COOLDOWN_MS;
    localStorage.setItem(COOLDOWN_STORAGE_KEY, String(until));
    window.dispatchEvent(new CustomEvent('ahk_order_cooldown_started', { detail: { until } }));
    return until;
  } catch {
    return 0;
  }
};

/**
 * Compresses an uploaded image file to a lightweight JPEG Data URL suitable for Firebase RTDB & localStorage
 */
export const compressImageFile = (file, maxDimension = 820, quality = 0.72) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch {
          resolve(String(reader.result || ''));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
};
