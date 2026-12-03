/**
 * Comprime qualquer imagem selecionada (galeria ou câmara) via <canvas>
 * para no máximo 200x200px em JPEG (quality: 0.75) e retorna Data URL Base64.
 */
export async function compressProfilePhotoToBase64(
  file: File,
  maxSize = 200,
  quality = 0.75
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um ficheiro de imagem válido (JPG, PNG ou WebP).');
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      image.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Imagem sem dimensões válidas.');
    }

    const scale = Math.min(1, maxSize / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador não suporta processamento de imagem via Canvas.');
    }

    // Fundo branco evita fundo preto ao converter PNG transparente para JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Comprime imagens de documentos digitalizados via <canvas> para largura máxima
 * de 1000px em JPEG (quality: 0.75) e retorna Data URL Base64.
 */
export async function compressDocumentImageToBase64(
  file: File,
  maxWidth = 1000,
  quality = 0.75
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um ficheiro de imagem válido (JPG, PNG ou WebP).');
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Não foi possível ler a imagem do documento.'));
      image.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Imagem sem dimensões válidas.');
    }

    const scale = Math.min(1, maxWidth / srcWidth);
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador não suporta processamento de imagem via Canvas.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Lê um ficheiro PDF até o limite especificado (padrão 2 MB) como Data URL Base64.
 */
export async function readDocumentPdfToBase64(
  file: File,
  maxBytes = 2 * 1024 * 1024
): Promise<string> {
  const ehPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!ehPdf) {
    throw new Error('Formato inválido. Selecione uma imagem ou documento PDF.');
  }
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`O PDF ultrapassa o limite de ${mb} MB. Reduza o tamanho antes de anexar.`);
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o ficheiro PDF.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler o ficheiro PDF selecionado.'));
    reader.readAsDataURL(file);
  });
}
